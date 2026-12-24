// AGI Studio, the video studio (2026-11-29, the owner: "completely redesign the whole AGI studio, it will just pure video
// generation will be marketed as the cheapest seedance 2.5 4k $0.09/s … add all the models with complete tools"; the
// owner's choices: "Everything at cost", "Smart groups", "Replace them, keep the data", "Keep USDG credits").
// src/video-studio/catalog.js (its models, tools and prices: the page and our server share it), routes.js, words.js;
// server/fh.js and fh-models.js (the video service), vid-jobs.js (a shot, read and priced), vid-uploads.js, vid-api.js
// (its routes); studio.html, studio-team.html, vercel.json, supabase/videos.sql. Fakes: the video service (fetch).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import * as C from '../src/video-studio/catalog.js';
import { parseRoute, baseOf, hrefFor } from '../src/video-studio/routes.js';
import * as W from '../src/video-studio/words.js';
import { FH_MODEL, resName, routeOf } from '../server/fh-models.js';
import { fhError, scrubFh, taskBody, isAssetUrl, isContentUrl, fhSpecs, fhTask, fhCreate, _resetFh, TASK_ID } from '../server/fh.js';
import {
  readShot, fullPrompt, failWhy, jobView, TAG, partPath, hasC2pa, C2PA_UUID, frameSize, picturesFit, FITS_PICTURES,
  REROUTE, makeShot, poll, noteRouteOk, noteRouteFail, coolRoutes, _resetRouteHealth, _resetEstimates,
} from '../server/vid-jobs.js';
import { sniff, makeTicket, readTicket, filePath, VUP, fromLink, finish, viewUpload, fitFrame } from '../server/vid-uploads.js';
import { v4Public, v6Public, linkUrl, publicAddress, fetchLink } from '../server/vid-links.js';
import { EventEmitter } from 'node:events';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ID = 'AbCdEfGhIjKlMnOpQrStUv';
const ID2 = 'ZyXwVuTsRqPoNmLkJiHgFe';

// ---------- the headline and the prices ----------
test('the headline is true: Seedance 2.5 in 4K costs $0.09 a second, sold at that (9 credits a second)', () => {
  assert.equal(C.HEADLINE.usd, 0.09);
  assert.equal(C.ROUTES.sd25.rate['4k'], 0.09);
  for (const s of [4, 5, 10, 15, 30]) {
    const p = C.pickRoute('seedance', { res: '4k', seconds: s, ratio: '16:9', img: 0, vid: 0, aud: 0 });
    assert.equal(p.route, 'sd25');
    assert.equal(p.credits, Math.round(9 * s), `${s} s`);
  }
});

test('credits are the cost in cents, rounded up to the next cent and never below it (at cost)', () => {
  assert.equal(C.toCredits(0.45), 45);
  assert.equal(C.toCredits(0.4501), 46);
  assert.equal(C.toCredits(0.00001), 1);
  assert.equal(C.toCredits(1.2), 120);
  assert.equal(C.toCredits(0.035 * 7), 25);                     // 24.5 cents → 25
  for (let s = 1; s <= 30; s++) for (const rate of [0.015, 0.035, 0.047, 0.06, 0.08, 0.09, 0.097]) {
    assert.ok(C.toCredits(rate * s) / 100 >= rate * s - 1e-9, `${rate} × ${s}`);
  }
});

test('the cheapest route makes the shot: a flat clip when it costs less, per second when that does', () => {
  // Seedance 720p: 30 s → the $1.20 clip ($1.41 per second); 5 s → $0.047 a second
  assert.equal(C.pickRoute('seedance', { res: '720p', seconds: 30, ratio: '16:9' }).route, 'sd25-clip');
  assert.equal(C.pickRoute('seedance', { res: '720p', seconds: 30, ratio: '16:9' }).credits, 120);
  assert.equal(C.pickRoute('seedance', { res: '720p', seconds: 5, ratio: '16:9' }).route, 'sd25');
  // MiniMax 768p 15 s: $0.20 a clip beats $0.225; 5 s: $0.075 a second beats it
  assert.equal(C.pickRoute('minimax', { res: '768p', seconds: 15, ratio: '16:9' }).route, 'mm-clip');
  assert.equal(C.pickRoute('minimax', { res: '768p', seconds: 5, ratio: '16:9' }).route, 'mm-768');
  // a route that can't take reference videos is skipped
  assert.notEqual(C.pickRoute('seedance', { res: '720p', seconds: 30, ratio: '16:9', vid: 1, vidSeconds: 5 }).route, 'sd25-clip');
  // a route that's down is skipped; a model with all its routes down says busy
  assert.equal(C.pickRoute('seedance', { res: '4k', seconds: 5, ratio: '16:9' }, { down: new Set(['sd25']) }).why, 'busy');
  assert.equal(C.pickRoute('magi', { res: '1080p', seconds: 5, ratio: '16:9' }, { down: new Set(['magi2']) }).why, 'busy');
});

test("a token-priced route (Seedance 2.5 Pro and Flash) is priced with 2% to spare, and a reference clip's seconds count", () => {
  const tps = (res) => (C.RES[res].px * 24) / 1024;
  const plain = C.routeUsd('sd25-pro', { res: '1080p', seconds: 10, vidSeconds: 0 });
  assert.ok(Math.abs(plain - 10 * tps('1080p') * 5.31e-6 * 1.02) < 1e-9);
  // with a 4 s clip for a 10 s shot: at least 2/3 of 10 s (7 s) is billed as input, at the "with video" rate
  const withClip = C.routeUsd('sd25-pro', { res: '1080p', seconds: 10, vidSeconds: 4 });
  assert.ok(Math.abs(withClip - (10 + 7) * tps('1080p') * 3.17e-6 * 1.02) < 1e-9);
  assert.equal(C.minInputSeconds(10), 7);
});

test('every model can make something, every route has a video-service model, and every price is positive', () => {
  for (const id of C.MODEL_ORDER) {
    const m = C.MODELS[id];
    assert.ok(m && m.name && m.line && m.about && m.routes.length, id);
    const span = C.modelSpan(id);
    assert.ok(span.res.length && span.max >= span.min, id);
    for (const r of m.routes) assert.ok(C.ROUTES[r], `${id}: ${r}`);
  }
  for (const [id, r] of Object.entries(C.ROUTES)) {
    assert.ok(FH_MODEL[id], `route ${id} has no video-service model`);
    for (const res of r.res) {
      const v = r.rate[res];
      assert.ok(Array.isArray(v) ? v.every((x) => x > 0) : v > 0, `${id} ${res}`);
    }
  }
  assert.ok(FH_MODEL.upscale);
  assert.equal(routeOf(FH_MODEL.sd25), 'sd25');
  assert.equal(resName('sd25', '4k'), '4K');
  assert.equal(resName('upscale', '4k'), '4k');
});

test("the video service's live limits narrow a route, never widen it, and come back when it says nothing", () => {
  try {
    C.applyLive({ routes: { sd25: { res: ['480p', '1080p', '8k'], steps: [5, 10, 99], ratios: ['16:9'], img: 99, vid: 2 } } });
    assert.deepEqual(C.ROUTES.sd25.res, ['480p', '1080p']);
    assert.deepEqual(C.ROUTES.sd25.steps, [5, 10]);
    assert.equal(C.ROUTES.sd25.min, 5);
    assert.equal(C.ROUTES.sd25.max, 10);
    assert.deepEqual(C.ROUTES.sd25.ratios, ['16:9']);
    assert.equal(C.ROUTES.sd25.img, 30);                            // 99 is more than the price list's: ignored
    assert.equal(C.ROUTES.sd25.vid, 2);
    assert.equal(C.pickRoute('seedance', { res: '1080p', seconds: 7, ratio: '16:9' }).route, 'sd25-b');
    assert.equal(C.secondsAt('seedance', '4k'), null);              // no route of Seedance 2.5 makes 4K any more
  } finally {
    C.applyLive(null);
  }
  assert.deepEqual(C.ROUTES.sd25.res, ['480p', '720p', '1080p', '4k']);
  assert.equal(C.ROUTES.sd25.steps, null);
});

test('the tools: what each puts in front of the prompt, and tags pointing at nothing', () => {
  assert.equal(C.TOOL_ORDER.length, 9);
  assert.deepEqual(C.TOOL_ORDER.slice(3, 7), ['refs', 'motion', 'audio', 'edit']);
  for (const id of C.TOOL_ORDER) assert.ok(C.TOOLS[id].name && C.TOOLS[id].short && C.TOOLS[id].line && C.TOOLS[id].icon, id);
  assert.match(C.toolLead('image'), /^Use @image1 as the first frame/);
  assert.match(C.toolLead('frames', { model: 'minimax' }), /@image1.*@image2/);
  assert.equal(C.toolLead('text'), '');
  // Drama Studio video-only multi-anchor continuity leads
  assert.match(C.continuityLead({ tool: 'extend', clipTag: '@video1', anchorImgTag: '@image3' }), /@video1.*@image1.*@image3/);
  assert.match(C.continuityLead({ tool: 'extend', anchorImgTag: '@image2' }), /@image1.*@image2/);
  assert.match(C.continuityLead({ tool: 'text', anchorImgTag: '@image1', anchorClipTag: '@video1' }), /@video1.*@image1/);
  assert.equal(C.continuityLead({ tool: 'text' }), '');
  assert.equal(readShot({ tool: 'text', model: 'seedance', res: '720p', seconds: 5, ratio: '16:9', prompt: 'Hello world', anchor: ID }).shot.anchor, ID);
  assert.equal(readShot({ tool: 'text', model: 'seedance', res: '720p', seconds: 5, ratio: '16:9', prompt: 'Hello world', anchor: '../bad' }).why, 'bad');
  assert.deepEqual(C.missingTags('@image1 meets @image3 and @video1', { img: 2, vid: 0, aud: 0 }), ['@image3', '@video1']);
  assert.deepEqual(C.missingTags('no tags', { img: 0 }), []);
});

// ---------- a shot, as our server reads it ----------
test('a shot is read strictly: tools, models, sizes, lengths, shapes, references and what each tool needs', () => {
  const base = { tool: 'text', model: 'seedance', prompt: 'A lighthouse at dawn', res: '4k', seconds: 5, ratio: '16:9' };
  assert.equal(readShot(base).ok, true);
  assert.equal(readShot({ ...base, tool: 'paint' }).why, 'tool');
  assert.equal(readShot({ ...base, model: 'sora' }).why, 'model');
  assert.equal(readShot({ ...base, res: '8k' }).why, 'res');
  assert.equal(readShot({ ...base, seconds: 0 }).why, 'seconds');
  assert.equal(readShot({ ...base, seconds: 2.5 }).why, 'seconds');
  assert.equal(readShot({ ...base, ratio: '2:1' }).why, 'ratio');
  assert.equal(readShot({ ...base, prompt: 'hi' }).why, 'prompt');
  assert.equal(readShot({ ...base, images: ['../etc/passwd'] }).why, 'refs');
  assert.equal(readShot({ ...base, images: [ID, ID] }).why, 'refs');
  assert.equal(readShot({ ...base, tool: 'image' }).why, 'needs');
  assert.equal(readShot({ ...base, tool: 'image', images: [ID] }).ok, true);
  assert.equal(readShot({ ...base, tool: 'frames', images: [ID] }).field, 'img');
  assert.equal(readShot({ ...base, tool: 'motion' }).field, 'vid');
  assert.equal(readShot({ ...base, tool: 'audio', audios: [ID] }).ok, true);
  assert.equal(readShot({ ...base, tool: 'extend' }).field, 'from');
  assert.equal(readShot({ ...base, tool: 'extend', from: ID }).ok, true);
  assert.equal(readShot({ ...base, from: ID }).field, 'from');
  // a draft only with Seedance 2.5 Pro at 480p; its HD render only 720p or 1080p, and nothing else of its own
  assert.equal(readShot({ ...base, draft: true }).field, 'draft');
  assert.equal(readShot({ ...base, model: 'seedance-pro', res: '480p', draft: true }).ok, true);
  const fin = readShot({ tool: 'text', model: 'seedance-pro', res: '1080p', from: ID });
  assert.equal(fin.ok, true);
  assert.equal(fin.shot.final, true);
  assert.equal(fin.shot.prompt, '');
  assert.equal(readShot({ tool: 'text', model: 'seedance-pro', res: '4k', from: ID }).why, 'res');
  // the upscaler: one source, a size it makes
  assert.equal(readShot({ tool: 'upscale', res: '4k', from: ID }).ok, true);
  assert.equal(readShot({ tool: 'upscale', res: '4k' }).field, 'source');
  assert.equal(readShot({ tool: 'upscale', res: '4k', from: ID, upload: ID2 }).field, 'source');
  assert.equal(readShot({ tool: 'upscale', res: '480p', from: ID }).why, 'res');
  // control characters out
  assert.equal(readShot({ ...base, prompt: 'A\u0000 lighthouse\u0007 at dawn' }).shot.prompt, 'A lighthouse at dawn');
  assert.equal(fullPrompt({ tool: 'image', model: 'seedance', prompt: 'she smiles' }), 'Use @image1 as the first frame of the video. she smiles');
});

