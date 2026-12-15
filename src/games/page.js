// AGI games (agi1.app/games, games.html, 2026-10-19, the owner: "the word GAMES on TOP will be written as GAME beta … theres
// also a rating stars and how many people have played it, dont need sign in a wallet to play it its optional", then "if they
// want to rate it and review and put a comment they need to sign in wallet signature only not transaction. but on how many
// times played it will still be recorded no need sign in"): each game's numbers (/api/wallet?game=…: its stars, players and
// plays), its ratings and reviews, and rating it: 18+, the site's own wallet sign-in (src/lib/wallet.js: an address, the
// network it's on and one free signature, never a transaction) and the human check. Playing needs none of this (each game
// counts its own runs: src/games/<game>/site.js). Its words are in the page and src/games/words.js; everything here is set
// with textContent, and its CSS variables through the CSS object model (the CSP allows no style attributes).
// Since 2026-10-21 two games (Ride 'Em, AGI! and TRENCHING SIMULATOR): a card on the shelf and a tab of ratings for each
// (mountGame: one game's numbers, reviews and box), one wallet session and 18+ answer for all of them (createSession:
// connecting a wallet in one game's box connects them all), and a link to a game's ratings opens its tab (startTabs; since
// 2026-11-08 the game picker, startChooser).
// Since 2026-10-22 the leaderboards' section too (./leaderboard.js: each game's boards and the optional name).
// Since 2026-11-08 (the owner: "can you organize well the ratings and review … the how many times the game played and the
// how many players played that game each should be still visible on each game below it … and put stars there also") every
// tile shows its stars, plays and players, and the ratings show one game at a time with a game picker (startChooser).
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/layout.css';
import '../styles/sections.css';
import '../styles/footer.css';
import '../styles/diary.css';      // (the short safety paragraph above the bottom bar)
import '../styles/games.css';
import '../styles/pop.css';        // Pop mode: the bold look, only while it's switched on
import { startTheme } from '../theme.js';
import { startMenu } from '../menu.js';
import { withHuman, postJson } from '../lib/human.js';
import { findWallets, signInWithWallet, explainWalletError } from '../lib/wallet.js';
import { isGame, STARS } from './list.js';
import {
  WALLET_STEPS, NO_WALLET, BADGE, starsPath, starsLabel, pickText, fillWidth, countText, barWidth, dateText, adjustStats,
  placeReview, mergeMine, appendPage, BOX, moreText, meText, savedText, deletedText, reviewError, gameOfHash, rateHash,
  gameStats, shownText,
} from './words.js';
import { startMap } from './star-map.js';
import { startBoards } from './leaderboard.js';
import { GAMES } from './list.js';
import { SHELF, FILTERS, SORTS, sortShelf, inFilter, pickOrder, previewOf } from './shelf.js';
import { collection, collectible, favorite, HEART, matchesGame, pickGames } from './collection.js';

// the site's 18+ answer and wallet session (the home page's and her live page's too: a wallet connected there is connected
// here), { session, wallet, level, name, notes }
const KEYS = { adult: 'agi1_18plus', wallet: 'agi_wallet' };
const API = '/api/wallet';
const RETRY_MS = 20_000;        // our server didn't answer: asked once more after this
const ARMED_MS = 4_000;         // "Tap again to delete" lasts this long
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: this visit only */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const SVG = 'http://www.w3.org/2000/svg';
const svgOf = (className, viewBox, d) => {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
};

// what our server says, checked (anything odd counts as nothing)
const nat = (n) => Number.isSafeInteger(n) && n >= 0;
const numbersOf = (d) => ({
  open: d.open === true,
  plays: nat(d.plays) ? d.plays : null,
  players: nat(d.players) ? d.players : null,
  ratings: nat(d.ratings) ? d.ratings : 0,
  average: typeof d.average === 'number' && Number.isFinite(d.average) ? d.average : null,
  stars: STARS.map((_, i) => (nat(d.stars?.[i]) ? d.stars[i] : 0)),
});
const isReview = (r) => Boolean(r) && typeof r === 'object' && Number.isSafeInteger(r.id) && STARS.includes(r.stars) && typeof r.at === 'string';
const walletOf = (v) => (v && typeof v.session === 'string' && v.session && /^0x[0-9a-f]{40}$/i.test(String(v.wallet)) ? v : null);
const sameWallet = (a, b) => Boolean(a && b) && String(a.wallet).toLowerCase() === String(b.wallet).toLowerCase();

// a row of five stars, filled to `value` (two drawings of it: the top one cut to its width, --gm-fill)
function setStars(node, value, label) {
  node.style.setProperty('--gm-fill', fillWidth(value));
  node.setAttribute('aria-label', label);
}
function starRow(value, label, size) {
  const row = el('span', `gm-stars ${size}`);
  row.setAttribute('role', 'img');
  row.append(svgOf('gm-stars-svg gm-stars-base', '0 0 120 24', starsPath()), svgOf('gm-stars-svg gm-stars-fill', '0 0 120 24', starsPath()));
  setStars(row, value, label);
  return row;
}

