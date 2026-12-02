// AGI Studio, the video studio (2026-11-29, the owner: "completely redesign the whole AGI studio, it will just pure video
// generation … make it user friendly and easy to use"). One page (studio.html), its views drawn here at their own addresses
// (history.pushState; Vercel serves this page at every one of them: vercel.json): Home, Create, Library, a video (/v/<id>),
// Pricing and Help. On agi1.app it lives under /studio, on studio.agi1.app at the top.
//   • 18+ (the site's own confirmation), a connected wallet (the site's sign-in: an address and a free signature, never a
//     transaction: hard rule 9), credits bought with USDG from the person's own wallet app (this page only shows where to
//     send it; our server reads the chain after).
//   • Everything it shows is set with textContent (src/video-studio/ui.js); our server's answers are said in words
//     (src/video-studio/words.js). Old AGI Studio addresses (an influencer, a 3D model, Explore) open a "moved" page.
import '../styles/video-studio.css';
import { postJson, withHuman } from '../lib/human.js';
import { findWallets, signInWithWallet, explainWalletError } from '../lib/wallet.js';
import { WALLET_STEPS, NO_WALLET } from '../live/words.js';
import { applyLive } from './catalog.js';
import { h, $, $$, add, put, icon, btn, linkBtn, dialog, closeDialogs, toast, busy, say, copyText } from './ui.js';
import { LEVELS, shortAddress, num, creditsText, usd, errorText, topupText } from './words.js';
import { canPlayHevc } from './media.js';
import { baseOf, hrefFor, parseRoute as parse } from './routes.js';
import * as home from './views/home.js';
import * as create from './views/create.js';
import * as library from './views/library.js';
import * as pricing from './views/pricing.js';
import * as help from './views/help.js';
import * as moved from './views/moved.js';

const API = '/api/launch';
const KEYS = { adult: 'agi1_18plus', wallet: 'agi_wallet' };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: this visit only */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

// ---------- where the app lives ----------
const BASE = baseOf(location.pathname);
export const href = (path = '/') => hrefFor(BASE, path);
const parseRoute = (pathname, search = '') => parse(pathname, search, BASE);

// ---------- state ----------
const walletOf = (v) => (v && typeof v.session === 'string' && v.session && /^0x[0-9a-f]{40}$/i.test(String(v.wallet)) ? v : null);
const state = {
  info: null, infoFailed: false, me: null, meError: null, session: walletOf(store.get(KEYS.wallet)), hevc: null,
  jobs: new Map(), order: [], more: true, loadingMore: false,
};
const events = new EventTarget();
const emit = (type, detail = null) => events.dispatchEvent(new CustomEvent(type, { detail }));

async function getJson(query) {
  try {
    const res = await fetch(`${API}?${query}`);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'offline' } };
  }
}

// One of the app's actions, with the wallet's session (human: a box for the human check when the action needs one).
// → { ok, status, data } (never throws). Follows the answer: a session read again, one that ended, credits.
async function act(action, payload = {}, { human = null } = {}) {
  const sent = state.session;
  const body = { action, ...(sent ? { session: sent.session } : {}), ...payload };
  let r;
  try {
    r = human ? await withHuman(human, 'studio', (extra) => postJson(API, { ...body, ...extra })) : await postJson(API, body);
  } catch (err) {
    r = { ok: false, status: 0, data: { error: ['offline', 'not_configured'].includes(err?.message) ? err.message : 'human_check' } };
  }
  const d = r.data || {};
  if (sent && state.session?.wallet === sent.wallet) {
    if (d.signedOut === true) forget();
    else if (typeof d.session === 'string' && [1, 2, 3].includes(d.level)) keep({ ...state.session, session: d.session, level: d.level }, { quiet: true });
  }
  if (d.credits && Number.isFinite(Number(d.credits.paid)) && state.me) setCredits(d.credits);
  return r;
}