test("what the video service gets: its own model names, a draft's HD render with only the draft's task", () => {
  const b = taskBody({ route: 'sd25', prompt: 'x', seconds: 5, ratio: '9:16', res: '4k', images: ['https://a'], videos: [], audios: [] });
  assert.deepEqual(b, { model: FH_MODEL.sd25, prompt: 'x', duration: 5, ratio: '9:16', resolution: '4K', images: ['https://a'] });
  assert.deepEqual(taskBody({ route: 'sd25-pro', res: '1080p', from: 'task_abcdef12' }), { model: FH_MODEL['sd25-pro'], draft_task_id: 'task_abcdef12', resolution: '1080p' });
  assert.equal(taskBody({ route: 'sd25-pro', prompt: 'x', seconds: 5, ratio: '16:9', res: '480p', draft: true }).draft, true);
  assert.deepEqual(Object.keys(taskBody({ route: 'upscale', res: '4k', videos: [{ url: 'u' }] })).sort(), ['model', 'resolution', 'videos']);
  assert.throws(() => taskBody({ route: 'nope' }), /route without a model/);
});

// ---------- 2026-11-30: References, Edit, Seedance 2.5 apart from Seedance official, Content Credentials, links ----------
test('References takes pictures, clips and sounds together, as many as the model does (Flash: 10, 5 and 5)', () => {
  assert.equal(C.TOOLS.refs.name, 'References');
  assert.deepEqual(C.TOOLS.refs.needs, { any: 1 });
  const base = { tool: 'refs', model: 'seedance', prompt: '@image1 sings @audio1', res: '1080p', seconds: 8, ratio: '9:16' };
  assert.equal(readShot(base).field, 'refs');                                          // nothing attached
  assert.equal(readShot({ ...base, audios: [ID] }).ok, true);                           // a sound alone is enough
  assert.equal(readShot({ ...base, images: [ID], videos: [ID2] }).ok, true);
  const s = C.modelSpan('seedance');
  assert.deepEqual([s.img, s.vid, s.aud], [30, 10, 10]);
  assert.deepEqual([C.ROUTES['sd25-flash'].img, C.ROUTES['sd25-flash'].vid, C.ROUTES['sd25-flash'].aud], [10, 5, 5]);
  assert.equal(C.pickRoute('seedance-flash', { res: '720p', seconds: 5, ratio: '16:9', img: 11 }).why, 'img');
  assert.equal(C.pickRoute('seedance', { res: '720p', seconds: 5, ratio: '16:9', img: 30, vid: 10, aud: 10, vidSeconds: 30 }).route, 'sd25');
});

test('Edit changes a clip (yours or an upload, 4 to 30 s) on the two official models; its price counts the clip in and out', () => {
  assert.deepEqual(C.editModels(), ['seedance-pro', 'seedance-flash']);
  const base = { tool: 'edit', model: 'seedance-flash', prompt: 'Replace the person in @video1 with @image1', res: '720p' };
  assert.equal(readShot(base).field, 'source');
  assert.equal(readShot({ ...base, from: ID, upload: ID2 }).field, 'source');
  const r = readShot({ ...base, from: ID, images: [ID2] });
  assert.equal(r.ok, true);
  assert.deepEqual([r.shot.from, r.shot.images, r.shot.videos, r.shot.draft], [ID, [ID2], [], false]);
  assert.equal(readShot({ ...base, upload: ID }).ok, true);
  assert.equal(readShot({ ...base, model: 'seedance', from: ID }).why, 'model');         // Seedance 2.5 (ours) doesn't edit
  assert.equal(readShot({ ...base, from: ID, videos: [ID2] }).why, 'refs');               // the clip is @video1: no others
  assert.equal(readShot({ ...base, from: ID, draft: true }).field, 'draft');
  assert.equal(readShot({ ...base, upload: ID, images: [ID] }).why, 'refs');
  assert.equal(readShot({ ...base, from: ID, prompt: 'x' }).why, 'prompt');
  // routing: only an edit route, any shape, the clip's own length; billed at the "with a reference video" rate, in and out
  const q = { res: '720p', seconds: 8, ratio: '16:9', img: 1, vid: 1, aud: 0, vidSeconds: 8, edit: true };
  assert.equal(C.pickRoute('seedance', q).why, 'edit');
  const p = C.pickRoute('seedance-flash', q);
  assert.equal(p.route, 'sd25-flash');
  const tps = (C.RES['720p'].px * 24) / 1024;
  assert.ok(Math.abs(p.usd - 16 * tps * 1.93e-6 * 1.02) < 1e-9);
  assert.equal(C.routeNo('sd25-pro', { ...q, ratio: '7:5' }), null);
  assert.equal(C.routeNo('sd25-pro', { ...q, draft: true }), 'draft');
  // what the video service gets: the edit task, the clip first, no length or shape
  const b = taskBody({ route: 'sd25-flash', prompt: 'p', res: '720p', seconds: 8, ratio: '16:9', edit: true, images: ['https://i'], videos: [{ url: 'https://v', duration: 8 }], audios: [] });
  assert.deepEqual(b, { model: FH_MODEL['sd25-flash'], prompt: 'p', omni_reference_task_type: 'edit', resolution: '720p', videos: [{ url: 'https://v', duration: 8 }], images: ['https://i'] });
  assert.equal(W.errorText({ error: 'edit_length' }), 'A video to edit must be 4 to 30 seconds long.');
  assert.match(W.settingsNo('edit', { model: 'seedance' }), /can't edit videos/);
});

test('Seedance 2.5 at our price stands apart from the Seedance official models (named, badged and grouped)', () => {
  assert.deepEqual(C.MODEL_GROUPS.map((g) => g.id), ['ours', 'official', 'more']);
  assert.deepEqual(C.modelsIn('ours'), ['seedance']);
  assert.deepEqual(C.modelsIn('official'), ['seedance-pro', 'seedance-flash']);
  assert.deepEqual(C.MODEL_GROUPS.flatMap((g) => C.modelsIn(g.id)).sort(), [...C.MODEL_ORDER].sort());
  assert.equal(C.MODELS.seedance.name, 'Seedance 2.5');
  assert.match(C.MODELS['seedance-pro'].name, /Official/);
  assert.match(C.MODELS['seedance-flash'].name, /Official/);
  for (const id of C.modelsIn('official')) assert.equal(C.MODELS[id].badge, 'Official');
  for (const id of C.modelsIn('official')) assert.ok(C.MODELS[id].routes.every((r) => C.ROUTES[r].per === 'token'), id);
  assert.ok(C.MODELS.seedance.routes.every((r) => C.ROUTES[r].per !== 'token'));
  assert.match(C.MODELS.seedance.about, /C2PA Content Credentials/);
});

test("the site says it: one pay-as-you-go rate for everyone, no subscription, Seedance 2.5's Content Credentials", () => {
  const home = read('src/video-studio/views/home.js'), prices = read('src/video-studio/views/pricing.js'), help = read('src/video-studio/views/help.js');
  for (const [name, f] of [['home', home], ['prices', prices], ['help', help]]) {
    assert.match(f, /pay as you go|pay-as-you-go/i, name);
    assert.match(f, /same rate for everyone|one rate for everyone|the same for everyone/i, name);
    assert.match(f, /No subscription required/, name);
    assert.match(f, /C2PA Content Credentials/, name);
  }
  assert.match(home, /Every clip comes with C2PA Content Credentials, so you can verify its Seedance origin/);
  assert.match(help, /contentcredentials\.org\/verify/);
  assert.match(read('src/video-studio/views/takes.js'), /href: 'https:\/\/contentcredentials\.org\/verify'/);
});

test("a video with its maker's C2PA Content Credentials is found, so it's kept byte for byte (our tag would break them)", async () => {
  const box = (type, body) => { const b = Buffer.alloc(8 + body.length); b.writeUInt32BE(b.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); return b; };
  const ftyp = box('ftyp', Buffer.from('isom\0\0\0\0isomavc1', 'latin1'));
  const c2pa = box('uuid', Buffer.concat([C2PA_UUID, Buffer.from('....jumbf manifest....')]));
  const otherUuid = box('uuid', Buffer.concat([Buffer.from('be7acfcb97a942e89c71999491e3afac', 'hex'), Buffer.from('<x:xmpmeta/>')]));
  const mdat = box('mdat', Buffer.alloc(5000, 7));
  const moov = box('moov', Buffer.alloc(300, 1));
  const reader = (file) => { let reads = 0; const f = async (start, end) => { reads++; return file.subarray(start, end + 1); }; f.reads = () => reads; return f; };
  const withCr = Buffer.concat([ftyp, c2pa, box('free', Buffer.alloc(0)), mdat, moov]);
  const r1 = reader(withCr);
  assert.equal(await hasC2pa(r1, withCr.length), true);
  assert.ok(r1.reads() <= 2);
  assert.equal(await hasC2pa(reader(Buffer.concat([ftyp, mdat, moov, c2pa])), ftyp.length + mdat.length + moov.length + c2pa.length), true);   // at the end too
  assert.equal(await hasC2pa(reader(Buffer.concat([ftyp, otherUuid, mdat, moov])), ftyp.length + otherUuid.length + mdat.length + moov.length), false);
  assert.equal(await hasC2pa(reader(Buffer.concat([ftyp, mdat])), ftyp.length + mdat.length), false);
  // a page sees it
  const v = jobView({ id: ID, tool: 'text', model: 'seedance', res: '4k', seconds: 5, cost: 45, status: 'done', c2pa: true, created_at: '2026-11-30T00:00:00Z', settings: {} });
  assert.equal(v.c2pa, true);
  assert.equal(jobView({ id: ID, tool: 'text', model: 'seedance', res: '4k', seconds: 5, cost: 45, status: 'making', c2pa: true, settings: {} }).c2pa, false);
  // the database keeps it (vid_saving's p_c2pa), and says when it's ready for it
  const sql = read('supabase/videos.sql');
  assert.match(sql, /c2pa\s+boolean\s+not null default false/);
  assert.match(sql, /p_tagged boolean, p_c2pa boolean default false\)/);
  assert.match(sql, /c2pa = coalesce\(p_c2pa, false\)/);
  assert.match(sql, /'edit', 'extend', 'upscale'\)\)/);
  assert.match(sql, /drop constraint if exists agi1_vid_jobs_tool_check/);
});

test('videos are saved whichever videos.sql ran last: p_c2pa only with Content Credentials, and the one from before them keeps those unmarked', async () => {
  const { savingRow } = await import('../server/vid-jobs.js');
  const cfg = { supabaseUrl: 'https://db.example.supabase.co', supabaseKey: 'k' };
  const args = { p_id: ID, p_bytes: 10, p_parts: 1, p_part_size: 10, p_saved: 0, p_mime: 'video/mp4', p_tagged: false };
  const calls = [];
  let oldSql = true;
  const was = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push(body);
      assert.match(String(url), /\/rest\/v1\/rpc\/vid_saving$/);
      if (oldSql && 'p_c2pa' in body) return Response.json({ code: 'PGRST202', message: 'Could not find the function public.vid_saving' }, { status: 404 });
      return Response.json(true);
    };
    // without credentials it never sends p_c2pa: the morning's vid_saving and the new one (p_c2pa false by default) both take it
    assert.equal(await savingRow(cfg, args, false), true);
    assert.deepEqual(calls.map((b) => 'p_c2pa' in b), [false]);
    // with credentials and the morning's SQL: asked with p_c2pa, then without; it's kept (untagged) all the same
    calls.length = 0;
    assert.equal(await savingRow(cfg, args, true), true);
    assert.deepEqual(calls.map((b) => b.p_c2pa ?? null), [true, null]);
    // the new SQL: once, marked
    oldSql = false; calls.length = 0;
    assert.equal(await savingRow(cfg, args, true), true);
    assert.deepEqual(calls.map((b) => b.p_c2pa), [true]);
    // anything else is still an error
    globalThis.fetch = async () => Response.json({ code: '57014', message: 'canceling statement' }, { status: 500 });
    await assert.rejects(savingRow(cfg, args, true), (e) => e.code === '57014');
  } finally { globalThis.fetch = was; }
  // Edit before the new SQL (its tools' check has no 'edit'): its own sentence, nothing spent (vid_start is one transaction)
  assert.match(read('server/vid-jobs.js'), /err\?\.code === '23514' && s\.tool === 'edit'\) return \{ ok: false, why: 'edit_not_ready' \}/);
  assert.equal(W.errorText({ error: 'edit_not_ready' }), 'Editing a video opens very soon. Every other tool works now.');
});

