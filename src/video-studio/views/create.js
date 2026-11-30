// AGI Studio, the video studio (2026-11-29): Create. The shot on the left (its tool, its model, what's attached, its words, its
// size, length and shape, and the Generate button with its price on it, always in view), the monitor on the right (the video
// picked, big) with your takes under it. On a phone: the shot first, the Generate bar fixed at the bottom, the monitor and
// takes below. The shot being set up is kept in this tab (sessionStorage), uploads and all: a reload or another page keeps it.
import { h, add, put, $, icon, btn, linkBtn, dialog, toast, say } from '../ui.js';
import {
  MODELS, MODEL_ORDER, ROUTES, RES, RES_ORDER, RATIOS, TOOLS, TOOL_ORDER, UPSCALE, UPLOADS, PROMPT, pickRoute, modelSpan, secondsAt,
  snapSeconds, fromRate, toolLead, missingTags, upscaleUsd, toCredits, usdText,
} from '../catalog.js';
import { modelName, resLabel, creditsText, usd, errorText, settingsNo, PROMPT_HINTS, SHOT_PHRASES, num, clock } from '../words.js';
import { uploadFile, kindOf } from '../uploads.js';
import { posterUrl, frameUrl } from '../media.js';
import { takeTile, tickTimers, monitor, send, isMaking } from './takes.js';

const KEEP = 'vs_shot_v1';
const CONSENT = 'vs_consent_v1';
const session = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } },
};

// The slots each tool shows (what it needs, and what it may take)
const SLOTS = {
  image: [{ kind: 'image', label: 'First frame', need: true }],
  frames: [{ kind: 'image', label: 'First frame', need: true }, { kind: 'image', label: 'Last frame', need: true }],
  motion: [{ kind: 'video', label: 'Clip to copy', need: true }, { kind: 'image', label: 'Who does it', need: false }],
  audio: [{ kind: 'audio', label: 'Sound', need: true }, { kind: 'image', label: 'Who sings or speaks', need: false }],
};

// what the slots of a tool are called together, and a word on them
const SLOT_HEAD = {
  image: ['Picture', 'It opens the shot'],
  frames: ['First and last frame', 'Works best with MiniMax H3'],
  motion: ['Clip to copy', 'Who does it: optional'],
  audio: ['Sound', 'Who sings or speaks: optional'],
};

let keySeq = 0;
const blank = () => ({ tool: 'text', model: 'seedance', res: null, seconds: 5, ratio: '16:9', prompt: '', draft: false, images: [], videos: [], audios: [], from: null, upload: null, upRes: '4k', resTouched: false });

