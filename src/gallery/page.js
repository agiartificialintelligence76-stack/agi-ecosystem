// Gallery & Season 1 (gallery.html): Season 1 episode cards + synopsis <dialog>, working HTML5 audio
// discography jukebox (9 tracks, clean single-track switching), filterable showcase grid (Episodes / Studio Clips /
// Sheet Art / Submit Remix), interactive Ep. 4 finale preview poll (localStorage), and weekly "Cast AGI-1"
// bounties + transparent 50/50 Blockscout treasury card.
// Strictly CSP-compliant: zero inline scripts and zero inline style attributes.
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/layout.css';
import '../styles/sections.css';
import '../styles/footer.css';
import '../styles/diary.css';      // (the short safety paragraph above the bottom bar)
import '../styles/pop.css';        // Pop mode: the bold look, only while it's switched on
import '../styles/gallery.css';
import { startTheme } from '../theme.js';
import { startMenu } from '../menu.js';
import {
  SEASON_1,
  DISCOGRAPHY,
  FINALE_POLL,
  BOUNTY_RULES,
  REMIX_SPOTS,
  SHOWCASE_TABS,
} from './data.js';

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l11-7.2c.6-.4.6-1.2 0-1.6l-11-7.2C7.9 3.5 7 4 7 4.8Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.5 5h4v14h-4V5Zm7 0h4v14h-4V5Z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14.5 5-7 7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9.5 5 7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  skipPrev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 5h2.2v14H6V5Zm3.8 7 9.2 6.4V5.6L9.8 12Z"/></svg>',
  skipNext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.8 5H18v14h-2.2V5ZM5 5.6v12.8L14.2 12 5 5.6Z"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="9" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.9"/><path d="M5 15V6a2 2 0 0 1 2-2h9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 5h5v5M19 5l-9 9M10 7H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 18V6.5l10-2V16" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" stroke="currentColor" stroke-width="1.9"/><circle cx="16.5" cy="16" r="2.5" stroke="currentColor" stroke-width="1.9"/></svg>',
};

const TAB_OF = Object.fromEntries(SHOWCASE_TABS.map((t) => [t.hash, t.key]));
const HASH_OF = Object.fromEntries(SHOWCASE_TABS.map((t) => [t.key, t.hash]));

const el = (tag, cls, attrs = {}) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  }
  return node;
};