test('links: public https only, never this machine or a private network, every name checked again after a redirect', async () => {
  for (const ip of ['8.8.8.8', '1.1.1.1', '151.101.1.69']) assert.equal(v4Public(ip), true, ip);
  for (const ip of ['10.0.0.1', '127.0.0.1', '0.0.0.0', '169.254.169.254', '172.16.5.4', '172.31.255.255', '192.168.1.1', '100.64.0.1', '100.127.255.255',
    '192.0.0.8', '192.0.2.1', '198.18.0.1', '198.51.100.7', '203.0.113.9', '224.0.0.1', '255.255.255.255', '1.2.3', '1.2.3.256']) assert.equal(v4Public(ip), false, ip);
  for (const ip of ['2606:4700::1111', '2001:4860:4860::8888']) assert.equal(v6Public(ip), true, ip);
  for (const ip of ['::', '::1', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.1.2.3', '::ffff:169.254.169.254',
    '64:ff9b::a9fe:a9fe', '2002:a9fe:a9fe::1', '2001:db8::1', '2001::1', 'fe80::1%eth0', '::ffff:7f00:1']) assert.equal(v6Public(ip), false, ip);
  assert.equal(v6Public('::ffff:8.8.8.8'), true);
  for (const bad of ['http://example.com/a.jpg', 'https://user:pw@example.com/a.jpg', 'https://example.com:8443/a.jpg', 'https://localhost/a.jpg',
    'https://127.0.0.1/a.jpg', 'https://[::1]/a.jpg', 'https://169.254.169.254/latest/meta-data', 'https://intranet/a.jpg', 'https://printer.local/a.jpg',
    'https://x.internal/a.jpg', 'ftp://example.com/a', 'javascript:alert(1)', 'https://exa mple.com/a', '', null, `https://example.com/${'a'.repeat(2100)}`]) {
    assert.equal(linkUrl(bad).ok, false, String(bad).slice(0, 60));
  }
  assert.equal(linkUrl('https://cdn.example.com/pics/a.jpg?x=1').ok, true);
  assert.equal(linkUrl('https://93.184.216.34/a.jpg').ok, true);
  // a name that points anywhere private (even once among public ones) is refused
  const look = (map) => async (host) => map[host] || [];
  assert.equal(await publicAddress('a.example.com', { lookup: look({ 'a.example.com': [{ address: '93.184.216.34', family: 4 }] }) }).then((x) => x.address), '93.184.216.34');
  assert.equal(await publicAddress('b.example.com', { lookup: look({ 'b.example.com': [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }] }) }), null);
  assert.equal(await publicAddress('c.example.com', { lookup: look({}) }), null);
  // fetching: the address it connects to is the one checked; a redirect to a private place is refused; too big stops at once
  const served = new Map();
  const request = (opts, onRes) => {
    const req = new EventEmitter();
    req.end = () => {
      let address;
      opts.lookup(opts.hostname, {}, (err, a) => { address = a; });
      const r = new EventEmitter();
      const page = served.get(`${opts.hostname}${opts.path}`);
      r.statusCode = page?.status || 404;
      r.headers = page?.headers || {};
      r.resume = () => {};
      r.destroy = () => { r.destroyed = true; };
      setImmediate(() => {
        onRes(r);
        if (r.statusCode === 200) { for (const c of page.chunks) { if (r.destroyed) return; r.emit('data', c); } r.emit('end'); }
      });
      served.connectedTo = address;
    };
    req.destroy = () => {};
    return req;
  };
  const lookup = look({ 'cdn.example.com': [{ address: '93.184.216.34', family: 4 }], 'evil.example.com': [{ address: '127.0.0.1', family: 4 }] });
  served.set('cdn.example.com/a.jpg', { status: 200, chunks: [Buffer.alloc(3000, 1), Buffer.alloc(3000, 2)] });
  let got = await fetchLink('https://cdn.example.com/a.jpg', { maxBytes: 10_000, lookup, request });
  assert.equal(got.ok, true);
  assert.equal(got.bytes.length, 6000);
  assert.equal(served.connectedTo, '93.184.216.34');
  got = await fetchLink('https://cdn.example.com/a.jpg', { maxBytes: 5000, lookup, request });
  assert.deepEqual(got, { ok: false, why: 'size' });
  served.set('cdn.example.com/big.jpg', { status: 200, headers: { 'content-length': '999999' }, chunks: [Buffer.alloc(10)] });
  assert.deepEqual(await fetchLink('https://cdn.example.com/big.jpg', { maxBytes: 5000, lookup, request }), { ok: false, why: 'size' });
  served.set('cdn.example.com/go', { status: 302, headers: { location: 'https://evil.example.com/x' } });
  assert.deepEqual(await fetchLink('https://cdn.example.com/go', { maxBytes: 5000, lookup, request }), { ok: false, why: 'link_down' });
  served.set('cdn.example.com/http', { status: 301, headers: { location: 'http://cdn.example.com/a.jpg' } });
  assert.deepEqual(await fetchLink('https://cdn.example.com/http', { maxBytes: 10_000, lookup, request }), { ok: false, why: 'link_down' });
  served.set('cdn.example.com/rel', { status: 307, headers: { location: '/a.jpg' } });
  assert.equal((await fetchLink('https://cdn.example.com/rel', { maxBytes: 10_000, lookup, request })).ok, true);
  assert.deepEqual(await fetchLink('https://evil.example.com/a.jpg', { maxBytes: 5000, lookup, request }), { ok: false, why: 'link' });
  assert.deepEqual(await fetchLink('https://cdn.example.com/missing', { maxBytes: 5000, lookup, request }), { ok: false, why: 'link_down' });
});

test('a link becomes an upload: a picture looked at at once; a clip kept "open", measured by its page from our own address, then looked at', async () => {
  const calls = [];
  const rows = new Map();
  const store = new Map();
  const cfgUp = { passSecret: 'p'.repeat(40), supabaseUrl: 'http://sb.test', supabaseKey: 'k', geminiKey: 'g', geminiModel: 'm' };
  realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const m = /\/rest\/v1\/rpc\/(\w+)$/.exec(u.pathname);
    if (m) {
      const a = JSON.parse(init.body || '{}');
      calls.push(m[1]);
      if (m[1] === 'vid_upload_open') { rows.set(a.p_id, { id: a.p_id, wallet_code: a.p_wallet, kind: a.p_kind, ext: a.p_ext, bytes: a.p_bytes, seconds: a.p_seconds, status: 'open' }); return Response.json({ ok: true }); }
      if (m[1] === 'vid_upload_get') return Response.json(rows.get(a.p_id) || null);
      if (m[1] === 'vid_upload_set') { Object.assign(rows.get(a.p_id), { status: a.p_status, seconds: a.p_seconds ?? rows.get(a.p_id).seconds }); return Response.json(true); }
      return Response.json(null);
    }
    if (u.hostname === 'generativelanguage.googleapis.com') {
      return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ sexual: false, minor: false, famous: false, famousSure: 0, known: false, hateful: false, violent: false, other: false, people: 0, photo: false, youngest: 30, adult: true, explicit: false, child: false, threat: false, ok: true }) }] } }] });
    }
    const st = /\/storage\/v1\/object\/(?:authenticated\/)?agi1-characters\/(.+)$/.exec(u.pathname);
    if (st && (init.method === 'POST' || init.method === 'PUT')) { store.set(decodeURIComponent(st[1]), Buffer.from(await new Response(init.body).arrayBuffer())); return Response.json({ Key: st[1] }); }
    if (st) {
      const f = store.get(decodeURIComponent(st[1]));
      if (!f) return new Response('not found', { status: 404 });
      const r = /bytes=(\d+)-(\d+)/.exec(init.headers?.Range || '');
      if (r) return new Response(f.subarray(+r[1], +r[2] + 1), { status: 206, headers: { 'content-range': `bytes ${r[1]}-${r[2]}/${f.length}` } });
      return new Response(f, { status: 200 });
    }
    if (u.pathname.startsWith('/storage/v1/object/agi1-characters') && init.method === 'DELETE') return Response.json([]);
    if (u.pathname.startsWith('/storage/v1/object/list/')) return Response.json([]);
    return new Response('?', { status: 599 });
  };
  try {
    // a picture (a PNG made here): made plain, looked at, kept, "ok"; its ticket shows it back
    const sharp = (await import('sharp')).default;
    const noise = Buffer.alloc(160 * 120 * 3);
    for (let i = 0; i < noise.length; i++) noise[i] = (i * 7919) % 251;
    const png = await sharp(noise, { raw: { width: 160, height: 120, channels: 3 } }).png().toBuffer();
    const pic = await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'image', url: 'https://cdn.example.com/a.png', consent: true, id: ID, fetcher: async () => ({ ok: true, bytes: png }) });
    assert.equal(pic.ok, true, JSON.stringify(pic) + ' ' + calls.join(','));
    assert.equal(rows.get(ID).status, 'ok');
    assert.ok(store.get(filePath(ID, 'jpg')).subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])));
    const t = readTicket(cfgUp.passSecret, pic.ticket);
    assert.equal(t.l, 1);
    const shown = await viewUpload(cfgUp, t, null);
    assert.equal(shown.status, 200);
    assert.equal(shown.headers['Content-Type'], 'image/jpeg');
    // not a picture, a sound that isn't one, no consent, a link that didn't answer
    assert.equal((await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'image', url: 'https://x.example.com/a', consent: true, id: ID2, fetcher: async () => ({ ok: true, bytes: Buffer.from('<html>hi</html>') }) })).why, 'link_kind');
    assert.equal((await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'audio', url: 'https://x.example.com/a', consent: true, id: ID2, fetcher: async () => ({ ok: true, bytes: png }) })).why, 'link_kind');
    assert.equal((await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'image', url: 'https://x.example.com/a', consent: false, id: ID2, fetcher: async () => ({ ok: true, bytes: png }) })).why, 'consent');
    assert.equal((await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'video', url: 'https://x.example.com/a', consent: true, id: ID2, fetcher: async () => ({ ok: false, why: 'link_down' }) })).why, 'link_down');
    // a sound (a WAV: its length measured by the page): kept "open", then done with the page's seconds
    const ID3 = 'AAAAAAAAAAAAAAAAAAAAAA';
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.alloc(40000, 3)]);
    const snd = await fromLink(cfgUp, { code: 'w'.repeat(20), kind: 'audio', url: 'https://x.example.com/s.wav', consent: true, id: ID3, fetcher: async () => ({ ok: true, bytes: wav }) });
    assert.equal(snd.ok, true);
    assert.equal(rows.get(ID3).status, 'open');
    const ts = readTicket(cfgUp.passSecret, snd.ticket);
    const part = await viewUpload(cfgUp, ts, 'bytes=0-99');
    assert.equal(part.status, 206);
    assert.equal(part.body.length, 100);
    assert.equal(part.headers['Content-Range'], `bytes 0-99/${wav.length}`);
    assert.equal((await viewUpload(cfgUp, { ...ts, w: 'someone-else-entirely' }, null)).status, 404);
    assert.equal((await viewUpload(cfgUp, { ...ts, l: undefined }, null)).status, 404);
    const done = await finish(cfgUp, ts, { seconds: 7.4 });
    assert.equal(done.ok, true);
    assert.equal(done.seconds, 7.4);
    assert.equal(rows.get(ID3).status, 'ok');
    assert.ok(calls.includes('vid_upload_open'));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the video service's errors, sorted; its key and signed addresses never in a message", () => {
  assert.equal(fhError(401, {}).why, 'key');
  assert.equal(fhError(402, {}).why, 'balance');
  assert.equal(fhError(403, { error: { message: 'insufficient balance' } }).why, 'balance');
  assert.equal(fhError(403, { error: { message: 'model not enabled' } }).why, 'access');
  assert.equal(fhError(400, {}).why, 'bad');
  assert.equal(fhError(404, {}).why, 'gone');
  assert.equal(fhError(409, {}).why, 'later');
  assert.equal(fhError(429, {}).why, 'busy');
  assert.equal(fhError(503, {}).why, 'down');
  const e = fhError(400, { error: { message: 'bad key sk-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 at https://x/y?access=SECRET&e=1' } }, 'sk-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
  assert.doesNotMatch(e.message, /ABCDEFGHIJ|SECRET/);
  assert.equal(scrubFh('Authorization: Bearer abc.def.ghi'), 'Authorization: Bearer ***');
  // a failed task's own words decide: refused, a setting, or just not made
  assert.equal(failWhy({ text: 'content moderation: sensitive' }), 'refused');
  assert.equal(failWhy({ text: 'duration exceeds the limit' }), 'settings');
  assert.equal(failWhy({ text: 'the model could not make it' }), 'failed');
  assert.equal(failWhy({ why: 'balance' }), 'service');
  assert.equal(failWhy({ why: 'lost' }), 'busy');
});

