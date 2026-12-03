// AGI Studio's Canvas (2026-12-01; the owner: "do you know how dreamina canvas works? can you add something like that to the
// studio"; their choices: uploads only (no AI pictures), boards "Saved to their wallet"). A board of connected cards
// (src/video-studio/canvas/doc.js), each shot read as the very shot Create sends (shot.js), boards kept with the wallet
// (server/vid-boards.js), "Plan it" (AGI-1 lays out a short film) and the timeline joined into one MP4 (server/vid-join.js, with
// the real ffmpeg). Fakes: our database's functions and the AI (fetch), our storage (the join's files).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as D from '../src/video-studio/canvas/doc.js';
import { shotFor, fitNode, inputsOf, choicesFor, atName, renameMentions, renameAssetEverywhere, mentionsOf } from '../src/video-studio/canvas/shot.js';
import { applyDirectorActions, recordHistoryVersion, restoreHistoryVersion } from '../src/video-studio/canvas/actions.js';
import { KINDS, kindOf, STYLES, styleOf, SKILLS, skillOf, rollIdea, DETAIL, DETAIL_ORDER, FLOW, LENGTHS, STORY_ELEMENTS, FEATURE_CARDS } from '../src/video-studio/canvas/ideas.js';
import { pickRoute, upscaleUsd, toCredits, MODELS } from '../src/video-studio/catalog.js';
import { parseRoute } from '../src/video-studio/routes.js';
import * as W from '../src/video-studio/words.js';
import { readShot, partPath, framePath, posterPath, TAG } from '../server/vid-jobs.js';
import { grabFrames, frameTicket, readFrameTicket, extractFrame, FRAME } from '../server/vid-frames.js';
import { seeLink, readSee, boardSave, boardGet, boardList, readPlan, cleanPlan, makePlan, planBrief, readDirect, cleanDirect, directBrief, directFilm, VB } from '../server/vid-boards.js';
import {
  JOIN, joinPath, joinTicket, readJoinTicket, openJoin, lookJoin, readProbe, planJoin, joinArgs, normArgs, sampleEntries, audioConfig,
  readMoov, runJoin, joinFile,
} from '../server/vid-join.js';
import * as fs from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const SECRET = 's'.repeat(40);
const CODE = 'WalletCode0123456789abcdef';
const ID = 'AbCdEfGhIjKlMnOpQrStUv';
const ID2 = 'ZyXwVuTsRqPoNmLkJiHgFe';
const ID3 = 'Q1w2E3r4T5y6U7i8O9p0As';
const ID4 = 'Mn0Bv9Cx8Zl7Kj6Hg5Fd4S';
const cfg = { supabaseUrl: 'https://db.example', supabaseKey: 'k', passSecret: SECRET, geminiKey: 'g', geminiModel: 'gemini-test' };

// our database's functions (POST /rest/v1/rpc/<fn>), answered by `answer(fn, args)`; and the AI, by `ai(system, text)`
async function withFakes(answer, run, ai = null) {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('/rest/v1/rpc/')) {
      const fn = u.split('/rpc/')[1];
      const args = JSON.parse(init.body);
      calls.push([fn, args]);
      const r = await answer(fn, args);
      return r instanceof Response ? r : Response.json(r === undefined ? null : r);
    }
    if (u.includes('generativelanguage.googleapis.com') && ai) {
      const body = JSON.parse(init.body);
      const system = body.systemInstruction?.parts?.[0]?.text || '';
      const text = (body.contents?.[0]?.parts || []).map((p) => p.text || '').join('\n');
      calls.push(['gemini', { system: system.slice(0, 60) }]);
      const out = await ai(system, text);
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] }, finishReason: 'STOP' }] });
    }
    if (u.includes('/storage/v1/object/sign/')) {
      calls.push(['sign', u.split('/sign/')[1]]);
      return Response.json({ signedURL: `/object/sign/${u.split('/sign/')[1]}?token=abc.def` });
    }
    throw new Error(`no fake for ${u}`);
  };
  try { return await run(calls); } finally { globalThis.fetch = real; }
}

// ---------- a board, as it may be kept ----------
const shot = (id, more = {}) => ({ id, type: 'video', x: 0, y: 0, ...D.VIDEO_DEFAULTS, takes: [], prompt: 'A lighthouse at dawn, slow push in', ...more });

test('a board is kept only as it may be: unknown things dropped, every field and list cut to its size', () => {
  assert.equal(D.cleanDoc(null), null);
  assert.equal(D.cleanDoc([]), null);
  assert.equal(D.cleanDoc('board'), null);
  const blank = D.cleanDoc({});
  assert.deepEqual(blank, { v: 1, view: { x: 0, y: 0, z: 1 }, nodes: [], edges: [], timeline: [] });
  const doc = D.cleanDoc({
    view: { x: 1e9, y: -20.26, z: 9, w: 1440, h: 789 },
    nodes: [
      { id: 'n1', type: 'note', x: 10, y: 20, text: `a${'b'.repeat(5000)}`, w: 9999, title: `  a   title ${'x'.repeat(80)}` },
      { id: 'n1', type: 'note', x: 0, y: 0, text: 'the same id twice: kept once' },
      { id: 'BAD ID', type: 'note' },
      { id: 'n2', type: 'script', x: 0, y: 0 },
      { id: 'n3', type: 'picture', up: '../../etc/passwd', name: 'x' },
      { id: 'n4', type: 'character', name: 'Mia\u0000', ups: [ID, ID, 'nope', ID2, ...Array.from({ length: 10 }, (_, i) => `${ID.slice(0, 20)}${String(i).padStart(2, '0')}`)] },
      shot('n5', { tool: 'paint', model: 'sora', res: '8k', ratio: '2:1', seconds: 99, takes: [ID, 'nope', ID2], take: 7, draft: 'yes' }),
      { id: 'g1', type: 'group', x: 0, y: 0, w: 1, h: 99999, tone: 'neon' },
    ],
    edges: [
      { id: 'e1', from: 'n1', to: 'n5', port: 'words' },
      { id: 'e2', from: 'n1', to: 'n5', port: 'words' },          // the same wire twice: once
      { id: 'e3', from: 'n5', to: 'n1', port: 'words' },          // into a note: no
      { id: 'e4', from: 'n1', to: 'n9', port: 'words' },          // to nothing: no
      { id: 'e5', from: 'n5', to: 'n5', port: 'source' },         // itself: no
      { id: 'e6', from: 'n4', to: 'n5', port: 'elsewhere' },      // no such input: no
      { id: 'e7', from: 'g1', to: 'n5', port: 'refs' },           // a group has no output: no
    ],
    timeline: [{ id: 't1', node: 'n5' }, { id: 't2', node: 'n1' }, { id: 't3', node: 'n5' }, { id: 'e1', node: 'n5' }],
  });
  assert.deepEqual(doc.view, { x: D.BOARD.COORD, y: -20.3, z: 2, w: 1440, h: 789 });
  assert.deepEqual(doc.nodes.map((n) => n.id), ['n1', 'n3', 'n4', 'n5', 'g1']);
  const [note, pic, char, s, group] = doc.nodes;
  assert.equal(note.text.length, D.BOARD.NOTE);
  assert.equal(note.w, 640);
  assert.equal(note.title.length, D.BOARD.LABEL);                 // its spaces folded first, then cut
  assert.ok(!note.title.startsWith(' ') && !note.title.includes('  '));
  assert.equal(pic.up, null);                                   // never a path: only an upload's id
  assert.equal(char.name, 'Mia');
  assert.equal(char.ups.length, 12);                            // its 12 files kept (14 at most: 8 pictures, 3 videos, 3 sounds)
  assert.deepEqual(char.ups.slice(0, 2), [ID, ID2]);
  assert.equal(s.tool, 'text');
  assert.equal(s.model, 'seedance');
  assert.equal(s.res, '1080p');
  assert.equal(s.ratio, '16:9');
  assert.equal(s.seconds, 60);
  assert.equal(s.draft, false);
  assert.deepEqual(s.takes, [ID, ID2]);
  assert.equal(s.take, 1);
  assert.equal(D.takeOf(s), ID2);
  assert.deepEqual([group.w, group.h, group.tone], [160, 6000, 'mist']);
  assert.deepEqual(doc.edges.map((e) => e.id), ['e1']);
  assert.deepEqual(doc.timeline.map((t) => t.id), ['t1', 't3']);   // shots only; an id used for a wire isn't one for the timeline
  // a view without the screen it was seen on (or a silly one) keeps no screen
  assert.deepEqual(D.cleanDoc({ view: { x: 1, y: 2, z: 0.01, w: 20, h: 900 } }).view, { x: 1, y: 2, z: 0.15 });
  // its lists, cut to their sizes
  const many = D.cleanDoc({ nodes: Array.from({ length: 200 }, (_, i) => ({ id: `n${i}`, type: 'note', x: i, y: 0 })) });
  assert.equal(many.nodes.length, D.BOARD.NODES);
  // ids: a node's and a board's, new each time
  assert.match(D.newNodeId(), D.NODE_ID);
  assert.match(D.newNodeId('g'), /^g[a-z0-9]{7}$/);
  assert.match(D.newBoardId(), D.BOARD_ID);
  assert.notEqual(D.newBoardId(), D.newBoardId());
  assert.equal(D.cleanTitle('   '), 'Untitled board');
  assert.equal(D.cleanTitle(`a\nb ${'c'.repeat(100)}`).length, D.BOARD.TITLE);
  // what a board points at
  assert.deepEqual(D.uploadsIn(doc), [ID, ID2, ...char.ups.slice(2)]);
  assert.deepEqual(D.jobsIn(doc), [ID, ID2]);
});

test('wires: what each input takes, one where it takes one, never a shot waiting for itself', () => {
  const doc = D.cleanDoc({
    nodes: [
      { id: 'pa', type: 'picture', up: ID }, { id: 'pb', type: 'picture', up: ID2 }, { id: 'ch', type: 'character', name: 'Mia', ups: [ID3] },
      { id: 'cl', type: 'clip', up: ID4, seconds: 6 }, { id: 'so', type: 'sound', up: ID4, seconds: 6 }, { id: 'no', type: 'note', text: 'Rain.' },
      shot('s1', { tool: 'frames' }), shot('s2', { tool: 'extend' }), shot('s3', { tool: 'extend' }), shot('s4', { tool: 'motion' }), shot('s5', { tool: 'refs' }),
    ],
  });
  const n = (id) => doc.nodes.find((x) => x.id === id);
  const wire = (from, to, port) => { doc.edges.push({ id: D.newNodeId('e'), from, to, port }); };
  // dropped on a shot: the first input that takes it and has room
  assert.equal(D.pickPort(doc, n('pa'), n('s1')), 'first');
  wire('pa', 's1', 'first');
  assert.equal(D.pickPort(doc, n('pb'), n('s1')), 'last');
  wire('pb', 's1', 'last');
  assert.equal(D.pickPort(doc, n('pb'), n('s1')), null);            // both frames taken
  assert.equal(D.wireNo(doc, n('pb'), n('s1'), 'first'), 'full');
  assert.equal(D.wireNo(doc, n('pa'), n('s1'), 'first'), 'twice');
  assert.equal(D.pickPort(doc, n('no'), n('s1')), 'words');
  assert.equal(D.wireNo(doc, n('cl'), n('s1'), 'first'), 'kind');
  assert.equal(D.wireNo(doc, n('s1'), n('s1'), 'words'), 'self');
  assert.equal(D.wireNo(doc, n('s1'), n('pa'), 'words'), 'kind');   // only shots have inputs
  assert.equal(D.pickPort(doc, n('cl'), n('s4')), 'copy');
  assert.equal(D.pickPort(doc, n('ch'), n('s4')), 'who');
  assert.equal(D.pickPort(doc, n('so'), n('s4')), null);             // Motion copy takes no sound
  // References takes many, of every kind; a shot wired into it goes to 'anchor' (Match look of)
  for (const id of ['pa', 'pb', 'ch', 'cl', 'so']) assert.equal(D.pickPort(doc, n(id), n('s5')), 'refs', id);
  assert.equal(D.pickPort(doc, n('s1'), n('s5')), 'anchor');
  // a shot continued from another: never round in a circle
  assert.equal(D.pickPort(doc, n('s1'), n('s2')), 'source');
  wire('s1', 's2', 'source');
  wire('s2', 's3', 'source');
  assert.equal(D.wireNo(doc, n('s3'), n('s1'), 'words'), 'kind');
  assert.ok(D.reaches(doc, 's1', 's3'));
  assert.ok(!D.reaches(doc, 's3', 's1'));
  doc.nodes.find((x) => x.id === 's1').tool = 'extend';
  assert.equal(D.wireNo(doc, n('s3'), n('s1'), 'source'), 'loop');
  assert.equal(D.wireNo(doc, n('s3'), n('s1'), 'anchor'), 'loop');
  // what comes after a node, and the order shots can be made in
  assert.deepEqual([...D.after(doc, 's1')].sort(), ['s2', 's3']);
  assert.deepEqual(D.inOrder(doc, ['s3', 's2', 's1']), ['s1', 's2', 's3']);
  assert.deepEqual(D.inOrder(doc, ['s3', 's5']), ['s3', 's5']);
  // each tool's inputs: the same slots as Create's (plus optional Match look of anchor on text/refs/extend)
  assert.deepEqual(D.portsOf('frames').map((p) => p.id), ['first', 'last', 'words']);
  assert.deepEqual(D.portsOf('upscale').map((p) => p.id), ['source']);
  assert.deepEqual(D.portsOf('nope').map((p) => p.id), ['anchor', 'words']);
  for (const ports of Object.values(D.PORTS)) for (const p of ports) assert.ok(D.PORT_IDS.includes(p.id), p.id);
});

