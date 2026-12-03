// AGI Studio's Canvas (2026-12-01; the owner: "do you know how dreamina canvas works? can you add something like that to the
// studio"; the owner's choices: no AI pictures (uploads only), boards "Saved to their wallet"): a board of connected nodes.
// Pure, no page needed: the page draws a board from it, our server (server/vid-boards.js) checks every board it saves with it,
// and tests/canvas.test.js checks it.
//
// A board is one JSON document: { v: 1, view: { x, y, z, w, h }, nodes: [...], edges: [...], timeline: [...], film? }
//   nodes: each { id, type, x, y, title? } and, by its type:
//     note       text, w                      some words (an idea, a description): wired into a shot, they open its prompt
//     picture    up, name                      an uploaded picture (its upload's id)
//     clip       up, name, seconds             an uploaded video (2 to 30 s; "Video" on the page since 2026-12-01)
//     sound      up, name, seconds             an uploaded sound (2 to 30 s)
//     character  name, ups                     a character's files: pictures (up to 8), videos and sounds (up to 3 each, since
//                                              2026-12-01): wired into a shot, they're its references and @Name in its words
//                                              means them (like Dreamina's subject nodes)
//     video      tool, model, res, seconds, ratio, draft, upRes, prompt, takes, take
//                                              a shot: one of Create's tools and models, its takes (its videos' ids), the one shown
//     group      w, h, tone                    a frame around nodes, with a title
//   edges: { id, from, to, port }: a node's output wired into one of a shot's inputs (port: what it's for, by the shot's tool)
//   timeline: { id, node }: shots in the order they're played and joined (each its shown take)
//   film: { at, auto, join, key } (2026-12-01, Simple mode): when its film was asked for, whether its shots are still being
//     made (while the board is open, a day at most), and the film joined from them (a join's id), once it is, with its clips'
//     key (filmKey: a take made again makes it out of date)
// Only ids of uploads and videos are kept, never a file: the files stay on our server (an upload on a board is kept 14 days after
// the board's last change; a video, as long as videos are kept).
import { TOOLS, MODELS, RES, RATIOS, UPSCALE, PROMPT } from '../catalog.js';

export const BOARD = {
  MAX: 50,                 // boards a wallet may keep
  NODES: 160,              // nodes on a board
  EDGES: 320,
  TIMELINE: 40,
  BYTES: 300_000,          // a board's document, as JSON
  TITLE: 80,
  LABEL: 60,               // a node's title, a group's
  NOTE: 4000,              // a note's words
  NAME: 40,                // a character's name, a file's name is cut at 80
  PICS: 8,                 // a character's pictures
  TAKES: 20,               // a shot's takes (videos) kept on it
  COORD: 200_000,
  CHAR_FILES: 14,          // a character's files (BOARD.PICS pictures, CHAR_VIDEOS videos, CHAR_SOUNDS sounds)
  CHAR_VIDEOS: 3,
  CHAR_SOUNDS: 3,
  PLAN_SHOTS: 20,          // "Plan it": shots a film may have
  KEEP_DAYS: 14,           // an upload on a board: kept this long after the board's last change
  JOIN_CLIPS: 24,          // a timeline joined into one MP4: at most this many clips,
  JOIN_SECONDS: 180,       // this long,
  JOIN_BYTES: 230_000_000, // these many bytes together
};
export const BOARD_ID = /^[A-Za-z0-9_-]{22}$/;
export const NODE_ID = /^[a-z][a-z0-9]{1,15}$/;
const UP_ID = /^[A-Za-z0-9_-]{22}$/;

export const NODE_TYPES = ['note', 'picture', 'clip', 'sound', 'character', 'video', 'group'];
// What each node gives through its output (null: it has none)
export const OUT = { note: 'words', picture: 'picture', clip: 'clip', sound: 'sound', character: 'character', video: 'video', group: null };
export const KIND_NAME = { words: 'Notes', picture: 'Picture', clip: 'Video', sound: 'Sound', character: 'Character', video: 'Shot' };

