// AGI Studio, the video studio: Owner tools (2026-12-01; the owner, of the page from before the video studio: "can you also
// fix this"). Only the owner's wallet: our server answers every action here with not_owner for anyone else (server/inf-api.js),
// and this page asks nothing before it knows the wallet is the owner's. Four tabs, its address ?tab=…:
//   • Overview: the video service (taking videos, or the last video it refused itself, in its own words; what it charged; its
//     balance and task log: its name and links come from our server, only to the owner: server/inf-admin.js), the numbers
//     (videos, credits, people, support), the wallets our server reads, alerts on Telegram and their levels, and the services
//     to look at yourself
//   • Videos: the latest videos, everyone's: never a prompt, and a wallet only as the first letters of its scrambled code
//   • Team: who answers support tickets and takes reports (their page: /studio/mod), added by their wallet's address
//   • Gifts: gift links of free credits with the owner's message, who can use AGI Studio while it's private, credits for testing
// The same server actions as the page from before (inf-admin, inf-admin-set, inf-team-set, inf-team-remove, inf-owner-links,
// inf-owner-link, inf-owner-link-cancel, inf-access, inf-access-set, inf-access-remove, inf-gift); its Content tab (the
// influencer app's spotlight, trend clips, example pictures and reports) isn't here: the video studio has none of them.
import { h, add, put, icon, btn, linkBtn, busy, say, copyText } from '../ui.js';
import { errorText, num, creditsText, ago, modelName, resLabel } from '../words.js';
import { TOOLS } from '../catalog.js';

const TABS = [['overview', 'Overview', 'bolt'], ['videos', 'Videos', 'film'], ['team', 'Team', 'lock'], ['gifts', 'Gifts', 'sparkle']];
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const NICK = /^[A-Za-z0-9](?:[A-Za-z0-9 ._-]{0,22}[A-Za-z0-9])$/;
const BIG = 20_000;                                // credits from which a gift takes a second tap
const LINK_AMOUNTS = [100, 500, 1000, 5000, 10000];
const TEST_AMOUNTS = [100, 1000, 5000, 10000];
// the balances the video studio still has: the influencer app's AI services (pictures, 3D) aren't shown
const SHOWN = new Set(['payto', 'prize', 'gas']);
const LEVEL_KEYS = ['prize_agi', 'prize_eth', 'gas_eth'];
const ROLES = { mod: ['Mod', 'Answers support tickets, hides what was reported and can ban a wallet.'], support: ['Support', 'Answers support tickets.'] };
const VIA = { owner: 'You let it in', credits: 'Credits for testing', link: 'One of your gift links' };
const FAILED = { refused: 'The safety check refused it', settings: "The model couldn't use its settings", timeout: 'It took too long',
  expired: "It couldn't be saved in time", busy: 'The video service was too busy', service: 'The video service refused it', too_big: 'It came out too big' };