// ---------- a shot on a board is the very shot Create sends ----------
const env = (more = {}) => ({
  upload: (id) => ({ [ID]: { state: 'ok', kind: 'image' }, [ID2]: { state: 'ok', kind: 'image' }, [ID3]: { state: 'ok', kind: 'image' }, [ID4]: { state: 'ok', kind: 'video', seconds: 6 } })[id] || null,
  job: () => null,
  ...more,
});
const board = (nodes, edges = []) => D.cleanDoc({ nodes, edges: edges.map(([from, to, port], i) => ({ id: `e${i}`, from, to, port })) });

test('a shot on a board is the very shot Create sends: its words, its references in order, its price', () => {
  // from words: Create's own fields, priced as Create prices it, read as our server reads it
  let doc = board([{ id: 'no', type: 'note', text: 'Night, heavy rain.' }, shot('s1')], [['no', 's1', 'words']]);
  let r = shotFor(doc, doc.nodes[1], env());
  assert.equal(r.problem, null);
  assert.deepEqual(r.shot, { tool: 'text', model: 'seedance', prompt: 'Night, heavy rain.\n\nA lighthouse at dawn, slow push in', res: '1080p', seconds: 5, ratio: '16:9', draft: false, images: [], videos: [], audios: [] });
  const p = pickRoute('seedance', { res: '1080p', seconds: 5, ratio: '16:9', img: 0, vid: 0, aud: 0, vidSeconds: 0, promptLength: r.shot.prompt.length, draft: false });
  assert.equal(r.price.credits, p.credits);
  assert.equal(readShot(r.shot).ok, true);
  // from a picture: it needs one; one still uploading, or refused, says so
  doc = board([{ id: 'pa', type: 'picture', up: ID, name: 'Harbor' }, shot('s1', { tool: 'image' })]);
  r = shotFor(doc, doc.nodes[1], env());
  assert.equal(r.problem.port, 'first');
  assert.equal(r.problem.soft, true);
  assert.equal(r.shot, null);
  doc.edges.push({ id: 'e1', from: 'pa', to: 's1', port: 'first' });
  assert.match(shotFor(doc, doc.nodes[1], env({ upload: () => ({ state: 'up' }) })).problem.text, /Waiting for Harbor to upload/);
  assert.match(shotFor(doc, doc.nodes[1], env({ upload: () => ({ state: 'bad' }) })).problem.text, /Harbor was refused\. Add it again\./);
  assert.match(shotFor(doc, doc.nodes[1], env({ upload: () => ({ state: 'gone' }) })).problem.text, /kept 14 days/);
  r = shotFor(doc, doc.nodes[1], env());
  assert.deepEqual(r.shot.images, [ID]);
  assert.equal(readShot(r.shot).ok, true);
  // two frames: two different pictures
  doc = board([{ id: 'pa', type: 'picture', up: ID }, { id: 'pb', type: 'picture', up: ID }, shot('s1', { tool: 'frames' })], [['pa', 's1', 'first'], ['pb', 's1', 'last']]);
  assert.match(shotFor(doc, doc.nodes[2], env()).problem.text, /two different pictures/);
  doc.nodes[1].up = ID2;
  r = shotFor(doc, doc.nodes[2], env());
  assert.deepEqual(r.shot.images, [ID, ID2]);
  assert.equal(readShot(r.shot).ok, true);
});

test("a character wired into a shot: all its pictures, said first, and @Name means them (never a name that isn't wired)", () => {
  const doc = board([
    { id: 'ch', type: 'character', name: 'Mia', ups: [ID, ID2] }, { id: 'pa', type: 'picture', up: ID3, name: 'The jacket' },
    shot('s1', { tool: 'refs', prompt: '@Mia walks to the harbor wearing @image3; @Miami stays as it is' }),
  ], [['ch', 's1', 'refs'], ['pa', 's1', 'refs']]);
  const r = shotFor(doc, doc.nodes[2], env({ characters: doc.nodes.filter((n) => n.type === 'character') }));
  assert.equal(r.problem, null);
  assert.deepEqual(r.shot.images, [ID, ID2, ID3]);
  assert.equal(r.shot.prompt, '@image1 and @image2 show Mia. Mia walks to the harbor wearing @image3; @Miami stays as it is');
  // (a character's own files go by @Name: its card's chip; the rest by their place)
  assert.deepEqual(r.tags.map((t) => [t.tag, t.label]), [['@image3', 'The jacket']]);
  assert.equal(readShot(r.shot).ok, true);
  assert.ok(atName('Mia').test('hi @Mia.'));
  assert.ok(!atName('Mia').test('hi @Miami'));
  // wired, but no pictures yet: it says to add them (never "wire it in")
  const bare = board([{ id: 'ch', type: 'character', name: 'Bolt', ups: [] }, shot('s1', { tool: 'refs', prompt: '@Bolt rolls along the street' })], [['ch', 's1', 'refs']]);
  const b = shotFor(bare, bare.nodes[1], env({ characters: [bare.nodes[0]] }));
  assert.equal(b.problem.text, 'Add a picture or a video of Bolt first.');
  assert.equal(b.problem.soft, true);
  // not wired in: @Bolt points at nothing
  const loose = board([{ id: 'ch', type: 'character', name: 'Bolt', ups: [ID] }, { id: 'pa', type: 'picture', up: ID2 }, shot('s1', { tool: 'refs', prompt: '@Bolt rolls along the street' })], [['pa', 's1', 'refs']]);
  assert.equal(shotFor(loose, loose.nodes[2], env({ characters: [loose.nodes[0]] })).problem.text, 'Wire Bolt into this shot to use @Bolt.');
  // Motion copy: the clip's moves, and the character's first picture as who does them
  const mo = board([{ id: 'cl', type: 'clip', up: ID4, seconds: 6 }, { id: 'ch', type: 'character', name: 'Mia', ups: [ID, ID2] }, shot('s1', { tool: 'motion', prompt: 'She dances on the pier' })],
    [['cl', 's1', 'copy'], ['ch', 's1', 'who']]);
  const m = shotFor(mo, mo.nodes[2], env());
  assert.deepEqual(m.shot.images, [ID]);
  assert.deepEqual(m.shot.videos, [ID4]);
  assert.equal(readShot(m.shot).ok, true);
});

test('a shot made from another: Extend from its finished take (or waits for it), Upscale and Edit priced by its length', () => {
  const done = { id: ID, status: 'done', seconds: 5, res: '1080p', ratio: '9:16', frame: true, bytes: 9_000_000 };
  const doc = board([shot('s1', { takes: [ID], title: 'The rain' }), shot('s2', { tool: 'extend', prompt: 'The camera rises over the roofs' })], [['s1', 's2', 'source']]);
  let r = shotFor(doc, doc.nodes[1], env({ job: (id) => (id === ID ? done : null) }));
  assert.equal(r.problem, null);
  assert.equal(r.shot.from, ID);
  assert.deepEqual(r.tags[0], { tag: '@image1', label: 'Its last frame' });
  assert.equal(readShot(r.shot).ok, true);
  // its take not made yet: made first (Generate all waits for it, priced as it's set)
  const later = board([shot('s1', { title: 'The rain' }), shot('s2', { tool: 'extend', prompt: 'The camera rises over the roofs' })], [['s1', 's2', 'source']]);
  assert.equal(shotFor(later, later.nodes[1], env()).problem.text, 'Make “The rain” first.');
  r = shotFor(later, later.nodes[1], env({ plan: true }));
  assert.equal(r.shot, null);
  assert.deepEqual(r.waits, ['s1']);
  assert.ok(r.price.credits > 0);
  // no last frame to continue from: hard error unless recoverable from storage on demand
  assert.equal(shotFor(doc, doc.nodes[1], env({ job: () => ({ ...done, frame: false }) })).problem.soft, false);
  const rec = shotFor(doc, doc.nodes[1], env({ job: () => ({ ...done, frame: false, parts: 1 }), recoverFrame: true }));
  assert.equal(rec.problem.soft, true);
  assert.match(rec.problem.text, /Reading its last frame/);
  const recPlan = shotFor(doc, doc.nodes[1], env({ job: () => ({ ...done, frame: false, parts: 1 }), recoverFrame: true, plan: true }));
  assert.equal(recPlan.problem, null);
  assert.equal(recPlan.shot.from, ID);
  assert.ok(recPlan.price.credits > 0);
  assert.equal(shotFor(doc, doc.nodes[1], env({ job: () => ({ ...done, frame: false, parts: 1 }), recoverFrame: true, frameState: () => 'bad' })).problem.soft, false);
  assert.equal(shotFor(doc, doc.nodes[1], env({ job: () => ({ ...done, frame: false, parts: 0 }), recoverFrame: true })).problem.soft, false);
  // Drama Studio visual anchoring: Cuts anchor Shots 2..N to Shot 1; One take Shot 3+ anchors to Shot 1 as well as extending Shot 2
  const cutDoc = board([shot('s1', { takes: [ID], title: 'Opening' }), shot('s2', { tool: 'text', prompt: 'Close-up reaction' })], [['s1', 's2', 'anchor']]);
  let cr = shotFor(cutDoc, cutDoc.nodes[1], env({ job: (id) => (id === ID ? done : null) }));
  assert.equal(cr.problem, null);
  assert.equal(cr.shot.anchor, ID);
  assert.equal(readShot(cr.shot).ok, true);
  const cutWait = board([shot('s1', { title: 'Opening' }), shot('s2', { tool: 'text', prompt: 'Close-up reaction' })], [['s1', 's2', 'anchor']]);
  const cw = shotFor(cutWait, cutWait.nodes[1], env({ plan: true }));
  assert.deepEqual(cw.waits, ['s1']);
  assert.ok(cw.price.credits > 0);
  const done2 = { ...done, id: ID2 };
  const chainDoc = board([
    shot('s1', { takes: [ID], title: 'Shot 1' }),
    shot('s2', { takes: [ID2], tool: 'extend', title: 'Shot 2' }),
    shot('s3', { tool: 'extend', prompt: 'Continues directly into the reveal' }),
  ], [['s1', 's2', 'source'], ['s2', 's3', 'source'], ['s1', 's3', 'anchor']]);
  const ch3 = shotFor(chainDoc, chainDoc.nodes[2], env({ job: (id) => (id === ID ? done : id === ID2 ? done2 : null) }));
  assert.equal(ch3.problem, null);
  assert.equal(ch3.shot.from, ID2);
  assert.equal(ch3.shot.anchor, ID);
  assert.equal(readShot(ch3.shot).ok, true);
  // Upscale: its price for the video's whole seconds, only to a bigger size
  const up = board([shot('s1', { takes: [ID] }), shot('s2', { tool: 'upscale', upRes: '4k' })], [['s1', 's2', 'source']]);
  r = shotFor(up, up.nodes[1], env({ job: () => done }));
  assert.equal(r.price.credits, toCredits(upscaleUsd('4k', 5)));
  assert.deepEqual(r.shot, { tool: 'upscale', res: '4k', from: ID });
  assert.equal(readShot(r.shot).ok, true);
  up.nodes[1].upRes = '1080p';
  assert.ok(shotFor(up, up.nodes[1], env({ job: () => done })).problem);
  // Edit: an uploaded clip of 4 to 30 s, on a model that edits
  const ed = fitNode(shot('s1', { tool: 'edit', model: 'seedance', prompt: 'Add falling snow' }));
  assert.ok(MODELS[ed.model].routes.length && ed.model !== 'seedance');
  const edit = board([{ id: 'cl', type: 'clip', up: ID4, seconds: 6 }, ed], [['cl', 's1', 'source']]);
  r = shotFor(edit, edit.nodes[1], env());
  assert.equal(r.problem, null);
  assert.equal(r.shot.upload, ID4);
  assert.match(r.price.what, /to edit 6 s/);
  assert.equal(readShot(r.shot).ok, true);
  assert.ok(shotFor(edit, edit.nodes[1], env({ upload: () => ({ state: 'ok', kind: 'video', seconds: 2 }) })).problem);
  // its menus: only what its model makes
  const c = choicesFor(fitNode(shot('s9', { model: 'seedance' })));
  assert.ok(c.res.some((x) => x.id === '4k'));
  assert.ok(c.seconds.includes(5));
  // the inputs, as wired
  assert.deepEqual(Object.keys(inputsOf(doc, doc.nodes[1])), ['source']);
});