// ---------- the wallet ----------
function keep(profile, { quiet = false } = {}) {
  const next = walletOf({ session: profile.session, wallet: String(profile.wallet).toLowerCase(), level: profile.level, name: profile.name ?? null, notes: profile.notes || [] });
  if (!next) return;
  const changed = next.wallet !== state.session?.wallet || next.level !== state.session?.level;
  state.session = next;
  store.set(KEYS.wallet, next);
  if (!quiet || changed) emit('wallet');
  if (changed) refreshMe();
}
function forget() {
  state.session = null;
  state.me = null;
  clearJobs();
  store.del(KEYS.wallet);
  emit('wallet');
  emit('me');
}
addEventListener('storage', (e) => {
  if (e.key !== KEYS.wallet && e.key !== null) return;
  const next = walletOf(store.get(KEYS.wallet));
  if (next?.session === state.session?.session) return;
  state.session = next;
  state.me = null;
  clearJobs();
  emit('wallet');
  if (next) refreshMe(); else emit('me');
});

// The wallet dialog: the wallets in this browser, the site's sign-in. → the session, or null when closed
function connect() {
  return new Promise((resolve) => {
    if (state.session) { resolve(state.session); return; }
    const d = dialog({ title: 'Connect your wallet', sub: 'A free signature to show it’s you. Never a transaction.', size: 'sm' });
    const note = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
    const list = h('div', { class: 'vs-wallets' });
    const here = location.href.split('#')[0];
    const appsNote = h('p', { class: 'vs-muted vs-small' });
    const apps = h('div', { hidden: true }, appsNote, h('div', { class: 'vs-actions' },
      linkBtn('Open in MetaMask', `https://metamask.app.link/dapp/${location.host}${location.pathname}`, { size: 'sm', icon: 'external', attrs: { rel: 'noopener noreferrer' } }),
      linkBtn('Open in Phantom', `https://phantom.app/ul/browse/${encodeURIComponent(here)}?ref=${encodeURIComponent(location.origin)}`, { size: 'sm', icon: 'external', attrs: { rel: 'noopener noreferrer' } }),
      linkBtn('Open in Coinbase Wallet', `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(here)}`, { size: 'sm', icon: 'external', attrs: { rel: 'noopener noreferrer' } })),
    h('p', { class: 'vs-fine', text: "Robinhood Wallet: open its Web3 tab, then this page's address." }));
    add(d.body, h('p', { class: 'vs-muted', text: 'Your wallet holds your credits here and reads your $AGI for holder perks. AGI Studio never asks it to send anything: you buy credits from your own wallet app.' }), list, apps, note);
    let result = null, attempt = 0;
    d.done.then(() => resolve(result));
    say(note, 'Looking for wallets…');
    findWallets().then((found) => {
      say(note, '');
      put(list, ...found.map((w) => {
        const b = h('button', { type: 'button', class: 'vs-wallet' });
        add(b, w.icon ? h('img', { src: w.icon, alt: '', width: 30, height: 30 }) : h('span', { class: 'vs-wallet-letter', text: (w.name || 'W').slice(0, 1).toUpperCase(), attrs: { 'aria-hidden': 'true' } }), h('span', { text: w.name }));
        b.addEventListener('click', () => go(w));
        return b;
      }));
      apps.hidden = found.length > 0;
      if (!found.length) appsNote.textContent = matchMedia('(pointer: coarse)').matches ? NO_WALLET.phone : NO_WALLET.computer;
      else list.querySelector('button')?.focus();
    });
    async function go(w) {
      const mine = ++attempt;
      try {
        const profile = await signInWithWallet(w.provider, (step) => { if (mine === attempt) say(note, WALLET_STEPS[step]); });
        if (mine !== attempt || !d.el.open) return;
        keep(profile);
        result = state.session;
        toast(`Connected ${shortAddress(result.wallet)}`, 'good');
        d.close();
      } catch (err) {
        if (mine === attempt) say(note, explainWalletError(err), 'bad');
      }
    }
  });
}
const requireWallet = async () => state.session || connect();