test('only the video service’s own addresses are followed: its file store and its finished files', () => {
  assert.ok(isAssetUrl('https://www.framehush.com/v1/studio-assets/abc123.jpg?access=x&e=1'));
  assert.ok(!isAssetUrl('https://evil.example/v1/studio-assets/abc123.jpg'));
  assert.ok(isContentUrl('https://www.framehush.com/v1/tasks/task_abc123/artifacts/video/content?access=sig'));
  assert.ok(!isContentUrl('https://www.framehush.com.evil.example/v1/tasks/task_abc123/artifacts/video/content'));
  assert.ok(TASK_ID.test('task_abc123') && !TASK_ID.test('../etc'));
});

// ---------- the video service, faked ----------
let realFetch;
beforeEach(() => { realFetch = globalThis.fetch; _resetFh(); });
afterEach(() => { globalThis.fetch = realFetch; _resetFh(); });
const cfg = { fhKey: 'sk-testtesttesttesttesttesttesttest' };

test("what each model can do is read from the video service, and one its key can't use is down", async () => {
  const asked = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(init.headers.Authorization, `Bearer ${cfg.fhKey}`);
    const b = JSON.parse(init.body);
    asked.push(b.model);
    if (b.model === FH_MODEL.magi2) return Response.json({ error: { message: 'model not enabled for this key' } }, { status: 403 });
    return Response.json({ id: b.model, status: 'available', generation_ready: true });
  };
  const s = await fhSpecs(cfg, { now: 1 });
  assert.equal(asked.length, Object.keys(FH_MODEL).length);
  assert.ok(s.down.has('magi2'));
  assert.ok(!s.down.has('sd25'));
});

test("a task's state, and a create whose answer has no task id is 'lost' (never sent again by itself)", async () => {
  globalThis.fetch = async () => Response.json({ id: 'task_abc123', status: 'failed', progress: 40, error: { code: 'x', message: 'bad https://a/b?signature=SECRET' } });
  const t = await fhTask(cfg, 'task_abc123');
  assert.equal(t.status, 'failed');
  assert.doesNotMatch(t.error.text, /SECRET/);
  globalThis.fetch = async () => Response.json({ status: 'queued' });
  await assert.rejects(fhCreate(cfg, { model: 'x' }), (e) => e.why === 'lost');
  globalThis.fetch = async () => Response.json({ code: 'task_failed', message: 'nope' });
  await assert.rejects(fhCreate(cfg, { model: 'x' }), (e) => e.why === 'bad');
  await assert.rejects(fhTask(cfg, '../../etc/passwd'), (e) => e.why === 'bad');
});

