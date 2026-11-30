// AGI Studio, the video studio (2026-11-29): the library. All of this wallet's videos, newest first, with what's being made at
// the top of the list as it's made; a filter; "Load more". A video opens big at its own address (/v/<id>).
import { h, add, put, btn, linkBtn, dialog } from '../ui.js';
import { takeTile, tickTimers, monitor, isMaking } from './takes.js';
import { creditsText, num, errorText } from '../words.js';

const FILTERS = { all: 'All', making: 'Being made', done: 'Ready', failed: "Couldn't be made" };

export async function render(ctx, route, root) {
  document.title = 'Your videos · AGI Studio';
  let filter = 'all';
  const filters = h('div', { class: 'vs-filters', attrs: { role: 'radiogroup', 'aria-label': 'Show' } });
  const grid = h('div', { class: 'vs-grid' });
  const more = h('div', { class: 'vs-more' });
  const empty = h('div');
  const count = h('p', { class: 'vs-muted vs-num' });
  add(root, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-page-head' }, h('div', {}, h('h1', { class: 'vs-title', text: 'Your videos', attrs: { tabindex: '-1' } }), count),
      h('div', { class: 'vs-actions' }, filters, linkBtn('New video', ctx.href('/create'), { kind: 'primary', icon: 'plus', data: { vsLink: '' } }))),
    empty, grid, more));

  function draw() {
    put(filters, Object.entries(FILTERS).map(([k, label]) => {
      const b = h('button', { type: 'button', class: 'vs-chip', text: label, attrs: { role: 'radio', 'aria-checked': String(filter === k) } });
      b.addEventListener('click', () => { filter = k; draw(); });
      return b;
    }));
    if (!ctx.session) {
      put(empty, h('div', { class: 'vs-empty' }, h('p', { class: 'vs-title', text: 'Connect to see your videos' }),
        h('p', { text: 'Your videos are kept with your wallet.' }), btn('Connect wallet', { kind: 'primary', icon: 'wallet', on: { click: () => ctx.connect() } })));
      put(grid); put(more); count.textContent = '';
      return;
    }
    const all = ctx.jobs.all();
    const list = all.filter((j) => filter === 'all' || (filter === 'making' ? isMaking(j) : filter === 'done' ? j.status === 'done' : ['failed', 'expired'].includes(j.status)));
    const spent = all.filter((j) => j.status !== 'failed').reduce((t, j) => t + (j.cost || 0), 0);
    count.textContent = all.length ? `${num(all.length)} video${all.length === 1 ? '' : 's'}${ctx.jobs.more ? ' so far' : ''}, ${creditsText(spent)} spent` : '';
    put(empty, !ctx.me && !all.length ? h('p', { class: 'vs-muted', text: ctx.meError ? errorText({ error: ctx.meError }) : 'Loading…' }) : !all.length ? h('div', { class: 'vs-empty' },
      h('p', { class: 'vs-title', text: 'Nothing here yet' }), h('p', { text: 'Your videos will show up here as they’re made.' }),
      linkBtn('Make your first video', ctx.href('/create'), { kind: 'primary', icon: 'sparkle', data: { vsLink: '' } })) : !list.length ? h('p', { class: 'vs-muted', text: 'None of these right now.' }) : null);
    put(grid, list.map((j) => takeTile(ctx, j, { onOpen: (x) => { history.pushState({ vsViewer: x.id }, '', ctx.href(`/v/${x.id}`)); open(x.id); } })));
    put(more, ctx.jobs.more && all.length >= 30 ? btn('Load more', { on: { click: async (e) => { e.currentTarget.disabled = true; await ctx.jobs.loadMore(); } } }) : null);
  }

  // one video, big
  let viewer = null;
  function open(id) {
    const j = ctx.jobs.get(id);
    if (!j) return;
    viewer?.close();
    const d = dialog({ title: j.tool === 'upscale' ? 'Upscaled video' : 'Your video', size: 'xl', cls: 'vs-dlg-viewer' });
    viewer = d;
    const body = h('div', { class: 'vs-viewer' });
    let painted = null;
    const paint = () => {
      const now = ctx.jobs.get(id) || j;
      const key = JSON.stringify([now.status, now.progress, now.poster, now.frame, ctx.hevc]);
      if (key === painted) return;
      painted = key;
      put(body, monitor(ctx, now, {
      onExtend: (x) => ctx.nav(`${ctx.href('/create')}?tool=extend&from=${x.id}`),
      onUpscale: (x) => ctx.nav(`${ctx.href('/create')}?tool=upscale&from=${x.id}`),
      onEdit: (x) => ctx.nav(`${ctx.href('/create')}?tool=edit&from=${x.id}`),
      onSettings: (x) => ctx.nav(`${ctx.href('/create')}?tool=${x.tool === 'upscale' ? 'text' : x.tool}&model=${x.model}&prompt=${encodeURIComponent((x.prompt || '').slice(0, 4000))}${x.tool === 'edit' && x.from ? `&from=${x.from}` : ''}`),
      }));
    };
    paint();
    add(d.body, body);
    let shown = true;
    const onJobs = () => { if (!shown) return; if (!ctx.jobs.get(id)) d.close(); else paint(); };
    ctx.on('jobs', onJobs);
    d.done.then(() => {
      shown = false;
      if (viewer === d) viewer = null;
      // closed here (not by Back): its address goes back to the library's
      if (history.state?.vsViewer === id) history.back();
      else if (new RegExp(`/v/${id}$`).test(location.pathname)) history.replaceState({}, '', ctx.href('/library'));
    });
  }
  // Back and Forward between the library and a video: opened and closed here, the grid kept as it is
  ctx.onRoute((r) => {
    if (r.id) { if (!ctx.jobs.get(r.id)) return false; if (!viewer) open(r.id); return true; }
    viewer?.close();
    return true;
  });

  ctx.on('jobs', draw);
  ctx.on('me', draw);
  ctx.on('wallet', draw);
  ctx.every(() => tickTimers(root), 1000);
  draw();
  if (route.id) {
    if (ctx.jobs.get(route.id)) open(route.id);
    else if (ctx.session) {
      // its list may still be on its way
      let opened = false;
      ctx.on('jobs', () => { if (!opened && ctx.jobs.get(route.id)) { opened = true; open(route.id); } });
    }
  }
  return null;
}