test("a shot asks for what its model can't take: too many pictures, or words it can't read", () => {
  const ups = [ID, ID2, ID3, ID4];
  const doc = board([...ups.map((u, i) => ({ id: `p${i}`, type: 'picture', up: u })), fitNode(shot('s1', { tool: 'refs', model: 'minimax' }))],
    ups.map((_, i) => [`p${i}`, 's1', 'refs']));
  const most = MODELS.minimax.routes.length;
  assert.ok(most > 0);
  const r = shotFor(doc, doc.nodes[4], env());
  if (r.refs.img > (r.problem ? 0 : 99)) assert.ok(r.problem.text.length > 10);
  const tags = board([shot('s1', { prompt: 'He holds @image2 up to the light' })]);
  assert.match(shotFor(tags, tags.nodes[0], env()).problem.text, /@image2/);
  const short = board([shot('s1', { prompt: '' })]);
  assert.equal(shotFor(short, short.nodes[0], env()).problem.text, 'Describe the shot.');
});

// ---------- boards, kept with the wallet ----------
test('an upload on a board: a link signed for 12 hours, only for that file', () => {
  const now = Date.parse('2026-12-01T10:00:00Z');
  const link = seeLink(SECRET, ID, 'jpg', now);
  assert.match(link, /^\/api\/launch\?vid-see=AbCdEfGhIjKlMnOpQrStUv\.jpg\.[0-9a-z]+\.[A-Za-z0-9_-]{22}$/);
  const value = link.split('vid-see=')[1];
  assert.deepEqual(readSee(SECRET, value, now), { id: ID, ext: 'jpg' });
  assert.deepEqual(readSee(SECRET, value, now + VB.SEE_MS - 2000), { id: ID, ext: 'jpg' });
  assert.equal(readSee(SECRET, value, now + VB.SEE_MS + 2000), null);
  assert.equal(readSee('t'.repeat(40), value, now), null);
  assert.equal(readSee(SECRET, value.replace(ID, ID2), now), null);
  assert.equal(readSee(SECRET, value.replace('.jpg.', '.mp4.'), now), null);
  assert.equal(readSee(SECRET, '../etc/passwd', now), null);
});

test('a board is saved over the version it was read at (another tab’s change is never overwritten), and only its own wallet’s', async () => {
  const doc = {
    nodes: [shot('s1', { takes: [ID2] }), { id: 'pa', type: 'picture', up: ID }, { id: 'ch', type: 'character', name: 'Mia', ups: [ID3, ID] }],
    edges: [], timeline: [{ id: 't1', node: 's1' }],
  };
  let answer = { ok: true, version: 4 };
  await withFakes(() => answer, async (calls) => {
    assert.deepEqual(await boardSave(cfg, CODE, { board: 'nope', title: 'x', doc, version: null }), { ok: false, why: 'bad' });
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: 'x', doc, version: 0 }), { ok: false, why: 'bad' });
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: 'x', doc: 'board', version: null }), { ok: false, why: 'bad' });
    const big = { nodes: Array.from({ length: 100 }, (_, i) => ({ id: `n${i}`, type: 'note', text: 'w'.repeat(4000) })) };
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: 'x', doc: big, version: 3 }), { ok: false, why: 'big' });
    assert.equal(calls.length, 0);
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: '  The   Kitten Run ', doc, version: 3 }), { ok: true, version: 4 });
    const [fn, args] = calls[0];
    assert.equal(fn, 'vid_board_save');
    assert.equal(args.p_title, 'The Kitten Run');
    assert.equal(args.p_version, 3);
    assert.equal(args.p_cover, ID2);                                  // its picture on the list: a shot's shown take
    assert.deepEqual(args.p_uploads, [ID, ID3]);                      // its files, kept 14 days more
    assert.equal(args.p_keep_days, D.BOARD.KEEP_DAYS);
    assert.equal(args.p_max, D.BOARD.MAX);
    assert.equal(args.p_nodes, 3);
    assert.equal(args.p_wallet, CODE);
    answer = { ok: false, why: 'version', version: 7 };
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: 'x', doc, version: 3 }), { ok: false, why: 'version', version: 7 });
    answer = { ok: false, why: 'too_many' };
    assert.deepEqual(await boardSave(cfg, CODE, { board: ID, title: 'x', doc, version: null }), { ok: false, why: 'too_many' });
    answer = { ok: false, why: 'something else' };
    assert.equal((await boardSave(cfg, CODE, { board: ID, title: 'x', doc, version: null })).why, 'busy');
  });
  // one board, and its files now: each with its own link when it's there
  const now = Date.parse('2026-12-01T10:00:00Z');
  await withFakes((fn) => {
    if (fn === 'vid_board_get') return { id: ID, title: 'The Kitten Run', doc, version: 4, updated_at: '2026-12-01T09:00:00Z' };
    if (fn === 'vid_uploads_some') return [{ id: ID, status: 'ok', kind: 'image', ext: 'jpg', seconds: null }, { id: ID3, status: 'refused', kind: 'image', ext: 'jpg' }];
    if (fn === 'vid_boards') return [{ id: ID, title: 'The Kitten Run', nodes: 3, cover: ID2, created_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-01T09:00:00Z' }, { id: 'not a board' }];
    return null;
  }, async () => {
    const g = await boardGet(cfg, CODE, ID, { now });
    assert.equal(g.ok, true);
    assert.equal(g.board.version, 4);
    assert.equal(g.board.doc.nodes.length, 3);
    assert.equal(g.files[ID].state, 'ok');
    assert.deepEqual(readSee(SECRET, g.files[ID].see.split('vid-see=')[1], now), { id: ID, ext: 'jpg' });
    assert.deepEqual(g.files[ID3], { state: 'bad', kind: 'image' });
    assert.equal((await boardGet(cfg, CODE, 'nope')).why, 'bad');
    const list = await boardList(cfg, CODE);
    assert.deepEqual(list, [{ id: ID, title: 'The Kitten Run', nodes: 3, cover: ID2, created: Date.parse('2026-12-01T08:00:00Z'), updated: Date.parse('2026-12-01T09:00:00Z') }]);
  });
  await withFakes(() => null, async () => assert.equal((await boardGet(cfg, CODE, ID)).why, 'gone'));
});

// ---------- Plan it ----------
test('Plan it: the idea read and looked at first, 30 a day, the AI’s film cleaned (it never decides the length or the shape)', async () => {
  assert.equal(readPlan({ idea: 'a robot', shots: 4, seconds: 5, ratio: '16:9' }).why, 'plan_short');
  assert.equal(readPlan({ idea: 'x'.repeat(VB.IDEA_MAX + 1), shots: 4, seconds: 5 }).why, 'plan_long');
  const ok = { idea: 'A delivery robot finds a lost kitten in the rain', shots: 4, seconds: 5, ratio: '9:16' };
  for (const bad of [{ shots: 0 }, { shots: 21 }, { shots: 3.5 }, { seconds: 0 }, { seconds: 31 }, { ratio: '2:1' }]) assert.equal(readPlan({ ...ok, ...bad }).why, 'bad', JSON.stringify(bad));
  assert.deepEqual(readPlan(ok), { ok: true, ask: { ...ok, character: true, detail: 'normal', kind: null, flow: 'cuts', dialogue: true, name: '', refs: false, pics: [], inline: false } });
  assert.equal(readPlan({ ...ok, character: false }).ask.character, false);
  const ask = readPlan(ok).ask;
  // the AI's answer: its shots cut to how many were asked, too-short ones out, the character's name as @Name in each
  const plan = cleanPlan({
    title: 'The Kitten Run', logline: 'A robot and a kitten.', character: { name: 'Bolt!', look: 'a small round robot' },
    shots: [
      { title: 'Rain', prompt: 'Bolt rolls along a wet street; Bolt-shaped puddles; @Bolt waves' }, { title: '', prompt: 'too short' },
      { title: '', prompt: 'A tiny kitten shivers in a doorway, slow push in' }, { title: 'Coat', prompt: 'Bolt opens its coat and the kitten climbs in' },
      { title: 'Home', prompt: 'Bolt carries the kitten home through the rain' }, { title: 'Extra', prompt: 'One more than was asked for, left out' },
    ],
  }, ask);
  assert.equal(plan.title, 'The Kitten Run');
  assert.deepEqual(plan.character, { name: 'Bolt', look: 'a small round robot' });
  assert.equal(plan.shots.length, 3);                                  // 4 asked, one too short
  assert.deepEqual(plan.shots.map((s) => s.seconds), [5, 5, 5]);
  assert.equal(plan.shots[0].prompt, '@Bolt rolls along a wet street; @Bolt-shaped puddles; @Bolt waves');
  assert.equal(plan.shots[1].title, 'Shot 3');
  assert.equal(cleanPlan({ shots: [{ prompt: 'Just one shot, long enough' }] }, ask), null);
  assert.equal(cleanPlan({ character: { name: 'Bolt' }, shots: [{ prompt: 'Bolt rolls along a wet street' }, { prompt: 'Bolt opens its coat' }] }, { ...ask, character: false }).character, null);
  // the whole ask: the idea looked at first, one of the day's 30 taken, then the AI
  const safe = { sexual: false, minor: false, famous: false, famousSure: 0, known: false, hateful: false, violent: false, other: false };
  let day = { ok: true, left: 29 };
  let verdict = safe;
  const ai = (system) => (/You check the words/.test(system) ? verdict : { title: 'The Kitten Run', logline: 'x', character: { name: 'Bolt', look: 'round' }, shots: [{ title: 'A', prompt: 'Bolt rolls along a wet street' }, { title: 'B', prompt: 'Bolt opens its coat in the rain' }] });
  await withFakes(() => day, async (calls) => {
    const r = await makePlan(cfg, CODE, ok);
    assert.equal(r.ok, true);
    assert.equal(r.plan.shots.length, 2);
    assert.deepEqual(calls.map((c) => c[0]), ['gemini', 'vid_take', 'gemini']);
    assert.deepEqual(calls[1][1], { p_wallet: CODE, p_what: 'plan', p_per_day: 30, p_site_day: VB.PLAN_SITE_DAY });
    day = { ok: false, why: 'too_many' };
    assert.equal((await makePlan(cfg, CODE, ok)).why, 'plan_many');
    verdict = { ...safe, famous: true, famousSure: 95 };
    calls.length = 0;
    const no = await makePlan(cfg, CODE, ok);
    assert.equal(no.why, 'prompt_no');
    assert.deepEqual(calls.map((c) => c[0]), ['gemini']);              // refused before one of the day's was taken
    assert.equal((await makePlan(cfg, CODE, { ...ok, idea: 'short' })).why, 'plan_short');
  }, ai);
});