const clock = (secs) => {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const total = Math.floor(secs);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const canPeek = () => matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion() && !navigator.connection?.saveData;

// Shared state
let activeTab = 'all';
let peekCleanups = [];
let epIndex = 0;
let mediaItems = [];
let mediaIndex = 0;

// Audio jukebox state (single shared HTMLAudioElement prevents overlapping playback)
const audio = new Audio();
audio.preload = 'none';
let currentTrackIndex = 0;
let isPlaying = false;
let isScrubbing = false;
let jukeboxUI = null;

// Dialog refs
let epDlg, epPoster, epCode, epStatus, epRuntime, epTitle, epFormat, epBody, epOutfit, epCast, epTrackBtn, epCtaLink, epPrevBtn, epNextBtn;
let mediaDlg, mediaStage, mediaKind, mediaTitle, mediaNote, mediaCount, mediaDlBtn, mediaActionLink, mediaPrevBtn, mediaNextBtn;

startTheme();
startMenu();
init();

function init() {
  updateCounts();
  buildEpDialog();
  buildMediaDialog();
  renderShowcaseTabs();
  renderEpisodes();
  renderJukebox();
  renderPoll();
  renderBounties();

  const initialHash = location.hash.slice(1);
  selectShowcaseTab(TAB_OF[initialHash] || 'all', false);

  addEventListener('hashchange', () => {
    const key = TAB_OF[location.hash.slice(1)];
    if (key) selectShowcaseTab(key, false);
  });
}

function updateCounts() {
  const counts = {
    episodes: SEASON_1.length,
    tracks: DISCOGRAPHY.length,
  };
  for (const node of document.querySelectorAll('[data-gl-count]')) {
    const val = counts[node.dataset.glCount];
    if (val !== undefined) node.textContent = String(val);
  }
}

// =========================================================================
// 1. FILTERABLE SHOWCASE GRID (All / Episodes / Studio Clips / Sheet Art / Submit Remix)
// =========================================================================

function renderShowcaseTabs() {
  const list = document.querySelector('[data-gl-tabs]');
  if (!list) return;
  list.replaceChildren();

  for (const tab of SHOWCASE_TABS) {
    const count = tab.key === 'all'
      ? REMIX_SPOTS.length
      : REMIX_SPOTS.filter((item) => item.category === tab.key).length;
    const btn = el('button', 'gl-tab', {
      type: 'button',
      role: 'tab',
      id: `gl-tab-${tab.key}`,
      'data-tab': tab.key,
      'aria-selected': 'false',
      tabindex: '-1',
      title: `${tab.label} (${count})`,
    });
    btn.textContent = tab.label;
    btn.addEventListener('click', () => selectShowcaseTab(tab.key, true));
    list.append(btn);
  }

  list.addEventListener('keydown', (e) => {
    const keys = SHOWCASE_TABS.map((t) => t.key);
    const i = keys.indexOf(activeTab);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const nextKey = keys[(to + keys.length) % keys.length];
    selectShowcaseTab(nextKey, true);
    document.getElementById(`gl-tab-${nextKey}`)?.focus();
  });
}

function selectShowcaseTab(key, fromClick) {
  activeTab = key;
  for (const btn of document.querySelectorAll('.gl-tab')) {
    const on = btn.dataset.tab === key;
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
    btn.tabIndex = on ? 0 : -1;
  }
  renderShowcaseGrid(key);

  const panel = document.querySelector('[data-gl-showcase]');
  panel?.setAttribute('aria-labelledby', `gl-tab-${key}`);

  const note = document.querySelector('[data-gl-showcase-note]');
  if (note) {
    const notes = {
      all: 'Click any frame, clip, or sheet to inspect full-screen.',
      episodes: 'Season 1 key art — tap any frame to read its full episode synopsis.',
      clips: 'Official AGI Studio MP4 cuts — click to play with sound or download.',
      sheets: 'Verified 4K & 2K character sheets — click to inspect or download PNGs.',
      submit: 'Weekly spotlights open now — tag @agi1dotapp with #CastAGI1 on X.',
    };
    note.textContent = notes[key] || notes.all;
  }

  if (fromClick) {
    history.replaceState(null, '', key === 'all' ? `${location.pathname}${location.search}` : `#${HASH_OF[key]}`);
    const showcase = document.getElementById('showcase');
    const bar = document.querySelector('.gl-bar');
    if (showcase && bar && bar.getBoundingClientRect().top <= 80) {
      showcase.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }
}

function renderShowcaseGrid(key) {
  const root = document.querySelector('[data-gl-showcase]');
  if (!root) return;
  for (const stop of peekCleanups.splice(0)) stop();

  const items = key === 'all'
    ? REMIX_SPOTS
    : REMIX_SPOTS.filter((item) => item.category === key);

  const grid = el('ul', 'gl-grid', { role: 'list' });
  for (const item of items) {
    grid.append(item.kind === 'cta' ? makeSubmitCard(item) : makeSpotCard(item, items));
  }
  root.replaceChildren(grid);
}

function makeSpotCard(item, visibleItems) {
  const li = el('li', `gl-card gl-card-${item.kind}`, { 'data-spot': item.id });
  const isVid = item.kind === 'video';
  const openBtn = el('button', 'gl-open', {
    type: 'button',
    'aria-label': `${isVid ? 'Play clip' : item.kind === 'episode' ? 'Open episode' : 'Inspect sheet'}: ${item.title}`,
  });

  const thumb = el('img', 'gl-thumb', {
    src: item.poster,
    alt: '',
    loading: 'lazy',
    decoding: 'async',
    width: 720,
    height: 405,
  });
  openBtn.append(thumb);

  const badge = el('span', `gl-badge gl-badge-${item.category}`);
  badge.textContent = item.badge;
  openBtn.append(badge);

  if (isVid) {
    const play = el('span', 'gl-play', { 'aria-hidden': 'true' });
    play.innerHTML = ICON.play;
    openBtn.append(play);
    const tag = el('span', 'gl-chip-time');
    tag.textContent = 'MP4';
    openBtn.append(tag);
    peekCleanups.push(attachHoverPeek(li, openBtn, item.src));
  }

  openBtn.addEventListener('click', () => {
    if (item.kind === 'episode' && item.episodeId) {
      const idx = SEASON_1.findIndex((ep) => ep.id === item.episodeId);
      if (idx >= 0) { openEpModal(idx); return; }
    }
    const viewable = visibleItems.filter((x) => x.kind !== 'cta');
    openMediaModal(viewable, item.id);
  });

  const body = el('div', 'gl-card-body');
  const words = el('div', 'gl-card-words');
  const name = el('p', 'gl-card-name');
  name.textContent = item.title;
  name.title = item.title;
  const note = el('p', 'gl-card-note');
  note.textContent = item.note;
  words.append(name, note);

  const dl = el('a', 'gl-dl', {
    href: item.src,
    download: item.downloadName || '',
    'aria-label': `Download ${item.title}`,
    title: 'Download',
  });
  dl.innerHTML = ICON.down;

  body.append(words, dl);
  li.append(openBtn, body);
  return li;
}

function makeSubmitCard(item) {
  const li = el('li', 'gl-card gl-card-cta', { 'data-spot': item.id });
  const top = el('div', 'gl-cta-top');
  const badge = el('span', 'gl-badge gl-badge-submit');
  badge.textContent = item.badge;
  const title = el('h3', 'gl-cta-title');
  title.textContent = item.title;
  const note = el('p', 'gl-cta-note');
  note.textContent = item.note;
  top.append(badge, title, note);

  const foot = el('div', 'gl-cta-foot');
  const attrs = { href: item.href };
  if (item.external) {
    attrs.target = '_blank';
    attrs.rel = 'noopener noreferrer';
  }
  const link = el('a', 'btn btn-primary btn-sm gl-cta-btn', attrs);
  link.textContent = item.ctaLabel;
  foot.append(link);

  li.append(top, foot);
  return li;
}

function attachHoverPeek(li, btn, src) {
  let timer = 0;
  let vid = null;
  const start = () => {
    if (vid) return;
    vid = el('video', 'gl-peek', {
      muted: true,
      playsinline: true,
      loop: true,
      preload: 'auto',
      'aria-hidden': 'true',
      tabindex: '-1',
    });
    vid.muted = true;
    vid.src = src;
    btn.append(vid);
    vid.play().then(() => li.classList.add('is-peeking')).catch(() => {});
  };
  const stop = () => {
    clearTimeout(timer);
    if (!vid) return;
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    vid.remove();
    vid = null;
    li.classList.remove('is-peeking');
  };
  const onEnter = () => { if (canPeek()) timer = setTimeout(start, 260); };
  li.addEventListener('mouseenter', onEnter);
  li.addEventListener('mouseleave', stop);
  return () => {
    li.removeEventListener('mouseenter', onEnter);
    li.removeEventListener('mouseleave', stop);
    stop();
  };
}

// =========================================================================
// 2. SEASON 1 EPISODE CARDS + SYNOPSIS <dialog> MODAL
// =========================================================================

function renderEpisodes() {
  const root = document.querySelector('[data-gl-episodes]');
  if (!root) return;
  const list = el('ol', 'gl-ep-grid', { role: 'list' });

  SEASON_1.forEach((ep, index) => {
    const li = el('li', `gl-ep-card${index === 0 ? ' gl-ep-lead' : ''}`, { id: `episode-${ep.id}` });
    const mediaBtn = el('button', 'gl-ep-media', {
      type: 'button',
      'aria-label': `Open synopsis for ${ep.ep}: ${ep.title}`,
    });
    const img = el('img', 'gl-ep-img', {
      src: ep.poster,
      alt: ep.posterAlt,
      loading: index === 0 ? 'eager' : 'lazy',
      decoding: 'async',
      width: 1344,
      height: 756,
    });
    const code = el('span', 'gl-ep-code mono');
    code.textContent = ep.ep;
    const dur = el('span', 'gl-chip-time');
    dur.textContent = ep.runtime;
    mediaBtn.append(img, code, dur);
    mediaBtn.addEventListener('click', () => openEpModal(index));

    const body = el('div', 'gl-ep-body');
    const meta = el('div', 'gl-ep-meta');
    const status = el('span', `gl-ep-status gl-ep-status-${ep.status}`);
    status.textContent = ep.statusLabel;
    const fmt = el('span', 'gl-ep-fmt mono');
    fmt.textContent = ep.format;
    meta.append(status, fmt);

    const h3 = el('h3', 'gl-ep-title');
    h3.textContent = ep.title;
    const log = el('p', 'gl-ep-log');
    log.textContent = ep.logline;

    const actions = el('div', 'gl-ep-acts');
    const openSyn = el('button', 'gl-ep-btn', { type: 'button' });
    openSyn.textContent = 'Read synopsis';
    openSyn.addEventListener('click', () => openEpModal(index));

    const linkedTrack = DISCOGRAPHY.findIndex((t) => t.id === ep.trackId);
    if (linkedTrack >= 0) {
      const playTrack = el('button', 'gl-ep-track-btn', {
        type: 'button',
        'aria-label': `Play ${DISCOGRAPHY[linkedTrack].title} in jukebox`,
      });
      playTrack.innerHTML = `${ICON.music}<span>Play track</span>`;
      playTrack.addEventListener('click', () => {
        playTrackByIndex(linkedTrack, true);
        document.getElementById('discography')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      });
      actions.append(openSyn, playTrack);
    } else {
      actions.append(openSyn);
    }

    body.append(meta, h3, log, actions);
    li.append(mediaBtn, body);
    list.append(li);
  });

  root.replaceChildren(list);
}

function buildEpDialog() {
  epDlg = el('dialog', 'gl-dialog gl-ep-dlg', { 'aria-labelledby': 'gl-ep-dlg-title' });
  const card = el('div', 'gl-ep-dlg-in');

  const close = el('button', 'gl-dlg-close', { type: 'button', 'aria-label': 'Close episode synopsis' });
  close.innerHTML = ICON.close;

  const visual = el('div', 'gl-ep-dlg-visual');
  epPoster = el('img', 'gl-ep-dlg-poster', { alt: '', width: 1344, height: 756 });
  epPrevBtn = el('button', 'gl-dlg-nav gl-dlg-prev', { type: 'button', 'aria-label': 'Previous episode' });
  epPrevBtn.innerHTML = ICON.prev;
  epNextBtn = el('button', 'gl-dlg-nav gl-dlg-next', { type: 'button', 'aria-label': 'Next episode' });
  epNextBtn.innerHTML = ICON.next;
  visual.append(epPoster, epPrevBtn, epNextBtn);

  const content = el('div', 'gl-ep-dlg-content');
  const head = el('div', 'gl-ep-dlg-head');
  epCode = el('span', 'gl-ep-code mono');
  epStatus = el('span', 'gl-ep-status');
  epRuntime = el('span', 'gl-ep-fmt mono');
  head.append(epCode, epStatus, epRuntime);

  epTitle = el('h2', 'gl-ep-dlg-title', { id: 'gl-ep-dlg-title' });
  epFormat = el('p', 'gl-ep-dlg-fmt');
  epBody = el('div', 'gl-ep-dlg-body');

  const details = el('dl', 'gl-ep-dlg-specs');
  const dtOutfit = el('dt', 'gl-ep-spec-k'); dtOutfit.textContent = 'Canon outfit';
  epOutfit = el('dd', 'gl-ep-spec-v');
  const dtCast = el('dt', 'gl-ep-spec-k'); dtCast.textContent = 'Featuring';
  epCast = el('dd', 'gl-ep-spec-v');
  details.append(dtOutfit, epOutfit, dtCast, epCast);

  const foot = el('div', 'gl-ep-dlg-foot');
  epTrackBtn = el('button', 'btn btn-primary btn-sm gl-ep-dlg-play', { type: 'button' });
  epCtaLink = el('a', 'btn btn-ghost btn-sm gl-ep-dlg-cta');
  foot.append(epTrackBtn, epCtaLink);

  content.append(head, epTitle, epFormat, epBody, details, foot);
  card.append(visual, content);
  epDlg.append(close, card);
  document.body.append(epDlg);

  close.addEventListener('click', () => epDlg.close());
  epPrevBtn.addEventListener('click', () => stepEpisode(-1));
  epNextBtn.addEventListener('click', () => stepEpisode(1));
  epDlg.addEventListener('click', (e) => { if (e.target === epDlg) epDlg.close(); });
  epDlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepEpisode(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepEpisode(1); }
  });
}

