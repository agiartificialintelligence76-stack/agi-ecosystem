// AGI Film Studio (2026-12-03): 1:1 Drama Studio 3-column IDE workbench styled in AGI Studio's Graded palette (upload-only
// cast/location/prop references — zero AI image generation):
//   • Left 56px Icon Rail: Script · Production assets · Clip editor | Script edit history · Project memory
//   • Center Main Workspace:
//       - Script: Collapsible Contents / Edit History diff drawer + [Story setup | Episode outlines | Full script] + bottom floating pill
//       - Production assets: [Characters | Locations | Props] upload-only consistency hub + global @Name rename
//       - Clip editor: Exact 4-pane editor (Left Assets + Smart preview folder | Center Clip XX editor + Quote | Right Live Preview
//         Monitor | Bottom Storyboard Strip w/ Select & Smart preview selection mode) + List/Flat toggle + Render full video modal
//   • Right Collapsible Sidebar (390px): "Chat with the Drama Agent" (collapses to bottom-right floating "Chat with AI" pill)
// Underneath it's the exact same saved project doc as Node Canvas: switch between Film Studio and Node Canvas anytime.
import { h, add, put, icon, btn, busy, toast } from '../ui.js';
import { errorText, creditsText, usd, clock, failText, resLabel, ago } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { RATIOS, RES, MODELS, MODEL_GROUPS, modelsIn, PROMPT, modelSpan, secondsAt, toCredits, upscaleUsd } from '../catalog.js';
import { send } from '../views/takes.js';
import { BOARD, takeOf, filmKey, newNodeId } from './doc.js';
import { inputsOf, fitNode } from './shot.js';
import { planDefaults, askPlan, lay, chipRow, setShotAsset, syncAssetUploads, applyFlow, IDEA } from './plan.js';
import { joinShots, saveJoin } from './timeline.js';
import { openTheater, goFullscreen } from './player.js';
import { mountComposer } from './composer.js';
import { mountDirector } from './director.js';
import { mountSmartPreview, openSmartPreviewModal, openRenderFullModal } from './preview.js';
import { openMemoryModal, openClipHistoryModal } from './modals.js';
import { recordHistoryVersion, restoreHistoryVersion } from './actions.js';
import { FLOW, SKILLS, skillOf } from './ideas.js';
import { openStyleModal, styleLabelOf } from './styles-modal.js';

const QUALITY = [{ v: '720p', note: 'Cheapest' }, { v: '1080p', note: 'Full HD' }, { v: '4k', note: 'Sharpest' }];
const MAKING = new Set(['queued', 'making', 'saving']);
export const RESUME_MS = 24 * 3600_000;

const RAIL_TABS = [
  { id: 'script', label: 'Script', ic: 'note' },
  { id: 'assets', label: 'Production assets', ic: 'layers' },
  { id: 'storyboard', label: 'Clip editor', ic: 'film2' },
];
const ASSET_ROLES = [
  { id: 'character', label: 'Characters', singular: 'Character', ic: 'user', empty: 'Add a character and drop their reference photos, video clip, or voice.' },
  { id: 'scene', label: 'Locations', singular: 'Location', ic: 'image', empty: 'Add a recurring location backdrop photo so every clip stays in the exact same setting.' },
  { id: 'prop', label: 'Props', singular: 'Prop', ic: 'sparkle', empty: 'Add a story prop photo to lock its look and scale across clips.' },
];