// ---------- 18+ ----------
const isAdult = () => store.get(KEYS.adult) === true;
function requireAdult() {
  if (isAdult()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let yes = false;
    const d = dialog({ title: 'AGI Studio is for adults', sub: 'Everything here is made by AI and kept PG-13.', size: 'sm' });
    add(d.body, h('p', { class: 'vs-muted', text: "Never a real person without their OK, never a famous person, never anyone under 18. Please confirm you're 18 or older." }));
    const ok = btn("I'm 18 or older", { kind: 'primary', size: 'lg' });
    ok.addEventListener('click', () => { yes = true; store.set(KEYS.adult, true); d.close(); });
    d.setFoot(linkBtn("I'm not", 'https://agi1.app/', { kind: 'quiet' }), ok);
    d.done.then(() => resolve(yes));
    ok.focus();
  });
}

// ---------- this wallet: its credits and its videos ----------
let meLoading = null;
function refreshMe() {
  if (!state.session) { state.me = null; emit('me'); return Promise.resolve(null); }
  meLoading ??= (async () => {
    const before = state.session?.wallet;
    const r = await act('vid-me');
    meLoading = null;
    if (state.session?.wallet !== before) return state.me;
    if (r.ok) {
      state.me = r.data;
      state.meError = null;
      for (const j of r.data.jobs || []) putJob(j, { quiet: true });
      state.more = (r.data.jobs || []).length >= 40;
      emit('jobs');
      if (r.data.free?.granted && r.data.free.free > 0) toast(`Your ${LEVELS[state.session.level] || 'holder'} perk: ${creditsText(r.data.free.free)} free this month`, 'good');
      watch();
    } else {
      state.meError = r.data?.error || 'busy';
      if (r.data?.error === 'signed_out') state.me = null;
    }
    emit('me');
    return state.me;
  })();
  return meLoading;
}
function setCredits(c) {
  if (!state.me || !c) return;
  const prev = state.me.credits || {};
  const n = (k) => (c[k] !== undefined && c[k] !== null && Number.isFinite(Number(c[k])) ? Math.max(0, Number(c[k])) : Math.max(0, Number(prev[k]) || 0));
  const paid = n('paid'), free = n('free'), bonus = n('bonus');
  state.me = { ...state.me, credits: { ...prev, paid, free, bonus, total: paid + free + bonus } };
  emit('me');
}
const credits = () => state.me?.credits?.total ?? 0;

