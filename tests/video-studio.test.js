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
import { readShot, fullPrompt, failWhy, jobView, TAG, partPath } from '../server/vid-jobs.js';
import { sniff, makeTicket, readTicket, filePath, VUP } from '../server/vid-uploads.js';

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
  assert.equal(C.TOOL_ORDER.length, 8);
  for (const id of C.TOOL_ORDER) assert.ok(C.TOOLS[id].name && C.TOOLS[id].short && C.TOOLS[id].line && C.TOOLS[id].icon, id);
  assert.match(C.toolLead('image'), /^Use @image1 as the first frame/);
  assert.match(C.toolLead('frames', { model: 'minimax' }), /@image1.*@image2/);
  assert.equal(C.toolLead('text'), '');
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
  assert.equal(v('/studio/owner'), 'team');
  assert.equal(v('/studio/mod'), 'team');
  assert.equal(v(`/studio/i/${ID}`), 'moved');
  assert.equal(v(`/studio/3d/${ID}`), 'moved');
  assert.equal(v(`/studio/${ID}`), 'moved');
  assert.equal(v('/studio/nope'), 'missing');
  assert.equal(v('/create', ''), 'create');
  assert.equal(v('/owner', ''), 'team');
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
  assert.ok(i('/studio/(owner|mod)') >= 0 && i('/studio/(owner|mod)') < i('/studio/:path+'));
  assert.equal(v.rewrites[i('/studio/(owner|mod)')].destination, '/studio-team');
  assert.ok(i('/(owner|mod)', 'studio.agi1.app') >= 0 && i('/(owner|mod)', 'studio.agi1.app') < i('/:path*', 'studio.agi1.app'));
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
  for (const f of ['hero.mp4', 'hero.webp', 'ex-portrait.mp4', 'ex-anime.mp4', 'ex-scifi.mp4', 'ex-city.mp4']) assert.ok(existsSync(new URL(`../public/video-studio/${f}`, import.meta.url)), f);
});

test("every code our server answers with is a sentence on the page (never the generic one), and every failure's too", () => {
  const api = read('server/vid-api.js');
  const codes = [...api.matchAll(/^\s+((?:[a-z_]+: \d{3}, )+[a-z_]+: \d{3},?)$/gm)].flatMap((m) => [...m[1].matchAll(/([a-z_]+): \d{3}/g)].map((x) => x[1]));
  assert.ok(codes.length > 40);
  const generic = W.errorText({ error: 'zzz' });
  const skip = new Set(['bad', 'tool', 'model', 'prompt', 'refs', 'needs', 'kind', 'ratio', 'done', 'gone', 'not_yours']);
  for (const c of codes) if (!skip.has(c)) assert.notEqual(W.errorText({ error: c }, { model: 'seedance', res: '4k' }), generic, c);
  for (const why of ['refused', 'settings', 'timeout', 'expired', 'busy', 'service', 'too_big', 'failed']) assert.ok(W.failText(why).length > 8, why);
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

test('supabase/videos.sql has every function our server calls, locked to the server, and says when it ran', () => {
  const sql = read('supabase/videos.sql');
  const used = new Set();
  for (const f of ['server/vid-jobs.js', 'server/vid-api.js', 'server/vid-uploads.js', 'server/vid-me.js']) for (const m of read(f).matchAll(/'(vid_[a-z_]+)'/g)) used.add(m[1]);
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