export function mountSimple(api, host) {
  const { ctx } = api;
  const formBox = h('div', { class: 'cvs-form' });

  // 1:1 3-Column Drama Studio Shell
  const ideShell = h('div', { class: 'cvf-ide' });
  const leftRail = h('nav', { class: 'cvf-rail-nav cvf-stepper', attrs: { 'aria-label': 'Film Studio stages' } });
  const centerCol = h('div', { class: 'cvf-center' });
  const topBar = h('div', { class: 'cvf-ide-bar' });
  const stageBody = h('div', { class: 'cvf-body cvf-ide-body' });
  add(centerCol, topBar, stageBody);

  const rightRail = h('div', { class: 'cvf-right-rail' });
  const chatFab = h('button', { type: 'button', class: 'cvf-chat-fab', hidden: true, attrs: { 'aria-label': 'Open Drama Agent' } },
    icon('sparkle', { size: 15 }), h('span', { text: 'Chat with AI' }));

  add(ideShell, leftRail, centerCol, rightRail, chatFab);
  add(host, formBox, ideShell);

  let comp = null;
  let director = null;
  let clipPreview = null;
  let renderModal = null;
  let renderedKey = '';
  let joining = null;
  const looked = new Map();
  let resumed = false;

  // Interactive workbench UI state
  let agentOpen = typeof window !== 'undefined' ? window.innerWidth >= 1120 : true;
  let scriptSub = 'full';                // 'setup' | 'outline' | 'full'
  let historyOpen = false;               // Left Script Edit History drawer & diff viewer
  let historyVer = null;                 // selected version number in diff view
  let assetSub = 'character';            // 'character' | 'scene' | 'prop'
  let assetSearch = '';
  let clipView = 'list';                 // 'list' (4-pane editor) | 'flat' (multi-column clip grid)
  let activeClipIdx = 0;                 // active clip in 4-pane editor
  let assetsDrawerOpen = true;           // left Assets drawer inside 4-pane Clip Editor
  let selectMode = null;                 // null | 'batch' | 'smart-preview'
  const selectedClips = new Set();       // node ids selected in batch or smart-preview mode

  const stopUp = api.onUp?.((nid) => {
    if (!nid) return;
    syncAssetUploads(api.doc(), nid);
    api.dirty();
    api.refreshShots?.();
    renderedKey = '';
    update();
  });

  chatFab.addEventListener('click', () => {
    agentOpen = true;
    syncAgentVisibility();
    ensureDirector();
    director?.focus();
  });

  // ---------- Helpers ----------
  function rowsNow() {
    const doc = api.doc();
    const vids = doc.timeline.length
      ? doc.timeline.map((t) => api.byId(t.node)).filter((n) => n?.type === 'video')
      : doc.nodes.filter((n) => n.type === 'video');
    return vids.map((n) => {
      const tid = takeOf(n);
      const j = tid ? api.job(tid) : null;
      const blocked = api.blocked?.(n.id) || null;
      const state = tid && !j ? 'loading'
        : !j ? (api.pending(n.id) ? 'waiting' : blocked ? 'blocked' : 'new')
          : j.status === 'done' ? 'done'
            : MAKING.has(j.status) ? 'making'
              : api.pending(n.id) ? 'waiting' : 'failed';
      return { n, j, state, blocked };
    });
  }

  function assetsNow() {
    return api.doc().nodes.filter((n) => n.type === 'character');
  }

  function currentStage(rows) {
    const doc = api.doc();
    const saved = doc.film?.stage;
    if (saved === 'export') return 'storyboard';
    if (saved && RAIL_TABS.some((s) => s.id === saved)) return saved;
    if (rows.some((x) => x.state !== 'new') || doc.film?.auto) return 'storyboard';
    return doc.film?.draft ? 'script' : 'storyboard';
  }

  function setStage(id) {
    historyOpen = false;
    selectMode = null;
    selectedClips.clear();
    api.setFilm({ stage: id });
    renderedKey = '';
    update();
  }

  function destroyClipPreview() {
    clipPreview?.destroy();
    clipPreview = null;
  }

  function syncAgentVisibility() {
    ideShell.dataset.agent = agentOpen ? 'open' : 'closed';
    rightRail.hidden = !agentOpen;
    chatFab.hidden = agentOpen;
  }

  function ensureDirector() {
    if (director) return;
    director = mountDirector(api, rightRail, {
      onApplied: () => { renderedKey = ''; update(); },
      onClose: () => { agentOpen = false; syncAgentVisibility(); },
      onOpenMemory: () => openMemoryModal(api, { onSaved: () => { renderedKey = ''; director?.update(); update(); } }),
    });
  }

  function openAgentWith(text, { skill = null, send: autoSend = false } = {}) {
    agentOpen = true;
    syncAgentVisibility();
    ensureDirector();
    director?.prefill(text, { skill, send: autoSend });
  }

  function quoteClipToAgent(idx, node) {
    agentOpen = true;
    syncAgentVisibility();
    ensureDirector();
    director?.quoteClip(idx + 1, api.titleOf(node));
  }

  function shotCost(n) {
    return (api.planShot?.(n.id) || api.shot(n.id))?.price?.credits || 0;
  }

  function autoGrow(ta, min = 80) {
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(340, Math.max(min, ta.scrollHeight + 2))}px`; };
    ta.addEventListener('input', grow);
    requestAnimationFrame(grow);
  }

  function continuityOf(doc, rows, i) {
    const n = rows[i].n;
    const ins = inputsOf(doc, n);
    const idxOf = (id) => rows.findIndex((r) => r.n.id === id);
    const srcNode = (ins.source || [])[0]?.node;
    const ancNode = (ins.anchor || [])[0]?.node;
    const isAnchoredByOthers = i === 0 && doc.edges.some((e) => e.from === n.id && (e.port === 'anchor' || e.port === 'source'));
    if (isAnchoredByOthers) return { kind: 'anchor', text: 'Visual anchor' };
    if (srcNode && ancNode && ancNode.id !== srcNode.id) {
      const si = idxOf(srcNode.id), ai = idxOf(ancNode.id);
      return { kind: 'extend', text: `Continues Clip ${si >= 0 ? si + 1 : ''} + Clip ${ai >= 0 ? ai + 1 : 1} look`.trim() };
    }
    if (srcNode) {
      const si = idxOf(srcNode.id);
      return { kind: 'extend', text: si >= 0 ? `Continues Clip ${si + 1}` : 'Continues previous' };
    }
    if (ancNode) {
      const ai = idxOf(ancNode.id);
      return { kind: 'cut', text: ai >= 0 ? `Matches Clip ${ai + 1}` : 'Matches anchor' };
    }
    return null;
  }

  function synthesizeOutline(rows, f) {
    if (f?.outline) return f.outline;
    if (!rows.length) return '';
    const labels = ['【Hook】', '【Conflict】', '【Turning Point】', '【Climax & Payoff】'];
    return rows.map((x, i) => {
      const tag = labels[Math.min(labels.length - 1, Math.floor((i / Math.max(1, rows.length - 1)) * (labels.length - 1)))];
      return `${tag} Clip ${String(i + 1).padStart(2, '0')} — ${api.titleOf(x.n)} (${x.n.seconds || 5}s)\n${x.n.prompt}${x.n.meta?.dialogue ? `\nDialogue: ${x.n.meta.dialogue}` : ''}`;
    }).join('\n\n');
  }

  function exportScriptText(rows, f) {
    const header = [api.title(), f?.logline || '', ''].filter(Boolean).join('\n');
    let t = 0;
    const body = rows.map((x, i) => {
      const dur = Number(x.n.seconds) || 5;
      const span = `${t}–${t + dur}s`;
      t += dur;
      return [
        `### Clip ${String(i + 1).padStart(2, '0')} — ${api.titleOf(x.n)} (${span})`,
        x.n.meta?.shotType ? `Framing: ${x.n.meta.shotType}` : '',
        `△ ${x.n.prompt}`,
        x.n.meta?.dialogue ? x.n.meta.dialogue : '',
        x.n.meta?.audio ? `[Sound] ${x.n.meta.audio}` : '',
      ].filter(Boolean).join('\n');
    }).join('\n\n');
    return `${header}\n${body}\n`;
  }

  function downloadScriptFile(rows, f) {
    const blob = new Blob([exportScriptText(rows, f)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `${(api.title() || 'script').replace(/[^\w-]+/g, '_')}.txt` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function ensureComposer() {
    if (comp) return;
    comp = mountComposer(ctx, formBox, {
      ready: () => api.ready(),
      uploadOne: async (file) => {
        const r = await api.uploadOne(file);
        if (r.ok) api.noteFile(r.id, { kind: r.kind, seconds: r.seconds ?? null }, file.type.startsWith('audio/') ? null : URL.createObjectURL(file));
        return r;
      },
      onCanvas: () => api.setMode('pro'),
      onSubmit: async ({ S, okFiles, say }) => {
        const r = await askPlan(ctx, S, {
          pics: okFiles.filter((x) => x.kind === 'image').slice(0, 3).map((x) => x.id),
          refs: okFiles.length > 0,
          inline: !okFiles.length,
        });
        if (!r.ok) { say(errorText(r.data)); return; }
        const laid = lay(api, r.data.plan, S, { ups: okFiles.map((x) => x.id), studio: true });
        if (!laid) return;
        api.setFilm({
          at: Date.now(),
          auto: S.autoRun === true,
          draft: S.autoRun !== true,
          stage: S.autoRun === true ? 'storyboard' : 'script',
          logline: r.data.plan.logline || '',
          sourceIdea: S.idea,
          sourceMode: S.source === 'script' ? 'script' : S.source === 'remake' ? 'remake' : 'idea',
          style: S.style || '',
          customStyle: !S.style && S.customStyle ? S.customStyle : '',
          kind: S.kind || '',
          skill: S.skill || '',
          tags: Array.isArray(S.tags) ? S.tags : [],
          notes: r.data.plan.notes || '',
          flow: S.flow === 'one' ? 'one' : 'cuts',
          dialogue: S.dialogue !== false,
          bible: r.data.plan.bible || null,
          join: null,
          key: '',
        });
        recordHistoryVersion(api.doc(), r.data.plan.title || api.title(), 'Initial AI script');
        if (S.autoRun) api.queueShots(laid.shots, { quiet: true });
        renderedKey = '';
        update();
      },
    });
  }

  // ---------- Global Join / Render Full Video ----------
  async function joinFilm(rows) {
    if (joining) return;
    const readyRows = rows.filter((x) => x.state === 'done');
    if (!readyRows.length) { toast('Render at least one clip before exporting.', 'bad'); return; }
    const ids = readyRows.map((x) => x.j.id);
    const key = filmKey(ids);
    joining = { p: 4, words: 'Merging clips…' };
    renderModal?.update({ film: null, prog: joining });
    renderedKey = '';
    update();
    const r = await joinShots(ctx, ids, (p, words) => {
      if (joining) {
        joining.p = p;
        joining.words = words === 'Reading your shots…' ? 'Merging clips…' : words;
        renderModal?.update({ film: null, prog: joining });
      }
    });
    if (!r.ok) {
      joining = { p: 0, error: errorText(r.data) };
      api.setFilm({ auto: false });
      renderModal?.update({ film: null, prog: joining });
      renderedKey = '';
      update();
      return;
    }
    const doneJoin = { id: r.id, status: 'done', ...r.join };
    looked.set(r.id, doneJoin);
    joining = null;
    api.setFilm({ join: r.id, key, auto: false });
    renderModal?.update({ film: doneJoin, prog: null });
    renderedKey = '';
    update();
    toast('Full video MP4 ready!', 'good');
    if (document.hidden) document.title = '✓ Film ready · AGI Studio';
  }

  function triggerRenderModal(rows, joinedFilm) {
    const doneRows = rows.filter((x) => x.state === 'done');
    if (!doneRows.length) {
      toast('Generate at least one clip first before rendering the full video.', 'info');
      return;
    }
    renderModal = openRenderFullModal({
      api,
      rows,
      joinedFilm,
      joining,
      onStartJoin: () => { joining = null; joinFilm(rowsNow()); },
    });
    renderModal.dialog.done.then(() => { renderModal = null; });
  }

  // ---------- Left 56px Icon Rail (1:1 with Drama Studio) ----------
  function drawLeftRail(stage) {
    const f = api.doc().film || {};
    const histCount = (f.history || []).length;
    const memActive = Boolean(f.memory && f.memoryOn !== false);
    const mk = (ic, label, active, onClick, badge = null) => h('button', {
      type: 'button',
      class: 'cvf-rail-btn',
      dataset: { active: active ? '1' : '0' },
      attrs: { title: label, 'aria-label': label, 'aria-current': active ? 'page' : null },
      on: { click: onClick },
    }, icon(ic, { size: 19 }), badge ? h('em', { class: 'cvf-rail-dot', text: badge }) : null);

    put(leftRail,
      h('div', { class: 'cvf-rail-group' },
        ...RAIL_TABS.map((t) => mk(t.ic, t.label, stage === t.id && !historyOpen, () => setStage(t.id)))),
      h('span', { class: 'cvf-rail-sep', attrs: { 'aria-hidden': 'true' } }),
      h('div', { class: 'cvf-rail-group' },
        mk('clock', 'Script edit history', historyOpen, () => {
          historyOpen = !historyOpen;
          if (historyOpen && stage !== 'script') api.setFilm({ stage: 'script' });
          renderedKey = '';
          update();
        }, histCount ? String(histCount) : null),
        mk('brain', 'Project memory', memActive, () => openMemoryModal(api, { onSaved: () => { renderedKey = ''; director?.update(); update(); } })),
        mk('canvas', 'Open Node Canvas', false, () => api.setMode('pro'))));
  }

  // ---------- Center Top Bar (adapts 1:1 to Script / Production Assets / Clip Editor) ----------
  function drawTopBar(stage, rows, joinedFilm) {
    const doc = api.doc();
    const f = doc.film || {};
    const first = rows[0]?.n;
    const curModel = first?.model || 'seedance';
    const curRes = first?.res || '1080p';
    const curRatio = first?.ratio || '16:9';
    const down = ctx.down();
    const span = modelSpan(curModel, { down });
    const stylePick = styleLabelOf(f.style, f.customStyle);

    const patchUnmade = (patch) => {
      api.pushUndo(api.snapshot());
      let touched = 0;
      for (const x of rows) {
        if (x.state === 'done' || x.state === 'making') continue;
        Object.assign(x.n, patch);
        fitNode(x.n, { down: ctx.down(), hevc: ctx.hevc });
        touched++;
      }
      api.dirty();
      api.refreshShots?.();
      renderedKey = '';
      update();
      if (touched) toast(`Updated ${touched} unrendered clip${touched === 1 ? '' : 's'}`, 'good');
    };

    const leftControls = [];
    if (stage === 'storyboard') {
      leftControls.push(
        h('span', { class: 'cvf-bar-crumb', text: `Clips (${rows.length})` }),
        h('div', { class: 'cvf-view-seg', attrs: { role: 'radiogroup', 'aria-label': 'Clip view' } },
          h('button', { type: 'button', attrs: { role: 'radio', 'aria-checked': String(clipView === 'list'), title: '4-Pane Clip Editor' }, on: { click: () => { clipView = 'list'; renderedKey = ''; update(); } } }, icon('list', { size: 14 })),
          h('button', { type: 'button', attrs: { role: 'radio', 'aria-checked': String(clipView === 'flat'), title: 'Flat Grid View' }, on: { click: () => { clipView = 'flat'; renderedKey = ''; update(); } } }, icon('grid', { size: 14 }))));
    } else if (stage === 'assets') {
      leftControls.push(
        h('span', { class: 'cvf-bar-crumb', text: 'Production assets' }),
        h('div', { class: 'cvf-view-seg' },
          h('button', { type: 'button', attrs: { 'aria-checked': 'true' }, text: 'List' }),
          h('button', { type: 'button', attrs: { 'aria-checked': 'false' }, text: 'Canvas', on: { click: () => api.setMode('pro') } })));
    } else {
      leftControls.push(h('span', { class: 'cvf-bar-crumb', text: historyOpen ? 'Script edit history' : 'Script' }));
    }

    const modelSel = h('select', { class: 'cvf-bar-sel', attrs: { 'aria-label': 'Global video model', title: 'Video model' } },
      MODEL_GROUPS.map((g) => {
        const ids = modelsIn(g.id);
        return ids.length ? h('optgroup', { attrs: { label: g.name } }, ids.map((id) => h('option', { value: id, text: MODELS[id].short || MODELS[id].name }))) : null;
      }));
    modelSel.value = curModel;
    modelSel.addEventListener('change', () => patchUnmade({ model: modelSel.value }));

    const resSel = h('select', { class: 'cvf-bar-sel', attrs: { 'aria-label': 'Global resolution', title: 'Resolution' } },
      span.res.map((r) => h('option', { value: r, text: RES[r].label })));
    resSel.value = curRes;
    resSel.addEventListener('change', () => patchUnmade({ res: resSel.value }));

    const styleBtn = h('button', { type: 'button', class: 'cvf-bar-pill', attrs: { title: 'Visual style (29 presets)' } },
      stylePick?.img ? h('img', { src: stylePick.img, alt: '', class: 'cvs-pill-thumb' }) : icon('image', { size: 14 }),
      h('span', { text: stylePick ? stylePick.name : 'Style' }));
    styleBtn.addEventListener('click', () => openStyleModal({
      selected: f.style || null,
      customStyle: f.customStyle || '',
      onPick: ({ style, customStyle }) => {
        api.setFilm({ style: style || '', customStyle: customStyle || '' });
        renderedKey = '';
        update();
        toast('Visual style updated', 'good');
      },
    }));

    const ratioSel = h('select', { class: 'cvf-bar-sel', attrs: { 'aria-label': 'Aspect ratio', title: 'Aspect ratio' } },
      span.ratios.map((r) => h('option', { value: r, text: r })));
    ratioSel.value = curRatio;
    ratioSel.addEventListener('change', () => patchUnmade({ ratio: ratioSel.value }));

    const doneCount = rows.filter((x) => x.state === 'done').length;
    const dlBtn = joinedFilm
      ? btn('Download', { kind: 'secondary', size: 'sm', icon: 'download', on: { click: () => saveJoin(joinedFilm.id, joinedFilm, api.title()).catch(() => toast('Download failed.', 'bad')) } })
      : null;
    const renderBtn = btn(joining ? 'Merging…' : 'Render full video', {
      kind: doneCount > 0 ? 'primary' : 'secondary',
      size: 'sm',
      on: { click: () => triggerRenderModal(rows, joinedFilm) },
    });
    renderBtn.disabled = !doneCount && !joinedFilm;

    put(topBar,
      h('div', { class: 'cvf-bar-l' }, ...leftControls),
      h('div', { class: 'cvf-bar-r' },
        stage === 'storyboard' ? modelSel : null,
        stage === 'storyboard' ? resSel : null,
        styleBtn,
        ratioSel,
        dlBtn,
        stage === 'storyboard' || joinedFilm ? renderBtn : null));
  }

  // ---------- Stage 1: Script (Story setup · Episode outlines · Full script + Edit History Diff) ----------
  function drawScriptStage(rows, assets) {
    destroyClipPreview();
    const doc = api.doc();
    const f = doc.film || {};
    const history = Array.isArray(f.history) ? f.history : [];
    const totalChars = rows.reduce((t, x) => t + (x.n.prompt || '').length + (x.n.meta?.dialogue || '').length, 0);

    // Left sub-drawer: either Script edit history OR Contents tree (1:1 with step_167.png & step_69_shot_4.png)
    const leftSub = h('aside', { class: 'cvf-sub-drawer' });
    if (historyOpen) {
      const list = [...history].reverse();
      if (!historyVer && list[0]) historyVer = list[0].v;
      put(leftSub,
        h('div', { class: 'cvf-sub-head' },
          h('strong', { text: 'Script edit history' }),
          h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Close history' }, on: { click: () => { historyOpen = false; renderedKey = ''; update(); } } }, icon('close', { size: 14 }))),
        list.length
          ? h('div', { class: 'cvf-hist-list' }, list.map((ver) => {
            const on = ver.v === historyVer;
            return h('button', {
              type: 'button', class: 'cvf-hist-item', dataset: { active: on ? '1' : '0' },
              on: { click: () => { historyVer = ver.v; renderedKey = ''; update(); } },
            },
              h('strong', { text: ver.label }),
              h('small', { text: `Version ${ver.v}${ver.at ? ` · ${ago(ver.at)}` : ''}` }));
          }))
          : h('p', { class: 'vs-muted cvf-sub-empty', text: 'Edits from the Drama Agent and renames automatically create versions here.' }));
    } else {
      put(leftSub,
        h('div', { class: 'cvf-sub-head' }, h('strong', { text: 'Contents' })),
        h('div', { class: 'cvf-contents-list' },
          h('button', { type: 'button', class: 'cvf-contents-item', dataset: { active: scriptSub === 'setup' ? '1' : '0' }, on: { click: () => { scriptSub = 'setup'; renderedKey = ''; update(); } } }, icon('note', { size: 14 }), h('span', { text: 'Story setup' })),
          h('button', { type: 'button', class: 'cvf-contents-item', dataset: { active: scriptSub === 'outline' ? '1' : '0' }, on: { click: () => { scriptSub = 'outline'; renderedKey = ''; update(); } } }, icon('list', { size: 14 }), h('span', { text: 'Episode outlines' })),
          h('button', { type: 'button', class: 'cvf-contents-item', dataset: { active: scriptSub === 'full' ? '1' : '0' }, on: { click: () => { scriptSub = 'full'; renderedKey = ''; update(); } } }, icon('film2', { size: 14 }), h('span', { text: `Full script (${rows.length} clips)` })),
          h('div', { class: 'cvf-contents-clips' }, rows.map((x, i) => h('button', {
            type: 'button', class: 'cvf-contents-sub',
            text: `${i + 1}. ${api.titleOf(x.n)}`,
            on: { click: () => { activeClipIdx = i; setStage('storyboard'); } },
          })))));
    }

    // Center content column
    const main = h('div', { class: 'cvf-script-col' });

    if (historyOpen && history.length) {
      const selIdx = history.findIndex((x) => x.v === historyVer);
      const curVer = selIdx >= 0 ? history[selIdx] : history.at(-1);
      const prevVer = selIdx > 0 ? history[selIdx - 1] : null;
      const restoreBtn = btn('Return to this version', {
        kind: 'primary', size: 'sm', icon: 'undo',
        on: {
          click: () => {
            api.pushUndo(api.snapshot());
            const r = restoreHistoryVersion(api.doc(), curVer);
            if (r.title) api.setTitle(r.title);
            recordHistoryVersion(api.doc(), api.title(), `Restored Version ${curVer.v}`);
            historyOpen = false;
            api.render();
            api.dirty();
            renderedKey = '';
            update();
            toast(`Restored Version ${curVer.v}`, 'good');
          },
        },
      });
      const renderSnapText = (snap) => snap
        ? [snap.title, snap.logline, ...(snap.shots || []).map((s, i) => `Clip ${i + 1} (${s.title}): ${s.prompt}${s.dialogue ? `\n${s.dialogue}` : ''}`)].filter(Boolean).join('\n\n')
        : 'Initial state';

      put(main,
        h('div', { class: 'cvf-script-head' },
          h('div', {}, h('h1', { class: 'cvf-h1', text: `Changes in version ${curVer.v}` }), h('p', { class: 'vs-hint', text: curVer.label })),
          h('div', { class: 'vs-actions' }, restoreBtn, btn('Return to current version', { kind: 'secondary', size: 'sm', on: { click: () => { historyOpen = false; renderedKey = ''; update(); } } }))),
        h('div', { class: 'cvf-diff-grid' },
          h('div', { class: 'cvf-diff-pane' },
            h('span', { class: 'vs-label', text: prevVer ? `Before · Version ${prevVer.v}` : 'Before' }),
            h('pre', { class: 'cvf-diff-pre', text: renderSnapText(prevVer) })),
          h('div', { class: 'cvf-diff-pane cvf-diff-after' },
            h('span', { class: 'vs-label', text: `After · Version ${curVer.v}` }),
            h('pre', { class: 'cvf-diff-pre', text: renderSnapText(curVer) }))));
    } else {
      const mcpBar = h('div', { class: 'cvf-mcp-bar' },
        h('span', { class: 'cvs-mcp-ic' }, icon('plug', { size: 15 })),
        h('div', { class: 'cvs-mcp-copy' },
          h('strong', { text: 'Scriptwriter is best paired with your own AI via MCP' }),
          h('span', { text: 'Use the Drama Agent on the right, or pair Claude / ChatGPT / Cursor / Antigravity via MCP to rewrite scripts, rename cast, and update this project live.' })),
        h('a', { href: ctx.href('/mcp'), class: 'vs-btn vs-btn-secondary vs-btn-sm cvs-mcp-btn', dataset: { vsLink: '' } },
          h('span', { text: 'Connect MCP' }), icon('external', { size: 13 })));

      const subTabs = h('div', { class: 'cvf-sub-tabs', attrs: { role: 'tablist' } },
        ...[['setup', 'Story setup'], ['outline', 'Episode outlines'], ['full', 'Full script']].map(([id, label]) => h('button', {
          type: 'button', class: 'cvf-sub-tab', text: label,
          attrs: { role: 'tab', 'aria-selected': String(scriptSub === id) },
          on: { click: () => { scriptSub = id; renderedKey = ''; update(); } },
        })),
        h('div', { class: 'cvf-sub-acts' },
          btn('Add narration', { kind: 'secondary', size: 'sm', icon: 'wand', on: { click: () => openAgentWith('Add punchy short-drama voiceover narration and subtext dialogue lines across the script.', { skill: 'narrated-drama', send: true }) } }),
          btn('Download .txt', { kind: 'quiet', size: 'sm', icon: 'download', on: { click: () => downloadScriptFile(rows, f) } }),
          btn('Start over', { kind: 'quiet', size: 'sm', on: { click: () => { renderedKey = ''; api.resetBoard(); } } })));

      const subBody = h('div', { class: 'cvf-script-body' });
      const bible = f.bible || { style: '', world: '', sound: '' };

      if (scriptSub === 'setup') {
        const titleIn = h('input', { class: 'vs-input cvf-title-in', attrs: { type: 'text', maxlength: String(BOARD.TITLE), 'aria-label': 'Film title' } });
        titleIn.value = api.title();
        titleIn.addEventListener('change', () => api.setTitle(titleIn.value));

        const logIn = h('textarea', { class: 'vs-input', attrs: { rows: '2', maxlength: '300', placeholder: 'One gripping sentence summarizing the drama…', 'aria-label': 'Logline' } });
        logIn.value = f.logline || '';
        logIn.addEventListener('input', () => api.setFilm({ logline: logIn.value }));
        autoGrow(logIn, 56);

        const bibleField = (key, label, ph) => {
          const ta = h('textarea', { class: 'vs-input', attrs: { rows: '3', maxlength: '400', placeholder: ph, 'aria-label': label } });
          ta.value = bible[key] || '';
          ta.addEventListener('input', () => api.setFilm({ bible: { ...(api.doc().film?.bible || { style: '', world: '', sound: '' }), [key]: ta.value } }));
          autoGrow(ta, 70);
          return h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: label }), ta);
        };

        const curFlow = f.flow || (rows.slice(1).some((x) => x.n.tool === 'extend') ? 'one' : 'cuts');
        const castList = assets.filter((a) => !a.role || a.role === 'character');
        const castCard = h('section', { class: 'cvf-card' },
          h('div', { class: 'cvf-card-head' },
            h('div', {}, h('h2', { class: 'cvf-h2', text: 'Character bios' }), h('p', { class: 'vs-hint', text: 'Rename any character here or ask the Drama Agent to rename them globally across every clip.' })),
            btn('Manage assets', { kind: 'secondary', size: 'sm', on: { click: () => setStage('assets') } })),
          castList.length
            ? h('div', { class: 'cvf-bio-grid' }, castList.map((a) => h('div', { class: 'cvf-bio-card' },
              h('strong', { text: `@${a.name}` }),
              h('p', { class: 'vs-muted', text: a.desc || 'Add visual notes or upload photos in Production assets.' }))))
            : h('p', { class: 'vs-muted', text: 'No characters extracted yet — add one in Production assets or ask the Drama Agent.' }));

        put(subBody,
          h('section', { class: 'cvf-card' },
            h('div', { class: 'cvf-grid-2' },
              h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Project title' }), titleIn),
              h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Logline' }), logIn)),
            chipRow('Continuity flow', Object.entries(FLOW).map(([k, v]) => ({ v: k, label: v.name, note: v.hint })), curFlow, (v) => {
              api.pushUndo(api.snapshot());
              applyFlow(doc, v, { down: ctx.down() });
              api.setFilm({ flow: v });
              api.render();
              renderedKey = '';
              update();
            })),
          h('section', { class: 'cvf-card' },
            h('h2', { class: 'cvf-h2', text: 'Production Bible' }),
            h('div', { class: 'cvf-grid-3' },
              bibleField('style', 'Visual style & camera', 'Medium, lens, color grade…'),
              bibleField('world', 'World, locations & props', 'Fixed locations, props & scale…'),
              bibleField('sound', 'Sound, dialogue & score', 'Foley, voice tone & score…'))),
          castCard);
      } else if (scriptSub === 'outline') {
        const outlineTa = h('textarea', { class: 'vs-input cvf-outline-ta', attrs: { rows: '14', maxlength: '3200', 'aria-label': 'Episode outline' } });
        outlineTa.value = synthesizeOutline(rows, f);
        outlineTa.addEventListener('input', () => api.setFilm({ outline: outlineTa.value }));
        autoGrow(outlineTa, 280);
        put(subBody,
          h('div', { class: 'cvf-outline-head' },
            h('h2', { class: 'cvf-h2', text: `1. ${api.title()}` }),
            btn('Tighten outline with AI', { kind: 'secondary', size: 'sm', icon: 'wand', on: { click: () => openAgentWith('Rewrite and sharpen the Episode Outline with stronger 【Hook】, 【Conflict】, 【Turning Point】, and 【Ending】 beats, and sync the clips to match.', { skill: 'script-doctor', send: true }) } })),
          outlineTa);
      } else {
        // 1:1 Formatted Full Script screenplay view (△ action lines, dialogue, inline editable beats)
        let cursor = 0;
        const scenes = rows.map((x, i) => {
          const dur = Number(x.n.seconds) || 5;
          const timeRange = `${cursor}–${cursor + dur}s`;
          cursor += dur;
          const promptTa = h('textarea', { class: 'cvf-screenplay-ta', attrs: { rows: '3', maxlength: String(PROMPT.MAX), 'aria-label': `Clip ${i + 1} script` } });
          promptTa.value = x.n.prompt || '';
          promptTa.addEventListener('input', () => api.change(x.n.id, { prompt: promptTa.value }, { typing: true }));
          autoGrow(promptTa, 64);

          const dialIn = h('input', { class: 'cvf-screenplay-dial', attrs: { type: 'text', maxlength: '200', placeholder: 'Optional spoken dialogue…', 'aria-label': `Clip ${i + 1} dialogue` } });
          dialIn.value = x.n.meta?.dialogue || '';
          dialIn.addEventListener('input', () => api.change(x.n.id, { meta: { ...(x.n.meta || {}), dialogue: dialIn.value } }, { typing: true }));

          return h('article', { class: 'cvf-scene-block' },
            h('div', { class: 'cvf-scene-head' },
              h('strong', { text: `### Scene 1-${i + 1} — ${timeRange} · ${api.titleOf(x.n)}` }),
              h('div', { class: 'cvf-scene-acts' },
                x.n.meta?.shotType ? h('span', { class: 'cvs-sb-pill', text: x.n.meta.shotType }) : null,
                h('button', { type: 'button', class: 'vs-link-btn', text: 'Quote to Agent', on: { click: () => quoteClipToAgent(i, x.n) } }),
                h('button', { type: 'button', class: 'vs-link-btn', text: 'Open clip →', on: { click: () => { activeClipIdx = i; setStage('storyboard'); } } }))),
            h('div', { class: 'cvf-scene-action' }, h('span', { class: 'cvf-tri', text: '△' }), promptTa),
            h('div', { class: 'cvf-scene-meta' }, dialIn, x.n.meta?.audio ? h('span', { class: 'cvf-scene-sfx' }, icon('sound', { size: 12 }), h('span', { text: x.n.meta.audio })) : null));
        });
        put(subBody,
          h('h2', { class: 'cvf-script-ep-title', text: `1. ${api.title()}` }),
          ...scenes);
      }

      const notesBanner = f.notes
        ? h('div', { class: 'cvf-notes' },
          h('span', { class: 'cvf-notes-ic' }, icon('wand', { size: 16 })),
          h('div', { class: 'cvf-notes-body' },
            h('div', { class: 'cvf-notes-head' },
              h('strong', { text: skillOf(f.skill) ? `${skillOf(f.skill).name} · Director Notes` : 'Director Notes' }),
              h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Dismiss' }, on: { click: () => { api.setFilm({ notes: '' }); renderedKey = ''; update(); } } }, icon('close', { size: 13 }))),
            h('p', { text: f.notes })))
        : null;

      put(main,
        h('div', { class: 'cvf-script-head' },
          h('div', {}, h('h1', { class: 'cvf-h1', text: 'Script' }), h('p', { class: 'vs-hint', text: `Generated ${totalChars.toLocaleString('en-US')} characters · ${rows.length} clips` }))),
        mcpBar,
        subTabs,
        notesBanner,
        subBody);
    }

    const floatPill = h('div', { class: 'cvf-float-pill' },
      h('span', { text: 'Once the script is complete, review cast & reference assets.' }),
      btn('Production assets', { kind: 'primary', size: 'sm', icon: 'right', on: { click: () => setStage('assets') } }));

    put(stageBody, h('div', { class: 'cvf-script-wrap' }, leftSub, main), floatPill);
    document.title = `Script · ${api.title()} · Film Studio`;
  }

  // ---------- Stage 2: Production Assets (Upload-Only Consistency Hub — 1:1 with step_225.png) ----------
  function drawAssetsStage(rows, assets) {
    destroyClipPreview();
    const doc = api.doc();

    const addAsset = (role) => {
      const existing = assetsNow();
      const base = role === 'scene' ? 'Location' : role === 'prop' ? 'Prop' : 'Character';
      let n = 1;
      let candidate = `${base} ${n}`;
      while (existing.some((x) => (x.name || '').toLowerCase() === candidate.toLowerCase())) { n++; candidate = `${base} ${n}`; }
      const node = api.addNode('character', { x: 40, y: 90 + existing.length * 165 }, {
        name: candidate, title: candidate, ups: [],
        ...(role === 'scene' || role === 'prop' ? { role } : {}),
        desc: '',
      }, { quiet: true });
      assetSub = role;
      renderedKey = '';
      update();
      setTimeout(() => stageBody.querySelector(`input[data-asset-name="${node.id}"]`)?.focus(), 30);
    };

    const removeUpload = (assetId, upId) => {
      const a = api.byId(assetId);
      if (!a) return;
      api.pushUndo(api.snapshot());
      a.ups = (a.ups || []).filter((u) => u !== upId);
      syncAssetUploads(api.doc(), assetId);
      api.dirty();
      api.refreshShots?.();
      renderedKey = '';
      update();
    };

    const roleCounts = Object.fromEntries(ASSET_ROLES.map((r) => [r.id, assets.filter((a) => (a.role || 'character') === r.id).length]));
    const searchIn = h('input', { class: 'vs-input cvf-assets-search', attrs: { type: 'search', placeholder: 'Search assets…', 'aria-label': 'Search assets' } });
    searchIn.value = assetSearch;
    searchIn.addEventListener('input', () => { assetSearch = searchIn.value.trim().toLowerCase(); renderedKey = ''; update(); });

    const subBar = h('div', { class: 'cvf-assets-tabs' },
      h('div', { class: 'cvf-sub-tabs', attrs: { role: 'tablist' } },
        ...ASSET_ROLES.map((r) => h('button', {
          type: 'button', class: 'cvf-sub-tab',
          text: `${r.label} ${roleCounts[r.id]}`,
          attrs: { role: 'tab', 'aria-selected': String(assetSub === r.id) },
          on: { click: () => { assetSub = r.id; renderedKey = ''; update(); } },
        }))),
      h('div', { class: 'cvf-assets-bar-r' },
        searchIn,
        btn(`Add ${ASSET_ROLES.find((r) => r.id === assetSub)?.singular || 'Asset'}`, { kind: 'secondary', size: 'sm', icon: 'plus', on: { click: () => addAsset(assetSub) } })));

    const activeRole = ASSET_ROLES.find((r) => r.id === assetSub) || ASSET_ROLES[0];
    const filtered = assets.filter((a) => (a.role || 'character') === activeRole.id && (!assetSearch || `${a.name} ${a.desc || ''}`.toLowerCase().includes(assetSearch)));

    const grid = filtered.length
      ? h('div', { class: 'cvf-asset-grid' }, filtered.map((a) => {
        const wiredCount = doc.edges.filter((e) => e.from === a.id && e.port === 'refs').length;
        const inFlight = api.localPics?.(a.id) || [];
        const nameIn = h('input', {
          class: 'vs-input cvf-asset-name',
          dataset: { assetName: a.id },
          attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: `${activeRole.singular} name`, 'aria-label': `${activeRole.singular} name` },
        });
        nameIn.value = a.name || '';
        nameIn.addEventListener('change', () => {
          const prev = a.name;
          const ok = api.renameCharacter(a.id, nameIn.value);
          if (!ok) nameIn.value = a.name || '';
          else {
            if (prev && prev !== a.name) recordHistoryVersion(api.doc(), api.title(), `Renamed ${prev} → ${a.name}`);
            renderedKey = '';
            update();
          }
        });

        const descIn = h('textarea', {
          class: 'vs-input cvf-asset-desc',
          attrs: { rows: '2', maxlength: '300', placeholder: `Visual notes for ${a.name || activeRole.singular.toLowerCase()}…`, 'aria-label': 'Visual notes' },
        });
        descIn.value = a.desc || '';
        descIn.addEventListener('input', () => api.change(a.id, { desc: descIn.value }, { typing: true }));

        const thumbs = h('div', { class: 'cvf-asset-thumbs' },
          ...(a.ups || []).map((u) => {
            const meta = api.file(u);
            const kind = meta?.kind || 'image';
            const src = api.preview(null, u);
            const face = kind === 'audio' ? h('span', { class: 'cvs-file-sound' }, icon('wave', { size: 18 }))
              : kind === 'video' ? h('video', { src: src || undefined, muted: true, playsInline: true, preload: 'metadata' })
                : src ? h('img', { src, alt: '' }) : h('span', { class: 'cvs-file-sound' }, icon('image', { size: 18 }));
            if (face.tagName === 'VIDEO') face.defaultMuted = true;
            const rm = h('button', { type: 'button', class: 'cvs-file-x', attrs: { 'aria-label': 'Remove file' } }, icon('close', { size: 12 }));
            rm.addEventListener('click', (e) => { e.stopPropagation(); removeUpload(a.id, u); });
            return h('div', { class: 'cvf-asset-thumb', dataset: { kind } }, face, rm);
          }),
          ...inFlight.map((p) => h('div', { class: 'cvf-asset-thumb', dataset: { state: 'up' } },
            p.preview ? h('img', { src: p.preview, alt: '' }) : null,
            h('span', { class: 'cvs-file-up' }, h('span', { class: 'vs-spin' })))));

        const upBtn = h('button', { type: 'button', class: 'cvf-asset-drop' },
          icon('upload', { size: 15 }),
          h('span', { text: a.ups.length ? 'Add photo, video or voice' : 'Upload or drop photo, video or voice' }));
        upBtn.addEventListener('click', () => api.addCharacterFiles(a.id));

        const card = h('article', { class: 'cvf-asset-card', dataset: { has: a.ups.length ? '1' : '0' } },
          h('div', { class: 'cvf-asset-top' },
            h('span', { class: 'cvf-asset-at', text: '@' }),
            nameIn,
            h('button', {
              type: 'button', class: 'cv-icon-btn',
              attrs: { 'aria-label': `Delete ${a.name || activeRole.singular}`, title: 'Remove card' },
              on: { click: () => { api.removeNodes([a.id]); renderedKey = ''; update(); } },
            }, icon('trash', { size: 14 }))),
          descIn,
          a.ups.length || inFlight.length ? thumbs : null,
          upBtn,
          h('div', { class: 'cvf-asset-foot' },
            h('span', {
              class: 'cvf-asset-pill', dataset: { locked: a.ups.length ? '1' : '0' },
              text: a.ups.length ? `Locked in ${wiredCount} clip${wiredCount === 1 ? '' : 's'} as @${a.name}` : 'Text-only · upload optional',
            })));

        card.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); card.dataset.over = '1'; } });
        card.addEventListener('dragleave', () => { delete card.dataset.over; });
        card.addEventListener('drop', (e) => {
          delete card.dataset.over;
          const files = [...(e.dataTransfer?.files || [])];
          if (files.length) { e.preventDefault(); api.addCharacterFiles(a.id, files); }
        });
        return card;
      }))
      : h('p', { class: 'vs-muted cvf-asset-empty', text: activeRole.empty });

    const floatPill = h('div', { class: 'cvf-float-pill' },
      h('span', { text: 'Character, location & prop references apply across the whole film. Review before generating videos.' }),
      btn('Back to script', { kind: 'secondary', size: 'sm', on: { click: () => setStage('script') } }),
      btn(`Open Clip Editor (${rows.length})`, { kind: 'primary', size: 'sm', icon: 'right', on: { click: () => setStage('storyboard') } }));

    put(stageBody,
      h('div', { class: 'cvf-assets-wrap' },
        h('div', { class: 'cvf-script-head' },
          h('div', {},
            h('h1', { class: 'cvf-h1', text: 'Production assets' }),
            h('p', { class: 'vs-hint', text: 'Upload your own photos, video clips, or voice audio (optional). Renaming any card updates the whole script & clips automatically.' }))),
        subBar,
        grid),
      floatPill);
    document.title = `Production assets · ${api.title()} · Film Studio`;
  }

  // ---------- Stage 3: 4-Pane Clip Editor (1:1 with step_347.png & step_300.png) + Flat Grid ----------
  function addNewShot({ extendFrom = null } = {}) {
    const doc = api.doc();
    const rows = rowsNow();
    const prev = extendFrom ? api.byId(extendFrom) : rows.at(-1)?.n;
    const isOneTake = doc.film?.flow === 'one' || Boolean(extendFrom);
    const n = api.addNode('video', { x: (prev?.x || 400) + 380, y: prev?.y || 90 }, {
      title: `Clip ${rows.length + 1}`,
      tool: prev && isOneTake ? 'extend' : 'text',
      model: prev?.model || 'seedance',
      res: prev?.res || '1080p',
      seconds: prev?.seconds || 5,
      ratio: prev?.ratio || '16:9',
      prompt: extendFrom ? 'Continue seamlessly from the previous clip with natural motion and camera momentum.' : 'Describe what happens in this clip, camera framing, lighting, and sound.',
    }, { quiet: true });
    if (prev && isOneTake) api.wire(prev.id, n.id, 'source');
    else if (rows[0]?.n && rows[0].n.id !== n.id) api.wire(rows[0].n.id, n.id, 'anchor');
    api.setTimeline([...api.timeline(), { id: newNodeId('t'), node: n.id }]);
    activeClipIdx = rows.length;
    renderedKey = '';
    update();
    toast(`Added Clip ${String(rows.length + 1).padStart(2, '0')}`, 'good');
  }

  function moveShot(idx, dir) {
    const tl = [...api.timeline()];
    const to = idx + dir;
    if (to < 0 || to >= tl.length) return;
    [tl[idx], tl[to]] = [tl[to], tl[idx]];
    api.setTimeline(tl);
    const flow = api.doc().film?.flow;
    if (flow) { applyFlow(api.doc(), flow, { down: ctx.down() }); api.dirty(); }
    activeClipIdx = to;
    renderedKey = '';
    update();
  }

  async function upscaleShot4k(n, j, trigger) {
    if (!j || j.status !== 'done') return;
    if (j.res === '4k') { toast('This clip is already 4K.', 'info'); return; }
    const secs = Math.max(1, Math.ceil(Number(j.seconds) || 5));
    const credits = toCredits(upscaleUsd('4k', secs));
    const human = api.stage.querySelector('[data-vs-human]');
    const job = await send(ctx, { tool: 'upscale', res: '4k', from: j.id }, credits, trigger, { human });
    if (!job) return;
    api.pushUndo(api.snapshot());
    n.takes = [...(n.takes || []), job.id].slice(-BOARD.TAKES);
    n.take = n.takes.length - 1;
    api.dirty();
    api.saveNow?.();
    renderedKey = '';
    update();
    toast(`Upscaling ${api.titleOf(n)} to 4K…`, 'good');
  }

  function openShotTheater(rows, idx) {
    const readyRows = rows.map((r, i) => ({ r, i })).filter((y) => y.r.state === 'done');
    const start = Math.max(0, readyRows.findIndex((y) => y.i === idx));
    openTheater(readyRows.map((y) => ({
      title: `Clip ${String(y.i + 1).padStart(2, '0')} · ${api.titleOf(y.r.n)}`,
      src: videoUrl(y.r.j.id),
      poster: y.r.j.poster ? posterUrl(y.r.j.id) : null,
      ratio: y.r.j.ratio || y.r.n.ratio,
      meta: `${resLabel(y.r.j.res)} · ${clock(y.r.j.seconds)}`,
      job: y.r.j,
    })), start, { onDownload: (it) => it.job && api.download?.(it.job) });
  }

  function launchSmartPreview(rows, assets, subsetIds = null, startIdx = 0) {
    const targetRows = subsetIds && subsetIds.length ? rows.filter((x) => subsetIds.includes(x.n.id)) : rows;
    if (!targetRows.length) return;
    const prevSp = Array.isArray(api.doc().film?.spClips) ? api.doc().film.spClips : [];
    const merged = [...new Set([...prevSp, ...targetRows.map((x) => x.n.id)])];
    api.setFilm({ spClips: merged });
    selectMode = null;
    selectedClips.clear();
    openSmartPreviewModal({
      api,
      rows: targetRows,
      assets,
      startIndex: startIdx,
      onRefineShot: (idx, node) => {
        const realIdx = rows.findIndex((r) => r.n.id === node.id);
        quoteClipToAgent(realIdx >= 0 ? realIdx : idx, node);
      },
    });
    renderedKey = '';
    update();
  }

  function drawClipEditorStage(rows, assets) {
    destroyClipPreview();
    const doc = api.doc();
    const f = doc.film || {};
    const down = ctx.down();
    activeClipIdx = Math.max(0, Math.min(rows.length - 1, activeClipIdx));
    const spSet = new Set(Array.isArray(f.spClips) ? f.spClips : []);
    const all = rows.length;
    const done = rows.filter((x) => x.state === 'done').length;
    const makingAny = rows.some((x) => x.state === 'making' || x.state === 'waiting');
    const todo = rows.filter((x) => !['done', 'making', 'loading'].includes(x.state));
    const todoCost = todo.reduce((t, x) => t + shotCost(x.n), 0);

    // ---- Flat Multi-Column Grid View ----
    if (clipView === 'flat') {
      const grid = h('div', { class: 'cvf-flat-grid' }, rows.map((x, i) => {
        const n = x.n;
        const cost = shotCost(n);
        const ratio = RATIOS[x.j?.ratio || n.ratio] || RATIOS['16:9'];
        const pic = h('div', { class: 'cvf-shot-frame', dataset: { state: x.state } });
        pic.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
        if (x.state === 'done') {
          if (x.j.poster) add(pic, h('img', { src: posterUrl(x.j.id), alt: '', loading: 'lazy' }));
          add(pic, h('button', { type: 'button', class: 'cvs-shot-play', attrs: { 'aria-label': `Play Clip ${i + 1}` }, on: { click: (e) => { e.stopPropagation(); openShotTheater(rows, i); } } }, icon('play', { size: 20 })));
        } else if (x.state === 'making') {
          add(pic, h('span', { class: 'cvs-shot-rec', text: 'REC' }), h('span', { class: 'cvf-frame-status', text: `Generating ${x.j?.progress || 0}%` }));
        } else {
          add(pic, icon('film2', { size: 24 }), h('span', { class: 'cvf-frame-status', text: x.state === 'blocked' ? (x.blocked || 'Blocked') : `Clip ${String(i + 1).padStart(2, '0')} · ${n.seconds || 5}s` }));
        }
        return h('article', { class: 'cvf-shot-card cvf-flat-card', dataset: { state: x.state, active: i === activeClipIdx ? '1' : '0' } },
          pic,
          h('div', { class: 'cvf-flat-body' },
            h('div', { class: 'cvf-flat-head' },
              h('strong', { text: `Clip ${String(i + 1).padStart(2, '0')} · ${api.titleOf(n)}` }),
              h('span', { class: 'vs-hint vs-num', text: `${n.seconds || 5}s` })),
            h('p', { class: 'cvf-flat-prompt', text: (n.prompt || '').slice(0, 140) }),
            h('div', { class: 'cvf-flat-acts' },
              btn('Edit clip', { kind: 'secondary', size: 'sm', on: { click: () => { activeClipIdx = i; clipView = 'list'; renderedKey = ''; update(); } } }),
              btn(x.state === 'done' ? 'Retake' : `Generate${cost ? ` · ${creditsText(cost)}` : ''}`, {
                kind: x.state === 'done' ? 'quiet' : 'primary', size: 'sm',
                on: { click: (e) => api.generate(n.id, e.currentTarget) },
              }))));
      }));
      put(stageBody,
        h('div', { class: 'cvf-flat-wrap' },
          h('div', { class: 'cvf-flat-top' },
            h('strong', { text: `${all} clips · ${done}/${all} rendered` }),
            h('div', { class: 'vs-actions' },
              btn('Smart preview', { kind: 'secondary', size: 'sm', icon: 'eye', on: { click: () => launchSmartPreview(rows, assets) } }),
              btn('Add clip', { kind: 'secondary', size: 'sm', icon: 'plus', on: { click: () => addNewShot() } }),
              todo.length ? btn(`Generate all · ${creditsText(todoCost)}`, { kind: 'primary', size: 'sm', icon: 'sparkle', on: { click: () => startBatchGenerate(todo, todoCost) } }) : null)),
          grid));
      document.title = `Clips · ${api.title()} · Film Studio`;
      return;
    }

    // ---- 1:1 4-Pane Clip Editor (step_347.png) ----
    const curRow = rows[activeClipIdx];
    const n = curRow.n;
    const cost = shotCost(n);
    const link = continuityOf(doc, rows, activeClipIdx);
    const uploadedAssets = assets.filter((a) => a.ups.length > 0);
    const wiredIds = new Set(doc.edges.filter((e) => e.to === n.id && e.port === 'refs').map((e) => e.from));

    // Pane 1: Left Assets Drawer (Search + Smart preview folder + Cast/Location/Prop items + Create)
    const drawerSearch = h('input', { class: 'vs-input cvf-ea-search', attrs: { type: 'search', placeholder: 'Search assets', 'aria-label': 'Search assets' } });
    drawerSearch.value = assetSearch;
    drawerSearch.addEventListener('input', () => { assetSearch = drawerSearch.value.trim().toLowerCase(); renderedKey = ''; update(); });

    const promptRef = { el: null };
    const insertAtAsset = (asset) => {
      if (asset.ups.length && !wiredIds.has(asset.id)) {
        api.pushUndo(api.snapshot());
        setShotAsset(doc, n.id, asset.id, true);
        api.dirty();
        api.refreshShots?.();
        renderedKey = '';
        update();
        return;
      }
      if (promptRef.el) {
        const tag = asset.ups.length ? `@${asset.name} ` : `${asset.name} `;
        const ta = promptRef.el;
        const pos = ta.selectionStart ?? ta.value.length;
        ta.value = `${ta.value.slice(0, pos)}${tag}${ta.value.slice(pos)}`;
        api.change(n.id, { prompt: ta.value }, { typing: true });
        ta.focus();
      }
    };

    const spFolder = spSet.size
      ? h('div', { class: 'cvf-ea-group' },
        h('span', { class: 'cvf-ea-folder' }, icon('eye', { size: 12 }), 'Smart preview'),
        h('button', {
          type: 'button', class: 'cvf-ea-item',
          on: { click: () => launchSmartPreview(rows, assets, [...spSet]) },
        },
          h('span', { class: 'cvf-ea-thumb' }, icon('play', { size: 14 })),
          h('span', { class: 'cvf-ea-meta' }, h('strong', { text: `Smart preview (${spSet.size} clips)` }), h('small', { text: 'Click to watch sequence' }))))
      : null;

    const drawerAssets = assets.filter((a) => !assetSearch || `${a.name} ${a.desc || ''}`.toLowerCase().includes(assetSearch));
    const assetsPane = h('aside', { class: 'cvf-edit-assets', dataset: { open: assetsDrawerOpen ? '1' : '0' } },
      h('div', { class: 'cvf-ea-head' },
        h('strong', { text: 'Assets' }),
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Collapse assets', title: 'Toggle assets drawer' }, on: { click: () => { assetsDrawerOpen = !assetsDrawerOpen; renderedKey = ''; update(); } } }, icon('sidebar', { size: 14 }))),
      drawerSearch,
      h('div', { class: 'cvf-ea-list' },
        spFolder,
        ...drawerAssets.map((a) => {
          const thumbSrc = a.ups[0] ? api.preview(null, a.ups[0]) : null;
          const isWired = wiredIds.has(a.id);
          return h('button', {
            type: 'button', class: 'cvf-ea-item', dataset: { wired: isWired ? '1' : '0' },
            attrs: { title: a.ups.length ? `Click to attach/mention @${a.name}` : `Click to mention ${a.name} (upload photo in Production assets to lock visually)` },
            on: { click: () => insertAtAsset(a) },
          },
            h('span', { class: 'cvf-ea-thumb' }, thumbSrc ? h('img', { src: thumbSrc, alt: '' }) : icon(a.role === 'scene' ? 'image' : a.role === 'prop' ? 'sparkle' : 'user', { size: 14 })),
            h('span', { class: 'cvf-ea-meta' },
              h('strong', { text: a.name }),
              h('small', { text: a.ups.length ? (isWired ? 'Attached to clip' : `${a.ups.length} ref · click to attach`) : (a.role || 'character') })));
        })),
      h('button', { type: 'button', class: 'cvf-ea-create', on: { click: () => setStage('assets') } }, icon('plus', { size: 14 }), h('span', { text: 'Manage / Upload assets' })));

    // Pane 2: Center Active Clip XX Editor (1:1 with step_347.png center column!)
    const titleIn = h('input', { class: 'vs-input cvf-ce-title-in', attrs: { type: 'text', maxlength: String(BOARD.LABEL), 'aria-label': 'Clip title' } });
    titleIn.value = api.titleOf(n);
    titleIn.addEventListener('change', () => api.change(n.id, { title: titleIn.value.trim().slice(0, BOARD.LABEL) || `Clip ${activeClipIdx + 1}` }));

    const span = modelSpan(n.model, { down });
    const secOpts = secondsAt(n.model, n.res, { down }) || { min: 4, max: 15, steps: null };
    const secsList = secOpts.steps || Array.from({ length: Math.min(30, secOpts.max) - secOpts.min + 1 }, (_, k) => secOpts.min + k);
    const secSel = h('select', { class: 'vs-input cvf-mini-sel', attrs: { 'aria-label': 'Clip duration' } }, secsList.map((s) => h('option', { value: String(s), text: `${s}s` })));
    secSel.value = String(n.seconds);
    secSel.addEventListener('change', () => { api.change(n.id, { seconds: Number(secSel.value) }, { fit: true }); renderedKey = ''; update(); });

    const resSel = h('select', { class: 'vs-input cvf-mini-sel', attrs: { 'aria-label': 'Clip resolution' } }, span.res.map((r) => h('option', { value: r, text: RES[r].label })));
    resSel.value = n.res;
    resSel.addEventListener('change', () => { api.change(n.id, { res: resSel.value }, { fit: true }); renderedKey = ''; update(); });

    const refStrip = uploadedAssets.length
      ? h('div', { class: 'cvf-ce-refs' },
        ...uploadedAssets.map((a) => {
          const on = wiredIds.has(a.id);
          const thumb = a.ups[0] ? api.preview(null, a.ups[0]) : null;
          return h('button', {
            type: 'button', class: 'cvf-ce-ref-pill', attrs: { 'aria-pressed': String(on), title: on ? `Remove @${a.name} from Clip ${activeClipIdx + 1}` : `Attach @${a.name} to Clip ${activeClipIdx + 1}` },
            on: {
              click: () => {
                api.pushUndo(api.snapshot());
                setShotAsset(doc, n.id, a.id, !on);
                api.dirty();
                api.refreshShots?.();
                renderedKey = '';
                update();
              },
            },
          }, thumb ? h('img', { src: thumb, alt: '' }) : null, h('span', { text: `@${a.name}` }), icon(on ? 'check' : 'plus', { size: 11 }));
        }))
      : h('div', { class: 'cvf-ce-refs' },
        h('button', { type: 'button', class: 'vs-link-btn', text: '+ Upload cast, location, or prop photo in Production assets', on: { click: () => setStage('assets') } }));

    const promptTa = h('textarea', { class: 'vs-input cvf-ce-prompt', dataset: { shot: n.id }, attrs: { rows: '7', maxlength: String(PROMPT.MAX), placeholder: 'Describe this clip’s camera move, physical action, lighting, and sound…', 'aria-label': `Clip ${activeClipIdx + 1} prompt` } });
    promptTa.value = n.prompt || '';
    promptTa.addEventListener('input', () => api.change(n.id, { prompt: promptTa.value }, { typing: true }));
    promptRef.el = promptTa;

    const dialIn = h('input', { class: 'vs-input cvf-cue-in', attrs: { type: 'text', maxlength: '200', placeholder: 'Optional spoken dialogue…', 'aria-label': 'Dialogue' } });
    dialIn.value = n.meta?.dialogue || '';
    dialIn.addEventListener('input', () => api.change(n.id, { meta: { ...(n.meta || {}), dialogue: dialIn.value } }, { typing: true }));

    const audIn = h('input', { class: 'vs-input cvf-cue-in', attrs: { type: 'text', maxlength: '220', placeholder: 'Sound effects & music mood…', 'aria-label': 'Sound' } });
    audIn.value = n.meta?.audio || '';
    audIn.addEventListener('input', () => api.change(n.id, { meta: { ...(n.meta || {}), audio: audIn.value } }, { typing: true }));

    const quoteBtn = h('button', {
      type: 'button', class: 'cvf-ce-quote-btn',
      attrs: { title: 'Quote this clip into Drama Agent chat', 'aria-label': 'Quote clip to Drama Agent' },
      on: { click: () => quoteClipToAgent(activeClipIdx, n) },
    }, icon('quote', { size: 16 }));

    const genBtn = btn(
      curRow.state === 'making' ? 'Generating…'
        : curRow.state === 'waiting' ? 'Queued…'
          : curRow.state === 'done' ? `Generate new take${cost ? ` · ${creditsText(cost)}` : ''}`
            : curRow.state === 'failed' || curRow.state === 'blocked' ? `Retry${cost ? ` · ${creditsText(cost)}` : ''}`
              : `Generate final video${cost ? ` · ${creditsText(cost)}` : ''}`,
      { kind: 'primary', size: 'md', icon: curRow.state === 'done' || curRow.state === 'failed' ? 'refresh' : 'sparkle' },
    );
    genBtn.disabled = curRow.state === 'making' || curRow.state === 'waiting' || curRow.state === 'loading';
    genBtn.addEventListener('click', () => {
      if (curRow.state === 'failed' || curRow.state === 'blocked') {
        const tail = rows.slice(activeClipIdx).filter((y) => !['done', 'making', 'loading'].includes(y.state)).map((y) => y.n.id);
        api.queueShots(tail.length ? tail : [n.id]);
        return;
      }
      api.generate(n.id, genBtn);
    });

    const scoreVal = n.meta?.score;
    const scoreTier = scoreVal >= 8 ? 'high' : scoreVal >= 6 ? 'mid' : 'low';

    const centerPane = h('section', { class: 'cvf-edit-center cvf-shot-card', dataset: { state: curRow.state } },
      h('div', { class: 'cvf-ce-head' },
        h('div', { class: 'cvf-ce-title-row' },
          h('h2', { class: 'cvf-ce-num', text: `Clip ${String(activeClipIdx + 1).padStart(2, '0')}` }),
          titleIn,
          scoreVal ? h('span', { class: 'cvf-score-pill vs-num', dataset: { tier: scoreTier }, text: `${scoreVal}/10` }) : null),
        h('div', { class: 'cvf-ce-sub' },
          h('span', { class: 'vs-hint', text: cost ? `Type @ to mention assets · Generating costs ${creditsText(cost)} (${usd(cost)})` : 'Type @ to mention assets' }),
          h('div', { class: 'cvf-ce-mini-tools' },
            link ? h('span', { class: 'cvs-sb-pill cvs-sb-pill-link', dataset: { kind: link.kind }, text: link.text }) : null,
            secSel, resSel,
            h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move clip left', disabled: activeClipIdx === 0 ? true : null }, on: { click: () => moveShot(activeClipIdx, -1) } }, icon('left', { size: 13 })),
            h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move clip right', disabled: activeClipIdx === rows.length - 1 ? true : null }, on: { click: () => moveShot(activeClipIdx, 1) } }, icon('right', { size: 13 })),
            h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Delete clip', disabled: rows.length <= 1 ? true : null }, on: { click: () => { api.removeNodes([n.id]); activeClipIdx = Math.max(0, activeClipIdx - 1); renderedKey = ''; update(); } } }, icon('trash', { size: 13 }))))),
      refStrip,
      promptTa,
      n.meta?.critique ? h('p', { class: 'cvf-critique' }, icon('wand', { size: 13 }), h('span', { text: n.meta.critique })) : null,
      h('div', { class: 'cvf-cue-grid' },
        h('label', { class: 'cvf-cue-box' }, h('span', { text: 'Dialogue' }), dialIn),
        h('label', { class: 'cvf-cue-box' }, h('span', { text: 'Sound' }), audIn)),
      h('div', { class: 'cvf-ce-foot' },
        h('div', { class: 'cvf-ce-foot-l' },
          n.takes?.length ? btn(`History (${n.takes.length})`, { kind: 'quiet', size: 'sm', icon: 'clock', on: { click: () => openClipHistoryModal(api, n, activeClipIdx, { onPick: () => { renderedKey = ''; update(); } }) } }) : null),
        h('div', { class: 'cvf-ce-foot-r' }, quoteBtn, genBtn)));

    // Pane 3: Right Live Preview Player Monitor (1:1 with step_347.png right preview column!)
    const previewPane = h('section', { class: 'cvf-edit-preview cvf-cinema' });
    const previewQuickBar = curRow.state === 'done'
      ? h('div', { class: 'cvf-ep-quick' },
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'View original video', title: 'View original video (Cinema Theater)' }, on: { click: () => openShotTheater(rows, activeClipIdx) } }, icon('eye', { size: 15 })),
        curRow.j.res !== '4k' ? h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Upscale to 4K', title: 'Upscale to 4K' }, on: { click: (e) => upscaleShot4k(n, curRow.j, e.currentTarget) } }, icon('upscale', { size: 15 })) : null,
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Extend from this clip', title: 'Extend into next clip' }, on: { click: () => addNewShot({ extendFrom: n.id }) } }, icon('extend', { size: 15 })),
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Download clip', title: 'Download clip MP4' }, on: { click: () => api.download?.(curRow.j) } }, icon('download', { size: 15 })))
      : null;

    const previewHost = h('div', { class: 'cvf-ep-player' });
    const errBox = (curRow.state === 'failed' || curRow.state === 'blocked')
      ? h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: curRow.state === 'failed' && curRow.j ? `${failText(curRow.j.error)} ${creditsText(curRow.j.cost)} returned.` : (curRow.blocked || 'Could not start this clip.') })
      : null;
    put(previewPane, previewQuickBar, previewHost, errBox);

    clipPreview = mountSmartPreview(previewHost, {
      api,
      rows,
      assets,
      compact: false,
      startIndex: activeClipIdx,
      onJumpShot: (idx) => {
        if (idx !== activeClipIdx) {
          activeClipIdx = idx;
          // Highlight active strip tile without tearing down playback
          for (const el of stageBody.querySelectorAll('.cvf-strip-card')) {
            el.dataset.active = Number(el.dataset.idx) === idx ? '1' : '0';
          }
        }
      },
    });

    // Pane 4: Bottom Storyboard Clip Timeline Strip (Select | Smart preview ✦ | Clip 01, Clip 02…)
    async function startBatchGenerate(list, totalCost) {
      if (!list.length) return;
      if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
      if (!ctx.me) await ctx.refreshMe();
      if (totalCost > 0 && ctx.credits < totalCost) { await ctx.buyCredits({ need: totalCost }); if (ctx.credits < totalCost) return; }
      api.setFilm({ at: Date.now(), auto: true, draft: false });
      api.queueShots(list.map((x) => x.n.id), { quiet: true });
      selectMode = null;
      selectedClips.clear();
      renderedKey = '';
      update();
    }

    const stripToolbar = h('div', { class: 'cvf-strip-bar' });
    if (selectMode === 'smart-preview') {
      const selCount = selectedClips.size;
      const allSelected = selCount === rows.length;
      put(stripToolbar,
        h('div', { class: 'cvf-strip-bar-l' },
          btn(allSelected ? 'Deselect all' : 'Select all', {
            kind: 'quiet', size: 'sm',
            on: {
              click: () => {
                if (allSelected) selectedClips.clear();
                else rows.forEach((x) => selectedClips.add(x.n.id));
                renderedKey = '';
                update();
              },
            },
          }),
          h('span', { class: 'vs-hint', text: `${selCount} selected · Preview clip pacing & transitions for free (0 credits)` })),
        h('div', { class: 'cvf-strip-bar-r' },
          btn('Exit Smart preview', { kind: 'quiet', size: 'sm', on: { click: () => { selectMode = null; selectedClips.clear(); renderedKey = ''; update(); } } }),
          btn('Start smart preview', {
            kind: 'primary', size: 'sm', icon: 'sparkle',
            attrs: { disabled: selCount < 1 ? true : null },
            on: { click: () => launchSmartPreview(rows, assets, [...selectedClips]) },
          })));
    } else if (selectMode === 'batch') {
      const picked = rows.filter((x) => selectedClips.has(x.n.id) && !['making', 'loading'].includes(x.state));
      const pickedCost = picked.reduce((t, x) => t + shotCost(x.n), 0);
      put(stripToolbar,
        h('div', { class: 'cvf-strip-bar-l' },
          btn(selectedClips.size === rows.length ? 'Deselect all' : 'Select all', {
            kind: 'quiet', size: 'sm',
            on: {
              click: () => {
                if (selectedClips.size === rows.length) selectedClips.clear();
                else rows.forEach((x) => selectedClips.add(x.n.id));
                renderedKey = '';
                update();
              },
            },
          }),
          h('span', { class: 'vs-hint', text: `${picked.length} clip${picked.length === 1 ? '' : 's'} selected` })),
        h('div', { class: 'cvf-strip-bar-r' },
          btn('Cancel', { kind: 'quiet', size: 'sm', on: { click: () => { selectMode = null; selectedClips.clear(); renderedKey = ''; update(); } } }),
          btn(picked.length ? `Generate ${picked.length} · ${creditsText(pickedCost)}` : 'Generate selected', {
            kind: 'primary', size: 'sm', icon: 'sparkle',
            attrs: { disabled: !picked.length ? true : null },
            on: { click: () => startBatchGenerate(picked, pickedCost) },
          })));
    } else {
      put(stripToolbar,
        h('div', { class: 'cvf-strip-bar-l' },
          btn('Select', { kind: 'quiet', size: 'sm', icon: 'list', on: { click: () => { selectMode = 'batch'; selectedClips.clear(); todo.forEach((x) => selectedClips.add(x.n.id)); renderedKey = ''; update(); } } }),
          btn('Smart preview', {
            kind: 'quiet', size: 'sm', icon: 'sparkle', cls: 'cvf-sp-trigger',
            on: { click: () => { selectMode = 'smart-preview'; selectedClips.clear(); rows.forEach((x) => selectedClips.add(x.n.id)); renderedKey = ''; update(); } },
          }),
          btn('Add clip', { kind: 'quiet', size: 'sm', icon: 'plus', on: { click: () => addNewShot() } })),
        h('div', { class: 'cvf-strip-bar-r' },
          makingAny ? h('span', { class: 'vs-hint', text: `Rendering ${done}/${all} clips…` }) : null,
          todo.length ? btn(`Generate all (${todo.length}) · ${creditsText(todoCost)}`, { kind: 'primary', size: 'sm', icon: 'sparkle', on: { click: () => startBatchGenerate(todo, todoCost) } }) : h('span', { class: 'cvf-asset-pill', dataset: { locked: '1' }, text: `All ${all} clips ready` })));
    }

    const stripTrack = h('div', { class: 'cvf-strip-track' }, rows.map((x, i) => {
      const hasSp = spSet.has(x.n.id);
      const isPicked = selectedClips.has(x.n.id);
      const spBadge = hasSp && !selectMode
        ? h('button', {
          type: 'button', class: 'cvf-strip-sp-badge', text: 'Smart preview',
          on: { click: (e) => { e.stopPropagation(); launchSmartPreview(rows, assets, [...spSet], Math.max(0, [...spSet].indexOf(x.n.id))); } },
        })
        : null;
      const thumb = h('div', { class: 'cvf-strip-pic', dataset: { state: x.state } },
        x.state === 'done' && x.j?.poster
          ? h('img', { src: posterUrl(x.j.id), alt: '', loading: 'lazy' })
          : x.state === 'making'
            ? h('span', { class: 'cvf-strip-gen', text: 'Generating…' })
            : icon('play', { size: 18 }),
        spBadge,
        x.state === 'done' ? h('span', { class: 'cvf-strip-dot', dataset: { kind: 'done' }, attrs: { title: 'Rendered' } }) : null,
        (x.state === 'failed' || x.state === 'blocked') ? h('span', { class: 'cvf-strip-dot', dataset: { kind: 'bad' }, attrs: { title: 'Failed' } }) : null,
        selectMode ? h('span', { class: 'cvf-strip-check', dataset: { on: isPicked ? '1' : '0' } }, isPicked ? icon('check', { size: 12 }) : null) : null);

      const card = h('button', {
        type: 'button',
        class: 'cvf-strip-card',
        dataset: { idx: String(i), active: i === activeClipIdx ? '1' : '0', picked: isPicked ? '1' : '0' },
        on: {
          click: () => {
            if (selectMode) {
              if (selectedClips.has(x.n.id)) selectedClips.delete(x.n.id);
              else selectedClips.add(x.n.id);
              renderedKey = '';
              update();
              return;
            }
            activeClipIdx = i;
            renderedKey = '';
            update();
          },
        },
      }, thumb, h('span', { class: 'cvf-strip-lbl vs-num', text: `Clip ${String(i + 1).padStart(2, '0')} · ${x.j?.seconds || x.n.seconds || 5}s` }));
      return card;
    }));

    const bottomStrip = h('section', { class: 'cvf-edit-strip' }, stripToolbar, stripTrack);
    const editWork = h('div', { class: 'cvf-edit-main' },
      h('div', { class: 'cvf-edit-top' }, centerPane, previewPane),
      bottomStrip);

    put(stageBody, h('div', { class: 'cvf-edit-shell', dataset: { assets: assetsDrawerOpen ? 'open' : 'closed' } }, assetsPane, editWork));
    document.title = makingAny ? `(${done}/${all}) Rendering… · ${api.title()} · Film Studio` : `Clip ${String(activeClipIdx + 1).padStart(2, '0')} · ${api.title()} · Film Studio`;
  }

  // ---------- Main update loop ----------
  let release = null;
  function update() {
    const doc = api.doc();
    const rows = rowsNow();
    const assets = assetsNow();
    const showForm = !rows.length;
    formBox.hidden = !showForm;
    ideShell.hidden = showForm;

    const busyNow = rows.some((x) => x.state === 'waiting' || x.state === 'making');
    if (busyNow && !release) release = ctx.keepAwake?.() || null;
    if (!busyNow && release) { release(); release = null; }

    if (showForm) {
      destroyClipPreview();
      ensureComposer();
      document.title = 'Film Studio · AGI Studio';
      return;
    }

    syncAgentVisibility();
    if (agentOpen) ensureDirector();
    director?.update();

    const f = doc.film || null;
    const loading = rows.some((x) => x.state === 'loading');
    const fresh = rows.filter((x) => x.state === 'new');
    if (!resumed && !loading && api.jobsReady?.() !== false && f?.auto && Date.now() - f.at < RESUME_MS && fresh.length) {
      resumed = true;
      api.queueShots(fresh.map((x) => x.n.id), { quiet: true });
      return;
    }

    const doneRows = rows.filter((x) => x.state === 'done');
    const doneAll = rows.length > 0 && doneRows.length === rows.length;
    const key = doneRows.length ? filmKey(doneRows.map((x) => x.j?.id || '')) : '';
    const joinedId = doneRows.length && f?.join && f.key === key ? f.join : null;
    if (joinedId && !looked.has(joinedId)) {
      looked.set(joinedId, 'looking');
      ctx.act('vid-join-look', { join: joinedId }).then((r) => {
        const jn = r.ok ? r.data.join : null;
        looked.set(joinedId, jn?.status === 'done' ? jn : 'gone');
        if (!jn || jn.status !== 'done') api.setFilm({ join: null, key: '' });
        renderedKey = '';
        update();
      });
    }
    const joinedFilm = joinedId && looked.get(joinedId) && typeof looked.get(joinedId) === 'object' ? looked.get(joinedId) : null;

    if (doneAll && !joinedId && !joining && f?.auto) {
      joinFilm(rows);
      return;
    }

    const stage = currentStage(rows);
    drawLeftRail(stage);
    drawTopBar(stage, rows, joinedFilm);

    const nextKey = JSON.stringify([
      stage, scriptSub, historyOpen, historyVer, assetSub, assetSearch, clipView, activeClipIdx, assetsDrawerOpen, selectMode, [...selectedClips],
      api.title(), f?.flow, f?.style, f?.customStyle, f?.skill, f?.notes, (f?.history || []).length, (f?.spClips || []).length, Boolean(f?.memory && f?.memoryOn !== false),
      joinedId, joinedFilm?.id, joining?.p, joining?.error,
      assets.map((a) => [a.id, a.name, a.role, a.ups, (api.localPics?.(a.id) || []).length]),
      rows.map((x) => [x.n.id, x.n.title, x.n.model, x.n.res, x.n.seconds, x.n.ratio, x.n.tool, x.n.take, x.n.takes?.length, x.state, x.blocked, x.j?.progress, x.j?.poster, x.n.meta?.score, x.n.meta?.critique, x.n.prompt?.slice(0, 40)]),
      doc.edges.length,
    ]);
    if (nextKey === renderedKey) return;
    const activeEl = document.activeElement;
    if (renderedKey && activeEl && stageBody.contains(activeEl) && (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT') && nextKey.startsWith(JSON.stringify([stage, scriptSub, historyOpen, historyVer, assetSub, assetSearch, clipView, activeClipIdx]).slice(0, -1))) {
      return;
    }
    renderedKey = nextKey;

    if (stage === 'script') drawScriptStage(rows, assets);
    else if (stage === 'assets') drawAssetsStage(rows, assets);
    else drawClipEditorStage(rows, assets);
  }

  return {
    update,
    paste(files) { if (!formBox.hidden && comp) comp.paste(files); },
    destroy() { release?.(); stopUp?.(); destroyClipPreview(); comp?.destroy(); },
  };
}

// A new blank film opened in Film Studio mode
export async function newFilm(ctx, button) {
  if (!(await ctx.requireAdult())) return;
  if (!(await ctx.requireWallet())) return;
  const { newBoardId, blankDoc } = await import('./doc.js');
  const id = newBoardId();
  await busy(button, 'Opening…', async () => {
    const r = await ctx.act('vid-board-save', { board: id, title: 'Untitled film', doc: blankDoc(), version: null });
    if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
    ctx.nav(ctx.href(`/film/${id}?mode=simple`));
  });
}