function openEpModal(index) {
  epIndex = (index + SEASON_1.length) % SEASON_1.length;
  renderEpModal();
  if (!epDlg.open) epDlg.showModal();
}

function stepEpisode(delta) {
  epIndex = (epIndex + delta + SEASON_1.length) % SEASON_1.length;
  renderEpModal();
}

function renderEpModal() {
  const ep = SEASON_1[epIndex];
  if (!ep) return;
  epPoster.src = ep.poster;
  epPoster.alt = ep.posterAlt;
  epCode.textContent = ep.ep;
  epStatus.textContent = ep.statusLabel;
  epStatus.className = `gl-ep-status gl-ep-status-${ep.status}`;
  epRuntime.textContent = ep.runtime;
  epTitle.textContent = ep.title;
  epFormat.textContent = ep.format;
  epBody.replaceChildren(...ep.synopsis.map((para) => {
    const p = el('p', 'gl-ep-dlg-p');
    p.textContent = para;
    return p;
  }));
  epOutfit.textContent = ep.outfit;
  epCast.textContent = ep.cast.join(' · ');

  const trackIdx = DISCOGRAPHY.findIndex((t) => t.id === ep.trackId);
  if (trackIdx >= 0) {
    const track = DISCOGRAPHY[trackIdx];
    epTrackBtn.hidden = false;
    epTrackBtn.textContent = `Play "${track.title}"`;
    epTrackBtn.onclick = () => {
      epDlg.close();
      playTrackByIndex(trackIdx, true);
      document.getElementById('discography')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    };
  } else {
    epTrackBtn.hidden = true;
  }

  epCtaLink.href = ep.ctaHref;
  epCtaLink.textContent = ep.ctaLabel;
  epCtaLink.onclick = () => {
    if (ep.ctaHref.startsWith('#')) epDlg.close();
  };
}

