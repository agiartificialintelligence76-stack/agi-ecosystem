// AGI Studio, the video studio (2026-11-29): Create. The shot on the left (its tool, its model, what's attached, its words, its
// size, length and shape, and the Generate button with its price on it, always in view), the monitor on the right (the video
// picked, big) with your takes under it. On a phone: the shot first, the Generate bar fixed at the bottom, the monitor and
// takes below. The shot being set up is kept in this tab (sessionStorage), uploads and all: a reload or another page keeps it.
import { h, add, put, $, icon, btn, linkBtn, dialog, toast, say } from '../ui.js';
import {
  MODELS, MODEL_GROUPS, modelsIn, ROUTES, RES, RES_ORDER, RATIOS, TOOLS, TOOL_ORDER, UPSCALE, UPLOADS, PROMPT, MAX_REFS, EDIT, pickRoute,
  modelSpan, secondsAt, snapSeconds, fromRate, toolLead, missingTags, upscaleUsd, toCredits, usdText, editModels,
} from '../catalog.js';
import { modelName, resLabel, creditsText, usd, errorText, settingsNo, PROMPT_HINTS, SHOT_PHRASES, num, clock } from '../words.js';
import { uploadFile, uploadLink, kindOf } from '../uploads.js';
import { posterUrl, frameUrl, canExtend, ensureFrame } from '../media.js';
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

