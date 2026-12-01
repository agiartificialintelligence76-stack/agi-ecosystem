// AGI Studio's Canvas (2026-12-01; the owner: "do you know how dreamina canvas works? can you add something like that to the
// studio"; their choices: uploads only (no AI pictures), boards "Saved to their wallet"). /canvas: your boards; /canvas/<id>:
// one board (src/video-studio/canvas/board.js). Loaded only when it's opened (main.js).
import '../../styles/video-canvas.css';
import { h, add, put, icon, btn, busy, dialog, toast } from '../ui.js';
import { errorText, num, ago } from '../words.js';
import { posterUrl } from '../media.js';
import { BOARD, blankDoc, newBoardId, cleanTitle } from '../canvas/doc.js';

export async function render(ctx, route, root) {
  if (route.id) {
    document.title = 'Canvas · AGI Studio';
    const { openBoard } = await import('../canvas/board.js');
    return openBoard(ctx, root, route.id);
  }
  document.title = 'Canvas · AGI Studio';
  const body = h('div', { class: 'cv-list-body' });
  // (2026-12-01) Make a film: Simple mode (one form, AGI-1 makes it all); New board: Pro (the board, empty)
  const filmBtn = btn('Make a film', { kind: 'primary', icon: 'sparkle' });
  const newBtn = btn('New board', { icon: 'plus' });
  const acts = h('div', { class: 'vs-actions cv-list-acts', hidden: true }, newBtn, filmBtn);
  add(root, h('section', { class: 'vs-wrap cv-list' },
    h('div', { class: 'cv-list-head' },
      h('div', {},
        h('h1', { class: 'vs-title', text: 'Canvas', attrs: { tabindex: '-1' } }),
        h('p', { class: 'vs-lead', text: 'Make a whole film in one go, or lay it out yourself as connected shots. Simple: show who’s in it, say what happens, get one video. Pro: wire your pictures, videos, sounds and characters into shots, make them, play them in order and export one MP4.' })),
      acts),
    body));
  newBtn.addEventListener('click', () => newBoard(ctx, newBtn, { mode: 'pro' }));
  filmBtn.addEventListener('click', () => newBoard(ctx, filmBtn, { mode: 'simple' }));

  let shown = '';
  const draw = async () => {
    const state = !ctx.session ? 'out' : `in:${ctx.session.wallet}`;
    if (state === shown) return;
    shown = state;
    acts.hidden = true;
    if (state === 'out') {
      put(body, intro(ctx));
      return;
    }
    put(body, h('p', { class: 'vs-muted', text: 'Opening your boards…' }));
    const r = await ctx.act('vid-boards');
    if (!ctx.alive() || shown !== state) return;
    if (!r.ok) {
      acts.hidden = r.data?.error === 'not_ready';
      put(body, h('p', { class: 'vs-note', dataset: { kind: r.data?.error === 'not_ready' ? '' : 'bad' }, text: r.data?.error === 'not_ready' ? 'Canvas opens very soon. Check back shortly.' : errorText(r.data) }));
      return;
    }
    const boards = r.data.boards || [];
    if (!boards.length) {
      put(body, h('div', { class: 'cv-list-empty' },
        art(),
        h('div', {},
          h('h2', { class: 'vs-h3', text: 'Your first film' }),
          h('p', { class: 'vs-muted', text: 'Make a film in one go: add who’s in it, say what happens, and AGI-1 makes every shot and puts them together. Or start an empty board and lay it out yourself.' }),
          h('div', { class: 'vs-actions' },
            btn('Make a film', { kind: 'primary', icon: 'sparkle', on: { click: (e) => newBoard(ctx, e.currentTarget, { mode: 'simple' }) } }),
            btn('New board', { icon: 'plus', on: { click: (e) => newBoard(ctx, e.currentTarget, { mode: 'pro' }) } })))));
      return;
    }
    acts.hidden = false;
    put(body,
      h('ul', { class: 'cv-boards' }, boards.map((b) => boardCard(ctx, b, () => { shown = ''; draw(); }))),
      h('p', { class: 'vs-fine', text: `${num(boards.length)} of ${num(r.data.max || BOARD.MAX)} boards. Files on a board are kept 14 days after you last changed it; its videos, as long as videos are kept.` }));
  };
  ctx.on('wallet', draw);
  ctx.on('me', draw);
  draw();
}

