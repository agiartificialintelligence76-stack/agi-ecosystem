// AGI Studio's Canvas (2026-12-01): a shot on the board, read from its settings and what's wired into it, as the very shot
// Create sends (POST vid-make: the same server checks, the same price). Pure: the page asks it for every shot as the board
// changes, and tests/canvas.test.js checks it.
//
// env: { job(id) → a video as the page has it (or null), upload(id) → { state: 'ok' | 'up' | 'bad' | 'gone', seconds, kind } (or
// null: not known yet), down: the routes the video service says are down, characters: every character on the board (for an
// @Name that isn't wired) }
// → { shot, price: { credits, usd, what } | null, problem: { text, soft, port? } | null, waits: [node ids it waits for], tags:
// [{ tag, label }] (what its words may point at), refs: { img, vid, aud } }
import { MODELS, ROUTES, RES, RES_ORDER, RATIOS, UPSCALE, EDIT, PROMPT, MAX_REFS, pickRoute, modelSpan, secondsAt, snapSeconds, toolLead, missingTags, upscaleUsd, toCredits } from '../catalog.js';
import { settingsNo, errorText } from '../words.js';
import { takeOf } from './doc.js';

const BIG = 95_000_000;                 // the biggest video the upscaler and Edit are sent (server/vid-jobs.js VJ.UPSCALE_MAX)
const editLength = (s) => Number(s) >= EDIT.minSeconds - 0.25 && Number(s) <= EDIT.maxSeconds + 0.5;
const editSeconds = (s) => Math.min(EDIT.maxSeconds, Math.max(EDIT.minSeconds, Math.ceil(Number(s) - 0.25)));
const nameOf = (n) => (n.type === 'video' ? n.title || 'that shot' : n.type === 'character' ? n.name || 'the character' : n.name || n.title || (n.type === 'picture' ? 'the picture' : n.type === 'clip' ? 'the video' : 'the sound'));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "@Mia" in words, as a whole name (not "@Miami")
export const atName = (name) => new RegExp(`@${escape(name)}(?![\\p{L}\\p{N}_])`, 'giu');
// Whole-word name (with or without leading "@"), preserving "@" when present
export const wordName = (name) => new RegExp(`(?<![\\p{L}\\p{N}_])(@?)${escape(name)}(?![\\p{L}\\p{N}_])`, 'giu');
// (2026-12-01; the owner: "when they change the name it will change the @ for all the shots") a character renamed: @Old becomes
// @New in every shot's words and every note on the board. → the ids of the nodes changed
export function renameMentions(doc, from, to) {
  const a = String(from || '').trim(), b = String(to || '').trim();
  if (!a || !b || a === b) return [];
  const changed = [];
  for (const n of doc.nodes) {
    const key = n.type === 'video' ? 'prompt' : n.type === 'note' ? 'text' : null;
    if (!key || typeof n[key] !== 'string' || !atName(a).test(n[key])) continue;
    n[key] = n[key].replace(atName(a), `@${b}`);
    changed.push(n.id);
  }
  return changed;
}
// Global Film Studio asset rename: updates @Old and plain Old across asset cards, every shot's prompt/title/dialogue/
// startsFrom/endsOn/critique/assets, notes, and doc.film (logline, sourceIdea, notes, bible).
export function renameAssetEverywhere(doc, from, to) {
  const a = String(from || '').trim(), b = String(to || '').trim();
  if (!a || !b || a.toLowerCase() === b.toLowerCase()) return { changedNodes: [], changedFilm: false, count: 0 };
  const swap = (s) => (typeof s === 'string' && wordName(a).test(s) ? s.replace(wordName(a), (_, at) => `${at}${b}`) : s);
  const changedNodes = [];
  let count = 0;
  for (const n of doc.nodes || []) {
    let hit = false;
    if (n.type === 'character') {
      if (String(n.name || '').trim().toLowerCase() === a.toLowerCase()) { n.name = b; n.title = b; hit = true; }
      if (typeof n.desc === 'string') { const next = swap(n.desc); if (next !== n.desc) { n.desc = next; hit = true; } }
    } else if (n.type === 'note') {
      const next = swap(n.text);
      if (next !== n.text) { n.text = next; hit = true; }
    } else if (n.type === 'video') {
      for (const k of ['title', 'prompt']) {
        if (typeof n[k] === 'string') { const next = swap(n[k]); if (next !== n[k]) { n[k] = next; hit = true; } }
      }
      if (n.meta && typeof n.meta === 'object') {
        for (const k of ['dialogue', 'startsFrom', 'endsOn', 'audio', 'critique']) {
          if (typeof n.meta[k] === 'string') { const next = swap(n.meta[k]); if (next !== n.meta[k]) { n.meta[k] = next; hit = true; } }
        }
        if (Array.isArray(n.meta.assets)) {
          let listHit = false;
          const nextAssets = n.meta.assets.map((x) => {
            if (String(x || '').trim().toLowerCase() === a.toLowerCase()) { listHit = true; return b; }
            return x;
          });
          if (listHit) { n.meta.assets = [...new Set(nextAssets)]; hit = true; }
        }
      }
    }
    if (hit) { changedNodes.push(n.id); count++; }
  }
  let changedFilm = false;
  if (doc.film && typeof doc.film === 'object') {
    for (const k of ['logline', 'sourceIdea', 'notes', 'outline', 'memory']) {
      if (typeof doc.film[k] === 'string') { const next = swap(doc.film[k]); if (next !== doc.film[k]) { doc.film[k] = next; changedFilm = true; } }
    }
    if (doc.film.bible && typeof doc.film.bible === 'object') {
      for (const k of ['style', 'world', 'sound']) {
        if (typeof doc.film.bible[k] === 'string') { const next = swap(doc.film.bible[k]); if (next !== doc.film.bible[k]) { doc.film.bible[k] = next; changedFilm = true; } }
      }
    }
  }
  return { changedNodes, changedFilm, count };
}
// How many shots and notes say @Name
export const mentionsOf = (doc, name) => (String(name || '').trim()
  ? doc.nodes.filter((n) => (n.type === 'video' ? atName(name.trim()).test(n.prompt || '') : n.type === 'note' ? atName(name.trim()).test(n.text || '') : false)).length
  : 0);