// ---------- uploads ----------
test('uploads: files are what their bytes say, tickets are signed and short-lived, names are ours', () => {
  assert.equal(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'jpg');
  assert.equal(sniff(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(8)])), 'mp4');
  assert.equal(sniff(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypqt  '), Buffer.alloc(8)])), 'mov');
  assert.equal(sniff(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE')])), 'wav');
  assert.equal(sniff(Buffer.from('<html><script>alert(1)</script>')), null);
  assert.equal(sniff(Buffer.from('89504e470d0a1a0a0000000000000000', 'hex')), null);   // a PNG: the page sends pictures as JPEG
  const secret = 's'.repeat(40);
  const t = makeTicket(secret, { u: ID, w: 'code', k: 'image' }, 1000);
  assert.equal(readTicket(secret, t, 1000 + 60_000).u, ID);
  assert.equal(readTicket(secret, t, 1000 + VUP.TICKET_MS + 1), null);
  assert.equal(readTicket('x'.repeat(40), t, 1000), null);
  assert.equal(readTicket(secret, `${t}x`, 1000), null);
  assert.equal(filePath(ID, 'jpg'), `vup/${ID}.jpg`);
  assert.equal(partPath(ID, 2), `vid/${ID}/v2.mp4`);
});

test("a page sees its video's own fields only: never the service's task, model names or what it cost the studio", () => {
  const v = jobView({
    id: ID, tool: 'text', model: 'seedance', prompt: 'p', res: '4k', seconds: 5, ratio: '16:9', cost: 45, status: 'done',
    task: 'task_secret1', route: 'sd25', usd: 0.45, request: { model: 'seedance-2-5' }, created_at: '2026-11-29T00:00:00Z', done_at: '2026-11-29T00:05:00Z',
    bytes: 4_000_000, parts: 1, part_size: 33554432, poster: true, frame: true, settings: { images: [ID2], vidSeconds: 0 },
  });
  const text = JSON.stringify(v);
  assert.doesNotMatch(text, /task_secret1|seedance-2-5|framehush|"usd"|sd25/i);
  assert.equal(v.hevc, true);
  assert.deepEqual(v.refs.images, [ID2]);
  assert.equal(TAG.subarray(4, 8).toString('latin1'), 'uuid');
});

// ---------- the page ----------
test('the addresses: under /studio on agi1.app, at the top on studio.agi1.app; the team’s tools have their own page', () => {
  assert.equal(baseOf('/studio/create'), '/studio');
  assert.equal(baseOf('/create'), '');
  assert.equal(hrefFor('/studio', '/'), '/studio');
  assert.equal(hrefFor('', '/'), '/');
  assert.equal(hrefFor('/studio', '/pricing'), '/studio/pricing');
  const v = (p, b = '/studio') => parseRoute(p, '', b).view;
  assert.equal(v('/studio'), 'home');
  assert.equal(v('/studio/explore'), 'home');
  assert.equal(v('/studio/create'), 'create');
  assert.equal(v('/studio/library'), 'library');
  assert.equal(v('/studio/me'), 'library');
  assert.equal(parseRoute(`/studio/v/${ID}`, '', '/studio').id, ID);
  assert.equal(v('/studio/pricing'), 'pricing');
  assert.equal(v('/studio/help/'), 'help');
  assert.equal(v('/studio/owner'), 'owner');
  assert.equal(v('/studio/mod'), 'team');
  assert.equal(v(`/studio/i/${ID}`), 'moved');
  assert.equal(v(`/studio/3d/${ID}`), 'moved');
  assert.equal(v(`/studio/${ID}`), 'moved');
  assert.equal(v('/studio/nope'), 'missing');
  assert.equal(v('/create', ''), 'create');
  assert.equal(v('/owner', ''), 'owner');
  assert.equal(v('/mod', ''), 'team');
});

test('studio.html is the video studio: its own look and code, no theme switch, its link preview', () => {
  const html = read('studio.html');
  assert.match(html, /<script type="module" src="\/src\/video-studio\/main\.js"><\/script>/);
  assert.doesNotMatch(html, /src\/studio\/app\.js|theme\.js|data-theme-toggle|data-skin-toggle/);
  assert.match(html, /data-vs-view/);
  assert.match(html, /data-vs-account/);
  assert.match(html, /<span class="vs-beta" aria-hidden="true">BETA<\/span>/, 'BETA beside the name (2026-11-30)');
  assert.match(html, /aria-label="AGI Studio beta: home"/);
  // with BETA there, the bar makes room: one line of links on a tablet (the wallet a dot), tighter on a small phone
  const css = read('src/styles/video-studio.css');
  assert.match(css, /\.vs-nav a \{[^}]*white-space: nowrap;/);
  assert.match(css, /@media \(min-width: 761px\) and \(max-width: 900px\) \{\s*\.vs-bar \.vs-who-addr \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 420px\) \{[^@]*\.vs-beta \{/);
  assert.match(css, /@media \(max-width: 350px\) \{ \.vs-logo-mark \{ display: none; \} \}/);
  assert.match(html, /<meta property="og:image" content="__SITE__\/cards\/studio\.jpg" \/>/);
  assert.ok(existsSync(new URL('../public/cards/studio.jpg', import.meta.url)));
  assert.match(html, /Seedance 2\.5 in 4K for \$0\.09 a second/);
  assert.match(html, /Not financial advice/);
  // the app from before stays for the owner's and the team's tools only, not indexed
  const team = read('studio-team.html');
  assert.match(team, /<script type="module" src="\/src\/studio\/app\.js"><\/script>/);
  assert.match(team, /<meta name="robots" content="noindex" \/>/);
});

test("vercel.json and the dev server open the team's page before the studio's own addresses", () => {
  const v = JSON.parse(read('vercel.json'));
  const i = (src, host = null) => v.rewrites.findIndex((r) => r.source === src && (host ? r.has?.[0]?.value === host : !r.has));
  assert.ok(i('/studio/mod') >= 0 && i('/studio/mod') < i('/studio/:path+'));
  assert.equal(v.rewrites[i('/studio/mod')].destination, '/studio-team');
  assert.ok(i('/mod', 'studio.agi1.app') >= 0 && i('/mod', 'studio.agi1.app') < i('/:path*', 'studio.agi1.app'));
  // (2026-12-01) the owner's tools are the video studio's own now: no rewrite sends /studio/owner to the page from before
  assert.ok(!v.rewrites.some((r) => /owner/.test(r.source) && r.destination === '/studio-team'));
  const vite = read('vite.config.js');
  assert.match(vite, /studioTeam: 'studio-team\.html'/);
  assert.ok(vite.indexOf('studio-team.html${q}') < vite.indexOf("/^\\/studio\\/.+/.test(path)"));
  assert.match(read('scripts/share-pages.js'), /'dist\/studio-team\.html'/);
  assert.match(read('scripts/share-pages.js'), /'studio\.jpg'/);
});

test("the video studio's code never shows the video service's name, never builds HTML from strings, never asks a wallet to send", () => {
  const dir = new URL('../src/video-studio/', import.meta.url);
  const files = ['studio.html', 'src/styles/video-studio.css', ...readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => `src/video-studio/${f}`),
    ...readdirSync(new URL('views/', dir)).map((f) => `src/video-studio/views/${f}`)];
  for (const f of files) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');   // its code, not its comments
    assert.doesNotMatch(s, /framehush|frame hush/i, f);
    assert.doesNotMatch(s, /\binnerHTML\b|outerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, f);
    assert.doesNotMatch(s, /eth_sendTransaction|wallet_switchEthereumChain|eth_signTypedData/, f);
    assert.doesNotMatch(s, /\bstyle=["']/, `${f}: an inline style (the site's CSP)`);
  }
  // its pictures: nothing from another site
  assert.doesNotMatch(read('src/video-studio/showcase.js'), /https?:\/\//);
  // every clip and poster the home page lists is in public/video-studio/, and nothing there is left unused
  const show = read('src/video-studio/showcase.js');
  const listed = [...show.matchAll(/'\/video-studio\/([a-z0-9-]+\.(?:mp4|webp))'/g)].map((m) => m[1]);
  assert.ok(listed.length >= 10, `${listed.length} files listed`);   // the hero's 2 and the reel's 4 pairs
  for (const f of listed) assert.ok(existsSync(new URL(`../public/video-studio/${f}`, import.meta.url)), f);
  assert.deepEqual(readdirSync(new URL('../public/video-studio/', import.meta.url)).sort(), [...new Set(listed)].sort());
  // the hero's counter: the price is for the whole seconds its label says (it read "$0.15 / 1 second of 4K" before)
  const home = read('src/video-studio/views/home.js');
  assert.match(home, /const whole = Math\.floor\(s\);\s*cost\.textContent = `\$\$\{\(whole \* RATE\)\.toFixed\(2\)\}`;/);
  assert.doesNotMatch(home, /\(s \* RATE\)/);
  // a phone's 4:5 frame gets the tall cut, at the same width as the stylesheet's
  assert.match(home, /matchMedia\('\(max-width: 900px\)'\)/);
  assert.match(read('src/styles/video-studio.css'), /@media \(max-width: 900px\) \{\s*\.vs-hero \.vs-vf \{ aspect-ratio: 4 \/ 5;/);
});

test("every code our server answers with is a sentence on the page (never the generic one), and every failure's too", () => {
  const api = read('server/vid-api.js');
  const codes = [...api.matchAll(/^\s+((?:[a-z_]+: \d{3}, )+[a-z_]+: \d{3},?)$/gm)].flatMap((m) => [...m[1].matchAll(/([a-z_]+): \d{3}/g)].map((x) => x[1]));
  assert.ok(codes.length > 40);
  const generic = W.errorText({ error: 'zzz' });
  const skip = new Set(['bad', 'tool', 'model', 'prompt', 'refs', 'needs', 'kind', 'ratio', 'done', 'gone', 'not_yours']);
  for (const c of codes) if (!skip.has(c)) assert.notEqual(W.errorText({ error: c }, { model: 'seedance', res: '4k' }), generic, c);
  for (const why of ['refused', 'filtered', 'settings', 'timeout', 'expired', 'busy', 'service', 'too_big', 'failed']) assert.ok(W.failText(why).length > 8, why);
  assert.doesNotMatch(W.errorText({ error: 'cooldown' }), /tomorrow/i);
  assert.match(W.errorText({ error: 'short', cost: 45, have: 10 }), /45 credits.*10 credits/);
  assert.match(W.errorText({ error: 'tags', tags: ['@image3'] }), /@image3/);
});

test('the words: money is never a promise, and the price page says "at cost" and "not financial advice"', () => {
  const all = ['src/video-studio/views/home.js', 'src/video-studio/views/pricing.js', 'src/video-studio/views/help.js', 'src/video-studio/main.js', 'studio.html'].map(read).join('\n');
  assert.doesNotMatch(all, /guaranteed|profit|returns on|to the moon|buy \$AGI|pump/i);
  assert.match(read('src/video-studio/views/pricing.js'), /at what it costs us/);
  assert.match(read('src/video-studio/views/pricing.js'), /not an investment\. Not financial advice/);
  assert.match(read('src/video-studio/main.js'), /Credits have no cash value/);
  // "the cheapest" is said as what we found, never as a fact about every site
  assert.doesNotMatch(all, /cheapest (?:in the world|anywhere|on the market)/i);
});

// (2026-12-01; the owner: "????" at "The model couldn't use these settings. Your credits are back.") Seedance 2.5's cheapest route
// turned shots down at once with "size 不符合已配置分辨率及画幅；不自动更改尺寸": a picture of another shape than the video's
test("a shot's pictures are made the frame's own size for the routes that need it: a first frame filled, a reference shown whole", async () => {
  assert.deepEqual(frameSize('480p', '16:9'), { w: 854, h: 480 });
  assert.deepEqual(frameSize('1080p', '21:9'), { w: 2520, h: 1080 });
  assert.deepEqual(frameSize('720p', '9:16'), { w: 720, h: 1280 });
  assert.deepEqual(frameSize('4k', '1:1'), { w: 2160, h: 2160 });
  assert.deepEqual(frameSize('1080p', '3:4'), { w: 1080, h: 1440 });
  for (const r of Object.keys(C.RATIOS)) for (const res of ['480p', '720p', '1080p', '4k']) { const f = frameSize(res, r); assert.ok(f.w % 2 === 0 && f.h % 2 === 0, `${res} ${r}`); }
  assert.equal(FITS_PICTURES('sd25'), true);
  assert.equal(FITS_PICTURES('sd25-b'), true);
  assert.equal(FITS_PICTURES('sd25-pro'), false);                 // the official API fits pictures itself
  assert.equal(FITS_PICTURES('sd25-flash'), false);
  const A = 'A'.repeat(22), B = 'B'.repeat(22), Cc = 'C'.repeat(22);
  assert.deepEqual(picturesFit({ tool: 'image', res: '480p', ratio: '21:9', images: [A, B] }), { [A]: { w: 1120, h: 480, mode: 'cover' }, [B]: { w: 1120, h: 480, mode: 'contain' } });
  assert.deepEqual(Object.values(picturesFit({ tool: 'frames', res: '720p', ratio: '16:9', images: [A, B, Cc] })).map((x) => x.mode), ['cover', 'cover', 'contain']);
  assert.deepEqual(Object.values(picturesFit({ tool: 'refs', res: '1080p', ratio: '9:16', images: [A] })), [{ w: 1080, h: 1920, mode: 'contain' }]);
  assert.equal(picturesFit({ tool: 'edit', res: '1080p', ratio: null, images: [A] }), null);
  assert.equal(picturesFit({ tool: 'text', res: '1080p', ratio: '16:9', images: [] }), null);
  // the picture itself: exactly the frame's size, whatever its own shape
  const { loadSharp } = await import('../server/studio-files.js');
  const sharp = await loadSharp();
  const tall = await sharp({ create: { width: 300, height: 600, channels: 3, background: { r: 200, g: 40, b: 90 } } }).jpeg().toBuffer();
  for (const [w, h, mode] of [[1120, 480, 'contain'], [854, 480, 'cover'], [480, 854, 'contain'], [480, 480, 'cover']]) {
    const out = await sharp(await fitFrame(tall, { w, h, mode }, { sharp })).metadata();
    assert.deepEqual([out.width, out.height, out.format], [w, h, 'jpeg'], `${w}×${h} ${mode}`);
  }
  // turned down at once or failed asynchronously: cycles through eligible routes within REROUTE.MORE (never on key/balance/lost)
  assert.ok(REROUTE.MORE <= 1.5 && REROUTE.TRIES >= 2 && REROUTE.ASYNC_TRIES >= 1);
  const src = read('server/vid-jobs.js');
  assert.match(src, /canRerouteSync\(err\) && q && !s\.final/);
  assert.match(src, /maxCredits: Math\.ceil\(credits \* REROUTE\.MORE\)/);
  assert.match(src, /const canRerouteSync = \(err\) => \['bad', 'access', 'gone', 'down'\]\.includes\(err\?\.why\)/);
  assert.match(W.failText('settings'), /resolution or aspect ratio/);
});

test('smart route cycling: cheapest first, distinct higher-pass pools on safety blocks, strict cost cap and rolling cooloff', async () => {
  // 480p 5s no video ref: #39 ($0.175) -> #41 ($0.20) -> #18 ($0.225); on safety prefer #18 (100% SR) before #41
  const q480 = { res: '480p', seconds: 5, ratio: '16:9', img: 1, vid: 0, aud: 0 };
  const c480 = C.pickRoute('seedance', q480);
  assert.equal(c480.route, 'sd25');
  assert.deepEqual(C.routeChain('seedance', q480, { tried: new Set(['sd25']), maxCredits: Math.ceil(c480.credits * REROUTE.MORE) }).map((x) => x.route), ['sd25-b', 'sd25-480']);
  assert.deepEqual(C.routeChain('seedance', q480, { tried: new Set(['sd25']), maxCredits: Math.ceil(c480.credits * REROUTE.MORE), preferSafe: true }).map((x) => x.route), ['sd25-480', 'sd25-b']);

  // 720p 5s no video ref: #39 ($0.235) -> #19 ($0.35) & #41 ($0.25) reachable, #5 ($1.20 flat = 5x) strictly blocked!
  const q720Short = { res: '720p', seconds: 5, ratio: '9:16', img: 1, vid: 0, aud: 0 };
  const c720Short = C.pickRoute('seedance', q720Short);
  assert.equal(c720Short.route, 'sd25');
  assert.deepEqual(C.routeChain('seedance', q720Short, { tried: new Set(['sd25']), maxCredits: Math.ceil(c720Short.credits * REROUTE.MORE), preferSafe: true }).map((x) => x.route), ['sd25-720', 'sd25-b']);
  assert.deepEqual(C.routeChain('seedance', q720Short, { tried: new Set(['sd25']), maxCredits: Math.ceil(c720Short.credits * REROUTE.MORE), preferSafe: false }).map((x) => x.route), ['sd25-b', 'sd25-720']);

  // 720p 4s no video ref: #41 (min 5s) & #5 (min 5s) excluded, #19 ($0.28) reachable
  const q720Four = { res: '720p', seconds: 4, ratio: '16:9', img: 0, vid: 0, aud: 0 };
  assert.deepEqual(C.routeChain('seedance', q720Four, { tried: new Set(['sd25']), maxCredits: Math.ceil(C.pickRoute('seedance', q720Four).credits * REROUTE.MORE), preferSafe: true }).map((x) => x.route), ['sd25-720']);

  // 720p 18s no video ref: #5 ($1.20 flat, 91.7% SR) is cheaper than #19 ($1.26) and comes first on safety!
  const q720Med = { res: '720p', seconds: 18, ratio: '9:16', img: 1, vid: 0, aud: 0 };
  const c720Med = C.pickRoute('seedance', q720Med);
  assert.equal(c720Med.route, 'sd25');
  assert.deepEqual(C.routeChain('seedance', q720Med, { tried: new Set(['sd25']), maxCredits: Math.ceil(c720Med.credits * REROUTE.MORE), preferSafe: true }).map((x) => x.route), ['sd25-clip', 'sd25-720', 'sd25-b']);

  // 720p 30s no video ref: #5 ($1.20 flat) is already primary; fallbacks are #39 ($1.41) then #41 ($1.50), never #19 ($2.10)
  const q720Long = { res: '720p', seconds: 30, ratio: '9:16', img: 1, vid: 0, aud: 0 };
  const c720Long = C.pickRoute('seedance', q720Long);
  assert.equal(c720Long.route, 'sd25-clip');
  assert.deepEqual(C.routeChain('seedance', q720Long, { tried: new Set(['sd25-clip']), maxCredits: Math.ceil(c720Long.credits * REROUTE.MORE) }).map((x) => x.route), ['sd25', 'sd25-b']);

  // With user video ref: no-video-ref routes (#18, #19, #5) are excluded
  const qVid = { res: '720p', seconds: 10, ratio: '16:9', img: 1, vid: 1, aud: 0, vidSeconds: 6 };
  assert.deepEqual(C.routeChain('seedance', qVid, { tried: new Set(['sd25']), maxCredits: Math.ceil(C.pickRoute('seedance', qVid).credits * REROUTE.MORE), preferSafe: true }).map((x) => x.route), ['sd25-b']);

  // Rolling route health cooloff
  _resetRouteHealth();
  const T0 = 1_796_000_000_000;
  noteRouteFail('sd25', T0);
  assert.equal(coolRoutes(T0).has('sd25'), false);
  noteRouteFail('sd25', T0 + 1000);
  assert.equal(coolRoutes(T0 + 2000).has('sd25'), true);
  assert.equal(coolRoutes(T0 + REROUTE.COOL_MS + 2000).has('sd25'), false);
  noteRouteFail('sd25', T0);
  noteRouteFail('sd25', T0 + 100);
  noteRouteOk('sd25');
  assert.equal(coolRoutes(T0 + 200).has('sd25'), false);
});

test('async poll failover cycles on upstream safety block, strips optional continuity @video1, and stays safe on older SQL', async () => {
  _resetRouteHealth();
  _resetEstimates();
  const NOW = Date.parse('2026-12-03T00:00:00Z');
  const testCfg = {
    passSecret: 'p'.repeat(40), supabaseUrl: 'https://fake.supabase.co', supabaseKey: 'k',
    fhKey: 'sk-test-route-cycling-key', geminiKey: 'g', geminiModel: 'm', vidActiveCap: 4, vidDayCap: 100,
  };

  // 1. 720p Extend shot on sd25 with optional clipAnchor @video1 fails safety asynchronously -> cycles to sd25-720 without @video1!
  const submitted = [];
  const reroutes = [];
  let failedCalls = 0;
  let oldSqlMode = false;
  const job720 = {
    id: ID, wallet_code: 'w'.repeat(32), tool: 'extend', model: 'seedance', route: 'sd25',
    prompt: 'she walks into the glowing neon market', res: '720p', seconds: 5, ratio: '9:16',
    draft: false, cost: 24, usd: 0.235, status: 'making', task: 'task_firstfail01', tries: 0,
    created_at: new Date(NOW - 60_000).toISOString(), sent_at: new Date(NOW - 55_000).toISOString(),
    settings: { images: [], videos: [], audios: [], vidSeconds: 0, final: false, tried: ['sd25'], clipAnchor: true, anchorImgTag: '@image2' },
    request: {
      model: FH_MODEL.sd25, duration: 5, ratio: '9:16', resolution: '720p',
      prompt: 'Continue seamlessly from the exact ending of @video1 with zero cut, opening directly on @image1 as the first frame. she walks into the glowing neon market',
      images: ['https://www.framehush.com/v1/studio-assets/last.jpg', 'https://www.framehush.com/v1/studio-assets/anchor.jpg'],
      videos: [{ url: 'https://www.framehush.com/v1/studio-assets/prev.mp4', duration: 5 }],
    },
  };
  let activeJob = structuredClone(job720);
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://fake.supabase.co/rest/v1/rpc/')) {
      const fn = u.split('/rpc/')[1];
      const b = JSON.parse(init.body || '{}');
      if (fn === 'vid_lease') return Response.json(true);
      if (fn === 'vid_get') return Response.json(activeJob);
      if (fn === 'vid_reroute') {
        if (oldSqlMode && 'p_task' in b) return Response.json({ code: 'PGRST202', message: 'Could not find the function public.vid_reroute' }, { status: 404 });
        reroutes.push(b);
        if (b.p_task) {
          activeJob = { ...activeJob, route: b.p_route, usd: b.p_usd, request: b.p_request, task: b.p_task, settings: b.p_settings, tries: activeJob.tries + 1, progress: 0 };
        }
        return Response.json(true);
      }
      if (fn === 'vid_fail') { failedCalls += 1; return Response.json({ ok: true, refunded: true }); }
      if (fn === 'vid_step') return Response.json(true);
      return Response.json(null);
    }
    if (u.endsWith('/v1/video-studio/capabilities')) {
      const b = JSON.parse(init.body || '{}');
      return Response.json({ id: b.model, status: 'available', generation_ready: true });
    }
    if (u.includes('/v1/videos/task_firstfail01')) {
      return Response.json({ id: 'task_firstfail01', status: 'failed', progress: 100, error: { code: 'task_failed', message: '本次请求未通过安全审核，请调整提示词或参考素材后重试。' } });
    }
    if (u.endsWith('/v1/videos') && init.method === 'POST') {
      const b = JSON.parse(init.body || '{}');
      submitted.push(b);
      return Response.json({ id: `task_cycled00${submitted.length}`, status: 'queued', progress: 0 });
    }
    return new Response('unexpected', { status: 599 });
  };

  const res1 = await poll(testCfg, activeJob, { now: NOW, force: true });
  assert.equal(res1.state, 'making');
  assert.equal(res1.rerouted, true);
  assert.equal(failedCalls, 0);
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].model, FH_MODEL['sd25-720']);           // jumped straight to #19 (no-video-ref pool)
  assert.equal(submitted[0].videos, undefined);                      // optional continuity @video1 stripped!
  assert.doesNotMatch(submitted[0].prompt, /@video1/);               // no dangling @video1 tag!
  assert.match(submitted[0].prompt, /@image1.*@image2/);             // kept opening frame + Shot 1 anchor!
  assert.equal(submitted[0].size, undefined);                        // never sends conflicting size!
  assert.equal(activeJob.route, 'sd25-720');
  assert.equal(activeJob.task, 'task_cycled001');
  assert.deepEqual(activeJob.settings.tried, ['sd25', 'sd25-720']);

  // 2. Single-route 4K shot with optional continuity @video1 -> retries once on sd25 without @video1!
  submitted.length = 0; reroutes.length = 0; failedCalls = 0;
  activeJob = {
    ...structuredClone(job720),
    res: '4k', cost: 45, usd: 0.45,
    request: { ...structuredClone(job720.request), resolution: '4K' },
  };
  const res4k = await poll(testCfg, activeJob, { now: NOW, force: true });
  assert.equal(res4k.state, 'making');
  assert.equal(res4k.rerouted, true);
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].model, FH_MODEL.sd25);
  assert.equal(submitted[0].resolution, '4K');
  assert.equal(submitted[0].videos, undefined);
  assert.doesNotMatch(submitted[0].prompt, /@video1/);
  assert.equal(activeJob.settings.strippedClip, true);

  // 3. Old 4-arg vid_reroute (PGRST202): probes BEFORE fhCreate, never orphans a billable task, fails cleanly as 'filtered'
  submitted.length = 0; failedCalls = 0; oldSqlMode = true;
  activeJob = structuredClone(job720);
  const resOld = await poll(testCfg, activeJob, { now: NOW, force: true });
  assert.equal(resOld.state, 'failed');
  assert.equal(submitted.length, 0);
  assert.equal(failedCalls, 1);

  // 4. makeShot() proactive cooloff + sync reroute: after 2 failures on sd25, starts straight on sd25-720 at quoted 24 credits!
  _resetRouteHealth();
  _resetEstimates();
  oldSqlMode = false;
  submitted.length = 0;
  noteRouteFail('sd25', NOW - 1000);
  noteRouteFail('sd25', NOW - 500);
  let startedRow = null;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://fake.supabase.co/rest/v1/rpc/')) {
      const fn = u.split('/rpc/')[1];
      const b = JSON.parse(init.body || '{}');
      if (fn === 'vid_start') { startedRow = b; return Response.json({ ok: true, credits: { paid: 500, free: 0, bonus: 0 } }); }
      if (fn === 'vid_sent') return Response.json(true);
      if (fn === 'vid_reroute') return Response.json(true);
      if (fn === 'vid_fail') return Response.json({ ok: true, refunded: true });
      return Response.json(null);
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ sexual: false, minor: false, famous: false, famousSure: 0, known: false, hateful: false, violent: false, other: false, ok: true }) }] } }] });
    }
    if (u.endsWith('/v1/video-studio/capabilities')) {
      const b = JSON.parse(init.body || '{}');
      return Response.json({ id: b.model, status: 'available', generation_ready: true });
    }
    if (u.endsWith('/v1/video-studio/estimate')) return Response.json({ available: true, usd: 0.35 });
    if (u.endsWith('/v1/videos') && init.method === 'POST') {
      const b = JSON.parse(init.body || '{}');
      submitted.push(b);
      return Response.json({ id: 'task_proactive1', status: 'queued', progress: 0 });
    }
    return new Response('unexpected', { status: 599 });
  };
  const made = await makeShot(testCfg, {
    wallet: '0x1234567890abcdef1234567890abcdef12345678',
    input: { tool: 'text', model: 'seedance', res: '720p', seconds: 5, ratio: '9:16', prompt: 'A calm mountain lake at sunrise' },
    cost: 24,
    now: NOW,
  });
  assert.equal(made.ok, true);
  assert.equal(made.cost, 24);                                        // user still pays the quoted 24 credits!
  assert.equal(made.rerouted, true);
  assert.equal(startedRow.p_route, 'sd25-720');                       // skipped cooled-off sd25 proactively!
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].model, FH_MODEL['sd25-720']);
  assert.equal(submitted[0].size, undefined);
  _resetRouteHealth();
});