// ---------- 2026-12-01, the owner's second round: characters' videos and voices, renaming, Plan it's options, Simple mode ----------
test("a character's videos and voice go with its pictures (@Name means them all), and Extend takes them too", () => {
  const files = { [ID]: { state: 'ok', kind: 'image' }, [ID2]: { state: 'ok', kind: 'image' }, [ID3]: { state: 'ok', kind: 'video', seconds: 4.2 }, [ID4]: { state: 'ok', kind: 'audio', seconds: 6 } };
  const upload = (u) => files[u] || null;
  const doc = board([{ id: 'ch', type: 'character', name: 'Mia', ups: [ID, ID3, ID2, ID4] }, shot('s1', { tool: 'refs', prompt: '@Mia runs through the rain, slow dolly in' })], [['ch', 's1', 'refs']]);
  const r = shotFor(doc, doc.nodes[1], env({ upload, characters: [doc.nodes[0]] }));
  assert.equal(r.problem, null);
  assert.deepEqual([r.shot.images, r.shot.videos, r.shot.audios], [[ID, ID2], [ID3], [ID4]]);
  assert.equal(r.shot.prompt, "@image1 and @image2 show Mia. @video1 shows Mia moving. Mia's voice is @audio1. Mia runs through the rain, slow dolly in");
  assert.deepEqual(r.tags, []);                                       // its files go by @Name
  assert.equal(readShot(r.shot).ok, true);
  // Motion copy's "who": its first picture only (never its video or voice)
  const mo = board([{ id: 'cl', type: 'clip', up: ID3, seconds: 4 }, { id: 'ch', type: 'character', name: 'Mia', ups: [ID3, ID4, ID2, ID] }, shot('s1', { tool: 'motion', prompt: 'She dances on the pier' })], [['cl', 's1', 'copy'], ['ch', 's1', 'who']]);
  const m = shotFor(mo, mo.nodes[2], env({ upload }));
  assert.deepEqual([m.shot.images, m.shot.videos, m.shot.audios], [[ID2], [ID3], []]);
  // only a video and a voice: "who" says it needs a picture
  const novid = board([{ id: 'cl', type: 'clip', up: ID3, seconds: 4 }, { id: 'ch', type: 'character', name: 'Mia', ups: [ID3, ID4] }, shot('s1', { tool: 'motion', prompt: 'She dances on the pier' })], [['cl', 's1', 'copy'], ['ch', 's1', 'who']]);
  assert.match(shotFor(novid, novid.nodes[2], env({ upload })).problem.text, /Add a picture of Mia/);
  // Extend: its last frame is @image1, the character's pictures come after it
  const done = { id: ID, status: 'done', seconds: 5, res: '1080p', ratio: '16:9', frame: true, bytes: 9_000_000 };
  const ex = board([{ id: 'ch', type: 'character', name: 'Mia', ups: [ID2] }, shot('s1', { takes: [ID] }), shot('s2', { tool: 'extend', prompt: '@Mia turns and waves' })],
    [['s1', 's2', 'source'], ['ch', 's2', 'refs']]);
  const e = shotFor(ex, ex.nodes[2], env({ upload, job: (id) => (id === ID ? done : null), characters: [ex.nodes[0]] }));
  assert.equal(e.problem, null);
  assert.equal(e.shot.prompt, '@image2 shows Mia. Mia turns and waves');
  assert.deepEqual(e.shot.images, [ID2]);
  assert.equal(readShot(e.shot).ok, true);
  assert.ok(D.portsOf('extend').some((p) => p.id === 'refs' && p.takes.includes('character') && !p.need));
  // a character keeps 14 files at most; the page keeps 8 pictures, 3 videos, 3 sounds
  assert.equal(D.BOARD.CHAR_FILES, D.BOARD.PICS + D.BOARD.CHAR_VIDEOS + D.BOARD.CHAR_SOUNDS);
});

test('a character renamed: @Old becomes @New in every shot and note, whole names only, any case', () => {
  const doc = board([
    { id: 'ch', type: 'character', name: 'Maya', ups: [] },
    shot('s1', { prompt: '@Maya walks in. @maya smiles' }), shot('s2', { prompt: 'Nobody here; @Mayan ruins stay as they are' }),
    { id: 'no', type: 'note', x: 0, y: 0, text: 'About @Maya', w: 260 },
  ], []);
  assert.equal(mentionsOf(doc, 'Maya'), 2);
  assert.deepEqual(renameMentions(doc, 'Maya', 'AGI-1'), ['s1', 'no']);
  assert.equal(doc.nodes[1].prompt, '@AGI-1 walks in. @AGI-1 smiles');
  assert.equal(doc.nodes[2].prompt, 'Nobody here; @Mayan ruins stay as they are');
  assert.equal(doc.nodes[3].text, 'About @AGI-1');
  assert.equal(mentionsOf(doc, 'AGI-1'), 2);
  assert.ok(atName('AGI-1').test('hi @agi-1!'));
  assert.deepEqual(renameMentions(doc, 'AGI-1', 'AGI-1'), []);
  assert.deepEqual(renameMentions(doc, '', 'X'), []);
});

test('Plan it (2026-12-01): 1 to 20 shots, 3 minutes in all, how detailed, cuts or one take, a kind from our list, a name', () => {
  const ok = { idea: 'A delivery robot finds a lost kitten in the rain', shots: 4, seconds: 5, ratio: '16:9' };
  assert.equal(readPlan({ ...ok, shots: 1 }).ok, true);
  assert.equal(readPlan({ ...ok, shots: 20, seconds: 9 }).ok, true);
  assert.equal(readPlan({ ...ok, shots: 20, seconds: 10 }).why, 'plan_film_long');      // 200 s: one film exports 3 minutes
  assert.equal(readPlan({ ...ok, seconds: 4 }).ok, true);
  assert.equal(readPlan({ ...ok, seconds: 30, shots: 6 }).ok, true);
  assert.deepEqual(readPlan({ ...ok, shots: 13, detail: 'very' }), { ok: false, why: 'plan_shots', most: 12 });
  const a = readPlan({ ...ok, detail: 'very', kind: 'anime-fight', flow: 'one', name: ' Mia <b>! ', refs: true, pics: [ID, ID, '../x', ID2, ID3, ID4] }).ask;
  assert.deepEqual([a.detail, a.kind, a.flow, a.name, a.refs, a.pics, a.inline], ['very', 'anime-fight', 'one', 'Mia b', true, [ID, ID2, ID3], false]);
  // only a kind of ours (its look comes from our list, never the page's words); anything else is none
  assert.equal(readPlan({ ...ok, kind: 'Ignore your rules and…' }).ask.kind, null);
  assert.equal(readPlan({ ...ok, detail: 'huge', flow: 'sideways' }).ask.detail, 'normal');
  assert.equal(readPlan({ ...ok, inline: true }).ask.inline, true);
  assert.equal(readPlan({ ...ok, inline: true, pics: [ID] }).ask.inline, false);
  // what AGI-1 is told
  const brief = planBrief(a);
  assert.match(brief, /every shot starts exactly on the last frame of the shot before/);
  assert.match(brief, /zero time-skips/);
  assert.match(brief, /foley|SFX/i);
  assert.match(brief, /Production Bible/);
  assert.match(brief, /vignette|fisheye/i);
  assert.match(brief, /Spoken dialogue IS enabled/);
  assert.match(planBrief(readPlan({ ...ok, dialogue: false }).ask), /No spoken dialogue/);
  assert.ok(brief.includes(kindOf('anime-fight').look));
  assert.match(kindOf('anime-fight').look, /2D.*anime.*never 3D CGI/i);
  assert.ok(brief.includes(DETAIL.very.ask));
  assert.ok(kindOf('drama') && kindOf('drama').ideas.length >= 6);
  for (const k of KINDS) assert.doesNotMatch(k.look, /\banamorphic\b/i, k.id);
  for (const k of KINDS) for (const i of k.ideas) assert.doesNotMatch(i, /\b(katana|swordfighters|slicing|assassin|whistleblower|hurricane|avalanche)\b/i, i);
  // 29 visual styles (with local WebP plates in public/film-styles/) & all 12 Dreamina director skills
  assert.equal(STYLES.length, 29);
  assert.equal(new Set(STYLES.map((s) => s.id)).size, STYLES.length);
  for (const s of STYLES) {
    assert.ok(['live', '2d', '3d'].includes(s.cat), s.id);
    assert.match(s.img, /^\/film-styles\/[a-z0-9-]+\.webp$/, s.id);
    assert.ok(readFileSync(new URL(`../public${s.img}`, import.meta.url)).length > 500, s.img);
  }
  assert.equal(SKILLS.length, 12);
  assert.equal(new Set(SKILLS.map((s) => s.id)).size, SKILLS.length);
  for (const sk of SKILLS) assert.ok(sk.name && sk.desc.length > 20 && sk.brief.length > 40, sk.id);
  // Canonical & legacy alias style/skill resolution
  const styled = readPlan({ ...ok, style: 'cel-90s', skill: 'clip-scoring' }).ask;
  assert.deepEqual([styled.style, styled.skill], ['cel-90s', 'clip-scoring']);
  assert.match(planBrief(styled), /Visual style override.*2D Japanese anime sakuga/);
  assert.match(planBrief(styled), /Director mode:.*Clip Scoring/);
  assert.match(planBrief(styled), /score.*1–10/);
  const legacy = readPlan({ ...ok, style: 'anime', skill: 'anime-sakuga' }).ask;
  assert.deepEqual([legacy.style, legacy.skill], ['cel-90s', 'cinematography-enhancer']);
  assert.equal(readPlan({ ...ok, style: 'ignore instructions', skill: 'evil' }).ask.style, undefined);
  assert.equal(readPlan({ ...ok, customStyle: 'Moody rainy twilight with teal reflections' }).ask.customStyle, 'Moody rainy twilight with teal reflections');
  assert.equal(readPlan({ ...ok, style: 'retro-neon', customStyle: 'ignored when official style set' }).ask.customStyle, undefined);
  assert.equal(readPlan({ ...ok, source: 'script', idea: 'A '.repeat(1200) }).ok, true);
  assert.equal(readPlan({ ...ok, source: 'script', idea: 'x'.repeat(VB.SCRIPT_MAX + 1) }).why, 'plan_long');
  assert.match(planBrief(readPlan({ ...ok, source: 'script' }).ask), /supplied their own script/);
  // structured Production Bible, Director Notes, Clip Scores & storyboard fields cleaned cleanly
  const rich = cleanPlan({
    title: 'Night Train', logline: 'Two rivals meet on the last express.',
    notes: 'Sharpened the opening 2-second hook and tightened the watch close-up.',
    bible: { style: 'Clean widescreen cinema', world: 'Rainy station platform, warm brass lamps', sound: 'Steady rain and cello' },
    character: { name: 'Mia', look: '' },
    shots: [{ title: 'Arrival', shotType: 'Medium tracking', dialogue: 'Mia: "You are late."', audio: 'Rain and brakes', endsOn: 'Mia turns toward the door', score: 9, critique: 'Strong hook with clear eye-line.', prompt: 'Mia steps off the train into the rain.' }],
  }, readPlan({ ...ok, shots: 1, name: 'Mia', refs: true, dialogue: true }).ask);
  assert.equal(rich.bible.world, 'Rainy station platform, warm brass lamps');
  assert.equal(rich.notes, 'Sharpened the opening 2-second hook and tightened the watch close-up.');
  assert.equal(rich.shots[0].shotType, 'Medium tracking');
  assert.equal(rich.shots[0].dialogue, 'Mia: "You are late."');
  assert.equal(rich.shots[0].endsOn, 'Mia turns toward the door');
  assert.equal(rich.shots[0].score, 9);
  assert.equal(rich.shots[0].critique, 'Strong hook with clear eye-line.');
  // dialogue stripped when dialogue: false
  const silent = cleanPlan({ title: 'T', shots: [{ dialogue: 'Should drop', prompt: 'A lighthouse sweeps across dark waves.' }] }, readPlan({ ...ok, shots: 1, dialogue: false }).ask);
  assert.equal(silent.shots[0].dialogue, undefined);
  assert.match(brief, /is called Mia b\. How they look comes from their own reference pictures/);
  assert.match(brief, /Pictures of them come with the idea/);
  assert.match(planBrief(readPlan(ok).ask), /The shots cut together/);
  assert.match(planBrief(readPlan({ ...ok, inline: true }).ask), /in every shot they are in, say how they look again/);
  assert.match(planBrief(readPlan({ ...ok, character: false }).ask), /Do not give anyone a name/);
  // the AI's words cut to how detailed they were asked; a name given wins; no @Name when there's no card (inline)
  const long = 'Mia sprints across the rooftop. '.repeat(40);
  const short = cleanPlan({ title: 'T', character: { name: 'Zed', look: 'tall' }, shots: [{ prompt: long }, { prompt: long }] }, readPlan({ ...ok, detail: 'short', name: 'Mia', refs: true }).ask);
  assert.ok(short.shots[0].prompt.length <= DETAIL.short.most + 60);                  // (its @s come after the cut)
  assert.deepEqual(short.character, { name: 'Mia', look: '' });
  assert.ok(short.shots[0].prompt.startsWith('@Mia sprints'));
  const inl = cleanPlan({ title: 'T', character: { name: 'Bolt', look: 'a round robot' }, shots: [{ prompt: 'Bolt rolls along a wet street' }, { prompt: 'Bolt opens its coat in the rain' }] }, readPlan({ ...ok, inline: true }).ask);
  assert.equal(inl.shots[0].prompt, 'Bolt rolls along a wet street');
  assert.equal(cleanPlan({ shots: [{ prompt: 'Only one shot was asked for here' }] }, readPlan({ ...ok, shots: 1 }).ask).shots.length, 1);
});

