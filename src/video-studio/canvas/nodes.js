// AGI Studio's Canvas (2026-12-01): each node as a card on the board. A view is built once and updated in place (a prompt being
// typed is never redrawn under its caret); board.js places it, wires it and saves it. Every card: its head (drag it), its body,
// and its output (a dot on its right: drag it onto a shot, or tap it to wire it with a tap on the shot).
import { h, add, put, icon, btn } from '../ui.js';
import { MODELS, MODEL_GROUPS, modelsIn, TOOLS, TOOL_ORDER, RATIOS, RES, UPSCALE, fromRate, usdText, editModels } from '../catalog.js';
import { creditsText, usd, failText, clock, resLabel, PROMPT_HINTS } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { OUT, portsOf, takeOf, BOARD } from './doc.js';
import { inputsOf, choicesFor } from './shot.js';
import { openTheater } from './player.js';

const MAKING = new Set(['queued', 'making', 'saving']);
// what an empty input asks for
const EMPTY_PORT = (tool, p) => ({
  first: 'Add a picture', last: 'Add a picture',
  refs: tool === 'edit' ? 'Pictures, sounds, characters (optional)' : tool === 'extend' ? 'Characters, pictures, videos (optional)' : 'Pictures, videos, sounds, characters',
  copy: 'Add a video', who: 'A picture or a character (optional)', sound: 'Add a sound', words: 'Add a note (optional)',
  anchor: 'Match look of Shot 1 (optional)',
  source: tool === 'extend' ? 'Wire a shot in' : 'Wire a shot or a video in',
})[p.id] || 'Add one';
const TYPE_ICON = { note: 'note', picture: 'image', clip: 'film', sound: 'wave', character: 'user', video: 'sparkle', group: 'frame' };
const TYPE_NAME = { note: 'Note', picture: 'Picture', clip: 'Video', sound: 'Sound', character: 'Character', video: 'Shot', group: 'Group' };
export const titleOf = (n) => (n.type === 'video' ? n.title || 'Shot' : n.type === 'character' ? n.name || 'Character' : n.type === 'note' ? n.title || 'Note' : n.type === 'group' ? n.title || 'Scene' : n.title || n.name || TYPE_NAME[n.type]);

// ---------- the parts every card has ----------
function head(api, n, extra = []) {
  const name = h('span', { class: 'cv-name', text: titleOf(n) });
  const more = h('button', { type: 'button', class: 'cv-more', attrs: { 'aria-label': `More for ${titleOf(n)}`, title: 'More' } }, icon('dots', { size: 18 }));
  more.addEventListener('click', (e) => { e.stopPropagation(); api.nodeMenu(n.id, more); });
  const el = h('div', { class: 'cv-head', dataset: { drag: '1' } }, h('span', { class: 'cv-ic' }, icon(TYPE_ICON[n.type], { size: 16 })), name, ...extra, more);
  el.addEventListener('dblclick', (e) => { if (e.target === name || e.target === el) api.rename(n.id); });
  return { el, name };
}
function outPort(api, n) {
  const kind = OUT[n.type];
  if (!kind) return null;
  const b = h('button', { type: 'button', class: 'cv-out', dataset: { kind, port: 'out' }, attrs: { 'aria-label': `Wire ${titleOf(n)} into a shot`, title: `Drag onto a shot, or tap, then tap the shot` } }, h('i'));
  b.addEventListener('pointerdown', (e) => api.startWire(e, n.id));
  b.addEventListener('click', (e) => { e.stopPropagation(); if (!api.justWired()) api.connectFrom(n.id); });
  return b;
}
// a file's preview, its upload's progress or why it was refused
function fileState(api, n) {
  const l = api.local(n.id);
  if (l && l.state === 'up') return { up: true, text: l.note || 'Uploading', progress: l.progress || 0.05 };
  if (l && l.state === 'bad') return { bad: true, text: l.note || 'Refused' };
  if (!n.up) return { bad: true, text: 'Not uploaded' };
  const f = api.file(n.up);
  if (!f) return { up: true, text: 'Checking', progress: 0.5 };
  if (f.state === 'gone') return { bad: true, text: 'Its file is gone (kept 14 days after this board last changed). Add it again.' };
  if (f.state === 'bad') return { bad: true, text: 'Refused by the safety check' };
  if (f.state === 'up') return { up: true, text: 'Being checked', progress: 0.6 };
  return { ok: true };
}
function overlay(st) {
  if (st.ok) return null;
  const bar = h('i');
  bar.style.width = `${Math.round((st.progress || 0) * 100)}%`;
  return h('div', { class: 'cv-file-state', dataset: { kind: st.bad ? 'bad' : '' } },
    st.bad ? icon('alert', { size: 16 }) : h('span', { class: 'vs-spin', attrs: { 'aria-hidden': 'true' } }), h('span', { text: st.text }),
    st.up ? h('span', { class: 'cv-file-bar' }, bar) : null);
}