// ---------- the videos (newest first), and how the ones being made are going ----------
const MAKING = new Set(['queued', 'making', 'saving']);
function putJob(j, { quiet = false } = {}) {
  if (!j?.id) return;
  const before = state.jobs.get(j.id);
  if (before && JSON.stringify(before) === JSON.stringify(j)) return;          // nothing new: nothing redrawn
  state.jobs.set(j.id, j);
  if (!before) {
    state.order.push(j.id);
    state.order.sort((a, b) => (state.jobs.get(b).created || 0) - (state.jobs.get(a).created || 0));
  }
  if (!quiet) emit('jobs');
  if (before && MAKING.has(before.status) && !MAKING.has(j.status)) finished(j);
}
function removeJob(id) {
  state.jobs.delete(id);
  state.order = state.order.filter((x) => x !== id);
  emit('jobs');
}
function clearJobs() { state.jobs.clear(); state.order = []; state.more = true; emit('jobs'); }
const jobList = () => state.order.map((id) => state.jobs.get(id)).filter((j) => j && j.status !== 'deleted');
async function loadMore() {
  if (state.loadingMore || !state.more || !state.session) return;
  const last = jobList().at(-1);
  if (!last) return;
  state.loadingMore = true;
  const r = await act('vid-more', { before: last.created });
  state.loadingMore = false;
  if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
  for (const j of r.data.jobs || []) putJob(j, { quiet: true });
  state.more = (r.data.jobs || []).length >= 30;
  emit('jobs');
}
// A video finished: said in a toast (and, with the page in the background, a notification and the tab's title)
let unseen = 0;
function finished(j) {
  if (j.status === 'done') {
    // (on a canvas board, its shot's card shows it, so no toast: Generate all would stack one for every shot)
    if (current.view !== 'canvas') toast(j.draft ? 'Your draft is ready' : 'Your video is ready', 'good', { action: { label: 'Watch', run: () => nav(href(`/v/${j.id}`)) } });
    if (document.hidden) {
      unseen += 1;
      document.title = `(${unseen}) Ready · AGI Studio`;
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Your video is ready', { body: (j.prompt || '').slice(0, 90), tag: j.id, icon: '/favicon.svg' }); } catch { /* not here */ }
    }
  } else if (j.status === 'failed') {
    toast(`A video couldn't be made: your ${creditsText(j.cost)} are back.`, 'bad');
  }
}
addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (unseen) { unseen = 0; document.title = titleNow; }
    // (2026-12-02) returning to a tab with videos in progress: poll right away instead of waiting up to 20 s
    if (state.session && jobList().some((j) => MAKING.has(j.status))) {
      clearTimeout(watching);
      watching = null;
      watch(500);
    }
  }
});
let titleNow = document.title;
let watching = null;
// (2026-12-01) a film being made in Simple mode keeps asking with the page in the background, so its next shots start
let awake = 0;
function keepAwake() {
  awake++;
  watch();
  let done = false;
  return () => { if (!done) { done = true; awake = Math.max(0, awake - 1); } };
}
function watch(firstMs = 4_000) {
  if (watching) return;
  const tick = async () => {
    watching = null;
    const ids = jobList().filter((j) => MAKING.has(j.status)).map((j) => j.id).slice(0, 40);
    if (!ids.length || !state.session) return;
    if (!document.hidden || awake > 0) {
      const r = await act('vid-look', { ids });
      if (r.ok) for (const j of r.data.jobs || []) putJob(j);
    }
    watching = setTimeout(tick, document.hidden ? 20_000 : 6_000);
  };
  watching = setTimeout(tick, firstMs);
}
const jobs = {
  all: jobList, get: (id) => state.jobs.get(id) || null, put: (j) => { putJob(j); watch(); }, remove: removeJob, loadMore,
  get more() { return state.more; },
};

// ---------- the studio's settings (the same for everyone) ----------
async function loadInfo() {
  const r = await getJson('vid-info');
  if (r.ok) {
    state.info = r.data;
    state.infoFailed = false;
    if (r.data.live) applyLive(r.data.live);
  } else {
    state.infoFailed = true;
    setTimeout(loadInfo, 15_000);
  }
  emit('info');
  return state.info;
}
const downRoutes = () => new Set(state.info?.live?.down || []);

