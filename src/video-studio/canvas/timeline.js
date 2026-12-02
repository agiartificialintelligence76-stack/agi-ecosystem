// AGI Studio's Canvas (2026-12-01): a board's timeline, along its bottom. Its shots in the order they're played (each its shown
// take), moved by dragging or with the arrow buttons, played back to back, and joined into one MP4 by our server (free:
// server/vid-join.js; at most 24 clips and 3 minutes). A shot dragged from the board onto it goes on it.
import { h, add, put, icon, btn, dialog, toast } from '../ui.js';
import { errorText, clock, num } from '../words.js';
import { posterUrl, videoUrl, saveBlob } from '../media.js';
import { BOARD, takeOf } from './doc.js';
import { goFullscreen } from './player.js';

const MAKING = new Set(['queued', 'making', 'saving']);

export function mountTimeline(api, box) {
  const { ctx } = api;
  let open = false, over = false;
  const strip = h('ol', { class: 'cv-tl-strip', attrs: { 'aria-label': 'Timeline' } });
  const total = h('span', { class: 'cv-tl-total vs-num' });
  const playBtn = btn('Play', { kind: 'secondary', size: 'sm', icon: 'play' });
  const exportBtn = btn('Export MP4', { kind: 'primary', size: 'sm', icon: 'download' });
  const toggle = h('button', { type: 'button', class: 'cv-tl-toggle', attrs: { 'aria-expanded': 'false', 'aria-controls': 'cv-tl-panel' } }, icon('strip', { size: 18 }), h('span', { text: 'Timeline' }), h('span', { class: 'cv-tl-count vs-num' }), icon('chevron', { size: 16, cls: 'cv-tl-chev' }));
  const panel = h('div', { class: 'cv-tl-panel', attrs: { id: 'cv-tl-panel' }, hidden: true },
    h('div', { class: 'cv-tl-tools' }, total, h('span', { class: 'cv-tl-sp' }), playBtn, exportBtn), strip,
    h('p', { class: 'cv-tl-hint', text: 'Drag a finished shot here from the board, or press its timeline button. Drag the clips to change their order.' }));
  const el = h('section', { class: 'cv-tl', attrs: { 'aria-label': 'Timeline' } }, h('div', { class: 'cv-tl-bar' }, toggle), panel);
  put(box, el);
  toggle.addEventListener('click', () => setOpen(!open));
  function setOpen(v) { open = v; panel.hidden = !v; toggle.setAttribute('aria-expanded', String(v)); el.dataset.open = v ? '1' : '0'; requestAnimationFrame(() => api.stage.dispatchEvent(new Event('cv-resize'))); }

  const items = () => api.timeline().map((t) => {
    const n = api.byId(t.node);
    const j = n ? api.job(takeOf(n)) : null;
    return { t, n, j };
  }).filter((x) => x.n);
  function update() {
    const list = items();
    toggle.querySelector('.cv-tl-count').textContent = list.length ? String(list.length) : '';
    const done = list.filter((x) => x.j?.status === 'done');
    const secs = done.reduce((s, x) => s + Number(x.j.seconds || 0), 0);
    total.textContent = list.length ? `${num(list.length)} shot${list.length === 1 ? '' : 's'} · ${clock(secs)}${done.length < list.length ? ` · ${list.length - done.length} not made yet` : ''}` : 'No shots yet';
    playBtn.disabled = !done.length;
    exportBtn.disabled = !list.length || done.length < list.length || joining;
    exportBtn.title = done.length < list.length ? 'Every shot on the timeline must be made first' : '';
    put(strip, list.map((x, i) => clipEl(x, i, list.length)));
  }
  function clipEl({ t, n, j }, i, count) {
    const pic = h('div', { class: 'cv-tl-pic' });
    if (j?.status === 'done' && j.poster) {
      const img = h('img', { src: posterUrl(j.id), alt: '', draggable: false, loading: 'lazy' });
      img.addEventListener('error', () => img.remove(), { once: true });
      add(pic, img);
    }
    else add(pic, h('span', { class: 'cv-tl-state', text: !j ? 'Not made yet' : MAKING.has(j.status) ? 'Being made' : j.status === 'done' ? '' : 'Not made' }));
    const secs = j?.status === 'done' ? Number(j.seconds) : n.seconds;
    const li = h('li', { class: 'cv-tl-clip', dataset: { id: t.id, ready: j?.status === 'done' ? '1' : '0' }, attrs: { tabindex: '0', 'aria-label': `${i + 1}: ${api.titleOf(n)}, ${clock(secs)}` } },
      pic, h('span', { class: 'cv-tl-num vs-num', text: String(i + 1) }), h('span', { class: 'cv-tl-name', text: api.titleOf(n) }), h('span', { class: 'cv-tl-len vs-num', text: clock(secs) }));
    li.style.setProperty('--w', String(Math.max(96, Math.min(240, 18 * secs))));
    const left = h('button', { type: 'button', class: 'cv-tl-mv', attrs: { 'aria-label': `Move ${api.titleOf(n)} earlier`, disabled: i === 0 ? true : null } }, icon('left', { size: 14 }));
    const right = h('button', { type: 'button', class: 'cv-tl-mv', attrs: { 'aria-label': `Move ${api.titleOf(n)} later`, disabled: i === count - 1 ? true : null } }, icon('right', { size: 14 }));
    const x = h('button', { type: 'button', class: 'cv-tl-x', attrs: { 'aria-label': `Take ${api.titleOf(n)} off the timeline` } }, icon('close', { size: 14 }));
    left.addEventListener('click', () => move(t.id, i - 1));
    right.addEventListener('click', () => move(t.id, i + 1));
    x.addEventListener('click', () => api.setTimeline(api.timeline().filter((y) => y.id !== t.id)));
    add(li, h('span', { class: 'cv-tl-acts' }, left, right, x));
    li.addEventListener('keydown', (e) => {
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); move(t.id, i - 1, true); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); move(t.id, i + 1, true); }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); x.click(); }
    });
    dragSort(li, t.id);
    return li;
  }
  function move(tid, to, focus = false) {
    const list = [...api.timeline()];
    const at = list.findIndex((x) => x.id === tid);
    if (at < 0 || to < 0 || to >= list.length) return;
    const [m] = list.splice(at, 1);
    list.splice(to, 0, m);
    api.setTimeline(list);
    if (focus) strip.querySelector(`[data-id="${tid}"]`)?.focus();
  }
  // dragging a clip along the strip
  function dragSort(li, tid) {
    li.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const start = e.clientX;
      let moved = false;
      li.setPointerCapture(e.pointerId);
      const others = () => [...strip.children].filter((c) => c !== li);
      const moveFn = (ev) => {
        const dx = ev.clientX - start;
        if (!moved && Math.abs(dx) < 6) return;
        moved = true;
        li.dataset.dragging = '1';
        li.style.transform = `translateX(${dx}px)`;
      };
      const up = (ev) => {
        li.removeEventListener('pointermove', moveFn);
        li.removeEventListener('pointerup', up);
        li.removeEventListener('pointercancel', up);
        li.style.transform = '';
        delete li.dataset.dragging;
        if (!moved) return;
        const list = others();
        let to = list.findIndex((c) => { const r = c.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
        if (to < 0) to = list.length;
        move(tid, to);
      };
      li.addEventListener('pointermove', moveFn);
      li.addEventListener('pointerup', up);
      li.addEventListener('pointercancel', up);
    });
  }

  // ---------- playing it back to back ----------
  playBtn.addEventListener('click', () => {
    const list = items().filter((x) => x.j?.status === 'done');
    if (!list.length) return;
    const d = dialog({ title: api.title(), sub: `${list.length} shot${list.length === 1 ? '' : 's'}, back to back`, size: 'lg', cls: 'cv-player' });
    const a = h('video', { playsInline: true, controls: true, preload: 'auto' });
    const b = h('video', { playsInline: true, preload: 'auto', hidden: true, muted: true });
    const where = h('p', { class: 'cv-player-where vs-num' });
    const prev = btn('Previous', { size: 'sm', icon: 'left' });
    const next = btn('Next', { size: 'sm', icon: 'right' });
    const fs = btn('Fullscreen', { kind: 'primary', size: 'sm', icon: 'fit', on: { click: () => goFullscreen(a) } });
    add(d.body, h('div', { class: 'cv-player-frame' }, a, b), h('div', { class: 'cv-player-bar' }, prev, where, next, fs));
    let i = 0;
    const play = (k) => {
      i = Math.max(0, Math.min(list.length - 1, k));
      const x = list[i];
      a.poster = x.j.poster ? posterUrl(x.j.id) : '';
      a.src = videoUrl(x.j.id);
      a.play().catch(() => {});
      where.textContent = `${i + 1} of ${list.length}: ${api.titleOf(x.n)}`;
      prev.disabled = i === 0;
      next.disabled = i === list.length - 1;
      // the next one, ready
      if (list[i + 1]) { b.src = videoUrl(list[i + 1].j.id); b.load(); } else b.removeAttribute('src');
      if (x.j.hevc && ctx.hevc === false) toast('4K comes as H.265: this browser may not play it. Download it, or export the timeline.', 'bad');
    };
    a.addEventListener('ended', () => { if (i < list.length - 1) play(i + 1); });
    prev.addEventListener('click', () => play(i - 1));
    next.addEventListener('click', () => play(i + 1));
    d.done.then(() => { a.pause(); a.removeAttribute('src'); b.removeAttribute('src'); });
    play(0);
  });

  // ---------- one MP4 ----------
  let joining = false;
  exportBtn.addEventListener('click', async () => {
    const list = items();
    if (!list.length || list.some((x) => x.j?.status !== 'done')) { toast(errorText({ error: 'join_not_made' }), 'bad'); return; }
    const secs = list.reduce((s, x) => s + Number(x.j.seconds || 0), 0);
    if (list.length > BOARD.JOIN_CLIPS) { toast(errorText({ error: 'join_many' }), 'bad'); return; }
    if (secs > BOARD.JOIN_SECONDS) { toast(errorText({ error: 'join_long' }), 'bad'); return; }
    const d = dialog({ title: 'Export one MP4', sub: `${list.length} shot${list.length === 1 ? '' : 's'}, ${clock(secs)} in all. Free.`, size: 'sm' });
    add(d.body, h('p', { class: 'vs-muted', text: 'AGI Studio joins your shots in this order into one video. Shots of the same model and size are joined as they are; different ones are fitted into the first one’s frame (up to 1080p). It takes a few seconds to a few minutes: keep this page open.' }));
    const bar = h('i');
    const state = h('div', { class: 'cv-join', hidden: true }, h('span', { class: 'cv-join-bar' }, bar), h('span', { class: 'cv-join-what vs-num', text: 'Starting…' }));
    add(d.body, state);
    const go = btn('Export', { kind: 'primary', size: 'sm', icon: 'download' });
    d.setFoot(btn('Close', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }), go);
    go.addEventListener('click', async () => {
      if (joining) return;
      joining = true;
      go.disabled = true;
      state.hidden = false;
      update();
      const show = (p, words) => { bar.style.width = `${Math.max(3, Math.min(100, p))}%`; state.querySelector('.cv-join-what').textContent = words; };
      try {
        const r = await joinShots(ctx, list.map((x) => x.j.id), show);
        if (!r.ok) { show(0, errorText(r.data)); toast(errorText(r.data), 'bad', { ms: 9000 }); return; }
        show(96, 'Saving your file…');
        await saveJoin(r.id, r.join, api.title());
        show(100, 'Exported. It’s in your downloads.');
        toast('Your film is exported', 'good');
      } finally {
        joining = false;
        go.disabled = false;
        update();
      }
    });
  });

  // ---------- a shot dropped on it from the board ----------
  return {
    update,
    open: () => setOpen(true),
    isOver(x, y) { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; },
    hover(x, y) {
      const r = el.getBoundingClientRect();
      const now = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if (now !== over) { over = now; el.dataset.drop = now ? '1' : '0'; }
    },
  };
}