// ---------- a view: { el, update(n), outEl, inEl(port) } ----------
export function nodeView(api, n) {
  if (n.type === 'video') return videoView(api, n);
  if (n.type === 'group') return groupView(api, n);
  const el = h('div', { class: 'cv-node', dataset: { type: n.type, id: n.id }, attrs: { role: 'group', 'aria-label': `${TYPE_NAME[n.type]}: ${titleOf(n)}` } });
  const { el: headEl, name } = head(api, n);
  const body = h('div', { class: 'cv-body' });
  const out = outPort(api, n);
  add(el, headEl, body, out);
  let key = '';
  const view = {
    el, outEl: out, inEl: () => null,
    update(m) {
      n = m;
      name.textContent = titleOf(n);
      el.setAttribute('aria-label', `${TYPE_NAME[n.type]}: ${titleOf(n)}`);
      const k = JSON.stringify([n, api.local(n.id)?.state, api.local(n.id)?.progress, n.up ? api.file(n.up)?.state : null, n.type === 'character' ? n.ups.map((u) => api.file(u)?.state) : null, api.localPics(n.id)?.length]);
      if (n.type === 'note') { noteBody(api, n, body, k !== key); key = k; return; }
      if (k === key) return;
      key = k;
      if (n.type === 'picture') put(body, mediaBox(api, n, 'picture'), h('p', { class: 'cv-file-name', text: n.name || 'Picture' }));
      else if (n.type === 'clip') put(body, mediaBox(api, n, 'clip'), h('p', { class: 'cv-file-name', text: `${n.name || 'Video'}${n.seconds ? ` · ${clock(n.seconds)}` : ''}` }));
      else if (n.type === 'sound') put(body, soundBox(api, n));
      else if (n.type === 'character') put(body, ...characterBody(api, n));
    },
  };
  view.update(n);
  return view;
}