// =========================================================================
// 3. MEDIA LIGHTBOX <dialog> (Studio Clips MP4 + Sheet Art PNG)
// =========================================================================

function buildMediaDialog() {
  mediaDlg = el('dialog', 'gl-dialog gl-viewer', { 'aria-labelledby': 'gl-v-title' });
  const wrap = el('div', 'gl-v-in');
  mediaStage = el('div', 'gl-v-stage');

  mediaPrevBtn = el('button', 'gl-dlg-nav gl-dlg-prev', { type: 'button', 'aria-label': 'Previous item' });
  mediaPrevBtn.innerHTML = ICON.prev;
  mediaNextBtn = el('button', 'gl-dlg-nav gl-dlg-next', { type: 'button', 'aria-label': 'Next item' });
  mediaNextBtn.innerHTML = ICON.next;

  const close = el('button', 'gl-dlg-close', { type: 'button', 'aria-label': 'Close viewer' });
  close.innerHTML = ICON.close;

  const bar = el('div', 'gl-v-bar');
  const words = el('div', 'gl-v-words');
  mediaKind = el('p', 'gl-v-kind mono');
  mediaTitle = el('h2', 'gl-v-title', { id: 'gl-v-title' });
  mediaNote = el('p', 'gl-v-note');
  words.append(mediaKind, mediaTitle, mediaNote);

  const acts = el('div', 'gl-v-acts');
  mediaCount = el('span', 'gl-v-count mono');
  mediaActionLink = el('a', 'gl-v-btn', { hidden: true });
  mediaDlBtn = el('a', 'gl-v-btn gl-v-main', { title: 'Download' });
  mediaDlBtn.innerHTML = `${ICON.down}<span>Download</span>`;
  acts.append(mediaCount, mediaActionLink, mediaDlBtn);

  bar.append(words, acts);
  wrap.append(mediaStage, bar);
  mediaDlg.append(close, wrap);
  document.body.append(mediaDlg);

  close.addEventListener('click', () => mediaDlg.close());
  mediaPrevBtn.addEventListener('click', () => stepMedia(-1));
  mediaNextBtn.addEventListener('click', () => stepMedia(1));
  mediaDlg.addEventListener('click', (e) => { if (e.target === mediaDlg) mediaDlg.close(); });
  mediaDlg.addEventListener('close', clearMediaStage);
  mediaDlg.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLVideoElement && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepMedia(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepMedia(1); }
  });
}