// ---------- buying credits: USDG from their own wallet app, then "Check my payment" ----------
const TOPUPS = [500, 1000, 2500];
async function buyCredits({ need = 0 } = {}) {
  if (!(await requireAdult())) return;
  if (!(await requireWallet())) return;
  if (!state.me) await refreshMe();
  const info = state.info;
  const d = dialog({ title: 'Add credits', sub: '1 credit is 1 cent. You pay in USDG on Robinhood Chain.', size: 'md' });
  if (!info?.usdg || !info.payTo) { add(d.body, h('p', { class: 'vs-note', text: errorText({ error: 'no_usdg' }) })); return d.done; }
  const short = Math.max(0, need - credits());
  let amount = TOPUPS.find((c) => c >= short) ?? TOPUPS.at(-1);
  if (short > amount) amount = Math.ceil(short / 100) * 100;
  const have = h('p', { class: 'vs-muted', text: `You have ${creditsText(credits())}.${short > 0 ? ` That needs ${creditsText(short)} more.` : ''}` });
  const title = h('p', { class: 'vs-h3' });
  const showAmount = () => { title.textContent = `Send ${usd(amount)} in USDG`; };
  const amounts = h('div', { class: 'vs-amounts', attrs: { role: 'radiogroup', 'aria-label': 'How much' } });
  for (const c of [...new Set([...(short > 2500 ? [amount] : []), ...TOPUPS])].slice(0, 3)) {
    const b = h('button', { type: 'button', class: 'vs-amount', attrs: { role: 'radio', 'aria-checked': String(c === amount) } },
      h('strong', { text: usd(c) }), h('span', { text: creditsText(c) }));
    b.addEventListener('click', () => { amount = c; for (const x of $$('.vs-amount', amounts)) x.setAttribute('aria-checked', String(x === b)); showAmount(); });
    add(amounts, b);
  }
  showAmount();
  const copy = btn('Copy', { size: 'sm', icon: 'copy' });
  copy.addEventListener('click', async () => toast(await copyText(info.payTo) ? 'Address copied' : 'Select the address and copy it', 'good'));
  const tx = h('input', { class: 'vs-input', type: 'text', attrs: { inputmode: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: "The transaction's link or ID (optional)", 'aria-label': "The transaction's link or ID (optional)" } });
  const result = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const check = btn('Check my payment', { kind: 'primary', size: 'lg', icon: 'refresh' });
  check.addEventListener('click', () => busy(check, 'Checking Robinhood Chain…', async () => {
    const pasted = tx.value.trim();
    const r = await act('vid-topup', pasted ? { tx: pasted } : {});
    const x = r.data || {};
    if (r.ok && x.ok) {
      if (x.credits) setCredits(x.credits);
      have.textContent = `You have ${creditsText(credits())}.`;
      say(result, topupText(x), x.added > 0 ? 'good' : '');
      if (x.added > 0) { tx.value = ''; toast(topupText(x), 'good'); }
      return;
    }
    say(result, errorText(x), 'bad');
  }));
  add(d.body, have, amounts,
    h('div', { class: 'vs-pay-step' }, h('b', { text: '1' }), title,
      h('p', { class: 'vs-muted vs-small', text: `From your connected wallet (${shortAddress(state.session?.wallet)}), in your own wallet app, on Robinhood Chain, to the studio's wallet:` }),
      h('div', { class: 'vs-addr' }, h('code', { text: info.payTo }), copy)),
    h('div', { class: 'vs-pay-step' }, h('b', { text: '2' }), h('p', { class: 'vs-h3', text: 'Check it here' }),
      h('p', { class: 'vs-muted vs-small', text: 'Paste its link or ID if you like. We can also find it without.' }),
      h('div', { class: 'vs-actions' }, tx, check), result),
    h('p', { class: 'vs-fine', text: `Only USDG counts (Paxos' Global Dollar on Robinhood Chain, contract ${shortAddress(info.token)}). Any amount from $1 counts: every cent is a credit, and its network fee is a little ETH. Credits have no cash value and can't be withdrawn, sold or refunded. A video that can't be made gives its credits back. Not financial advice.` }));
  return d.done;
}