function mediaBox(api, n, kind) {
  const box = h('div', { class: 'cv-media' });
  const st = fileState(api, n);
  const src = api.preview(n.id, n.up);
  if (src && kind === 'picture') add(box, h('img', { src, alt: n.name || 'Picture', draggable: false, decoding: 'async' }));
  if (src && kind === 'clip') {
    const v = h('video', { src, muted: true, playsInline: true, preload: 'metadata', loop: true, attrs: { 'aria-label': n.name || 'Video' } });
    v.defaultMuted = true;
    box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') v.play().catch(() => {}); });
    box.addEventListener('pointerleave', () => { v.pause(); });
    add(box, v, h('span', { class: 'cv-badge cv-badge-br', text: n.seconds ? clock(n.seconds) : 'Video' }));
  }
  if (!src) add(box, h('div', { class: 'cv-media-empty' }, icon(kind === 'clip' ? 'film' : 'image', { size: 28 })));
  add(box, overlay(st));
  return box;
}
function soundBox(api, n) {
  const st = fileState(api, n);
  const src = api.preview(n.id, n.up);
  const audio = src ? h('audio', { src, preload: 'none' }) : null;
  const play = h('button', { type: 'button', class: 'cv-play', attrs: { 'aria-label': `Play ${n.name || 'the sound'}`, disabled: src ? null : true } }, icon('play', { size: 18 }));
  if (audio) {
    play.addEventListener('click', (e) => {
      e.stopPropagation();
      if (audio.paused) { audio.play().catch(() => {}); play.dataset.on = '1'; } else { audio.pause(); delete play.dataset.on; }
    });
    audio.addEventListener('ended', () => { delete play.dataset.on; });
  }
  const bars = h('div', { class: 'cv-bars', attrs: { 'aria-hidden': 'true' } }, Array.from({ length: 22 }, (_, i) => {
    const b = h('i');
    b.style.height = `${28 + Math.round(60 * Math.abs(Math.sin((i + 1) * 1.7 + (n.id.charCodeAt(2) || 0))))}%`;
    return b;
  }));
  return h('div', {}, h('div', { class: 'cv-sound' }, play, bars, audio, overlay(st)),
    h('p', { class: 'cv-file-name', text: `${n.name || 'Sound'}${n.seconds ? ` · ${clock(n.seconds)}` : ''}` }));
}
function noteBody(api, n, body, redraw) {
  let ta = body.querySelector('textarea');
  if (!ta) {
    ta = h('textarea', { class: 'cv-note', attrs: { rows: '3', maxlength: String(BOARD.NOTE), placeholder: 'An idea, a place, a mood… Wire it into a shot: its words open the shot’s prompt.', 'aria-label': 'Note' } });
    ta.addEventListener('focus', () => api.typing(n.id));
    ta.addEventListener('input', () => { grow(ta); api.change(n.id, { text: ta.value }, { typing: true }); });
    ta.addEventListener('pointerdown', (e) => e.stopPropagation());
    put(body, ta);
  }
  if (document.activeElement !== ta && ta.value !== n.text) ta.value = n.text;
  if (redraw) grow(ta);
}
const grow = (ta, most = 320) => { ta.style.height = 'auto'; ta.style.height = `${Math.min(most, ta.scrollHeight + 2)}px`; };