// ---------- one MP4 of shots, made on our server (the timeline's Export, and Simple mode's film) ----------
// ids: their videos, in order. show(percent, words): how it's going. → { ok: true, id, join: { status, bytes, parts } } or
// { ok: false, data: { error } }
export async function joinShots(ctx, ids, show = () => {}) {
  const r = await ctx.act('vid-join-open', { clips: ids });
  if (!r.ok) return { ok: false, data: r.data };
  const { id, ticket } = r.data;
  show(4, 'Reading your shots…');
  let finished = null;
  // how it's going, every 2.5 s, while our server works
  const look = setInterval(async () => {
    const l = await ctx.act('vid-join-look', { join: id });
    const jn = l.ok ? l.data.join : null;
    if (!jn || finished) return;
    if (jn.status === 'making') show(jn.progress || 5, jn.progress > 20 ? `Joining… ${jn.progress}%` : 'Reading your shots…');
    if (jn.status === 'done' || jn.status === 'failed') finished = jn;
  }, 2500);
  let res = null;
  try {
    const resp = await fetch('/api/feed?vid-join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket }) });
    res = await resp.json().catch(() => null);
    if (!resp.ok) res = { error: res?.error || 'busy' };
  } catch { res = null; }
  // the request may be cut before the work is done (a connection dropped): its state says
  for (let k = 0; res === null && !finished && k < 120; k++) {
    await new Promise((rr) => setTimeout(rr, 2500));
    if (!ctx.alive()) break;
  }
  clearInterval(look);
  const done = res?.ok ? { status: 'done', bytes: res.bytes, parts: res.parts } : finished;
  if (done?.status !== 'done') return { ok: false, data: { error: res?.error || finished?.why || 'busy' } };
  return { ok: true, id, join: done };
}
// A joined film's address, to play it here (ranges, across its parts)
export const joinUrl = (id) => `/api/launch?vid-join-file=${id}.mp4`;
// A joined film saved to the device, under the board's title
export async function saveJoin(id, j, title) {
  const name = `${String(title || '').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'AGI-Studio-film'}.mp4`;
  if (Number(j.parts) === 1) {
    // (saved from our storage under the board's name, in plain letters: the link's own name is ignored there)
    const plain = String(title || '').normalize('NFKD').replace(/[^A-Za-z0-9 _-]+/g, '').replace(/\s+/g, ' ').replace(/^[^A-Za-z0-9]+/, '').trim().slice(0, 60);
    const a = h('a', { href: `/api/launch?vid-join-dl=${id}${plain ? `~${encodeURIComponent(plain)}` : ''}.mp4`, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    return;
  }
  const totalBytes = Number(j.bytes);
  const chunks = [];
  let at = 0;
  while (at < totalBytes) {
    const res = await fetch(joinUrl(id), { headers: { Range: `bytes=${at}-` } });
    if (res.status !== 206) throw new Error('download');
    const b = new Uint8Array(await res.arrayBuffer());
    if (!b.length) throw new Error('download');
    chunks.push(b);
    at += b.length;
  }
  saveBlob(new Blob(chunks, { type: 'video/mp4' }), name);
}