// the owner's own "no"s, as this page says them (the rest: the studio's own words)
const WHY = {
  not_owner: 'Only the owner’s wallet can do this.',
  levels: 'Each level is a number from 0 (never alert) up.',
  team_address: 'That isn’t a wallet address: 0x and 40 letters and numbers.',
  team_self: 'That’s your own wallet: the owner can already do everything.',
  team_role: 'Pick a role.',
  team_nick: 'A nickname of 2 to 24 letters, numbers, spaces, dots, dashes or underscores, starting and ending with a letter or number.',
  nick_taken: 'That nickname is a role’s name: pick another.',
  team_full: 'Your team is full: take someone off first.',
  access_address: 'That isn’t a wallet address: 0x and 40 letters and numbers.',
  access_self: 'That’s your own wallet: it’s always in.',
  access_note: 'A note of 24 characters at most.',
  access_full: 'The list is full: take a wallet off first.',
  access_gone: 'That wallet isn’t on the list any more.',
  link_credits: 'A whole number of credits, from 1 to 100,000.',
  links_full: 'You have the most links waiting at once: take one back first.',
  note_long: 'Your message is too long: 200 characters at most.',
  note_link: 'No links in the message.',
  note_contact: 'No contacts in the message.',
  note_deal: 'No deals or offers in the message.',
  note_words: 'Your message can’t say that. Try other words.',
  gift_credits: 'A whole number of credits, from 1 to 100,000.',
  gift_to: 'That isn’t a wallet address: 0x and 40 letters and numbers.',
  bad_request: 'That didn’t look right. Check it and try again.',
};
const whyText = (d) => WHY[d?.error] || errorText(d || {});
const money = (n, digits = 2) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const cents = (n) => money(Number(n || 0) / 100);
const amount = (v, unit) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: unit === 'ETH' ? 5 : 2 })} ${unit}`;
const dateText = (t) => (Number.isFinite(t) ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const short = (a) => (a ? `${String(a).slice(0, 6)}…${String(a).slice(-4)}` : '');
const whole = (text) => {
  const n = Number(String(text || '').replace(/[,\s]/g, ''));
  return Number.isInteger(n) && n > 0 ? n : null;
};

// a second tap for what can't be undone easily: its label says so for 6 seconds
function twoTap(button, armedLabel, go) {
  let armed = false, timer = null;
  const first = [...button.childNodes];
  button.addEventListener('click', () => {
    if (button.disabled) return;
    if (!armed) {
      armed = true;
      button.dataset.armed = '1';
      put(button, h('span', { text: armedLabel }));
      timer = setTimeout(() => { armed = false; delete button.dataset.armed; put(button, ...first); }, 6000);
      return;
    }
    clearTimeout(timer);
    armed = false;
    delete button.dataset.armed;
    put(button, ...first);
    go();
  });
  return button;
}
const section = (title, ...kids) => h('section', { class: 'vs-osec' }, h('div', { class: 'vs-osec-head' }, h('h2', { class: 'vs-h2', text: title })), ...kids);
const note = (text, kind = '') => h('p', { class: 'vs-note', dataset: { kind }, text });
const badge = (text, kind = '') => h('span', { class: 'vs-ostate', dataset: { kind }, text });
const field = (label, input, hint = null, err = null) => h('div', { class: 'vs-ofield' },
  h('label', { class: 'vs-label', attrs: { for: input.id }, text: label }), input, hint ? h('p', { class: 'vs-hint', text: hint }) : null, err);
let uid = 0;
const nextId = (p) => `${p}-${++uid}`;
const out = (href, label, kind = 'quiet') => linkBtn(label, href, { kind, size: 'sm', icon: 'external', attrs: { target: '_blank', rel: 'noopener noreferrer' } });

export async function render(ctx, route, root) {
  document.title = 'Owner tools · AGI Studio';
  const body = h('div', { class: 'vs-owner-body' });
  add(root, h('section', { class: 'vs-wrap vs-owner' },
    h('div', { class: 'vs-page-head' }, h('div', {},
      h('h1', { class: 'vs-title', text: 'Owner tools', attrs: { tabindex: '-1' } }),
      h('p', { class: 'vs-lead', text: 'Only your wallet sees this page: the video service, the numbers, your team and gifts of credits.' }))),
    body));

  // who's here: signed out, being checked, not the owner, or the owner (drawn again only when that changes)
  let shown = '';
  const gate = () => {
    const s = ctx.session;
    const state = !s ? 'out' : !ctx.me ? (ctx.meError ? 'error' : 'wait') : ctx.me.owner ? `owner:${s.wallet}` : 'no';
    if (state === shown) return;
    shown = state;
    if (state === 'out') {
      put(body, h('div', { class: 'vs-owner-gate' }, h('p', { text: 'Connect the owner’s wallet to see this page.' }),
        btn('Connect wallet', { kind: 'primary', icon: 'wallet', on: { click: () => ctx.connect() } })));
    } else if (state === 'wait') {
      put(body, h('p', { class: 'vs-muted', text: 'Checking your wallet…' }));
    } else if (state === 'error') {
      put(body, note(errorText({ error: 'busy' }), 'bad'), h('div', { class: 'vs-actions' }, btn('Try again', { on: { click: () => ctx.refreshMe() } })));
    } else if (state === 'no') {
      put(body, h('div', { class: 'vs-owner-gate' }, h('p', { text: 'This page is only for the owner’s wallet.' }),
        ctx.me?.team ? linkBtn('Open Team tools', ctx.href('/mod'), { icon: 'lock', data: { vsFull: '' } }) : null));
    } else {
      tools(ctx, route, body);
    }
  };
  ctx.on('wallet', gate);
  ctx.on('me', gate);
  gate();
}

// ---------- the four tabs ----------
function tools(ctx, route, body) {
  const bar = h('div', { class: 'vs-otabs', attrs: { role: 'tablist', 'aria-label': 'Owner tools' } });
  const panels = {};
  const asked = route.q.get('tab') === 'testing' ? 'gifts' : route.q.get('tab');
  let tab = TABS.some(([k]) => k === asked) ? asked : 'overview';
  // the numbers, the balances, the team and the latest videos: one answer (inf-admin), read when a tab needs it
  const admin = { data: null, loading: null, error: null, read: [] };
  const loadAdmin = async ({ fresh = false } = {}) => {
    if (admin.loading) return admin.loading;
    admin.loading = (async () => {
      const r = await ctx.act('inf-admin', fresh ? { fresh: true } : {});
      admin.loading = null;
      if (!ctx.alive()) return;
      if (r.ok && Array.isArray(r.data?.balances)) { admin.data = r.data; admin.error = null; } else {
        admin.error = r.data || { error: 'busy' };
        // (read again and not answered: what's shown stays, and says so)
        if (admin.data) { ctx.toast(whyText(admin.error), 'bad'); return; }
      }
      for (const f of admin.read) f();
    })();
    return admin.loading;
  };
  const buttons = TABS.map(([key, label, ic]) => {
    const b = h('button', { type: 'button', class: 'vs-otab', attrs: { role: 'tab', id: `vs-otab-${key}`, 'aria-controls': `vs-opanel-${key}`, 'aria-selected': String(key === tab), tabindex: key === tab ? '0' : '-1' } },
      icon(ic, { size: 16 }), h('span', { text: label }));
    b.addEventListener('click', () => pick(key, { focus: false }));
    b.addEventListener('keydown', (e) => {
      const i = TABS.findIndex(([k]) => k === key);
      const to = e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length] : e.key === 'ArrowLeft' ? TABS[(i + TABS.length - 1) % TABS.length] : null;
      if (to) { e.preventDefault(); pick(to[0], { focus: true }); }
    });
    return b;
  });
  add(bar, buttons);
  const holder = h('div', { class: 'vs-opanels' });
  put(body, bar, holder);
  function pick(key, { focus }) {
    tab = key;
    buttons.forEach((b, i) => { const on = TABS[i][0] === key; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    const q = new URLSearchParams(location.search);
    if (key === 'overview') q.delete('tab'); else q.set('tab', key);
    history.replaceState(history.state, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
    if (!panels[key]) {
      const p = h('div', { class: 'vs-opanel', attrs: { role: 'tabpanel', id: `vs-opanel-${key}`, 'aria-labelledby': `vs-otab-${key}`, tabindex: '0' } });
      panels[key] = p;
      add(holder, p);
      ({ overview, videos, team, gifts })[key](ctx, p, admin, loadAdmin);
    }
    for (const [k, p] of Object.entries(panels)) p.hidden = k !== key;
  }
  pick(tab, { focus: false });
}

// Draws what needs inf-admin's answer, and again when it's read again
function withAdmin(ctx, panel, admin, loadAdmin, draw) {
  const redraw = () => {
    if (!ctx.alive()) return;
    if (admin.data) draw(admin.data);
    else if (admin.error) put(panel, note(whyText(admin.error), 'bad'), h('div', { class: 'vs-actions' }, btn('Try again', { icon: 'refresh', on: { click: () => { put(panel, h('p', { class: 'vs-muted', text: 'Reading…' })); loadAdmin(); } } })));
    else put(panel, h('p', { class: 'vs-muted', text: 'Reading…' }));
  };
  admin.read.push(redraw);
  redraw();
  if (!admin.data && !admin.loading) loadAdmin();
}

// ---------- Overview ----------
function overview(ctx, panel, admin, loadAdmin) {
  // the levels' boxes are drawn once (what's typed stays while the rest is drawn again)
  let levels = null;
  withAdmin(ctx, panel, admin, loadAdmin, (d) => {
    const v = d.videos?.service || {};
    const STATE = { ok: ['Taking videos', 'good'], refused: ['Refused a video', 'bad'], off: ['Not set up', 'bad'], unknown: ['Couldn’t check it', ''] };
    const [stateText, stateKind] = STATE[v.state] || STATE.unknown;
    const service = h('div', { class: 'vs-ocard vs-ocard-service', dataset: { state: v.state || 'unknown' } },
      h('div', { class: 'vs-ocard-head' }, h('h3', { class: 'vs-h3', text: v.name || 'The video service' }), badge(stateText, stateKind)),
      v.state === 'refused' ? h('p', { class: 'vs-ocard-alert' }, icon('alert', { size: 18 }),
        h('span', { text: `It refused a video ${Number.isFinite(v.refusedAt) ? ago(v.refusedAt) : 'lately'}${v.said ? `: “${v.said}”` : ''}. Until it’s fixed, videos fail and their credits come back. Top it up, or check its key.` })) : null,
      v.note ? h('p', { class: 'vs-ocard-note', text: v.note }) : null,
      v.spent ? h('div', { class: 'vs-ospent-box' }, h('p', { class: 'vs-label', text: 'What it charged for the videos made here' }), h('dl', { class: 'vs-ospent' },
        h('div', {}, h('dt', { text: '24 hours' }), h('dd', { class: 'vs-num', text: money(v.spent.day) })),
        h('div', {}, h('dt', { text: '7 days' }), h('dd', { class: 'vs-num', text: money(v.spent.week) })),
        h('div', {}, h('dt', { text: '30 days' }), h('dd', { class: 'vs-num', text: money(v.spent.month) })))) : null,
      v.state !== 'off' ? h('p', { class: 'vs-hint', text: Number.isFinite(v.sentAt) ? `The last video it took: ${ago(v.sentAt)}.` : 'It hasn’t taken a video yet.' }) : null,
      h('div', { class: 'vs-actions' }, v.link ? out(v.link, String(v.text || 'Balance and top-ups').replace(/\s*↗$/, ''), 'primary') : null, v.logs ? out(v.logs, 'Task log') : null),
      h('p', { class: 'vs-fine', text: 'Its API doesn’t share your balance, so this page shows what it charged and the last time it refused a video itself. With Telegram alerts on, a refusal reaches you within half an hour.' }));

    // the numbers
    const s = d.videos?.stats, st = d.stats || {}, cr = st.credits || {};
    const tile = (label, big, small) => h('div', { class: 'vs-ostat' }, h('dt', { text: label }), h('dd', {}, h('span', { class: 'vs-ostat-n vs-num', text: big }), small ? h('small', { text: small }) : null));
    const numbers = h('dl', { class: 'vs-ostats' },
      s ? [
        tile('Videos made, 7 days', num(s.made.week), `${num(s.made.day)} in 24 hours · ${num(s.made.month)} in 30 days · ${num(s.made.all)} in all`),
        tile('Credits they took, 7 days', num(s.credits.week), `${cents(s.credits.week)} · ${num(s.credits.day)} in 24 hours · ${num(s.credits.month)} in 30 days`),
        tile('Failed and refunded, 7 days', num(s.failed.week), `${num(s.failed.day)} in 24 hours`),
        tile('Being made now', num(s.making), `${num(s.walletsWeek)} wallet${s.walletsWeek === 1 ? '' : 's'} made one in 7 days`),
        tile('Seconds of video, 7 days', num(s.seconds.week), `${num(s.seconds.month)} in 30 days`),
      ] : ['Videos made, 7 days', 'Credits they took, 7 days', 'Failed and refunded, 7 days', 'Being made now', 'Seconds of video, 7 days'].map((l) => tile(l, '—', '')),
      tile('Credits bought this week', num(cr.boughtWeek), `${cents(cr.boughtWeek)} in USDG · today ${num(cr.boughtToday)} · this month ${num(cr.boughtMonth)}`),
      tile('Free credits this month', num((cr.freeMonth || 0) + (cr.giftsMonth || 0)), `${num(cr.freeMonth)} holders’ · ${num(cr.giftsMonth)} gifts · ${num(cr.linksOpen)} gift link${cr.linksOpen === 1 ? '' : 's'} waiting`),
      tile('Support tickets waiting', num(st.tickets?.open), `${num(st.tickets?.answered)} answered, waiting for their writer`));
    const missing = d.videos?.missing ? note('The videos’ numbers need the newest supabase/videos.sql: in Supabase, SQL Editor → New query → paste all of it → Run (it’s safe to run again; it ends with videos_ready = 1).', 'bad')
      : d.videos?.error ? note('The videos’ numbers couldn’t be read just now.', 'bad') : null;

    // the wallets our server reads
    const BSTATE = { ok: ['OK', 'good'], low: ['Low', 'bad'], off: ['Not set up', ''], no_access: ['Can’t read it', 'bad'], timeout: ['Couldn’t read it just now', ''], error: ['Couldn’t read it just now', ''] };
    const cards = (d.balances || []).filter((b) => SHOWN.has(b.id)).map((b) => {
      const [t, k] = BSTATE[b.state] || BSTATE.error;
      const value = ['ok', 'low'].includes(b.state) && Number.isFinite(Number(b.value))
        ? (b.id === 'prize' ? `${amount(b.value, '$AGI')} · ${amount(b.eth, 'ETH')}` : amount(b.value, b.unit)) : '—';
      const level = b.state === 'off' ? '' : b.info ? 'What credits brought in. It never alerts.'
        : b.id === 'prize' && b.low ? `Alert under ${amount(b.low.agi, '$AGI')} or ${amount(b.low.eth, 'ETH')}`
          : Number.isFinite(Number(b.low)) && b.low > 0 ? `Alert under ${amount(b.low, b.unit)}` : b.low === 0 ? 'Never alerts' : '';
      return h('div', { class: 'vs-ocard vs-obal', dataset: { state: b.state } },
        h('div', { class: 'vs-ocard-head' }, h('h3', { class: 'vs-h3', text: b.name }), badge(t, k)),
        h('p', { class: 'vs-obal-value vs-num', text: value }),
        level ? h('p', { class: 'vs-hint', text: level }) : null,
        b.note ? h('p', { class: 'vs-ocard-note', text: b.note }) : null,
        b.link ? h('div', { class: 'vs-actions' }, out(b.link, String(b.text || 'See it').replace(/\s*↗$/, ''))) : null);
    });
    const again = btn('Read again', { size: 'sm', icon: 'refresh' });
    again.addEventListener('click', () => busy(again, 'Reading…', () => loadAdmin({ fresh: true })));

    // alerts on Telegram
    const chats = Number(d.alerts?.chats) || 0;
    const alerts = d.alerts?.link
      ? [h('p', { class: 'vs-muted', text: chats ? `On, in ${chats} Telegram chat${chats === 1 ? '' : 's'}: a low balance or a refused video reaches you there, each at most every 6 hours.` : 'Off. Turn them on to hear on Telegram about a low balance or a video the service refused.' }),
        h('div', { class: 'vs-actions' }, out(d.alerts.link, chats ? 'Add another chat' : 'Turn on alerts', chats ? 'quiet' : 'secondary')),
        h('p', { class: 'vs-fine', text: 'The link opens AGI-1’s bot on Telegram and works for a day. Only your chats get these.' })]
      : [h('p', { class: 'vs-muted', text: 'AGI-1’s Telegram bot isn’t set up (TELEGRAM_BOT_TOKEN in Vercel), so alerts are off. Everything here works without them.' })];

    if (!levels) levels = levelsForm(ctx, loadAdmin);
    levels.fill(d);

    put(panel,
      section('The video service', service),
      section('The numbers', missing, numbers),
      h('section', { class: 'vs-osec' }, h('div', { class: 'vs-osec-head' }, h('h2', { class: 'vs-h2', text: 'Your wallets' }),
        h('div', { class: 'vs-osec-tools' }, h('span', { class: 'vs-hint', text: Number.isFinite(d.read) ? `Read ${ago(d.read)}` : '' }), again)),
      h('div', { class: 'vs-obals' }, cards)),
      section('Alerts on Telegram', h('div', { class: 'vs-ocard' }, alerts)),
      section('When to alert you', levels.node),
      section('Look at these yourself', h('ul', { class: 'vs-olist' }, (d.links || []).map((l) => h('li', {}, h('span', { text: l.name }), out(l.link, String(l.text || 'Open').replace(/\s*↗$/, '')))))));
  });
}

// The alert levels the video studio still has (the prize wallet's and the gas wallet's), drawn once
function levelsForm(ctx, loadAdmin) {
  const inputs = {};
  const grid = h('div', { class: 'vs-ogrid' });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const save = btn('Save the levels', { kind: 'primary', icon: 'check' });
  const node = h('div', { class: 'vs-ocard' },
    h('p', { class: 'vs-muted', text: 'A balance under its level shows as Low here and, with alerts on, reaches your Telegram at most every 6 hours. 0 means never.' }),
    grid, h('div', { class: 'vs-actions' }, save), msg);
  let filled = false;
  save.addEventListener('click', () => {
    say(msg, '');
    const thresholds = {};
    for (const [k, input] of Object.entries(inputs)) {
      const n = Number(String(input.value).replace(/,/g, ''));
      if (input.value === '' || !Number.isFinite(n) || n < 0) { say(msg, WHY.levels, 'bad'); input.focus(); return; }
      thresholds[k] = n;
    }
    busy(save, 'Saving…', async () => {
      const r = await ctx.act('inf-admin-set', { thresholds });
      if (!r.ok || !r.data?.ok) { say(msg, whyText(r.data), 'bad'); return; }
      say(msg, 'Saved. The balances show their new levels.', 'good');
      ctx.toast('Alert levels saved', 'good');
      loadAdmin();
    });
  });
  return {
    node,
    fill(d) {
      if (filled) return;
      filled = true;
      for (const l of (d.levels || []).filter((x) => LEVEL_KEYS.includes(x.key))) {
        const id = nextId('vs-olevel');
        const input = h('input', { class: 'vs-input vs-num', attrs: { id, type: 'number', min: '0', step: String(l.step || 'any'), max: String(l.max || ''), inputmode: 'decimal' } });
        input.value = String(d.thresholds?.[l.key] ?? '');
        inputs[l.key] = input;
        add(grid, field(l.name, input));
      }
      if (!Object.keys(inputs).length) put(node, h('p', { class: 'vs-muted', text: 'No balances to alert about.' }));
    },
  };
}

// ---------- Videos ----------
function videos(ctx, panel, admin, loadAdmin) {
  withAdmin(ctx, panel, admin, loadAdmin, (d) => {
    const v = d.videos || {};
    if (v.missing) { put(panel, note('The latest videos need the newest supabase/videos.sql: in Supabase, SQL Editor → New query → paste all of it → Run (it’s safe to run again).', 'bad')); return; }
    if (v.error) { put(panel, note('The latest videos couldn’t be read just now.', 'bad')); return; }
    const list = v.latest || [];
    const again = btn('Read again', { size: 'sm', icon: 'refresh' });
    again.addEventListener('click', () => busy(again, 'Reading…', () => loadAdmin()));
    const state = (j) => {
      if (j.status === 'done') return [j.c2pa ? 'Made · Content Credentials' : 'Made', 'good'];
      if (j.status === 'expired') return ['Made, no longer kept', ''];
      if (j.status === 'failed') return [`${FAILED[j.error] || 'It couldn’t be made'} (refunded)`, 'bad'];
      return ['Being made', ''];
    };
    const rows = list.map((j) => {
      const [t, k] = state(j);
      return h('tr', {},
        h('td', { text: Number.isFinite(j.created) ? ago(j.created) : '' }),
        h('td', { class: 'vs-mono', text: j.who || '—' }),
        h('td', {}, h('span', { text: `${TOOLS[j.tool]?.short || j.tool}${j.draft ? ' · draft' : ''}` }), h('small', { text: modelName(j.model) })),
        h('td', { text: `${resLabel(j.res)} · ${j.seconds} s` }),
        h('td', { class: 'vs-num', text: num(j.cost) }),
        h('td', { class: 'vs-num', text: j.usd > 0 && j.usd < 0.01 ? '<$0.01' : money(j.usd) }),
        h('td', {}, badge(t, k), j.status === 'failed' && j.detail ? h('small', { text: j.detail }) : null));
    });
    put(panel,
      h('div', { class: 'vs-osec-head' }, h('p', { class: 'vs-muted vs-otitle-note', text: `The latest ${list.length === 1 ? 'video' : `${num(list.length)} videos`}, everyone’s, newest first.` }), again),
      list.length ? h('div', { class: 'vs-table-wrap' }, h('table', { class: 'vs-table vs-otable' },
        h('thead', {}, h('tr', {}, ['When', 'Wallet', 'What', 'Size', 'Credits', 'It cost', 'State'].map((x) => h('th', { attrs: { scope: 'col' }, text: x })))),
        h('tbody', {}, rows))) : h('p', { class: 'vs-muted', text: 'No videos yet.' }),
      h('p', { class: 'vs-fine', text: 'No prompts here: what people write stays theirs. A wallet shows as the first letters of its scrambled code: the same letters, the same wallet. “It cost” is what the video service charged; a failed video’s credits came back.' }));
  });
}

// ---------- Team ----------
function team(ctx, panel, admin, loadAdmin) {
  const listBox = h('div', {});
  // the form, drawn once
  const addrId = nextId('vs-oteam'), nickId = nextId('vs-oteam');
  const address = h('input', { class: 'vs-input vs-mono', attrs: { id: addrId, type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: '42', placeholder: '0x…' } });
  const nick = h('input', { class: 'vs-input', attrs: { id: nickId, type: 'text', autocomplete: 'off', maxlength: '24', placeholder: 'e.g. Loki' } });
  let role = 'support';
  const roleRow = h('div', { class: 'vs-filters', attrs: { role: 'radiogroup', 'aria-label': 'Their role' } });
  const roleNote = h('p', { class: 'vs-hint' });
  const drawRoles = () => {
    put(roleRow, Object.entries(ROLES).map(([k, [label]]) => {
      const b = h('button', { type: 'button', class: 'vs-chip', text: label, attrs: { role: 'radio', 'aria-checked': String(k === role) } });
      b.addEventListener('click', () => { role = k; drawRoles(); });
      return b;
    }));
    roleNote.textContent = ROLES[role][1];
  };
  drawRoles();
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const go = btn('Add to the team', { kind: 'primary', icon: 'plus' });
  go.addEventListener('click', () => {
    say(msg, '');
    const a = address.value.trim(), n = nick.value.trim().replace(/\s+/g, ' ');
    if (!ADDRESS.test(a)) { say(msg, WHY.team_address, 'bad'); address.focus(); return; }
    if (!NICK.test(n)) { say(msg, WHY.team_nick, 'bad'); nick.focus(); return; }
    busy(go, 'Adding…', async () => {
      const r = await ctx.act('inf-team-set', { address: a, nick: n, role });
      if (!r.ok || !r.data?.ok) { say(msg, whyText(r.data), 'bad'); return; }
      if (admin.data && Array.isArray(r.data.team)) admin.data.team = r.data.team;
      address.value = ''; nick.value = '';
      say(msg, `${n} is on your team as ${ROLES[role][0]}. They open their tools at agi1.app/studio/mod.`, 'good');
      drawList();
    });
  });
  const form = h('div', { class: 'vs-ocard vs-oform' },
    h('div', { class: 'vs-ogrid' }, field('Their wallet’s address', address, 'The wallet they connect to AGI Studio.'), field('Their nickname', nick, 'What people see on the team’s answers.')),
    h('div', { class: 'vs-ofield' }, h('span', { class: 'vs-label', text: 'Their role' }), roleRow, roleNote),
    h('div', { class: 'vs-actions' }, go), msg,
    h('p', { class: 'vs-fine', text: 'A wallet is on the team once: adding it again changes its role or nickname. You don’t need to add yourself: the owner can do everything.' }));
  function drawList() {
    const list = admin.data?.team || [];
    if (!list.length) { put(listBox, h('p', { class: 'vs-muted', text: 'Nobody on your team yet. Add someone who can answer support tickets.' })); return; }
    put(listBox, h('ul', { class: 'vs-olist' }, list.map((m) => {
      const remove = btn('Take off', { kind: 'quiet', size: 'sm', icon: 'close' });
      twoTap(remove, 'Tap again to take off', () => busy(remove, 'Taking off…', async () => {
        const r = await ctx.act('inf-team-remove', { code: m.code });
        if (!r.ok || !r.data?.ok) { ctx.toast(whyText(r.data), 'bad'); return; }
        if (admin.data && Array.isArray(r.data.team)) admin.data.team = r.data.team;
        ctx.toast(`${m.nick} is off the team`, 'good');
        drawList();
      }));
      return h('li', {}, h('div', { class: 'vs-orow-main' },
        h('strong', { text: m.nick || 'Someone' }),
        h('span', { class: 'vs-hint', text: [ROLES[m.role]?.[0] || m.role, m.short, Number.isFinite(m.added) ? `added ${ago(m.added)}` : '', m.alerts ? 'Telegram alerts on' : ''].filter(Boolean).join(' · ') })), remove);
    })));
  }
  let first = true;
  withAdmin(ctx, panel, admin, loadAdmin, () => {
    if (first) {
      first = false;
      put(panel, section('Your team', h('p', { class: 'vs-muted vs-osec-lead', text: 'They answer support tickets (and mods take reports) at agi1.app/studio/mod. Only you can add or take off someone.' }), listBox), section('Add someone', form));
    }
    drawList();
  });
}

// ---------- Gifts ----------
function gifts(ctx, panel) {
  const links = giftLinks(ctx);
  const access = accessList(ctx);
  const testing = testingCredits(ctx, () => access.load());
  put(panel,
    section('Gift links of free credits', links.node),
    section('Who can use AGI Studio while it’s private', access.node),
    section('Credits for testing', testing));
  links.load();
  access.load();
}

// a credits box with quick amounts
function creditsInput(amounts, start) {
  const id = nextId('vs-ocredits');
  const input = h('input', { class: 'vs-input vs-num vs-ocredits', attrs: { id, type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '7' } });
  input.value = String(start);
  const quick = h('div', { class: 'vs-filters', attrs: { role: 'group', 'aria-label': 'Quick amounts' } }, amounts.map((n) => {
    const b = h('button', { type: 'button', class: 'vs-chip', text: num(n) });
    b.addEventListener('click', () => { input.value = String(n); input.dispatchEvent(new Event('input')); });
    return b;
  }));
  return { input, node: h('div', { class: 'vs-ocredits-row' }, input, quick) };
}

function giftLinks(ctx) {
  const credits = creditsInput(LINK_AMOUNTS, 1000);
  const noteId = nextId('vs-onote');
  const message = h('textarea', { class: 'vs-input vs-textarea', attrs: { id: noteId, rows: '3', maxlength: '200', placeholder: 'Welcome to AGI Studio! Here’s something to start with 💜' } });
  const count = h('span', { class: 'vs-hint vs-num', text: '0 / 200' });
  message.addEventListener('input', () => { count.textContent = `${num([...message.value].length)} / 200`; });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const made = h('div', { class: 'vs-ocard vs-omade', hidden: true, attrs: { tabindex: '-1' } });
  let madeId = null;
  const make = btn('', { kind: 'primary', icon: 'link' });
  const label = () => {
    const n = whole(credits.input.value);
    put(make, icon('link', { size: 18 }), h('span', { text: n ? `Make a link of ${creditsText(n)}` : 'Make the link' }));
  };
  credits.input.addEventListener('input', () => { say(msg, ''); label(); });
  label();
  const listBox = h('div', {});
  let data = null, showAll = false;
  const linkOf = (token) => `${location.origin}${ctx.href('/')}#gift=${token}`;
  const copyBtn = (url, small = true) => {
    const b = btn('Copy link', { kind: small ? 'quiet' : 'secondary', size: 'sm', icon: 'copy' });
    b.addEventListener('click', async () => { const ok = await copyText(url); ctx.toast(ok ? 'Gift link copied' : 'Couldn’t copy it: the browser blocked the clipboard', ok ? 'good' : 'bad'); });
    return b;
  };
  async function load() {
    if (!data) put(listBox, h('p', { class: 'vs-muted', text: 'Reading your links…' }));
    const r = await ctx.act('inf-owner-links');
    if (!ctx.alive()) return;
    if (!r.ok || !Array.isArray(r.data?.links)) { put(listBox, note(whyText(r.data), 'bad')); return; }
    data = r.data;
    draw();
  }
  function state(l) {
    if (l.status === 'open') return `Waiting${Number.isFinite(l.expires) ? ` · runs out ${dateText(l.expires)}` : ''}`;
    if (l.status === 'claimed') return `Claimed${Number.isFinite(l.done) ? ` ${ago(l.done)}` : ''}${l.to ? ` by ${l.to}` : ''}`;
    if (l.status === 'canceled') return 'Taken back';
    return 'Ran out';
  }
  function draw() {
    const list = data?.links || [];
    if (!list.length) { put(listBox, h('p', { class: 'vs-muted', text: 'No gift links yet.' })); return; }
    const shown = showAll ? list : list.slice(0, 8);
    put(listBox,
      h('p', { class: 'vs-hint', text: `${num(data.open)} waiting of ${num(data.max)} at most at once.` }),
      h('ul', { class: 'vs-olist' }, shown.map((l) => {
        const acts = [];
        if (l.status === 'open' && l.token) {
          acts.push(copyBtn(linkOf(l.token)));
          const take = btn('Take back', { kind: 'quiet', size: 'sm', icon: 'close' });
          twoTap(take, 'Tap again to take back', () => busy(take, 'Taking back…', async () => {
            const r = await ctx.act('inf-owner-link-cancel', { gift: l.id });
            if (!r.ok || !r.data?.ok) { ctx.toast(whyText(r.data), 'bad'); return; }
            if (Array.isArray(r.data.links)) data = r.data;
            if (madeId === l.id) { made.hidden = true; madeId = null; }
            ctx.toast(r.data.status === 'expired' ? 'It had run out already: nobody can claim it' : 'Taken back: nobody can claim it now', 'good');
            draw();
          }));
          acts.push(take);
        }
        return h('li', { dataset: { status: l.status } },
          h('div', { class: 'vs-orow-main' }, h('strong', { text: creditsText(l.credits) }), h('span', { class: 'vs-hint', text: state(l) }),
            l.note ? h('span', { class: 'vs-oquote', text: `“${l.note}”` }) : null),
          acts.length ? h('div', { class: 'vs-actions' }, acts) : null);
      })),
      list.length > 8 ? h('div', { class: 'vs-actions' }, btn(showAll ? 'Show fewer' : `Show all ${num(list.length)}`, { kind: 'quiet', size: 'sm', on: { click: () => { showAll = !showAll; draw(); } } })) : null);
  }
  let armedFor = 0, armTimer = null;
  make.addEventListener('click', () => {
    say(msg, '');
    const n = whole(credits.input.value);
    if (!n || n > 100_000) { say(msg, WHY.link_credits, 'bad'); credits.input.focus(); return; }
    if (n >= BIG && armedFor !== n) {
      armedFor = n;
      put(make, icon('link', { size: 18 }), h('span', { text: `Tap again to make a link of ${creditsText(n)}` }));
      clearTimeout(armTimer);
      armTimer = setTimeout(() => { armedFor = 0; label(); }, 6000);
      return;
    }
    armedFor = 0;
    clearTimeout(armTimer);
    const text = message.value.trim();
    busy(make, 'Making it…', async () => {
      const r = await ctx.act('inf-owner-link', { credits: n, ...(text ? { note: text } : {}) });
      if (!r.ok || !r.data?.ok || !r.data.token) { say(msg, whyText(r.data), 'bad'); return; }
      const url = linkOf(r.data.token);
      put(made, h('p', { class: 'vs-label', text: `Your link of ${creditsText(r.data.gave)}` }),
        h('p', { class: 'vs-olink vs-mono', text: url }),
        h('div', { class: 'vs-actions' }, copyBtn(url, false)),
        h('p', { class: 'vs-fine', text: `Whoever opens it first can claim it once, within ${num(data?.days || 30)} days, with a connected wallet (18+). Send it only to the person it’s for: anyone with the link can claim it.` }));
      made.hidden = false;
      madeId = r.data.id ?? null;
      made.focus();
      message.value = '';
      count.textContent = '0 / 200';
      if (Array.isArray(r.data.links)) { data = r.data; draw(); } else load();
    }).finally(label);
  });
  const node = h('div', {},
    h('div', { class: 'vs-ocard vs-oform' },
      h('p', { class: 'vs-muted', text: 'Free credits from you, with your message: whoever opens the link sees both and claims them once. They’re paid from your video service balance as they’re used, and have no cash value.' }),
      h('div', { class: 'vs-ofield' }, h('label', { class: 'vs-label', attrs: { for: credits.input.id }, text: 'How many credits' }), credits.node),
      h('div', { class: 'vs-ofield' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', attrs: { for: noteId }, text: 'Your message (optional)' }), count), message,
        h('p', { class: 'vs-hint', text: 'Up to 200 characters: no links, contacts or deals.' })),
      h('div', { class: 'vs-actions' }, make), msg),
    made,
    h('h3', { class: 'vs-h3 vs-osub', text: 'Your links' }), listBox);
  return { node, load };
}