// ---------- the wallet session and the 18+ answer: the site's own, one for every game's box ----------
// A box that connects a wallet, renews its session, finds it ended or disconnects it tells the session, and every box
// follows (each asks our server for its own game's review once it shows); so does another tab doing the same
function createSession() {
  const boxes = [];
  const s = {
    me: walletOf(store.get(KEYS.wallet)),
    adult: () => store.get(KEYS.adult) === true,
    add(box) { boxes.push(box); },
    each(fn) { for (const box of boxes) fn(box); },
    // a wallet signed in, or its session renewed (its level read again on the chain): kept for the whole site
    keep(p) {
      const next = walletOf({ session: p.session, wallet: p.wallet, level: p.level, name: p.name ?? null, notes: p.notes || [] });
      if (!next) return;
      const changed = !sameWallet(next, s.me);
      s.me = next;
      store.set(KEYS.wallet, next);
      s.each((box) => box.walletChanged(changed));
    },
    // disconnected here, or a session our server can't read any more: this browser forgets it (everywhere on the site)
    forget() {
      s.me = null;
      store.del(KEYS.wallet);
      s.each((box) => box.walletChanged(true));
    },
    // connected, disconnected or forgotten in another tab (the home page's too), or 18+ answered there: this page follows
    follow(e) {
      if (e.key === KEYS.wallet || e.key === null) {
        const next = walletOf(store.get(KEYS.wallet));
        const changed = !sameWallet(next, s.me);
        s.me = next;
        s.each((box) => box.walletChanged(changed));
      } else if (e.key === KEYS.adult) s.each((box) => box.render());
    },
  };
  return s;
}

