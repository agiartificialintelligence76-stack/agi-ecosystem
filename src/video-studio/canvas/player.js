// AGI Studio's Canvas (2026-12-02): large Cinema Theater lightbox player + 1-click fullscreen, shared by Simple mode,
// Pro Canvas shot cards, and the timeline preview so generated videos never have to be watched inside tiny thumbnails.
import { h, add, put, btn, dialog } from '../ui.js';
import { RATIOS } from '../catalog.js';

// One-click fullscreen across desktop & mobile browsers
export function goFullscreen(video) {
  if (!video) return;
  try {
    if (video.requestFullscreen) { video.requestFullscreen().catch(() => {}); return; }
    if (video.webkitRequestFullscreen) { video.webkitRequestFullscreen(); return; }
    if (video.webkitEnterFullscreen) { video.webkitEnterFullscreen(); }
  } catch { /* user gesture / browser blocked */ }
}

// Opens a large theater modal for one video or a sequence of shots.
// items: [{ title, src, poster?, ratio?, meta?, job? }]
export function openTheater(items, startIndex = 0, { onDownload = null } = {}) {
  const list = (items || []).filter((x) => x?.src);
  if (!list.length) return null;
  let at = Math.max(0, Math.min(list.length - 1, startIndex));
  const d = dialog({ title: list[at].title || 'Video', sub: list[at].meta || '', size: 'lg', cls: 'cv-theater' });
  const titleEl = d.el.querySelector('.vs-dlg-title');
  const subEl = d.el.querySelector('.vs-dlg-sub') || h('p', { class: 'vs-dlg-sub' });
  if (!subEl.parentNode) titleEl.after(subEl);
  const stage = h('div', { class: 'cv-theater-stage' });
  const v = h('video', { class: 'cv-theater-video', controls: true, autoplay: true, playsInline: true, preload: 'auto' });
  add(stage, v);
  add(d.body, stage);

  const prevBtn = list.length > 1 ? btn('Previous', { kind: 'secondary', size: 'sm', icon: 'left' }) : null;
  const nextBtn = list.length > 1 ? btn('Next', { kind: 'secondary', size: 'sm', icon: 'right' }) : null;
  const where = list.length > 1 ? h('span', { class: 'cv-theater-where vs-num' }) : null;
  const fsBtn = btn('Fullscreen', { kind: 'primary', size: 'sm', icon: 'fit', on: { click: () => goFullscreen(v) } });
  const dlBtn = onDownload ? btn('Download', { kind: 'secondary', size: 'sm', icon: 'download', on: { click: () => onDownload(list[at]) } }) : null;

  function show(i) {
    at = (i + list.length) % list.length;
    const it = list[at];
    const ratio = RATIOS[it.ratio] || RATIOS['16:9'];
    titleEl.textContent = it.title || 'Video';
    subEl.textContent = it.meta || '';
    subEl.hidden = !it.meta;
    v.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
    if (it.poster) v.poster = it.poster; else v.removeAttribute('poster');
    v.src = it.src;
    v.setAttribute('aria-label', it.title || 'Video');
    v.play().catch(() => {});
    if (where) where.textContent = `${at + 1} / ${list.length}`;
    if (prevBtn) prevBtn.disabled = at === 0;
    if (nextBtn) nextBtn.disabled = at === list.length - 1;
  }
  if (prevBtn) prevBtn.addEventListener('click', () => { if (at > 0) show(at - 1); });
  if (nextBtn) nextBtn.addEventListener('click', () => { if (at < list.length - 1) show(at + 1); });

  const onKey = (e) => {
    if (e.key === 'ArrowLeft' && at > 0) { e.preventDefault(); show(at - 1); }
    if (e.key === 'ArrowRight' && at < list.length - 1) { e.preventDefault(); show(at + 1); }
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); goFullscreen(v); }
  };
  d.el.addEventListener('keydown', onKey);
  d.done.then(() => { v.pause(); v.removeAttribute('src'); });

  const left = list.length > 1 ? h('div', { class: 'cv-theater-nav' }, prevBtn, where, nextBtn) : null;
  const right = h('div', { class: 'cv-theater-acts' }, dlBtn, fsBtn, btn('Close', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }));
  d.setFoot(left, right);
  show(at);
  return d;
}