export async function render(ctx, route, root) {
  document.title = 'Create · AGI Studio';
  // ---------- the shot ----------
  const S = { ...blank(), ...(session.get(KEEP) || {}) };
  for (const k of ['images', 'videos', 'audios']) S[k] = (Array.isArray(S[k]) ? S[k] : []).filter((a) => a?.id && a.state === 'ok').map((a) => ({ ...a, key: ++keySeq, preview: null }));
  if (S.upload && !(S.upload.id && S.upload.state === 'ok')) S.upload = null;
  const q = route.q;
  if (q.get('tool') && TOOLS[q.get('tool')]) S.tool = q.get('tool');
  if (q.get('model') && MODELS[q.get('model')]) { S.model = q.get('model'); if (S.tool === 'upscale') S.tool = 'text'; }
  if (q.get('prompt')) S.prompt = q.get('prompt').slice(0, PROMPT.MAX);
  if (q.get('from') && /^[A-Za-z0-9_-]{22}$/.test(q.get('from'))) S.from = q.get('from');
  if (q.toString()) history.replaceState(history.state, '', ctx.href('/create'));
  const save = () => session.set(KEEP, { ...S, images: S.images.filter((a) => a.state === 'ok').map(strip), videos: S.videos.filter((a) => a.state === 'ok').map(strip), audios: S.audios.filter((a) => a.state === 'ok').map(strip), upload: S.upload?.state === 'ok' ? strip(S.upload) : null });
  function strip(a) { return { id: a.id, kind: a.kind, name: a.name, seconds: a.seconds, state: a.state }; }

  // ---------- the page ----------
  const humanBox = h('div', { dataset: { vsHuman: '' } });
  const toolsBox = h('div', { class: 'vs-toolgrid', attrs: { role: 'radiogroup', 'aria-label': 'Tool' } });
  const toolLine = h('p', { class: 'vs-tool-line' });
  const modelBox = h('div');
  const attachBox = h('div');
  const ta = h('textarea', { attrs: { id: 'vs-prompt', rows: '5', maxlength: String(PROMPT.MAX), spellcheck: 'true' } });
  ta.value = S.prompt;
  const count = h('span', { class: 'vs-prompt-count vs-num', attrs: { 'aria-live': 'off' } });
  const tagsBox = h('div', { class: 'vs-tags' });
  const phrasesBox = h('div', { class: 'vs-phrases', hidden: true });
  const phrasesBtn = h('button', { type: 'button', class: 'vs-link-btn', text: 'Shot builder', attrs: { 'aria-expanded': 'false' } });
  const promptField = h('div', { class: 'vs-field' },
    h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', attrs: { for: 'vs-prompt' }, text: 'Prompt' }), phrasesBtn),
    h('div', { class: 'vs-prompt' }, ta, count), tagsBox, phrasesBox);
  const settingsBox = h('div');
  const goPrice = h('div', { class: 'vs-go-price' });
  const goBtn = btn('Generate', { kind: 'primary', size: 'lg', icon: 'sparkle' });
  const goWhy = h('p', { class: 'vs-go-why', attrs: { role: 'status' }, hidden: true });
  const panel = h('section', { class: 'vs-panel', attrs: { 'aria-label': 'Your shot' } },
    h('div', { class: 'vs-panel-scroll' },
      h('h1', { class: 'vs-sr', text: 'Create a video', attrs: { tabindex: '-1' } }),
      h('div', { class: 'vs-field' }, toolsBox, toolLine), h('div', { class: 'vs-field' }, modelBox), attachBox, promptField, settingsBox, humanBox),
    goWhy, h('div', { class: 'vs-go' }, goPrice, goBtn));
  const monitorBox = h('div');
  const takesBox = h('div');
  const stage = h('section', { class: 'vs-stage', attrs: { 'aria-label': 'Your videos' } }, monitorBox, takesBox);
  add(root, h('div', { class: 'vs-create' }, panel, stage));

  // ---------- the tools ----------
  function drawTools() {
    put(toolsBox, TOOL_ORDER.map((id) => {
      const b = h('button', { type: 'button', class: 'vs-tool', attrs: { role: 'radio', 'aria-checked': String(S.tool === id), 'aria-label': TOOLS[id].name, title: `${TOOLS[id].name}: ${TOOLS[id].line}` } },
        icon(TOOLS[id].icon, { size: 20 }), h('span', { text: TOOLS[id].short }));
      b.addEventListener('click', () => setTool(id));
      return b;
    }));
    put(toolLine, h('strong', { text: TOOLS[S.tool].name }), ` ${TOOLS[S.tool].line}`);
  }
  function setTool(id) {
    if (S.tool === id) return;
    S.tool = id;
    if (id !== 'extend' && id !== 'upscale') S.from = null;
    if (id === 'upscale' && S.from && !pickSource(S.from, 'upscale')) S.from = null;
    // what the new tool doesn't show is let go (its uploads stay attached in Ingredients)
    if (SLOTS[id]) {
      const keepN = { image: SLOTS[id].filter((s) => s.kind === 'image').length, video: SLOTS[id].filter((s) => s.kind === 'video').length, audio: SLOTS[id].filter((s) => s.kind === 'audio').length };
      S.images = S.images.slice(0, keepN.image); S.videos = S.videos.slice(0, keepN.video); S.audios = S.audios.slice(0, keepN.audio);
    } else if (id === 'text' || id === 'extend') { S.videos = []; S.audios = []; if (id === 'text') S.images = []; }
    else if (id === 'refs') { S.videos = []; S.audios = []; }
    refresh();
  }

  // ---------- the model ----------
  function drawModel() {
    if (S.tool === 'upscale') {
      put(modelBox, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Upscaler' }), h('span', { class: 'vs-hint', text: 'Sharper, at a bigger size' })),
        h('p', { class: 'vs-muted vs-small', text: 'It keeps the video as it is (length, motion, sound) and makes it sharper at the size you pick. No prompt needed.' }));
      return;
    }
    const m = MODELS[S.model];
    const pick = h('button', { type: 'button', class: 'vs-model-pick', attrs: { 'aria-haspopup': 'dialog' } },
      h('strong', {}, m.name, h('span', { class: `vs-badge${m.hot ? ' vs-badge-hot' : ''}`, text: m.badge })), h('span', { class: 'vs-hint', text: m.line }), icon('chevron'));
    pick.addEventListener('click', chooseModel);
    put(modelBox, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Model' })), pick);
  }
  function chooseModel() {
    const d = dialog({ title: 'Pick a model', sub: 'Every model is sold at cost. Prices are a second, at the size you pick.', size: 'md' });
    const list = h('div', { class: 'vs-model-list', attrs: { role: 'radiogroup', 'aria-label': 'Models' } });
    for (const id of MODEL_ORDER) {
      const m = MODELS[id];
      const span = modelSpan(id, { down: ctx.down() });
      const rates = span.res.map((r) => {
        const allClip = m.routes.filter((x) => ROUTES[x].res.includes(r)).every((x) => ROUTES[x].per === 'clip');
        return allClip ? `${RES[r].label} ${usdText(Math.min(...m.routes.filter((x) => ROUTES[x].res.includes(r)).map((x) => ROUTES[x].rate[r])), 2)} a clip` : `${RES[r].label} ${usdText(fromRate(id, r, S.seconds))}/s`;
      });
      const o = h('button', { type: 'button', class: 'vs-model-opt', attrs: { role: 'radio', 'aria-checked': String(id === S.model) } },
        h('strong', {}, m.name, h('span', { class: `vs-badge${m.hot ? ' vs-badge-hot' : ''}`, text: m.badge })),
        h('span', { class: 'vs-num vs-small', text: span.busy ? 'Busy right now' : `${span.min}–${span.max} s` }),
        h('p', { text: m.about }), h('p', { class: 'vs-num', text: rates.join(', ') }));
      o.addEventListener('click', () => { setModel(id); d.close(); });
      add(list, o);
    }
    add(d.body, list);
  }
  function setModel(id) {
    S.model = id;
    if (S.tool === 'upscale') S.tool = 'text';
    if (id !== 'seedance-pro') S.draft = false;
    fit();
    refresh();
  }
  // the shot kept within what the model can do: its sizes, lengths and shapes
  function fit() {
    if (S.tool === 'upscale') return;
    const span = modelSpan(S.model, { down: ctx.down() });
    const want = S.res || (S.model === 'seedance' ? (ctx.hevc === true ? '4k' : '1080p') : null);
    if (S.draft) S.res = '480p';
    else if (!want || !span.res.includes(want)) {
      // the nearest size it makes, at or under the one asked for (else its smallest)
      const at = RES_ORDER.indexOf(want || '1080p');
      S.res = [...span.res].reverse().find((r) => RES_ORDER.indexOf(r) <= at) || span.res[0];
    } else S.res = want;
    S.seconds = snapSeconds(S.model, S.res, S.seconds, { down: ctx.down() });
    if (!span.ratios.includes(S.ratio)) S.ratio = span.ratios.includes('16:9') ? '16:9' : span.ratios[0];
  }

  // ---------- what's attached ----------
  const consentOk = () => session.get(CONSENT) === true;
  async function askConsent() {
    if (consentOk()) return true;
    return new Promise((resolve) => {
      let yes = false;
      const d = dialog({ title: 'Before you upload', size: 'sm' });
      add(d.body, h('p', { class: 'vs-muted', text: "Only use pictures, clips and sounds you have the right to use: your own, or of a real adult who said yes. Never a famous person, never anyone under 18, nothing sexual or gory. An AI safety check looks at each file first." }));
      const ok = btn('I understand', { kind: 'primary' });
      ok.addEventListener('click', () => { yes = true; session.set(CONSENT, true); d.close(); });
      d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), ok);
      d.done.then(() => resolve(yes));
    });
  }
  const listOf = (kind) => (kind === 'image' ? S.images : kind === 'video' ? S.videos : S.audios);
  async function attach(file, kind, at = null) {
    const k = kindOf(file);
    if (!k || (kind && k !== kind)) { toast(errorText({ error: 'type' }), 'bad'); return; }
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet()) || !(await askConsent())) return;
    const a = { key: ++keySeq, id: null, kind: k, name: file.name, state: 'up', note: 'Preparing', progress: 0.02, preview: k === 'audio' ? null : URL.createObjectURL(file), seconds: null };
    if (S.tool === 'upscale') { S.upload = a; S.from = null; }
    else {
      const list = listOf(k);
      if (at !== null && at < list.length) list.splice(at, 1, a); else list.push(a);
    }
    drawAttach(); drawGo();
    const r = await uploadFile(file, { act: ctx.act, human: humanBox, onStep: (p, words) => { a.progress = p; a.note = words; paintSlot(a); } });
    if (r.ok) Object.assign(a, { id: r.id, state: 'ok', note: '', seconds: r.seconds, progress: 1 });
    else Object.assign(a, { state: 'bad', note: errorText(r.data, { kind: k }) });
    if (!r.ok) toast(a.note, 'bad', { ms: 8000 });
    save(); drawAttach(); drawTags(); drawSettings(); drawGo();
  }
  function detach(a) {
    if (a.preview) URL.revokeObjectURL(a.preview);
    if (S.upload === a) S.upload = null;
    for (const k of ['images', 'videos', 'audios']) S[k] = S[k].filter((x) => x !== a);
    save(); drawAttach(); drawTags(); drawSettings(); drawGo();
  }
  const pickFile = (accept) => new Promise((resolve) => {
    const input = h('input', { type: 'file', attrs: { accept } });
    input.addEventListener('change', () => resolve(input.files?.[0] || null));
    input.click();
  });
  const ACCEPT = { image: 'image/jpeg,image/png,image/webp', video: 'video/mp4,video/quicktime,video/webm', audio: 'audio/*,.mp3,.wav,.m4a,.ogg' };
  function slotEl({ kind, label, a = null, tag = null, at = null }) {
    const slot = h('div', { class: 'vs-slot', dataset: { filled: a ? '1' : '0' } });
    if (!a) {
      add(slot, icon(kind === 'image' ? 'image' : kind === 'video' ? 'film' : 'wave', { size: 22 }), h('span', { text: label }));
      slot.setAttribute('role', 'button');
      slot.tabIndex = 0;
      slot.setAttribute('aria-label', `Add ${label.toLowerCase()} (${UPLOADS[kind].label.toLowerCase()})`);
      const open = async () => { const f = await pickFile(ACCEPT[kind]); if (f) attach(f, kind, at); };
      slot.addEventListener('click', open);
      slot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      dropOn(slot, kind, at);
      return slot;
    }
    if (a.kind === 'image') add(slot, a.preview ? h('img', { src: a.preview, alt: a.name }) : h('div', { class: 'vs-slot-audio' }, icon('image'), h('span', { class: 'vs-slot-name', text: 'Attached' })));
    else if (a.kind === 'video') add(slot, a.preview ? h('video', { src: a.preview, muted: true, playsInline: true, preload: 'metadata' }) : h('div', { class: 'vs-slot-audio' }, icon('film'), h('span', { class: 'vs-slot-name', text: a.name || 'Clip' })));
    else add(slot, h('div', { class: 'vs-slot-audio' }, icon('wave', { size: 26 }), h('span', { class: 'vs-slot-name', text: a.name || 'Sound' }), a.seconds ? h('span', { class: 'vs-slot-name vs-num', text: clock(a.seconds) }) : null));
    if (tag) {
      const t = h('button', { type: 'button', class: 'vs-slot-tag', text: tag, attrs: { 'aria-label': `Put ${tag} in the prompt` } });
      t.addEventListener('click', () => insertTag(tag));
      add(slot, t);
    }
    const x = h('button', { type: 'button', class: 'vs-slot-x', attrs: { 'aria-label': `Remove ${label.toLowerCase()}` } }, icon('close', { size: 14 }));
    x.addEventListener('click', () => detach(a));
    add(slot, x);
    const state = h('span', { class: 'vs-slot-state', hidden: a.state === 'ok', dataset: { kind: a.state === 'bad' ? 'bad' : '' }, text: a.state === 'bad' ? 'Refused' : a.note });
    const bar = h('i', { class: 'vs-slot-bar', hidden: a.state !== 'up' });
    bar.style.width = `${Math.round((a.progress || 0) * 100)}%`;
    add(slot, state, bar);
    slot.title = a.state === 'bad' ? a.note : label;
    a.el = slot;
    return slot;
  }
  function paintSlot(a) {
    if (!a.el) return;
    const s = a.el.querySelector('.vs-slot-state'), b = a.el.querySelector('.vs-slot-bar');
    if (s) { s.textContent = a.note; s.hidden = false; }
    if (b) b.style.width = `${Math.round((a.progress || 0) * 100)}%`;
  }
  function dropOn(el, kind, at) {
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.dataset.drag = '1'; });
    el.addEventListener('dragleave', () => { delete el.dataset.drag; });
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      delete el.dataset.drag;
      const f = e.dataTransfer?.files?.[0];
      if (f) attach(f, kind, at);
    });
  }
  // the tag a picture has in the prompt: its place among the pictures sent (Extend's own frame is @image1)
  const tagFor = (kind, i) => `@${kind}${i + 1 + (kind === 'image' && S.tool === 'extend' ? 1 : 0)}`;
  function drawAttach() {
    const span = modelSpan(S.model, { down: ctx.down() });
    const field = (label, hint, ...kids) => h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: label }), hint ? h('span', { class: 'vs-hint', text: hint }) : null), ...kids);
    if (S.tool === 'text') { put(attachBox); return; }
    if (S.tool === 'extend' || S.tool === 'upscale') { put(attachBox, sourceField()); return; }
    if (S.tool === 'refs') {
      const most = Math.min(span.img, 30);
      const slots = h('div', { class: 'vs-slots' }, S.images.map((a, i) => slotEl({ kind: 'image', label: `Picture ${i + 1}`, a, tag: tagFor('image', i) })));
      if (S.images.length < most) add(slots, slotEl({ kind: 'image', label: S.images.length ? 'Add more' : 'Add pictures' }));
      put(attachBox, field('Ingredients', `${S.images.length} of ${most}`, slots,
        h('p', { class: 'vs-hint', text: 'Tap a tag to put it in your prompt, like “@image1 wears the jacket from @image2”.' })));
      dropOn(attachBox, 'image', null);
      return;
    }
    const slots = h('div', { class: 'vs-slots' });
    const seen = { image: 0, video: 0, audio: 0 };
    for (const s of SLOTS[S.tool]) {
      const n = seen[s.kind]++;
      const a = listOf(s.kind)[n] || null;
      add(slots, slotEl({ kind: s.kind, label: s.label, a, at: n, tag: a && (S.tool === 'motion' || S.tool === 'audio') ? tagFor(s.kind, n) : null }));
    }
    const [label, hint] = SLOT_HEAD[S.tool];
    put(attachBox, field(label, hint, slots));
  }
  // Extend and Upscale start from one of your videos (or, for Upscale, a clip you upload)
  function pickSource(id, tool) {
    const j = ctx.jobs.get(id);
    if (!j || j.status !== 'done') return null;
    if (tool === 'extend' && !j.frame) return null;
    if (tool === 'upscale' && (j.res === '4k' || !(Number(j.bytes) <= 95_000_000))) return null;
    return j;
  }
  function sourceField() {
    const tool = S.tool;
    const j = S.from ? pickSource(S.from, tool) : null;
    const box = h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' },
      h('span', { class: 'vs-label', text: tool === 'extend' ? 'Continue from' : 'Video to upscale' }),
      h('span', { class: 'vs-hint', text: tool === 'extend' ? 'Its last frame starts the new shot' : 'Up to 60 seconds' })));
    if (j) {
      add(box, h('div', { class: 'vs-source' }, h('img', { src: tool === 'extend' ? frameUrl(j.id) : posterUrl(j.id), alt: '' }),
        h('div', {}, h('p', { text: j.prompt ? j.prompt.slice(0, 90) : 'Your video' }), h('p', { class: 'vs-hint vs-num', text: `${modelName(j.model)}, ${resLabel(j.res)}, ${clock(j.seconds)}` })),
      ));
    } else if (tool === 'upscale' && S.upload) {
      add(box, h('div', { class: 'vs-slots' }, slotEl({ kind: 'video', label: 'Your clip', a: S.upload })));
    }
    const choose = btn(j || S.upload ? 'Change' : 'Pick one of your videos', { size: 'sm', icon: 'grid' });
    choose.addEventListener('click', () => chooseSource(tool));
    const row = h('div', { class: 'vs-actions' }, choose);
    if (tool === 'upscale') {
      const up = btn('Upload a clip', { size: 'sm', icon: 'upload' });
      up.addEventListener('click', async () => { const f = await pickFile(ACCEPT.video); if (f) attach(f, 'video'); });
      add(row, up);
    }
    add(box, h('div', { class: 'vs-field' }, row));
    return box;
  }
  function chooseSource(tool) {
    const list = ctx.jobs.all().filter((j) => pickSource(j.id, tool));
    const d = dialog({ title: tool === 'extend' ? 'Continue which video?' : 'Upscale which video?', size: 'lg' });
    if (!list.length) {
      add(d.body, h('p', { class: 'vs-muted', text: tool === 'extend' ? 'None of your finished videos can be continued yet.' : 'You have no finished video under 4K yet.' }));
      return;
    }
    const grid = h('div', { class: 'vs-grid' }, list.slice(0, 24).map((j) => takeTile(ctx, j, { onOpen: () => { S.from = j.id; S.upload = null; if (tool === 'extend' && j.ratio) S.ratio = j.ratio; d.close(); refresh(); } })));
    add(d.body, grid);
  }

  // ---------- the prompt ----------
  const routePrompt = () => {
    if (S.tool === 'upscale') return PROMPT.MAX;
    const ids = MODELS[S.model].routes.filter((id) => ROUTES[id].res.includes(S.res));
    return Math.max(...(ids.length ? ids : MODELS[S.model].routes).map((id) => ROUTES[id].prompt)) - toolLead(S.tool, { model: S.model }).length;
  };
  function drawPrompt() {
    promptField.hidden = S.tool === 'upscale';
    ta.placeholder = PROMPT_HINTS[S.tool] || PROMPT_HINTS.text;
    const most = routePrompt();
    count.textContent = `${num([...ta.value].length)} / ${num(most)}`;
    count.dataset.over = [...ta.value].length > most ? '1' : '0';
  }
  function drawTags() {
    const tags = [
      ...S.images.map((a, i) => (a.state === 'ok' ? tagFor('image', i) : null)),
      ...S.videos.map((a, i) => (a.state === 'ok' ? tagFor('video', i) : null)),
      ...S.audios.map((a, i) => (a.state === 'ok' ? tagFor('audio', i) : null)),
    ].filter(Boolean);
    if (S.tool === 'extend' && S.from) tags.unshift('@image1');
    put(tagsBox, tags.map((t) => { const b = h('button', { type: 'button', class: 'vs-tag', text: t, attrs: { 'aria-label': `Put ${t} in the prompt` } }); b.addEventListener('click', () => insertTag(t)); return b; }));
    tagsBox.hidden = !tags.length;
  }
  function insertTag(t) {
    const at = ta.selectionStart ?? ta.value.length;
    const before = ta.value.slice(0, at), after = ta.value.slice(ta.selectionEnd ?? at);
    const pad = before && !/\s$/.test(before) ? ' ' : '';
    ta.value = `${before}${pad}${t} ${after}`;
    ta.focus();
    const caret = (before + pad + t + ' ').length;
    ta.setSelectionRange(caret, caret);
    onPrompt();
  }
  function onPrompt() { S.prompt = ta.value; save(); drawPrompt(); drawGo(); }
  ta.addEventListener('input', onPrompt);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); goBtn.click(); } });
  ta.addEventListener('dragover', (e) => e.preventDefault());
  ta.addEventListener('drop', (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    const k = kindOf(f);
    if (k === 'image' && !['image', 'frames', 'refs', 'motion', 'audio', 'extend'].includes(S.tool)) setTool('refs');
    attach(f, k);
  });
  // the shot builder: phrases to add
  put(phrasesBox, Object.entries(SHOT_PHRASES).map(([group, list]) => h('div', { class: 'vs-phrases-row' }, h('b', { text: group }),
    list.map((p) => { const b = h('button', { type: 'button', class: 'vs-phrase', text: p }); b.addEventListener('click', () => { ta.value = `${ta.value.trim()}${ta.value.trim() ? ', ' : ''}${p}`; onPrompt(); }); return b; }))));
  phrasesBtn.addEventListener('click', () => { phrasesBox.hidden = !phrasesBox.hidden; phrasesBtn.setAttribute('aria-expanded', String(!phrasesBox.hidden)); });

  // ---------- size, length, shape ----------
  function drawSettings() {
    if (S.tool === 'upscale') {
      const j = S.from ? pickSource(S.from, 'upscale') : null;
      const srcSeconds = j ? j.seconds : S.upload?.seconds || 10;
      const at = j ? UPSCALE.res.indexOf(j.res) : -1;
      if (UPSCALE.res.indexOf(S.upRes) <= at) S.upRes = '4k';
      const seg = h('div', { class: 'vs-seg', attrs: { role: 'radiogroup', 'aria-label': 'Size' } }, UPSCALE.res.map((r) => {
        const b = h('button', { type: 'button', attrs: { role: 'radio', 'aria-checked': String(S.upRes === r), disabled: UPSCALE.res.indexOf(r) <= at ? true : null } },
          h('span', { text: RES[r].label }), h('small', { text: `${usdText(UPSCALE.rate[r])}/s` }));
        b.addEventListener('click', () => { S.upRes = r; save(); drawSettings(); drawGo(); });
        return b;
      }));
      put(settingsBox, h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Make it' }), h('span', { class: 'vs-hint vs-num', text: `${clock(Math.ceil(srcSeconds))} long` })), seg,
        S.upRes === '4k' ? h('p', { class: 'vs-hint', text: ctx.hevc === false ? '4K comes as H.265: this browser plays it only after you download it.' : '4K comes as H.265 (HEVC).' }) : null));
      return;
    }
    const down = ctx.down();
    const span = modelSpan(S.model, { down });
    // its sizes, each with its price a second (or a flat price)
    const seg = h('div', { class: 'vs-seg', attrs: { role: 'radiogroup', 'aria-label': 'Size' } }, span.res.map((r) => {
      const ids = MODELS[S.model].routes.filter((id) => ROUTES[id].res.includes(r));
      const flat = ids.every((id) => ROUTES[id].per === 'clip');
      const s = Math.min(Math.max(S.seconds, secondsAt(S.model, r, { down })?.min || 1), secondsAt(S.model, r, { down })?.max || 30);
      const price = flat ? `${usdText(Math.min(...ids.map((id) => ROUTES[id].rate[r])), 2)}` : `${usdText(fromRate(S.model, r, s))}/s`;
      const b = h('button', { type: 'button', attrs: { role: 'radio', 'aria-checked': String(S.res === r), disabled: S.draft && r !== '480p' ? true : null } },
        h('span', { text: RES[r].label }), h('small', { text: price }));
      b.addEventListener('click', () => { S.res = r; S.resTouched = true; fit(); save(); drawSettings(); drawPrompt(); drawGo(); });
      return b;
    }));
    const sec = secondsAt(S.model, S.res, { down }) || { min: 1, max: 15, steps: null };
    const range = h('input', { type: 'range', attrs: { id: 'vs-len', 'aria-label': 'Length in seconds' } });
    if (sec.steps) { range.min = '0'; range.max = String(sec.steps.length - 1); range.step = '1'; range.value = String(Math.max(0, sec.steps.indexOf(S.seconds))); }
    else { range.min = String(sec.min); range.max = String(sec.max); range.step = '1'; range.value = String(S.seconds); }
    const out = h('output', { attrs: { for: 'vs-len' }, text: `${S.seconds} s` });
    range.addEventListener('input', () => {
      S.seconds = sec.steps ? sec.steps[Number(range.value)] : Number(range.value);
      out.textContent = `${S.seconds} s`;
      save(); drawGo();
    });
    const shapes = h('div', { class: 'vs-shapes', attrs: { role: 'radiogroup', 'aria-label': 'Shape' } }, Object.entries(RATIOS).map(([k, r]) => {
      const big = 30, w = r.w >= r.h ? big : Math.round((big * r.w) / r.h), hgt = r.h >= r.w ? big : Math.round((big * r.h) / r.w);
      const glyph = h('i');
      glyph.style.width = `${w}px`;
      glyph.style.height = `${Math.max(10, hgt)}px`;
      const b = h('button', { type: 'button', class: 'vs-shape', attrs: { role: 'radio', 'aria-checked': String(S.ratio === k), 'aria-label': `${r.label}, ${k}`, disabled: span.ratios.includes(k) ? null : true, title: `${r.label}, ${k}` } }, glyph, h('span', { text: k }));
      b.addEventListener('click', () => { S.ratio = k; save(); drawSettings(); drawGo(); });
      return b;
    }));
    const fields = [
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Size' }),
        S.res === '4k' ? h('span', { class: 'vs-hint', text: ctx.hevc === false ? 'H.265: plays after download here' : 'H.265 (HEVC)' }) : null), seg),
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', attrs: { for: 'vs-len' }, text: 'Length' }),
        h('span', { class: 'vs-hint vs-num', text: sec.steps ? sec.steps.map((x) => `${x}s`).join(', ') : `${sec.min} to ${sec.max} s` })),
      h('div', { class: 'vs-length' }, range, out)),
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Shape' }), h('span', { class: 'vs-hint', text: RATIOS[S.ratio]?.label || '' })), shapes),
    ];
    if (span.draft) {
      const box = h('input', { type: 'checkbox', checked: S.draft });
      box.addEventListener('change', () => { S.draft = box.checked; fit(); save(); drawSettings(); drawGo(); });
      fields.push(h('div', { class: 'vs-field' }, h('label', { class: 'vs-toggle' }, box,
        h('span', {}, 'Draft first', h('small', { text: 'A quick 480p take. If you like it, render that very shot in 720p or 1080p from its tile.' })))));
    }
    put(settingsBox, ...fields);
  }

  // ---------- the price and Generate ----------
  function shotQuery() {
    const ok = (list) => list.filter((a) => a.state === 'ok');
    const imgs = ok(S.images), vids = ok(S.videos), auds = ok(S.audios);
    return {
      res: S.res, seconds: S.seconds, ratio: S.ratio, img: imgs.length + (S.tool === 'extend' ? 1 : 0), vid: vids.length, aud: auds.length,
      vidSeconds: vids.reduce((t, a) => t + Math.ceil(a.seconds || 0), 0), promptLength: (toolLead(S.tool, { model: S.model }) + ta.value.trim()).length, draft: S.draft,
    };
  }
  function problem() {
    const pending = [...S.images, ...S.videos, ...S.audios, ...(S.upload ? [S.upload] : [])];
    if (pending.some((a) => a.state === 'up')) return { soft: true, text: 'Waiting for your files to finish uploading…' };
    if (pending.some((a) => a.state === 'bad')) return { text: 'Remove the file that was refused (tap it to see why).' };
    if (S.tool === 'upscale') {
      if (!(S.from && pickSource(S.from, 'upscale')) && !(S.upload?.state === 'ok')) return { soft: true, text: 'Pick one of your videos, or upload a clip.' };
      return null;
    }
    if (S.tool === 'extend' && !(S.from && pickSource(S.from, 'extend'))) return { soft: true, text: 'Pick the video to continue.' };
    for (const s of SLOTS[S.tool] || []) {
      const n = (SLOTS[S.tool].filter((x) => x.kind === s.kind).indexOf(s));
      if (s.need && !(listOf(s.kind)[n]?.state === 'ok')) return { soft: true, text: `Add the ${s.label.toLowerCase()}.` };
    }
    if (S.tool === 'refs' && !S.images.length) return { soft: true, text: 'Add at least one picture.' };
    const words = ta.value.trim();
    if ([...words].length < PROMPT.MIN) return { soft: true, text: 'Describe the shot.' };
    if ([...words].length > routePrompt()) return { text: settingsNo('prompt') };
    const counts = { img: shotQuery().img, vid: S.videos.length, aud: S.audios.length };
    const missing = missingTags(toolLead(S.tool, { model: S.model }) + words, counts);
    if (missing.length) return { text: errorText({ error: 'tags', tags: missing }) };
    return null;
  }
  function price() {
    if (S.tool === 'upscale') {
      const j = S.from ? pickSource(S.from, 'upscale') : null;
      const secs = Math.ceil(j ? j.seconds : S.upload?.seconds || 0);
      if (!secs) return null;
      const u = upscaleUsd(S.upRes, secs);
      return { usd: u, credits: toCredits(u), what: `to upscale ${secs} s to ${RES[S.upRes].label}` };
    }
    const p = pickRoute(S.model, shotQuery(), { down: ctx.down() });
    if (!p.route) return { why: p.why };
    return { ...p, what: `for ${S.seconds} s of ${S.draft ? '480p draft' : RES[S.res].label}` };
  }
  let lastPrice = null;
  function drawGo() {
    const p = price();
    const prob = problem();
    lastPrice = p?.credits ? p : null;
    if (p?.credits) put(goPrice, h('strong', { text: creditsText(p.credits) }), h('span', { text: `${usd(p.credits)} ${p.what}` }));
    else put(goPrice, h('strong', { text: '–' }), h('span', { text: p?.why ? 'Not available as set' : 'Set up your shot' }));
    const closed = ctx.info?.on === false;
    const text = closed ? 'Making videos opens very soon.' : !p ? null : p.why ? settingsNo(p.why, { model: S.model, res: S.res }) : prob?.soft ? null : prob?.text;
    say(goWhy, text || '', closed ? '' : 'bad');
    goBtn.disabled = Boolean(closed || !p?.credits || prob);
    goBtn.title = prob?.text || (p?.why ? settingsNo(p.why, { model: S.model, res: S.res }) : '');
  }
  goBtn.addEventListener('click', async () => {
    const p = price();
    if (!p?.credits || problem()) { drawGo(); return; }
    const shot = S.tool === 'upscale'
      ? { tool: 'upscale', res: S.upRes, ...(S.upload?.state === 'ok' ? { upload: S.upload.id } : { from: S.from }) }
      : {
        tool: S.tool, model: S.model, prompt: ta.value.trim(), res: S.res, seconds: S.seconds, ratio: S.ratio, draft: S.draft,
        images: S.images.filter((a) => a.state === 'ok').map((a) => a.id), videos: S.videos.filter((a) => a.state === 'ok').map((a) => a.id),
        audios: S.audios.filter((a) => a.state === 'ok').map((a) => a.id), ...(S.tool === 'extend' ? { from: S.from } : {}),
      };
    const job = await send(ctx, shot, p.credits, goBtn, { human: humanBox });
    if (job) { selected = job.id; drawStage(); if (matchMedia('(max-width: 1100px)').matches) stage.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  // ---------- the monitor and the takes ----------
  let selected = route.q.get('v') || null;
  let monitorKey = null;
  function drawStage() {
    const all = ctx.jobs.all();
    const j = (selected && ctx.jobs.get(selected)) || all.find((x) => x.status === 'done' || isMaking(x)) || null;
    if (!ctx.session || !j) {
      const first = !all.length;
      put(monitorBox, h('div', { class: 'vs-monitor' }, h('div', { class: 'vs-monitor-empty' }, h('div', {},
        h('p', { class: 'vs-title', text: first ? 'Your first shot goes here' : 'Your next shot goes here' }),
        h('p', { text: ctx.session ? 'Set up a shot and press Generate. Most videos take 3 to 15 minutes, and you can keep working meanwhile.' : 'Connect your wallet to see your videos. Then set up a shot and press Generate.' }),
        ctx.session ? null : btn('Connect wallet', { kind: 'secondary', icon: 'wallet', on: { click: () => ctx.connect() } })))));
      monitorKey = null;
      if (first || !ctx.session) { put(takesBox); return; }
      drawTakes(all, null);
      return;
    }
    // the monitor drawn again only when its video changed (a video playing there isn't stopped by another one's progress)
    const key = j ? JSON.stringify([j.id, j.status, j.progress, j.poster, j.frame, ctx.hevc]) : '';
    if (key !== monitorKey) put(monitorBox, monitor(ctx, j, {
      onExtend: (x) => { S.from = x.id; S.tool = 'extend'; S.images = []; S.videos = []; S.audios = []; if (x.ratio) S.ratio = x.ratio; refresh(); panel.querySelector('.vs-panel-scroll')?.scrollTo({ top: 0 }); },
      onUpscale: (x) => { S.from = x.id; S.upload = null; S.tool = 'upscale'; refresh(); },
      onSettings: (x) => {
        Object.assign(S, { tool: x.tool === 'upscale' ? 'text' : x.tool, model: MODELS[x.model] ? x.model : S.model, res: x.res, seconds: x.seconds, ratio: x.ratio || '16:9', draft: x.draft });
        ta.value = x.prompt || '';
        S.prompt = ta.value;
        toast(x.refs?.images?.length || x.refs?.videos?.length || x.refs?.audios?.length ? 'Settings loaded. Attach your files again if you want them.' : 'Settings loaded', 'good');
        fit(); refresh(); ta.focus();
      },
    }));
    monitorKey = key;
    drawTakes(all, j);
  }
  function drawTakes(all, j) {
    const recent = all.slice(0, 12);
    put(takesBox, h('div', { class: 'vs-takes-head' }, h('h2', { class: 'vs-h3', text: 'Your takes' }),
      h('div', { class: 'vs-actions' }, notifyButton(), linkBtn('All videos', ctx.href('/library'), { kind: 'quiet', size: 'sm', icon: 'grid', data: { vsLink: '' } }))),
    h('div', { class: 'vs-grid' }, recent.map((x) => takeTile(ctx, x, { selected: x.id === j?.id, onOpen: (y) => { selected = y.id; drawStage(); monitorBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }))));
  }
  function notifyButton() {
    if (!('Notification' in window) || Notification.permission !== 'default' || !ctx.jobs.all().some(isMaking)) return null;
    const b = btn('Notify me', { kind: 'quiet', size: 'sm', icon: 'clock' });
    b.addEventListener('click', async () => { try { await Notification.requestPermission(); } catch { /* ignore */ } drawStage(); });
    return b;
  }

  function refresh() {
    fit(); save();
    drawTools(); drawModel(); drawAttach(); drawPrompt(); drawTags(); drawSettings(); drawGo();
  }
  ctx.on('info', () => { fit(); drawModel(); drawSettings(); drawGo(); });
  ctx.on('me', () => { drawGo(); drawStage(); });
  ctx.on('wallet', drawStage);
  ctx.on('jobs', () => { drawStage(); if (S.tool === 'extend' || S.tool === 'upscale') drawAttach(); drawGo(); });
  ctx.on('hevc', () => { if (!S.resTouched && S.model === 'seedance' && ctx.hevc === true && S.res === '1080p') { S.res = '4k'; } refresh(); });
  ctx.every(() => tickTimers(stage), 1000);
  refresh();
  drawStage();
  // leaving Create: the previews of what's attached are let go (coming back shows them as attached, without a preview)
  return () => { for (const a of [...S.images, ...S.videos, ...S.audios, ...(S.upload ? [S.upload] : [])]) if (a.preview) { URL.revokeObjectURL(a.preview); a.preview = null; } };
}