function accessList(ctx) {
  const listBox = h('div', {});
  const addrId = nextId('vs-oaccess'), noteId = nextId('vs-oaccess');
  const address = h('input', { class: 'vs-input vs-mono', attrs: { id: addrId, type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: '42', placeholder: '0x…' } });
  const memo = h('input', { class: 'vs-input', attrs: { id: noteId, type: 'text', autocomplete: 'off', maxlength: '24', placeholder: 'e.g. Ana, tester' } });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const go = btn('Let it in', { kind: 'primary', icon: 'plus' });
  let data = null;
  go.addEventListener('click', () => {
    say(msg, '');
    const a = address.value.trim();
    if (!ADDRESS.test(a)) { say(msg, WHY.access_address, 'bad'); address.focus(); return; }
    busy(go, 'Letting it in…', async () => {
      const r = await ctx.act('inf-access-set', { address: a, note: memo.value.trim() });
      if (!r.ok || !r.data?.ok) { say(msg, whyText(r.data), 'bad'); return; }
      data = r.data;
      address.value = ''; memo.value = '';
      say(msg, `${short(a)} can use AGI Studio now.`, 'good');
      draw();
    });
  });
  async function load() {
    if (!data) put(listBox, h('p', { class: 'vs-muted', text: 'Reading the list…' }));
    const r = await ctx.act('inf-access');
    if (!ctx.alive()) return;
    if (!r.ok || !Array.isArray(r.data?.list)) { put(listBox, note(whyText(r.data), 'bad')); return; }
    data = r.data;
    draw();
  }
  function draw() {
    const also = [`your own wallet`, ...(data.vercel?.length ? [`${data.vercel.join(', ')} (STUDIO_ONLY_FOR in Vercel)`] : []),
      ...(data.team ? [`your team (${num(data.team)})`] : [])];
    put(listBox,
      data.open ? note('AGI Studio is open to everyone right now (STUDIO_OPEN in Vercel), so nobody needs to be on this list. It counts again if you make it private.', 'good') : null,
      data.list.length ? h('ul', { class: 'vs-olist' }, data.list.map((a) => {
        const remove = btn('Take off', { kind: 'quiet', size: 'sm', icon: 'close' });
        twoTap(remove, 'Tap again to take off', () => busy(remove, 'Taking off…', async () => {
          const r = await ctx.act('inf-access-remove', { code: a.code });
          if (!r.ok || !r.data?.ok) { ctx.toast(whyText(r.data), 'bad'); return; }
          data = r.data;
          ctx.toast(`${a.short || 'That wallet'} is off the list`, 'good');
          draw();
        }));
        return h('li', {}, h('div', { class: 'vs-orow-main' }, h('strong', { class: 'vs-mono', text: a.short || 'A wallet' }),
          h('span', { class: 'vs-hint', text: [a.note, VIA[a.via] || '', Number.isFinite(a.added) ? `added ${ago(a.added)}` : '', a.staff ? 'on your team' : ''].filter(Boolean).join(' · ') })), remove);
      })) : h('p', { class: 'vs-muted', text: 'Nobody on the list.' }),
      h('p', { class: 'vs-hint', text: `Also in, without the list: ${also.join(', ')}. ${num(data.list.length)} of ${num(data.max)} on the list.` }));
  }
  const node = h('div', {}, listBox,
    h('div', { class: 'vs-ocard vs-oform' }, h('h3', { class: 'vs-h3', text: 'Let a wallet in' }),
      h('div', { class: 'vs-ogrid' }, field('Its address', address, 'The wallet they connect to AGI Studio.'), field('Your note (only you see it)', memo, '24 characters at most.')),
      h('div', { class: 'vs-actions' }, go), msg));
  return { node, load };
}

