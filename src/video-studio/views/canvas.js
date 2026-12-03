// AGI Studio — Film Studio (2026-12-02, reworked from Canvas into a Dreamina Drama Studio-style production suite, upload-only
// without AI image generation). /film (and /canvas): hero composer + My Films gallery; /film/<id> (and /canvas/<id>): the
// 4-stage guided Film Studio workbench (Script → Cast & Assets → Storyboard → Film & Export) plus optional Node Canvas view.
import '../../styles/video-canvas.css';
import { h, add, put, icon, btn, busy, dialog, toast } from '../ui.js';
import { errorText, num, ago } from '../words.js';
import { posterUrl } from '../media.js';
import { uploadFile } from '../uploads.js';
import { BOARD, blankDoc, newBoardId, cleanTitle } from '../canvas/doc.js';
import { askPlan, buildStudioDoc } from '../canvas/plan.js';
import { recordHistoryVersion } from '../canvas/actions.js';
import { mountComposer } from '../canvas/composer.js';

const CONSENT = 'vs_consent_v1';

export async function render(ctx, route, root) {
  if (route.id) {
    document.title = 'Film Studio · AGI Studio';
    const { openBoard } = await import('../canvas/board.js');
    return openBoard(ctx, root, route.id);
  }
  document.title = 'Film Studio · AGI Studio';

  const human = h('div', { class: 'cv-human', dataset: { vsHuman: '' } });
  const composerHost = h('div', { class: 'cvs-form cvf-landing-comp' });
  const libraryBody = h('div', { class: 'cv-list-body' });
  const blankBtn = btn('Blank node canvas', { kind: 'secondary', size: 'sm', icon: 'canvas' });

  const askConsent = () => {
    try { if (JSON.parse(sessionStorage.getItem(CONSENT)) === true) return Promise.resolve(true); } catch { /* ignore */ }
    return new Promise((resolve) => {
      let yes = false;
      const d = dialog({ title: 'Before you upload', size: 'sm' });
      add(d.body, h('p', { class: 'vs-muted', text: 'Only use pictures, clips and sounds you have the right to use: your own, or of a real adult who said yes. Never a famous person, never anyone under 18, nothing sexual or gory. An AI safety check looks at each file first.' }));
      const ok = btn('I understand', { kind: 'primary' });
      ok.addEventListener('click', () => { yes = true; try { sessionStorage.setItem(CONSENT, 'true'); } catch { /* ignore */ } d.close(); });
      d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), ok);
      d.done.then(() => resolve(yes));
    });
  };
  const readyForUpload = async () => (await ctx.requireAdult()) && (await ctx.requireWallet()) && (await askConsent());

  const comp = mountComposer(ctx, composerHost, {
    ready: readyForUpload,
    uploadOne: (file) => uploadFile(file, { act: ctx.act, human, onStep: () => {} }),
    onCanvas: () => newBlankProject(ctx, blankBtn, { mode: 'pro' }),
    onSubmit: async ({ S, okFiles, say }) => {
      const r = await askPlan(ctx, S, {
        pics: okFiles.filter((x) => x.kind === 'image').slice(0, 3).map((x) => x.id),
        refs: okFiles.length > 0,
        inline: !okFiles.length,
      });
      if (!r.ok) { say(errorText(r.data)); return; }
      const built = buildStudioDoc(r.data.plan, S, { ups: okFiles.map((x) => x.id), down: ctx.down(), hevc: ctx.hevc });
      if (!built) { say('Could not lay out this film. Try fewer shots.'); return; }
      if (!S.autoRun && built.doc.film) built.doc.film.stage = 'script';
      if (Array.isArray(S.tags) && S.tags.length && built.doc.film) built.doc.film.tags = S.tags;
      recordHistoryVersion(built.doc, built.title, 'Initial AI script');
      const id = newBoardId();
      const saved = await ctx.act('vid-board-save', { board: id, title: cleanTitle(built.title), doc: built.doc, version: null });
      if (!saved.ok) { say(errorText(saved.data)); return; }
      ctx.nav(ctx.href(`/film/${id}?mode=simple`));
    },
  });

  blankBtn.addEventListener('click', () => newBlankProject(ctx, blankBtn, { mode: 'pro' }));

  const pasteHandler = (e) => {
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); comp.paste(files); }
  };
  ctx.listen(document, 'paste', pasteHandler);
  ctx.stop(() => comp.destroy());

  const libraryHead = h('div', { class: 'cvf-lib-head' },
    h('div', {},
      h('h2', { class: 'vs-h3', text: 'My films' }),
      h('p', { class: 'vs-hint', text: 'Saved to your wallet · open any project to edit cast, storyboard, shots or export MP4.' })),
    h('div', { class: 'vs-actions' }, blankBtn));

  add(root, h('section', { class: 'vs-wrap cv-list cvf-landing' },
    composerHost,
    human,
    h('section', { class: 'cvf-lib', attrs: { 'aria-label': 'My films' } }, libraryHead, libraryBody)));

  let shown = '';
  const draw = async () => {
    const state = !ctx.session ? 'out' : `in:${ctx.session.wallet}`;
    if (state === shown) return;
    shown = state;
    if (state === 'out') {
      put(libraryBody, h('div', { class: 'cvf-lib-out' },
        h('p', { class: 'vs-muted', text: 'Connect your wallet to see your saved films and carry projects across devices.' }),
        btn('Connect wallet', { kind: 'secondary', size: 'sm', icon: 'wallet', on: { click: () => ctx.connect() } })));
      return;
    }
    put(libraryBody, h('p', { class: 'vs-muted', text: 'Loading your films…' }));
    const r = await ctx.act('vid-boards');
    if (!ctx.alive() || shown !== state) return;
    if (!r.ok) {
      put(libraryBody, h('p', { class: 'vs-note', dataset: { kind: r.data?.error === 'not_ready' ? '' : 'bad' }, text: r.data?.error === 'not_ready' ? 'Film Studio opens very soon. Check back shortly.' : errorText(r.data) }));
      return;
    }
    const boards = r.data.boards || [];
    if (!boards.length) {
      put(libraryBody, h('p', { class: 'vs-muted cvf-lib-empty', text: 'No films yet — write an idea, paste a script, or pick a / Skill above to create your first storyboard for free.' }));
      return;
    }
    put(libraryBody,
      h('ul', { class: 'cv-boards' }, boards.map((b) => filmCard(ctx, b, () => { shown = ''; draw(); }))),
      h('p', { class: 'vs-fine', text: `${num(boards.length)} of ${num(r.data.max || BOARD.MAX)} films. Uploaded cast/reference files stay on a film for 14 days after your last edit.` }));
  };
  ctx.on('wallet', draw);
  ctx.on('me', draw);
  draw();
}