// ---------- a gift link (…#gift=<its secret>): the owner's gift links of free credits, and people's ----------
// Its secret stays in the address's fragment (never sent with the page) and goes only in a POST's body; it's taken out of the
// address as soon as the page has read it.
const GIFT = /^#gift=([A-Za-z0-9_-]{22})(?![A-Za-z0-9_-])/;
let claiming = false;
async function giftFromAddress() {
  if (claiming || !/^#gift=/.test(location.hash)) return;
  claiming = true;
  const token = GIFT.exec(location.hash)?.[1] || null;
  // its secret out of the address at once (kept here in the page until the dialog closes)
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  const d = dialog({ title: 'A gift for you', sub: 'Credits for AGI Studio: 1 credit is 1 cent of video.', size: 'sm' });
  d.done.then(() => { claiming = false; });
  const box = h('div', { class: 'vs-gift', attrs: { 'aria-live': 'polite' } }, h('p', { class: 'vs-muted', text: 'Opening the gift…' }));
  const safety = h('p', { class: 'vs-fine', text: 'Claiming takes a connected wallet (a free signature, never a transaction) and 18+. Credits have no cash value. Nobody from AGI Studio ever asks you to send credits or money.' });
  add(d.body, box, safety);
  const r = token ? await act('vid-gift-peek', { token }) : { ok: true, data: { gift: null } };
  if (!d.el.open) return;
  const g = r.data?.gift;
  if (!r.ok || !g) { put(box, h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: errorText({ error: r.ok ? (r.data?.off ? 'gifts_off' : 'gift_gone') : r.data?.error }) })); return; }
  const hero = h('div', { class: 'vs-gift-hero' }, h('p', { class: 'vs-gift-big vs-num' }, icon('bolt', { size: 30 }), h('span', { text: creditsText(g.credits) })),
    h('p', { class: 'vs-muted', text: `${usd(g.credits)} of video${g.from ? `, from ${g.from}` : ''}` }), g.note ? h('p', { class: 'vs-gift-note', text: `“${g.note}”` }) : null);
  if (g.status !== 'open') {
    put(box, hero, h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: errorText({ error: `gift_${g.status}` }) }));
    return;
  }
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  put(box, hero, msg);
  const claim = btn(`Claim ${creditsText(g.credits)}`, { kind: 'primary', size: 'lg', icon: 'check' });
  d.setFoot(claim);
  claim.focus();
  claim.addEventListener('click', async () => {
    say(msg, '');
    if (!(await requireAdult()) || !(await requireWallet())) return;
    busy(claim, 'Claiming…', async () => {
      const c = await act('vid-gift-claim', { token });
      const x = c.data || {};
      if (c.ok && x.ok) {
        if (!state.me) await refreshMe(); else if (x.credits) setCredits(x.credits);
        put(box, h('div', { class: 'vs-gift-hero' }, h('p', { class: 'vs-gift-big vs-num' }, icon('check', { size: 30 }), h('span', { text: `${creditsText(x.got)} are yours` })),
          x.from ? h('p', { class: 'vs-muted', text: `From ${x.from}` }) : null));
        d.setFoot(linkBtn('Make a video', href('/create'), { kind: 'primary', icon: 'sparkle', data: { vsLink: '' } }));
        d.foot.querySelector('a')?.addEventListener('click', () => d.close());
        toast(`${creditsText(x.got)} are yours`, 'good');
        return;
      }
      say(msg, errorText(x), 'bad');
      if (['gift_claimed', 'gift_canceled', 'gift_expired', 'gift_gone', 'gift_own', 'banned', 'gifts_off'].includes(x.error)) claim.hidden = true;
    });
  });
}
addEventListener('hashchange', giftFromAddress);