test('supabase/videos.sql has every function our server calls, locked to the server, and says when it ran', () => {
  const sql = read('supabase/videos.sql');
  const used = new Set();
  for (const f of ['server/vid-jobs.js', 'server/vid-api.js', 'server/vid-uploads.js', 'server/vid-me.js', 'server/vid-boards.js', 'server/vid-join.js', 'server/vid-frames.js']) for (const m of read(f).matchAll(/'(vid_[a-z_]+)'/g)) used.add(m[1]);
  assert.ok(used.size >= 12);
  for (const fn of used) {
    assert.match(sql, new RegExp(`create or replace function public\\.${fn}\\(`), fn);
    assert.match(sql.slice(sql.indexOf('-- ---------- only our server')), new RegExp(`'${fn}\\(`), `${fn}: only our server may call it`);
    assert.match(read('server/limits.js'), new RegExp(`'${fn}'`), `${fn}: in limits.js's missing list`);
  }
  assert.match(sql, /revoke all on table public\.agi1_vid_jobs, public\.agi1_vid_uploads from anon, authenticated/);
  assert.match(sql, /alter table public\.agi1_vid_jobs enable row level security/);
  assert.match(sql, /videos_ready/);
  assert.equal((sql.match(/create or replace function public\./g) || []).length, (sql.match(/set search_path = public/g) || []).length);
});

test("the tests that run the studio's server clear the video service's key first: never the build's own (2026-11-30)", () => {
  // Vercel's builds run every test with the project's settings: Production has FRAMEHUSH_API_KEY since 2026-11-30, and a
  // test that didn't clear it got another answer from the clock (the BETA badge's first production build failed there)
  for (const f of ['tests/influencer.test.js', 'tests/studio.test.js', 'tests/videos.test.js']) {
    const list = read(f).match(/const SETTINGS = \[([\s\S]*?)\];/)?.[1] || '';
    for (const k of ['FRAMEHUSH_API_KEY', 'STUDIO_VIDEO_KEEP_DAYS', 'FAL_KEY', 'MESHY_API_KEY']) assert.ok(list.includes(`'${k}'`), `${f}: ${k}`);
  }
});

test('the video service’s key is a secret: on the secret check’s list, never with VITE_', () => {
  assert.match(read('scripts/check-secrets.js'), /FRAMEHUSH_API_KEY/);
  assert.match(read('server/config.js'), /fhKey: String\(env\.FRAMEHUSH_API_KEY \|\| ''\)\.trim\(\)/);
  for (const f of readdirSync(new URL('../src/video-studio/', import.meta.url)).filter((x) => x.endsWith('.js'))) assert.doesNotMatch(read(`src/video-studio/${f}`), /FRAMEHUSH|VITE_FH/);
});