function filmCard(ctx, b, reload) {
  const pic = h('div', { class: 'cv-board-pic' });
  if (b.cover) {
    const img = h('img', { src: posterUrl(b.cover), alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.remove(); add(pic, icon('film2', { size: 34 })); });
    add(pic, img);
  } else add(pic, icon('film2', { size: 34 }));
  const more = h('button', { type: 'button', class: 'cv-board-more', attrs: { 'aria-label': `More for ${b.title}` } }, icon('dots'));
  more.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); filmMenu(ctx, b, reload); });
  return h('li', { class: 'cv-board' },
    h('a', { href: ctx.href(`/film/${b.id}`), class: 'cv-board-link', dataset: { vsLink: '' } }, pic,
      h('div', { class: 'cv-board-meta' }, h('strong', { text: b.title }), h('span', { class: 'vs-hint', text: `Updated ${ago(b.updated)}` }))),
    more);
}

function filmMenu(ctx, b, reload) {
  const d = dialog({ title: b.title, size: 'sm' });
  const name = h('input', { class: 'vs-input', attrs: { type: 'text', maxlength: String(BOARD.TITLE), 'aria-label': 'Film title' } });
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
  const del = btn('Delete film', { kind: 'danger', size: 'sm', icon: 'trash' });
  del.addEventListener('click', () => {
    if (!armed) { armed = true; put(del, icon('trash', { size: 16 }), h('span', { text: 'Tap again to delete it for good' })); return; }
    busy(del, 'Deleting…', async () => {
      const r = await ctx.act('vid-board-delete', { board: b.id });
      if (!r.ok && r.data?.error !== 'gone') { toast(errorText(r.data), 'bad'); return; }
      toast('Film deleted');
      d.close();
      reload();
    });
  });
  add(d.body, h('div', { class: 'cv-rename' }, name, save),
    h('p', { class: 'vs-fine', text: 'Deleting a film keeps its rendered videos in Your videos.' }), del);
}

async function newBlankProject(ctx, button, { mode = 'pro' } = {}) {
  if (!(await ctx.requireAdult())) return;
  if (!(await ctx.requireWallet())) return;
  const id = newBoardId();
  await busy(button, 'Opening…', async () => {
    const r = await ctx.act('vid-board-save', { board: id, title: 'Untitled film', doc: blankDoc(), version: null });
    if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
    ctx.nav(ctx.href(`/film/${id}?mode=${mode}`));
  });
}