// ---------- the bar ----------
function renderBar() {
  const slot = $('[data-vs-account]');
  if (!slot) return;
  const s = state.session;
  if (!s) {
    put(slot, btn('Connect wallet', { kind: 'secondary', size: 'sm', icon: 'wallet', on: { click: () => connect() } }));
    return;
  }
  const pill = h('div', { class: 'vs-credits' },
    h('a', { class: 'vs-credits-n', href: href('/pricing'), dataset: { vsLink: '' }, attrs: { 'aria-label': `${creditsText(credits())}: prices` } },
      icon('bolt', { size: 16 }), h('span', { class: 'vs-num', text: state.me ? num(credits()) : state.meError ? '–' : '…' })),
    h('button', { type: 'button', class: 'vs-credits-add', attrs: { 'aria-label': 'Add credits' }, on: { click: () => buyCredits() } }, icon('plus', { size: 16 })));
  const who = h('button', { type: 'button', class: 'vs-who', attrs: { 'aria-label': `Your wallet ${shortAddress(s.wallet)}, ${LEVELS[s.level] || LEVELS[1]}` } },
    h('span', { class: `vs-dot vs-dot-${s.level}`, attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'vs-who-addr', text: shortAddress(s.wallet) }));
  who.addEventListener('click', walletMenu);
  put(slot, pill, who);
}
function walletMenu() {
  const s = state.session;
  if (!s) return;
  const d = dialog({ title: shortAddress(s.wallet), sub: `${LEVELS[s.level] || LEVELS[1]}${s.level >= 2 ? ': free credits every month' : ''}`, size: 'sm' });
  const c = state.me?.credits;
  add(d.body,
    c ? h('p', { class: 'vs-muted', text: `${creditsText(c.total)}: ${num(c.paid)} bought, ${num(c.free)} free this month${c.bonus ? `, ${num(c.bonus)} bonus` : ''}.` }) : null,
    h('div', { class: 'vs-menu-list' },
      btn('Add credits', { kind: 'quiet', icon: 'plus', on: { click: () => { d.close(); buyCredits(); } } }),
      linkBtn('My videos', href('/library'), { kind: 'quiet', icon: 'grid', data: { vsLink: '' } }),
      linkBtn('Prices', href('/pricing'), { kind: 'quiet', icon: 'bolt', data: { vsLink: '' } }),
      linkBtn('Help and support', href('/help'), { kind: 'quiet', icon: 'info', data: { vsLink: '' } }),
      // (2026-12-01) the owner's tools are this app's own page; the team's (support tickets, reports) open their own
      state.me?.owner ? linkBtn('Owner tools', href('/owner'), { kind: 'quiet', icon: 'lock', data: { vsLink: '' } }) : null,
      state.me?.team ? linkBtn('Team tools', href('/mod'), { kind: 'quiet', icon: 'lock', data: { vsFull: '' } }) : null,
      btn('Disconnect', { kind: 'quiet', icon: 'logout', on: { click: () => { d.close(); forget(); toast('Disconnected'); } } })),
    h('p', { class: 'vs-fine', text: 'Crush (10,000+ $AGI) gets 100 free credits a month and Soulmate (1,000,000+) 400: a thank-you for holding, not an investment. Not financial advice.' }));
  $$('a', d.body).forEach((a) => a.addEventListener('click', () => d.close()));
}
function markNav(view) {
  for (const a of $$('[data-vs-route]')) {
    if (a.dataset.vsRoute === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

// ---------- the router ----------
// (2026-12-01) Owner tools: loaded only when the owner opens them (none of it in the pages everyone loads)
const owner = { render: (...a) => import('./views/owner.js').then((m) => m.render(...a)) };
// (2026-12-01) Canvas: loaded when it's opened (its board, nodes and timeline are only for the people who use it)
const canvas = { render: (...a) => import('./views/canvas.js').then((m) => m.render(...a)) };
// (2026-12-02) MCP: loaded when opened (connect AGI Studio to ChatGPT, Claude, Cursor, Claude Code and more)
const mcp = { render: (...a) => import('./views/mcp.js').then((m) => m.render(...a)) };
const VIEWS = { home, create, mcp, canvas, library, pricing, help, moved, owner, team: { render: teamView }, missing: { render: missingView } };
// (on agi1.app a rewrite opens the team's own page there first: this shows only where none did)
function teamView(ctx, route, root) {
  document.title = 'Team tools · AGI Studio';
  add(root, h('section', { class: 'vs-wrap vs-empty' },
    h('h1', { class: 'vs-title', text: 'Team tools', attrs: { tabindex: '-1' } }),
    h('p', { text: 'The team’s tools open in their own page.' }),
    linkBtn('Open them', location.pathname, { kind: 'primary', data: { vsFull: '' } })));
}
let current = { stop: null, token: 0, view: null, onRoute: null };
function missingView(ctx, route, root) {
  document.title = 'Not here · AGI Studio';
  add(root, h('section', { class: 'vs-wrap vs-empty' },
    h('h1', { class: 'vs-title', text: "This page isn't here", attrs: { tabindex: '-1' } }),
    h('p', { text: 'The link may be mistyped.' }),
    linkBtn('Make a video', href('/create'), { kind: 'primary', data: { vsLink: '' } })));
}
async function show({ focus = false } = {}) {
  closeDialogs();
  current.stop?.();
  const token = ++current.token;
  const route = parseRoute(location.pathname, location.search);
  const root = $('[data-vs-view]');
  put(root);
  root.dataset.view = route.view;
  current.view = route.view;
  current.onRoute = null;
  markNav(route.view === 'library' && route.id ? 'library' : route.view);
  const stops = [];
  const ctx = makeCtx(route, stops, () => token === current.token);
  current.stop = () => { for (const f of stops.splice(0)) { try { f(); } catch { /* ignore */ } } };
  try {
    const stop = await VIEWS[route.view].render(ctx, route, root);
    if (typeof stop === 'function') stops.push(stop);
  } catch (err) {
    console.error('[studio]', err);
    if (token === current.token) put(root, h('p', { class: 'vs-wrap vs-note', text: errorText({ error: 'busy' }) }));
  }
  titleNow = document.title;
  if (token !== current.token) return;
  if (focus) (root.querySelector('h1[tabindex]') || $('#vs-main'))?.focus({ preventScroll: true });
  if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: 'start' });
}
function nav(path, { replace = false, keepScroll = false } = {}) {
  const url = new URL(path, location.origin);
  if (url.pathname + url.search === location.pathname + location.search) { show({ focus: true }); return; }
  history[replace ? 'replaceState' : 'pushState']({}, '', url.pathname + url.search + url.hash);
  if (!keepScroll) scrollTo(0, 0);
  show({ focus: true });
}
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.vsFull !== undefined) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  const inApp = BASE ? url.pathname === BASE || url.pathname.startsWith(`${BASE}/`) : parseRoute(url.pathname).view !== 'missing';
  if (!inApp || parseRoute(url.pathname).view === 'team') return;
  e.preventDefault();
  nav(url.pathname + url.search + url.hash, { keepScroll: a.dataset.vsKeep === '1' });
});
// Back and Forward: the view may take a change of its own address itself (the library opens and closes a video) instead of
// being drawn again
addEventListener('popstate', () => {
  const r = parseRoute(location.pathname, location.search);
  if (current.onRoute && current.view === r.view) {
    try { if (current.onRoute(r) === true) { markNav(r.view); return; } } catch { /* drawn again below */ }
  }
  show({ focus: true });
});