// A shot's inputs, by its tool (the same as Create's slots): id, label, what it takes, many (any number) or one, need (the shot
// can't be made without it)
const WORDS = { id: 'words', label: 'Notes', takes: ['words'], many: true };
const ANCHOR = { id: 'anchor', label: 'Match look of', takes: ['video'] };
export const PORTS = {
  text: [ANCHOR, WORDS],
  image: [{ id: 'first', label: 'First frame', takes: ['picture'], need: true }, WORDS],
  frames: [{ id: 'first', label: 'First frame', takes: ['picture'], need: true }, { id: 'last', label: 'Last frame', takes: ['picture'], need: true }, WORDS],
  refs: [{ id: 'refs', label: 'References', takes: ['picture', 'character', 'clip', 'sound'], many: true, need: true }, ANCHOR, WORDS],
  motion: [{ id: 'copy', label: 'Video to copy', takes: ['clip'], need: true }, { id: 'who', label: 'Who does it', takes: ['picture', 'character'] }, WORDS],
  audio: [{ id: 'sound', label: 'Sound', takes: ['sound'], need: true }, { id: 'who', label: 'Who sings or speaks', takes: ['picture', 'character'] }, WORDS],
  edit: [{ id: 'source', label: 'Video to edit', takes: ['video', 'clip'], need: true }, { id: 'refs', label: 'Pictures and sounds', takes: ['picture', 'character', 'sound'], many: true }, WORDS],
  // (2026-12-01) and its characters and references; (2026-12-02) plus optional Shot 1 look anchor for long chains
  extend: [{ id: 'source', label: 'Continue from', takes: ['video'], need: true }, { id: 'refs', label: 'Characters and references', takes: ['picture', 'character', 'clip', 'sound'], many: true }, ANCHOR, WORDS],
  upscale: [{ id: 'source', label: 'Video to upscale', takes: ['video', 'clip'], need: true }],
};
export const PORT_IDS = ['first', 'last', 'refs', 'copy', 'who', 'sound', 'source', 'anchor', 'words'];
export const portsOf = (tool) => PORTS[tool] || PORTS.text;
export const portOf = (tool, id) => portsOf(tool).find((p) => p.id === id) || null;

// ---------- making things ----------
const rand = (n) => {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
};
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const newNodeId = (prefix = 'n') => `${prefix}${[...rand(7)].map((b) => ABC[b % 36]).join('')}`;
const ID_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const newBoardId = () => [...rand(22)].map((b) => ID_ABC[b & 63]).join('');

export const VIDEO_DEFAULTS = { tool: 'text', model: 'seedance', res: '1080p', seconds: 5, ratio: '16:9', draft: false, upRes: '4k', prompt: '', takes: [], take: 0 };
// A new node of a type at (x, y), with what's given
export function makeNode(type, x, y, more = {}) {
  const base = { id: newNodeId(type === 'group' ? 'g' : 'n'), type, x: Math.round(x), y: Math.round(y) };
  if (type === 'note') return { ...base, text: '', w: 260, ...more };
  if (type === 'picture' || type === 'clip' || type === 'sound') return { ...base, up: null, name: '', ...(type === 'picture' ? {} : { seconds: null }), ...more };
  if (type === 'character') return { ...base, name: '', ups: [], ...more };
  if (type === 'video') return { ...base, title: '', ...VIDEO_DEFAULTS, takes: [], ...more };
  return { ...base, title: 'Scene', w: 640, h: 420, tone: 'mist', ...more };
}
export const blankDoc = () => ({ v: 1, view: { x: 0, y: 0, z: 1 }, nodes: [], edges: [], timeline: [] });