// What's wired into a shot, by input, in the order the wires were made
export function inputsOf(doc, node) {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const out = {};
  for (const e of doc.edges) {
    if (e.to !== node.id) continue;
    const from = byId.get(e.from);
    if (from) (out[e.port] ??= []).push({ edge: e, node: from });
  }
  return out;
}

// A shot's settings kept within what its model can make (its sizes, lengths, shapes; a draft is 480p): like Create's
export function fitNode(n, { down = new Set(), hevc = null } = {}) {
  if (n.tool === 'upscale') return n;
  if (n.tool === 'edit' && !MODELS[n.model].routes.some((r) => ROUTES[r].edit)) n.model = 'seedance-flash';
  if (n.model !== 'seedance-pro' || n.tool === 'edit') n.draft = false;
  const span = modelSpan(n.model, { down });
  if (n.draft) n.res = '480p';
  else if (!span.res.includes(n.res)) {
    const at = RES_ORDER.indexOf(n.res || (hevc ? '4k' : '1080p'));
    n.res = [...span.res].reverse().find((r) => RES_ORDER.indexOf(r) <= at) || span.res[0];
  }
  n.seconds = snapSeconds(n.model, n.res, n.seconds, { down });
  if (!span.ratios.includes(n.ratio)) n.ratio = span.ratios.includes('16:9') ? '16:9' : span.ratios[0];
  return n;
}

const prob = (text, { soft = false, port = null } = {}) => ({ text, soft, port });