function makeCtx(route, stops, alive) {
  return {
    route, href, nav, alive, BASE,
    get info() { return state.info; },
    get infoFailed() { return state.infoFailed; },
    get me() { return state.me; },
    get meError() { return state.meError; },
    get session() { return state.session; },
    get level() { return state.session?.level || 1; },
    get credits() { return credits(); },
    get hevc() { return state.hevc; },
    down: downRoutes,
    adult: isAdult,
    jobs,
    getJson, act, connect, requireWallet, requireAdult, refreshMe, setCredits, buyCredits, toast,
    keepAwake() { const release = keepAwake(); stops.push(release); return release; },
    on(type, fn) { events.addEventListener(type, fn); stops.push(() => events.removeEventListener(type, fn)); },
    later(fn, ms) { const t = setTimeout(() => { if (alive()) fn(); }, ms); stops.push(() => clearTimeout(t)); return t; },
    every(fn, ms) { const t = setInterval(() => { if (alive()) fn(); }, ms); stops.push(() => clearInterval(t)); return t; },
    listen(target, type, fn, opts) { target.addEventListener(type, fn, opts); stops.push(() => target.removeEventListener(type, fn, opts)); },
    stop(fn) { stops.push(fn); },
    onRoute(fn) { if (alive()) current.onRoute = fn; },
  };
}

// ---------- while the studio is being set up (the video service's key or its database isn't there yet) ----------
function setupBanner() {
  const main = $('#vs-main');
  if (!main) return;
  let b = $('[data-vs-setup]');
  const off = state.info ? state.info.on === false : false;
  if (!off) { b?.remove(); return; }
  if (!b) {
    b = h('div', { class: 'vs-setup', dataset: { vsSetup: '' }, attrs: { role: 'status' } },
      h('div', { class: 'vs-wrap' }, icon('clock', { size: 18 }), h('span', { text: 'Making videos opens very soon. Look around: every model, tool and price is here already.' })));
    main.prepend(b);
  }
}

// ---------- start ----------
function start() {
  for (const a of $$('[data-vs-path]')) a.setAttribute('href', href(a.dataset.vsPath));
  events.addEventListener('wallet', renderBar);
  events.addEventListener('me', renderBar);
  events.addEventListener('info', setupBanner);
  renderBar();
  loadInfo();
  canPlayHevc().then((v) => { state.hevc = v; emit('hevc'); });
  if (state.session) refreshMe();
  show();
  giftFromAddress();
}
start();