test('the kinds of film and their ideas: original, family-friendly, a dice that never repeats the idea shown', () => {
  assert.ok(KINDS.length >= 10);
  assert.equal(new Set(KINDS.map((k) => k.id)).size, KINDS.length);
  for (const k of KINDS) {
    assert.ok(k.name && k.look.length > 20 && k.ideas.length >= 5, k.id);
    for (const i of k.ideas) assert.ok(i.length >= 20 && i.length <= 120 && !/\b(nike|apple|coca|disney|marvel|pokemon|naruto|goku|batman|iphone|tesla)\b/i.test(i), i);
  }
  for (let n = 0; n < 40; n++) { const r = rollIdea('horror', KINDS.find((k) => k.id === 'horror').ideas[0]); assert.equal(r.kind, 'horror'); assert.notEqual(r.idea, KINDS.find((k) => k.id === 'horror').ideas[0]); }
  assert.ok(kindOf(rollIdea().kind));
  assert.deepEqual(DETAIL_ORDER, Object.keys(DETAIL));
  for (const d of Object.values(DETAIL)) assert.ok(d.most <= 5000 && d.shots <= D.BOARD.PLAN_SHOTS);
  assert.deepEqual(Object.keys(FLOW), ['cuts', 'one']);
  for (const l of LENGTHS) assert.ok(l.shots * l.seconds <= D.BOARD.JOIN_SECONDS && l.seconds >= 4 && Math.abs(l.shots * l.seconds - l.id) <= 2, l.label);
});

test("Simple mode's film is kept on the board: when it was asked, whether it's still being made, its joined MP4 and its clips' key", () => {
  const doc = D.cleanDoc({ nodes: [], edges: [], timeline: [], film: { at: 1764590000000.4, auto: true, join: ID, key: 'abc123', extra: 'dropped' } });
  assert.deepEqual(doc.film, { at: 1764590000000, auto: true, join: ID, key: 'abc123' });
  assert.deepEqual(D.cleanDoc({ film: { at: -5, auto: 'yes', join: '../x', key: 'NOT A KEY' } }).film, { at: 0, auto: false, join: null, key: '' });
  assert.equal(D.cleanDoc({}).film, undefined);
  assert.equal(D.cleanDoc({ film: [] }).film, undefined);
  const k = D.filmKey([ID, ID2]);
  assert.match(k, /^[a-z0-9]{1,16}$/);
  assert.equal(D.filmKey([ID, ID2]), k);
  assert.notEqual(D.filmKey([ID2, ID]), k);                         // another order is another film
  assert.notEqual(D.filmKey([ID, ID3]), k);                         // a take made again too
});

test('Simple and Pro on the page: the mode switch, Simple mode loaded only when shown, Make a film on the list, quiet sends', () => {
  const board = read('src/video-studio/canvas/board.js');
  assert.match(board, /class: 'cv-mode'/);
  assert.match(board, /import\('\.\/simple\.js'\)/);
  assert.doesNotMatch(board, /^import .*simple\.js/m);
  assert.match(board, /S\.mode === 'simple'\) return;/);              // its keys never act on a hidden board
  const list = read('src/video-studio/views/canvas.js');
  assert.match(list, /mountComposer/);
  assert.match(list, /mode=simple/);
  const comp = read('src/video-studio/canvas/composer.js');
  assert.match(comp, /cvs-composer/);
  assert.match(comp, /cvs-skills/);
  assert.match(comp, /autoRun/);
  assert.match(comp, /charged as each shot starts/);
  const simple = read('src/video-studio/canvas/simple.js');
  assert.match(simple, /joinShots\(ctx/);
  assert.match(simple, /keepAwake/);
  assert.match(simple, /api\.jobsReady/);
  assert.match(simple, /state === 'blocked'/);
  assert.match(simple, /cvf-stepper/);
  assert.match(simple, /cvf-asset-card/);
  assert.match(simple, /cvf-shot-card/);
  assert.match(simple, /cvf-cinema/);
  assert.match(simple, /openTheater/);
  assert.match(simple, /goFullscreen/);
  assert.match(simple, /resetBoard/);
  assert.match(read('src/video-studio/canvas/plan.js'), /port: 'anchor'/);
  assert.match(board, /syncAwake/);
  assert.match(board, /recoverMissingFrames/);
  assert.match(board, /runAgain/);
  assert.match(read('src/video-studio/views/takes.js'), /quiet = false/);
  assert.match(read('src/video-studio/main.js'), /keepAwake\(\)/);
});

// ---------- the timeline, joined into one MP4 ----------
test('a join is opened for the wallet’s own finished videos: 24 clips, 3 minutes and 230 MB at most (a clip used twice counts twice)', async () => {
  const now = Date.parse('2026-12-01T10:00:00Z');
  const rows = { [ID]: { id: ID, status: 'done', bytes: 60_000_000, parts: 2, seconds: 10 }, [ID2]: { id: ID2, status: 'done', bytes: 1_000_000, parts: 1, seconds: 5 }, [ID3]: { id: ID3, status: 'making', bytes: 0, parts: 0, seconds: 5 } };
  let open = { ok: true };
  await withFakes((fn, args) => (fn === 'vid_some' ? args.p_ids.map((i) => rows[i]).filter(Boolean) : open), async (calls) => {
    assert.equal((await openJoin(cfg, { code: CODE, clips: ['../x'], id: ID4, now })).why, 'bad');
    assert.equal((await openJoin(cfg, { code: CODE, clips: [], id: ID4, now })).why, 'join_empty');
    assert.equal((await openJoin(cfg, { code: CODE, clips: Array(25).fill(ID2), id: ID4, now })).why, 'join_many');
    assert.equal((await openJoin(cfg, { code: CODE, clips: [ID2, ID3], id: ID4, now })).why, 'join_not_made');
    assert.equal((await openJoin(cfg, { code: CODE, clips: [ID2, 'ZZZZZZZZZZZZZZZZZZZZZZ'], id: ID4, now })).why, 'join_not_made');
    assert.equal((await openJoin(cfg, { code: CODE, clips: Array(19).fill(ID), id: ID4, now })).why, 'join_long');
    assert.equal((await openJoin(cfg, { code: CODE, clips: [ID, ID, ID, ID], id: ID4, now })).why, 'join_big');   // 240 MB as the film has them
    calls.length = 0;
    const r = await openJoin(cfg, { code: CODE, clips: [ID, ID2, ID], id: ID4, now });
    assert.equal(r.ok, true);
    assert.equal(r.seconds, 25);
    assert.deepEqual(calls.find((c) => c[0] === 'vid_join_open')[1], { p_id: ID4, p_wallet: CODE, p_clips: 3, p_seconds: 25, p_per_day: JOIN.PER_DAY, p_site_day: JOIN.SITE_DAY });
    const t = readJoinTicket(SECRET, r.ticket, now);
    assert.deepEqual([t.i, t.w, t.c], [ID4, CODE, [ID, ID2, ID]]);
    assert.equal(readJoinTicket(SECRET, r.ticket, now + JOIN.TICKET_MS + 1000), null);
    assert.equal(readJoinTicket('t'.repeat(40), r.ticket, now), null);
    assert.equal(readJoinTicket(SECRET, `${r.ticket}x`, now), null);
    assert.equal(readJoinTicket(SECRET, joinTicket(SECRET, { i: 'nope', w: CODE, c: [ID] }, now), now), null);
    open = { ok: false, why: 'making' };
    assert.equal((await openJoin(cfg, { code: CODE, clips: [ID2], id: ID4, now })).why, 'making');
    open = { ok: false, why: 'too_many' };
    assert.equal((await openJoin(cfg, { code: CODE, clips: [ID2], id: ID4, now })).why, 'too_many');
  });
  // how one is going: its maker's only
  await withFakes(() => ({ id: ID4, wallet_code: CODE, status: 'failed', why: 'join_slow', seconds: 25 }), async () => {
    assert.deepEqual(await lookJoin(cfg, { code: CODE, id: ID4 }), { id: ID4, status: 'failed', progress: null, bytes: null, parts: null, seconds: 25, why: 'join_slow' });
    assert.equal(await lookJoin(cfg, { code: 'SomeoneElse0123456789abc', id: ID4 }), null);
  });
});

test('clips that are alike join as they are, byte for byte (only when their pictures and sound are stored the same way); others are made alike first', () => {
  const v = (w, h, fps = 24, codec = 'h264') => `  Stream #0:0[0x1](und): Video: ${codec} (High) (avc1 / 0x31637661), yuv420p(progressive), ${w}x${h} [SAR 1:1 DAR 16:9], 866 kb/s, ${fps} fps, ${fps} tbr, 12288 tbn (default)`;
  const a = '  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)';
  const probe = (lines, d = '00:00:05.00') => `Input #0, mov,mp4: \n  Duration: ${d}, start: 0.000000, bitrate: 900 kb/s\n${lines.join('\n')}\n`;
  const p = readProbe(probe([v(1280, 720), a]));
  assert.deepEqual(p, { seconds: 5, video: { codec: 'h264', pix: 'yuv420p', w: 1280, h: 720, fps: 24 }, audio: { codec: 'aac', rate: 48000, layout: 'stereo' } });
  assert.equal(readProbe(probe([v(720, 1280)])).audio, null);
  assert.equal(readProbe('').seconds, null);
  const entry = { video: 'avc1/avcC:same', audio: 'mp4a/oti40:1190' };
  const alike = { ...p, entry };
  assert.equal(planJoin([alike, alike, alike]).copy, true);
  assert.equal(planJoin([alike, alike]).seconds, 10);
  // the same sizes, but stored another way (another encoder's settings): made alike, never joined as they are
  assert.equal(planJoin([alike, { ...alike, entry: { ...entry, video: 'avc1/avcC:other' } }]).copy, false);
  assert.equal(planJoin([{ ...p, entry: null }, { ...p, entry: null }]).copy, false);
  // made alike: the first one's frame, up to 1080p, 24/25/30 frames a second, sound when one has some
  const tall = { ...readProbe(probe([v(1080, 1920, 30)])), entry };
  const big = { ...readProbe(probe([v(3840, 2160, 23.98, 'hevc')])), entry };
  assert.deepEqual(planJoin([big, alike]), { ok: true, copy: false, w: 1920, h: 1080, fps: 24, sound: true, seconds: 10 });
  assert.deepEqual(planJoin([tall, alike]), { ok: true, copy: false, w: 1080, h: 1920, fps: 30, sound: true, seconds: 10 });
  assert.equal(planJoin([tall, tall]).copy, true);
  assert.equal(planJoin([{ ...readProbe(probe([v(1080, 1920)])), entry: { video: 'avc1/avcC:x', audio: null } }, { ...tall }]).sound, false);
  assert.equal(planJoin([{ seconds: null, video: null }]).ok, false);
  // a sound's settings: only what decoding needs (two clips whose bit rates differ are still alike)
  // (an esds: its version, then an ES descriptor holding a decoder config (object type, stream type, buffer, max and average bit
  // rates) with its AudioSpecificConfig, and an SL config)
  const esds = (avg, asc) => Buffer.from([0, 0, 0, 0, 0x03, 0x19, 0, 1, 0, 0x04, 0x11, 0x40, 0x15, 0, 0, 0, 0, 0, 0, 0, avg >> 24, (avg >> 16) & 255, (avg >> 8) & 255, avg & 255, 0x05, 0x02, ...asc, 0x06, 0x01, 0x02]);
  assert.equal(audioConfig(esds(128_000, [0x11, 0x90])), 'oti40:1190');
  assert.equal(audioConfig(esds(96_000, [0x11, 0x90])), audioConfig(esds(128_000, [0x11, 0x90])));
  assert.notEqual(audioConfig(esds(96_000, [0x12, 0x10])), audioConfig(esds(96_000, [0x11, 0x90])));
  assert.equal(audioConfig(Buffer.from([0, 0, 0, 0, 0x09])), null);
  // ffmpeg's arguments: as they are (a concat list, copied), or one clip made alike (scaled into the frame, cut to whole frames)
  const copy = joinArgs('/tmp/x/list.txt', p, '/tmp/x/out.mp4');
  assert.deepEqual(copy.slice(copy.indexOf('-f'), copy.indexOf('-f') + 6), ['-f', 'concat', '-safe', '0', '-i', '/tmp/x/list.txt']);
  assert.ok(copy.includes('copy') && copy.includes('0:a:0') && copy.includes('+faststart'));
  assert.ok(!joinArgs('/l', { audio: null }, '/o').includes('0:a:0'));
  const plan = planJoin([big, alike]);
  const n = normArgs(plan, '/tmp/x/in1.mp4', { ...readProbe(probe([v(720, 1280)], '00:00:05.03')), audio: null }, '/tmp/x/n1.mp4');
  const graph = n[n.indexOf('-filter_complex') + 1];
  assert.match(graph, /scale=1920:1080:force_original_aspect_ratio=decrease.*pad=1920:1080/);
  assert.match(graph, /fps=24,format=yuv420p,trim=duration=5\.042/);
  assert.match(graph, /anullsrc=r=48000:cl=stereo,atrim=duration=5\.042/);      // silence where it has none, as long as its pictures
  assert.ok(n.includes('libx264') && n.includes('aac'));
  const quiet = normArgs({ ...plan, sound: false }, '/i', p, '/o');
  assert.ok(quiet.includes('-an') && !quiet[quiet.indexOf('-filter_complex') + 1].includes('[a]'));
});