export function shotFor(doc, node, env = {}) {
  const job = env.job || (() => null);
  const upload = env.upload || (() => null);
  const down = env.down || new Set();
  const tool = node.tool;
  const ins = inputsOf(doc, node);
  const waits = [];
  const out = { shot: null, price: null, problem: null, waits, tags: [], refs: { img: 0, vid: 0, aud: 0 } };
  let problem = null;
  const fail = (p) => { if (!problem || (problem.soft && !p.soft)) problem = p; };

  // ---------- each input, read ----------
  // an uploaded file: ready, still uploading, refused or gone
  const fileOf = (n, port) => {
    if (!n.up) { fail(prob(`Waiting for ${nameOf(n)} to upload…`, { soft: true, port })); return null; }
    const u = upload(n.up);
    if (!u || u.state === 'up') { fail(prob(`Waiting for ${nameOf(n)} to upload…`, { soft: true, port })); return null; }
    if (u.state !== 'ok') { fail(prob(`${nameOf(n)[0].toUpperCase()}${nameOf(n).slice(1)} ${u.state === 'gone' ? 'is gone: its file was kept 14 days after this board last changed' : 'was refused'}. Add it again.`, { port })); return null; }
    return { id: n.up, seconds: Number(u.seconds ?? n.seconds) || 0 };
  };
  // a shot wired in: its shown take, made; or (env.plan) the shot as it's set, to wait for
  const videoOf = (n, port) => {
    const id = takeOf(n);
    const j = id ? job(id) : null;
    if (j?.status === 'done') return { job: j };
    if (env.plan && n.tool !== 'upscale') { waits.push(n.id); return { planned: { seconds: n.tool === 'edit' ? null : n.seconds, res: n.draft ? '480p' : n.res, ratio: n.ratio } }; }
    fail(prob(j && ['queued', 'making', 'saving'].includes(j.status) ? `Waiting for “${nameOf(n)}” to finish…` : `Make “${nameOf(n)}” first.`, { soft: true, port }));
    return null;
  };
  const words = [];
  for (const { node: n } of ins.words || []) if (n.type === 'note' && n.text.trim()) words.push(n.text.trim());

  // ---------- the tool's inputs → its pictures, clips, sounds, and where it starts from ----------
  const images = [], videos = [], audios = [];
  const chars = [];                       // { node, imgs: [id], vids: [file], auds: [file] }: a character's files, as sent
  let from = null, anchor = null, plannedAnchor = false, uploadSrc = null, src = null;      // src: the video it starts from, or the clip ({ seconds, res?, ratio? })
  // (2026-12-01) a character's pictures, videos and sounds (kinds: the ones this input takes; first: its first picture only)
  const addChar = (n, port, { first = false, kinds = ['image', 'video', 'audio'] } = {}) => {
    if (!n.ups.length) { fail(prob(`Add a picture or a video of ${nameOf(n)} first.`, { soft: true, port })); return; }
    const kindOf = (id) => upload(id)?.kind || null;
    const ids = first ? [n.ups.find((id) => kindOf(id) === 'image') || n.ups.find((id) => !kindOf(id))].filter(Boolean) : n.ups;
    if (first && !ids.length) { fail(prob(`Add a picture of ${nameOf(n)}: this input takes a picture.`, { port })); return; }
    const c = { node: n, imgs: [], vids: [], auds: [] };
    for (const id of ids) {
      const k = kindOf(id);
      if (k && !kinds.includes(k)) continue;
      const f = fileOf({ ...n, up: id, name: n.name || 'the character' }, port);
      if (!f) continue;
      const kind = upload(id)?.kind;
      if (kind === 'video') c.vids.push(f); else if (kind === 'audio') c.auds.push(f); else c.imgs.push(f.id);
    }
    if (c.imgs.length + c.vids.length + c.auds.length) { chars.push(c); images.push(...c.imgs); videos.push(...c.vids); audios.push(...c.auds); }
  };
  const take = (port, fn) => { for (const x of ins[port] || []) fn(x.node, port); };
  const need = (port, label) => { if (!(ins[port] || []).length) fail(prob(`Wire ${label} into this shot.`, { soft: true, port })); };

  if (tool === 'image' || tool === 'frames') {
    need('first', 'a first frame');
    take('first', (n, p) => { const f = fileOf(n, p); if (f) images.push(f.id); });
    if (tool === 'frames') {
      need('last', 'a last frame');
      take('last', (n, p) => { const f = fileOf(n, p); if (f) { if (images.includes(f.id)) fail(prob('Use two different pictures for the first and last frame.', { port: p })); else images.push(f.id); } });
    }
  } else if (tool === 'refs' || tool === 'edit' || tool === 'extend') {
    if (tool === 'refs') need('refs', 'a picture, a video, a sound or a character');
    take('refs', (n, p) => {
      if (n.type === 'character') addChar(n, p, { kinds: tool === 'edit' ? ['image', 'audio'] : ['image', 'video', 'audio'] });
      else { const f = fileOf(n, p); if (f) (n.type === 'picture' ? images : n.type === 'clip' ? videos : audios).push(n.type === 'picture' ? f.id : f); }
    });
  } else if (tool === 'motion' || tool === 'audio') {
    const main = tool === 'motion' ? 'copy' : 'sound';
    need(main, tool === 'motion' ? 'a video to copy' : 'a sound');
    take(main, (n, p) => { const f = fileOf(n, p); if (f) (tool === 'motion' ? videos : audios).push(f); });
    take('who', (n, p) => { if (n.type === 'character') addChar(n, p, { first: true, kinds: ['image'] }); else { const f = fileOf(n, p); if (f) images.push(f.id); } });
  }
  if (tool === 'edit' || tool === 'extend' || tool === 'upscale') {
    need('source', tool === 'extend' ? 'the shot to continue' : tool === 'edit' ? 'the video to edit' : 'the video to upscale');
    take('source', (n, p) => {
      if (n.type === 'clip') { const f = fileOf(n, p); if (f) { uploadSrc = f.id; src = { seconds: f.seconds }; } return; }
      const v = videoOf(n, p);
      if (!v) return;
      if (v.planned) { src = v.planned; return; }
      const j = v.job;
      if (tool === 'extend' && !j.frame) {
        const fs = env.frameState?.(j.id);
        const canRecover = Number(j.parts) >= 1 && Number(j.bytes) > 0 && Number(j.bytes) <= 250_000_000 && fs !== 'bad';
        if (canRecover && env.recoverFrame) {
          if (env.plan) {
            from = j.id;
            src = { seconds: Number(j.seconds), res: j.res, ratio: j.ratio };
            return;
          }
          fail(prob('Reading its last frame…', { soft: true, port: p }));
          return;
        }
        fail(prob(errorText({ error: 'no_frame' }), { port: p }));
        return;
      }
      if (tool !== 'extend' && Number(j.bytes) > BIG) { fail(prob(errorText({ error: 'too_big' }, { tool }), { port: p })); return; }
      from = j.id;
      src = { seconds: Number(j.seconds), res: j.res, ratio: j.ratio };
    });
  }
  // (2026-12-02) Optional visual anchor (Shot 1): locks character, world, props & lighting across Cuts and long One-take chains
  if (tool === 'text' || tool === 'refs' || tool === 'extend') {
    take('anchor', (n, p) => {
      if (n.type !== 'video') return;
      const v = videoOf(n, p);
      if (!v) return;
      if (v.planned) { plannedAnchor = true; return; }
      const j = v.job;
      if (tool === 'extend' && j.id === from) return;
      if (!j.frame && !j.poster) {
        const fs = env.frameState?.(j.id);
        const canRecover = Number(j.parts) >= 1 && Number(j.bytes) > 0 && Number(j.bytes) <= 250_000_000 && fs !== 'bad';
        if (canRecover && env.recoverFrame) {
          if (env.plan) { anchor = j.id; return; }
          fail(prob('Reading the look anchor frame…', { soft: true, port: p }));
          return;
        }
      }
      anchor = j.id;
    });
  }
  // the same file twice goes once (the service takes each once), its tag the first place it has
  const uniq = (list, key = (x) => x) => list.filter((x, i) => list.findIndex((y) => key(y) === key(x)) === i);
  const imgs = uniq(images), vids = uniq(videos, (x) => x.id), auds = uniq(audios, (x) => x.id);
  const shift = tool === 'extend' ? 1 : 0;                       // Extend's own frame is @image1
  const anchorImg = anchor || plannedAnchor ? 1 : 0;             // Anchor frame goes at the end (never shifts user tags)
  const vShift = tool === 'edit' ? 1 : 0;                         // Edit's own clip is @video1
  const tagOf = (id) => `@image${imgs.indexOf(id) + 1 + shift}`;
  const vTag = (id) => `@video${vids.findIndex((x) => x.id === id) + 1 + vShift}`;
  const aTag = (id) => `@audio${auds.findIndex((x) => x.id === id) + 1}`;
  const ofChar = new Set(chars.flatMap((c) => [...c.imgs, ...c.vids.map((x) => x.id), ...c.auds.map((x) => x.id)]));
  out.refs = { img: imgs.length + shift, vid: vids.length + vShift, aud: auds.length };
  out.tags = [
    ...(shift ? [{ tag: '@image1', label: 'Its last frame' }] : []),
    ...imgs.filter((id) => !ofChar.has(id)).map((id) => ({ tag: tagOf(id), label: doc.nodes.find((n) => n.up === id)?.name || 'Picture' })),
    ...(tool === 'edit' ? [{ tag: '@video1', label: 'The video it edits' }] : []),
    ...vids.filter((v) => !ofChar.has(v.id)).map((v) => ({ tag: vTag(v.id), label: doc.nodes.find((n) => n.up === v.id)?.name || 'Video' })),
    ...auds.filter((a) => !ofChar.has(a.id)).map((a) => ({ tag: aTag(a.id), label: doc.nodes.find((n) => n.up === a.id)?.name || 'Sound' })),
  ];

  // ---------- its words ----------
  let text = [...words, node.prompt.trim()].filter(Boolean).join('\n\n');
  const lead = [];
  const list = (tags) => (tags.length > 2 ? `${tags.slice(0, -1).join(', ')} and ${tags.at(-1)}` : tags.join(' and '));
  for (const c of uniq(chars, (x) => x.node.id)) {
    const name = c.node.name.trim();
    if (name) text = text.replace(atName(name), name);
    const role = c.node.role;
    const who = name || (role === 'scene' ? 'the scene' : role === 'prop' ? 'the prop' : 'the main character');
    const subject = role === 'scene' ? `the scene ${who}` : role === 'prop' ? `the prop ${who}` : who;
    const it = uniq(c.imgs).map(tagOf), mv = uniq(c.vids.map((x) => x.id)).map(vTag), voice = uniq(c.auds.map((x) => x.id)).map(aTag);
    if (it.length) lead.push(`${list(it)} ${it.length > 1 ? 'show' : 'shows'} ${subject}.`);
    if (mv.length) lead.push(`${list(mv)} ${mv.length > 1 ? 'show' : 'shows'} ${subject} moving.`);
    if (voice.length) lead.push(`${who[0].toUpperCase()}${who.slice(1)}${/s$/i.test(who) ? "'" : "'s"} voice is ${list(voice)}.`);
  }
  // @Name of a character that isn't wired in (one wired in without pictures says so above)
  const wired = new Set(Object.values(ins).flat().filter((x) => x.node.type === 'character').map((x) => x.node.id));
  for (const c of env.characters || []) {
    const name = c.name?.trim();
    if (name && !wired.has(c.id) && atName(name).test(text)) fail(prob(`Wire ${name} into this shot to use @${name}.`));
  }
  const full = [lead.join(' '), text].filter(Boolean).join(' ').trim();

  // ---------- what it costs, and whether it can be made ----------
  const span = tool === 'upscale' ? null : modelSpan(node.model, { down });
  if (tool !== 'upscale') {
    if ([...text].length < PROMPT.MIN && !lead.length) fail(prob('Describe the shot.', { soft: true }));
    else if ([...full].length < PROMPT.MIN) fail(prob('Describe the shot.', { soft: true }));
    const leadLen = toolLead(tool, { model: node.model }).length;
    const ids = MODELS[node.model].routes.filter((id) => ROUTES[id].res.includes(node.res));
    const most = Math.max(...(ids.length ? ids : MODELS[node.model].routes).map((id) => ROUTES[id].prompt)) - leadLen;
    if ([...full].length > Math.min(most, PROMPT.MAX)) fail(prob(settingsNo('prompt')));
    // (its own words only: the tool's lead points at what its inputs bring, and an empty input says so itself)
    const missing = missingTags(full, out.refs);
    if (missing.length) fail(prob(errorText({ error: 'tags', tags: missing })));
    if (imgs.length + shift + anchorImg > span.img) fail(prob(settingsNo('img', { model: node.model, res: node.res })));
    if (vids.length > span.vid) fail(prob(settingsNo('vid', { model: node.model, res: node.res })));
    if (auds.length > span.aud) fail(prob(settingsNo('aud', { model: node.model, res: node.res })));
    const secs = (list) => list.reduce((t, x) => t + Math.ceil(x.seconds || 0), 0);
    if (secs(vids) > MAX_REFS.vidSeconds || secs(auds) > MAX_REFS.audSeconds) fail(prob(errorText({ error: 'refs_long' })));
  }
  let q = null, price = null;
  if (tool === 'upscale') {
    if (src) {
      const secs = Math.max(1, Math.ceil(src.seconds || 0));
      if (src.res && UPSCALE.res.indexOf(node.upRes) <= UPSCALE.res.indexOf(src.res)) fail(prob(errorText({ error: 'res' })));
      else if (secs > UPSCALE.maxSeconds) fail(prob(errorText({ error: 'seconds' })));
      else { const usd = upscaleUsd(node.upRes, secs); price = { usd, credits: toCredits(usd), what: `to upscale ${secs} s to ${RES[node.upRes].label}` }; }
    }
  } else if (tool === 'edit') {
    if (src) {
      if (src.seconds !== null && src.seconds !== undefined && !editLength(src.seconds)) fail(prob(errorText({ error: 'edit_length' })));
      else {
        const secs = src.seconds ? editSeconds(src.seconds) : EDIT.minSeconds;
        q = { res: node.res, seconds: secs, ratio: RATIOS[src.ratio] ? src.ratio : '16:9', img: imgs.length, vid: 1, aud: auds.length, vidSeconds: secs, promptLength: full.length, draft: false, edit: true };
      }
    }
  } else {
    q = {
      res: node.res, seconds: node.seconds, ratio: node.ratio, img: imgs.length + shift + anchorImg, vid: vids.length, aud: auds.length,
      vidSeconds: vids.reduce((t, x) => t + Math.ceil(x.seconds || 0), 0), promptLength: (toolLead(tool, { model: node.model }) + full).length, draft: node.draft,
    };
  }
  if (q) {
    const p = pickRoute(node.model, q, { down });
    if (!p.route) fail(prob(settingsNo(p.why, { model: node.model, res: node.res })));
    else price = { usd: p.usd, credits: p.credits, what: tool === 'edit' ? `to edit ${q.seconds} s in ${RES[node.res].label}` : `for ${node.seconds} s of ${node.draft ? '480p draft' : RES[node.res].label}`, route: p.route };
  }
  out.price = price;
  out.problem = problem;
  if (problem || !price) return out;

  // ---------- the shot, as Create sends it ----------
  const ids = (list) => list.map((x) => (typeof x === 'string' ? x : x.id));
  if (tool === 'upscale') out.shot = { tool, res: node.upRes, ...(uploadSrc ? { upload: uploadSrc } : { from }) };
  else if (tool === 'edit') out.shot = { tool, model: node.model, prompt: full, res: node.res, images: ids(imgs), audios: ids(auds), ...(uploadSrc ? { upload: uploadSrc } : { from }) };
  else {
    out.shot = {
      tool, model: node.model, prompt: full, res: node.res, seconds: node.seconds, ratio: node.ratio, draft: node.draft,
      images: ids(imgs), videos: ids(vids), audios: ids(auds), ...(tool === 'extend' ? { from } : {}), ...(anchor ? { anchor } : {}),
    };
  }
  if (waits.length) out.shot = null;           // it waits for another shot: priced, sent once that one is made
  return out;
}

// The sizes, lengths and shapes a shot's model offers (for its menus): { res: [{ id, label, note }], seconds: [n], ratios: [id] }
export function choicesFor(node, { down = new Set() } = {}) {
  if (node.tool === 'upscale') return { res: UPSCALE.res.map((r) => ({ id: r, label: RES[r].label })), seconds: [], ratios: [] };
  const span = modelSpan(node.model, { down });
  const sec = secondsAt(node.model, node.res, { down }) || { min: 1, max: 15, steps: null };
  const seconds = sec.steps || Array.from({ length: sec.max - sec.min + 1 }, (_, i) => sec.min + i);
  return { res: span.res.map((r) => ({ id: r, label: RES[r].label })), seconds, ratios: span.ratios, draft: span.draft };
}