function openMediaModal(items, id) {
  mediaItems = items;
  mediaIndex = Math.max(0, items.findIndex((item) => item.id === id));
  renderMediaModal();
  if (!mediaDlg.open) mediaDlg.showModal();
}

function stepMedia(delta) {
  if (mediaItems.length < 2) return;
  mediaIndex = (mediaIndex + delta + mediaItems.length) % mediaItems.length;
  renderMediaModal();
}

function renderMediaModal() {
  const item = mediaItems[mediaIndex];
  if (!item) return;
  clearMediaStage();

  let media;
  if (item.kind === 'video') {
    pauseJukebox(); // Avoid playing video sound over jukebox audio
    media = el('video', 'gl-v-media', {
      controls: true,
      autoplay: true,
      playsinline: true,
      preload: 'auto',
      poster: item.poster,
    });
    media.src = item.src;
    media.play?.().catch(() => {});
  } else {
    media = el('img', 'gl-v-media', {
      src: item.src,
      alt: `${item.title}: ${item.note}`,
      decoding: 'async',
    });
  }

  mediaStage.append(mediaPrevBtn, media, mediaNextBtn);
  mediaPrevBtn.hidden = mediaNextBtn.hidden = mediaItems.length < 2;
  mediaKind.textContent = item.badge;
  mediaTitle.textContent = item.title;
  mediaNote.textContent = item.note;
  mediaCount.textContent = `${mediaIndex + 1} / ${mediaItems.length}`;
  mediaDlBtn.href = item.src;
  mediaDlBtn.setAttribute('download', item.downloadName || '');
  mediaDlBtn.setAttribute('aria-label', `Download ${item.title}`);

  if (item.actionHref) {
    mediaActionLink.hidden = false;
    mediaActionLink.href = item.actionHref;
    mediaActionLink.textContent = item.actionLabel || 'Open';
  } else {
    mediaActionLink.hidden = true;
  }
}

function clearMediaStage() {
  for (const v of mediaStage.querySelectorAll('video')) {
    v.pause();
    v.removeAttribute('src');
    v.load();
  }
  for (const child of [...mediaStage.children]) {
    if (child !== mediaPrevBtn && child !== mediaNextBtn) child.remove();
  }
}

// =========================================================================
// 4. WORKING HTML5 AUDIO DISCOGRAPHY JUKEBOX
// =========================================================================

