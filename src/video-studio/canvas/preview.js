// AGI Film Studio (2026-12-03): Smart Preview Engine + 1:1 Smart Preview Modal + Render Full Video Modal.
//   • mountSmartPreview: continuous live preview across rendered MP4 clips AND unrendered storyboard shots (timed visual
//     animatic with attached cast/scene thumbnails, framing pill, synced dialogue caption, sound cues & loop/scrub controls).
//   • openSmartPreviewModal: sleek modal player (00:00 | 00:XX) above a horizontal Preview video + Clip storyboard frame strip.
//   • openRenderFullModal: 1:1 "Render full video" modal with Merging clips progress bar → full episode MP4 player + Download.
// Strictly DOM-built via ui.js (never innerHTML or inline style="..." attributes).
import { h, add, put, icon, btn, busy, dialog, toast } from '../ui.js';
import { clock, resLabel } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { RATIOS } from '../catalog.js';
import { goFullscreen } from './player.js';
import { joinUrl, saveJoin } from './timeline.js';

// Mounts a continuous Smart Preview player inside `host`.
export function mountSmartPreview(host, { api, rows = [], assets = [], compact = false, startIndex = 0, onJumpShot = null, onRefineShot = null, onClose = null } = {}) {
  const doc = api.doc();
  const totalShots = rows.length;
  const durations = rows.map((x) => Math.max(1, Number(x.j?.seconds || x.n.seconds) || 5));
  const starts = [];
  let totalSecs = 0;
  for (const d of durations) { starts.push(totalSecs); totalSecs += d; }
  const ratio = RATIOS[rows[0]?.j?.ratio || rows[0]?.n?.ratio] || RATIOS['16:9'];
  const doneCount = rows.filter((x) => x.state === 'done').length;

  let cur = Math.max(0, Math.min(Math.max(0, totalShots - 1), startIndex));
  let playing = false;
  let loopOne = false;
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

  const playOverlay = h('button', { type: 'button', class: 'cvf-sp-center-play', attrs: { 'aria-label': 'Play Smart Preview' } }, icon('play', { size: 26 }));
  add(stage, videoEl, animaticEl, badgeTop, captionEl, playOverlay);

  const trackEl = h('div', { class: 'cvf-sp-track', attrs: { role: 'group', 'aria-label': 'Clip timeline scrubber' } });
  const segFills = [];
  const segBtns = rows.map((x, i) => {
    const fill = h('i', { class: 'cvf-sp-seg-fill' });
    segFills.push(fill);
    const seg = h('button', {
      type: 'button',
      class: 'cvf-sp-seg',
      dataset: { state: x.state, active: i === cur ? '1' : '0' },
      attrs: { title: `Clip ${String(i + 1).padStart(2, '0')}: ${api.titleOf(x.n)} (${durations[i]}s)`, 'aria-label': `Jump to Clip ${i + 1}` },
    },
      h('span', { class: 'cvf-sp-seg-bar' }, fill),
      h('span', { class: 'cvf-sp-seg-lbl vs-num', text: `${String(i + 1).padStart(2, '0')}` }));
    seg.style.flexGrow = String(durations[i]);
    seg.addEventListener('click', () => loadShot(i, playing));
    return seg;
  });
  add(trackEl, ...segBtns);

  const playBtn = btn('Play', { kind: 'primary', size: 'sm', icon: 'play' });
  const prevBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Previous clip', title: 'Previous clip' } }, icon('left', { size: 15 }));
  const nextBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Next clip', title: 'Next clip' } }, icon('right', { size: 15 }));
  const loopBtn = h('button', { type: 'button', class: 'cv-icon-btn', dataset: { on: '0' }, attrs: { 'aria-label': 'Loop current clip', title: 'Switch to loop current clip' } }, icon('repeat', { size: 15 }));
  const muteBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Mute audio', title: 'Mute / unmute' } }, icon('sound', { size: 15 }));
  const fsBtn = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Enter fullscreen', title: 'Fullscreen' } }, icon('fit', { size: 15 }));
  const clockEl = h('span', { class: 'cvf-sp-clock vs-num' });
  const titleEl = h('span', { class: 'cvf-sp-now' });
  const refineBtn = onRefineShot ? btn('Quote to Agent', { kind: 'quiet', size: 'sm', icon: 'quote' }) : null;
  const closeBtn = onClose ? h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Close', title: 'Close' }, on: { click: () => { stop(); onClose(); } } }, icon('close', { size: 15 })) : null;

  const head = compact
    ? h('div', { class: 'cvf-sp-head' },
      h('div', { class: 'cvf-sp-head-l' },
        h('span', { class: 'cvf-sp-kicker' }, icon('eye', { size: 13 }), 'Smart preview'),
        h('span', { class: 'vs-hint', text: doneCount === totalShots && totalShots > 0 ? `${totalShots} clips ready` : `${doneCount}/${totalShots} rendered + storyboard animatic` })),
      h('div', { class: 'cvf-sp-head-r' }, refineBtn, closeBtn))
    : null;

  const controls = h('div', { class: 'cvf-sp-controls' },
    h('div', { class: 'cvf-sp-ctrl-l' }, playBtn, prevBtn, nextBtn, clockEl),
    titleEl,
    h('div', { class: 'cvf-sp-ctrl-r' }, loopBtn, muteBtn, fsBtn));

  add(root, head, stage, trackEl, controls);
  put(host, root);

  function thumbsForShot(node) {
    const wired = new Set(doc.edges.filter((e) => e.to === node.id && e.port === 'refs').map((e) => e.from));
    const list = assets.filter((a) => wired.has(a.id) && a.ups.length > 0);
    const matched = list.length ? list : assets.filter((a) => a.ups.length > 0 && (node.meta?.assets || []).some((m) => m.toLowerCase() === (a.name || '').toLowerCase()));
    return matched.flatMap((a) => (a.ups || []).slice(0, 1).map((u) => ({ name: a.name, src: api.preview(null, u) }))).filter((x) => x.src).slice(0, 3);
  }

  function paintPlayButton() {
    put(playBtn, icon(playing ? 'clock' : 'play', { size: 14 }), h('span', { text: playing ? 'Pause' : 'Play' }));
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
      x.state === 'making' ? h('span', { class: 'cvf-sp-chip cvf-sp-chip-rec', text: `Generating ${x.j?.progress || 0}%` }) : null,
    ].filter(Boolean);
    const excerpt = (n.prompt || '').trim();
    const shortPrompt = excerpt.length > 220 ? `${excerpt.slice(0, 217)}…` : excerpt;
    put(animaticEl,
      thumbs.length
        ? h('div', { class: 'cvf-sp-refs' }, thumbs.map((t) => h('figure', { class: 'cvf-sp-ref' }, h('img', { src: t.src, alt: '' }), h('figcaption', { text: `@${t.name}` }))))
        : null,
      h('div', { class: 'cvf-sp-anim-copy' },
        h('div', { class: 'cvf-sp-anim-meta' }, ...pills),
        h('h3', { class: 'cvf-sp-anim-title', text: `Clip ${String(idx + 1).padStart(2, '0')} · ${api.titleOf(n)}` }),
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
    if (loopOne) { loadShot(cur, true); return; }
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
    shotBadge.textContent = `Clip ${String(cur + 1).padStart(2, '0')} / ${String(totalShots).padStart(2, '0')}`;
    stateBadge.textContent = x.state === 'done'
      ? `${resLabel(x.j.res)} · Rendered`
      : x.state === 'making' ? 'Generating…' : 'Storyboard preview';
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
  loopBtn.addEventListener('click', () => { loopOne = !loopOne; loopBtn.dataset.on = loopOne ? '1' : '0'; });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    videoEl.muted = muted;
    put(muteBtn, icon(muted ? 'mute' : 'sound', { size: 15 }));
  });
  fsBtn.addEventListener('click', () => goFullscreen(videoEl.hidden ? stage : videoEl));
  if (refineBtn) refineBtn.addEventListener('click', () => { const x = rows[cur]; if (x) onRefineShot(cur, x.n); });

  if (totalShots) loadShot(cur, false);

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

// 1:1 Smart Preview Modal (matches Drama Studio's dark Smart preview lightbox with player + Preview video / Clip frame strip)
export function openSmartPreviewModal({ api, rows = [], assets = [], startIndex = 0, onRefineShot = null } = {}) {
  if (!rows.length) return null;
  const d = dialog({ title: 'Smart preview', size: 'lg', cls: 'cvf-sp-dlg' });
  const playerHost = h('div', { class: 'cvf-sp-dlg-player' });
  const stripCards = new Map();
  let player = null;

  const totalSecs = rows.reduce((t, x) => t + (Number(x.j?.seconds || x.n.seconds) || 5), 0);
  const fullTile = h('button', { type: 'button', class: 'cvf-sp-frame-tile', dataset: { active: '1' } },
    h('div', { class: 'cvf-sp-frame-pic' },
      rows[0]?.state === 'done' && rows[0].j?.poster ? h('img', { src: posterUrl(rows[0].j.id), alt: '' }) : icon('play', { size: 22 }),
      h('span', { class: 'cvf-sp-frame-dur vs-num', text: clock(totalSecs) })),
    h('span', { class: 'cvf-sp-frame-lbl', text: 'Preview video' }));
  fullTile.addEventListener('click', () => player?.jump(0, true));

  const clipTiles = rows.map((x, i) => {
    const thumb = x.state === 'done' && x.j?.poster
      ? h('img', { src: posterUrl(x.j.id), alt: '' })
      : icon('film2', { size: 18 });
    const tile = h('button', { type: 'button', class: 'cvf-sp-frame-tile', dataset: { active: '0' } },
      h('div', { class: 'cvf-sp-frame-pic' }, thumb, h('span', { class: 'cvf-sp-frame-dur vs-num', text: `${x.j?.seconds || x.n.seconds || 5}s` })),
      h('span', { class: 'cvf-sp-frame-lbl', text: `Clip ${i + 1} · ${api.titleOf(x.n)}` }));
    tile.addEventListener('click', () => player?.jump(i, true));
    stripCards.set(i, tile);
    return tile;
  });

  const stripBox = h('div', { class: 'cvf-sp-strip-wrap' },
    h('h3', { class: 'cvf-sp-strip-h', text: 'Preview video' }),
    h('div', { class: 'cvf-sp-strip' }, fullTile, ...clipTiles));

  add(d.body, playerHost, stripBox);

  player = mountSmartPreview(playerHost, {
    api,
    rows,
    assets,
    compact: false,
    startIndex,
    onJumpShot: (idx) => {
      fullTile.dataset.active = '0';
      for (const [k, el] of stripCards) el.dataset.active = k === idx ? '1' : '0';
    },
    onRefineShot: onRefineShot ? (idx, node) => { d.close(); onRefineShot(idx, node); } : null,
  });

  d.done.then(() => player?.destroy());
  return d;
}

// 1:1 Render Full Video Modal (Merging clips progress bar → Full Episode MP4 player + Download button)
export function openRenderFullModal({ api, rows = [], joinedFilm = null, joining = null, onStartJoin = null } = {}) {
  const d = dialog({ title: 'Render full video', size: 'lg', cls: 'cvf-render-dlg' });
  const body = h('div', { class: 'cvf-render-body' });
  add(d.body, body);

  function renderState({ film = joinedFilm, prog = joining } = {}) {
    if (film) {
      const doneFirst = rows.find((x) => x.state === 'done' && x.j?.poster);
      const ratio = RATIOS[rows[0]?.j?.ratio || rows[0]?.n?.ratio] || RATIOS['16:9'];
      const v = h('video', {
        class: 'cvf-render-video',
        src: joinUrl(film.id),
        poster: doneFirst ? posterUrl(doneFirst.j.id) : undefined,
        controls: true, playsInline: true, preload: 'metadata',
        attrs: { 'aria-label': api.title() },
      });
      v.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
      const dlBtn = btn('Download', { kind: 'primary', size: 'md', icon: 'download' });
      dlBtn.addEventListener('click', () => busy(dlBtn, 'Downloading…', async () => {
        try { await saveJoin(film.id, film, api.title()); } catch { toast('The download stopped. Try again.', 'bad'); }
      }));
      put(body,
        h('div', { class: 'cvf-render-stage' }, v),
        h('div', { class: 'cvf-render-foot' },
          btn('Fullscreen', { kind: 'secondary', size: 'md', icon: 'fit', on: { click: () => goFullscreen(v) } }),
          dlBtn));
      return;
    }
    if (prog) {
      const bar = h('i');
      bar.style.width = `${Math.max(5, prog.p || 5)}%`;
      put(body,
        h('div', { class: 'cvf-render-prog' },
          h('strong', { text: prog.error ? 'Could not merge clips' : (prog.words || 'Merging clips…') }),
          prog.error
            ? h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: prog.error })
            : h('div', { class: 'cvs-bar' }, bar),
          prog.error && onStartJoin
            ? btn('Retry merge', { kind: 'primary', size: 'sm', icon: 'refresh', on: { click: () => onStartJoin() } })
            : h('p', { class: 'vs-hint', text: 'Composing your finished clips into one seamless MP4 (Free · 0 credits)…' })));
      return;
    }
    const doneRows = rows.filter((x) => x.state === 'done');
    const partial = doneRows.length < rows.length;
    put(body,
      h('div', { class: 'cvf-render-confirm' },
        h('h3', { class: 'vs-h3', text: 'Render the full video?' }),
        h('p', { class: 'vs-muted', text: partial ? `${doneRows.length} of ${rows.length} clips are rendered. Only the finished clips will be merged into one MP4 for free.` : `All ${doneRows.length} clips will be merged into one seamless MP4 for free (0 extra credits).` }),
        h('div', { class: 'vs-actions' },
          btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }),
          btn('Continue', { kind: 'primary', icon: 'film2', on: { click: () => onStartJoin?.() } }))));
  }

  renderState({ film: joinedFilm, prog: joining });
  return { dialog: d, update: renderState, close: () => d.close() };
}
