// AGI Studio's Canvas (2026-12-01): one board. A stage you pan (drag the background; on a phone, one finger) and zoom (pinch,
// Ctrl or ⌘ and the wheel, or the buttons), its cards (nodes.js), the wires between them (an SVG under the cards), its timeline
// (timeline.js) and "Plan it" (plan.js). Every change is saved to the wallet a moment later (vid-board-save, over the version it
// read: another tab's change is never overwritten), and can be undone (Ctrl or ⌘ Z).
import { h, add, put, icon, btn, dialog, toast } from '../ui.js';
import { errorText, creditsText, usd, clock } from '../words.js';
import { uploadFile, kindOf } from '../uploads.js';
import { downloadUrl, downloadParts, fileName, posterUrl, canExtend, frameState, ensureFrame } from '../media.js';
import { send } from '../views/takes.js';
import { MODELS, ROUTES, TOOLS } from '../catalog.js';
import { BOARD, OUT, KIND_NAME, makeNode, cleanDoc, cleanTitle, portsOf, portOf, wireNo, pickPort, takeOf, inOrder, newNodeId, uploadsIn } from './doc.js';
import { shotFor, fitNode, inputsOf, renameMentions, renameAssetEverywhere, mentionsOf } from './shot.js';
import { nodeView, titleOf, TYPE_NAME } from './nodes.js';

const CONSENT = 'vs_consent_v1';
const MODE_KEY = 'cv_mode';
const MAKING = new Set(['queued', 'making', 'saving']);
const Z_MIN = 0.15, Z_MAX = 2;
const ACCEPT = { picture: 'image/jpeg,image/png,image/webp', clip: 'video/mp4,video/quicktime,video/webm', sound: 'audio/*,.mp3,.wav,.m4a,.ogg' };
ACCEPT.character = `${ACCEPT.picture},${ACCEPT.clip},${ACCEPT.sound}`;
const TYPE_OF_KIND = { image: 'picture', video: 'clip', audio: 'sound' };
const session = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const isTyping = () => {
  const a = document.activeElement;
  return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
};

export async function openBoard(ctx, root, id) {
  document.body.classList.add('cv-open');
  const stops = [() => document.body.classList.remove('cv-open')];
  const shell = h('section', { class: 'cv' });
  add(root, shell);
  let current = null;
  const gate = async () => {
    current?.();
    current = null;
    if (!ctx.session) {
      put(shell, h('div', { class: 'vs-wrap cv-gate' }, h('h1', { class: 'vs-title', text: 'Film Studio', attrs: { tabindex: '-1' } }),
        h('p', { class: 'vs-muted', text: 'Your films are kept with your wallet. Connect it to open this one.' }),
        btn('Connect wallet', { kind: 'primary', icon: 'wallet', on: { click: () => ctx.connect() } })));
      return;
    }
    put(shell, h('p', { class: 'vs-wrap vs-muted cv-gate', text: 'Opening your film…' }));
    const r = await ctx.act('vid-board', { board: id });
    if (!ctx.alive()) return;
    if (!r.ok) {
      const gone = r.data?.error === 'gone' || r.data?.error === 'bad';
      put(shell, h('div', { class: 'vs-wrap cv-gate' },
        h('h1', { class: 'vs-title', text: gone ? 'This film isn’t here' : 'Film Studio', attrs: { tabindex: '-1' } }),
        h('p', { class: 'vs-muted', text: gone ? 'It was deleted, or it belongs to another wallet.' : r.data?.error === 'not_ready' ? 'Film Studio opens very soon. Check back shortly.' : errorText(r.data) }),
        btn('My films', { icon: 'film2', on: { click: () => ctx.nav(ctx.href('/film')) } })));
      return;
    }
    current = mount(ctx, shell, r.data);
  };
  let wallet = ctx.session?.wallet || null;
  ctx.on('wallet', () => { if ((ctx.session?.wallet || null) !== wallet) { wallet = ctx.session?.wallet || null; gate(); } });
  await gate();
  return () => { current?.(); for (const f of stops) f(); };
}