function renderJukebox() {
  const root = document.querySelector('[data-gl-jukebox]');
  if (!root) return;

  const deck = el('div', 'gl-deck');
  const artWrap = el('div', 'gl-deck-art-wrap');
  const art = el('img', 'gl-deck-art', {
    src: DISCOGRAPHY[0].cover,
    alt: '',
    width: 144,
    height: 144,
  });
  const eq = el('span', 'gl-eq', { 'aria-hidden': 'true' });
  eq.append(el('i', 'gl-eq-bar'), el('i', 'gl-eq-bar'), el('i', 'gl-eq-bar'));
  artWrap.append(art, eq);

  const info = el('div', 'gl-deck-info');
  const era = el('p', 'gl-deck-era mono');
  const title = el('h3', 'gl-deck-title');
  const note = el('p', 'gl-deck-note');
  const status = el('p', 'gl-deck-status', { role: 'status', 'aria-live': 'polite' });

  const controls = el('div', 'gl-deck-controls');
  const prevBtn = el('button', 'gl-ctrl-btn', { type: 'button', 'aria-label': 'Previous track' });
  prevBtn.innerHTML = ICON.skipPrev;
  const playBtn = el('button', 'gl-ctrl-btn gl-ctrl-main', { type: 'button', 'aria-label': 'Play track' });
  playBtn.innerHTML = ICON.play;
  const nextBtn = el('button', 'gl-ctrl-btn', { type: 'button', 'aria-label': 'Next track' });
  nextBtn.innerHTML = ICON.skipNext;

  const scrubWrap = el('div', 'gl-scrub-wrap');
  const elapsed = el('span', 'gl-time mono');
  elapsed.textContent = '0:00';
  const seek = el('input', 'gl-seek', {
    type: 'range',
    min: '0',
    max: '1000',
    value: '0',
    'aria-label': 'Seek audio position',
  });
  const total = el('span', 'gl-time mono');
  total.textContent = DISCOGRAPHY[0].duration;
  scrubWrap.append(elapsed, seek, total);

  controls.append(prevBtn, playBtn, nextBtn, scrubWrap);
  info.append(era, title, note, controls, status);
  deck.append(artWrap, info);

  const list = el('ol', 'gl-tracks', { role: 'list' });
  const rows = DISCOGRAPHY.map((track, idx) => {
    const li = el('li', 'gl-track', { 'data-track': track.id });
    const btn = el('button', 'gl-track-btn', {
      type: 'button',
      'aria-label': `Play ${track.title}`,
    });
    const num = el('span', 'gl-track-num mono');
    num.textContent = track.num;
    const icon = el('span', 'gl-track-ic', { 'aria-hidden': 'true' });
    icon.innerHTML = ICON.play;

    const text = el('span', 'gl-track-text');
    const tName = el('span', 'gl-track-name');
    tName.textContent = track.title;
    const tMeta = el('span', 'gl-track-meta');
    tMeta.textContent = `${track.era} · ${track.note}`;
    text.append(tName, tMeta);

    const badge = el('span', 'gl-track-badge mono');
    badge.textContent = track.badge;
    const dur = el('span', 'gl-track-dur mono');
    dur.textContent = track.duration;

    btn.append(num, icon, text, badge, dur);
    btn.addEventListener('click', () => toggleTrack(idx));

    const dl = el('a', 'gl-track-dl', {
      href: track.src,
      download: track.src.split('/').pop(),
      'aria-label': `Download ${track.title} MP3`,
      title: 'Download MP3',
    });
    dl.innerHTML = ICON.down;

    li.append(btn, dl);
    list.append(li);
    return { li, btn, icon };
  });

  root.replaceChildren(deck, list);
  jukeboxUI = { deck, art, era, title, note, status, playBtn, elapsed, seek, total, rows };

  prevBtn.addEventListener('click', () => playTrackByIndex((currentTrackIndex - 1 + DISCOGRAPHY.length) % DISCOGRAPHY.length, true));
  nextBtn.addEventListener('click', () => playTrackByIndex((currentTrackIndex + 1) % DISCOGRAPHY.length, true));
  playBtn.addEventListener('click', () => toggleTrack(currentTrackIndex));

  seek.addEventListener('pointerdown', () => { isScrubbing = true; });
  seek.addEventListener('pointerup', () => { isScrubbing = false; });
  seek.addEventListener('input', () => {
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : DISCOGRAPHY[currentTrackIndex].seconds;
    const target = (Number(seek.value) / 1000) * dur;
    elapsed.textContent = clock(target);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = target;
    }
  });
  seek.addEventListener('change', () => { isScrubbing = false; });

  // HTML5 Audio lifecycle events
  audio.addEventListener('loadedmetadata', () => {
    if (!jukeboxUI) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      jukeboxUI.total.textContent = clock(audio.duration);
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (!jukeboxUI || isScrubbing) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : DISCOGRAPHY[currentTrackIndex].seconds;
    const cur = audio.currentTime || 0;
    jukeboxUI.elapsed.textContent = clock(cur);
    if (dur > 0) jukeboxUI.seek.value = String(Math.min(1000, Math.round((cur / dur) * 1000)));
  });

  audio.addEventListener('play', () => {
    isPlaying = true;
    syncJukeboxUI();
  });

  audio.addEventListener('pause', () => {
    isPlaying = false;
    syncJukeboxUI();
  });

  audio.addEventListener('ended', () => {
    const next = (currentTrackIndex + 1) % DISCOGRAPHY.length;
    playTrackByIndex(next, true);
  });

  audio.addEventListener('error', () => {
    const track = DISCOGRAPHY[currentTrackIndex];
    isPlaying = false;
    syncJukeboxUI();
    if (jukeboxUI && track) {
      jukeboxUI.status.textContent = track.id === 'open-source-heart'
        ? 'Open Source Heart MP3 master is uploading soon — tap any of the 8 catalog tracks below to listen right now.'
        : `Could not load ${track.title} right now. Try another track below.`;
    }
  });

  syncJukeboxUI();
}