function testingCredits(ctx, onLetIn) {
  let toMe = true;
  const who = h('div', { class: 'vs-filters', attrs: { role: 'radiogroup', 'aria-label': 'Who gets them' } });
  const addrId = nextId('vs-otest');
  const address = h('input', { class: 'vs-input vs-mono', attrs: { id: addrId, type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: '42', placeholder: '0x…' } });
  const addrBox = field('Their wallet’s address', address, 'The wallet they connect. While AGI Studio is private, giving it credits lets it in too.');
  const drawWho = () => {
    const mine = ctx.session?.wallet ? `My wallet (${short(ctx.session.wallet)})` : 'My wallet';
    put(who, [[true, mine], [false, 'A tester’s wallet']].map(([me, label]) => {
      const b = h('button', { type: 'button', class: 'vs-chip', text: label, attrs: { role: 'radio', 'aria-checked': String(me === toMe) } });
      b.addEventListener('click', () => { toMe = me; drawWho(); if (!me) address.focus(); });
      return b;
    }));
    addrBox.hidden = toMe;
  };
  drawWho();
  const credits = creditsInput(TEST_AMOUNTS, 1000);
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const give = btn('', { kind: 'primary', icon: 'bolt' });
  const label = () => { const n = whole(credits.input.value); put(give, icon('bolt', { size: 18 }), h('span', { text: n ? `Give ${creditsText(n)}` : 'Give credits' })); };
  credits.input.addEventListener('input', () => { say(msg, ''); label(); });
  label();
  let armedFor = 0, armTimer = null;
  give.addEventListener('click', () => {
    say(msg, '');
    const n = whole(credits.input.value);
    if (!n || n > 100_000) { say(msg, WHY.gift_credits, 'bad'); credits.input.focus(); return; }
    const to = toMe ? 'me' : address.value.trim();
    if (!toMe && !ADDRESS.test(to)) { say(msg, WHY.gift_to, 'bad'); address.focus(); return; }
    if (n >= BIG && armedFor !== n) {
      armedFor = n;
      put(give, icon('bolt', { size: 18 }), h('span', { text: `Tap again to give ${creditsText(n)}` }));
      clearTimeout(armTimer);
      armTimer = setTimeout(() => { armedFor = 0; label(); }, 6000);
      return;
    }
    armedFor = 0;
    clearTimeout(armTimer);
    busy(give, 'Giving…', async () => {
      const r = await ctx.act('inf-gift', { to, credits: n });
      const d = r.data || {};
      if (!r.ok || !d.ok) { say(msg, whyText(d), 'bad'); return; }
      if (d.self) {
        say(msg, `Added ${creditsText(d.gave)} to your wallet.`, 'good');
        ctx.refreshMe();
      } else {
        say(msg, `Added ${creditsText(d.gave)} to ${short(d.to)}.${d.letIn ? ' Its wallet is let in while AGI Studio is private.' : d.allowed === false ? ' It can’t make videos while AGI Studio is private: let it in above.' : ''}`, 'good');
        address.value = '';
        if (d.letIn) onLetIn?.();
      }
      ctx.toast(`Added ${creditsText(d.gave)} 💜`, 'good');
    }).finally(label);
  });
  return h('div', { class: 'vs-ocard vs-oform' },
    h('p', { class: 'vs-muted', text: 'Free credits for your own wallet or a tester’s: nothing is paid to anyone, and what they make is paid from your video service balance. Credits have no cash value.' }),
    h('div', { class: 'vs-ofield' }, h('span', { class: 'vs-label', text: 'Who gets them' }), who), addrBox,
    h('div', { class: 'vs-ofield' }, h('label', { class: 'vs-label', attrs: { for: credits.input.id }, text: 'How many credits' }), credits.node),
    h('div', { class: 'vs-actions' }, give), msg,
    h('p', { class: 'vs-fine', text: `From ${num(BIG)} credits it asks for a second tap.` }));
}