function intro(ctx) {
  return h('div', { class: 'cv-list-empty' }, art(), h('div', {},
    h('h2', { class: 'vs-h3', text: 'Your boards are kept with your wallet' }),
    h('p', { class: 'vs-muted', text: 'Connect your wallet to open your boards, or to start one. Each board lives on any device you connect from.' }),
    h('div', { class: 'vs-actions' }, btn('Connect wallet', { kind: 'primary', icon: 'wallet', on: { click: () => ctx.connect() } }))));
}

// a small drawing of a board: two cards and a wire (no picture to load)
function art() {
  const SVG = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 240 150');
  s.setAttribute('class', 'cv-art');
  s.setAttribute('aria-hidden', 'true');
  const el = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); s.append(e); return e; };
  el('rect', { x: 14, y: 22, width: 78, height: 58, rx: 7, class: 'cv-art-card' });
  el('rect', { x: 22, y: 30, width: 62, height: 34, rx: 4, class: 'cv-art-pic' });
  el('rect', { x: 140, y: 58, width: 88, height: 74, rx: 7, class: 'cv-art-card' });
  el('rect', { x: 148, y: 66, width: 72, height: 41, rx: 4, class: 'cv-art-shot' });
  el('circle', { cx: 156, cy: 74, r: 3, class: 'cv-art-rec' });
  el('path', { d: 'M92 51 C 120 51, 112 95, 140 95', class: 'cv-art-wire' });
  el('circle', { cx: 92, cy: 51, r: 4, class: 'cv-art-port' });
  el('circle', { cx: 140, cy: 95, r: 4, class: 'cv-art-port' });
  return s;
}

function boardCard(ctx, b, reload) {
  const pic = h('div', { class: 'cv-board-pic' });
  if (b.cover) {
    const img = h('img', { src: posterUrl(b.cover), alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.remove(); add(pic, icon('canvas', { size: 34 })); });
    add(pic, img);
  } else add(pic, icon('canvas', { size: 34 }));
  const more = h('button', { type: 'button', class: 'cv-board-more', attrs: { 'aria-label': `More for ${b.title}` } }, icon('dots'));
  more.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); boardMenu(ctx, b, reload); });
  return h('li', { class: 'cv-board' },
    h('a', { href: ctx.href(`/canvas/${b.id}`), class: 'cv-board-link', dataset: { vsLink: '' } }, pic,
      h('div', { class: 'cv-board-meta' }, h('strong', { text: b.title }), h('span', { class: 'vs-hint', text: `${num(b.nodes)} node${b.nodes === 1 ? '' : 's'} · changed ${ago(b.updated)}` }))),
    more);
}

function boardMenu(ctx, b, reload) {
  const d = dialog({ title: b.title, size: 'sm' });
  const name = h('input', { class: 'vs-input', attrs: { type: 'text', maxlength: String(BOARD.TITLE), 'aria-label': 'Its name' } });
  name.value = b.title;
  const save = btn('Rename', { kind: 'primary', size: 'sm' });
  save.addEventListener('click', () => busy(save, 'Saving…', async () => {
    const g = await ctx.act('vid-board', { board: b.id });
    if (!g.ok) { toast(errorText(g.data), 'bad'); return; }
    const r = await ctx.act('vid-board-save', { board: b.id, title: cleanTitle(name.value), doc: g.data.board.doc, version: g.data.board.version });
    if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
    toast('Renamed', 'good');
    d.close();
    reload();
  }));
  let armed = false;
  const del = btn('Delete board', { kind: 'danger', size: 'sm', icon: 'trash' });
  del.addEventListener('click', () => {
    if (!armed) { armed = true; put(del, icon('trash', { size: 16 }), h('span', { text: 'Tap again to delete it for good' })); return; }
    busy(del, 'Deleting…', async () => {
      const r = await ctx.act('vid-board-delete', { board: b.id });
      if (!r.ok && r.data?.error !== 'gone') { toast(errorText(r.data), 'bad'); return; }
      toast('Board deleted');
      d.close();
      reload();
    });
  });
  add(d.body, h('div', { class: 'cv-rename' }, name, save),
    h('p', { class: 'vs-fine', text: 'Deleting a board keeps its videos in Your videos. Its uploads go after their days are up.' }), del);
}

async function newBoard(ctx, button, { plan = false, mode = 'pro' } = {}) {
  if (!(await ctx.requireAdult())) return;
  if (!(await ctx.requireWallet())) return;
  const id = newBoardId();
  await busy(button, 'Opening…', async () => {
    const r = await ctx.act('vid-board-save', { board: id, title: 'Untitled board', doc: blankDoc(), version: null });
    if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
    ctx.nav(ctx.href(`/canvas/${id}${plan ? '?plan=1' : `?mode=${mode}`}`));
  });
}