function toggleTrack(index) {
  if (index === currentTrackIndex && audio.src) {
    if (audio.paused) {
      if (jukeboxUI) jukeboxUI.status.textContent = '';
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
    return;
  }
  playTrackByIndex(index, true);
}

function playTrackByIndex(index, autoplay) {
  const track = DISCOGRAPHY[index];
  if (!track) return;
  // Cleanly stop previous track before switching
  audio.pause();
  audio.currentTime = 0;
  currentTrackIndex = index;
  isPlaying = false;
  if (jukeboxUI) {
    jukeboxUI.status.textContent = '';
    jukeboxUI.elapsed.textContent = '0:00';
    jukeboxUI.seek.value = '0';
    jukeboxUI.total.textContent = track.duration;
  }
  audio.src = track.src;
  audio.load();
  syncJukeboxUI();
  if (autoplay) {
    audio.play().catch(() => {});
  }
}

function pauseJukebox() {
  if (!audio.paused) audio.pause();
}

function syncJukeboxUI() {
  if (!jukeboxUI) return;
  const track = DISCOGRAPHY[currentTrackIndex];
  jukeboxUI.art.src = track.cover;
  jukeboxUI.era.textContent = `${track.num} / ${String(DISCOGRAPHY.length).padStart(2, '0')} · ${track.era}`;
  jukeboxUI.title.textContent = track.title;
  jukeboxUI.note.textContent = track.note;
  jukeboxUI.deck.classList.toggle('is-playing', isPlaying);
  jukeboxUI.playBtn.innerHTML = isPlaying ? ICON.pause : ICON.play;
  jukeboxUI.playBtn.setAttribute('aria-label', isPlaying ? `Pause ${track.title}` : `Play ${track.title}`);

  jukeboxUI.rows.forEach((row, idx) => {
    const active = idx === currentTrackIndex;
    const playingHere = active && isPlaying;
    row.li.classList.toggle('is-active', active);
    row.li.classList.toggle('is-playing', playingHere);
    row.icon.innerHTML = playingHere ? ICON.pause : ICON.play;
    row.btn.setAttribute('aria-pressed', playingHere ? 'true' : 'false');
    row.btn.setAttribute('aria-label', `${playingHere ? 'Pause' : 'Play'} ${DISCOGRAPHY[idx].title}`);
  });
}

// =========================================================================
// 5. INTERACTIVE EP. 4 FINALE PREVIEW POLL (localStorage + /vote handoff)
// =========================================================================

function readPollChoice() {
  try {
    const saved = localStorage.getItem(FINALE_POLL.storageKey);
    return FINALE_POLL.options.some((o) => o.id === saved) ? saved : null;
  } catch {
    return null;
  }
}

function savePollChoice(id) {
  try {
    if (id) localStorage.setItem(FINALE_POLL.storageKey, id);
    else localStorage.removeItem(FINALE_POLL.storageKey);
  } catch { /* private browsing: in-memory preview still updates */ }
}

function renderPoll() {
  const root = document.querySelector('[data-gl-poll]');
  if (!root) return;
  let picked = readPollChoice();

  const card = el('div', 'gl-poll-card');
  const head = el('div', 'gl-poll-head');
  const kicker = el('p', 'kicker');
  kicker.textContent = FINALE_POLL.kicker;
  const title = el('h2', 'gl-sec-title', { id: 'gl-poll-title' });
  title.textContent = FINALE_POLL.title;
  const lede = el('p', 'gl-poll-lede');
  lede.textContent = FINALE_POLL.lede;
  head.append(kicker, title, lede);

  const list = el('div', 'gl-poll-list', { role: 'radiogroup', 'aria-labelledby': 'gl-poll-title' });
  const foot = el('div', 'gl-poll-foot');
  const statusEl = el('p', 'gl-poll-status', { role: 'status', 'aria-live': 'polite' });
  const actions = el('div', 'gl-poll-actions');
  const resetBtn = el('button', 'gl-poll-reset', { type: 'button', hidden: true });
  resetBtn.textContent = 'Clear preview pick';
  const voteLink = el('a', 'btn btn-primary btn-sm', { href: FINALE_POLL.voteHref });
  voteLink.textContent = FINALE_POLL.voteLabel;
  actions.append(resetBtn, voteLink);
  foot.append(statusEl, actions);

  card.append(head, list, foot);
  root.replaceChildren(card);

  const draw = () => {
    const counts = FINALE_POLL.options.map((opt) => opt.seedVotes + (picked === opt.id ? 1 : 0));
    const total = counts.reduce((sum, n) => sum + n, 0);

    list.replaceChildren(...FINALE_POLL.options.map((opt, idx) => {
      const selected = picked === opt.id;
      const pct = total > 0 ? Math.round((counts[idx] / total) * 100) : 0;

      const btn = el('button', `gl-poll-opt${selected ? ' is-picked' : ''}`, {
        type: 'button',
        role: 'radio',
        'aria-checked': selected ? 'true' : 'false',
      });

      const top = el('div', 'gl-poll-opt-top');
      const code = el('span', 'gl-poll-code mono');
      code.textContent = opt.code;
      const pctEl = el('span', 'gl-poll-pct mono');
      pctEl.textContent = picked ? `${pct}%` : 'Preview';
      top.append(code, pctEl);

      const name = el('span', 'gl-poll-name');
      name.textContent = opt.title;
      const sum = el('span', 'gl-poll-sum');
      sum.textContent = opt.summary;

      const meter = el('progress', 'gl-poll-bar', { max: '100', value: picked ? String(pct) : '0', 'aria-hidden': 'true' });

      btn.append(top, name, sum, meter);
      btn.addEventListener('click', () => {
        picked = opt.id;
        savePollChoice(picked);
        draw();
        toast(`Saved preview pick: ${opt.title}`);
      });
      return btn;
    }));

    const pickedOpt = FINALE_POLL.options.find((o) => o.id === picked);
    statusEl.textContent = pickedOpt
      ? `Preview pick saved locally: ${pickedOpt.code} — ${pickedOpt.title}. Official $AGI holder tallies run on /vote.`
      : 'Tap an ending above to preview the split. Official $AGI holder voting runs on /vote (free signature, never a transaction).';
    resetBtn.hidden = !picked;
  };

  resetBtn.addEventListener('click', () => {
    picked = null;
    savePollChoice(null);
    draw();
  });

  draw();
}

// =========================================================================
// 6. WEEKLY "CAST AGI-1" BOUNTIES & TRANSPARENT 50/50 TREASURY CARD
// =========================================================================

function renderBounties() {
  const root = document.querySelector('[data-gl-bounties]');
  if (!root) return;

  const head = el('div', 'gl-sec-head');
  const hWrap = el('div');
  const kicker = el('p', 'kicker');
  kicker.textContent = BOUNTY_RULES.kicker;
  const title = el('h2', 'gl-sec-title', { id: 'gl-bounty-title' });
  title.textContent = BOUNTY_RULES.title;
  hWrap.append(kicker, title);
  const lede = el('p', 'gl-sec-note');
  lede.textContent = BOUNTY_RULES.lede;
  head.append(hWrap, lede);

  // 50% Bounties / 50% Burn flywheel split
  const split = el('div', 'gl-split');
  for (const half of BOUNTY_RULES.flywheel) {
    const box = el('div', `gl-split-box gl-split-${half.tone}`);
    const pct = el('p', 'gl-split-pct mono');
    pct.textContent = half.pct;
    const label = el('h3', 'gl-split-label');
    label.textContent = half.label;
    const detail = el('p', 'gl-split-detail');
    detail.textContent = half.detail;
    box.append(pct, label, detail);
    split.append(box);
  }

  // 4 Bounty categories
  const cats = el('ul', 'gl-cat-grid', { role: 'list' });
  for (const cat of BOUNTY_RULES.categories) {
    const li = el('li', 'gl-cat-card');
    const b = el('span', 'gl-cat-badge mono');
    b.textContent = cat.badge;
    const h3 = el('h3', 'gl-cat-title');
    h3.textContent = cat.title;
    const p = el('p', 'gl-cat-desc');
    p.textContent = cat.desc;
    li.append(b, h3, p);
    cats.append(li);
  }

  // Lower row: How to enter + Transparent Treasury Card
  const lower = el('div', 'gl-bounty-lower');

  const stepsCard = el('div', 'gl-steps-card');
  const stepsTitle = el('h3', 'gl-panel-title');
  stepsTitle.textContent = 'How to enter weekly spotlights';
  const ol = el('ol', 'gl-steps-list');
  for (const step of BOUNTY_RULES.steps) {
    const li = el('li', 'gl-step-item');
    li.textContent = step;
    ol.append(li);
  }
  const stepBtns = el('div', 'gl-panel-acts');
  const kitBtn = el('a', 'btn btn-ghost btn-sm', { href: '/kit' });
  kitBtn.textContent = 'Open Character Kit';
  const studioBtn = el('a', 'btn btn-ghost btn-sm', { href: '/studio' });
  studioBtn.textContent = 'Launch AGI Studio';
  const postBtn = el('a', 'btn btn-primary btn-sm', {
    href: 'https://x.com/intent/tweet?text=Cast%20AGI-1%20submission%20%40agi1dotapp%20%23CastAGI1%20%F0%9F%92%9C',
    target: '_blank',
    rel: 'noopener noreferrer',
  });
  postBtn.textContent = 'Post on X (@agi1dotapp) ↗';
  stepBtns.append(kitBtn, studioBtn, postBtn);
  stepsCard.append(stepsTitle, ol, stepBtns);

  // Transparent Treasury Card with Blockscout links
  const t = BOUNTY_RULES.treasury;
  const treasury = el('div', 'gl-treasury-card');
  const tHead = el('div', 'gl-treasury-head');
  const tTitle = el('h3', 'gl-panel-title');
  tTitle.textContent = t.title;
  const tNet = el('span', 'gl-net-pill mono');
  tNet.textContent = t.network;
  tHead.append(tTitle, tNet);

  const addrList = el('div', 'gl-addr-list');
  addrList.append(
    makeAddressRow('$AGI Official Contract', t.contract, t.contractUrl, 'View token on Blockscout'),
    makeAddressRow('Public Burn Address (0x…dEaD)', t.burnAddress, t.burnUrl, 'Verify burns on Blockscout'),
  );

  const tLinks = el('div', 'gl-panel-acts');
  const bsToken = el('a', 'btn btn-primary btn-sm', { href: t.contractUrl, target: '_blank', rel: 'noopener noreferrer' });
  bsToken.textContent = 'Blockscout Contract ↗';
  const bsBurn = el('a', 'btn btn-ghost btn-sm', { href: t.burnUrl, target: '_blank', rel: 'noopener noreferrer' });
  bsBurn.textContent = 'Blockscout Burn Address ↗';
  const dex = el('a', 'btn btn-ghost btn-sm', { href: t.dexUrl, target: '_blank', rel: 'noopener noreferrer' });
  dex.textContent = 'DexScreener ↗';
  tLinks.append(bsToken, bsBurn, dex);

  const disc = el('p', 'gl-treasury-disc');
  disc.textContent = t.disclaimer;

  treasury.append(tHead, addrList, tLinks, disc);
  lower.append(stepsCard, treasury);
  root.replaceChildren(head, split, cats, lower);
}

function makeAddressRow(label, address, explorerUrl, explorerLabel) {
  const row = el('div', 'gl-addr-row');
  const top = el('div', 'gl-addr-top');
  const lbl = el('span', 'gl-addr-label');
  lbl.textContent = label;
  const ext = el('a', 'gl-addr-ext', {
    href: explorerUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': explorerLabel,
  });
  ext.innerHTML = `<span>Blockscout</span>${ICON.ext}`;
  top.append(lbl, ext);

  const codeRow = el('div', 'gl-addr-code-row');
  const code = el('code', 'gl-addr-code mono');
  code.textContent = address;
  const copyBtn = el('button', 'gl-copy-btn', {
    type: 'button',
    'aria-label': `Copy ${label}`,
    title: 'Copy address',
  });
  copyBtn.innerHTML = ICON.copy;
  copyBtn.addEventListener('click', () => copyText(address, `${label} copied`));
  codeRow.append(code, copyBtn);

  row.append(top, codeRow);
  return row;
}

async function copyText(text, successMsg) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    ok = false;
  }
  toast(ok ? successMsg : text);
}

let toastTimer = 0;
function toast(message) {
  let node = document.querySelector('.gl-toast');
  if (!node) {
    node = el('p', 'gl-toast', { role: 'status', hidden: true });
    document.body.append(node);
  }
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2200);
}