// (2026-11-30) References takes pictures, clips and sounds together (Edit: pictures and sounds; its clip is @video1), as many
// of each as the model does
const KINDS = [
  { kind: 'image', list: 'images', key: 'img', label: 'Pictures', one: 'Picture', tag: 'image' },
  { kind: 'video', list: 'videos', key: 'vid', label: 'Clips', one: 'Clip', tag: 'video' },
  { kind: 'audio', list: 'audios', key: 'aud', label: 'Sounds', one: 'Sound', tag: 'audio' },
];
const KEY = { image: 'img', video: 'vid', audio: 'aud' };
const EDIT_MODEL = 'seedance-flash';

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
  if (S.tool === 'edit' && !editModels().includes(S.model)) S.model = EDIT_MODEL;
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
    const was = S.tool;
    S.tool = id;
    if (!['extend', 'upscale', 'edit'].includes(id)) S.from = null;
    if (S.from && !pickSource(S.from, id)) S.from = null;
    // an uploaded clip to upscale or edit stays only while it fits (Edit: 4 to 30 s)
    if (S.upload && (!['upscale', 'edit'].includes(id) || (id === 'edit' && !editLength(S.upload.seconds) && S.upload.state === 'ok'))) S.upload = null;
    if (id === 'edit' && !editModels().includes(S.model)) S.model = EDIT_MODEL;
    // what the new tool doesn't show is let go (References keeps everything: it takes every kind)
    if (SLOTS[id]) {
      const keepN = { image: SLOTS[id].filter((s) => s.kind === 'image').length, video: SLOTS[id].filter((s) => s.kind === 'video').length, audio: SLOTS[id].filter((s) => s.kind === 'audio').length };
      for (const k of KINDS) for (const a of S[k.list].slice(keepN[k.kind])) letGo(a);
      S.images = S.images.slice(0, keepN.image); S.videos = S.videos.slice(0, keepN.video); S.audios = S.audios.slice(0, keepN.audio);
    } else if (id === 'text' || id === 'extend' || id === 'upscale') {
      for (const a of [...S.videos, ...S.audios, ...(id === 'text' || id === 'upscale' ? S.images : [])]) letGo(a);
      S.videos = []; S.audios = []; if (id === 'text' || id === 'upscale') S.images = [];
    } else if (id === 'edit') { for (const a of S.videos) letGo(a); S.videos = []; }
    if (was === 'upscale' || id === 'upscale') S.draft = false;
    refresh();
  }
  // an attachment let go: its preview freed (a file still uploading finishes, unused)
  function letGo(a) { if (a?.preview?.startsWith?.('blob:')) URL.revokeObjectURL(a.preview); if (a) a.gone = true; }
  const editLength = (secs) => Number(secs) >= EDIT.minSeconds - 0.25 && Number(secs) <= EDIT.maxSeconds + 0.5;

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
    put(modelBox, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Model' }),
      S.tool === 'edit' ? h('span', { class: 'vs-hint', text: 'The Seedance official models edit clips' }) : null), pick);
  }
  function chooseModel() {
    const editing = S.tool === 'edit';
    const d = dialog({ title: editing ? 'Pick a model to edit with' : 'Pick a model', sub: editing ? 'These models edit clips. You pay for your clip going in and the new one coming out, at cost.' : 'Every model is sold at cost, pay as you go. Prices are a second, at the size you pick.', size: 'md' });
    // in their groups: Seedance 2.5 at our price, the Seedance official models, the rest (Edit: only the models that edit)
    for (const g of MODEL_GROUPS) {
      const ids = modelsIn(g.id).filter((id) => !editing || editModels().includes(id));
      if (!ids.length) continue;
      const list = h('div', { class: 'vs-model-list', attrs: { role: 'radiogroup', 'aria-label': g.name } });
      for (const id of ids) {
        const m = MODELS[id];
        const span = modelSpan(id, { down: ctx.down() });
        const token = m.routes.every((x) => ROUTES[x].per === 'token');
        const rates = span.res.map((r) => {
          const allClip = m.routes.filter((x) => ROUTES[x].res.includes(r)).every((x) => ROUTES[x].per === 'clip');
          return allClip ? `${RES[r].label} ${usdText(Math.min(...m.routes.filter((x) => ROUTES[x].res.includes(r)).map((x) => ROUTES[x].rate[r])), 2)} a clip` : `${RES[r].label} ${token ? '≈ ' : ''}${usdText(fromRate(id, r, S.seconds))}/s`;
        });
        const o = h('button', { type: 'button', class: 'vs-model-opt', attrs: { role: 'radio', 'aria-checked': String(id === S.model) } },
          h('strong', {}, m.name, h('span', { class: `vs-badge${m.hot ? ' vs-badge-hot' : ''}`, text: m.badge })),
          h('span', { class: 'vs-num vs-small', text: span.busy ? 'Busy right now' : `${span.min}–${span.max} s` }),
          h('p', { text: m.about }), h('p', { class: 'vs-num', text: rates.join(', ') }));
        o.addEventListener('click', () => { setModel(id); d.close(); });
        add(list, o);
      }
      add(d.body, h('section', { class: 'vs-model-group', dataset: { group: g.id } },
        h('p', { class: 'vs-model-group-head' }, h('span', { class: 'vs-model-group-name', text: g.name }), h('span', { text: g.line })), list));
    }
  }
  function setModel(id) {
    S.model = id;
    if (S.tool === 'upscale') S.tool = 'text';
    if (S.tool === 'edit' && !editModels().includes(id)) S.tool = 'refs';
    if (id !== 'seedance-pro') S.draft = false;
    fit();
    refresh();
  }
  // the shot kept within what the model can do: its sizes, lengths and shapes
  function fit() {
    if (S.tool === 'upscale') return;
    if (S.tool === 'edit') S.draft = false;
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
  const ready = async () => (await ctx.requireAdult()) && (await ctx.requireWallet()) && (await askConsent());
  const listOf = (kind) => (kind === 'image' ? S.images : kind === 'video' ? S.videos : S.audios);
  // where a clip goes in Upscale and Edit: the one they start from
  const toSource = (kind) => kind === 'video' && (S.tool === 'upscale' || S.tool === 'edit');
  // how many of a kind this tool takes with this model (References and Edit: what the model takes; the others: their slots)
  function capacity(kind) {
    if (toSource(kind)) return 1;
    if (S.tool === 'refs' || S.tool === 'edit') {
      if (S.tool === 'edit' && kind === 'video') return 0;
      return Math.min(modelSpan(S.model, { down: ctx.down() })[KEY[kind]], MAX_REFS[KEY[kind]]);
    }
    return (SLOTS[S.tool] || []).filter((x) => x.kind === kind).length;
  }

  // the uploads, one at a time at first (the first may ask the human check), then two at once
  const queue = [];
  let running = 0, warmed = false;
  function pump() {
    while (queue.length && running < (warmed ? 2 : 1)) {
      const job = queue.shift();
      running++;
      job().catch(() => {}).finally(() => { running--; warmed = true; pump(); });
    }
  }
  const blankOf = (kind, name, preview = null) => ({ key: ++keySeq, id: null, kind, name, state: 'up', note: 'Waiting', progress: 0.02, preview, seconds: null });
  async function runUpload(a, source) {
    if (a.gone) return;
    a.note = 'Preparing'; paintSlot(a);
    const onStep = (p, words) => { a.progress = p; a.note = words; paintSlot(a); };
    const r = typeof source === 'string'
      ? await uploadLink(source, a.kind, { act: ctx.act, human: humanBox, onStep })
      : await uploadFile(source, { act: ctx.act, human: humanBox, onStep });
    if (a.gone) return;
    if (r.ok) Object.assign(a, { id: r.id, state: 'ok', note: '', seconds: r.seconds, progress: 1, preview: a.preview || r.preview || null });
    else Object.assign(a, { state: 'bad', note: errorText(r.data, { kind: a.kind }) });
    if (!r.ok) toast(a.note, 'bad', { ms: 8000 });
    // a link that didn't work goes back in its field, to fix (nothing of it is attached)
    if (!r.ok && typeof source === 'string') {
      const key = a === S.upload ? 'source' : a.kind;
      links[key] = { open: true, text: source };
      if (S.upload === a) S.upload = null;
      for (const k of ['images', 'videos', 'audios']) S[k] = S[k].filter((x) => x !== a);
    }
    save(); drawAttach(); drawTags(); drawSettings(); drawGo();
  }
  // files attached (dropped, picked or pasted: one or many). kind: only that kind; at: the slot the first one goes in
  async function attachMany(files, kind = null, at = null) {
    const picked = [];
    let wrong = 0;
    for (const f of files) {
      const k = kindOf(f);
      if (!k || (kind && k !== kind)) wrong++;
      else picked.push({ f, k });
    }
    if (wrong) toast(errorText({ error: 'type' }), 'bad');
    if (!picked.length || !(await ready())) return;
    const over = { image: 0, video: 0, audio: 0 };
    let sourced = false;
    for (const { f, k } of picked) {
      if (toSource(k) && sourced) { over[k]++; continue; }
      const a = blankOf(k, f.name, k === 'audio' ? null : URL.createObjectURL(f));
      if (toSource(k)) {
        sourced = true;
        letGo(S.upload);
        S.upload = a;
        S.from = null;
      } else {
        const list = listOf(k);
        if (at !== null && at < list.length) { letGo(list[at]); list.splice(at, 1, a); at = null; }
        else if (list.length < capacity(k)) list.push(a);
        else { over[k]++; letGo(a); continue; }
      }
      queue.push(() => runUpload(a, f));
    }
    for (const k of KINDS) if (over[k.kind]) toast(fullText(k), 'bad');
    pump();
    save(); drawAttach(); drawTags(); drawGo();
  }
  const attach = (file, kind, at = null) => attachMany([file], kind, at);
  // a link instead of a file: our server fetches it (public https only), then it's checked like an upload
  async function attachLink(url, kind) {
    const text = String(url || '').trim();
    if (!/^https:\/\/[^\s]+$/i.test(text) || text.length > 2048) { toast(errorText({ error: 'link' }), 'bad'); return false; }
    if (!toSource(kind) && listOf(kind).length >= capacity(kind)) { toast(fullText(KINDS.find((k) => k.kind === kind)), 'bad'); return false; }
    if (!(await ready())) return false;
    let name = text;
    try { const u = new URL(text); name = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname); } catch { /* as typed */ }
    const a = blankOf(kind, name.slice(0, 80));
    a.note = 'Fetching';
    if (toSource(kind)) { letGo(S.upload); S.upload = a; S.from = null; }
    else listOf(kind).push(a);
    queue.push(() => runUpload(a, text));
    pump();
    save(); drawAttach(); drawTags(); drawGo();
    return true;
  }
  const fullText = (k) => `${MODELS[S.model]?.name || 'This model'} takes ${num(capacity(k.kind))} ${k.label.toLowerCase()} at most${S.tool === 'refs' || S.tool === 'edit' ? '' : ' with this tool: use References for more'}.`;
  function detach(a) {
    letGo(a);
    if (S.upload === a) S.upload = null;
    for (const k of ['images', 'videos', 'audios']) S[k] = S[k].filter((x) => x !== a);
    save(); drawAttach(); drawTags(); drawSettings(); drawGo();
  }
  const pickFiles = (accept, many = false) => new Promise((resolve) => {
    const input = h('input', { type: 'file', attrs: { accept, ...(many ? { multiple: '' } : {}) } });
    input.addEventListener('change', () => resolve([...(input.files || [])]));
    input.click();
  });
  const ACCEPT = { image: 'image/jpeg,image/png,image/webp', video: 'video/mp4,video/quicktime,video/webm', audio: 'audio/*,.mp3,.wav,.m4a,.ogg' };
  function slotEl({ kind, label, a = null, tag = null, at = null, many = false }) {
    const slot = h('div', { class: 'vs-slot', dataset: { filled: a ? '1' : '0' } });
    if (!a) {
      add(slot, icon(many ? 'plus' : kind === 'image' ? 'image' : kind === 'video' ? 'film' : 'wave', { size: 22 }), h('span', { text: label }));
      slot.setAttribute('role', 'button');
      slot.tabIndex = 0;
      slot.setAttribute('aria-label', `${label} (${UPLOADS[kind].label.toLowerCase()}${many ? ', one or more' : ''})`);
      const open = async () => { const fs = await pickFiles(ACCEPT[kind], many); if (fs.length) attachMany(many ? fs : fs.slice(0, 1), kind, at); };
      slot.addEventListener('click', open);
      slot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      dropOn(slot, kind, at);
      return slot;
    }
    if (a.kind === 'image') add(slot, a.preview ? h('img', { src: a.preview, alt: a.name }) : h('div', { class: 'vs-slot-audio' }, icon('image'), h('span', { class: 'vs-slot-name', text: a.state === 'ok' ? 'Attached' : a.name || 'Picture' })));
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
      e.stopPropagation();
      delete el.dataset.drag;
      const files = [...(e.dataTransfer?.files || [])];
      if (files.length) attachMany(at === null ? files : files.slice(0, 1), kind, at);
    });
  }
  // the tag an attachment has in the prompt: its place among those of its kind sent (Extend's own frame is @image1; the clip
  // Edit changes is @video1)
  const tagFor = (kind, i) => `@${kind}${i + 1 + (kind === 'image' && S.tool === 'extend' ? 1 : 0) + (kind === 'video' && S.tool === 'edit' ? 1 : 0)}`;
  const field = (label, hint, ...kids) => h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: label }), hint ? h('span', { class: 'vs-hint', text: hint }) : null), ...kids);
  // "Paste a link": a field under a kind's slots (open or not, and what's typed in it, kept while the area is drawn again: an
  // upload finishing mustn't take it away)
  const links = {};
  function linkRow(kind, { label = 'Paste a link', key = kind } = {}) {
    const st = (links[key] ??= { open: false, text: '' });
    const what = kind === 'image' ? 'picture' : kind === 'video' ? 'clip' : 'sound';
    const input = h('input', { type: 'url', dataset: { linkKey: key }, attrs: { inputmode: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://', 'aria-label': `Link to a ${what}` } });
    input.value = st.text;
    input.addEventListener('input', () => { st.text = input.value; });
    const go = btn('Add', { size: 'sm' });
    go.type = 'submit';
    const form = h('form', { class: 'vs-linkrow', hidden: !st.open }, input, go);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await attachLink(input.value, kind)) { st.text = ''; st.open = false; drawAttach(); }
    });
    const open = h('button', { type: 'button', class: 'vs-link-btn', attrs: { 'aria-expanded': String(st.open) } }, icon('link', { size: 14 }), h('span', { text: label }));
    open.addEventListener('click', () => { st.open = !st.open; form.hidden = !st.open; open.setAttribute('aria-expanded', String(st.open)); if (st.open) input.focus(); });
    return { open, form };
  }
  // References (and Edit's pictures and sounds): each kind with its count, its slots and its link field
  function refsField(kinds) {
    const name = MODELS[S.model]?.name || 'This model';
    const sections = [];
    const none = [];
    for (const k of KINDS.filter((x) => kinds.includes(x.kind))) {
      const most = capacity(k.kind);
      const list = listOf(k.kind);
      if (!most && !list.length) { none.push(k.label.toLowerCase()); continue; }
      const secs = list.reduce((t, a) => t + (a.state === 'ok' ? Math.ceil(a.seconds || 0) : 0), 0);
      const max = k.kind === 'video' ? MAX_REFS.vidSeconds : MAX_REFS.audSeconds;
      const count = h('span', { class: 'vs-hint vs-num', dataset: { over: list.length > most || (k.kind !== 'image' && secs > max) ? '1' : '0' },
        text: `${list.length} of ${most}${k.kind !== 'image' && list.length ? `, ${secs} of ${max} s` : ''}` });
      const slots = h('div', { class: 'vs-slots' }, list.map((a, i) => slotEl({ kind: k.kind, label: `${k.one} ${i + 1}`, a, tag: tagFor(k.kind, i) })));
      if (list.length < most) add(slots, slotEl({ kind: k.kind, label: list.length ? 'Add more' : `Add ${k.label.toLowerCase()}`, many: true }));
      const { open, form } = list.length < most ? linkRow(k.kind) : { open: null, form: null };
      sections.push(h('div', { class: 'vs-refs-kind', dataset: { kind: k.kind } },
        h('div', { class: 'vs-refs-head' }, h('span', { class: 'vs-refs-name', text: k.label }), count, open), slots, form));
    }
    const hint = S.tool === 'edit'
      ? 'Your clip is @video1. Tap a tag to put it in your prompt.'
      : 'Tap a tag to put it in your prompt. Drop files anywhere here, or paste a picture.';
    const box = field(S.tool === 'edit' ? 'Pictures and sounds' : 'References', S.tool === 'edit' ? 'Optional' : `What ${name} takes`, ...sections,
      none.length ? h('p', { class: 'vs-hint', text: `${name} takes no ${none.join(' or ')}.` }) : null,
      h('p', { class: 'vs-hint', text: hint }));
    box.classList.add('vs-refs');
    dropOn(box, null, null);
    return box;
  }
  function drawAttach() {
    // a link being typed keeps its focus and its caret when the area is drawn again
    const a = document.activeElement;
    const typing = a?.dataset?.linkKey && attachBox.contains(a) ? { key: a.dataset.linkKey, from: a.selectionStart, to: a.selectionEnd } : null;
    drawAttachNow();
    if (typing) {
      const again = attachBox.querySelector(`input[data-link-key="${typing.key}"]`);
      if (again) { again.focus(); try { again.setSelectionRange(typing.from, typing.to); } catch { /* not a text field */ } }
    }
  }
  function drawAttachNow() {
    if (S.tool === 'text') { put(attachBox); return; }
    if (S.tool === 'extend' || S.tool === 'upscale') { put(attachBox, sourceField()); return; }
    if (S.tool === 'edit') { put(attachBox, sourceField(), refsField(['image', 'audio'])); return; }
    if (S.tool === 'refs') { put(attachBox, refsField(['image', 'video', 'audio'])); return; }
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
  // Extend, Upscale and Edit start from one of your videos (or, for Upscale and Edit, a clip you upload or link)
  function pickSource(id, tool) {
    const j = ctx.jobs.get(id);
    if (!j || j.status !== 'done') return null;
    if (tool === 'extend' && !canExtend(j)) return null;
    if (tool === 'upscale' && (j.res === '4k' || !(Number(j.bytes) <= 95_000_000))) return null;
    if (tool === 'edit' && (!editLength(j.seconds) || !(Number(j.bytes) <= 95_000_000))) return null;
    if (!['extend', 'upscale', 'edit'].includes(tool)) return null;
    return j;
  }
  const SOURCE = {
    extend: { label: 'Continue from', hint: 'Its last frame starts the new shot', title: 'Continue which video?', none: 'None of your finished videos can be continued yet.' },
    upscale: { label: 'Video to upscale', hint: 'Up to 60 seconds', title: 'Upscale which video?', none: 'You have no finished video under 4K yet.' },
    edit: { label: 'Video to edit', hint: '4 to 30 s: it keeps its length and shape', title: 'Edit which video?', none: 'None of your finished videos is 4 to 30 seconds long yet.' },
  };
  function sourceField() {
    const tool = S.tool;
    const j = S.from ? pickSource(S.from, tool) : null;
    const box = field(SOURCE[tool].label, SOURCE[tool].hint);
    if (j) {
      if (tool === 'extend' && !j.frame) ensureFrame(ctx, j.id).then((ok) => { if (ok && ctx.alive()) drawAttach(); });
      add(box, h('div', { class: 'vs-source' }, h('img', { src: tool === 'extend' && j.frame ? frameUrl(j.id) : posterUrl(j.id), alt: '' }),
        h('div', {}, h('p', { text: j.prompt ? j.prompt.slice(0, 90) : 'Your video' }), h('p', { class: 'vs-hint vs-num', text: `${modelName(j.model)}, ${resLabel(j.res)}, ${clock(j.seconds)}` })),
      ));
    } else if (tool !== 'extend' && S.upload) {
      add(box, h('div', { class: 'vs-slots' }, slotEl({ kind: 'video', label: 'Your clip', a: S.upload, tag: tool === 'edit' && S.upload.state === 'ok' ? '@video1' : null })));
    }
    const choose = btn(j || (tool !== 'extend' && S.upload) ? 'Change' : 'Pick one of your videos', { size: 'sm', icon: 'grid' });
    choose.addEventListener('click', () => chooseSource(tool));
    const row = h('div', { class: 'vs-actions' }, choose);
    let form = null;
    if (tool !== 'extend') {
      const up = btn('Upload a clip', { size: 'sm', icon: 'upload' });
      up.addEventListener('click', async () => { const fs = await pickFiles(ACCEPT.video); if (fs[0]) attach(fs[0], 'video'); });
      const link = linkRow('video', { label: 'Paste a link', key: 'source' });
      add(row, up, link.open);
      form = link.form;
      dropOn(box, 'video', null);
    }
    add(box, h('div', { class: 'vs-field' }, row), form);
    return box;
  }
  function chooseSource(tool) {
    const list = ctx.jobs.all().filter((j) => pickSource(j.id, tool));
    const d = dialog({ title: SOURCE[tool].title, size: 'lg' });
    if (!list.length) {
      add(d.body, h('p', { class: 'vs-muted', text: SOURCE[tool].none }));
      return;
    }
    const grid = h('div', { class: 'vs-grid' }, list.slice(0, 24).map((j) => takeTile(ctx, j, { onOpen: () => { S.from = j.id; letGo(S.upload); S.upload = null; if (tool === 'extend' && j.ratio) S.ratio = j.ratio; d.close(); refresh(); } })));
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
    if (S.tool === 'edit' && (S.from ? pickSource(S.from, 'edit') : S.upload?.state === 'ok')) tags.unshift('@video1');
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
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length) return;
    e.preventDefault();
    takeFiles(files);
  });
  // files dropped on the prompt or pasted: where this tool takes them, else in References (which takes every kind)
  function takeFiles(files) {
    const kinds = new Set(files.map(kindOf).filter(Boolean));
    const fits = (k) => toSource(k) || capacity(k) > 0;
    if (!kinds.size) { toast(errorText({ error: 'type' }), 'bad'); return; }
    if (![...kinds].every(fits) || S.tool === 'text' || S.tool === 'extend') setTool('refs');
    attachMany(files);
  }
  // (2026-11-30) a picture pasted anywhere on Create is attached (text pasted into a box stays text)
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (!files.length) return;
    const t = e.target;
    if ((t?.tagName === 'TEXTAREA' || t?.tagName === 'INPUT') && e.clipboardData.types?.includes('text/plain')) return;
    e.preventDefault();
    takeFiles(files);
  };
  document.addEventListener('paste', onPaste);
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
      const seg = h('div', { class: 'vs-seg', attrs: { role: 'radiogroup', 'aria-label': 'Resolution' } }, UPSCALE.res.map((r) => {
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
    if (S.tool === 'edit') {
      const secs = editSeconds();
      const seg = h('div', { class: 'vs-seg', attrs: { role: 'radiogroup', 'aria-label': 'Resolution' } }, span.res.map((r) => {
        // with its clip: what the whole edit costs at that size; before: about what a second of clip costs (in and out)
        const one = pickRoute(S.model, { ...shotQuery(), res: r, seconds: secs || 5, vidSeconds: secs || 5 }, { down });
        const b = h('button', { type: 'button', attrs: { role: 'radio', 'aria-checked': String(S.res === r) } },
          h('span', { text: RES[r].label }), h('small', { text: !one.route ? '–' : secs ? usdText(toCredits(one.usd) / 100, 2) : `≈ ${usdText(one.usd / 5, 3)}/s` }));
        b.addEventListener('click', () => { S.res = r; S.resTouched = true; save(); drawSettings(); drawGo(); });
        return b;
      }));
      put(settingsBox, h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Resolution' }),
        S.res === '4k' ? h('span', { class: 'vs-hint', text: ctx.hevc === false ? 'H.265: plays after download here' : 'H.265 (HEVC)' }) : null), seg,
      h('p', { class: 'vs-hint', text: secs ? `${clock(secs)} long, in your clip's shape. You pay for ${secs} s going in and ${secs} s coming out.` : 'Its length and shape come from your clip.' })));
      return;
    }
    // its sizes, each with its price a second (or a flat price)
    const seg = h('div', { class: 'vs-seg', attrs: { role: 'radiogroup', 'aria-label': 'Resolution' } }, span.res.map((r) => {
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
    const shapes = h('div', { class: 'vs-shapes', attrs: { role: 'radiogroup', 'aria-label': 'Aspect ratio' } }, Object.entries(RATIOS).map(([k, r]) => {
      const big = 30, w = r.w >= r.h ? big : Math.round((big * r.w) / r.h), hgt = r.h >= r.w ? big : Math.round((big * r.h) / r.w);
      const glyph = h('i');
      glyph.style.width = `${w}px`;
      glyph.style.height = `${Math.max(10, hgt)}px`;
      const b = h('button', { type: 'button', class: 'vs-shape', attrs: { role: 'radio', 'aria-checked': String(S.ratio === k), 'aria-label': `${r.label}, ${k}`, disabled: span.ratios.includes(k) ? null : true, title: `${r.label}, ${k}` } }, glyph, h('span', { text: k }));
      b.addEventListener('click', () => { S.ratio = k; save(); drawSettings(); drawGo(); });
      return b;
    }));
    const fields = [
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Resolution' }),
        S.res === '4k' ? h('span', { class: 'vs-hint', text: ctx.hevc === false ? 'H.265: plays after download here' : 'H.265 (HEVC)' }) : null), seg),
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', attrs: { for: 'vs-len' }, text: 'Length' }),
        h('span', { class: 'vs-hint vs-num', text: sec.steps ? sec.steps.map((x) => `${x}s`).join(', ') : `${sec.min} to ${sec.max} s` })),
      h('div', { class: 'vs-length' }, range, out)),
      h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'Aspect ratio' }), h('span', { class: 'vs-hint', text: RATIOS[S.ratio]?.label || '' })), shapes),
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
  // the clip Edit changes: its seconds (yours, or your upload), or null
  function editSeconds() {
    const j = S.from ? pickSource(S.from, 'edit') : null;
    const secs = j ? Number(j.seconds) : S.upload?.state === 'ok' ? Number(S.upload.seconds) : null;
    return secs && editLength(secs) ? Math.min(EDIT.maxSeconds, Math.max(EDIT.minSeconds, Math.ceil(secs - 0.25))) : null;
  }
  function shotQuery() {
    const ok = (list) => list.filter((a) => a.state === 'ok');
    const imgs = ok(S.images), vids = ok(S.videos), auds = ok(S.audios);
    if (S.tool === 'edit') {
      const secs = editSeconds() || 0;
      const j = S.from ? pickSource(S.from, 'edit') : null;
      return { res: S.res, seconds: secs, ratio: (j && RATIOS[j.ratio] ? j.ratio : '16:9'), img: imgs.length, vid: 1, aud: auds.length, vidSeconds: secs, promptLength: ta.value.trim().length, draft: false, edit: true };
    }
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
    if (S.tool === 'edit') {
      if (!(S.from && pickSource(S.from, 'edit')) && !(S.upload?.state === 'ok')) return { soft: true, text: 'Pick one of your videos to edit, or upload a clip.' };
      if (!editSeconds()) return { text: errorText({ error: 'edit_length' }) };
    }
    for (const s of SLOTS[S.tool] || []) {
      const n = (SLOTS[S.tool].filter((x) => x.kind === s.kind).indexOf(s));
      if (s.need && !(listOf(s.kind)[n]?.state === 'ok')) return { soft: true, text: `Add the ${s.label.toLowerCase()}.` };
    }
    if (S.tool === 'refs' && !S.images.length && !S.videos.length && !S.audios.length) return { soft: true, text: 'Add a picture, a clip or a sound.' };
    const tooLong = (list) => list.reduce((t, a) => t + (a.state === 'ok' ? Math.ceil(a.seconds || 0) : 0), 0);
    if (tooLong(S.videos) > MAX_REFS.vidSeconds || tooLong(S.audios) > MAX_REFS.audSeconds) return { text: errorText({ error: 'refs_long' }) };
    const words = ta.value.trim();
    if ([...words].length < PROMPT.MIN) return { soft: true, text: 'Describe the shot.' };
    if ([...words].length > routePrompt()) return { text: settingsNo('prompt') };
    const counts = { img: shotQuery().img, vid: S.videos.length + (S.tool === 'edit' ? 1 : 0), aud: S.audios.length };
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
    if (S.tool === 'edit' && !editSeconds()) return null;
    const p = pickRoute(S.model, shotQuery(), { down: ctx.down() });
    if (!p.route) return { why: p.why };
    if (S.tool === 'edit') return { ...p, what: `to edit ${editSeconds()} s in ${RES[S.res].label}` };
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
      : S.tool === 'edit' ? {
        tool: 'edit', model: S.model, prompt: ta.value.trim(), res: S.res,
        images: S.images.filter((a) => a.state === 'ok').map((a) => a.id), audios: S.audios.filter((a) => a.state === 'ok').map((a) => a.id),
        ...(S.from && pickSource(S.from, 'edit') ? { from: S.from } : { upload: S.upload.id }),
      } : {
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
      onUpscale: (x) => { S.from = x.id; letGo(S.upload); S.upload = null; S.tool = 'upscale'; refresh(); },
      onEdit: (x) => {
        S.from = x.id; letGo(S.upload); S.upload = null;
        if (S.tool !== 'edit') setTool('edit'); else refresh();
        panel.querySelector('.vs-panel-scroll')?.scrollTo({ top: 0 });
        ta.focus();
      },
      onSettings: (x) => {
        Object.assign(S, { tool: x.tool === 'upscale' ? 'text' : x.tool, model: MODELS[x.model] ? x.model : S.model, res: x.res, seconds: x.tool === 'edit' ? S.seconds : x.seconds, ratio: x.ratio || '16:9', draft: x.draft });
        if (x.tool === 'edit') { S.from = x.from && pickSource(x.from, 'edit') ? x.from : null; letGo(S.upload); S.upload = null; S.videos = []; }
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
  return () => {
    document.removeEventListener('paste', onPaste);
    for (const a of [...S.images, ...S.videos, ...S.audios, ...(S.upload ? [S.upload] : [])]) if (a.preview?.startsWith?.('blob:')) { URL.revokeObjectURL(a.preview); a.preview = null; }
  };
}