// ---------- one game: its card on the shelf, its numbers, its reviews and rating it ----------
// `rate`: its ratings' panel ([data-gm-rate="<game>"]), where everything it reads and writes is
function mountGame(rate, session) {
  const GAME = rate.dataset.gmRate;
  const card = $(`[data-gm-game="${GAME}"]`);                 // its tile in the picker
  const row = $(`[data-gm-choose-game="${GAME}"]`);           // its row in the game picker
  const ui = {
    avg: $('[data-gm-avg]', rate), avgStars: $('[data-gm-avg-stars]', rate), count: $('[data-gm-count]', rate),
    played: $('[data-gm-played]', rate), plays: $('[data-gm-plays]', rate), players: $('[data-gm-players]', rate),
    bar: Object.fromEntries(STARS.map((n) => [n, $(`[data-gm-bar="${n}"]`, rate)])),
    barN: Object.fromEntries(STARS.map((n) => [n, $(`[data-gm-bar-n="${n}"]`, rate)])),
    states: [...rate.querySelectorAll('[data-gm-state]')],
    adult: $('[data-gm-adult]', rate),
    say: $('[data-gm-say]', rate), connect: $('[data-gm-connect]', rate), wallets: $('[data-gm-wallets]', rate),
    apps: $('[data-gm-apps]', rate), appsNote: $('[data-gm-apps-note]', rate),
    me: $('[data-gm-me]', rate), out: $('[data-gm-out]', rate), mineLoading: $('[data-gm-mine-loading]', rate),
    mine: $('[data-gm-mine]', rate), mineStars: $('[data-gm-mine-stars]', rate), mineName: $('[data-gm-mine-name]', rate),
    mineText: $('[data-gm-mine-text]', rate), mineHidden: $('[data-gm-mine-hidden]', rate),
    edit: $('[data-gm-edit]', rate), del: $('[data-gm-delete]', rate),
    form: $('[data-gm-form]', rate), formTitle: $('[data-gm-form-title]', rate), formNote: $('[data-gm-form-note]', rate),
    radios: [...rate.querySelectorAll('input[name="gm-stars"]')], pickWords: $('[data-gm-pick-words]', rate),
    text: $('[data-gm-text]', rate), countText: $('[data-gm-count-text]', rate), name: $('[data-gm-name]', rate),
    human: $('[data-gm-human]', rate), error: $('[data-gm-error]', rate), send: $('[data-gm-send]', rate),
    cancel: $('[data-gm-cancel]', rate), done: $('[data-gm-done]', rate),
    empty: $('[data-gm-empty]', rate), list: $('[data-gm-list]', rate), listSay: $('[data-gm-list-say]', rate),
    more: $('[data-gm-more]', rate),
  };
  const stars = ui.radios.map((r) => r.nextElementSibling);      // each radio's label: its star

  let stats;                       // undefined: loading; null: none (not set up, or our server didn't answer); else its numbers
  let list = [];                   // the reviews shown, newest first
  let more = false;                // more to load ("Show more reviews")
  let mine;                        // this wallet's review: undefined (not known yet), null (none), a review, or 'failed'
  let mineAskFor = null;           // the wallet its review is being asked for
  let editing = false, sending = false, removing = false;
  const myReview = () => (isReview(mine) ? mine : null);
  const shown = () => !rate.closest('[hidden]');    // its tab picked (a hidden box asks our server nothing about the wallet)

  // ---------- its numbers, and the reviews ----------
  let retried = false;
  async function loadStats() {
    let res = null, data = {};
    try {
      res = await fetch(`${API}?game=${GAME}`);
      data = await res.json().catch(() => ({}));
    } catch { /* offline */ }
    if (res?.ok && data.ready === true) {
      stats = numbersOf(data);
      list = appendPage([], data.reviews);
      more = data.more === true;
      if (myReview()) list = mergeMine(list, myReview(), { more });
    } else {
      stats = null;
      // a hiccup (offline, or our server busy): once more after a while; never for "not set up yet" or a game it doesn't know
      if (!retried && (!res || res.status >= 500)) { retried = true; setTimeout(loadStats, RETRY_MS); }
    }
    renderAll();
  }

  // its tile in the picker and its row in the game picker (2026-11-08: on every screen, a phone's too): a row of stars filled
  // to its average (what a screen reader hears; the numbers beside it are for the eye), how many ratings, and how many times
  // it was played by how many players, each number with its word (on a phone the word is for screen readers, its icon for
  // the eye)
  const said = (className, text) => { const node = el('span', className, text); node.setAttribute('aria-hidden', 'true'); return node; };
  const withWord = (node, n, word) => node.replaceChildren(el('span', 'gm-tile-n', n), ...(word ? [el('span', 'gm-tile-unit', ` ${word}`)] : []));
  function renderCard() {
    const c = gameStats(stats, { loading: stats === undefined });
    if (card) {
      const box = $('[data-gm-tile-stats]', card);
      if (box) box.hidden = !c;
      const rating = $('[data-gm-stat="rating"]', card);
      if (rating && c) {
        rating.replaceChildren(starRow(c.stars, c.label, 'gm-stars-xs'), ...(c.loading ? [said('gm-tile-avg', '…')]
          : c.rated ? [said('gm-tile-avg', c.avg), said('gm-tile-count', `(${c.count.n})`)] : [said('gm-tile-none', c.ratings)]));
      }
      const plays = $('[data-gm-stat="plays"]', card), players = $('[data-gm-stat="players"]', card);
      if (plays && c) withWord(plays, c.plays.n, c.plays.unit);
      if (players && c) withWord(players, c.players.n, c.players.unit);
    }
    const line = row && $('[data-gm-choose-stats]', row);
    if (line) {
      line.replaceChildren(...(!c ? [] : [starRow(c.stars, c.label, 'gm-stars-pick'),
        said('gm-choose-rated', c.loading ? '…' : c.rated ? `${c.avg} (${c.count.full})` : c.ratings),
        ...(c.loading ? [] : [el('span', 'gm-choose-plays', `${c.plays.full} ${c.plays.unit}`)])]));
    }
    if (stats) shelfStats.set(GAME, stats);
    shelfChanged();
  }

  // the top of its ratings: the game, its stars, how many ratings, plays and players; then how its stars split
  function renderSummary() {
    const s = stats;
    const c = gameStats(s, { loading: s === undefined });
    setStars(ui.avgStars, c ? c.stars : 0, c ? c.label : BOX.statsSoon);
    ui.avg.textContent = c ? c.avg : '';
    ui.count.textContent = c ? c.ratings : BOX.statsSoon;
    ui.played.hidden = !c;
    if (c) {
      ui.plays.textContent = c.loading ? '…' : `${c.plays.full} ${c.plays.unit}`;
      ui.players.textContent = c.loading ? '…' : `${c.players.full} ${c.players.unit}`;
    }
    for (const n of STARS) {
      const k = s ? s.stars[n - 1] : null;
      ui.bar[n]?.style.setProperty('--gm-w', s ? barWidth(k, s.ratings) : '0%');
      if (ui.barN[n]) ui.barN[n].textContent = s ? countText(k) : '—';
    }
  }

  function reviewItem(r) {
    const li = el('li', 'gm-review');
    li.tabIndex = -1;
    const top = el('div', 'gm-review-top');
    top.append(starRow(r.stars, starsLabel(r.stars), 'gm-stars-sm'));
    const who = el('span', 'gm-review-who', typeof r.name === 'string' && r.name ? r.name : BOX.anon);
    if (BADGE[r.level]) who.append(el('span', 'gm-badge', `💜 ${BADGE[r.level]}`));
    if (myReview()?.id === r.id) who.append(el('span', 'gm-you', 'Yours'));
    top.append(who);
    const at = el('time', 'gm-review-at', `${dateText(r.at)}${r.edited ? ' · edited' : ''}`);
    at.dateTime = r.at;
    top.append(at);
    li.append(top);
    if (r.text) li.append(el('p', 'gm-review-text', r.text));
    return li;
  }
  function renderList() {
    ui.list.replaceChildren(...list.map(reviewItem));
    ui.empty.textContent = stats ? BOX.empty : BOX.reviewsSoon;
    ui.empty.hidden = stats === undefined || list.length > 0;
    ui.more.hidden = !more || !list.length;
  }

  // ---------- rating it: one state at a time ----------
  function boxState() {
    if (stats === undefined) return 'loading';
    if (!stats) return 'soon';
    if (!stats.open) return 'closed';
    if (!session.adult()) return 'gate';
    if (!session.me) return 'connect';
    return 'form';
  }
  function renderBox() {
    const state = boxState();
    for (const node of ui.states) node.hidden = node.dataset.gmState !== state;
    if (state === 'form') renderForm();
  }
  function renderForm() {
    ensureMine();
    ui.me.textContent = meText(session.me);
    const r = myReview();
    ui.mineLoading.hidden = mine !== undefined;
    ui.mine.hidden = !r || editing;
    if (r) {
      setStars(ui.mineStars, r.stars, starsLabel(r.stars));
      ui.mineName.textContent = typeof r.name === 'string' && r.name ? r.name : BOX.anon;
      ui.mineText.textContent = r.text || '';
      ui.mineHidden.hidden = !r.hidden;
    }
    ui.form.hidden = mine === undefined || (Boolean(r) && !editing);
    ui.cancel.hidden = !(r && editing);
    ui.formTitle.textContent = r ? BOX.title.edit : BOX.title.new;
    const note = mine === 'failed' ? BOX.mineFailed : '';
    ui.formNote.textContent = note;
    ui.formNote.hidden = !note;
    ui.send.disabled = sending;
    ui.send.textContent = sending ? BOX.send.busy : r ? BOX.send.edit : BOX.send.new;
  }
  function renderAll() {
    renderCard();
    renderSummary();
    renderList();
    renderBox();
  }
  const done = (text) => { ui.done.textContent = text || ''; };
  const showError = (text) => { ui.error.textContent = text || ''; };
  const connectSay = (text) => { ui.say.textContent = text || ''; ui.say.hidden = !text; };

  // ---------- 18+ (the site's own answer: every game's box follows) ----------
  ui.adult.addEventListener('click', () => {
    store.set(KEYS.adult, true);
    session.each((box) => box.render());
    (session.me ? ui.out : ui.connect).focus({ preventScroll: true });
  });

  // ---------- connecting a wallet (the same sign-in as the home page's and her live page's) ----------
  let attempt = 0;                // the wallet picked last (an older one that answers late is left behind)
  // a wallet's session: the one this browser has for that address (its level re-read when due), else a new sign-in
  async function sessionFor(provider, address) {
    const saved = walletOf(store.get(KEYS.wallet));
    if (saved && saved.wallet.toLowerCase() === address) {
      try {
        const r = await postJson(API, { action: 'profile', session: saved.session });
        if (r.ok) return r.data;
      } catch { /* offline: sign in below */ }
    }
    return signInWithWallet(provider, (step) => connectSay(WALLET_STEPS[step]));
  }
  async function connect(w) {
    const mineNow = ++attempt;
    const slow = setTimeout(() => { if (mineNow === attempt) connectSay(WALLET_STEPS.slow); }, 15_000);
    connectSay(WALLET_STEPS.connect);
    try {
      const accounts = await w.provider.request({ method: 'eth_requestAccounts' });
      if (mineNow !== attempt) return;
      const address = Array.isArray(accounts) && typeof accounts[0] === 'string' ? accounts[0].toLowerCase() : '';
      if (!/^0x[0-9a-f]{40}$/.test(address)) throw new Error('no_account');
      const profile = await sessionFor(w.provider, address);
      if (mineNow !== attempt) return;
      if (String(profile.wallet).toLowerCase() !== address) throw new Error('wrong_signer');
      connectSay('');
      done('');
      ui.wallets.hidden = true;
      ui.apps.hidden = true;
      session.keep(profile);
      renderAll();
      ui.out.focus({ preventScroll: true });
    } catch (err) {
      if (mineNow === attempt) connectSay(explainWalletError(err));
    } finally {
      clearTimeout(slow);
    }
  }
  ui.connect.addEventListener('click', async () => {
    connectSay('Looking for wallets…');
    const found = await findWallets();
    connectSay('');
    ui.wallets.replaceChildren(...found.map((w) => {
      const b = el('button', 'btn btn-ghost btn-sm gm-wallet');
      b.type = 'button';
      if (w.icon) {
        const img = el('img');
        img.src = w.icon; img.alt = ''; img.width = 18; img.height = 18;
        b.append(img);
      }
      b.append(document.createTextNode(w.name));
      b.addEventListener('click', () => connect(w));
      return b;
    }));
    ui.wallets.hidden = !found.length;
    ui.apps.hidden = found.length > 0;
    if (found.length) { ui.wallets.querySelector('button')?.focus(); return; }
    // no wallet in this browser: open the page in a wallet app's own browser
    ui.appsNote.textContent = matchMedia('(pointer: coarse)').matches ? NO_WALLET.phone : NO_WALLET.computer;
    const here = location.href.split('#')[0];
    $('[data-gm-app="metamask"]', rate).href = `https://metamask.app.link/dapp/${location.host}${location.pathname}`;
    $('[data-gm-app="phantom"]', rate).href = `https://phantom.app/ul/browse/${encodeURIComponent(here)}?ref=${encodeURIComponent(location.origin)}`;
    $('[data-gm-app="coinbase"]', rate).href = `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(here)}`;
  });
  ui.out.addEventListener('click', () => {
    done('');
    session.forget();
    ui.connect.focus({ preventScroll: true });
  });
  // the session ended (our server can't read it any more): this browser forgets it, and says so where you connect again
  function signedOut() {
    session.forget();
    connectSay(reviewError('signed_out'));
    ui.connect.focus({ preventScroll: true });
  }

  // ---------- this wallet's own review ----------
  function ensureMine() {
    const me = session.me;
    if (!me || mine !== undefined || sameWallet(me, { wallet: mineAskFor }) || !shown()) return;
    loadMine(me);
  }
  async function loadMine(asked) {
    mineAskFor = asked.wallet;
    let r;
    try {
      r = await postJson(API, { action: 'game-mine', game: GAME, session: asked.session });
    } catch {
      r = { ok: false, status: 0, data: {} };
    }
    if (!sameWallet(session.me, asked)) return;           // disconnected, or another wallet, meanwhile
    mineAskFor = null;
    const d = r.data || {};
    if (r.status === 401 && d.error === 'signed_out') { signedOut(); return; }
    if (r.ok && (d.review === null || isReview(d.review))) {
      mine = d.review;
      if (mine) list = mergeMine(list, mine, { more });
    } else {
      mine = 'failed';
    }
    // (its level read again on the chain comes back with a new session: kept for every box, after this one knows its review)
    if ([1, 2, 3].includes(d.level)) session.keep({ ...session.me, ...(typeof d.session === 'string' ? { session: d.session } : {}), level: d.level });
    renderAll();
  }

  // ---------- the form ----------
  const picked = () => Number(ui.radios.find((r) => r.checked)?.value) || 0;
  function paint(n) {
    stars.forEach((s, i) => s?.classList.toggle('is-on', i < n));
    ui.pickWords.textContent = pickText(n);
  }
  for (const r of ui.radios) r.addEventListener('change', () => { paint(picked()); showError(''); });
  stars.forEach((s, i) => {
    s?.addEventListener('pointerenter', () => paint(i + 1));
    s?.addEventListener('pointerleave', () => paint(picked()));
  });
  const countWords = () => { ui.countText.textContent = String([...ui.text.value].length); };
  ui.text.addEventListener('input', () => { countWords(); showError(''); });
  ui.name.addEventListener('input', () => showError(''));
  function fillForm(r) {
    for (const radio of ui.radios) radio.checked = Number(radio.value) === (r?.stars || 0);
    ui.text.value = r?.text || '';
    ui.name.value = typeof r?.name === 'string' ? r.name : '';
    paint(picked());
    countWords();
    showError('');
  }
  function resetForm() {
    editing = false;
    fillForm(null);
  }
  ui.edit.addEventListener('click', () => {
    const r = myReview();
    if (!r) return;
    editing = true;
    fillForm(r);
    done('');
    renderForm();
    ui.formTitle.focus();
  });
  ui.cancel.addEventListener('click', () => {
    resetForm();
    renderForm();
    ui.edit.focus();
  });

  ui.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || !session.me) return;
    const n = picked();
    if (!n) { showError(BOX.needStars); ui.radios[0]?.focus(); return; }
    const text = ui.text.value.trim(), name = ui.name.value.trim();
    const sent = session.me, before = myReview();
    sending = true;
    showError('');
    done('');
    renderForm();
    let r;
    try {
      r = await withHuman(ui.human, 'review', (extra) => postJson(API, { action: 'game-review', game: GAME, session: sent.session, stars: n,
        ...(text ? { text } : {}), ...(name ? { name } : {}), adult: true, ...extra }));
    } catch (err) {
      r = { ok: false, status: 0, data: { error: err.message === 'offline' ? 'offline_net' : err.message === 'not_configured' ? 'not_configured' : 'human_check' } };
    }
    sending = false;
    const d = r.data || {};
    const still = sameWallet(session.me, sent);
    if (still && r.status === 401 && d.error === 'signed_out') { signedOut(); return; }
    if (r.ok && d.ok === true && isReview(d.review)) {
      // its numbers and the list without asking our server again (its answer is shared for a minute); an earlier review
      // this page didn't know about leaves the numbers as they are (the list replaces it: an edit keeps its id)
      if (d.created === true || before) stats = adjustStats(stats, { before, after: d.review });
      list = placeReview(list, d.review, { remove: before, more });
      if (still) { mine = d.review; resetForm(); }
      if (still && [1, 2, 3].includes(d.level)) session.keep({ ...session.me, ...(typeof d.session === 'string' ? { session: d.session } : {}), level: d.level });
      done(savedText({ created: d.created === true, hidden: d.review.hidden === true }));
      renderAll();
      if (still) ui.mine.focus({ preventScroll: true });
      return;
    }
    if (still && [1, 2, 3].includes(d.level)) session.keep({ ...session.me, ...(typeof d.session === 'string' ? { session: d.session } : {}), level: d.level });
    showError(reviewError(d.error, { why: d.why }));
    renderAll();
    (d.error === 'name' ? ui.name : d.error === 'words' ? ui.text : ui.send).focus();
  });

  // ---------- deleting it: two taps ----------
  let armed = null;
  function disarm() {
    clearTimeout(armed);
    armed = null;
    ui.del.classList.remove('is-armed');
    ui.del.textContent = BOX.remove.idle;
  }
  ui.del.addEventListener('click', async () => {
    if (removing || !session.me || !myReview()) return;
    if (!armed) {
      ui.del.classList.add('is-armed');
      ui.del.textContent = BOX.remove.armed;
      armed = setTimeout(disarm, ARMED_MS);
      return;
    }
    disarm();
    const sent = session.me, before = myReview();
    removing = true;
    ui.del.disabled = true;
    ui.del.textContent = BOX.remove.busy;
    done('');
    let r;
    try {
      r = await postJson(API, { action: 'game-review-delete', game: GAME, session: sent.session });
    } catch {
      r = { ok: false, status: 0, data: { error: 'offline_net' } };
    }
    removing = false;
    ui.del.disabled = false;
    ui.del.textContent = BOX.remove.idle;
    const d = r.data || {};
    const still = sameWallet(session.me, sent);
    if (still && r.status === 401 && d.error === 'signed_out') { signedOut(); return; }
    if (r.ok && d.ok === true) {
      if (d.removed === true) {
        stats = adjustStats(stats, { before });
        list = placeReview(list, null, { remove: before });
      }
      if (still) { mine = null; resetForm(); }
      done(deletedText(d.removed === true));
      renderAll();
      if (still) ui.formTitle.focus({ preventScroll: true });
      return;
    }
    done(reviewError(d.error));
    ui.del.focus();
  });

  // ---------- "Show more reviews" ----------
  ui.more.addEventListener('click', async () => {
    if (!list.length || ui.more.disabled) return;
    const last = Math.min(...list.map((r) => r.id));
    ui.more.disabled = true;
    ui.more.textContent = BOX.more.busy;
    let added = -1, firstNew = null;
    try {
      const res = await fetch(`${API}?game=${GAME}&before=${last}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ready === true && Array.isArray(data.reviews)) {
        const known = new Set(list.map((r) => r.id));
        list = appendPage(list, data.reviews);
        more = data.more === true;
        if (myReview()) list = mergeMine(list, myReview(), { more });
        const fresh = list.filter((r) => !known.has(r.id));
        added = fresh.length;
        firstNew = fresh[0]?.id ?? null;
      }
    } catch { /* offline */ }
    ui.more.disabled = false;
    ui.more.textContent = BOX.more.idle;
    renderList();
    ui.listSay.textContent = added < 0 ? BOX.more.failed : moreText(added);
    // the keyboard: on the first new review (the button may be gone), else where it was
    const index = firstNew === null ? -1 : list.findIndex((r) => r.id === firstNew);
    if (index >= 0) ui.list.children[index]?.focus();
    else if (ui.more.hidden) ui.list.lastElementChild?.focus();
  });

  const box = {
    game: GAME,
    render: renderAll,
    // the wallet changed (another one, or none): its review forgotten, the form emptied; else only its level or session
    walletChanged(changed) {
      if (changed) { mine = undefined; mineAskFor = null; editing = false; resetForm(); }
      renderAll();
    },
    start() {
      renderAll();
      loadStats();
    },
  };
  session.add(box);
  return box;
}

// ---------- one game's ratings at a time, and the game picker (2026-11-08) ----------
// The owner: "can you organize well the ratings and review"; their choice: one game at a time, with a picker. Every game's
// panel is on the page and one shows. Its "Change game" opens the picker (a modal <dialog>: Esc, ✕ or a tap outside it closes
// it, and focus goes back): every game with its stars, best rated first, then the most played (its order as it opens), and
// a search box (↓ and Enter from it; ↑ ↓ Home End between the games). A tap shows that game: its panel in view, focus on its
// name, and the address says which (#rate-<game>, so a reload or a shared link opens it). A link to a game's ratings
// (#rate-<game>, or #rate: Ride 'Em, AGI!'s, from before there were two) shows it before the browser scrolls there, on this
// page or when it opens with one.
function startChooser(boxes) {
  const panels = [...document.querySelectorAll('[data-gm-rate]')].filter((p) => isGame(p.dataset.gmRate));
  if (!panels.length) return;
  const dlg = $('[data-gm-choose]');
  const list = $('[data-gm-choose-list]');
  const q = $('[data-gm-choose-q]');
  const none = $('[data-gm-choose-none]');
  const say = $('[data-gm-choose-say]');
  const items = new Map([...document.querySelectorAll('[data-gm-choose-game]')].map((li) => [li.dataset.gmChooseGame, li]));
  const panelOf = (game) => panels.find((p) => p.dataset.gmRate === game) || null;
  const pickOf = (game) => items.get(game)?.querySelector('[data-gm-choose-pick]') || null;
  let current = (panels.find((p) => !p.hidden) || panels[0]).dataset.gmRate;

  function show(game) {
    const panel = panelOf(game);
    if (!panel) return null;
    current = game;
    for (const p of panels) p.hidden = p !== panel;
    for (const id of items.keys()) {
      const b = pickOf(id);
      if (id === game) b?.setAttribute('aria-current', 'true'); else b?.removeAttribute('aria-current');
    }
    boxes.find((b) => b.game === game)?.render();     // its box drawn as it shows (and asks for your review)
    return panel;
  }
  // a panel into view under the top bar, unless its top is already on the screen
  function reveal(panel, how = 'smooth') {
    const top = panel.getBoundingClientRect().top;
    if (top >= 56 && top <= innerHeight * 0.55) return;
    const motion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : how; } catch { return how; } })();
    try { panel.scrollIntoView({ block: 'start', behavior: motion }); } catch { panel.scrollIntoView(true); }
  }

  // ---------- the picker ----------
  const norm = (t) => String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  const findable = new Map(SHELF.map((g) => [g.id, norm(`${g.name} ${g.genre} ${g.line}`)]));
  // the games in the picker as they're listed (its order as it opened), those the search leaves
  const shown = () => (list ? [...list.querySelectorAll('[data-gm-choose-game]')] : []).filter((li) => !li.hidden)
    .map((li) => li.querySelector('[data-gm-choose-pick]')).filter(Boolean);
  function filter() {
    const t = norm(q?.value || '');
    let n = 0;
    for (const [id, li] of items) {
      li.hidden = Boolean(t) && !(findable.get(id) || '').includes(t);
      if (!li.hidden) n += 1;
    }
    if (none) none.hidden = n > 0;
    if (say) say.textContent = t ? (n === 1 ? '1 game' : n ? `${n} games` : 'No games') : '';
  }
  function open() {
    if (!dlg || !list || dlg.open) return;
    for (const g of pickOrder(Object.fromEntries(shelfStats))) { const li = items.get(g.id); if (li) list.append(li); }
    if (q) q.value = '';
    filter();
    try { dlg.showModal(); } catch { return; }
    list.scrollTop = 0;
    pickOf(current)?.focus();       // the game showing, in view in the list (a phone's keyboard stays down until the search is tapped)
  }
  function pick(game) {
    const panel = show(game);
    if (dlg?.open) dlg.close();
    if (!panel) return;
    try { history.replaceState(history.state, '', rateHash(game)); } catch { /* the address stays as it was */ }
    reveal(panel);
    $('[data-gm-head-name]', panel)?.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-gm-change]')) open(); });
  list?.addEventListener('click', (e) => {
    const li = e.target.closest('[data-gm-choose-pick]')?.closest('[data-gm-choose-game]');
    if (li) pick(li.dataset.gmChooseGame);
  });
  $('[data-gm-choose-close]')?.addEventListener('click', () => dlg.close());
  dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });     // a tap on the dimmed page around it
  q?.addEventListener('input', filter);
  q?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'Enter') return;
    const first = shown()[0];
    if (!first) return;
    e.preventDefault();
    if (e.key === 'Enter') pick(first.closest('[data-gm-choose-game]').dataset.gmChooseGame);
    else first.focus();
  });
  list?.addEventListener('keydown', (e) => {
    const games = shown();
    const i = games.indexOf(document.activeElement);
    if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = games.length;
    const to = { ArrowDown: Math.min(n - 1, i + 1), ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to < 0) q?.focus(); else games[to].focus();
  });

  // a link to a game's ratings on this page: that game first, so the browser finds its panel showing
  const follow = (hash) => {
    const game = gameOfHash(hash);
    if (game && game !== current) show(game);
    return game;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#rate"]');
    if (a) follow(a.getAttribute('href'));
  });
  addEventListener('hashchange', () => { const game = follow(location.hash); if (game) reveal(panelOf(game)); });
  // the page opened at a game's ratings: that game, then its place in view (its panel was empty when the browser looked)
  const first = gameOfHash(location.hash);
  if (first) {
    show(first);
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      try { target.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch { target.scrollIntoView(true); }
    }
  }
}

// ---------- each game's ratings panel, from the page's one template (2026-11-08: fourteen games) ----------
// games.html has an empty panel per game (its tab's) and one <template> of a panel's insides, written for "GAMEID" and
// "GAMENAME": each panel gets its own copy, with its own ids
const NAMED = ['id', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'];
function fillPanels() {
  const tpl = document.getElementById('gm-panel-tpl');
  if (!tpl) return;
  for (const panel of document.querySelectorAll('[data-gm-rate]')) {
    const game = panel.dataset.gmRate;
    if (!isGame(game) || panel.childElementCount) continue;
    const copy = tpl.content.cloneNode(true);
    for (const node of copy.querySelectorAll('*')) {
      for (const a of NAMED) {
        const v = node.getAttribute(a);
        if (v && v.includes('GAMEID')) node.setAttribute(a, v.replaceAll('GAMEID', game));
      }
    }
    const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) if (t.data.includes('GAMENAME')) t.data = t.data.replaceAll('GAMENAME', GAMES[game].name);
    // (2026-11-08) its picture (its tile's still, asked for only once its panel shows: loading="lazy") and its Play link
    const img = copy.querySelector('[data-gm-head-img]');
    if (img) img.src = previewOf(game).poster;
    const play = copy.querySelector('[data-gm-play]');
    if (play) play.href = GAMES[game].path;
    panel.append(copy);
  }
}

// ---------- the picker: filters, the sort, and each tile's gameplay preview ----------
// Every tile shows a still from its game; the ones on screen play a short muted loop of the game playing itself (a few at
// a time, the ones nearest the middle of the screen; on a computer, the one under the mouse first). Nothing plays with
// "reduce motion" or the browser's data saver on: the stills stay. A preview that can't load is never asked again.
const shelfStats = new Map();
let shelfChanged = () => {};
function startShelf() {
  const grid = $('[data-gm-grid]');
  if (!grid) return;
  const tiles = new Map([...grid.querySelectorAll('[data-gm-game]')].map((li) => [li.dataset.gmGame, li]));
  const shown = $('[data-gm-shown]');
  const chips = [...document.querySelectorAll('[data-gm-filter]')];
  const sortPick = $('[data-gm-sort]');
  const search = $('[data-gm-search]');
  const saved = $('[data-gm-saved]');
  const recent = $('[data-gm-recent]');
  const empty = $('[data-gm-empty]');
  const count = $('.gm-shelf-n');
  const hearts = new Map();
  const labelOf = (list, id) => list.find(x => x.id === id)?.label || '';
  const filters = new Map(chips.map(chip => [chip.dataset.gmFilter, chip]));
  filters.set('saved', saved);
  filters.set('recent', recent);
  let filter = 'all', sort = 'featured', library = collection();

  function order() {
    const list = sortShelf(sort, Object.fromEntries(shelfStats));
    const ids = filter === 'recent' ? library.recent : filter === 'saved' ? library.saved : null;
    if (filter === 'recent') {
      // Keep the most recently played first, including after a back/forward navigation.
      const rank = new Map(ids.map((id, i) => [id, i]));
      list.sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
    }
    const focused = document.activeElement;
    if (list.some((g, i) => grid.children[i]?.dataset.gmGame !== g.id)) {
      for (const g of list) grid.append(tiles.get(g.id));
      if (grid.contains(focused)) focused.focus({ preventScroll: true });
    }
    const query = search.value.trim();
    let n = 0;
    for (const g of list) {
      const show = (ids ? ids.includes(g.id) : inFilter(g, filter)) && (!query || matchesGame(g, query));
      tiles.get(g.id).hidden = !show;
      if (show) n++;
    }
    count.textContent = String(n);
    const byRecent = filter === 'recent';
    sortPick.disabled = byRecent;
    sortPick.parentElement.hidden = byRecent;
    for (const [key, chip] of filters) chip.setAttribute('aria-pressed', String(filter === key));
    const category = byRecent ? 'Recent' : filter === 'saved' ? 'Favorites' : labelOf(FILTERS, filter);
    shown.textContent = shownText(n, category, byRecent ? 'last played' : labelOf(SORTS, sort));
    empty.hidden = n > 0;
    if (!n) $('p', empty).textContent = filter === 'saved' && !library.saved.length
      ? 'Tap a heart to keep your favorites on this device.'
      : 'No matches here. Try a shorter search or another category.';
    pickPlaying();
  }

  function syncCollection() {
    library = collection();
    $('.gm-filter-n', saved).textContent = String(library.saved.length);
    recent.hidden = !library.recent.length;
    if (recent.hidden && filter === 'recent') filter = 'all';
    for (const [id, btn] of hearts) {
      const active = library.saved.includes(id);
      btn.setAttribute('aria-pressed', String(active));
      btn.title = active ? 'Remove from favorites' : 'Add to favorites';
    }
    order();
  }
  for (const [id, li] of tiles) {
    if (!collectible(id)) continue;
    const btn = el('button', 'gm-heart');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Favorite ' + GAMES[id].name);
    btn.append(svgOf('gm-heart-icon', '0 0 24 24', HEART));
    btn.addEventListener('click', () => {
      favorite(id);
      syncCollection();
      if (li.hidden) saved.focus({ preventScroll: true });
    });
    // A sibling, so tapping the heart can never follow the game's link.
    li.append(btn);
    hearts.set(id, btn);
  }
  saved.prepend(svgOf('gm-heart-icon', '0 0 24 24', HEART));
  for (const [key, chip] of filters) {
    chip.addEventListener('click', () => {
      filter = filter === key ? 'all' : key;
      order();
    });
  }
  sortPick.addEventListener('change', () => { sort = sortPick.value; order(); });
  search.addEventListener('input', order);
  search.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (search.value) { search.value = ''; order(); }
      else search.blur();
    }
    if (e.key === 'Enter' && search.value.trim()) {
      const match = $('.gm-tile:not([hidden]) a', grid);
      if (match && !$('.gm-tile:not([hidden]) ~ .gm-tile:not([hidden])', grid)) match.click();
      else match?.focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey ||
        e.target.closest?.('input, textarea, select, [contenteditable], dialog') || $('dialog[open]')) return;
    e.preventDefault();
    search.focus();
    search.select();
  });
  $('[data-gm-reset]').addEventListener('click', () => {
    search.value = '';
    filter = 'all';
    order();
    filters.get('all').focus();
  });
  $('[data-gm-finder]').hidden = false;
  addEventListener('pageshow', e => { if (e.persisted) syncCollection(); });
  shelfChanged = () => { if (filter !== 'recent' && (sort === 'played' || sort === 'rated')) order(); };


  // ---------- previews ----------
  const media = (q) => { try { return matchMedia(q).matches; } catch { return false; } };
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const fine = media('(hover: hover) and (pointer: fine)');
  const MAX = fine ? 6 : 4;
  const seen = new Map();                 // a tile → how much of it is on screen (0 to 1)
  let hovered = null;
  const vids = new Map([...tiles].map(([id, li]) => [id, li.querySelector('[data-gm-video]')]));
  // The featured game gets a preview slot only while the card is visible.
  const feature = $('[data-gm-feature]');
  const next = pickGames(SHELF);
  const screen = $('[data-gm-feature-video]');
  let featured, visible = false;
  function deal() {
    featured = next();
    feature.classList.remove('is-playing');
    screen.pause();
    screen.removeAttribute('src');
    screen.load();
    $('[data-gm-feature-img]').src = previewOf(featured.id).poster;
    $('[data-gm-feature-link]').href = featured.path;
    $('[data-gm-feature-name]').textContent = featured.name;
    $('[data-gm-feature-line]').textContent = featured.line;
    pickPlaying();
  }
  function previewPick(play) {
    if (!play) { if (!screen.paused) screen.pause(); return; }
    if (!screen.getAttribute('src')) screen.src = previewOf(featured.id).video;
    if (screen.paused && !screen.error) screen.play().catch(() => {});
  }
  screen.addEventListener('playing', () => feature.classList.add('is-playing'));
  screen.addEventListener('error', () => feature.classList.remove('is-playing'));
  const shuffle = $('[data-gm-shuffle]');
  shuffle.hidden = false;
  shuffle.addEventListener('click', deal);
  deal();


  function play(id) {
    const v = vids.get(id), li = tiles.get(id);
    if (!v || li.dataset.gmNoVideo !== undefined) return;
    if (!v.getAttribute('src')) {
      v.addEventListener('playing', () => li.classList.add('is-live'), { once: false });
      v.addEventListener('error', () => { li.dataset.gmNoVideo = ''; li.classList.remove('is-live'); }, { once: true });
      v.src = v.dataset.gmVideo;
    }
    if (v.paused) v.play().catch(() => { /* not allowed now: its still stays */ });
  }
  function stop(id) { const v = vids.get(id); if (v && !v.paused) v.pause(); }
  function pickPlaying() {
    const still = motion?.matches || navigator.connection?.saveData === true;
    const active = !still && document.visibilityState !== 'hidden';
    previewPick(active && visible);
    if (!active) {
      for (const id of vids.keys()) stop(id);
      if (still) {
        feature.classList.remove('is-playing');
        for (const li of tiles.values()) li.classList.remove('is-live');
      }
      return;
    }
    const mid = innerHeight / 2;
    const ranked = [...seen].filter(([li, r]) => r >= 0.55 && !li.hidden)
      .map(([li]) => { const b = li.getBoundingClientRect(); return [li.dataset.gmGame, Math.abs(b.top + b.height / 2 - mid)]; })
      .sort((a, b) => a[1] - b[1]).map(([id]) => id);
    if (hovered && !tiles.get(hovered).hidden) ranked.unshift(hovered);
    const on = new Set([...new Set(ranked)].slice(0, MAX - Number(visible)));
    for (const id of vids.keys()) (on.has(id) ? play : stop)(id);
  }
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting ? e.intersectionRatio : 0);
      pickPlaying();
    }, { threshold: [0, 0.3, 0.55, 0.8, 1] });
    for (const li of tiles.values()) io.observe(li);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .3;
      pickPlaying();
    }, { threshold: .3 }).observe(feature);
  }
  if (fine) {
    for (const [id, li] of tiles) {
      li.addEventListener('pointerenter', () => { hovered = id; pickPlaying(); });
      li.addEventListener('pointerleave', () => { if (hovered === id) hovered = null; pickPlaying(); });
    }
  }
  let scrollT = 0;
  addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(pickPlaying, 120); }, { passive: true });
  document.addEventListener('visibilitychange', pickPlaying);
  motion?.addEventListener?.('change', pickPlaying);
  syncCollection();
  return syncCollection;
}

function start() {
  startTheme();
  startMenu();
  fillPanels();
  const syncCollection = startShelf();
  startMap();
  startBoards();          // the leaderboards: asked once their section is near the screen
  const session = createSession();
  const boxes = [...document.querySelectorAll('[data-gm-rate]')]
    .filter((rate) => isGame(rate.dataset.gmRate))
    .map((rate) => mountGame(rate, session));
  if (!boxes.length) return;
  startChooser(boxes);
  addEventListener('storage', e => {
    session.follow(e);
    if (!e.key || e.key === 'agi_arcade:collection') syncCollection?.();
  });
  // each game's numbers at once (every tile shows them)
  for (const box of boxes) box.start();
}

start();
