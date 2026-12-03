// AGI Film Studio (2026-12-03): Smart Preview Player — seamless continuous playback across BOTH rendered MP4 clips AND
// unrendered storyboard shots (timed visual animatic cards with cast/scene thumbnails, framing pill, synced dialogue caption,
// sound cues, and live progress sweep). Works inline inside Storyboard and full-width in Stage 4 (Smart Preview & Export).
// Strictly DOM-built via ui.js (never innerHTML or inline style="..." attributes).
import { h, add, put, icon, btn } from '../ui.js';
import { clock, resLabel } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { RATIOS } from '../catalog.js';
import { goFullscreen } from './player.js';

// Mounts a Smart Preview deck inside `host`.
// opts: { api, rows, assets, compact?: boolean, onJumpShot?: (idx) => void, onRefineShot?: (idx, node) => void, onClose?: () => void }
export function mountSmartPreview(host, { api, rows = [], assets = [], compact = false, onJumpShot = null, onRefineShot = null, onClose = null } = {}) {
  const doc = api.doc();
  const totalShots = rows.length;
  const durations = rows.map((x) => Math.max(1, Number(x.j?.seconds || x.n.seconds) || 5));
  const starts = [];
  let totalSecs = 0;
  for (const d of durations) { starts.push(totalSecs); totalSecs += d; }
  const ratio = RATIOS[rows[0]?.j?.ratio || rows[0]?.n?.ratio] || RATIOS['16:9'];
  const doneCount = rows.filter((x) => x.state === 'done').length;

  let cur = 0;
  let playing = false;
  let muted = false;
  let elapsedInShot = 0;
  let raf = 0;
  let lastTick = 0;
  let destroyed = false;

  const root = h('section', { class: `cvf-sp${compact ? ' cvf-sp-compact' : ''}`, attrs: { 'aria-label': 'Smart Preview player' } });
  const stage = h('div', { class: 'cvf-sp-stage' });
  stage.style.aspectRatio = `${ratio.w} / ${ratio.h}`;

  const videoEl = h('video', { class: 'cvf-sp-video', playsInline: true, preload: 'auto', hidden: true });
  const animaticEl = h('div', { class: 'cvf-sp-animatic', hidden: true });
  const captionEl = h('div', { class: 'cvf-sp-caption', hidden: true });
  const badgeTop = h('div', { class: 'cvf-sp-top-badges' });
  const shotBadge = h('span', { class: 'cvf-sp-pill vs-num' });
  const stateBadge = h('span', { class: 'cvf-sp-pill cvf-sp-pill-state' });
  add(badgeTop, shotBadge, stateBadge);

  const playOverlay = h('button', { type: 'button', class: 'cvf-sp-center-play', attrs: { 'aria-label': 'Play Smart Preview' } }, icon('play', { size: 28 }));
  add(stage, videoEl, animaticEl, badgeTop, captionEl, playOverlay);

  // Proportional segmented timeline bar
  const trackEl = h('div', { class: 'cvf-sp-track', attrs: { role: 'group', 'aria-label': 'Shot timeline scrubber' } });
  const segFills = [];
  const segBtns = rows.map((x, i) => {
    const fill = h('i', { class: 'cvf-sp-seg-fill' });
    segFills.push(fill);
    const seg = h('button', {
      type: 'button',
      class: 'cvf-sp-seg',
      dataset: { state: x.state, active: i === 0 ? '1' : '0' },
      attrs: { title: `Shot ${i + 1}: ${api.titleOf(x.n)} (${durations[i]}s)`, 'aria-label': `Jump to Shot ${i + 1}` },
    },
      h('span', { class: 'cvf-sp-seg-bar' }, fill),
      h('span', { class: 'cvf-sp-seg-lbl vs-num', text: `${i + 1}` }));
    seg.style.flexGrow = String(durations[i]);
    seg.addEventListener('click', () => loadShot(i, playing));
    return seg;
  });
  add(trackEl, ...segBtns);

  // Transport controls
  const playBtn = btn('Smart Preview', { kind: 'primary', size: 'sm', icon: 'play' });
  const prevBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Previous shot', title: 'Previous shot' } }, icon('left', { size: 16 }));
  const nextBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Next shot', title: 'Next shot' } }, icon('right', { size: 16 }));
  const muteBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Toggle sound', title: 'Mute / unmute' } }, icon('sound', { size: 16 }));
  const fsBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Fullscreen preview', title: 'Fullscreen' } }, icon('fit', { size: 16 }));
  const clockEl = h('span', { class: 'cvf-sp-clock vs-num' });
  const titleEl = h('span', { class: 'cvf-sp-now' });
  const refineBtn = onRefineShot ? btn('Refine shot', { kind: 'quiet', size: 'sm', icon: 'wand' }) : null;
  const closeBtn = onClose ? h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Hide Smart Preview', title: 'Hide Smart Preview' }, on: { click: () => { stop(); onClose(); } } }, icon('close', { size: 16 })) : null;

  const head = h('div', { class: 'cvf-sp-head' },
    h('div', { class: 'cvf-sp-head-l' },
      h('span', { class: 'cvf-sp-kicker' }, icon('eye', { size: 14 }), 'Smart Preview'),
      h('span', { class: 'vs-hint', text: doneCount === totalShots && totalShots > 0 ? `All ${totalShots} clips rendered · seamless sequence` : doneCount > 0 ? `${doneCount}/${totalShots} rendered + live storyboard animatic` : `Live storyboard animatic · preview pacing before rendering` })),
    h('div', { class: 'cvf-sp-head-r' }, refineBtn, closeBtn));

  const controls = h('div', { class: 'cvf-sp-controls' },
    h('div', { class: 'cvf-sp-ctrl-l' }, playBtn, prevBtn, nextBtn, clockEl),
    titleEl,
    h('div', { class: 'cvf-sp-ctrl-r' }, muteBtn, fsBtn));

  add(root, head, stage, trackEl, controls);
  put(host, root);

  function thumbsForShot(node) {
    const wired = new Set(doc.edges.filter((e) => e.to === node.id && e.port === 'refs').map((e) => e.from));
    const list = assets.filter((a) => wired.has(a.id) && a.ups.length > 0);
    const matched = list.length ? list : assets.filter((a) => a.ups.length > 0 && (node.meta?.assets || []).some((m) => m.toLowerCase() === (a.name || '').toLowerCase()));
    return matched.flatMap((a) => (a.ups || []).slice(0, 1).map((u) => ({ name: a.name, src: api.preview(null, u) }))).filter((x) => x.src).slice(0, 3);
  }

  function paintPlayButton() {
    put(playBtn, icon(playing ? 'clock' : 'play', { size: 15 }), h('span', { text: playing ? 'Pause' : 'Play preview' }));
    playOverlay.hidden = playing;
    root.dataset.playing = playing ? '1' : '0';
  }

  function paintProgress() {
    const dur = durations[cur] || 5;
    const globalSec = Math.min(totalSecs, (starts[cur] || 0) + elapsedInShot);
    clockEl.textContent = `${clock(globalSec)} / ${clock(totalSecs)}`;
    segFills.forEach((f, i) => {
      const pct = i < cur ? 100 : i > cur ? 0 : Math.min(100, Math.max(0, (elapsedInShot / dur) * 100));
      f.style.width = `${pct.toFixed(1)}%`;
    });
    segBtns.forEach((b, i) => { b.dataset.active = i === cur ? '1' : '0'; });
    prevBtn.disabled = cur <= 0;
    nextBtn.disabled = cur >= totalShots - 1;
  }

  function stopAnimaticLoop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function renderAnimatic(x, idx) {
    const n = x.n;
    const thumbs = thumbsForShot(n);
    const pills = [
      n.meta?.shotType ? h('span', { class: 'cvf-sp-chip', text: n.meta.shotType }) : null,
      h('span', { class: 'cvf-sp-chip vs-num', text: `${durations[idx]}s` }),
      x.state === 'making' ? h('span', { class: 'cvf-sp-chip cvf-sp-chip-rec', text: `Rendering ${x.j?.progress || 0}%` }) : null,
    ].filter(Boolean);
    const excerpt = (n.prompt || '').trim();
    const shortPrompt = excerpt.length > 220 ? `${excerpt.slice(0, 217)}…` : excerpt;
    put(animaticEl,
      thumbs.length
        ? h('div', { class: 'cvf-sp-refs' }, thumbs.map((t) => h('figure', { class: 'cvf-sp-ref' }, h('img', { src: t.src, alt: '' }), h('figcaption', { text: `@${t.name}` }))))
        : null,
      h('div', { class: 'cvf-sp-anim-copy' },
        h('div', { class: 'cvf-sp-anim-meta' }, ...pills),
        h('h3', { class: 'cvf-sp-anim-title', text: `${idx + 1}. ${api.titleOf(n)}` }),
        shortPrompt ? h('p', { class: 'cvf-sp-anim-prompt', text: shortPrompt }) : null,
        n.meta?.audio ? h('p', { class: 'cvf-sp-anim-sfx' }, icon('sound', { size: 13 }), h('span', { text: n.meta.audio })) : null));
  }

  function updateCaption(n) {
    const dial = (n.meta?.dialogue || '').trim();
    if (dial) {
      captionEl.hidden = false;
      put(captionEl, h('span', { text: dial }));
    } else {
      captionEl.hidden = true;
      put(captionEl);
    }
  }

  function advanceNext() {
    if (cur + 1 < totalShots) {
      loadShot(cur + 1, true);
    } else {
      playing = false;
      elapsedInShot = durations[cur] || 5;
      stopAnimaticLoop();
      videoEl.pause();
      paintPlayButton();
      paintProgress();
    }
  }

  function tick(ts) {
    if (destroyed || !playing) return;
    const x = rows[cur];
    if (!x) return;
    if (x.state === 'done') {
      elapsedInShot = Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : elapsedInShot;
      paintProgress();
      raf = requestAnimationFrame(tick);
      return;
    }
    if (!lastTick) lastTick = ts;
    const dt = Math.min(0.25, Math.max(0, (ts - lastTick) / 1000));
    lastTick = ts;
    elapsedInShot += dt;
    paintProgress();
    if (elapsedInShot >= (durations[cur] || 5)) {
      advanceNext();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function loadShot(idx, autoPlay = false) {
    if (!totalShots) return;
    stopAnimaticLoop();
    cur = Math.max(0, Math.min(totalShots - 1, idx));
    elapsedInShot = 0;
    lastTick = 0;
    const x = rows[cur];
    const n = x.n;
    shotBadge.textContent = `Shot ${cur + 1} / ${totalShots}`;
    stateBadge.textContent = x.state === 'done'
      ? `${resLabel(x.j.res)} · Rendered`
      : x.state === 'making' ? 'Rendering… (Animatic)' : 'Storyboard animatic';
    stateBadge.dataset.kind = x.state === 'done' ? 'done' : 'draft';
    titleEl.textContent = api.titleOf(n);
    updateCaption(n);

    if (x.state === 'done') {
      animaticEl.hidden = true;
      videoEl.hidden = false;
      videoEl.muted = muted;
      if (x.j.poster) videoEl.poster = posterUrl(x.j.id); else videoEl.removeAttribute('poster');
      const nextSrc = videoUrl(x.j.id);
      if (videoEl.getAttribute('src') !== nextSrc) videoEl.src = nextSrc;
      videoEl.currentTime = 0;
      if (autoPlay) {
        playing = true;
        videoEl.play().catch(() => {});
        raf = requestAnimationFrame(tick);
      } else {
        playing = false;
        videoEl.pause();
      }
    } else {
      videoEl.pause();
      videoEl.hidden = true;
      animaticEl.hidden = false;
      renderAnimatic(x, cur);
      if (autoPlay) {
        playing = true;
        lastTick = 0;
        raf = requestAnimationFrame(tick);
      } else {
        playing = false;
      }
    }
    paintPlayButton();
    paintProgress();
    onJumpShot?.(cur, x);
  }

  function togglePlay() {
    if (!totalShots) return;
    if (playing) {
      playing = false;
      stopAnimaticLoop();
      videoEl.pause();
      paintPlayButton();
      return;
    }
    // Restart from beginning if finished at very end
    if (cur === totalShots - 1 && elapsedInShot >= (durations[cur] || 5) - 0.1) {
      loadShot(0, true);
      return;
    }
    playing = true;
    lastTick = 0;
    const x = rows[cur];
    if (x?.state === 'done') videoEl.play().catch(() => {});
    paintPlayButton();
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    stopAnimaticLoop();
    videoEl.pause();
    paintPlayButton();
  }

  videoEl.addEventListener('ended', () => { if (playing) advanceNext(); });
  playBtn.addEventListener('click', togglePlay);
  playOverlay.addEventListener('click', togglePlay);
  stage.addEventListener('click', (e) => {
    if (e.target === stage || animaticEl.contains(e.target) || e.target === videoEl) togglePlay();
  });
  prevBtn.addEventListener('click', () => { if (cur > 0) loadShot(cur - 1, playing); });
  nextBtn.addEventListener('click', () => { if (cur < totalShots - 1) loadShot(cur + 1, playing); });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    videoEl.muted = muted;
    put(muteBtn, icon(muted ? 'mute' : 'sound', { size: 16 }));
  });
  fsBtn.addEventListener('click', () => goFullscreen(videoEl.hidden ? stage : videoEl));
  if (refineBtn) refineBtn.addEventListener('click', () => { const x = rows[cur]; if (x) onRefineShot(cur, x.n); });

  if (totalShots) loadShot(0, false);

  return {
    jump(idx, autoPlay = true) { loadShot(idx, autoPlay); },
    play() { if (!playing) togglePlay(); },
    pause() { stop(); },
    destroy() {
      destroyed = true;
      stopAnimaticLoop();
      videoEl.pause();
      videoEl.removeAttribute('src');
    },
  };
}