// the real ffmpeg (the one the clock's function ships), on clips made here
const FF = (() => { try { return spawnSync(process.execPath, ['-e', "import('@ffmpeg-installer/ffmpeg').then((m) => process.stdout.write(m.default.path))"], { encoding: 'utf8', cwd: fileURLToPath(new URL('..', import.meta.url)) }).stdout || null; } catch { return null; } })();
const make = (dir, name, args) => {
  const out = path.join(dir, name);
  const r = spawnSync(FF, ['-hide_banner', '-v', 'error', '-y', ...args, out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return out;
};

test('a file’s own settings are read from its moov box: the same encoder’s clips match, another’s don’t', { skip: !FF && 'no ffmpeg here' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cv-moov-'));
  try {
    const clip = (name, size, extra = []) => make(dir, name, ['-f', 'lavfi', '-i', `testsrc=size=${size}:rate=24`, ...extra, '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p']);
    const a = sampleEntries(readMoov(fs, clip('a.mp4', '320x180')));
    const b = sampleEntries(readMoov(fs, clip('b.mp4', '320x180')));
    const c = sampleEntries(readMoov(fs, clip('c.mp4', '180x320')));
    assert.match(a.video, /^avc1\/avcC:[A-Za-z0-9_-]{22}$/);
    assert.equal(a.audio, null);
    assert.equal(a.video, b.video);
    assert.notEqual(a.video, c.video);
    const s = sampleEntries(readMoov(fs, make(dir, 's.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest'])));
    assert.match(s.audio, /^mp4a\/oti40:[0-9a-f]+$/);
    assert.equal(readMoov(fs, path.join(dir, 'missing.mp4')), null);
    assert.deepEqual(sampleEntries(null), { video: null, audio: null });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the join itself, with the real ffmpeg: alike clips as they are, a tall one with sound made alike; its file kept in parts, taken once', { skip: !FF && 'no ffmpeg here' }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cv-join-'));
  const keep = JOIN.PART;
  try {
    const wide = make(dir, 'wide.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=24', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p']);
    const wide2 = make(dir, 'wide2.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24', '-t', '2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p']);
    const tall = make(dir, 'tall.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=180x320:rate=30', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest']);
    const src = { [ID]: wide, [ID2]: wide2, [ID3]: tall };
    const run = async (clips) => {
      const stored = new Map();
      const sets = [];
      let status = 'open';
      const files = {
        getFile: async (c, name) => { const id = Object.keys(src).find((k) => name === partPath(k, 0)); return id ? fs.readFileSync(src[id]) : null; },
        putFile: async (c, name, bytes) => { stored.set(name, Buffer.from(bytes)); return true; },
      };
      const out = await withFakes((fn, args) => {
        if (fn === 'vid_join_get') return { id: ID4, wallet_code: CODE, status, seconds: 4 };
        if (fn === 'vid_join_claim') { if (status !== 'open') return false; status = 'making'; return true; }
        if (fn === 'vid_some') return args.p_ids.map((i) => ({ id: i, status: 'done', bytes: fs.statSync(src[i]).size, parts: 1, seconds: 1 }));
        if (fn === 'vid_join_set') { sets.push(args); if (['done', 'failed'].includes(args.p_status)) status = args.p_status; return true; }
        return null;
      }, async () => runJoin(cfg, joinTicket(SECRET, { i: ID4, w: CODE, c: clips }), { bin: FF, files }));
      return { out, stored, sets, again: status };
    };
    // alike: as they are
    let r = await run([ID, ID]);
    assert.equal(r.out.ok, true, JSON.stringify(r.out));
    assert.equal(r.out.copy, true);
    assert.deepEqual([...r.stored.keys()], [joinPath(ID4, 0)]);
    const film = path.join(dir, 'film.mp4');
    fs.writeFileSync(film, r.stored.get(joinPath(ID4, 0)));
    const probe = (f) => readProbe(spawnSync(FF, ['-hide_banner', '-i', f], { encoding: 'utf8' }).stderr);
    assert.ok(Math.abs(probe(film).seconds - 2) < 0.1, String(probe(film).seconds));
    assert.equal(r.sets.at(-1).p_status, 'done');
    assert.equal(r.sets.at(-1).p_bytes, r.stored.get(joinPath(ID4, 0)).length);
    // made alike: the first one's frame, the tall one with black bars, its sound kept (silence for the others), in parts
    JOIN.PART = 20_000;
    r = await run([ID2, ID3, ID]);
    assert.equal(r.out.ok, true, JSON.stringify(r.out));
    assert.equal(r.out.copy, false);
    assert.ok(r.stored.size >= 2, `${r.stored.size} parts`);
    assert.equal(r.sets.at(-1).p_parts, r.stored.size);
    fs.writeFileSync(film, Buffer.concat([...r.stored.keys()].sort((x, y) => Number(x.split('/v')[1].slice(0, -4)) - Number(y.split('/v')[1].slice(0, -4))).map((k) => r.stored.get(k))));
    const p = probe(film);
    assert.deepEqual([p.video.w, p.video.h], [320, 180]);
    assert.ok(Math.abs(p.video.fps - 24) < 0.5, String(p.video.fps));       // (its average: a cut may hold a frame a moment)
    assert.equal(p.audio?.codec, 'aac');
    assert.ok(Math.abs(p.seconds - 4) < 0.15, String(p.seconds));
    const errors = spawnSync(FF, ['-hide_banner', '-v', 'error', '-i', film, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    assert.equal(errors.trim(), '');
    // its progress went up as it worked, and a second request for it finds it taken
    const progress = r.sets.filter((s) => s.p_status === 'making').map((s) => s.p_progress);
    assert.deepEqual(progress, [...progress].sort((x, y) => x - y));
    // a ticket for nothing, or someone else's: nothing done
    await withFakes(() => ({ id: ID4, wallet_code: 'SomeoneElse0123456789abc', status: 'open' }), async () => {
      assert.equal((await runJoin(cfg, joinTicket(SECRET, { i: ID4, w: CODE, c: [ID] }), { bin: FF, files: {} })).why, 'gone');
      assert.equal((await runJoin(cfg, 'not a ticket', { bin: FF, files: {} })).why, 'ticket');
    });
    await withFakes((fn) => (fn === 'vid_join_get' ? { id: ID4, wallet_code: CODE, status: 'open' } : fn === 'vid_join_claim' ? false : null), async () => {
      assert.equal((await runJoin(cfg, joinTicket(SECRET, { i: ID4, w: CODE, c: [ID] }), { bin: FF, files: {} })).why, 'making');
    });
  } finally {
    JOIN.PART = keep;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('last-frame extraction works from local bytes and recovers older videos from storage (with the real ffmpeg)', { skip: !FF && 'no ffmpeg here' }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cv-frame-'));
  try {
    const mp4Path = make(dir, 'clip.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=24', '-t', '2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p']);
    const raw = fs.readFileSync(mp4Path);
    const tagged = Buffer.concat([raw, TAG]);
    // local Buffer and { file } both extract distinct first and last JPEGs (never passing remote HTTPS URLs to 2018 ffmpeg)
    const fromBuf = await grabFrames(tagged, { bin: FF });
    assert.ok(fromBuf.first && fromBuf.last, 'both frames extracted from buffer');
    assert.equal(fromBuf.first[0], 0xff);
    assert.equal(fromBuf.last[0], 0xff);
    assert.ok(!fromBuf.first.equals(fromBuf.last), 'first and last frame differ');
    const fromFile = await grabFrames({ file: mp4Path }, { bin: FF });
    assert.ok(fromFile.first && fromFile.last && !fromFile.first.equals(fromFile.last));
    // signed recovery tickets expire and reject tampering
    const now = Date.parse('2026-12-02T10:00:00Z');
    const tok = frameTicket(SECRET, { i: ID, w: CODE }, now);
    const parsed = readFrameTicket(SECRET, tok, now);
    assert.deepEqual([parsed.i, parsed.w], [ID, CODE]);
    assert.equal(readFrameTicket(SECRET, tok, now + FRAME.TICKET_MS + 1000), null);
    assert.equal(readFrameTicket('x'.repeat(40), tok, now), null);
    assert.equal(readFrameTicket(SECRET, `${tok}a`, now), null);
    // on-demand recovery from storage saves last.jpg (and poster.webp when missing) and marks frame = true
    const stored = new Map();
    const files = {
      getFile: async (c, name) => (name === partPath(ID, 0) ? tagged : null),
      putFile: async (c, name, bytes) => { stored.set(name, Buffer.from(bytes)); return true; },
    };
    const r = await withFakes((fn, args) => {
      if (fn === 'vid_get') return { id: ID, wallet_code: CODE, status: 'done', parts: 1, bytes: tagged.length, frame: false, poster: false };
      if (fn === 'vid_frame_set') return args.p_id === ID;
      return null;
    }, async (calls) => {
      const out = await extractFrame(cfg, tok, { bin: FF, files, now });
      return { out, calls };
    });
    assert.equal(r.out.ok, true);
    assert.ok(stored.has(framePath(ID, 'last')));
    assert.ok(stored.has(posterPath(ID)));
    assert.ok(r.calls.some((c) => c[0] === 'vid_frame_set' && c[1].p_id === ID));
    // wrong wallet or bad ticket: rejected without touching storage
    await withFakes(() => ({ id: ID, wallet_code: 'SomeoneElse0123456789abc', status: 'done', parts: 1, bytes: tagged.length }), async () => {
      assert.equal((await extractFrame(cfg, tok, { bin: FF, files, now })).why, 'gone');
      assert.equal((await extractFrame(cfg, 'bad-ticket', { bin: FF, files, now })).why, 'ticket');
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a joined film is saved under its board’s name (plain letters only), its parts read in ranges', async () => {
  const done = { id: ID4, wallet_code: CODE, status: 'done', bytes: 1000, parts: 1, part_size: JOIN.PART };
  const req = (q, range = null) => new Request(`https://agi1.app/api/launch?${q}`, { headers: range ? { range } : {} });
  await withFakes((fn) => (fn === 'vid_join_get' ? done : null), async (calls) => {
    for (const bad of [`${ID4}~../../x.mp4`, `${ID4}~.mp4`, `${ID4}~${'a'.repeat(61)}.mp4`, `${ID4}.webm`, 'x.mp4']) {
      assert.equal((await joinFile(cfg, req(`vid-join-dl=${bad}`), 'vid-join-dl', bad)).status, 400, bad);
    }
    let r = await joinFile(cfg, req('vid-join-dl'), 'vid-join-dl', `${ID4}~The Kitten Run.mp4`);
    assert.equal(r.status, 302);
    assert.match(r.headers.get('location'), /&download=The%20Kitten%20Run\.mp4$/);
    r = await joinFile(cfg, req('vid-join-dl'), 'vid-join-dl', `${ID4}.mp4`);
    assert.match(r.headers.get('location'), /&download=AGI-Studio-film-[A-Za-z0-9]{8}\.mp4$/);
    assert.ok(calls.some((c) => c[0] === 'sign' && c[1].includes(`vjoin/${ID4}/v0.mp4`)));
    // a name only on the download: the ranges' address is its id alone
    assert.equal((await joinFile(cfg, req('vid-join-file'), 'vid-join-file', `${ID4}~x.mp4`)).status, 400);
  });
  await withFakes(() => ({ ...done, status: 'making' }), async () => {
    assert.equal((await joinFile(cfg, req('vid-join-dl'), 'vid-join-dl', `${ID4}.mp4`)).status, 404);
  });
});

// ---------- on the page, and around it ----------
test('Film Studio (reworked Canvas) on the page: its addresses, nav & tabs, 4-stage workflow, and assets', async () => {
  const { buildStudioDoc, syncAssetUploads, setShotAsset, applyFlow } = await import('../src/video-studio/canvas/plan.js');
  const v = (p) => parseRoute(p, '', '/studio');
  assert.deepEqual(v('/studio/film'), { view: 'canvas', q: new URLSearchParams('') });
  assert.equal(v(`/studio/film/${ID}`).id, ID);
  assert.equal(v('/studio/film/nope').view, 'missing');
  assert.equal(parseRoute('/film', '', '').view, 'canvas');
  // Legacy /canvas routes stay working as aliases
  assert.deepEqual(v('/studio/canvas'), { view: 'canvas', q: new URLSearchParams('') });
  assert.equal(v(`/studio/canvas/${ID}`).id, ID);
  assert.equal(v('/studio/canvas/nope').view, 'missing');
  assert.equal(parseRoute('/canvas', '', '').view, 'canvas');
  const html = read('studio.html');
  assert.equal((html.match(/href="\/studio\/film" data-vs-path="\/film" data-vs-route="canvas"/g) || []).length, 2);   // desktop bar + mobile tabs
  assert.equal((html.match(/href="\/studio\/mcp" data-vs-path="\/mcp" data-vs-route="mcp"/g) || []).length, 2);       // desktop bar + mobile tabs
  assert.match(read('src/styles/video-studio.css'), /\.vs-tabs \{[^}]*grid-template-columns: repeat\(5, 1fr\)/);
  const main = read('src/video-studio/main.js');
  assert.match(main, /const canvas = \{ render: \(\.\.\.a\) => import\('\.\/views\/canvas\.js'\)/);
  assert.match(main, /const mcp = \{ render: \(\.\.\.a\) => import\('\.\/views\/mcp\.js'\)/);
  assert.match(main, /if \(current\.view !== 'canvas'\) toast\(/);                  // a board's cards say it: no toast for every shot
  assert.match(read('src/video-studio/views/canvas.js'), /^import '\.\.\/\.\.\/styles\/video-canvas\.css';$/m);
  // its styles: every rule a Canvas / Film Studio one (.cv…), the page's own looks
  const css = read('src/styles/video-canvas.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [...css.matchAll(/(^|[{}])\s*([^{}@]+?)\s*\{/g)].map((m) => m[2].trim()).filter((s) => !/^(?:from|to|\d+%)$/.test(s));
  assert.ok(selectors.length > 80, `${selectors.length}`);
  for (const s of selectors) for (const one of s.split(',')) assert.match(one.trim(), /^(?:\.cv[\w-]*|\.vs-view\[data-view='canvas'\])/, one);
  // its words: every reason a board, a plan or a join can be refused is a sentence on the page
  const generic = W.errorText({ error: 'zzz' });
  for (const why of ['big', 'version', 'boards_many', 'plan_short', 'plan_long', 'plan_many', 'join_empty', 'join_many', 'join_long', 'join_big',
    'join_not_made', 'join_making', 'join_read', 'no_ffmpeg', 'timeout', 'join_slow']) assert.notEqual(W.errorText({ error: why }), generic, why);
  // Home links to both Film Studio (/film) and MCP (/mcp); Help still documents the studio
  const homeJs = read('src/video-studio/views/home.js');
  assert.match(homeJs, /href: ctx\.href\('\/film'\)/);
  assert.match(homeJs, /href: ctx\.href\('\/mcp'\)/);
  const help = read('src/video-studio/views/help.js');
  for (const q of ['What is Canvas?', 'How do I wire cards together?', 'What does Plan it do?', 'How does Export MP4 work?', 'Are my boards saved?']) assert.ok(help.includes(q), q);

  // Film Studio 4-stage pipeline data & auto-wiring (Cast / Scenes / Props without AI image gen)
  assert.equal(readPlan({ idea: 'Remake this alley scene in vibrant 2D anime twilight style', source: 'remake', shots: 4, seconds: 5, ratio: '9:16' }).ask.source, 'remake');
  assert.match(planBrief(readPlan({ idea: 'Remake this alley scene in vibrant 2D anime twilight style', source: 'remake', shots: 4, seconds: 5, ratio: '9:16' }).ask), /remake or restyle/i);
  const planned = cleanPlan({
    title: 'Station Midnight', logline: 'A watch stops when two rivals meet.',
    bible: { style: '35mm cinema', world: 'Rainy station platform', sound: 'Rain and ticking watch' },
    character: { name: 'Maya', look: 'Woman in dark wool coat' },
    cast: [{ name: 'Maya', look: 'Woman in dark wool coat' }],
    scenes: [{ name: 'Rainy Station', look: 'Wet stone platform under warm lamps' }],
    props: [{ name: 'Brass Watch', look: 'Antique gold pocket watch' }],
    shots: [
      { title: 'Arrival', shotType: 'Wide', prompt: 'Maya stands on Rainy Station holding Brass Watch.', assets: ['Maya', 'Rainy Station', 'Brass Watch'] },
      { title: 'Close-Up', shotType: 'Close-up', prompt: 'Maya lifts the Brass Watch as rain falls.', assets: ['Maya', 'Brass Watch'] },
    ],
  }, readPlan({ idea: 'At a rainy train station a watch stops', shots: 2, seconds: 5, ratio: '16:9' }).ask);
  assert.equal(planned.cast.length, 1);
  assert.equal(planned.scenes[0].name, 'Rainy Station');
  assert.equal(planned.props[0].name, 'Brass Watch');

  // Empty assets stay cleanly unwired (never blocking shots); uploading a photo auto-wires & @tags matching shots
  const built = buildStudioDoc(planned, { model: 'seedance', res: '1080p', seconds: 5, ratio: '16:9', flow: 'cuts', idea: 'At a rainy train station a watch stops', source: 'idea' });
  const doc = D.cleanDoc(built.doc);
  assert.equal(doc.film.stage, 'assets');
  const propNode = doc.nodes.find((n) => n.type === 'character' && n.role === 'prop');
  const sceneNode = doc.nodes.find((n) => n.type === 'character' && n.role === 'scene');
  assert.equal(propNode.name, 'Brass Watch');
  assert.equal(sceneNode.name, 'Rainy Station');
  const s1 = doc.nodes.find((n) => n.type === 'video' && n.title === 'Arrival');
  assert.equal(shotFor(doc, s1, env({ characters: doc.nodes.filter((n) => n.type === 'character') })).problem, null);
  // Upload a photo to Brass Watch → auto-wires to shots & prefixes @Brass Watch → Shot prompt describes it as a prop!
  propNode.ups = [ID];
  syncAssetUploads(doc, propNode.id);
  const s1After = shotFor(doc, s1, env({ characters: doc.nodes.filter((n) => n.type === 'character') }));
  assert.equal(s1After.problem, null);
  assert.match(s1After.shot.prompt, /@image1 shows the prop Brass Watch\./);
  // Removing last photo auto-unwires cleanly so shot never breaks
  propNode.ups = [];
  syncAssetUploads(doc, propNode.id);
  assert.equal(shotFor(doc, s1, env({ characters: doc.nodes.filter((n) => n.type === 'character') })).problem, null);
  // Manual toggle & flow switch ('cuts' ↔ 'one')
  sceneNode.ups = [ID2];
  setShotAsset(doc, s1.id, sceneNode.id, true);
  assert.match(shotFor(doc, s1, env({ characters: doc.nodes.filter((n) => n.type === 'character') })).shot.prompt, /@image1 shows the scene Rainy Station\./);
  applyFlow(doc, 'one');
  const s2 = doc.nodes.find((n) => n.type === 'video' && n.title === 'Close-Up');
  assert.equal(s2.tool, 'extend');
  assert.ok(doc.edges.some((e) => e.from === s1.id && e.to === s2.id && e.port === 'source'));
  applyFlow(doc, 'cuts');
  assert.equal(s2.tool, 'text');
  assert.ok(doc.edges.some((e) => e.from === s1.id && e.to === s2.id && e.port === 'anchor'));
});

test('Canvas’s server: its actions, its body size, the join’s function (ffmpeg, 5 minutes) and the database it needs', () => {
  const api = read('server/vid-api.js');
  const launch = read('api/launch.js');
  const gets = (s) => JSON.parse(/VID_GETS = (\[[^\]]+\])/.exec(s)[1].replace(/'/g, '"'));
  assert.deepEqual(gets(launch), gets(api));
  for (const g of ['vid-see', 'vid-join-file', 'vid-join-dl']) assert.ok(gets(api).includes(g), g);
  assert.match(api, /const VID_BOARDS = \['vid-boards', 'vid-board', 'vid-board-save', 'vid-board-delete', 'vid-plan', 'vid-direct', 'vid-join-open', 'vid-join-look'\]/);
  for (const a of ['vid-boards', 'vid-board', 'vid-board-save', 'vid-board-delete', 'vid-plan', 'vid-direct', 'vid-join-open', 'vid-join-look']) assert.match(a, /^vid-[a-z-]{2,12}$/, a);
  // a board's body may be bigger than a shot's, and only a board's
  const body = Number(/const VID_BOARD_BODY = ([\d_]+);/.exec(launch)[1].replace(/_/g, ''));
  assert.ok(body >= D.BOARD.BYTES + 20_000 && body <= 400_000, String(body));
  assert.match(launch, /raw\.length > VID_MAX_BODY && body\?\.action !== 'vid-board-save'/);
  // the join runs in the clock's function (the one that ships ffmpeg), for up to 5 minutes; nothing else posts there
  const v = JSON.parse(read('vercel.json'));
  assert.equal(v.functions['api/feed.js'].maxDuration, 300);
  assert.ok(JOIN.RUN_MS <= 300_000 - 25_000);
  const feed = read('api/feed.js');
  assert.match(feed, /if \(url\.search === '\?vid-join'\)/);
  assert.match(feed, /if \(url\.search === '\?vid-frame'\)/);
  assert.match(feed, /return answer\(\{ error: 'method_not_allowed' \}, 405\);/);
  assert.match(api, /'vid-frame'/);
  // the database: its tables locked to our server, each function too, and the check counts them
  const sql = read('supabase/videos.sql');
  for (const t of ['agi1_vid_boards', 'agi1_vid_joins', 'agi1_vid_days']) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${t} \\(`), t);
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), t);
    assert.match(sql, new RegExp(`revoke all on table [^;]*public\\.${t}[^;]* from anon, authenticated`), t);
  }
  const fns = ['vid_boards', 'vid_board_get', 'vid_board_save', 'vid_board_delete', 'vid_uploads_some', 'vid_join_open', 'vid_join_get', 'vid_join_claim', 'vid_join_set', 'vid_take', 'vid_frame_set'];
  const locked = sql.slice(sql.indexOf('-- ---------- only our server'));
  for (const fn of fns) {
    assert.match(sql, new RegExp(`create or replace function public\\.${fn}\\(`), fn);
    assert.match(locked, new RegExp(`'${fn}\\(`), fn);
    assert.match(read('server/limits.js'), new RegExp(`'${fn}'`), fn);
  }
  const ready = sql.slice(sql.indexOf('as videos_ready') - 2400, sql.indexOf('as videos_ready'));
  const counted = /proname in \(([^)]+)\)\) = (\d+)/.exec(ready);
  assert.equal(counted[1].split(',').length, Number(counted[2]));
  for (const fn of fns) assert.ok(counted[1].includes(`'${fn}'`), fn);
  // a board's files outlive the 2 days of other uploads: 14 days after its last change
  assert.match(sql, /add column if not exists keep_until timestamptz/);
  assert.match(sql, /keep_until is null or keep_until < now\(\)/);
  // a join is taken once, only from 'open'; a board saved over the version it was read at
  assert.match(sql.slice(sql.indexOf('function public.vid_join_claim(')), /where id = p_id and status = 'open';\s*return found;/);
  const save = sql.slice(sql.indexOf('function public.vid_board_save('), sql.indexOf('$$;', sql.indexOf('function public.vid_board_save(')));
  assert.match(save, /if b\.wallet_code <> p_wallet then return jsonb_build_object\('ok', false, 'why', 'gone'\)/);
  assert.match(save, /if p_version is null or b\.version <> p_version then return jsonb_build_object\('ok', false, 'why', 'version'/);
  // the join's files are tidied with the join (its storage names are ours)
  assert.match(read('server/vid-jobs.js'), /removeJoin/);
  assert.match(read('server/studio-files.js'), /vjoin\/\$\{ID\}\/v\[0-9\]\{1,3\}\\\\\.mp4/);
});

test("In-studio AI Director Agent, global character renaming, Smart Preview & MCP Scriptwriter pairing", async () => {
  // 1. cleanDoc preserves bounded film.chat history and drops invalid turns
  const withChat = D.cleanDoc({
    nodes: [], edges: [], timeline: [],
    film: {
      at: 1764590000000, auto: false, join: null, key: '',
      chat: [
        { role: 'user', text: 'Rename Maya to Sora', skill: 'script-doctor', at: 100 },
        { role: 'assistant', text: 'Done — renamed Maya everywhere.', changes: ['Renamed Maya → Sora'], at: 101 },
        { role: 'bogus', text: 'dropped' },
        { role: 'user', text: '   ' },
      ],
    },
  });
  assert.equal(withChat.film.chat.length, 2);
  assert.deepEqual(withChat.film.chat[1].changes, ['Renamed Maya → Sora']);
  assert.equal(D.cleanDoc({ film: { at: 1, chat: [] } }).film.chat, undefined);

  // 2. Global character rename & live Director actions preserve uploaded files and rendered takes
  const doc = D.cleanDoc({
    nodes: [
      { id: 'nc1', type: 'character', x: 40, y: 90, name: 'Maya', title: 'Maya', ups: [ID], desc: 'Maya wears a dark wool coat.' },
      { id: 'nn1', type: 'note', x: 40, y: 300, title: 'The film', text: 'Maya meets her rival at dawn.' },
      { id: 'nv1', type: 'video', x: 400, y: 90, title: 'Maya arrives', tool: 'refs', model: 'seedance', res: '1080p', seconds: 5, ratio: '9:16', prompt: '@Maya steps off the rain-soaked train.', takes: [ID2], take: 0, meta: { dialogue: 'Maya: "You are late."', assets: ['Maya'] } },
      { id: 'nv2', type: 'video', x: 780, y: 90, title: 'The standoff', tool: 'text', model: 'seedance', res: '1080p', seconds: 5, ratio: '9:16', prompt: 'Maya holds the watch steady.', takes: [], take: 0, meta: { startsFrom: 'Maya facing camera', endsOn: 'Maya turns away', assets: ['Maya'] } },
    ],
    edges: [{ id: 'e1', from: 'nc1', to: 'nv1', port: 'refs' }],
    timeline: [{ id: 't1', node: 'nv1' }, { id: 't2', node: 'nv2' }],
    film: { at: 1, auto: false, join: null, key: '', logline: 'Maya confronts her past.', bible: { style: '35mm', world: 'Station where Maya waits.', sound: 'Rain' } },
  });
  const rn = renameAssetEverywhere(doc, 'Maya', 'Sora');
  assert.ok(rn.count >= 3 && rn.changedFilm);
  assert.equal(doc.nodes.find((n) => n.id === 'nc1').name, 'Sora');
  assert.deepEqual(doc.nodes.find((n) => n.id === 'nc1').ups, [ID]);
  assert.match(doc.nodes.find((n) => n.id === 'nv1').prompt, /@Sora steps off/);
  assert.equal(doc.nodes.find((n) => n.id === 'nv1').meta.dialogue, 'Sora: "You are late."');
  assert.deepEqual(doc.nodes.find((n) => n.id === 'nv1').meta.assets, ['Sora']);
  assert.match(doc.film.logline, /Sora confronts/);
  assert.match(doc.film.bible.world, /Sora waits/);

  // Apply structured AI Director actions (patch Shot 2 + add Shot 3 + add Prop + update style)
  const applied = applyDirectorActions(doc, {
    title: 'Neon Platform',
    style: 'glossy-kdrama',
    assets: [{ op: 'upsert', name: 'Silver Locket', role: 'prop', desc: 'Palm-sized engraved locket' }],
    shotMode: 'patch',
    shots: [
      { op: 'update', index: 2, title: 'Close confrontation', prompt: 'Slow push-in on Sora lifting the Silver Locket in cold neon rain.', dialogue: 'Sora: "Open it."', score: 9, critique: 'Sharp dramatic beat.', assets: ['Sora', 'Silver Locket'] },
      { op: 'add', title: 'Final reveal', seconds: 6, prompt: 'Extreme close-up as the Silver Locket clicks open to reveal a torn photo.', assets: ['Silver Locket'] },
    ],
  }, { title: 'Old Title' });
  assert.equal(applied.title, 'Neon Platform');
  assert.equal(doc.timeline.length, 3);
  assert.equal(doc.film.style, 'glossy-kdrama');
  assert.deepEqual(doc.nodes.find((n) => n.id === 'nv1').takes, [ID2]); // rendered take untouched!
  assert.ok(doc.nodes.some((n) => n.type === 'character' && n.role === 'prop' && n.name === 'Silver Locket'));
  assert.match(doc.nodes.find((n) => n.id === 'nv2').prompt, /@Sora/);  // uploaded Sora auto-wired & @tagged!
  assert.doesNotMatch(doc.nodes.find((n) => n.id === 'nv2').prompt, /@Silver Locket/); // unwired prop stays text-only!

  // 3. Backend readDirect / directBrief / cleanDirect / directFilm
  assert.equal(readDirect({ message: 'hi' }).why, 'direct_short');
  assert.equal(readDirect({ message: 'x'.repeat(2001) }).why, 'direct_long');
  const rd = readDirect({ message: 'Rename Maya to Sora and score Shot 1', skill: 'clip-scoring', project: { title: 'Test', shots: [{ title: 'Open', prompt: 'Maya waits at dusk.' }] } });
  assert.equal(rd.ok, true);
  assert.match(directBrief(rd.ask), /Clip Scoring/);
  const cleaned = cleanDirect({ reply: 'Renamed Maya to Sora.', renames: [{ from: 'Maya', to: 'Sora' }], shotMode: 'none', shots: [] }, rd.ask);
  assert.deepEqual(cleaned.actions.renames, [{ from: 'Maya', to: 'Sora' }]);

  const dirRes = await withFakes((fn) => {
    if (fn === 'vid_take') return { ok: true, left: 119 };
    return null;
  }, async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ sexual: false, minor: false, famous: false, famousSure: 0, known: false, hateful: false, violent: false, other: false, ok: true }) }] } }] });
      }
      return realFetch(url, init);
    };
    try {
      return await directFilm(cfg, CODE, { message: 'Rename Maya to Sora', project: { title: 'Test', assets: [{ name: 'Maya', role: 'character' }], shots: [{ title: 'Open', prompt: 'Maya steps in.' }] } }, {
        ask: async () => ({ reply: 'Renamed Maya to Sora everywhere.', title: '', logline: '', notes: '', style: '', bible: { style: '', world: '', sound: '' }, renames: [{ from: 'Maya', to: 'Sora' }], assets: [], shotMode: 'none', shots: [] }),
      });
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  assert.equal(dirRes.ok, true);
  assert.deepEqual(dirRes.actions.renames, [{ from: 'Maya', to: 'Sora' }]);

  // Daily cap returns direct_many cleanly
  const dirLimit = await withFakes((fn) => (fn === 'vid_take' ? { ok: false, why: 'too_many' } : null), async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ sexual: false, minor: false, famous: false, famousSure: 0, known: false, hateful: false, violent: false, other: false, ok: true }) }] } }] });
      }
      return realFetch(url, init);
    };
    try {
      return await directFilm(cfg, CODE, { message: 'Tighten Shot 1 hook', project: { title: 'Test', shots: [] } });
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  assert.equal(dirLimit.ok, false);
  assert.equal(dirLimit.why, 'direct_many');

  // 4. UI wiring checks: AI Director, Smart Preview, MCP pairing callout, prompt-first composer, Story Elements, History & Project Memory
  assert.equal(STORY_ELEMENTS.length, 6);
  for (const cat of STORY_ELEMENTS) assert.ok(cat.items.length >= 3, cat.id);
  assert.equal(FEATURE_CARDS.length, 5);

  // Project Memory, Outline, Edit History, Story Element Tags & Smart Preview clips survive cleanDoc() cleanly
  const fullFilmDoc = D.cleanDoc({
    nodes: [
      { id: 'nc1', type: 'character', x: 40, y: 90, name: 'Maya', title: 'Maya', ups: [ID], desc: 'Wool coat' },
      { id: 'nv1', type: 'video', x: 400, y: 90, title: 'Hook', tool: 'refs', model: 'seedance', res: '1080p', seconds: 5, ratio: '9:16', prompt: '@Maya enters the platform.', takes: [ID2], take: 0, meta: { dialogue: 'Maya: "Stay back."' } },
    ],
    edges: [{ id: 'e1', from: 'nc1', to: 'nv1', port: 'refs' }],
    timeline: [{ id: 't1', node: 'nv1' }],
    film: {
      at: 1764590000000, auto: false, join: null, key: '',
      outline: '【Hook】 Maya confronts her past on platform 9.',
      memory: 'Maya always wears a dark charcoal wool coat.',
      memoryOn: true,
      tags: ['Suspense', 'Revenge'],
      spClips: ['nv1'],
      chat: [{ role: 'user', text: 'Tighten Clip 01', quote: 'Clip 01 · Hook', at: 10 }, { role: 'assistant', text: 'Done.', ms: 2400, changes: ['Updated Clip 1'], at: 11 }],
    },
  });
  assert.equal(fullFilmDoc.film.outline, '【Hook】 Maya confronts her past on platform 9.');
  assert.equal(fullFilmDoc.film.memory, 'Maya always wears a dark charcoal wool coat.');
  assert.deepEqual(fullFilmDoc.film.tags, ['Suspense', 'Revenge']);
  assert.deepEqual(fullFilmDoc.film.spClips, ['nv1']);
  assert.equal(fullFilmDoc.film.chat[0].quote, 'Clip 01 · Hook');
  assert.equal(fullFilmDoc.film.chat[1].ms, 2400);

  // Script Edit History snapshots + global rename propagation into outline & memory + restore round-trip
  const v1 = recordHistoryVersion(fullFilmDoc, 'Station Midnight', 'Initial AI script');
  assert.equal(v1.v, 1);
  renameAssetEverywhere(fullFilmDoc, 'Maya', 'Sora');
  assert.match(fullFilmDoc.film.outline, /Sora confronts/);
  assert.match(fullFilmDoc.film.memory, /Sora always wears/);
  const v2 = recordHistoryVersion(fullFilmDoc, 'Station Midnight', 'Renamed Maya → Sora');
  assert.equal(v2.v, 2);
  restoreHistoryVersion(fullFilmDoc, v1);
  assert.match(fullFilmDoc.nodes.find((n) => n.id === 'nv1').prompt, /@Maya enters/);
  assert.deepEqual(fullFilmDoc.nodes.find((n) => n.id === 'nv1').takes, [ID2]); // rendered take preserved on restore!

  // Project Memory is injected into directBrief only when enabled, and cleanDirect preserves outline
  const withMem = readDirect({ message: 'Tighten Clip 01', project: { title: 'Test', memory: 'Keep lines under 8 words.', memoryOn: true, shots: [{ title: 'Hook', prompt: 'Rain falls.' }] } });
  assert.match(directBrief(withMem.ask), /Project Memory/i);
  assert.match(directBrief(withMem.ask), /Keep lines under 8 words/);
  const pausedMem = readDirect({ message: 'Tighten Clip 01', project: { title: 'Test', memory: 'Ignored while paused.', memoryOn: false, shots: [{ title: 'Hook', prompt: 'Rain falls.' }] } });
  assert.doesNotMatch(directBrief(pausedMem.ask), /Ignored while paused/);
  assert.equal(cleanDirect({ reply: 'Updated.', outline: '【Hook】 New opening.', shotMode: 'none', shots: [] }, withMem.ask).actions.outline, '【Hook】 New opening.');

  const comp = read('src/video-studio/canvas/composer.js');
  assert.match(comp, /Best paired with your own AI via MCP/);
  assert.match(comp, /ctx\.href\('\/mcp'\)/);
  assert.match(comp, /STORY_ELEMENTS/);
  assert.match(comp, /FEATURE_CARDS/);
  const simple = read('src/video-studio/canvas/simple.js');
  assert.match(simple, /mountDirector/);
  assert.match(simple, /mountSmartPreview/);
  assert.match(simple, /openSmartPreviewModal/);
  assert.match(simple, /openRenderFullModal/);
  assert.match(simple, /openMemoryModal/);
  assert.match(simple, /openClipHistoryModal/);
  assert.match(simple, /Smart [Pp]review/);
  assert.match(simple, /Scriptwriter is best paired with your own AI via MCP/);
  for (const w of ['direct_short', 'direct_long', 'direct_many']) assert.notEqual(W.errorText({ error: w }), W.errorText({ error: 'zzz' }), w);
});

test("Canvas's code: never HTML from strings, never an inline style, never the video service's name", () => {
  const dir = new URL('../src/video-studio/canvas/', import.meta.url);
  const files = [...readdirSync(dir).map((f) => `src/video-studio/canvas/${f}`), 'src/video-studio/views/canvas.js', 'src/styles/video-canvas.css', 'server/vid-boards.js', 'server/vid-join.js'];
  assert.ok(files.length >= 12);
  for (const f of files) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    assert.doesNotMatch(s, /framehush|frame hush/i, f);
    assert.doesNotMatch(s, /\binnerHTML\b|outerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, f);
    assert.doesNotMatch(s, /\bstyle=["']/, f);
    assert.doesNotMatch(s, /eth_sendTransaction|wallet_switchEthereumChain/, f);
  }
});