// (2026-12-01; the owner: "theres no reference video???") a character's pictures, videos and sounds, its name (renamed, its @Name
// changes in every shot and note: board.js renameCharacter)
function characterBody(api, n) {
  const pics = h('div', { class: 'cv-pics' });
  const counts = { image: 0, video: 0, audio: 0 };
  for (const up of n.ups) {
    const st = api.file(up);
    const kind = st?.kind || 'image';
    counts[kind] = (counts[kind] || 0) + 1;
    const src = api.preview(null, up);
    let face;
    if (kind === 'video') {
      face = src ? h('video', { src, muted: true, playsInline: true, preload: 'metadata', attrs: { 'aria-hidden': 'true' } }) : icon('film', { size: 20 });
      if (face.tagName === 'VIDEO') face.defaultMuted = true;
    } else if (kind === 'audio') face = h('span', { class: 'cv-pic-sound' }, icon('wave', { size: 18 }));
    else face = src ? h('img', { src, alt: '', draggable: false }) : icon('user', { size: 20 });
    const label = kind === 'video' ? 'video' : kind === 'audio' ? 'voice' : 'picture';
    const tile = h('div', { class: 'cv-pic', dataset: { state: st?.state || 'ok', kind }, attrs: { title: `${label[0].toUpperCase()}${label.slice(1)}${st?.seconds ? `, ${clock(st.seconds)}` : ''}` } },
      face,
      kind !== 'image' ? h('span', { class: 'cv-pic-kind' }, icon(kind === 'video' ? 'film' : 'wave', { size: 11 }), st?.seconds ? h('span', { class: 'vs-num', text: clock(st.seconds) }) : null) : null,
      st?.state === 'gone' || st?.state === 'bad' ? h('span', { class: 'cv-pic-bad', attrs: { title: st.state === 'gone' ? 'Its file is gone: add it again' : 'Refused' } }, icon('alert', { size: 14 })) : null);
    const x = h('button', { type: 'button', class: 'cv-pic-x', attrs: { 'aria-label': `Remove this ${label}` } }, icon('close', { size: 12 }));
    x.addEventListener('click', (e) => { e.stopPropagation(); api.change(n.id, { ups: n.ups.filter((u) => u !== up) }); });
    add(tile, x);
    add(pics, tile);
  }
  for (const l of api.localPics(n.id) || []) {
    add(pics, h('div', { class: 'cv-pic', dataset: { state: l.state, kind: l.kind || 'image' } },
      l.preview && l.kind !== 'audio' ? (l.kind === 'video' ? h('video', { src: l.preview, muted: true, playsInline: true, preload: 'metadata', attrs: { 'aria-hidden': 'true' } }) : h('img', { src: l.preview, alt: '' })) : h('span', { class: 'cv-pic-sound' }, icon('wave', { size: 18 })),
      h('span', { class: 'cv-pic-up' }, l.state === 'bad' ? icon('alert', { size: 14 }) : h('span', { class: 'vs-spin' }))));
  }
  if (n.ups.length + (api.localPics(n.id)?.length || 0) < BOARD.CHAR_FILES) {
    const addPic = h('button', { type: 'button', class: 'cv-pic cv-pic-add', attrs: { 'aria-label': `Add pictures, videos or a voice of ${n.name || 'the character'}`, title: 'Add pictures, videos or a voice' } }, icon('plus', { size: 18 }));
    addPic.addEventListener('click', (e) => { e.stopPropagation(); api.addCharacterFiles(n.id); });
    add(pics, addPic);
  }
  const name = h('input', { class: 'cv-input', attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: 'Their name', 'aria-label': 'The character’s name', value: n.name } });
  name.value = n.name;
  name.addEventListener('pointerdown', (e) => e.stopPropagation());
  name.addEventListener('focus', () => api.typing(n.id));
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
  name.addEventListener('change', () => { if (!api.renameCharacter(n.id, name.value)) name.value = n.name; });
  const who = n.name || 'Name';
  const has = [counts.image ? `${counts.image} picture${counts.image === 1 ? '' : 's'}` : '', counts.video ? `${counts.video} video${counts.video === 1 ? '' : 's'}` : '', counts.audio ? 'a voice' : ''].filter(Boolean);
  return [name, pics,
    h('p', { class: 'cv-hint', text: n.ups.length
      ? `${has.join(', ')}: every shot it’s wired into gets them all, and @${who} in its words means them. Rename it and @${who} changes in every shot.`
      : `Add pictures of ${n.name || 'them'} (two or three is plenty), and a video or a voice if you have them. Only files that are yours to use.` })];
}

function groupView(api, n) {
  const el = h('div', { class: 'cv-group', dataset: { id: n.id, tone: n.tone }, attrs: { role: 'group', 'aria-label': `Group: ${titleOf(n)}` } });
  const { el: headEl, name } = head(api, n);
  headEl.classList.add('cv-group-head');
  const grip = h('span', { class: 'cv-grip', dataset: { resize: '1' }, attrs: { 'aria-hidden': 'true' } });
  add(el, headEl, grip);
  grip.addEventListener('pointerdown', (e) => api.startResize(e, n.id));
  const view = {
    el, outEl: null, inEl: () => null,
    update(m) { n = m; name.textContent = titleOf(n); el.dataset.tone = n.tone; el.style.width = `${n.w}px`; el.style.height = `${n.h}px`; },
  };
  view.update(n);
  return view;
}