// ---------- checking a board (what our server keeps; the page cleans what it loads with it too) ----------
const text = (v, most) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, most) : '');
const line = (v, most) => text(v, most * 4).replace(/\s+/g, ' ').trim().slice(0, most).trim();
const coord = (v) => (Number.isFinite(Number(v)) ? Math.round(Math.min(BOARD.COORD, Math.max(-BOARD.COORD, Number(v))) * 10) / 10 : 0);
const within = (v, lo, hi, dflt) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : dflt);
const upId = (v) => (typeof v === 'string' && UP_ID.test(v) ? v : null);
const secondsOf = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 60 ? Math.round(Number(v) * 100) / 100 : null);
export const cleanTitle = (v) => line(v, BOARD.TITLE) || 'Untitled board';

function cleanNode(n) {
  if (!n || typeof n !== 'object' || !NODE_TYPES.includes(n.type) || typeof n.id !== 'string' || !NODE_ID.test(n.id)) return null;
  const base = { id: n.id, type: n.type, x: coord(n.x), y: coord(n.y) };
  const title = line(n.title, BOARD.LABEL);
  if (title) base.title = title;
  switch (n.type) {
    case 'note': return { ...base, text: text(n.text, BOARD.NOTE), w: within(n.w, 180, 640, 260) };
    case 'picture': return { ...base, up: upId(n.up), name: line(n.name, 80) };
    case 'clip':
    case 'sound': return { ...base, up: upId(n.up), name: line(n.name, 80), seconds: secondsOf(n.seconds) };
    case 'character': {
      const ups = [...new Set((Array.isArray(n.ups) ? n.ups : []).map(upId).filter(Boolean))].slice(0, BOARD.CHAR_FILES);
      const role = n.role === 'scene' || n.role === 'prop' ? n.role : null;
      const desc = line(n.desc, 300);
      return { ...base, name: line(n.name, BOARD.NAME), ups, ...(role ? { role } : {}), ...(desc ? { desc } : {}) };
    }
    case 'video': {
      const tool = Object.hasOwn(TOOLS, n.tool) ? n.tool : 'text';
      const takes = [...new Set((Array.isArray(n.takes) ? n.takes : []).filter((t) => typeof t === 'string' && UP_ID.test(t)))].slice(-BOARD.TAKES);
      const m = n.meta && typeof n.meta === 'object' && !Array.isArray(n.meta) ? n.meta : null;
      const assets = Array.isArray(m?.assets) ? [...new Set(m.assets.map((a) => line(a, BOARD.NAME)).filter(Boolean))].slice(0, 8) : [];
      const score = Number.isInteger(Number(m?.score)) && Number(m.score) >= 1 && Number(m.score) <= 10 ? Number(m.score) : null;
      const meta = m ? {
        ...(line(m.shotType, 80) ? { shotType: line(m.shotType, 80) } : {}),
        ...(line(m.startsFrom, 220) ? { startsFrom: line(m.startsFrom, 220) } : {}),
        ...(line(m.dialogue, 200) ? { dialogue: line(m.dialogue, 200) } : {}),
        ...(line(m.audio, 220) ? { audio: line(m.audio, 220) } : {}),
        ...(line(m.endsOn, 220) ? { endsOn: line(m.endsOn, 220) } : {}),
        ...(score ? { score } : {}),
        ...(line(m.critique, 220) ? { critique: line(m.critique, 220) } : {}),
        ...(assets.length ? { assets } : {}),
      } : null;
      return {
        ...base, tool, model: Object.hasOwn(MODELS, n.model) ? n.model : VIDEO_DEFAULTS.model, res: Object.hasOwn(RES, n.res) ? n.res : VIDEO_DEFAULTS.res,
        seconds: within(n.seconds, 1, 60, VIDEO_DEFAULTS.seconds), ratio: Object.hasOwn(RATIOS, n.ratio) ? n.ratio : VIDEO_DEFAULTS.ratio,
        draft: n.draft === true, upRes: UPSCALE.res.includes(n.upRes) ? n.upRes : VIDEO_DEFAULTS.upRes, prompt: text(n.prompt, PROMPT.MAX),
        takes, take: takes.length ? within(n.take, 0, takes.length - 1, takes.length - 1) : 0,
        ...(meta && Object.keys(meta).length ? { meta } : {}),
      };
    }
    default:
      return { ...base, title: title || 'Scene', w: within(n.w, 160, 6000, 640), h: within(n.h, 120, 6000, 420), tone: ['mist', 'tungsten', 'key', 'rec'].includes(n.tone) ? n.tone : 'mist' };
  }
}