function mount(ctx, shell, data) {
  // ---------- the state ----------
  const S = {
    id: data.board.id, title: data.board.title, version: data.board.version, doc: cleanDoc(data.board.doc) || cleanDoc({}),
    files: { ...(data.files || {}) },                 // upload id → { state, kind, seconds, see }
    local: new Map(),                                 // node id → an upload in flight: { state, note, progress, preview }
    pics: new Map(),                                  // a character's node id → its pictures in flight: [{ key, state, preview }]
    blobs: new Map(),                                 // upload id → its preview in this tab (a blob: address)
    sel: new Set(), wire: null, connect: null, pending: new Set(), blocked: new Map(),
    dirty: false, saving: false, again: false, conflict: false, closed: false, jobsReady: false,
    undo: [], redo: [], typing: null,
    upEvents: new Set(),                              // (Simple mode) told when a character's file is in
  };
  const views = new Map();
  const cleanups = [];
  let simple = null;                                  // Simple mode's view, once it's shown (simple.js)
  let awakeRelease = null;
  const syncAwake = () => {
    const need = S.pending.size > 0;
    if (need && !awakeRelease) awakeRelease = ctx.keepAwake?.() || null;
    if (!need && awakeRelease) { awakeRelease(); awakeRelease = null; }
  };
  // a card that grows (a prompt typed, a picture loaded) moves its inputs: the wires follow
  let wireFrame = 0;
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { cancelAnimationFrame(wireFrame); wireFrame = requestAnimationFrame(() => drawWires()); }) : null;
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
  const byId = (nid) => S.doc.nodes.find((n) => n.id === nid) || null;
  const env = () => ({
    job: (j) => ctx.jobs.get(j),
    upload: (u) => {
      const f = S.files[u];
      if (!f) return null;
      return { state: f.state, seconds: f.seconds, kind: f.kind };
    },
    down: ctx.down(),
    characters: S.doc.nodes.filter((n) => n.type === 'character'),
    frameState,
    recoverFrame: true,
  });
  const shots = new Map();
  const shotOf = (nid) => {
    if (!shots.has(nid)) { const n = byId(nid); shots.set(nid, n ? shotFor(S.doc, n, env()) : { problem: null, price: null, tags: [] }); }
    return shots.get(nid);
  };

  // ---------- the page ----------
  const human = h('div', { class: 'cv-human', dataset: { vsHuman: '' } });
  const titleIn = h('input', { class: 'cv-title', attrs: { type: 'text', maxlength: String(BOARD.TITLE), 'aria-label': 'Film title', spellcheck: 'false' } });
  titleIn.value = S.title;
  titleIn.addEventListener('change', () => { S.title = cleanTitle(titleIn.value); titleIn.value = S.title; dirty(); });
  titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') titleIn.blur(); });
  const saved = h('span', { class: 'cv-saved', attrs: { role: 'status', 'aria-live': 'polite' }, text: 'Saved' });
  const back = h('a', { href: ctx.href('/film'), class: 'cv-back', dataset: { vsLink: '' }, attrs: { 'aria-label': 'My films', title: 'My films' } }, icon('left', { size: 18 }));
  const addBtn = btn('Add', { kind: 'secondary', size: 'sm', icon: 'plus' });
  addBtn.setAttribute('aria-haspopup', 'menu');
  const planBtn = btn('Plan it', { kind: 'quiet', size: 'sm', icon: 'sparkle' });
  const allBtn = btn('Generate all', { kind: 'quiet', size: 'sm', icon: 'bolt' });
  const undoBtn = h('button', { type: 'button', class: 'cv-icon-btn cv-top-undo', attrs: { 'aria-label': 'Undo', title: 'Undo (Ctrl Z)' } }, icon('undo', { size: 18 }));
  const redoBtn = h('button', { type: 'button', class: 'cv-icon-btn cv-top-undo', attrs: { 'aria-label': 'Redo', title: 'Redo (Ctrl Shift Z)' } }, icon('redo', { size: 18 }));
  // (on a phone, by the zoom: the top bar keeps room for the board's name)
  const undoBtn2 = h('button', { type: 'button', class: 'cv-icon-btn cv-hud-undo', attrs: { 'aria-label': 'Undo' } }, icon('undo', { size: 18 }));
  const redoBtn2 = h('button', { type: 'button', class: 'cv-icon-btn cv-hud-undo', attrs: { 'aria-label': 'Redo' } }, icon('redo', { size: 18 }));
  // (2026-12-02) Film Studio (4-stage Dreamina Drama Studio workflow) | Node Canvas (freeform node wiring)
  const modeSeg = h('div', { class: 'cv-mode', attrs: { role: 'radiogroup', 'aria-label': 'View mode' } },
    ...[['simple', 'Film Studio', 'Guided 4-stage workflow: Script, Cast & Assets, Storyboard, Film & Export'], ['pro', 'Node Canvas', 'Freeform node graph: wire every asset, shot and setting manually']].map(([m, label, hint]) => {
      const b = h('button', { type: 'button', class: 'cv-mode-btn', text: label, dataset: { mode: m }, attrs: { role: 'radio', 'aria-checked': 'false', title: hint } });
      b.addEventListener('click', () => setMode(m));
      return b;
    }));
  const proActs = h('div', { class: 'cv-top-acts' }, undoBtn, redoBtn, planBtn, allBtn, addBtn);
  const top = h('header', { class: 'cv-top' },
    h('div', { class: 'cv-top-l' }, back, titleIn, saved),
    h('div', { class: 'cv-top-r' }, modeSeg, proActs));
  const stage = h('div', { class: 'cv-stage', attrs: { tabindex: '0', 'aria-label': 'Board: drag the background to move around, Ctrl and the wheel or a pinch to zoom' } });
  const world = h('div', { class: 'cv-world' });
  const SVG = 'http://www.w3.org/2000/svg';
  const wires = document.createElementNS(SVG, 'svg');
  wires.setAttribute('class', 'cv-wires');
  wires.setAttribute('aria-hidden', 'true');
  const groupsLayer = h('div', { class: 'cv-groups' });
  const nodesLayer = h('div', { class: 'cv-nodes' });
  add(world, groupsLayer, wires, nodesLayer);
  const zoomOut = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Zoom out' } }, icon('zoomout', { size: 18 }));
  const zoomIn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Zoom in' } }, icon('zoomin', { size: 18 }));
  const zoomText = h('button', { type: 'button', class: 'cv-zoom vs-num', attrs: { 'aria-label': 'Zoom to 100%' } });
  const fitBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Fit the board', title: 'Fit the board (Shift 1)' } }, icon('fit', { size: 18 }));
  const hud = h('div', { class: 'cv-hud' }, undoBtn2, redoBtn2, zoomOut, zoomText, zoomIn, fitBtn);
  const banner = h('div', { class: 'cv-banner', hidden: true, attrs: { role: 'status' } });
  const empty = h('div', { class: 'cv-empty', hidden: true });
  const wireX = h('button', { type: 'button', class: 'cv-wire-x', hidden: true, attrs: { 'aria-label': 'Take this wire off' } }, icon('close', { size: 14 }));
  add(stage, world, hud, banner, empty, wireX, human);
  const tlBox = h('div', { class: 'cv-tl-box' });
  const simpleBox = h('div', { class: 'cvs', hidden: true });
  put(shell, top, stage, tlBox, simpleBox);

  // ---------- the view: pan and zoom ----------
  const view = { x: S.doc.view.x, y: S.doc.view.y, z: S.doc.view.z };
  const applyView = () => {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
    zoomText.textContent = `${Math.round(view.z * 100)}%`;
    stage.style.setProperty('--z', String(view.z));
    placeWireX();
  };
  const toWorld = (cx, cy) => { const r = stage.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z }; };
  const zoomAt = (z, cx, cy) => {
    const r = stage.getBoundingClientRect();
    const nz = Math.min(Z_MAX, Math.max(Z_MIN, z));
    const px = cx - r.left, py = cy - r.top;
    view.x = px - ((px - view.x) / view.z) * nz;
    view.y = py - ((py - view.y) / view.z) * nz;
    view.z = nz;
    applyView();
    keepView();
  };
  const centerZoom = (f) => { const r = stage.getBoundingClientRect(); zoomAt(view.z * f, r.left + r.width / 2, r.top + r.height / 2); };
  let viewTimer = null;
  // the view now, with the size of the screen it's on
  const viewNow = () => {
    const r = stage.getBoundingClientRect();
    return { x: Math.round(view.x), y: Math.round(view.y), z: Math.round(view.z * 1000) / 1000, ...(r.width >= 100 && r.height >= 100 ? { w: Math.round(r.width), h: Math.round(r.height) } : {}) };
  };
  const keepView = () => { clearTimeout(viewTimer); viewTimer = setTimeout(() => { S.doc.view = viewNow(); dirty({ quiet: true }); }, 900); };
  // the view it was left at, on this screen: the same place in its middle, smaller on a smaller screen (or bigger, up to as it
  // was). → false when there's none to go back to (a new board: fit what's on it)
  const backToView = () => {
    const v = S.doc.view;
    if (!v || (v.x === 0 && v.y === 0 && v.z === 1)) return false;
    const r = stage.getBoundingClientRect();
    if (!v.w || !v.h || !r.width || !r.height) { view.x = v.x; view.y = v.y; view.z = v.z; applyView(); return true; }
    const cx = (v.w / 2 - v.x) / v.z, cy = (v.h / 2 - v.y) / v.z;
    const z = Math.min(Z_MAX, Math.max(Z_MIN, v.z * Math.min(1, r.width / v.w, r.height / v.h)));
    view.z = z;
    view.x = r.width / 2 - cx * z;
    view.y = r.height / 2 - cy * z;
    // (none of its cards on the screen that way: fit them instead)
    const l = -view.x / z, t = -view.y / z, rr = l + r.width / z, b = t + r.height / z;
    if (S.doc.nodes.length && !S.doc.nodes.some((n) => n.x < rr && n.x + 300 > l && n.y < b && n.y + 200 > t)) return false;
    applyView();
    return true;
  };
  function fit() {
    const ns = S.doc.nodes;
    const r = stage.getBoundingClientRect();
    // (the board hidden: Simple mode) fitted once it shows
    if (!r.width || !r.height) { S.fitLater = true; return; }
    S.fitLater = false;
    if (!ns.length) { view.x = r.width / 2 - 160; view.y = 80; view.z = 1; applyView(); keepView(); return; }
    const box = ns.reduce((b, n) => {
      const v = views.get(n.id);
      const w = v?.el.offsetWidth || 260, hh = v?.el.offsetHeight || 200;
      return { l: Math.min(b.l, n.x), t: Math.min(b.t, n.y), r: Math.max(b.r, n.x + w), b: Math.max(b.b, n.y + hh) };
    }, { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity });
    const pad = 60;
    const z = Math.min(1, Math.max(Z_MIN, Math.min((r.width - pad * 2) / (box.r - box.l || 1), (r.height - pad * 2) / (box.b - box.t || 1))));
    view.z = z;
    view.x = (r.width - (box.r - box.l) * z) / 2 - box.l * z;
    view.y = (r.height - (box.b - box.t) * z) / 2 - box.t * z;
    applyView();
    keepView();
  }
  zoomIn.addEventListener('click', () => centerZoom(1.2));
  zoomOut.addEventListener('click', () => centerZoom(1 / 1.2));
  zoomText.addEventListener('click', () => centerZoom(1 / view.z));
  fitBtn.addEventListener('click', fit);
  listen(stage, 'wheel', (e) => {
    if (e.target.closest?.('textarea, select, .cv-menu, video')) return;
    e.preventDefault();
    const mouse = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || mouse) zoomAt(view.z * Math.exp(-e.deltaY * (e.ctrlKey && !mouse ? 0.012 : 0.0018)), e.clientX, e.clientY);
    else { view.x -= e.deltaX; view.y -= e.deltaY; applyView(); keepView(); }
  }, { passive: false });

  // pointers: the background pans (two fingers pinch), a card's head moves it, an output starts a wire
  const pts = new Map();
  let gesture = null;
  listen(stage, 'pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse' && e.button !== 1) return;
    const onBg = Boolean(e.cvCard) || e.target === stage || e.target === world || e.target === nodesLayer || e.target === groupsLayer || e.target.closest?.('.cv-group') === e.target || e.target.classList?.contains('cv-empty');
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: view.x, vy: view.y };
      return;
    }
    if (onBg && (e.button === 0 || e.button === 1)) {
      if (S.connect) { stopConnect(); return; }
      gesture = { kind: 'pan', x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, card: e.cvCard || null };
      stage.setPointerCapture(e.pointerId);
      stage.dataset.panning = '1';
    }
  });
  listen(stage, 'pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.kind === 'pinch' && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = stage.getBoundingClientRect();
      const nz = Math.min(Z_MAX, Math.max(Z_MIN, gesture.z * (d / gesture.d)));
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      const ox = gesture.mx - r.left, oy = gesture.my - r.top;
      view.z = nz;
      view.x = mx - ((ox - gesture.vx) / gesture.z) * nz;
      view.y = my - ((oy - gesture.vy) / gesture.z) * nz;
      applyView();
    } else if (gesture.kind === 'pan') {
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) gesture.moved = true;
      view.x = gesture.vx + dx;
      view.y = gesture.vy + dy;
      applyView();
    }
  });
  const endPointer = (e) => {
    pts.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.kind === 'pan' && !gesture.moved && e.type === 'pointerup') { S.sel.clear(); if (gesture.card && byId(gesture.card)) S.sel.add(gesture.card); S.wire = null; paintSel(); drawWires(); }
    if (gesture.kind === 'pinch' && pts.size < 2) gesture = null;
    else if (gesture.kind === 'pan') gesture = null;
    delete stage.dataset.panning;
    keepView();
  };
  listen(stage, 'pointerup', endPointer);
  listen(stage, 'pointercancel', endPointer);
  listen(stage, 'dblclick', (e) => {
    if (e.target !== stage && e.target !== world && e.target !== nodesLayer && !e.target.classList?.contains('cv-group')) return;
    const p = toWorld(e.clientX, e.clientY);
    addMenu(null, { x: p.x, y: p.y, cx: e.clientX, cy: e.clientY });
  });

  // ---------- cards ----------
  function render() {
    shots.clear();
    const seen = new Set();
    for (const n of S.doc.nodes) {
      seen.add(n.id);
      let v = views.get(n.id);
      if (!v) {
        v = nodeView(api, n);
        views.set(n.id, v);
        (n.type === 'group' ? groupsLayer : nodesLayer).append(v.el);
        hookDrag(v.el, n.id);
        ro?.observe(v.el);
      } else v.update(n);
      place(n);
    }
    for (const [nid, v] of views) if (!seen.has(nid)) { v.el.remove(); views.delete(nid); }
    paintSel();
    drawWires();
    empty.hidden = S.doc.nodes.length > 0;
    timeline.update();
    paintUndo();
    simple?.update();
  }
  const place = (n) => { const v = views.get(n.id); if (v) v.el.style.transform = `translate(${n.x}px, ${n.y}px)`; };
  const paintSel = () => {
    for (const [nid, v] of views) {
      v.el.classList.toggle('is-sel', S.sel.has(nid));
      v.el.classList.toggle('is-target', Boolean(S.connect && byId(nid)?.type === 'video' && nid !== S.connect.from));
    }
  };
  function updateNode(nid) {
    shots.clear();
    const n = byId(nid);
    const v = views.get(nid);
    if (n && v) { v.update(n); place(n); }
    // what's wired out of it (a shot's words, its price, what it waits for) changes too
    for (const e of S.doc.edges) if (e.from === nid) { const t = views.get(e.to), m = byId(e.to); if (t && m) t.update(m); }
    drawWires();
  }
  function recoverMissingFrames({ retry = false } = {}) {
    for (const n of S.doc.nodes) {
      if (n.type !== 'video') continue;
      const ins = inputsOf(S.doc, n);
      const sources = [
        ...(n.tool === 'extend' ? (ins.source || []).map((x) => ({ node: x.node, needFrame: true })) : []),
        ...(ins.anchor || []).map((x) => ({ node: x.node, needFrame: false })),
      ];
      for (const { node: src, needFrame } of sources) {
        if (src.type !== 'video') continue;
        const j = ctx.jobs.get(takeOf(src));
        const missing = needFrame ? !j?.frame : (!j?.frame && !j?.poster);
        const st = j && frameState(j.id);
        if (j?.status === 'done' && missing && canExtend(j) && (!st || (retry && st === 'bad'))) {
          ensureFrame(ctx, j.id, { retry }).then(() => {
            if (!ctx.alive()) return;
            refreshShots();
            if (S.pending.size) runPending();
          });
        }
      }
    }
  }
  function refreshShots() {
    shots.clear();
    recoverMissingFrames();
    for (const n of S.doc.nodes) if (n.type === 'video') views.get(n.id)?.update(n);
    drawWires();
    timeline.update();
    simple?.update();
  }

  // moving a card (and every card picked with it; a group, with the cards inside it)
  function hookDrag(el, nid) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const onHead = e.target.closest?.('[data-drag]');
      const n = byId(nid);
      if (!n) return;
      // a finger on a card's body (not its head, a control or a port) moves the board, as on its background; a tap picks it
      const control = e.target.closest?.('button, a, select, input, textarea, video, audio, label, [contenteditable], .cv-out, .cv-in, .cv-tags, .cv-pics');
      if (e.pointerType === 'touch' && !onHead && !control && !S.connect && !['picture', 'clip', 'sound'].includes(n.type)) { e.cvCard = nid; return; }
      e.stopPropagation();
      if (S.connect) {
        if (S.connect.to) pickedFor(nid);
        else if (n.type === 'video' && nid !== S.connect.from) finishConnect(nid);
        return;
      }
      if (e.shiftKey || e.metaKey || e.ctrlKey) { if (S.sel.has(nid)) S.sel.delete(nid); else S.sel.add(nid); }
      else if (!S.sel.has(nid)) { S.sel.clear(); S.sel.add(nid); }
      S.wire = null;
      paintSel();
      drawWires();
      if (!onHead && n.type !== 'group' && !['picture', 'clip', 'sound'].includes(n.type)) return;
      if (e.target.closest?.('button, select, input, textarea, video, audio')) return;
      const moving = new Set(S.sel);
      if (n.type === 'group') for (const m of S.doc.nodes) if (m.type !== 'group' && inside(m, n)) moving.add(m.id);
      const start = { x: e.clientX, y: e.clientY, at: [...moving].map((m) => ({ id: m, x: byId(m).x, y: byId(m).y })) };
      let moved = false;
      const before = snapshot();
      el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const dx = (ev.clientX - start.x) / view.z, dy = (ev.clientY - start.y) / view.z;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 3 / view.z) return;
        moved = true;
        el.dataset.dragging = '1';
        for (const a of start.at) { const m = byId(a.id); if (m) { m.x = Math.round(a.x + dx); m.y = Math.round(a.y + dy); place(m); } }
        drawWires();
        timeline.hover(ev.clientX, ev.clientY);
      };
      const up = (ev) => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        delete el.dataset.dragging;
        if (!moved) return;
        // a shot dropped on the timeline goes on it (and back where it was on the board)
        if (n.type === 'video' && timeline.isOver(ev.clientX, ev.clientY)) {
          for (const a of start.at) { const m = byId(a.id); if (m) { m.x = a.x; m.y = a.y; place(m); } }
          timeline.hover(-1, -1);
          drawWires();
          timelineAdd(n.id);
          return;
        }
        timeline.hover(-1, -1);
        pushUndo(before);
        dirty();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }
  const sizeOf = (n) => { const v = views.get(n.id); return { w: n.type === 'group' ? n.w : v?.el.offsetWidth || 260, h: n.type === 'group' ? n.h : v?.el.offsetHeight || 200 }; };
  const inside = (m, g) => { const s = sizeOf(m); return m.x >= g.x && m.y >= g.y && m.x + s.w <= g.x + g.w + 40 && m.y + s.h <= g.y + g.h + 40; };
  function startResize(e, nid) {
    e.stopPropagation();
    const n = byId(nid);
    if (!n) return;
    const before = snapshot();
    const start = { x: e.clientX, y: e.clientY, w: n.w, h: n.h };
    const el = e.target;
    el.setPointerCapture(e.pointerId);
    const move = (ev) => { n.w = Math.max(160, Math.round(start.w + (ev.clientX - start.x) / view.z)); n.h = Math.max(120, Math.round(start.h + (ev.clientY - start.y) / view.z)); views.get(nid)?.update(n); };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); pushUndo(before); dirty(); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  }

  // ---------- wires ----------
  const offsetIn = (el, top) => { let x = 0, y = 0, e = el; while (e && e !== top) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x, y }; };
  const outPoint = (n) => { const v = views.get(n.id); if (!v?.outEl) return null; const o = offsetIn(v.outEl, v.el); return { x: n.x + o.x + v.outEl.offsetWidth / 2, y: n.y + o.y + v.outEl.offsetHeight / 2 }; };
  const inPoint = (n, port) => {
    const v = views.get(n.id);
    const el = v?.inEl(port);
    if (!el) return v ? { x: n.x, y: n.y + 22, unused: true } : null;
    const dot = el.querySelector('.cv-dot') || el;
    const o = offsetIn(dot, v.el);
    return { x: n.x + o.x + dot.offsetWidth / 2, y: n.y + o.y + dot.offsetHeight / 2 };
  };
  const curve = (a, b) => { const d = Math.max(40, Math.abs(b.x - a.x) * 0.5); return `M${a.x},${a.y} C${a.x + d},${a.y} ${b.x - d},${b.y} ${b.x},${b.y}`; };
  let temp = null;
  function drawWires() {
    wires.replaceChildren();
    for (const e of S.doc.edges) {
      const from = byId(e.from), to = byId(e.to);
      if (!from || !to) continue;
      const a = outPoint(from), b = inPoint(to, e.port);
      if (!a || !b) continue;
      const g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', `cv-wire${S.wire === e.id ? ' is-sel' : ''}${b.unused ? ' is-unused' : ''}`);
      g.dataset.kind = OUT[from.type];
      const hit = document.createElementNS(SVG, 'path');
      hit.setAttribute('d', curve(a, b));
      hit.setAttribute('class', 'cv-wire-hit');
      const line = document.createElementNS(SVG, 'path');
      line.setAttribute('d', curve(a, b));
      line.setAttribute('class', 'cv-wire-line');
      hit.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); S.wire = e.id; S.sel.clear(); paintSel(); drawWires(); });
      g.append(hit, line);
      wires.append(g);
    }
    if (temp) wires.append(temp);
    placeWireX();
  }
  function placeWireX() {
    const e = S.wire && S.doc.edges.find((x) => x.id === S.wire);
    if (!e) { wireX.hidden = true; return; }
    const a = outPoint(byId(e.from)), b = inPoint(byId(e.to), e.port);
    if (!a || !b) { wireX.hidden = true; return; }
    wireX.hidden = false;
    wireX.style.left = `${view.x + ((a.x + b.x) / 2) * view.z}px`;
    wireX.style.top = `${view.y + ((a.y + b.y) / 2) * view.z}px`;
  }
  wireX.addEventListener('click', () => { if (S.wire) unwire(S.wire); });
  let wiredAt = 0;
  function startWire(e, nid) {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const from = byId(nid);
    if (!from) return;
    const a = outPoint(from);
    temp = document.createElementNS(SVG, 'path');
    temp.setAttribute('class', 'cv-wire-temp');
    temp.dataset.kind = OUT[from.type];
    const el = e.target;
    el.setPointerCapture(e.pointerId);
    let moved = false;
    const move = (ev) => {
      const p = toWorld(ev.clientX, ev.clientY);
      if (!moved && Math.hypot(p.x - a.x, p.y - a.y) < 8) return;
      moved = true;
      temp.setAttribute('d', curve(a, p));
      if (!temp.parentNode) wires.append(temp);
      stage.dataset.wiring = OUT[from.type];
      // the inputs that take it light up
      for (const [vid, v] of views) v.el.classList.toggle('is-target', byId(vid)?.type === 'video' && vid !== nid && Boolean(pickPort(S.doc, from, byId(vid))));
    };
    const up = (ev) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      temp?.remove();
      temp = null;
      delete stage.dataset.wiring;
      paintSel();
      if (!moved || ev.type === 'pointercancel') return;
      wiredAt = Date.now();
      el.releasePointerCapture?.(ev.pointerId);
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const port = under?.closest?.('.cv-in[data-port]');
      const card = under?.closest?.('.cv-node');
      const to = card ? byId(card.dataset.id) : null;
      if (to && to.id !== nid) {
        if (to.type !== 'video') { say(`Wire it into a shot: a ${titleOf(to).toLowerCase()} doesn’t take anything.`, 'bad'); return; }
        wire(nid, to.id, port ? port.dataset.port : null);
        return;
      }
      // dropped on the board: a new shot there, made from it
      const p = toWorld(ev.clientX, ev.clientY);
      shotFromMenu(nid, { x: p.x, y: p.y - 30, cx: ev.clientX, cy: ev.clientY });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  const WHY_NOT = {
    kind: (from, to, port) => `${portOf(to.tool, port)?.label || 'That input'} doesn’t take ${KIND_NAME[OUT[from.type]].toLowerCase()}s.`,
    full: (from, to, port) => `“${portOf(to.tool, port)?.label || 'That input'}” takes one: take its wire off first.`,
    twice: () => 'It’s wired there already.',
    loop: () => 'That would make a shot wait for itself.',
    self: () => 'A card can’t be wired into itself.',
  };
  function wire(fromId, toId, port = null) {
    const from = byId(fromId), to = byId(toId);
    if (!from || !to) return false;
    const p = port || pickPort(S.doc, from, to);
    if (!p) {
      const takes = portsOf(to.tool).filter((x) => x.takes.includes(OUT[from.type]));
      const already = S.doc.edges.some((e) => e.from === fromId && e.to === toId);
      say(already ? WHY_NOT.twice() : takes.length ? `${takes.map((x) => `“${x.label}”`).join(' and ')} on ${titleOf(to)} ${takes.length > 1 ? 'have' : 'has'} a wire already: take it off first.` : `${TOOLS[to.tool].name} doesn’t take ${KIND_NAME[OUT[from.type]].toLowerCase()}s. Change the shot’s tool, or wire it into another shot.`, 'bad');
      return false;
    }
    const no = wireNo(S.doc, from, to, p);
    if (no) { say(WHY_NOT[no](from, to, p), 'bad'); return false; }
    const before = snapshot();
    S.doc.edges.push({ id: newNodeId('e'), from: fromId, to: toId, port: p });
    // a shot continued from another: its shape
    if (p === 'source' && from.type === 'video' && to.tool === 'extend') { const j = ctx.jobs.get(takeOf(from)); if (j?.ratio) to.ratio = j.ratio; }
    pushUndo(before);
    dirty();
    updateNode(toId);
    return true;
  }
  function unwire(eid) {
    const e = S.doc.edges.find((x) => x.id === eid);
    if (!e) return;
    const before = snapshot();
    S.doc.edges = S.doc.edges.filter((x) => x.id !== eid);
    S.wire = null;
    pushUndo(before);
    dirty();
    updateNode(e.to);
  }
  // wiring with taps: the card's output, then the shot
  function startConnect(nid) {
    S.connect = { from: nid };
    stage.dataset.connecting = '1';
    showBanner(`Tap the shot to wire “${titleOf(byId(nid))}” into. Tap the background to stop.`);
    paintSel();
  }
  function finishConnect(toId) {
    const from = S.connect?.from;
    stopConnect();
    if (from && from !== toId) wire(from, toId, null);
  }
  function stopConnect() { S.connect = null; delete stage.dataset.connecting; showBanner(''); paintSel(); }
  let bannerTimer = null;
  function showBanner(text, { ms = 0 } = {}) {
    banner.textContent = text;
    banner.hidden = !text;
    clearTimeout(bannerTimer);
    if (text && ms) bannerTimer = setTimeout(() => { banner.hidden = true; }, ms);
  }
  const say = (text, kind = 'info') => toast(text, kind);

  // ---------- menus ----------
  let openMenu = null;
  function menu(anchor, items, { at = null, label = 'Menu' } = {}) {
    closeMenu();
    const m = h('div', { class: 'cv-menu', attrs: { role: 'menu', 'aria-label': label } });
    for (const it of items.filter(Boolean)) {
      if (it.sep) { add(m, h('hr')); continue; }
      if (it.head) { add(m, h('p', { class: 'cv-menu-head', text: it.head })); continue; }
      const b = h('button', { type: 'button', attrs: { role: 'menuitem', disabled: it.disabled ? true : null }, dataset: { kind: it.danger ? 'danger' : '' } },
        it.icon ? icon(it.icon, { size: 16 }) : null, h('span', { text: it.label }), it.hint ? h('small', { text: it.hint }) : null);
      b.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); it.run(); });
      add(m, b);
    }
    add(stage, m);
    const sr = stage.getBoundingClientRect();
    const r = anchor ? anchor.getBoundingClientRect() : { left: at.cx, bottom: at.cy, top: at.cy, right: at.cx };
    let x = r.left - sr.left, y = r.bottom - sr.top + 4;
    if (x + m.offsetWidth > sr.width - 8) x = Math.max(8, sr.width - m.offsetWidth - 8);
    if (y + m.offsetHeight > sr.height - 8) y = Math.max(8, r.top - sr.top - m.offsetHeight - 4);
    m.style.left = `${x}px`;
    m.style.top = `${y}px`;
    openMenu = m;
    m.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    m.addEventListener('keydown', (e) => {
      const list = [...m.querySelectorAll('button:not([disabled])')];
      const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); anchor?.focus?.(); }
    });
  }
  function closeMenu() { openMenu?.remove(); openMenu = null; }
  listen(document, 'pointerdown', (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); }, true);

  // the "Add" menu (at a point of the board, or in the middle of what's shown)
  const centre = () => { const r = stage.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); };
  // a free place for a new card: where it was asked for, else near the middle of what's shown, clear of the other cards
  const spot = (at, { w = 340, hh = 260 } = {}) => {
    if (at) return at;
    const c = centre();
    const boxes = S.doc.nodes.filter((n) => n.type !== 'group').map((n) => ({ ...sizeOf(n), x: n.x, y: n.y }));
    const free = (x, y) => !boxes.some((b) => x < b.x + b.w + 30 && x + w + 30 > b.x && y < b.y + b.h + 30 && y + hh + 30 > b.y);
    for (let ring = 0; ring < 12; ring++) {
      for (let k = 0; k < Math.max(1, ring * 8); k++) {
        const a = (k / Math.max(1, ring * 8)) * Math.PI * 2;
        const x = Math.round(c.x - w / 2 + Math.cos(a) * ring * 190), y = Math.round(c.y - hh / 2 + Math.sin(a) * ring * 150);
        if (free(x, y)) return { x, y };
      }
    }
    return { x: c.x - w / 2, y: c.y - hh / 2 };
  };
  function addMenu(anchor, at = null) {
    menu(anchor, [
      { label: 'Shot', hint: 'A video to make', icon: 'sparkle', run: () => addNode('video', spot(at)) },
      { label: 'Picture', hint: 'Upload one or more', icon: 'image', run: () => addFiles('picture', spot(at)) },
      { label: 'Video', hint: 'A reference video, 2 to 30 s', icon: 'film', run: () => addFiles('clip', spot(at)) },
      { label: 'Sound', hint: '2 to 30 seconds', icon: 'wave', run: () => addFiles('sound', spot(at)) },
      { label: 'Character', hint: 'Pictures, videos, a voice: kept alike', icon: 'user', run: () => { const n = addNode('character', spot(at)); rename(n.id); } },
      { label: 'Note', hint: 'Words for the shots it’s wired into', icon: 'note', run: () => { const n = addNode('note', spot(at)); setTimeout(() => views.get(n.id)?.el.querySelector('textarea')?.focus(), 30); } },
      { label: 'Group', hint: 'A frame around a scene', icon: 'frame', run: () => { const p = spot(at); addNode('group', { x: p.x - 40, y: p.y - 60 }); } },
    ], { at: at ? { cx: at.cx, cy: at.cy } : null, label: 'Add to the board' });
  }
  addBtn.addEventListener('click', (e) => { e.stopPropagation(); addMenu(addBtn); });
  // a new shot made from a card, after a wire dropped on the background (or its menu)
  const SHOT_FROM = {
    picture: [['image', 'first', 'Image to video', 'It opens the shot'], ['frames', 'first', 'Start & end frame', 'As its first frame'], ['refs', 'refs', 'References', 'As a reference']],
    character: [['refs', 'refs', 'References', 'They star in it']],
    clip: [['motion', 'copy', 'Motion copy', 'Copy its moves'], ['edit', 'source', 'Edit a video', 'Change something in it'], ['upscale', 'source', 'Upscale', 'Up to 4K'], ['refs', 'refs', 'References', 'As a reference']],
    sound: [['audio', 'sound', 'Sound sync', 'Move with it'], ['refs', 'refs', 'References', 'As a reference']],
    note: [['text', 'words', 'Text to video', 'Its words open the prompt']],
    video: [
      ['extend', 'source', 'Extend', 'Continue seamlessly from its last frame'],
      ['text', 'anchor', 'Drama cut (match look)', 'New angle matching its character & world'],
      ['edit', 'source', 'Edit a video', 'Change something in it'],
      ['upscale', 'source', 'Upscale', 'Up to 4K'],
    ],
  };
  function shotFromMenu(fromId, at) {
    const from = byId(fromId);
    if (!from) return;
    menu(null, [{ head: `A new shot from “${titleOf(from)}”` }, ...(SHOT_FROM[from.type] || []).map(([tool, port, label, hint]) => ({
      label, hint, icon: TOOLS[tool].icon,
      run: () => {
        const n = addNode('video', { x: at.x + 20, y: at.y }, { tool, ...(from.type === 'video' ? { model: tool === 'edit' ? 'seedance-flash' : from.model, ratio: from.ratio, seconds: from.seconds } : {}) }, { quiet: true });
        wire(fromId, n.id, port);
      },
    }))], { at: { cx: at.cx, cy: at.cy }, label: 'A new shot' });
  }
  function addNode(type, at, more = {}, { quiet = false } = {}) {
    const before = snapshot();
    const n = makeNode(type, at.x, at.y, more);
    if (type === 'video') {
      n.title = `Shot ${S.doc.nodes.filter((x) => x.type === 'video').length + 1}`;
      fitNode(n, { down: ctx.down(), hevc: ctx.hevc });
    }
    if (S.doc.nodes.length >= BOARD.NODES) { say(`A board holds ${BOARD.NODES} cards at most.`, 'bad'); return n; }
    if (type === 'group') S.doc.nodes.unshift(n); else S.doc.nodes.push(n);
    pushUndo(before);
    if (!quiet) S.sel = new Set([n.id]);
    render();
    dirty();
    return n;
  }
  function nodeMenu(nid, anchor) {
    const n = byId(nid);
    if (!n) return;
    const items = [];
    if (OUT[n.type]) items.push({ label: 'Wire into a shot…', icon: 'wire', run: () => startConnect(nid) });
    if (OUT[n.type] && SHOT_FROM[n.type]) items.push({ label: 'New shot from it…', icon: 'sparkle', run: () => { const s = sizeOf(n); const r = stage.getBoundingClientRect(); shotFromMenu(nid, { x: n.x + s.w + 80, y: n.y, cx: r.left + view.x + (n.x + s.w + 80) * view.z, cy: r.top + view.y + n.y * view.z }); } });
    if (n.type === 'video') {
      const j = ctx.jobs.get(takeOf(n));
      if (j?.status === 'done') items.push({ label: onTimeline(nid) ? 'On the timeline' : 'Add to the timeline', icon: 'strip', disabled: onTimeline(nid), run: () => timelineAdd(nid) });
    }
    if (['picture', 'clip', 'sound'].includes(n.type)) items.push({ label: 'Replace the file…', icon: 'upload', run: () => replaceFile(nid) });
    if (n.type === 'group') items.push({ label: 'Color', icon: 'frame', run: () => { const tones = ['mist', 'tungsten', 'key', 'rec']; change(nid, { tone: tones[(tones.indexOf(n.tone) + 1) % tones.length] }); } });
    items.push({ label: 'Rename', icon: 'type', run: () => rename(nid) });
    if (n.type !== 'group') items.push({ label: 'Duplicate', icon: 'copy', run: () => duplicate([nid]) });
    items.push({ sep: true }, { label: 'Delete', icon: 'trash', danger: true, run: () => removeNodes([nid]) });
    menu(anchor, items, { label: `${titleOf(n)}: more` });
  }
  // an input's menu: what's wired into it (take it off), and ways to fill it
  function portMenu(nid, port, anchor) {
    const n = byId(nid);
    const p = portOf(n?.tool, port);
    if (!n || !p) return;
    const into = (inputsOf(S.doc, n)[port] || []);
    const items = into.map((x) => ({ label: `Take off “${titleOf(x.node)}”`, icon: 'close', run: () => unwire(x.edge.id) }));
    if (into.length) items.push({ sep: true });
    const room = p.many || !into.length;
    const s = sizeOf(n);
    const leftOf = { x: n.x - 300, y: n.y + into.length * 30 };
    if (room) {
      if (p.takes.includes('picture')) items.push({ label: 'Upload a picture', icon: 'image', run: () => addFiles('picture', leftOf, { into: { node: nid, port } }) });
      if (p.takes.includes('character')) items.push({ label: 'New character', icon: 'user', run: () => { const c = addNode('character', leftOf, {}, { quiet: true }); wire(c.id, nid, port); rename(c.id); } });
      if (p.takes.includes('clip')) items.push({ label: 'Upload a video', icon: 'film', run: () => addFiles('clip', leftOf, { into: { node: nid, port } }) });
      if (p.takes.includes('sound')) items.push({ label: 'Upload a sound', icon: 'wave', run: () => addFiles('sound', leftOf, { into: { node: nid, port } }) });
      if (p.takes.includes('words')) items.push({ label: 'New note', icon: 'note', run: () => { const c = addNode('note', { x: n.x - 300, y: n.y + s.h - 60 }, {}, { quiet: true }); wire(c.id, nid, port); setTimeout(() => views.get(c.id)?.el.querySelector('textarea')?.focus(), 30); } });
      const can = S.doc.nodes.filter((m) => m.id !== nid && OUT[m.type] && p.takes.includes(OUT[m.type]) && !wireNo(S.doc, m, n, port));
      if (can.length) items.push({ label: 'Pick one on the board…', icon: 'wire', run: () => { S.connect = { from: null, to: nid, port }; stage.dataset.connecting = '1'; showBanner(`Tap the card to wire into “${p.label}”. Tap the background to stop.`); for (const [vid, v] of views) v.el.classList.toggle('is-target', can.some((m) => m.id === vid)); } });
    }
    if (!items.length) items.push({ head: `${p.label} takes one: take its wire off first.` });
    menu(anchor, items, { label: p.label });
  }
  // a card tapped while picking one for an input
  function pickedFor(nid) {
    const c = S.connect;
    if (!c?.to) return false;
    stopConnect();
    wire(nid, c.to, c.port);
    return true;
  }
  function takeMenu(nid, anchor) {
    const n = byId(nid);
    const j = ctx.jobs.get(takeOf(n));
    if (!n || !j || j.status !== 'done') return;
    const s = sizeOf(n);
    const next = (tool) => () => {
      const m = addNode('video', { x: n.x + s.w + 120, y: n.y }, { tool, model: tool === 'edit' && !MODELS[n.model].routes.some((r) => ROUTES[r].edit) ? 'seedance-flash' : n.model, ratio: j.ratio || n.ratio, seconds: n.seconds, res: n.res, upRes: '4k' }, { quiet: true });
      wire(nid, m.id, 'source');
    };
    const items = [
      { label: 'Extend', hint: 'A new shot from its last frame', icon: 'extend', disabled: !canExtend(j), run: next('extend') },
      { label: 'Edit', hint: 'Change something in it', icon: 'wand', disabled: !(Number(j.seconds) >= 3.75 && Number(j.seconds) <= 30.5), run: next('edit') },
      { label: 'Upscale', hint: 'Up to 4K', icon: 'upscale', disabled: j.res === '4k', run: next('upscale') },
    ];
    if (j.draft && j.model === 'seedance-pro' && Date.now() - (j.done || 0) < 23 * 3600_000) {
      items.push({ sep: true });
      for (const res of ['720p', '1080p']) items.push({ label: `Make this draft ${res}`, hint: 'The very same shot, as a new take', icon: 'sparkle', run: () => finalTake(nid, j, res) });
    }
    items.push({ sep: true }, { label: 'Open in Your videos', icon: 'grid', run: () => ctx.nav(ctx.href(`/v/${j.id}`)) });
    menu(anchor, items, { label: 'What to do with this take' });
  }
  function rename(nid) {
    const n = byId(nid);
    if (!n) return;
    const d = dialog({ title: `Rename ${TYPE_NAME[n.type].toLowerCase()}`, size: 'sm' });
    const field = n.type === 'character' ? 'name' : 'title';
    const input = h('input', { class: 'vs-input', attrs: { type: 'text', maxlength: String(field === 'name' ? BOARD.NAME : BOARD.LABEL), 'aria-label': 'Its name' } });
    input.value = field === 'name' ? n.name : n.title || titleOf(n);
    const ok = btn('Save', { kind: 'primary', size: 'sm' });
    // a character: its @Name in the shots and notes that say it, changed with it (on unless unticked)
    const uses = n.type === 'character' && n.name ? mentionsOf(S.doc, n.name) : 0;
    const also = h('input', { type: 'checkbox', checked: true });
    const done = () => {
      const v = input.value.replace(/\s+/g, ' ').trim().slice(0, field === 'name' ? BOARD.NAME : BOARD.LABEL);
      if (field === 'name') { if (!renameCharacter(nid, v, { mentions: !uses || also.checked })) return; } else change(nid, { title: v });
      d.close();
    };
    ok.addEventListener('click', done);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
    add(d.body, input,
      n.type === 'character' && uses ? h('label', { class: 'vs-toggle cv-rename-also' }, also, h('span', { text: `Also change @${n.name} in ${uses} ${uses === 1 ? 'shot or note' : 'shots and notes'}` })) : null,
      n.type === 'character' ? h('p', { class: 'vs-hint', text: 'Use it in a shot’s words as @Name: it means every picture, video and voice of them.' }) : null);
    d.setFoot(btn('Cancel', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }), ok);
    setTimeout(() => { input.focus(); input.select(); }, 20);
  }
  // (2026-12-01; the owner: "when they change the name it will change the @ for all the shots") a character's new name, and its
  // @Name in every shot and note with it (one undo step). → false when the name can't be taken (empty, or another character's)
  function renameCharacter(nid, value, { mentions = true } = {}) {
    const n = byId(nid);
    if (!n || n.type !== 'character') return false;
    const name = String(value || '').replace(/\s+/g, ' ').replace(/^@+/, '').trim().slice(0, BOARD.NAME);
    if (name === n.name) return true;
    if (!name && n.name) { say('Give them a name: shots call them by it (@Name).', 'bad'); return false; }
    if (name && S.doc.nodes.some((m) => m.type === 'character' && m.id !== nid && m.name.toLowerCase() === name.toLowerCase())) { say(`Another character is called ${name}. Pick another name.`, 'bad'); return false; }
    const before = snapshot();
    const old = n.name;
    n.name = name;
    n.title = name;
    const res = mentions && old
      ? (S.doc.film ? renameAssetEverywhere(S.doc, old, name) : { changedNodes: renameMentions(S.doc, old, name), changedFilm: false })
      : { changedNodes: [], changedFilm: false };
    const changed = res.changedNodes.filter((id) => id !== nid);
    pushUndo(before);
    dirty();
    if (changed.length || res.changedFilm) {
      for (const c of changed) { const v = views.get(c); const m = byId(c); if (v && m) { v.el.querySelector('textarea')?.blur(); v.update(m); } }
      toast(changed.length ? `Renamed ${old} → ${name} across ${changed.length} ${changed.length === 1 ? 'card' : 'cards'}` : `Renamed ${old} → ${name} in script`, 'good', { action: { label: 'Undo', run: undo } });
    }
    updateNode(nid);
    refreshShots();
    return true;
  }

  // ---------- changes, undo, saving ----------
  const snapshot = () => JSON.stringify({ doc: S.doc, title: S.title });
  function pushUndo(before) {
    if (S.undo.at(-1) === before) return;
    S.undo.push(before);
    if (S.undo.length > 60) S.undo.shift();
    S.redo = [];
  }
  function restore(snap) {
    const s = JSON.parse(snap);
    S.doc = cleanDoc(s.doc);
    S.title = s.title;
    titleIn.value = S.title;
    S.sel.clear();
    S.wire = null;
    render();
    dirty();
  }
  function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); restore(S.undo.pop()); }
  function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); restore(S.redo.pop()); }
  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);
  undoBtn2.addEventListener('click', undo);
  redoBtn2.addEventListener('click', redo);
  // a node changed (typing: one undo step for the whole typing; fit: its model's sizes and lengths kept)
  function change(nid, patch, { typing = false, fit = false } = {}) {
    const n = byId(nid);
    if (!n) return;
    if (!typing || S.typing !== nid) pushUndo(snapshot());
    if (typing) S.typing = nid;
    Object.assign(n, patch);
    if (fit && n.type === 'video') fitNode(n, { down: ctx.down(), hevc: ctx.hevc });
    dirty();
    if (typing) { shots.clear(); views.get(nid)?.update(n); for (const e of S.doc.edges) if (e.from === nid) views.get(e.to)?.update(byId(e.to)); drawWires(); }
    else updateNode(nid);
    if (n.type === 'video') { timeline.update(); recoverMissingFrames(); if (S.pending.size) runPending(); }
  }
  function setTool(nid, tool) {
    const n = byId(nid);
    if (!n || !TOOLS[tool]) return;
    pushUndo(snapshot());
    n.tool = tool;
    fitNode(n, { down: ctx.down(), hevc: ctx.hevc });
    // (2026-12-01) its wires: each into an input of the new tool that takes it (the same one when it can), the rest taken off
    const mine = S.doc.edges.filter((e) => e.to === nid);
    S.doc.edges = S.doc.edges.filter((e) => e.to !== nid);
    const off = [];
    for (const e of mine) {
      const from = byId(e.from);
      const same = from && !wireNo(S.doc, from, n, e.port) ? e.port : null;
      const port = same || (from ? pickPort(S.doc, from, n) : null);
      if (port) S.doc.edges.push({ ...e, port }); else if (from) off.push(titleOf(from));
    }
    if (off.length) toast(`${TOOLS[tool].name} doesn’t take ${off.length === 1 ? `“${off[0]}”` : `${off.length} of its wires`}: taken off.`, 'info', { action: { label: 'Undo', run: undo } });
    dirty();
    updateNode(nid);
  }
  function setModel(nid, model) {
    const n = byId(nid);
    if (!n || !MODELS[model]) return;
    pushUndo(snapshot());
    n.model = model;
    if (n.tool === 'upscale') n.tool = 'text';
    fitNode(n, { down: ctx.down(), hevc: ctx.hevc });
    dirty();
    updateNode(nid);
  }
  function removeNodes(ids) {
    const gone = new Set(ids);
    if (!gone.size) return;
    pushUndo(snapshot());
    S.doc.nodes = S.doc.nodes.filter((n) => !gone.has(n.id));
    const touched = S.doc.edges.filter((e) => gone.has(e.from)).map((e) => e.to);
    S.doc.edges = S.doc.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to));
    S.doc.timeline = S.doc.timeline.filter((t) => !gone.has(t.node));
    for (const nid of ids) { const l = S.local.get(nid); if (l?.preview?.startsWith?.('blob:')) URL.revokeObjectURL(l.preview); S.local.delete(nid); }
    S.sel.clear();
    render();
    for (const t of touched) if (byId(t)) updateNode(t);
    dirty();
    say(ids.length > 1 ? `${ids.length} cards deleted` : 'Deleted', 'info');
  }
  function duplicate(ids) {
    pushUndo(snapshot());
    const map = new Map();
    const made = [];
    for (const nid of ids) {
      const n = byId(nid);
      if (!n || n.type === 'group' || S.doc.nodes.length + made.length >= BOARD.NODES) continue;
      const c = JSON.parse(JSON.stringify(n));
      c.id = newNodeId('n');
      c.x += 40; c.y += 40;
      if (c.type === 'video') { c.takes = []; c.take = 0; c.title = `${titleOf(n)} copy`.slice(0, BOARD.LABEL); }
      map.set(nid, c.id);
      made.push(c);
    }
    S.doc.nodes.push(...made);
    // the wires among the copies, and into them from the rest
    for (const e of [...S.doc.edges]) {
      if (map.has(e.to)) S.doc.edges.push({ id: newNodeId('e'), from: map.get(e.from) || e.from, to: map.get(e.to), port: e.port });
    }
    S.sel = new Set(made.map((n) => n.id));
    render();
    dirty();
  }
  let saveTimer = null, retryTimer = null;
  function paintUndo() {
    undoBtn.disabled = undoBtn2.disabled = !S.undo.length;
    redoBtn.disabled = redoBtn2.disabled = !S.redo.length;
  }
  function dirty({ quiet = false } = {}) {
    S.dirty = true;
    paintUndo();
    if (!quiet && !S.saving && !S.conflict) saved.textContent = 'Saving soon';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, quiet ? 2500 : 1200);
  }
  // what's kept: a file still uploading (or refused) isn't, nor anything wired to it
  const savable = () => {
    const nodes = S.doc.nodes.filter((n) => !['picture', 'clip', 'sound'].includes(n.type) || n.up);
    return cleanDoc({ ...S.doc, view: viewNow(), nodes });
  };
  async function save() {
    clearTimeout(saveTimer);
    if (S.conflict || S.closed) return;
    if (S.saving) { S.again = true; return; }
    if (!S.dirty) return;
    S.saving = true;
    S.dirty = false;
    saved.textContent = 'Saving…';
    const doc = savable();
    const r = await ctx.act('vid-board-save', { board: S.id, title: S.title, doc, version: S.version });
    S.saving = false;
    if (!ctx.alive()) return;
    if (r.ok) {
      S.version = r.data.version;
      saved.textContent = S.dirty ? 'Saving soon' : 'Saved';
      saved.dataset.kind = '';
    } else if (r.data?.error === 'version') {
      S.conflict = true;
      saved.textContent = 'Changed elsewhere';
      saved.dataset.kind = 'bad';
      const d = dialog({ title: 'This board changed somewhere else', sub: 'It was saved from another tab or device after you opened it here.', size: 'sm' });
      add(d.body, h('p', { class: 'vs-muted', text: 'Open it again to see the latest. What you changed here since then isn’t saved.' }));
      d.setFoot(btn('Open the latest', { kind: 'primary', size: 'sm', on: { click: () => { d.close(); location.reload(); } } }));
    } else {
      S.dirty = true;
      saved.textContent = r.data?.error === 'big' || r.data?.error === 'closed' || r.data?.error === 'banned' ? 'Not saved' : 'Not saved: trying again';
      saved.dataset.kind = 'bad';
      if (['big', 'closed', 'banned', 'signed_out'].includes(r.data?.error)) toast(errorText(r.data), 'bad', { ms: 9000 });
      else { clearTimeout(retryTimer); retryTimer = setTimeout(save, 8000); }
    }
    if (S.again || S.dirty) { S.again = false; if (S.dirty && saved.dataset.kind !== 'bad') saveTimer = setTimeout(save, 800); }
  }
  // leaving with a change not saved yet: sent as the page goes (keepalive)
  const flush = () => {
    if (!S.dirty || S.conflict || !ctx.session) return;
    const body = JSON.stringify({ action: 'vid-board-save', session: ctx.session.session, board: S.id, title: S.title, doc: savable(), version: S.version });
    // (a browser sends at most 64 KB as a page goes: a bigger board waits for its next save while it's open)
    if (body.length > 60_000) { save(); return; }
    try {
      fetch('/api/launch', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body });
      S.dirty = false;
    } catch { /* the next visit's */ }
  };
  listen(window, 'pagehide', flush);
  listen(document, 'visibilitychange', () => { if (document.hidden) { if (S.dirty) save(); } });

  // ---------- files ----------
  const consentOk = () => session.get(CONSENT) === true;
  async function askConsent() {
    if (consentOk()) return true;
    return new Promise((resolve) => {
      let yes = false;
      const d = dialog({ title: 'Before you upload', size: 'sm' });
      add(d.body, h('p', { class: 'vs-muted', text: 'Only use pictures, clips and sounds you have the right to use: your own, or of a real adult who said yes. Never a famous person, never anyone under 18, nothing sexual or gory. An AI safety check looks at each file first.' }));
      const ok = btn('I understand', { kind: 'primary' });
      ok.addEventListener('click', () => { yes = true; session.set(CONSENT, true); d.close(); });
      d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), ok);
      d.done.then(() => resolve(yes));
    });
  }
  const ready = async () => (await ctx.requireAdult()) && (await ctx.requireWallet()) && (await askConsent());
  const pickFiles = (accept, many = false) => new Promise((resolve) => {
    const input = h('input', { type: 'file', attrs: { accept, ...(many ? { multiple: '' } : {}) } });
    input.addEventListener('change', () => resolve([...(input.files || [])]));
    input.click();
  });
  const queue = [];
  let running = 0, warmed = false;
  const pump = () => {
    while (queue.length && running < (warmed ? 2 : 1)) {
      const job = queue.shift();
      running++;
      job().catch(() => {}).finally(() => { running--; warmed = true; pump(); });
    }
  };
  async function addFiles(type, at, { into = null, files = null } = {}) {
    const list = files || await pickFiles(ACCEPT[type], type === 'picture' && !into);
    if (!list.length) return;
    const wanted = list.filter((f) => TYPE_OF_KIND[kindOf(f)]);
    if (wanted.length < list.length) say(errorText({ error: 'type' }), 'bad');
    if (!wanted.length || !(await ready())) return;
    wanted.slice(0, into ? 1 : 12).forEach((f, i) => {
      const t = TYPE_OF_KIND[kindOf(f)];
      const n = addNode(t, { x: at.x + (i % 4) * 250, y: at.y + Math.floor(i / 4) * 230 }, { name: f.name.slice(0, 80) }, { quiet: true });
      S.local.set(n.id, { state: 'up', note: 'Waiting', progress: 0.02, preview: t === 'sound' ? null : URL.createObjectURL(f) });
      updateNode(n.id);
      if (into) wire(n.id, into.node, into.port);
      queue.push(() => runUpload(n.id, f));
    });
    pump();
  }
  async function runUpload(nid, file) {
    const l = S.local.get(nid);
    if (!l || !byId(nid)) return;
    l.note = 'Preparing';
    const onStep = (p, words) => { l.progress = p; l.note = words; views.get(nid)?.update(byId(nid)); };
    const r = await uploadFile(file, { act: ctx.act, human, onStep });
    const n = byId(nid);
    if (!n) return;
    if (r.ok) {
      S.files[r.id] = { state: 'ok', kind: r.kind, seconds: r.seconds ?? null, see: null };
      if (l.preview) S.blobs.set(r.id, l.preview);
      S.local.delete(nid);
      n.up = r.id;
      if (r.seconds) n.seconds = r.seconds;
      updateNode(nid);
      dirty();
    } else {
      l.state = 'bad';
      l.note = errorText(r.data, { kind: kindOf(file) });
      toast(l.note, 'bad', { ms: 8000 });
      updateNode(nid);
    }
  }
  async function replaceFile(nid) {
    const n = byId(nid);
    if (!n) return;
    const [f] = await pickFiles(ACCEPT[n.type]);
    if (!f) return;
    if (TYPE_OF_KIND[kindOf(f)] !== n.type) { say(errorText({ error: 'type' }), 'bad'); return; }
    if (!(await ready())) return;
    pushUndo(snapshot());
    n.up = null;
    n.name = f.name.slice(0, 80);
    S.local.set(nid, { state: 'up', note: 'Waiting', progress: 0.02, preview: n.type === 'sound' ? null : URL.createObjectURL(f) });
    updateNode(nid);
    queue.push(() => runUpload(nid, f));
    pump();
  }
  // (2026-12-01) a character's pictures, videos and sounds (BOARD.PICS, CHAR_VIDEOS, CHAR_SOUNDS at most)
  async function addCharacterFiles(nid, files = null) {
    const n = byId(nid);
    if (!n) return;
    const all = files || await pickFiles(ACCEPT.character, true);
    const list = all.filter((f) => ['image', 'video', 'audio'].includes(kindOf(f)));
    if (list.length < all.length) say(errorText({ error: 'type' }), 'bad');
    if (!list.length || !(await ready())) return;
    const pics = S.pics.get(nid) || [];
    S.pics.set(nid, pics);
    const cap = { image: BOARD.PICS, video: BOARD.CHAR_VIDEOS, audio: BOARD.CHAR_SOUNDS };
    const have = (k) => byId(nid).ups.filter((u) => (S.files[u]?.kind || 'image') === k).length + pics.filter((p) => p.kind === k).length;
    let over = 0;
    for (const f of list) {
      const k = kindOf(f);
      if (have(k) >= cap[k] || byId(nid).ups.length + pics.length >= BOARD.CHAR_FILES) { over++; continue; }
      const p = { key: Math.random(), state: 'up', kind: k, preview: k === 'audio' ? null : URL.createObjectURL(f) };
      pics.push(p);
      queue.push(async () => {
        const r = await uploadFile(f, { act: ctx.act, human, onStep: () => {} });
        const m = byId(nid);
        const at = pics.indexOf(p);
        if (at >= 0) pics.splice(at, 1);
        if (r.ok && m) {
          S.files[r.id] = { state: 'ok', kind: r.kind || k, seconds: r.seconds ?? null, see: null };
          if (p.preview) S.blobs.set(r.id, p.preview);
          if (!m.ups.includes(r.id) && m.ups.length < BOARD.CHAR_FILES) m.ups = [...m.ups, r.id];
          dirty();
        } else if (!r.ok) { if (p.preview) URL.revokeObjectURL(p.preview); toast(errorText(r.data, { kind: k }), 'bad', { ms: 8000 }); }
        if (m) updateNode(nid);
        S.upEvents.forEach((fn) => fn(nid));
        simple?.update();
      });
    }
    if (over) say(`A character takes ${BOARD.PICS} pictures, ${BOARD.CHAR_VIDEOS} videos and ${BOARD.CHAR_SOUNDS} sounds at most.`, 'bad');
    updateNode(nid);
    simple?.update();
    pump();
  }
  // files dropped on the board, or a picture pasted
  listen(stage, 'dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); stage.dataset.drop = '1'; } });
  listen(stage, 'dragleave', (e) => { if (e.target === stage) delete stage.dataset.drop; });
  listen(stage, 'drop', (e) => {
    const files = [...(e.dataTransfer?.files || [])];
    delete stage.dataset.drop;
    if (!files.length) return;
    e.preventDefault();
    const card = e.target.closest?.('.cv-node');
    const n = card ? byId(card.dataset.id) : null;
    if (n?.type === 'character') { addCharacterFiles(n.id, files); return; }
    const p = toWorld(e.clientX, e.clientY);
    addFiles('picture', { x: p.x, y: p.y }, { files, ...(n?.type === 'video' && files.length === 1 ? { into: { node: n.id, port: null } } : {}) });
  });
  listen(document, 'paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (!files.length || isTyping()) return;
    e.preventDefault();
    if (S.mode === 'simple') { simple?.paste(files); return; }
    addFiles('picture', spot(null), { files });
  });

  // ---------- making shots ----------
  async function generate(nid, button) {
    const n = byId(nid);
    if (!n) return;
    shots.clear();
    const r = shotOf(nid);
    if (!r.shot || !r.price?.credits || r.problem) { if (r.problem) say(r.problem.text, r.problem.soft ? 'info' : 'bad'); return; }
    const job = await send(ctx, r.shot, r.price.credits, button, { human });
    if (!job) return;
    addTake(nid, job.id);
  }
  function addTake(nid, jobId) {
    const n = byId(nid);
    if (!n) return;
    pushUndo(snapshot());
    n.takes = [...n.takes, jobId].slice(-BOARD.TAKES);
    n.take = n.takes.length - 1;
    S.pending.delete(nid);
    dirty();
    save();
    updateNode(nid);
    timeline.update();
  }
  async function finalTake(nid, j, res) {
    const { pickRoute } = await import('../catalog.js');
    const p = pickRoute('seedance-pro', { res, seconds: j.seconds, ratio: j.ratio || '16:9', img: 0, vid: 0, aud: 0, vidSeconds: j.vidSeconds || 0, promptLength: 0 }, { down: ctx.down() });
    if (!p.route) { say(errorText({ error: 'settings', field: p.why }, { model: 'seedance-pro', res }), 'bad'); return; }
    const job = await send(ctx, { tool: j.tool, model: 'seedance-pro', res, from: j.id }, p.credits, null, { human });
    if (job) addTake(nid, job.id);
  }
  // "Generate all" (2026-12-01; the owner: "organize it so they know what canvas it will be generating and they can put check
  // marks if they only want generate specific shots but turn on all on default"): every shot on the board, by its frame, each
  // with a box: the ones not made yet ticked (or the shots picked, two or more), a made one ticked for a new take. A shot made
  // from another starts once that one is made, while this page is open.
  function shotRows({ only = null } = {}) {
    const vids = S.doc.nodes.filter((n) => n.type === 'video');
    const groups = S.doc.nodes.filter((n) => n.type === 'group');
    const tl = new Map(S.doc.timeline.map((t, i) => [t.node, i]));
    const frameOf = (n) => groups.filter((g) => inside(n, g)).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
    const rows = vids.map((n) => {
      const j = ctx.jobs.get(takeOf(n));
      const state = !j ? 'new' : j.status === 'done' ? 'done' : MAKING.has(j.status) ? 'making' : 'failed';
      const r = shotFor(S.doc, n, { ...env(), plan: true });
      const waitsMade = r.waits.filter((w) => !MAKING.has(ctx.jobs.get(takeOf(byId(w)))?.status));
      const why = r.problem && !(r.problem.soft && r.waits.length) ? r.problem.text : !r.price?.credits ? 'Set up this shot first.' : null;
      return { n, state, r, why, waits: waitsMade, credits: r.price?.credits || 0, frame: frameOf(n), order: tl.has(n.id) ? tl.get(n.id) : 1000 + Math.round(n.y / 400) * 100000 + n.x };
    });
    rows.sort((a, b) => a.order - b.order);
    for (const x of rows) x.on = only ? only.has(x.n.id) && !x.why && x.state !== 'making' : !x.why && (x.state === 'new' || x.state === 'failed');
    return rows;
  }
  async function generateAll() {
    const picked = [...S.sel].filter((x) => byId(x)?.type === 'video');
    const rows = shotRows({ only: picked.length > 1 ? new Set(picked) : null });
    if (!rows.length) { say('Add a shot first.', 'info'); return; }
    const d = dialog({ title: 'Generate shots', sub: `On “${S.title}”. Tick the shots to make: each is charged when it starts.`, size: 'md', cls: 'cv-gen-dlg' });
    const byNode = new Map(rows.map((x) => [x.n.id, x]));
    // a shot made from another can't start when that one isn't made, being made or ticked (or can't be made), all the way back
    const blockedBy = (x, seen = new Set([x.n.id])) => {
      for (const w of x.waits) {
        const y = byNode.get(w);
        if (!y || y.state === 'done' || y.state === 'making' || seen.has(w)) continue;
        if (!y.on || y.why) return y;
        seen.add(w);
        if (blockedBy(y, seen)) return y;
      }
      return null;
    };
    const all = h('input', { type: 'checkbox' });
    const allLabel = h('span', { class: 'cv-gen-all-text' });
    const totalEl = h('p', { class: 'cv-gen-total vs-num', attrs: { role: 'status' } });
    const lack = h('p', { class: 'vs-note', dataset: { kind: 'bad' }, hidden: true });
    const go = btn('Generate', { kind: 'primary', size: 'sm', icon: 'sparkle' });
    const list = h('div', { class: 'cv-gen-list' });
    const boxes = new Map();
    const frames = [];
    for (const x of rows) {
      const key = x.frame?.id || '';
      let f = frames.find((y) => y.key === key);
      if (!f) { f = { key, title: x.frame ? titleOf(x.frame) : 'Not in a frame', rows: [] }; frames.push(f); }
      f.rows.push(x);
    }
    if (frames.length > 1 || frames[0]?.key) frames.sort((a, b) => (a.key ? 0 : 1) - (b.key ? 0 : 1));
    const draw = () => {
      let n = 0, total = 0;
      for (const x of rows) {
        const row = boxes.get(x.n.id);
        const blocked = x.on && !x.why ? blockedBy(x) : null;
        row.box.checked = x.on;
        row.box.disabled = Boolean(x.why) || x.state === 'making';
        row.el.dataset.on = x.on && !blocked ? '1' : '0';
        const notes = [];
        if (x.why) notes.push(x.why);
        else if (x.state === 'making') notes.push('Being made now');
        else if (blocked) notes.push(blocked.why || blockedBy(blocked) ? `Waits for “${titleOf(blocked.n)}”, which can’t be made yet` : `Needs “${titleOf(blocked.n)}” first: tick it too`);
        else {
          if (x.state === 'done') notes.push(x.on ? 'Made: a new take' : 'Made');
          if (x.state === 'failed') notes.push('Its last try failed: credits returned');
          const after = x.waits.map((w) => byNode.get(w)).filter((y) => y && y.state !== 'done');
          if (after.length) notes.push(`After “${titleOf(after[0].n)}”`);
        }
        row.note.textContent = notes.join(' · ');
        row.note.dataset.kind = x.why || blocked ? 'bad' : '';
        if (x.on && !x.why && !blocked && x.state !== 'making') { n++; total += x.credits; }
      }
      const can = rows.filter((x) => !x.why && x.state !== 'making');
      all.checked = can.length > 0 && can.every((x) => x.on);
      all.indeterminate = !all.checked && can.some((x) => x.on);
      allLabel.textContent = `All shots (${can.length})`;
      totalEl.textContent = n ? `${n} shot${n === 1 ? '' : 's'} · ${creditsText(total)} (${usd(total)}), at cost` : 'No shots ticked';
      const short = ctx.me && ctx.credits < total;
      lack.hidden = !short;
      if (short) put(lack, h('span', { text: `You have ${creditsText(ctx.credits)}. ` }), h('button', { type: 'button', class: 'vs-link-btn', text: 'Add credits', on: { click: () => ctx.buyCredits({ need: total }).then(draw) } }));
      put(go, icon('sparkle', { size: 16 }), h('span', { text: n ? `Generate ${n} · ${creditsText(total)}` : 'Generate' }));
      go.disabled = !n;
      go._go = rows.filter((x) => x.on && !x.why && x.state !== 'making' && !blockedBy(x)).map((x) => x.n.id);
    };
    for (const f of frames) {
      const ul = h('ul', { class: 'cv-gen-rows' });
      for (const x of f.rows) {
        const box = h('input', { type: 'checkbox', attrs: { 'aria-label': titleOf(x.n) } });
        box.addEventListener('change', () => { x.on = box.checked; draw(); });
        const note = h('small', { class: 'cv-gen-note' });
        const j = ctx.jobs.get(takeOf(x.n));
        const thumb = h('span', { class: 'cv-gen-thumb', dataset: { state: x.state } });
        if (j?.status === 'done' && j.poster) add(thumb, h('img', { src: posterUrl(j.id), alt: '', loading: 'lazy' }));
        else add(thumb, icon(TOOLS[x.n.tool].icon, { size: 16 }));
        const el = h('li', { class: 'cv-gen-row' }, h('label', {}, box, thumb,
          h('span', { class: 'cv-gen-what' }, h('strong', { text: titleOf(x.n) }), h('span', { class: 'vs-hint', text: `${TOOLS[x.n.tool].short} · ${MODELS[x.n.model]?.name || ''}${x.n.tool === 'upscale' ? '' : ` · ${x.n.seconds} s`}` }), note),
          h('span', { class: 'cv-gen-cost vs-num', text: x.credits ? creditsText(x.credits) : '–' })));
        boxes.set(x.n.id, { el, box, note });
        add(ul, el);
      }
      add(list, h('section', { class: 'cv-gen-frame' }, h('h3', { class: 'cv-gen-frame-title' }, icon(f.key ? 'frame' : 'grid', { size: 14 }), h('span', { text: f.title })), ul));
    }
    all.addEventListener('change', () => { for (const x of rows) if (!x.why && x.state !== 'making') x.on = all.checked; draw(); });
    add(d.body, h('label', { class: 'cv-gen-all' }, all, allLabel), list, totalEl, lack,
      h('p', { class: 'vs-hint', text: 'A shot made from another starts once that one is made, while this page stays open. Up to 4 are made at a time.' }));
    draw();
    go.addEventListener('click', () => {
      const ids = go._go || [];
      if (!ids.length) return;
      d.close();
      queueShots(ids);
    });
    d.setFoot(btn('Cancel', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }), go);
  }
  // shots to make, each when what it waits for is made
  function queueShots(ids, { quiet = false } = {}) {
    for (const x of ids) { S.blocked.delete(x); S.pending.add(x); }
    recoverMissingFrames({ retry: true });
    syncAwake();
    if (!quiet) toast(`Generating ${ids.length} shot${ids.length === 1 ? '' : 's'}: each shows how it’s going on its card.`, 'good');
    runPending();
    refreshShots();
  }
  let runningAll = false, runAgain = false;
  async function runPending() {
    if (runningAll) { runAgain = true; return; }
    if (!S.pending.size) { syncAwake(); return; }
    runningAll = true;
    try {
      do {
        runAgain = false;
        recoverMissingFrames();
        for (const nid of inOrder(S.doc, [...S.pending])) {
          if (!ctx.alive()) return;
          const n = byId(nid);
          if (!n) { S.pending.delete(nid); continue; }
          if (ctx.jobs.all().filter((j) => MAKING.has(j.status)).length >= 4) break;
          shots.clear();
          const r = shotOf(nid);
          if (r.shot && r.price?.credits && !r.problem) {
            S.blocked.delete(nid);
            const job = await send(ctx, r.shot, r.price.credits, null, { human, quiet: true });
            if (job) addTake(nid, job.id);
            else {
              S.pending.delete(nid);
              S.blocked.set(nid, 'Couldn’t start this shot. Try again.');
              refreshShots();
            }
          } else if (r.problem && !r.problem.soft) {
            S.pending.delete(nid);
            S.blocked.set(nid, r.problem.text);
            const msg = `${titleOf(n)}: ${r.problem.text}`;
            say(msg, 'bad');
            if (S.mode === 'simple') toast(msg, 'bad', { ms: 8000 });
          }
        }
      } while (runAgain && S.pending.size && ctx.alive());
    } finally { runningAll = false; syncAwake(); }
    refreshShots();
  }

  // ---------- downloads ----------
  async function download(j) {
    if (!(j.parts > 1)) {
      const a = h('a', { href: downloadUrl(j.id), download: fileName(j) });
      document.body.append(a);
      a.click();
      a.remove();
      return;
    }
    toast('Downloading…');
    try { await downloadParts(j, fileName(j)); toast('Downloaded', 'good'); } catch { toast('The download stopped. Try again.', 'bad'); }
  }

  // ---------- the timeline ----------
  const onTimeline = (nid) => S.doc.timeline.some((t) => t.node === nid);
  function timelineAdd(nid) {
    if (onTimeline(nid)) { timeline.open(); return; }
    if (S.doc.timeline.length >= BOARD.TIMELINE) { say(`A timeline holds ${BOARD.TIMELINE} shots at most.`, 'bad'); return; }
    pushUndo(snapshot());
    S.doc.timeline.push({ id: newNodeId('t'), node: nid });
    dirty();
    updateNode(nid);
    timeline.update();
    timeline.open();
  }
  const stale = (nid) => {
    const n = byId(nid);
    const j = n && ctx.jobs.get(takeOf(n));
    if (!j) return false;
    const ins = inputsOf(S.doc, n);
    if (j.from) {
      const src = (ins.source || [])[0]?.node;
      if (src?.type === 'video' && takeOf(src) && takeOf(src) !== j.from) return true;
    }
    if (j.anchor) {
      const anc = (ins.anchor || [])[0]?.node;
      if (anc?.type === 'video' && takeOf(anc) && takeOf(anc) !== j.anchor) return true;
    }
    return false;
  };

  // ---------- the API the cards, the timeline and "Plan it" use ----------
  const api = {
    doc: () => S.doc, job: (x) => ctx.jobs.get(x), shot: shotOf, down: () => ctx.down(), hevc: () => ctx.hevc, closed: () => ctx.info?.on === false,
    file: (u) => S.files[u] || null, local: (nid) => S.local.get(nid) || null, localPics: (nid) => S.pics.get(nid) || null,
    preview: (nid, u) => (nid && S.local.get(nid)?.preview) || (u && (S.blobs.get(u) || S.files[u]?.see)) || null,
    change, setTool, setModel, rename, renameCharacter, nodeMenu, portMenu, takeMenu, startWire, startResize, addCharacterFiles, generate, download,
    typing: (nid) => { if (S.typing !== nid) S.typing = null; },
    connectFrom: (nid) => { if (S.connect?.to) { pickedFor(nid); return; } startConnect(nid); },
    justWired: () => Date.now() - wiredAt < 400,
    pending: (nid) => S.pending.has(nid), blocked: (nid) => S.blocked.get(nid) || null, jobsReady: () => S.jobsReady, onTimeline, timelineAdd, stale, say,
    byId, titleOf, ctx, addNode, removeNodes, duplicate, wire, unwire, dirty, pushUndo, snapshot, undo, canUndo: () => S.undo.length > 0, render, refreshShots, fit, view, stage,
    timeline: () => S.doc.timeline, setTimeline: (list) => { pushUndo(snapshot()); S.doc.timeline = list; dirty(); timeline.update(); for (const n of S.doc.nodes) if (n.type === 'video') views.get(n.id)?.update(n); simple?.update(); },
    setTitle: (t) => { S.title = cleanTitle(t); titleIn.value = S.title; dirty(); },
    title: () => S.title,
    // (Film Studio / Simple mode)
    queueShots, ready: () => ready(), setMode: (m) => setMode(m),
    onUp: (fn) => { S.upEvents.add(fn); return () => S.upEvents.delete(fn); },
    saveNow: () => save(),
    planShot: (nid) => { const n = byId(nid); return n ? shotFor(S.doc, n, { ...env(), plan: true }) : { problem: null, price: null }; },
    uploadOne: (file) => new Promise((resolve) => { queue.push(async () => resolve(await uploadFile(file, { act: ctx.act, human, onStep: () => {} }))); pump(); }),
    noteFile: (id, { kind, seconds }, preview) => { S.files[id] = { state: 'ok', kind, seconds: seconds ?? null, see: null }; if (preview) S.blobs.set(id, preview); },
    setFilm: (patch) => { S.doc.film = { at: 0, auto: false, join: null, key: '', ...(S.doc.film || {}), ...patch }; dirty(); save(); },
    resetBoard: () => {
      pushUndo(snapshot());
      S.pending.clear();
      S.blocked.clear();
      S.doc = cleanDoc({});
      S.title = 'Untitled film';
      titleIn.value = S.title;
      S.sel.clear();
      S.wire = null;
      syncAwake();
      render();
      dirty();
      save();
    },
  };
  const timelineMod = { update() {}, open() {}, hover() {}, isOver: () => false };
  let timeline = timelineMod;
  import('./timeline.js').then((m) => { if (!ctx.alive()) return; timeline = m.mountTimeline(api, tlBox); timeline.update(); });
  planBtn.addEventListener('click', async () => { const { openPlan } = await import('./plan.js'); openPlan(api); });
  allBtn.addEventListener('click', generateAll);

  // ---------- Simple or Pro ----------
  async function setMode(m, { remember = true } = {}) {
    S.mode = m === 'simple' ? 'simple' : 'pro';
    if (remember) { try { localStorage.setItem(MODE_KEY, S.mode); } catch { /* private mode */ } }
    shell.dataset.mode = S.mode;
    for (const b of modeSeg.children) b.setAttribute('aria-checked', String(b.dataset.mode === S.mode));
    const isSimple = S.mode === 'simple';
    stage.hidden = isSimple;
    tlBox.hidden = isSimple;
    proActs.hidden = isSimple;
    simpleBox.hidden = !isSimple;
    const u = new URL(location.href);
    u.searchParams.set('mode', S.mode);
    history.replaceState(history.state, '', `${u.pathname}${u.search}`);
    if (isSimple) {
      closeMenu();
      if (!simple) { const m2 = await import('./simple.js'); if (!ctx.alive() || simple) return; simple = m2.mountSimple(api, simpleBox); }
      simple.update();
    } else {
      document.title = `${S.title} · Node Canvas · AGI Studio`;
      requestAnimationFrame(() => { if (S.fitLater || !backToView()) fit(); else drawWires(); });
    }
  }

  // ---------- keys ----------
  listen(document, 'keydown', (e) => {
    if (document.querySelector('dialog[open]') || S.mode === 'simple') return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z' && !isTyping()) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === 'y' && !isTyping()) { e.preventDefault(); redo(); return; }
    if (isTyping()) return;
    if (e.key === 'Escape') { closeMenu(); if (S.connect) stopConnect(); S.sel.clear(); S.wire = null; paintSel(); drawWires(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (S.wire) { e.preventDefault(); unwire(S.wire); return; }
      if (S.sel.size) { e.preventDefault(); removeNodes([...S.sel]); }
      return;
    }
    if (mod && e.key.toLowerCase() === 'd' && S.sel.size) { e.preventDefault(); duplicate([...S.sel]); return; }
    if (mod && e.key.toLowerCase() === 'a' && stage.contains(document.activeElement)) { e.preventDefault(); S.sel = new Set(S.doc.nodes.map((n) => n.id)); paintSel(); return; }
    if (e.key === '+' || e.key === '=') { centerZoom(1.2); return; }
    if (e.key === '-') { centerZoom(1 / 1.2); return; }
    if (e.key === '!' || (e.shiftKey && e.key === '1')) { fit(); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && S.sel.size && stage.contains(document.activeElement)) {
      e.preventDefault();
      const step = e.shiftKey ? 40 : 8;
      pushUndo(snapshot());
      for (const nid of S.sel) { const n = byId(nid); if (!n) continue; if (e.key === 'ArrowLeft') n.x -= step; if (e.key === 'ArrowRight') n.x += step; if (e.key === 'ArrowUp') n.y -= step; if (e.key === 'ArrowDown') n.y += step; place(n); }
      drawWires();
      dirty();
    }
  });

  // ---------- the empty board ----------
  put(empty, h('div', { class: 'cv-empty-card' },
    h('h2', { class: 'vs-h3', text: 'An empty board' }),
    h('p', { class: 'vs-muted', text: 'Add a picture and wire it into a shot, write a shot from words, or describe a short film and AGI-1 lays out its shots.' }),
    h('div', { class: 'vs-actions' },
      btn('Add a picture', { kind: 'secondary', size: 'sm', icon: 'image', on: { click: () => addFiles('picture', spot(null)) } }),
      btn('Write a shot', { kind: 'secondary', size: 'sm', icon: 'sparkle', on: { click: () => { const n = addNode('video', spot(null)); setTimeout(() => views.get(n.id)?.el.querySelector('textarea')?.focus(), 30); } } }),
      btn('Plan a film', { kind: 'primary', size: 'sm', icon: 'sparkle', on: { click: () => planBtn.click() } }))));

  // ---------- the videos on it, and how they're going ----------
  const missingIds = [...new Set(S.doc.nodes.flatMap((n) => (n.type === 'video' ? n.takes : [])))].filter((x) => !ctx.jobs.get(x));
  S.jobsReady = missingIds.length === 0;
  (async () => {
    for (let i = 0; i < missingIds.length; i += 40) {
      const r = await ctx.act('vid-look', { ids: missingIds.slice(i, i + 40) });
      if (!ctx.alive()) return;
      if (r.ok) for (const j of r.data.jobs || []) ctx.jobs.put(j);
    }
    S.jobsReady = true;
    refreshShots();
    if (S.pending.size) runPending();
  })();
  ctx.on('jobs', () => { refreshShots(); if (S.pending.size) runPending(); });
  ctx.on('info', refreshShots);
  ctx.on('me', () => refreshShots());
  ctx.every(() => {
    const now = Date.now();
    for (const t of stage.querySelectorAll('[data-vs-timer]')) {
      const el = t.querySelector('.vs-making-time');
      if (el) el.textContent = clock(Math.max(0, (now - Number(t.dataset.vsTimer)) / 1000));
    }
  }, 1000);

  // first paint, then fit what's on it (a new board: its middle). Its mode: the address's, else Simple for a film made in Simple
  // mode, Pro for a board with cards on it, else the one last used (Simple at first)
  applyView();
  render();
  const asked = new URLSearchParams(location.search).get('mode');
  let used = null;
  try { used = localStorage.getItem(MODE_KEY); } catch { /* private mode */ }
  const planning = new URLSearchParams(location.search).get('plan') === '1';
  const first = planning ? 'pro' : asked === 'simple' || asked === 'pro' ? asked : S.doc.film ? 'simple' : S.doc.nodes.length ? 'pro' : used === 'pro' ? 'pro' : 'simple';
  setMode(first, { remember: asked === 'simple' || asked === 'pro' });
  if (planning) {
    history.replaceState(history.state, '', `${location.pathname}?mode=pro`);
    import('./plan.js').then((m) => m.openPlan(api));
  }

  return () => {
    S.closed = true;
    awakeRelease?.();
    simple?.destroy();
    flush();
    closeMenu();
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
    ro?.disconnect();
    for (const f of cleanups) f();
    for (const l of S.local.values()) if (l.preview?.startsWith?.('blob:')) URL.revokeObjectURL(l.preview);
    for (const u of S.blobs.values()) if (u.startsWith?.('blob:')) URL.revokeObjectURL(u);
  };
}
export { uploadsIn };