// ---------- a shot ----------
function videoView(api, n) {
  const el = h('div', { class: 'cv-node cv-shot', dataset: { type: 'video', id: n.id }, attrs: { role: 'group', 'aria-label': `Shot: ${titleOf(n)}` } });
  const tool = h('select', { class: 'cv-tool', attrs: { 'aria-label': 'Tool' } }, TOOL_ORDER.map((id) => h('option', { value: id, text: TOOLS[id].short })));
  tool.addEventListener('pointerdown', (e) => e.stopPropagation());
  tool.addEventListener('change', () => api.setTool(n.id, tool.value));
  const { el: headEl, name } = head(api, n, [tool]);
  const ins = h('div', { class: 'cv-ins' });
  const mon = h('div', { class: 'cv-monitor' });
  const takesRow = h('div', { class: 'cv-takes' });
  const ta = h('textarea', { class: 'cv-prompt', attrs: { rows: '3', maxlength: '15000', 'aria-label': 'Prompt' } });
  ta.addEventListener('pointerdown', (e) => e.stopPropagation());
  ta.addEventListener('focus', () => api.typing(n.id));
  ta.addEventListener('input', () => { grow(ta, 240); api.change(n.id, { prompt: ta.value }, { typing: true }); });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go.click(); } });
  const tags = h('div', { class: 'cv-tags' });
  const words = h('div', { class: 'cv-words' }, ta, tags);
  const sets = h('div', { class: 'cv-sets' });
  const priceEl = h('div', { class: 'cv-price' });
  const go = btn('Generate', { kind: 'primary', size: 'sm', icon: 'sparkle' });
  go.addEventListener('click', (e) => { e.stopPropagation(); api.generate(n.id, go); });
  const why = h('p', { class: 'cv-why', attrs: { role: 'status' } });
  const out = outPort(api, n);
  add(el, headEl, ins, mon, takesRow, words, sets, h('div', { class: 'cv-go' }, priceEl, go), why, out);
  const inEls = new Map();
  let keys = { ins: '', mon: '', sets: '', tags: '' };

  function drawIns(r) {
    const into = inputsOf(api.doc(), n);
    const k = JSON.stringify([n.tool, Object.entries(into).map(([p, l]) => [p, l.map((x) => [x.node.id, titleOf(x.node)])]), r.problem?.port]);
    if (k === keys.ins) return;
    keys.ins = k;
    inEls.clear();
    put(ins, portsOf(n.tool).map((p) => {
      const list = into[p.id] || [];
      const label = list.length ? list.map((x) => titleOf(x.node)).slice(0, 2).join(', ') + (list.length > 2 ? ` +${list.length - 2}` : '') : EMPTY_PORT(n.tool, p);
      const row = h('button', { type: 'button', class: 'cv-in', dataset: { port: p.id, filled: list.length ? '1' : '0', need: p.need ? '1' : '0', want: r.problem?.port === p.id ? '1' : '0' },
        attrs: { 'aria-label': `${p.label}: ${list.length ? label : 'empty, add one'}` } },
      h('i', { class: 'cv-dot' }), h('span', { class: 'cv-in-label', text: p.label }), h('span', { class: 'cv-in-what', text: label }));
      row.addEventListener('click', (e) => { e.stopPropagation(); api.portMenu(n.id, p.id, row); });
      inEls.set(p.id, row);
      return row;
    }));
    // unused wires (the tool changed): said, so they can be taken off
    const used = new Set(portsOf(n.tool).map((p) => p.id));
    const extra = Object.keys(into).filter((p) => !used.has(p));
    if (extra.length) add(ins, h('p', { class: 'cv-hint', text: `${extra.length === 1 ? 'A wire goes' : 'Some wires go'} into an input this tool doesn’t use. Tap the wire to take it off.` }));
  }
  function drawMonitor() {
    const id = takeOf(n);
    const j = id ? api.job(id) : null;
    const ratio = RATIOS[j?.ratio || n.ratio] || RATIOS['16:9'];
    const k = JSON.stringify([id, j?.status, j?.progress, j?.poster, j?.error, ratio, n.takes.length, n.take, api.onTimeline(n.id), api.stale(n.id)]);
    if (k === keys.mon) return;
    keys.mon = k;
    const vf = h('div', { class: 'cv-vf' });
    vf.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
    if (!id) add(vf, h('div', { class: 'cv-vf-empty' }, icon(TOOLS[n.tool].icon, { size: 26 }), h('span', { text: 'Not made yet' })));
    else if (!j) add(vf, h('div', { class: 'cv-vf-empty' }, icon('alert', { size: 22 }), h('span', { text: 'This video isn’t here any more' })));
    else if (MAKING.has(j.status)) {
      const bar = h('i');
      bar.style.width = `${Math.max(6, j.status === 'saving' ? 96 : j.progress || 8)}%`;
      add(vf, h('div', { class: 'cv-vf-making', dataset: { vsTimer: String(j.created || Date.now()) } },
        h('span', { class: 'cv-rec', text: 'REC' }), h('span', { class: 'vs-making-time vs-num', text: clock(Math.max(0, (Date.now() - (j.created || Date.now())) / 1000)) }),
        h('span', { class: 'cv-making-bar' }, bar), h('span', { class: 'cv-hint', text: j.status === 'queued' ? 'Waiting for a free slot' : j.status === 'saving' ? 'Saving your file' : `Rendering${j.progress ? ` ${j.progress}%` : ''}` })));
    } else if (j.status === 'done') {
      const pic = j.poster ? h('img', { src: posterUrl(j.id), alt: '', draggable: false, decoding: 'async' }) : null;
      pic?.addEventListener('error', () => pic.remove(), { once: true });
      const openBig = (e) => {
        e.stopPropagation();
        if (j.hevc && api.hevc() === false) { api.say('4K comes as H.265: this browser plays it only after you download it.', 'bad'); return; }
        openTheater([{
          title: titleOf(n), src: videoUrl(j.id), poster: j.poster ? posterUrl(j.id) : null, ratio: j.ratio || n.ratio,
          meta: `${j.draft ? 'Draft ' : ''}${resLabel(j.res)} · ${clock(j.seconds)}`, job: j,
        }], 0, { onDownload: () => api.download(j) });
      };
      const play = h('button', { type: 'button', class: 'cv-vf-play', attrs: { 'aria-label': `Watch ${titleOf(n)} larger`, title: 'Watch larger / Fullscreen' } }, icon('play', { size: 22 }));
      play.addEventListener('click', openBig);
      add(vf, pic, play, h('span', { class: 'cv-badge cv-badge-br', text: `${j.draft ? 'Draft ' : ''}${resLabel(j.res)} · ${clock(j.seconds)}` }));
      if (api.stale(n.id)) add(vf, h('span', { class: 'cv-badge cv-badge-tl', dataset: { kind: 'warn' }, text: 'Made from another take', attrs: { title: 'What’s wired into it has a newer take: generate it again to use that.' } }));
    } else {
      add(vf, h('div', { class: 'cv-vf-empty', dataset: { kind: 'bad' } }, icon('alert', { size: 22 }), h('span', { text: j.status === 'expired' ? 'Deleted after its days were up' : failText(j.error) }),
        j.status === 'failed' ? h('span', { class: 'cv-hint', text: `${creditsText(j.cost)} returned` }) : null));
    }
    put(mon, vf);
    // its takes, and what to do with the one shown
    const row = [];
    if (n.takes.length > 1) {
      const prev = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Previous take', disabled: n.take <= 0 ? true : null } }, icon('left', { size: 16 }));
      const next = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Next take', disabled: n.take >= n.takes.length - 1 ? true : null } }, icon('right', { size: 16 }));
      prev.addEventListener('click', (e) => { e.stopPropagation(); api.change(n.id, { take: Math.max(0, n.take - 1) }); });
      next.addEventListener('click', (e) => { e.stopPropagation(); api.change(n.id, { take: Math.min(n.takes.length - 1, n.take + 1) }); });
      row.push(h('span', { class: 'cv-take-nav' }, prev, h('span', { class: 'vs-num', text: `Take ${n.take + 1} of ${n.takes.length}` }), next));
    }
    if (j?.status === 'done') {
      const watch = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Watch larger / Fullscreen', title: 'Watch larger / Fullscreen' } }, icon('fit', { size: 16 }));
      watch.addEventListener('click', (e) => {
        e.stopPropagation();
        if (j.hevc && api.hevc() === false) { api.say('4K comes as H.265: this browser plays it only after you download it.', 'bad'); return; }
        openTheater([{ title: titleOf(n), src: videoUrl(j.id), poster: j.poster ? posterUrl(j.id) : null, ratio: j.ratio || n.ratio, meta: `${resLabel(j.res)} · ${clock(j.seconds)}`, job: j }], 0, { onDownload: () => api.download(j) });
      });
      const tl = h('button', { type: 'button', class: 'cv-icon-btn', dataset: { on: api.onTimeline(n.id) ? '1' : '0' }, attrs: { 'aria-label': api.onTimeline(n.id) ? 'On the timeline' : 'Add to the timeline', title: api.onTimeline(n.id) ? 'On the timeline' : 'Add to the timeline' } }, icon('strip', { size: 16 }));
      tl.addEventListener('click', (e) => { e.stopPropagation(); api.timelineAdd(n.id); });
      const dl = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Download', title: 'Download' } }, icon('download', { size: 16 }));
      dl.addEventListener('click', (e) => { e.stopPropagation(); api.download(j); });
      const more = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Continue, edit or upscale it', title: 'Continue, edit or upscale it' } }, icon('wand', { size: 16 }));
      more.addEventListener('click', (e) => { e.stopPropagation(); api.takeMenu(n.id, more); });
      row.push(h('span', { class: 'cv-take-acts' }, watch, tl, dl, more));
    }
    put(takesRow, ...row);
    takesRow.hidden = !row.length;
  }
  function drawSets() {
    const ch = choicesFor(n, { down: api.down() });
    const k = JSON.stringify([n.tool, n.model, n.res, n.seconds, n.ratio, n.draft, n.upRes, ch]);
    if (k === keys.sets) return;
    keys.sets = k;
    const sel = (label, value, options, onChange, { cls = '' } = {}) => {
      const s = h('select', { class: `cv-select ${cls}`, attrs: { 'aria-label': label, title: label } }, options);
      s.value = String(value);
      s.addEventListener('pointerdown', (e) => e.stopPropagation());
      s.addEventListener('change', () => onChange(s.value));
      return s;
    };
    if (n.tool === 'upscale') {
      put(sets, sel('Make it', n.upRes, UPSCALE.res.map((r) => h('option', { value: r, text: `${RES[r].label} · ${usdText(UPSCALE.rate[r])}/s` })), (v) => api.change(n.id, { upRes: v }), { cls: 'cv-select-wide' }));
      return;
    }
    const groups = MODEL_GROUPS.map((g) => {
      const ids = modelsIn(g.id).filter((id) => n.tool !== 'edit' || editModels().includes(id));
      return ids.length ? h('optgroup', { attrs: { label: g.name } }, ids.map((id) => h('option', { value: id, text: MODELS[id].name }))) : null;
    });
    const model = sel('Model', n.model, groups, (v) => api.setModel(n.id, v), { cls: 'cv-select-wide' });
    const size = sel('Resolution', n.res, ch.res.map((r) => h('option', { value: r.id, text: `${r.label} · ${n.tool === 'edit' ? '' : `${usdText(fromRate(n.model, r.id, n.seconds))}/s`}`.replace(/ · $/, ''), disabled: n.draft && r.id !== '480p' })),
      (v) => api.change(n.id, { res: v }, { fit: true }));
    const parts = [model, size];
    if (n.tool !== 'edit') {
      parts.push(sel('Length', n.seconds, ch.seconds.map((s) => h('option', { value: String(s), text: `${s} s` })), (v) => api.change(n.id, { seconds: Number(v) }, { fit: true })));
      parts.push(sel('Aspect ratio', n.ratio, ch.ratios.map((r) => h('option', { value: r, text: `${r} ${RATIOS[r].label}` })), (v) => api.change(n.id, { ratio: v })));
    }
    if (ch.draft && n.tool !== 'edit') {
      const box = h('input', { type: 'checkbox', checked: n.draft });
      box.addEventListener('change', () => api.change(n.id, { draft: box.checked }, { fit: true }));
      parts.push(h('label', { class: 'cv-check' }, box, h('span', { text: 'Draft first (480p)' })));
    }
    put(sets, ...parts);
  }
  function drawWords(r) {
    words.hidden = n.tool === 'upscale';
    ta.placeholder = PROMPT_HINTS[n.tool] || PROMPT_HINTS.text;
    if (document.activeElement !== ta && ta.value !== n.prompt) { ta.value = n.prompt; grow(ta, 240); }
    const into = inputsOf(api.doc(), n);
    const chars = [...(into.refs || []), ...(into.who || [])].filter((x) => x.node.type === 'character' && x.node.name).map((x) => ({ tag: `@${x.node.name}`, label: `${x.node.name}: every picture of them` }));
    const all = [...chars, ...r.tags].filter((t, i, list) => list.findIndex((x) => x.tag === t.tag) === i);
    const k = JSON.stringify(all);
    if (k === keys.tags) return;
    keys.tags = k;
    put(tags, all.slice(0, 14).map((t) => {
      const b = h('button', { type: 'button', class: 'cv-tag', text: t.tag, attrs: { title: t.label, 'aria-label': `Put ${t.tag} (${t.label}) in the prompt` } });
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', (e) => { e.stopPropagation(); insertTag(t.tag); });
      return b;
    }));
    tags.hidden = !all.length;
  }
  function insertTag(t) {
    const at = ta.selectionStart ?? ta.value.length;
    const before = ta.value.slice(0, at), after = ta.value.slice(ta.selectionEnd ?? at);
    const pad = before && !/\s$/.test(before) ? ' ' : '';
    ta.value = `${before}${pad}${t} ${after}`;
    const caret = (before + pad + t + ' ').length;
    ta.focus();
    ta.setSelectionRange(caret, caret);
    api.change(n.id, { prompt: ta.value }, { typing: true });
  }
  function drawGo(r) {
    const closed = api.closed();
    if (r.price?.credits) put(priceEl, h('strong', { class: 'vs-num', text: creditsText(r.price.credits) }), h('span', { text: `${usd(r.price.credits)} ${r.price.what}` }));
    else put(priceEl, h('strong', { text: '–' }), h('span', { text: 'Set up this shot' }));
    const p = closed ? { text: 'Making videos opens very soon.', soft: true } : r.problem;
    why.textContent = p?.text || '';
    why.hidden = !p?.text;
    why.dataset.kind = p && !p.soft ? 'bad' : '';
    const pending = api.pending(n.id);
    go.disabled = Boolean(closed || !r.price?.credits || r.problem || !r.shot);
    if (pending && go.disabled) why.textContent = `${p?.text ? `${p.text} ` : ''}It starts by itself once it’s ready.`;
    go.title = p?.text || '';
  }
  const view = {
    el, outEl: out, inEl: (port) => inEls.get(port) || null,
    update(m) {
      n = m;
      name.textContent = titleOf(n);
      el.setAttribute('aria-label', `Shot: ${titleOf(n)}`);
      tool.value = n.tool;
      const r = api.shot(n.id);
      el.dataset.state = (() => { const j = takeOf(n) ? api.job(takeOf(n)) : null; return j ? (MAKING.has(j.status) ? 'making' : j.status) : 'new'; })();
      drawIns(r);
      drawMonitor();
      drawWords(r);
      drawSets();
      drawGo(r);
    },
  };
  view.update(n);
  return view;
}
export { TYPE_NAME };