// → the board as it may be kept (anything unknown dropped, every list cut to its size), or null when it isn't a board at all
export function cleanDoc(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const nodes = [];
  const seen = new Set();
  for (const n of Array.isArray(raw.nodes) ? raw.nodes : []) {
    if (nodes.length >= BOARD.NODES) break;
    const c = cleanNode(n);
    if (c && !seen.has(c.id)) { seen.add(c.id); nodes.push(c); }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  const wires = new Set();
  for (const e of Array.isArray(raw.edges) ? raw.edges : []) {
    if (edges.length >= BOARD.EDGES) break;
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !NODE_ID.test(e.id) || seen.has(e.id)) continue;
    const from = byId.get(e.from), to = byId.get(e.to);
    if (!from || !to || from === to || to.type !== 'video' || !OUT[from.type] || !PORT_IDS.includes(e.port)) continue;
    const key = `${e.from}>${e.to}:${e.port}`;
    if (wires.has(key)) continue;
    wires.add(key);
    seen.add(e.id);
    edges.push({ id: e.id, from: e.from, to: e.to, port: e.port });
  }
  const timeline = [];
  for (const t of Array.isArray(raw.timeline) ? raw.timeline : []) {
    if (timeline.length >= BOARD.TIMELINE) break;
    if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !NODE_ID.test(t.id) || seen.has(t.id) || byId.get(t.node)?.type !== 'video') continue;
    seen.add(t.id);
    timeline.push({ id: t.id, node: t.node });
  }
  const v = raw.view && typeof raw.view === 'object' ? raw.view : {};
  const z = Number.isFinite(Number(v.z)) ? Math.min(2, Math.max(0.15, Number(v.z))) : 1;
  // (w, h: the size of the screen it was seen on, so another screen shows the same place, fitted to it)
  const side = (n) => (Number.isFinite(Number(n)) && Number(n) >= 100 && Number(n) <= 10_000 ? Math.round(Number(n)) : null);
  const screen = side(v.w) && side(v.h) ? { w: side(v.w), h: side(v.h) } : {};
  const out = { v: 1, view: { x: coord(v.x), y: coord(v.y), z: Math.round(z * 1000) / 1000, ...screen }, nodes, edges, timeline };
  // (Film Studio / Simple mode) its film project state
  const f = raw.film && typeof raw.film === 'object' && !Array.isArray(raw.film) ? raw.film : null;
  if (f) {
    const at = Number.isFinite(Number(f.at)) && Number(f.at) > 0 ? Math.round(Number(f.at)) : 0;
    const b = f.bible && typeof f.bible === 'object' && !Array.isArray(f.bible) ? f.bible : null;
    const bible = b && (line(b.style, 400) || line(b.world, 400) || line(b.sound, 300))
      ? { style: line(b.style, 400), world: line(b.world, 400), sound: line(b.sound, 300) }
      : null;
    const stage = ['script', 'assets', 'storyboard', 'export'].includes(f.stage) ? f.stage : null;
    const sourceMode = ['idea', 'script', 'remake'].includes(f.sourceMode) ? f.sourceMode : null;
    const logline = line(f.logline, 300);
    const sourceIdea = text(f.sourceIdea, 4000).trim();
    const style = line(f.style, 30);
    const customStyle = line(f.customStyle, 160);
    const kind = line(f.kind, 30);
    const skill = line(f.skill, 40);
    const notes = line(f.notes, 600);
    const flow = f.flow === 'one' || f.flow === 'cuts' ? f.flow : null;
    const outline = text(f.outline, 3200).trim();
    const memory = text(f.memory, 4000).trim();
    const memoryOn = typeof f.memoryOn === 'boolean' ? f.memoryOn : null;
    const tags = Array.isArray(f.tags) ? [...new Set(f.tags.map((t) => line(t, 40)).filter(Boolean))].slice(0, 12) : [];
    const spClips = Array.isArray(f.spClips) ? [...new Set(f.spClips.filter((x) => typeof x === 'string' && NODE_ID.test(x)))].slice(0, 24) : [];
    const history = Array.isArray(f.history)
      ? f.history
        .filter((h) => h && typeof h === 'object')
        .map((h, idx) => {
          const label = line(h.label, 90);
          if (!label) return null;
          const v = Number.isInteger(Number(h.v)) && Number(h.v) >= 1 ? Number(h.v) : idx + 1;
          const hAt = Number.isFinite(Number(h.at)) && Number(h.at) > 0 ? Math.round(Number(h.at)) : 0;
          const hShots = Array.isArray(h.shots)
            ? h.shots.slice(0, BOARD.PLAN_SHOTS).map((s) => ({
              title: line(s?.title, BOARD.LABEL),
              prompt: text(s?.prompt, 1200).trim(),
              ...(line(s?.dialogue, 200) ? { dialogue: line(s.dialogue, 200) } : {}),
            })).filter((s) => s.title || s.prompt)
            : [];
          return {
            v,
            label,
            ...(hAt ? { at: hAt } : {}),
            ...(line(h.title, BOARD.TITLE) ? { title: line(h.title, BOARD.TITLE) } : {}),
            ...(line(h.logline, 300) ? { logline: line(h.logline, 300) } : {}),
            ...(text(h.outline, 1600).trim() ? { outline: text(h.outline, 1600).trim() } : {}),
            ...(hShots.length ? { shots: hShots } : {}),
          };
        })
        .filter(Boolean)
        .slice(-14)
      : [];
    const chat = Array.isArray(f.chat)
      ? f.chat
        .filter((m) => m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => {
          const msgText = text(m.text, 1400).trim();
          if (!msgText) return null;
          const sk = line(m.skill, 40);
          const changes = Array.isArray(m.changes) ? m.changes.map((c) => line(c, 90)).filter(Boolean).slice(0, 8) : [];
          const mAt = Number.isFinite(Number(m.at)) && Number(m.at) > 0 ? Math.round(Number(m.at)) : 0;
          const ms = Number.isFinite(Number(m.ms)) && Number(m.ms) > 0 ? Math.min(300_000, Math.round(Number(m.ms))) : 0;
          const quote = line(m.quote, 120);
          return {
            role: m.role,
            text: msgText,
            ...(sk ? { skill: sk } : {}),
            ...(changes.length ? { changes } : {}),
            ...(mAt ? { at: mAt } : {}),
            ...(ms ? { ms } : {}),
            ...(quote ? { quote } : {}),
          };
        })
        .filter(Boolean)
        .slice(-24)
      : [];
    out.film = {
      at, auto: f.auto === true, join: typeof f.join === 'string' && UP_ID.test(f.join) ? f.join : null,
      key: typeof f.key === 'string' && /^[a-z0-9]{1,16}$/.test(f.key) ? f.key : '',
      ...(f.draft === true ? { draft: true } : {}),
      ...(bible ? { bible } : {}),
      ...(stage ? { stage } : {}),
      ...(logline ? { logline } : {}),
      ...(sourceIdea ? { sourceIdea } : {}),
      ...(sourceMode ? { sourceMode } : {}),
      ...(style ? { style } : {}),
      ...(customStyle ? { customStyle } : {}),
      ...(kind ? { kind } : {}),
      ...(skill ? { skill } : {}),
      ...(notes ? { notes } : {}),
      ...(flow ? { flow } : {}),
      ...(typeof f.dialogue === 'boolean' ? { dialogue: f.dialogue } : {}),
      ...(outline ? { outline } : {}),
      ...(memory ? { memory } : {}),
      ...(memoryOn !== null ? { memoryOn } : {}),
      ...(tags.length ? { tags } : {}),
      ...(spClips.length ? { spClips } : {}),
      ...(history.length ? { history } : {}),
      ...(chat.length ? { chat } : {}),
    };
  }
  return out;
}