// ---------- the owner's tools (2026-12-01; the owner, of the page from before the video studio: "can you also fix this") ----------
test("the owner's video service: off without its key, refused when its last refusal came after the last video it took", async () => {
  const { videoService, refusedText, VIDEO_SERVICE } = await import('../server/inf-admin.js');
  assert.equal(videoService({ fhKey: '' }, null).state, 'off');
  assert.match(videoService({ fhKey: '' }, null).note, /FRAMEHUSH_API_KEY/);
  assert.equal(videoService({ fhKey: 'k' }, null).state, 'unknown');
  const base = { usd: { day: 0.4, week: 9.06, month: 12 }, last_sent: '2026-12-01T10:00:00Z' };
  const ok = videoService({ fhKey: 'k' }, base);
  assert.equal(ok.state, 'ok');
  assert.deepEqual(ok.spent, { day: 0.4, week: 9.06, month: 12 });
  assert.equal(ok.sentAt, Date.parse('2026-12-01T10:00:00Z'));
  // an old refusal (it took videos after it): ok
  assert.equal(videoService({ fhKey: 'k' }, { ...base, last_service: { at: '2026-12-01T09:00:00Z', detail: 'Insufficient balance' } }).state, 'ok');
  // a refusal after the last one it took, or before it took any: refused, in its own words
  const no = videoService({ fhKey: 'k' }, { ...base, last_service: { at: '2026-12-01T11:00:00Z', detail: 'Insufficient balance' } });
  assert.equal(no.state, 'refused');
  assert.equal(no.said, 'Insufficient balance');
  assert.equal(no.refusedAt, Date.parse('2026-12-01T11:00:00Z'));
  assert.equal(videoService({ fhKey: 'k' }, { last_service: { at: '2026-12-01T11:00:00Z', detail: null } }).state, 'refused');
  // its name and links: only for the owner's page (our server sends them; the studio's code never names it)
  assert.equal(no.link, VIDEO_SERVICE.link);
  assert.match(VIDEO_SERVICE.link, /^https:\/\//);
  // the alert on Telegram: when, in its words, where to top it up, and the owner's page
  const t = refusedText(no);
  assert.match(t, /2026-12-01 11:00 UTC/);
  assert.match(t, /"Insufficient balance"/);
  assert.ok(t.includes(VIDEO_SERVICE.link));
  assert.match(t, /https:\/\/www\.agi1\.app\/studio\/owner/);
});

test("the owner's numbers and latest videos: read from videos.sql's two functions, never a prompt; an older videos.sql says so", async () => {
  const { videoAdmin } = await import('../server/inf-admin.js');
  const real = globalThis.fetch;
  const calls = [];
  let answer = 'ok';
  globalThis.fetch = async (url, init) => {
    const fn = String(url).split('/rpc/')[1];
    calls.push([fn, JSON.parse(init.body)]);
    if (answer === 'missing') return Response.json({ code: 'PGRST202', message: 'not found' }, { status: 404 });
    if (answer === 'down') return Response.json({ code: 'XX000', message: 'down' }, { status: 500 });
    if (fn === 'vid_admin_stats') {
      return Response.json({ made: { day: 1, week: 18, month: 20, all: 25 }, seconds: { week: 90, month: 100 }, credits: { day: 40, week: 909, month: 1000 },
        usd: { day: 0.4, week: 9.06, month: 9.9 }, failed: { day: 0, week: 2 }, making: 1, wallets_week: 3, last_sent: '2026-12-01T10:00:00Z', last_service: null });
    }
    return Response.json([
      { id: ID, who: 'AkGCnaXYZ', tool: 'refs', model: 'seedance', res: '1080p', seconds: 5, cost: 40, usd: 0.4, status: 'done', error: null, detail: null,
        c2pa: true, draft: false, created_at: '2026-12-01T09:00:00Z', done_at: '2026-12-01T09:01:00Z', prompt: 'never shown' },
      { id: 'not an id', who: 'x' },
    ]);
  };
  try {
    const cfg = { supabaseUrl: 'https://db.example', supabaseKey: 'k', fhKey: 'k' };
    const v = await videoAdmin(cfg, { limit: 40 });
    assert.deepEqual(calls.map((c) => c[0]).sort(), ['vid_admin_latest', 'vid_admin_stats']);
    assert.deepEqual(calls.find((c) => c[0] === 'vid_admin_latest')[1], { p_limit: 40 });
    assert.deepEqual(v.stats.made, { day: 1, week: 18, month: 20, all: 25 });
    assert.equal(v.stats.walletsWeek, 3);
    assert.equal(v.latest.length, 1);                                  // a row that isn't a video's is left out
    assert.equal(v.latest[0].who, 'AkGCna');                           // six letters of its scrambled code at most
    assert.equal(v.latest[0].created, Date.parse('2026-12-01T09:00:00Z'));
    assert.equal(v.latest[0].prompt, undefined);
    assert.equal(v.service.state, 'ok');
    answer = 'missing';
    const m = await videoAdmin(cfg);
    assert.equal(m.missing, true);
    assert.equal(m.service.state, 'unknown');
    answer = 'down';
    assert.equal((await videoAdmin(cfg)).error, true);
  } finally {
    globalThis.fetch = real;
  }
  // the SQL: no prompt, no request, no wallet in what it gives; only our server may call it; videos_ready counts it
  const sql = read('supabase/videos.sql');
  const latest = sql.slice(sql.indexOf('create or replace function public.vid_admin_latest('), sql.indexOf('$$;', sql.indexOf('create or replace function public.vid_admin_latest(')));
  assert.match(latest, /left\(j?\.?wallet_code, 6\)/);
  assert.doesNotMatch(latest, /'prompt'|'request'|'wallet'|j\.prompt|j\.request/);
  assert.match(latest, /limit greatest\(1, least\(coalesce\(p_limit, 40\), 100\)\)/);   // 1 to 100
  const locked = sql.slice(sql.indexOf('-- ---------- only our server'));
  for (const fn of ["'vid_admin_stats()'", "'vid_admin_latest(integer)'"]) assert.ok(locked.includes(fn), fn);
  assert.match(read('server/limits.js'), /'vid_admin_stats', 'vid_admin_latest'/);
});

test("Owner tools are the video studio's own page now (the team's stay theirs), only the owner's wallet sees them", () => {
  const v = read('src/video-studio/views/owner.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');   // its code
  // drawn only when our server says the wallet is the owner's, and every action is one the server keeps to the owner
  assert.match(v, /ctx\.me\.owner \? `owner:\$\{s\.wallet\}`/);
  const owner = read('server/inf-api.js').match(/OWNER_ACTIONS = \[([\s\S]*?)\]/)?.[1] || '';
  const used = [...v.matchAll(/ctx\.act\('([a-z-]+)'/g)].map((m) => m[1]);
  assert.ok(used.length >= 10, used.join());
  for (const a of used) assert.ok(owner.includes(`'${a}'`), `${a}: only the owner's`);
  // its four tabs, in its address; the page from before's "testing" tab opens Gifts
  for (const t of ['overview', 'videos', 'team', 'gifts']) assert.ok(v.includes(`['${t}', `), t);
  assert.match(v, /route\.q\.get\('tab'\) === 'testing' \? 'gifts'/);
  // the influencer app's AI services and its content tab aren't here any more
  assert.match(v, /const SHOWN = new Set\(\['payto', 'prize', 'gas'\]\)/);
  assert.doesNotMatch(v, /spotlight|trend clip|inf-week|inf-example|meshy|fal\.ai/i);
  // a gift link opens the studio's own gift box, and a big gift takes a second tap
  assert.match(v, /`\$\{location\.origin\}\$\{ctx\.href\('\/'\)\}#gift=\$\{token\}`/);
  assert.match(v, /const BIG = 20_000;/);
  // its own styles, never another part of the studio's: the model badges keep theirs
  const css = read('src/styles/video-studio.css');
  const mine = css.slice(css.indexOf('/* ---------- Owner tools (2026-12-01)'));
  assert.doesNotMatch(mine.replace(/\/\*[\s\S]*?\*\//g, ''), /(^|\})\s*\.vs-badge\b/);
  assert.match(css, /\.vs-badge \{ display: inline-block; margin-left: 8px;/);
  // the wallet menu: the owner's tools in the studio, the team's in their own page
  const main = read('src/video-studio/main.js');
  assert.match(main, /state\.me\?\.owner \? linkBtn\('Owner tools', href\('\/owner'\)/);
  assert.match(main, /import\('\.\/views\/owner\.js'\)/);
  // the page from before sends an owner link here (a full load), never to its own owner view
  assert.match(read('src/studio/app.js'), /view === 'owner'\) \{ location\.assign\(url\.href\); return; \}/);
});

// ---------- MCP server & Studio MCP tab (2026-12-02) ----------
test('AGI Studio MCP: signed keys, Streamable HTTP protocol, public & authenticated tools, and clean wiring', async (t) => {
  const { makeMcpKey, readMcpKey, extractMcpToken, mcpHandle, MCP_TOOLS, MCP_URL } = await import('../server/vid-mcp.js');
  const { studioWallet } = await import('../server/studio.js');
  const { vidPost } = await import('../server/vid-api.js');
  const { makeSession } = await import('../server/session.js');

  const SECRET = 'a'.repeat(40);
  const WALLET = '0x1234567890abcdef1234567890abcdef12345678';
  const CODE = studioWallet(SECRET, WALLET);
  const NOW = Date.parse('2026-12-02T12:00:00Z');
  const cfg = {
    passSecret: SECRET,
    supabaseUrl: 'https://fake.supabase.co',
    supabaseKey: 'fake-key',
    fhKey: 'sk-test-fake-key',
    geminiKey: 'fake-gemini-key',
    studioOpen: true,
    vidKeepDays: 14,
  };

  // 1. Key signing, expiry, tampering & token extraction
  const { key, expiresAt } = makeMcpKey(SECRET, { wallet: WALLET, level: 2 }, NOW, 90);
  assert.ok(key.startsWith('agis_'));
  assert.equal(expiresAt, NOW + 90 * 864e5);
  const parsed = readMcpKey(SECRET, key, NOW);
  assert.equal(parsed.wallet, WALLET);
  assert.equal(parsed.level, 2);
  assert.equal(readMcpKey(SECRET, key, expiresAt + 1), null);
  assert.equal(readMcpKey('b'.repeat(40), key, NOW), null);
  assert.equal(readMcpKey(SECRET, `${key}x`, NOW), null);
  assert.equal(readMcpKey('short', key, NOW), null);
  assert.equal(extractMcpToken(new Request(MCP_URL, { headers: { Authorization: `Bearer ${key}` } })), key);
  assert.equal(extractMcpToken(new Request(`${MCP_URL}?key=${encodeURIComponent(key)}`)), key);
  assert.equal(extractMcpToken(new Request(MCP_URL)), null);

  // 2. HTTP methods: OPTIONS, DELETE, GET discovery, GET SSE 405, invalid JSON
  const opt = await mcpHandle(cfg, new Request(MCP_URL, { method: 'OPTIONS' }), { now: NOW });
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get('access-control-allow-origin'), '*');
  assert.equal((await mcpHandle(cfg, new Request(MCP_URL, { method: 'DELETE' }), { now: NOW })).status, 204);
  const info = await mcpHandle(cfg, new Request(MCP_URL, { method: 'GET' }), { now: NOW });
  assert.equal(info.status, 200);
  const infoJson = await info.json();
  assert.equal(infoJson.endpoint, MCP_URL);
  assert.equal(infoJson.tools.length, 13);
  const sseGet = await mcpHandle(cfg, new Request(MCP_URL, { method: 'GET', headers: { Accept: 'text/event-stream' } }), { now: NOW });
  assert.equal(sseGet.status, 405);
  assert.match(sseGet.headers.get('allow') || '', /POST/);
  const badJson = await mcpHandle(cfg, new Request(MCP_URL, { method: 'POST', body: '{bad' }), { now: NOW });
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error.code, -32700);

  // 3. Handshake, notification, ping, tools/list, and public tools (with mocked fetch)
  const realFetch = globalThis.fetch;
  const JOB_ID = 'AbCdEfGhIjKlMnOpQrStUv';
  const PROJ_ID = 'PpRrOoJjEeCcTt12345678';
  const JOIN_ID = 'JjOoIiNn12345678901234';
  const UPLOAD_ID = 'UuPpLlOoAaDd1234567890';
  let savedBoardDoc = null;
  const mockRpc = (fn, body) => {
    if (fn === 'inf_credits') return { paid: 500, free: 100, bonus: 25, total: 625 };
    if (fn === 'inf_role') return { role: null, banned: false };
    if (fn === 'vid_boards') return [{ id: PROJ_ID, title: 'Midnight Watch', nodes: 6, cover: JOB_ID, created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-02T11:30:00Z' }];
    if (fn === 'vid_board_get') {
      if (body?.p_id === PROJ_ID && body?.p_wallet === CODE) {
        return {
          id: PROJ_ID, title: 'Midnight Watch', version: 1, updated_at: '2026-12-02T11:30:00Z',
          doc: {
            v: 1, view: { x: 0, y: 0, z: 1 },
            nodes: [
              { id: 'na1', type: 'character', x: 40, y: 90, name: 'Maya', ups: [] },
              { id: 'nv1', type: 'video', x: 400, y: 90, title: 'Arrival', tool: 'text', model: 'seedance', res: '1080p', seconds: 5, ratio: '9:16', prompt: 'Maya steps onto the wet platform.', takes: [JOB_ID], take: 0, meta: { score: 9, critique: 'Crisp hook.' } },
            ],
            edges: [], timeline: [{ id: 't1', node: 'nv1' }],
            film: {
              at: NOW, auto: false, stage: 'storyboard', style: 'glossy-kdrama', skill: 'clip-scoring', notes: 'Strong visual hook.',
              outline: '【Hook】 Maya arrives at midnight.',
              memory: 'Keep shots grounded 35mm handheld.',
              memoryOn: true,
              tags: ['Suspense', 'Plot twists'],
              spClips: ['nv1'],
              history: [{ v: 1, label: 'Initial AI script', at: NOW - 60_000, title: 'Midnight Watch', logline: '', shots: [{ title: 'Arrival', prompt: 'Original opening beat.' }] }],
            },
          },
        };
      }
      return null;
    }
    if (fn === 'vid_uploads_some') {
      const ids = Array.isArray(body?.p_ids) ? body.p_ids : [];
      return ids.filter((u) => u === UPLOAD_ID).map((u) => ({ id: u, wallet_code: CODE, status: 'ok', kind: 'image', ext: 'jpg', seconds: null }));
    }
    if (fn === 'vid_board_save') { savedBoardDoc = body?.p_doc || null; return { ok: true, version: (body?.p_version || 0) + 1 }; }
    if (fn === 'vid_some') {
      return [{
        id: JOB_ID, wallet_code: CODE, tool: 'text', model: 'seedance', prompt: 'Maya steps onto the wet platform.',
        res: '1080p', seconds: 5, ratio: '9:16', cost: 40, status: 'done', progress: 100,
        created_at: '2026-12-02T11:00:00Z', done_at: '2026-12-02T11:04:00Z',
        bytes: 8_000_000, parts: 1, part_size: 33_554_432, poster: true, frame: true, c2pa: true, settings: {},
      }];
    }
    if (fn === 'vid_join_get') {
      if (body?.p_id === JOIN_ID) return { id: JOIN_ID, wallet_code: CODE, status: 'done', progress: 100, bytes: 12_000_000, parts: 1, seconds: 10 };
      return null;
    }
    if (fn === 'vid_mine') return [{
      id: JOB_ID, wallet_code: CODE, tool: 'text', model: 'seedance', prompt: 'A glowing lighthouse at dusk',
      res: '1080p', seconds: 5, ratio: '16:9', cost: 40, status: 'done', progress: 100,
      created_at: '2026-12-02T11:00:00Z', done_at: '2026-12-02T11:04:00Z',
      bytes: 8_000_000, parts: 1, part_size: 33_554_432, poster: true, frame: true, c2pa: true, settings: {},
    }];
    if (fn === 'vid_get') {
      if (body?.p_id === JOB_ID) {
        return {
          id: JOB_ID, wallet_code: CODE, tool: 'text', model: 'seedance', prompt: 'A glowing lighthouse at dusk',
          res: '1080p', seconds: 5, ratio: '16:9', cost: 40, status: 'done', progress: 100,
          created_at: '2026-12-02T11:00:00Z', done_at: '2026-12-02T11:04:00Z',
          bytes: 8_000_000, parts: 1, part_size: 33_554_432, poster: true, frame: true, c2pa: true, settings: {},
        };
      }
      return { id: body?.p_id, wallet_code: 'OtherWalletCode1234567890123456', status: 'done' };
    }
    return null;
  };
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://fake.supabase.co/rest/v1/rpc/')) {
      const fn = u.split('/rpc/')[1];
      const body = init?.body ? JSON.parse(init.body) : {};
      return Response.json(mockRpc(fn, body));
    }
    return new Response('unavailable', { status: 503 });
  };

  try {
    const post = (payload, headers = {}, url = MCP_URL) => mcpHandle(cfg, new Request(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(payload),
    }), { now: NOW });

    // Notification → 202
    assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);

    // Batch initialize + ping + tools/list
    const batchRes = await post([
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      { jsonrpc: '2.0', id: 2, method: 'ping' },
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
    ]);
    assert.equal(batchRes.status, 200);
    const batch = await batchRes.json();
    assert.equal(batch.length, 3);
    assert.equal(batch[0].result.protocolVersion, '2025-06-18');
    assert.equal(batch[0].result.serverInfo.name, 'agi-studio');
    assert.deepEqual(batch[1].result, {});
    assert.equal(batch[2].result.tools.length, MCP_TOOLS.length);
    assert.doesNotMatch(JSON.stringify(batch[2].result.tools), /framehush|frame hush/i);

    // Public tools: list_models & estimate_video
    const modelsRes = await (await post({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'list_models', arguments: {} } })).json();
    assert.equal(modelsRes.result.isError, undefined);
    assert.equal(modelsRes.result.structuredContent.models.length, 7);
    assert.doesNotMatch(JSON.stringify(modelsRes.result), /framehush|frame hush/i);

    const estRes = await (await post({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'estimate_video', arguments: { model: 'seedance', res: '4k', seconds: 10 } } })).json();
    assert.equal(estRes.result.structuredContent.credits, 90);
    assert.equal(estRes.result.structuredContent.usd, '$0.90');

    // Public Film Studio presets tool: 12 Skills, 29 Visual Styles, 13 Genres, 6 Story Elements tabs
    const presetsRes = await (await post({ jsonrpc: '2.0', id: 51, method: 'tools/call', params: { name: 'list_film_presets', arguments: {} } })).json();
    assert.equal(presetsRes.result.isError, undefined);
    assert.equal(presetsRes.result.structuredContent.skills.length, 12);
    assert.equal(presetsRes.result.structuredContent.styles.length, 29);
    assert.equal(presetsRes.result.structuredContent.genres.length, 13);
    assert.equal(presetsRes.result.structuredContent.story_elements.length, 6);

    // Authenticated Film Studio project tools: list_films, get_film, join_film
    const filmsRes = await (await post({ jsonrpc: '2.0', id: 52, method: 'tools/call', params: { name: 'list_films', arguments: {} } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(filmsRes.result.structuredContent.count, 1);
    assert.equal(filmsRes.result.structuredContent.films[0].studio_url, `https://www.agi1.app/studio/film/${PROJ_ID}`);

    const filmRes = await (await post({ jsonrpc: '2.0', id: 53, method: 'tools/call', params: { name: 'get_film', arguments: { project_id: PROJ_ID } } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(filmRes.result.structuredContent.style, 'glossy-kdrama');
    assert.equal(filmRes.result.structuredContent.director_notes, 'Strong visual hook.');
    assert.equal(filmRes.result.structuredContent.outline, '【Hook】 Maya arrives at midnight.');
    assert.deepEqual(filmRes.result.structuredContent.project_memory, { text: 'Keep shots grounded 35mm handheld.', enabled: true });
    assert.deepEqual(filmRes.result.structuredContent.story_elements, ['Suspense', 'Plot twists']);
    assert.equal(filmRes.result.structuredContent.script_history.length, 1);
    assert.deepEqual(filmRes.result.structuredContent.smart_preview_clips, [1]);
    assert.equal(filmRes.result.structuredContent.shots[0].score, 9);
    assert.equal(filmRes.result.structuredContent.shots_done, 1);

    // MCP update_film: global rename + outline + Project Memory + reference upload wiring + Script Edit History snapshot
    const updRes = await (await post({
      jsonrpc: '2.0', id: 531, method: 'tools/call',
      params: {
        name: 'update_film',
        arguments: {
          project_id: PROJ_ID,
          outline: '【Hook】 Sora confronts her past at midnight.',
          project_memory: 'Sora wears a dark wool coat in every clip.',
          memory_enabled: true,
          story_elements: ['Time loop', 'Sworn rivals'],
          renames: [{ from: 'Maya', to: 'Sora' }],
          assets: [{ op: 'upsert', name: 'Sora', role: 'character', upload_ids: [UPLOAD_ID] }],
          shots: [{ op: 'update', index: 1, title: 'Opening Hook', prompt: 'Sora halts mid-step on the glistening neon platform as the clock chimes midnight.' }],
        },
      },
    }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(updRes.result.isError, undefined);
    assert.equal(updRes.result.structuredContent.version, 2);
    assert.equal(updRes.result.structuredContent.script_history_version, 2);
    assert.equal(updRes.result.structuredContent.outline, '【Hook】 Sora confronts her past at midnight.');
    assert.deepEqual(updRes.result.structuredContent.project_memory, { text: 'Sora wears a dark wool coat in every clip.', enabled: true });
    assert.deepEqual(updRes.result.structuredContent.story_elements, ['Time loop', 'Sworn rivals']);
    assert.ok(updRes.result.structuredContent.changes.some((c) => /Renamed Maya → Sora/.test(c)));
    assert.match(updRes.result.structuredContent.shots[0].prompt, /@Sora halts/);
    assert.equal(savedBoardDoc?.film?.history?.length, 2);

    // MCP update_film restore_version restores Version 1 cleanly while keeping rendered takes
    const restRes = await (await post({
      jsonrpc: '2.0', id: 532, method: 'tools/call',
      params: { name: 'update_film', arguments: { project_id: PROJ_ID, restore_version: 1 } },
    }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(restRes.result.isError, undefined);
    assert.equal(restRes.result.structuredContent.shots[0].prompt, 'Original opening beat.');
    assert.ok(restRes.result.structuredContent.changes.includes('Restored Version 1'));

    const joinRes = await (await post({ jsonrpc: '2.0', id: 54, method: 'tools/call', params: { name: 'join_film', arguments: { join_id: JOIN_ID } } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(joinRes.result.structuredContent.status, 'done');
    assert.equal(joinRes.result.structuredContent.download_url, `https://www.agi1.app/api/launch?vid-join-dl=${JOIN_ID}.mp4`);

    // Auth required without key
    const noAuth = await (await post({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'get_account', arguments: {} } })).json();
    assert.equal(noAuth.result.isError, true);
    assert.match(noAuth.result.content[0].text, /Authentication required/i);

    // Authenticated via Bearer header: get_account + list_videos + get_video
    const acctRes = await (await post({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'get_account', arguments: {} } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(acctRes.result.isError, undefined);
    assert.equal(acctRes.result.structuredContent.credits.total, 625);
    assert.equal(acctRes.result.structuredContent.allowed, true);

    // Authenticated via ?key= query param (for ChatGPT / Claude.ai URL-only custom connectors)
    const listRes = await (await post({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'list_videos', arguments: { limit: 5 } } }, {}, `${MCP_URL}?key=${encodeURIComponent(key)}`)).json();
    assert.equal(listRes.result.structuredContent.count, 1);
    assert.equal(listRes.result.structuredContent.videos[0].watch_url, `https://www.agi1.app/studio/v/${JOB_ID}`);
    assert.equal(listRes.result.structuredContent.videos[0].download_url, `https://www.agi1.app/api/launch?vid-dl=${JOB_ID}.mp4`);

    const getRes = await (await post({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'get_video', arguments: { id: JOB_ID } } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(getRes.result.structuredContent.video.can_extend, true);

    // Cross-wallet isolation on get_video
    const otherRes = await (await post({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'get_video', arguments: { id: 'ZzYyXxWwVvUuTtSsRrQqPp' } } }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(otherRes.result.isError, true);
    assert.match(otherRes.result.content[0].text, /not found/i);

    // create_video max_credits safeguard refuses before spending
    const capRes = await (await post({
      jsonrpc: '2.0', id: 11, method: 'tools/call',
      params: { name: 'create_video', arguments: { prompt: 'A calm mountain lake at sunrise, slow drone shot', model: 'seedance', res: '4k', seconds: 10, max_credits: 50 } },
    }, { Authorization: `Bearer ${key}` })).json();
    assert.equal(capRes.result.isError, true);
    assert.match(capRes.result.content[0].text, /exceeds your max_credits limit of 50/i);

    // vidPost reads the clock directly. Keep the session and endpoint on the same test date.
    t.mock.method(Date, 'now', () => NOW);
    // vid-mcp-key Studio endpoint: enforces adult: true and returns signed key
    const sessionNow = Date.now();
    const session = makeSession(SECRET, { wallet: WALLET, level: 2, checkedAt: sessionNow }, sessionNow);
    const noAdult = await vidPost(cfg, new Request('https://www.agi1.app/api/launch', { method: 'POST' }), { action: 'vid-mcp-key', session });
    assert.equal(noAdult.status, 400);
    const issued = await vidPost(cfg, new Request('https://www.agi1.app/api/launch', { method: 'POST' }), { action: 'vid-mcp-key', session, adult: true });
    assert.equal(issued.status, 200);
    const issuedBody = await issued.json();
    assert.equal(issuedBody.ok, true);
    assert.equal(readMcpKey(SECRET, issuedBody.key, sessionNow)?.wallet, WALLET);
  } finally {
    globalThis.fetch = realFetch;
  }

  // 4. Routes, rewrites, CSP & no-service-name invariants
  assert.deepEqual(parseRoute('/studio/mcp', '', '/studio'), { view: 'mcp', q: new URLSearchParams('') });
  assert.deepEqual(parseRoute('/mcp', '', ''), { view: 'mcp', q: new URLSearchParams('') });
  const v = JSON.parse(read('vercel.json'));
  const iMcp = v.rewrites.findIndex((r) => r.source === '/mcp/v1' && r.destination === '/api/launch?mcp=1');
  const iStudioHost = v.rewrites.findIndex((r) => r.source === '/:path*' && r.has?.[0]?.value === 'studio.agi1.app');
  assert.ok(iMcp >= 0 && iMcp < iStudioHost);
  const launch = read('api/launch.js');
  assert.match(launch, /export async function OPTIONS\(/);
  assert.match(launch, /url\.searchParams\.has\('mcp'\)/);
  for (const f of ['server/vid-mcp.js', 'src/video-studio/views/mcp.js', 'src/styles/video-mcp.css']) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    assert.doesNotMatch(s, /framehush|frame hush/i, f);
    assert.doesNotMatch(s, /\binnerHTML\b|outerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, f);
    assert.doesNotMatch(s, /\bstyle=["']/, f);
  }
});