// (Simple mode) a film's clips, in order, as a short key: its joined MP4 is for these clips only
export const filmKey = (ids) => {
  let a = 5381, b = 52711;
  for (const ch of ids.join(',')) { const c = ch.charCodeAt(0); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) ^ c; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`.slice(0, 16);
};

// The ids a board points at: its uploads (pictures, clips, sounds, characters' pictures) and its videos (shots' takes)
export const uploadsIn = (doc) => [...new Set((doc?.nodes || []).flatMap((n) => (n.type === 'character' ? n.ups || [] : n.up ? [n.up] : [])))];
export const jobsIn = (doc) => [...new Set((doc?.nodes || []).flatMap((n) => (n.type === 'video' ? n.takes || [] : [])))];
// The take a shot shows (its video's id), or null
export const takeOf = (node) => (node?.type === 'video' && node.takes?.length ? node.takes[Math.min(node.take || 0, node.takes.length - 1)] ?? null : null);

// ---------- wires ----------
// Can `from`'s output go into `to`'s input `port`? → null, or why not: 'self' | 'kind' (it doesn't take that) | 'full' (that
// input takes one and has one) | 'twice' (already wired there) | 'loop' (the shot would wait for itself)
export function wireNo(doc, from, to, port) {
  if (!from || !to || from.id === to.id) return 'self';
  if (to.type !== 'video') return 'kind';
  const p = portOf(to.tool, port);
  if (!p || !p.takes.includes(OUT[from.type])) return 'kind';
  const into = doc.edges.filter((e) => e.to === to.id && e.port === port);
  if (into.some((e) => e.from === from.id)) return 'twice';
  if (!p.many && into.length) return 'full';
  if (from.type === 'video' && reaches(doc, to.id, from.id)) return 'loop';
  return null;
}
// Is there a path of wires from a to b?
export function reaches(doc, a, b) {
  const next = new Map();
  for (const e of doc.edges) { if (!next.has(e.from)) next.set(e.from, []); next.get(e.from).push(e.to); }
  const seen = new Set([a]);
  const todo = [a];
  while (todo.length) {
    const x = todo.pop();
    if (x === b) return true;
    for (const y of next.get(x) || []) if (!seen.has(y)) { seen.add(y); todo.push(y); }
  }
  return false;
}
// The input of `to` that `from` goes into when it's dropped on the node itself: the first that takes it and has room (one that
// takes one and has one: null)
export function pickPort(doc, from, to) {
  if (!from || !to || to.type !== 'video') return null;
  for (const p of portsOf(to.tool)) if (!wireNo(doc, from, to, p.id)) return p.id;
  return null;
}
// The shots that use a node's output, and what comes after them (to say "made from an older take")
export function after(doc, id) {
  const out = new Set();
  const todo = [id];
  while (todo.length) {
    const x = todo.pop();
    for (const e of doc.edges) if (e.from === x && !out.has(e.to)) { out.add(e.to); todo.push(e.to); }
  }
  return out;
}
// The shots in the order they can be made (a shot after the shots it waits for)
export function inOrder(doc, ids) {
  const want = new Set(ids);
  const out = [];
  const done = new Set();
  const visit = (id, stack = new Set()) => {
    if (done.has(id) || stack.has(id)) return;
    stack.add(id);
    for (const e of doc.edges) if (e.to === id && want.has(e.from)) visit(e.from, stack);
    done.add(id);
    if (want.has(id)) out.push(id);
  };
  for (const id of ids) visit(id);
  return out;
}
