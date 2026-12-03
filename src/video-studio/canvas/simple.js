// AGI Film Studio (2026-12-03): 1:1 Drama Studio guided workbench with AGI Studio's Graded palette, upload-only asset
// consistency (no AI image generation), built-in conversational AI Director Agent rail, and seamless Smart Preview across
// both rendered MP4 clips and unrendered storyboard animatics.
//   Empty project → Prompt-first hero composer (Upload Script · AI Scriptwriter [Best paired with AI / MCP] · Remake · Node Canvas)
//   Active project → 2-pane workbench:
//     • Left persistent rail: AI Director Agent (live scriptwriting, global character renaming, 12 Director Skills, 1-click Undo)
//     • Right main workspace: 4 seamless stages (1. Script & Bible · 2. Cast & Assets · 3. Storyboard · 4. Smart Preview & Export)
//       + inline collapsible Smart Preview dock right inside Storyboard!
// Underneath it's the exact same saved project doc as Node Canvas: switch between Film Studio and Node Canvas anytime.
import { h, add, put, icon, btn, busy, toast } from '../ui.js';
import { errorText, creditsText, usd, clock, failText, resLabel } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { RATIOS, RES, MODELS, MODEL_GROUPS, modelsIn, PROMPT, modelSpan, secondsAt, toCredits, upscaleUsd } from '../catalog.js';
import { send } from '../views/takes.js';
import { BOARD, takeOf, filmKey, newNodeId } from './doc.js';
import { inputsOf, fitNode } from './shot.js';
import { planDefaults, askPlan, lay, chipRow, setShotAsset, syncAssetUploads, applyFlow, IDEA } from './plan.js';
import { joinShots, joinUrl, saveJoin } from './timeline.js';
import { openTheater, goFullscreen } from './player.js';
import { mountComposer } from './composer.js';
import { mountDirector } from './director.js';
import { mountSmartPreview } from './preview.js';
import { FLOW, SKILLS, skillOf } from './ideas.js';
import { openStyleModal, styleLabelOf } from './styles-modal.js';

const PROJECT_SKILLS = SKILLS.filter((s) => s.inProject);

const QUALITY = [{ v: '720p', note: 'Cheapest' }, { v: '1080p', note: 'Full HD' }, { v: '4k', note: 'Sharpest' }];
const MAKING = new Set(['queued', 'making', 'saving']);
export const RESUME_MS = 24 * 3600_000;          // a film left being made: carried on when opened again within a day
const STAGES = [
  { id: 'script', num: '1', label: 'Script & Bible' },
  { id: 'assets', num: '2', label: 'Cast & Assets' },
  { id: 'storyboard', num: '3', label: 'Storyboard' },
  { id: 'export', num: '4', label: 'Smart Preview' },
];
const ASSET_ROLES = [
  { id: 'character', label: 'Characters', singular: 'Character', ic: 'user', empty: 'Add a character to upload their reference photos, motion clip, or voice.' },
  { id: 'scene', label: 'Scenes & Locations', singular: 'Scene', ic: 'image', empty: 'Add a recurring location or backdrop photo to keep every shot in the exact same place.' },
  { id: 'prop', label: 'Key Props', singular: 'Prop', ic: 'sparkle', empty: 'Add an important object or artifact photo so its look stays locked across shots.' },
];

export function mountSimple(api, host) {
  const { ctx } = api;
  const formBox = h('div', { class: 'cvs-form' });
  const studioBox = h('div', { class: 'cvf-studio cvf-workbench' });
  const topBar = h('div', { class: 'cvf-workbench-bar' });
  const stepperEl = h('nav', { class: 'cvf-stepper', attrs: { 'aria-label': 'Film Studio stages' } });
  const topActs = h('div', { class: 'cvf-workbench-acts' });
  add(topBar, stepperEl, topActs);

  const dirHost = h('div', { class: 'cvf-rail' });
  const inlinePreviewHost = h('div', { class: 'cvf-sp-dock', hidden: true });
  const stageBody = h('div', { class: 'cvf-body' });
  const mainCol = h('div', { class: 'cvf-main' }, inlinePreviewHost, stageBody);
  const splitEl = h('div', { class: 'cvf-split' }, dirHost, mainCol);
  add(studioBox, topBar, splitEl);
  add(host, formBox, studioBox);

  let comp = null;
  let director = null;
  let inlinePreview = null;
  let stagePreview = null;
  let renderedKey = '';
  let previewSig = '';
  let joining = null;
  const looked = new Map();
  let resumed = false;
  let directorOpen = typeof window !== 'undefined' ? window.innerWidth >= 1080 : true;
  let smartPreviewOpen = false;

  // Auto-wire any asset card right after an upload finishes in Stage 2
  const stopUp = api.onUp?.((nid) => {
    if (!nid) return;
    const doc = api.doc();
    syncAssetUploads(doc, nid);
    api.dirty();
    api.refreshShots?.();
    renderedKey = '';
    previewSig = '';
    update();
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
    if (saved && STAGES.some((s) => s.id === saved)) return saved;
    if (doc.film?.join) return 'export';
    if (rows.some((x) => x.state !== 'new') || doc.film?.auto) return 'storyboard';
    return doc.film?.draft ? 'assets' : 'storyboard';
  }

  function setStage(id) {
    api.setFilm({ stage: id });
    if (id === 'export') {
      smartPreviewOpen = false;
      destroyInlinePreview();
    }
    renderedKey = '';
    update();
    host.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  function destroyInlinePreview() {
    inlinePreview?.destroy();
    inlinePreview = null;
    previewSig = '';
    inlinePreviewHost.hidden = true;
    put(inlinePreviewHost);
  }

  function destroyStagePreview() {
    stagePreview?.destroy();
    stagePreview = null;
  }

  function openDirectorWith(text, { skill = null, send: autoSend = false } = {}) {
    directorOpen = true;
    syncSplitLayout();
    ensureDirector();
    director?.prefill(text, { skill, send: autoSend });
  }

  function syncSplitLayout() {
    splitEl.dataset.dir = directorOpen ? 'open' : 'closed';
    dirHost.hidden = !directorOpen;
  }

  function ensureDirector() {
    if (director) return;
    director = mountDirector(api, dirHost, {
      onApplied: () => {
        renderedKey = '';
        previewSig = '';
        update();
      },
      onClose: () => {
        directorOpen = false;
        syncSplitLayout();
        drawTopActs(currentStage(rowsNow()));
      },
    });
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
      return { kind: 'extend', text: `Continues Shot ${si >= 0 ? si + 1 : ''} + Shot ${ai >= 0 ? ai + 1 : 1} look`.trim() };
    }
    if (srcNode) {
      const si = idxOf(srcNode.id);
      return { kind: 'extend', text: si >= 0 ? `Continues Shot ${si + 1}` : 'Continues previous' };
    }
    if (ancNode) {
      const ai = idxOf(ancNode.id);
      return { kind: 'cut', text: ai >= 0 ? `Matches Shot ${ai + 1}` : 'Matches anchor' };
    }
    return null;
  }

  function shotCost(n) {
    return (api.planShot?.(n.id) || api.shot(n.id))?.price?.credits || 0;
  }

  function autoGrow(ta, min = 84) {
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(340, Math.max(min, ta.scrollHeight + 2))}px`; };
    ta.addEventListener('input', grow);
    requestAnimationFrame(grow);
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
          stage: S.autoRun === true ? 'storyboard' : 'assets',
          logline: r.data.plan.logline || '',
          sourceIdea: S.idea,
          sourceMode: S.source === 'script' ? 'script' : S.source === 'remake' ? 'remake' : 'idea',
          style: S.style || '',
          customStyle: !S.style && S.customStyle ? S.customStyle : '',
          kind: S.kind || '',
          skill: S.skill || '',
          notes: r.data.plan.notes || '',
          flow: S.flow === 'one' ? 'one' : 'cuts',
          dialogue: S.dialogue !== false,
          bible: r.data.plan.bible || null,
          join: null,
          key: '',
        });
        if (S.autoRun) api.queueShots(laid.shots, { quiet: true });
        renderedKey = '';
        update();
      },
    });
  }

  // ---------- Top 4-Stage Pipeline Stepper + Smart Preview / AI Director Toggles ----------
  function drawTopActs(stage) {
    const spActive = stage === 'export' || smartPreviewOpen;
    const spBtn = h('button', {
      type: 'button',
      class: 'cvf-wb-pill',
      dataset: { on: spActive ? '1' : '0' },
      attrs: { title: 'Preview your full sequence with rendered clips + live storyboard animatic' },
    }, icon('eye', { size: 15 }), h('span', { text: 'Smart Preview' }));
    spBtn.addEventListener('click', () => {
      if (stage === 'export') { stagePreview?.play(); return; }
      smartPreviewOpen = !smartPreviewOpen;
      if (!smartPreviewOpen) destroyInlinePreview();
      else syncInlinePreview(rowsNow(), assetsNow(), stage);
      drawTopActs(stage);
    });

    const chatCount = (api.doc().film?.chat || []).length;
    const dirBtn = h('button', {
      type: 'button',
      class: 'cvf-wb-pill cvf-wb-pill-ai',
      dataset: { on: directorOpen ? '1' : '0' },
      attrs: { 'aria-expanded': String(directorOpen), title: 'Toggle built-in AI Director Agent chat' },
    },
      icon('sparkle', { size: 15 }),
      h('span', { text: 'AI Director' }),
      chatCount ? h('em', { class: 'cvf-wb-count vs-num', text: String(Math.ceil(chatCount / 2)) }) : null);
    dirBtn.addEventListener('click', () => {
      directorOpen = !directorOpen;
      syncSplitLayout();
      if (directorOpen) { ensureDirector(); director?.update(); }
      drawTopActs(stage);
    });

    put(topActs, spBtn, dirBtn);
  }

  function drawStepper(stage, rows, assets, joinedFilm) {
    const doneCount = rows.filter((x) => x.state === 'done').length;
    const uploadedAssets = assets.filter((a) => a.ups.length > 0).length;
    const totalSecs = rows.reduce((t, x) => t + (Number(x.j?.seconds || x.n.seconds) || 5), 0);
    const meta = {
      script: api.doc().film?.flow === 'one' ? 'One take' : 'Drama cuts',
      assets: uploadedAssets ? `${uploadedAssets} uploaded` : `${assets.length} extracted`,
      storyboard: doneCount ? `${doneCount}/${rows.length} rendered` : `${rows.length} shots`,
      export: joinedFilm ? 'MP4 ready' : clock(totalSecs),
    };
    put(stepperEl, STAGES.map((st) => {
      const active = stage === st.id;
      const done = (st.id === 'script' && rows.length > 0)
        || (st.id === 'assets' && uploadedAssets > 0)
        || (st.id === 'storyboard' && doneCount === rows.length && rows.length > 0)
        || (st.id === 'export' && Boolean(joinedFilm));
      const b = h('button', {
        type: 'button',
        class: 'cvf-step',
        dataset: { active: active ? '1' : '0', done: done ? '1' : '0' },
        attrs: { 'aria-current': active ? 'step' : null },
      },
        h('span', { class: 'cvf-step-num vs-num', text: st.num }),
        h('span', { class: 'cvf-step-text' },
          h('strong', { text: st.label }),
          h('small', { text: meta[st.id] })));
      b.addEventListener('click', () => setStage(st.id));
      return b;
    }));
    drawTopActs(stage);
  }

  function syncInlinePreview(rows, assets, stage) {
    if (!smartPreviewOpen || stage === 'export' || !rows.length) {
      if (inlinePreview) destroyInlinePreview();
      return;
    }
    const sig = JSON.stringify([
      rows.map((x) => [x.n.id, x.n.title, x.n.seconds, x.state, x.j?.id, x.n.meta?.dialogue, x.n.meta?.audio, x.n.prompt?.slice(0, 60)]),
      assets.map((a) => [a.id, a.name, a.ups.length]),
    ]);
    inlinePreviewHost.hidden = false;
    if (sig === previewSig && inlinePreview) return;
    previewSig = sig;
    inlinePreview?.destroy();
    inlinePreview = mountSmartPreview(inlinePreviewHost, {
      api,
      rows,
      assets,
      compact: true,
      onRefineShot: (idx, node) => openDirectorWith(`Shot ${idx + 1} (${api.titleOf(node)}): `),
      onClose: () => {
        smartPreviewOpen = false;
        destroyInlinePreview();
        drawTopActs(currentStage(rowsNow()));
      },
    });
  }

  // ---------- In-project AI Director Skill Runner (preserves uploaded assets & finished takes!) ----------
  function buildProjectBrief(rows, assets, f) {
    const lines = [
      `Title: ${api.title()}`,
      f.logline ? `Logline: ${f.logline}` : '',
      f.bible?.style ? `Visual Style: ${f.bible.style}` : '',
      f.bible?.world ? `World & Props: ${f.bible.world}` : '',
      f.bible?.sound ? `Sound: ${f.bible.sound}` : '',
      assets.length ? `Assets: ${assets.map((a) => `${a.name} (${a.role || 'character'}${a.desc ? `: ${a.desc}` : ''})`).join('; ')}` : '',
      'Current Storyboard Shots:',
      ...rows.map((x, i) => `Shot ${i + 1} (${api.titleOf(x.n)}): ${x.n.prompt}${x.n.meta?.dialogue ? ` | Dialogue: ${x.n.meta.dialogue}` : ''}${x.n.meta?.audio ? ` | Sound: ${x.n.meta.audio}` : ''}`),
    ].filter(Boolean).join('\n');
    return [...lines].slice(0, IDEA.SCRIPT_MAX).join('');
  }

  async function runSkillOnProject(skillId, triggerBtn) {
    const sk = skillOf(skillId);
    if (!sk) return;
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    await busy(triggerBtn, `Running ${sk.name}…`, async () => {
      const doc = api.doc();
      const rows = rowsNow();
      const assets = assetsNow();
      const f = doc.film || {};
      const first = rows[0]?.n;
      const keepUps = assets.flatMap((a) => a.ups || []).slice(0, 3);
      const S = {
        ...planDefaults(),
        idea: buildProjectBrief(rows, assets, f),
        source: 'script',
        style: f.style || null,
        customStyle: f.customStyle || '',
        kind: f.kind || null,
        skill: sk.id,
        flow: f.flow || (rows.slice(1).some((x) => x.n.tool === 'extend') ? 'one' : 'cuts'),
        dialogue: f.dialogue !== false,
        model: first?.model || 'seedance',
        res: first?.res || '1080p',
        ratio: first?.ratio || '16:9',
        shots: Math.max(1, Math.min(12, rows.length || 4)),
        seconds: first?.seconds || 5,
        detail: 'detailed',
        character: true,
        name: assets[0]?.name || '',
      };
      const r = await askPlan(ctx, S, { pics: keepUps, refs: keepUps.length > 0, inline: !keepUps.length });
      if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
      const plan = r.data.plan;
      api.pushUndo(api.snapshot());
      const unwired = assets.filter((a) => !a.ups.length && a.name);
      const esc = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      rows.forEach((x, i) => {
        const s = plan.shots[i];
        if (!s) return;
        let prompt = s.prompt;
        for (const a of unwired) prompt = prompt.replace(new RegExp(`@(${esc(a.name)})(?![\\p{L}\\p{N}_])`, 'giu'), '$1');
        const nextMeta = {
          ...(x.n.meta || {}),
          ...(s.shotType ? { shotType: s.shotType } : {}),
          ...(s.startsFrom ? { startsFrom: s.startsFrom } : {}),
          ...(s.dialogue ? { dialogue: s.dialogue } : {}),
          ...(s.audio ? { audio: s.audio } : {}),
          ...(s.endsOn ? { endsOn: s.endsOn } : {}),
          ...(s.score ? { score: s.score } : {}),
          ...(s.critique ? { critique: s.critique } : {}),
        };
        x.n.meta = nextMeta;
        if (x.state !== 'done' && x.state !== 'making') {
          x.n.prompt = prompt;
          if (s.title) x.n.title = s.title.slice(0, BOARD.LABEL);
        }
      });
      api.setFilm({
        skill: sk.id,
        notes: plan.notes || `${sk.name} upgraded your storyboard prompts.`,
        ...(plan.bible ? { bible: plan.bible } : {}),
        ...(plan.logline ? { logline: plan.logline } : {}),
      });
      api.dirty();
      api.refreshShots?.();
      renderedKey = '';
      previewSig = '';
      update();
      toast(`${sk.name} complete!`, 'good');
    });
  }

  function directorNotesBanner(f) {
    if (!f?.notes) return null;
    const sk = skillOf(f.skill);
    const dismiss = h('button', {
      type: 'button', class: 'cv-icon-btn',
      attrs: { 'aria-label': 'Dismiss director notes', title: 'Dismiss' },
      on: { click: () => { api.setFilm({ notes: '' }); renderedKey = ''; update(); } },
    }, icon('close', { size: 14 }));
    return h('div', { class: 'cvf-notes' },
      h('span', { class: 'cvf-notes-ic' }, icon('wand', { size: 18 })),
      h('div', { class: 'cvf-notes-body' },
        h('div', { class: 'cvf-notes-head' },
          h('strong', { text: sk ? `${sk.name} · Director Notes` : 'Director Notes' }),
          dismiss),
        h('p', { text: f.notes })));
  }

  // ---------- Stage 1: Script & Production Bible ----------
  function drawScriptStage(rows) {
    destroyStagePreview();
    const doc = api.doc();
    const f = doc.film || {};
    const first = rows[0]?.n;
    const curModel = first?.model || 'seedance';
    const curRes = first?.res || '1080p';
    const curRatio = first?.ratio || '16:9';
    const curFlow = f.flow || (rows.slice(1).some((x) => x.n.tool === 'extend') ? 'one' : 'cuts');
    const bible = f.bible || { style: '', world: '', sound: '' };
    const note = doc.nodes.find((n) => n.type === 'note' && n.title === 'The film');
    const loglineVal = f.logline || (note?.text ? note.text.split(/\n\n/)[0] : '');
    const down = ctx.down();
    const span = modelSpan(curModel, { down });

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
      if (touched) toast(`Updated ${touched} unmade shot${touched === 1 ? '' : 's'}`, 'good');
    };

    const titleIn = h('input', { class: 'vs-input cvf-title-in', attrs: { type: 'text', maxlength: String(BOARD.TITLE), 'aria-label': 'Film title' } });
    titleIn.value = api.title();
    titleIn.addEventListener('change', () => api.setTitle(titleIn.value));

    const logIn = h('textarea', { class: 'vs-input', attrs: { rows: '2', maxlength: '300', placeholder: 'One gripping sentence summarizing your story…', 'aria-label': 'Logline' } });
    logIn.value = loglineVal;
    logIn.addEventListener('input', () => api.setFilm({ logline: logIn.value }));
    autoGrow(logIn, 56);

    const modelSel = h('select', { class: 'vs-input', attrs: { 'aria-label': 'Video model' } }, MODEL_GROUPS.map((g) => {
      const ids = modelsIn(g.id);
      return ids.length ? h('optgroup', { attrs: { label: g.name } }, ids.map((id) => h('option', { value: id, text: MODELS[id].name }))) : null;
    }));
    modelSel.value = curModel;
    modelSel.addEventListener('change', () => patchUnmade({ model: modelSel.value }));

    const stylePick = styleLabelOf(f.style, f.customStyle);
    const styleBtn = h('button', { type: 'button', class: 'cv-chip cvf-style-pick-btn' },
      stylePick?.img ? h('img', { src: stylePick.img, alt: '', class: 'cvs-pill-thumb' }) : icon('image', { size: 15 }),
      h('span', { text: stylePick ? stylePick.name : 'Auto (match genre)' }),
      h('small', { text: 'Browse 29 styles' }));
    styleBtn.addEventListener('click', () => openStyleModal({
      selected: f.style || null,
      customStyle: f.customStyle || '',
      onPick: ({ style, customStyle }) => {
        api.setFilm({ style: style || '', customStyle: customStyle || '' });
        renderedKey = '';
        update();
        toast('Visual style updated — ask AI Director or run a Skill to apply across shots.', 'good');
      },
    }));

    const mcpBar = h('div', { class: 'cvf-mcp-bar' },
      h('span', { class: 'cvs-mcp-ic' }, icon('plug', { size: 16 })),
      h('div', { class: 'cvs-mcp-copy' },
        h('strong', { text: 'Scriptwriter is best paired with your own AI via MCP' }),
        h('span', { text: 'Chat with the built-in AI Director on the left, OR pair Claude, ChatGPT, Cursor, or Antigravity via AGI Studio MCP to co-write scripts, rename characters, and update this project live.' })),
      h('a', { href: ctx.href('/mcp'), class: 'vs-btn vs-btn-secondary vs-btn-sm cvs-mcp-btn', dataset: { vsLink: '' } },
        h('span', { text: 'Pair via MCP' }), icon('external', { size: 13 })));

    const settingsCard = h('section', { class: 'cvf-card' },
      h('div', { class: 'cvf-card-head' },
        h('div', {}, h('h2', { class: 'cvf-h2', text: 'Production settings' }), h('p', { class: 'vs-hint', text: 'Changes apply to all shots not rendered yet.' }))),
      h('div', { class: 'cvf-grid-2' },
        h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Video model' }), modelSel),
        h('div', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Visual style' }), h('div', { class: 'cv-chips' }, styleBtn)),
        chipRow('Continuity flow', Object.entries(FLOW).map(([k, v]) => ({ v: k, label: v.name, note: v.hint })), curFlow, (v) => {
          api.pushUndo(api.snapshot());
          applyFlow(doc, v, { down: ctx.down() });
          api.setFilm({ flow: v });
          api.render();
          renderedKey = '';
          update();
        }),
        chipRow('Quality', QUALITY.filter((q) => span.res.includes(q.v)).map((q) => ({ v: q.v, label: RES[q.v].label, note: q.note })), curRes, (v) => patchUnmade({ res: v })),
        chipRow('Aspect ratio', span.ratios.map((r) => ({ v: r, label: r, note: RATIOS[r].label, glyph: r })), curRatio, (v) => patchUnmade({ ratio: v }))));

    const skillsCard = h('section', { class: 'cvf-card' },
      h('div', { class: 'cvf-card-head' },
        h('div', {},
          h('h2', { class: 'cvf-h2', text: 'Director AI Skills (Free)' }),
          h('p', { class: 'vs-hint', text: 'Run any specialist skill on your current script & storyboard — keeps your uploaded assets and finished shots.' }))),
      h('div', { class: 'cvf-skill-grid' }, PROJECT_SKILLS.map((sk) => {
        const b = h('button', { type: 'button', class: 'cvf-skill-card', dataset: { active: f.skill === sk.id ? '1' : '0' } },
          h('span', { class: 'cvf-skill-card-head' }, icon('wand', { size: 15 }), h('strong', { text: sk.name })),
          h('small', { text: sk.desc }));
        b.addEventListener('click', () => runSkillOnProject(sk.id, b));
        return b;
      })));

    const bibleField = (key, label, ph) => {
      const ta = h('textarea', { class: 'vs-input', attrs: { rows: '3', maxlength: '400', placeholder: ph, 'aria-label': label } });
      ta.value = bible[key] || '';
      ta.addEventListener('input', () => {
        const cur = api.doc().film?.bible || { style: '', world: '', sound: '' };
        api.setFilm({ bible: { ...cur, [key]: ta.value } });
      });
      autoGrow(ta, 74);
      return h('label', { class: 'vs-field cvf-bible-field' }, h('span', { class: 'vs-label', text: label }), ta);
    };

    const bibleCard = h('section', { class: 'cvf-card' },
      h('div', { class: 'cvf-card-head' },
        h('div', {},
          h('h2', { class: 'cvf-h2', text: 'Production Bible' }),
          h('p', { class: 'vs-hint', text: 'Locked visual medium, world landmarks, props & audio tone across every shot.' }))),
      h('div', { class: 'cvf-grid-3' },
        bibleField('style', 'Visual style & camera', 'Cinematic medium, lens, lighting and color grade…'),
        bibleField('world', 'World, locations & props', 'Fixed setting architecture, weather and recurring prop designs…'),
        bibleField('sound', 'Sound, dialogue & score', 'Ambient foley, dialogue tone and music mood…')));

    const storyTa = h('textarea', { class: 'vs-input', attrs: { rows: '4', maxlength: String(IDEA.SCRIPT_MAX), placeholder: 'Your story idea or pasted script…', 'aria-label': 'Story or script' } });
    storyTa.value = f.sourceIdea || loglineVal;
    storyTa.addEventListener('input', () => api.setFilm({ sourceIdea: storyTa.value }));
    autoGrow(storyTa, 90);

    const replanBtn = btn('Re-write Script & Storyboard (Free)', { kind: 'secondary', icon: 'refresh' });
    replanBtn.addEventListener('click', () => busy(replanBtn, 'Rewriting script & storyboard…', async () => {
      const text = storyTa.value.trim();
      if ([...text].length < IDEA.MIN) { toast(errorText({ error: 'plan_short' }), 'bad'); storyTa.focus(); return; }
      if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
      const keepUps = assetsNow().flatMap((a) => a.ups || []).slice(0, BOARD.CHAR_FILES);
      const S = {
        ...planDefaults(),
        idea: text,
        source: f.sourceMode || 'idea',
        style: f.style || null,
        customStyle: f.customStyle || '',
        kind: f.kind || null,
        skill: f.skill || null,
        flow: curFlow,
        dialogue: f.dialogue !== false,
        model: curModel,
        res: curRes,
        ratio: curRatio,
        shots: Math.max(1, Math.min(12, rows.length || 4)),
        seconds: first?.seconds || 5,
        detail: 'detailed',
        character: true,
      };
      const r = await askPlan(ctx, S, { pics: keepUps.slice(0, 3), refs: keepUps.length > 0, inline: !keepUps.length });
      if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
      api.resetBoard();
      const laid = lay(api, r.data.plan, S, { ups: keepUps, studio: true });
      if (!laid) return;
      api.setFilm({
        at: Date.now(), auto: false, draft: true, stage: 'assets',
        logline: r.data.plan.logline || '', sourceIdea: text, sourceMode: S.source,
        style: S.style || '', customStyle: !S.style && S.customStyle ? S.customStyle : '',
        kind: S.kind || '', skill: S.skill || '', notes: r.data.plan.notes || '', flow: S.flow, dialogue: S.dialogue,
        bible: r.data.plan.bible || null, join: null, key: '',
      });
      renderedKey = '';
      previewSig = '';
      update();
      toast('Fresh script, cast sheet & storyboard ready!', 'good');
    }));

    const scriptCard = h('section', { class: 'cvf-card' },
      h('div', { class: 'cvf-card-head' },
        h('div', {}, h('h2', { class: 'cvf-h2', text: 'Story & Script' }), h('p', { class: 'vs-hint', text: 'Use AI Director chat for surgical edits & renames, or re-generate the entire storyboard from scratch.' })),
        replanBtn),
      h('div', { class: 'cvf-grid-2' },
        h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Film title' }), titleIn),
        h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Logline' }), logIn)),
      h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Original story / script' }), storyTa));

    const foot = h('div', { class: 'cvf-stage-foot' },
      btn('Start over', { kind: 'quiet', on: { click: () => { renderedKey = ''; previewSig = ''; destroyInlinePreview(); api.resetBoard(); } } }),
      h('div', { class: 'vs-actions' },
        btn('Jump to Storyboard', { kind: 'secondary', on: { click: () => setStage('storyboard') } }),
        btn('Next: Cast, Scenes & Props', { kind: 'primary', size: 'lg', icon: 'right', on: { click: () => setStage('assets') } })));

    put(stageBody, mcpBar, directorNotesBanner(f), scriptCard, skillsCard, bibleCard, settingsCard, foot);
    document.title = `Script · ${api.title()} · Film Studio`;
  }

  // ---------- Stage 2: Cast, Scenes & Props (Upload-Only Consistency Hub) ----------
  function drawAssetsStage(rows, assets) {
    destroyStagePreview();
    const doc = api.doc();
    const banner = h('div', { class: 'cvf-banner' },
      icon('image', { size: 20 }),
      h('div', {},
        h('strong', { text: 'Upload reference photos, video clips, or voice audio (optional)' }),
        h('p', { class: 'vs-muted', text: 'Drop your own image, clip, or voice onto any Character, Scene, or Prop card to lock their look across shots automatically. Rename any card here — or tell the AI Director — and every shot, dialogue line & Bible note updates globally.' })));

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
      previewSig = '';
      update();
    };

    const sections = ASSET_ROLES.map((grp) => {
      const items = assets.filter((a) => (a.role || 'character') === grp.id);
      const cards = items.length
        ? h('div', { class: 'cvf-asset-grid' }, items.map((a) => {
          const wiredCount = doc.edges.filter((e) => e.from === a.id && e.port === 'refs').length;
          const inFlight = api.localPics?.(a.id) || [];
          const nameIn = h('input', {
            class: 'vs-input cvf-asset-name',
            dataset: { assetName: a.id },
            attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: `${grp.singular} name`, 'aria-label': `${grp.singular} name` },
          });
          nameIn.value = a.name || '';
          nameIn.addEventListener('change', () => {
            const ok = api.renameCharacter(a.id, nameIn.value);
            if (!ok) nameIn.value = a.name || '';
            else { renderedKey = ''; previewSig = ''; update(); }
          });

          const descIn = h('textarea', {
            class: 'vs-input cvf-asset-desc',
            attrs: { rows: '2', maxlength: '300', placeholder: `Visual notes for ${a.name || grp.singular.toLowerCase()}…`, 'aria-label': 'Visual notes' },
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
            icon('upload', { size: 16 }),
            h('span', { text: a.ups.length ? 'Add photo, video or voice' : 'Upload or drop photo, video or voice' }));
          upBtn.addEventListener('click', () => api.addCharacterFiles(a.id));

          const card = h('article', { class: 'cvf-asset-card', dataset: { has: a.ups.length ? '1' : '0' } },
            h('div', { class: 'cvf-asset-top' },
              h('span', { class: 'cvf-asset-at', text: '@' }),
              nameIn,
              h('button', {
                type: 'button', class: 'cv-icon-btn',
                attrs: { 'aria-label': `Delete ${a.name || grp.singular}`, title: 'Remove card' },
                on: { click: () => { api.removeNodes([a.id]); renderedKey = ''; previewSig = ''; update(); } },
              }, icon('trash', { size: 15 }))),
            descIn,
            a.ups.length || inFlight.length ? thumbs : null,
            upBtn,
            h('div', { class: 'cvf-asset-foot' },
              h('span', {
                class: 'cvf-asset-pill',
                dataset: { locked: a.ups.length ? '1' : '0' },
                text: a.ups.length
                  ? `Locked in ${wiredCount} shot${wiredCount === 1 ? '' : 's'} as @${a.name || 'Asset'}`
                  : 'Text-only · upload optional',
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
        : h('p', { class: 'vs-muted cvf-asset-empty', text: grp.empty });

      return h('section', { class: 'cvf-card' },
        h('div', { class: 'cvf-card-head' },
          h('div', { class: 'cvf-role-title' }, icon(grp.ic, { size: 18 }), h('h2', { class: 'cvf-h2', text: grp.label })),
          btn(`Add ${grp.singular}`, { kind: 'secondary', size: 'sm', icon: 'plus', on: { click: () => addAsset(grp.id) } })),
        cards);
    });

    const foot = h('div', { class: 'cvf-stage-foot' },
      btn('Back to Script', { kind: 'quiet', icon: 'left', on: { click: () => setStage('script') } }),
      btn(`Next: Storyboard (${rows.length} shot${rows.length === 1 ? '' : 's'})`, { kind: 'primary', size: 'lg', icon: 'right', on: { click: () => setStage('storyboard') } }));

    put(stageBody, banner, ...sections, foot);
    document.title = `Cast & Assets · ${api.title()} · Film Studio`;
  }

  // ---------- Stage 3: Storyboard & Video Generation ----------
  function addNewShot({ extendFrom = null } = {}) {
    const doc = api.doc();
    const rows = rowsNow();
    const prev = extendFrom ? api.byId(extendFrom) : rows.at(-1)?.n;
    const isOneTake = doc.film?.flow === 'one' || Boolean(extendFrom);
    const n = api.addNode('video', { x: (prev?.x || 400) + 380, y: prev?.y || 90 }, {
      title: `Shot ${rows.length + 1}`,
      tool: prev && isOneTake ? 'extend' : 'text',
      model: prev?.model || 'seedance',
      res: prev?.res || '1080p',
      seconds: prev?.seconds || 5,
      ratio: prev?.ratio || '16:9',
      prompt: extendFrom ? 'Continue seamlessly from the previous shot with natural motion and camera momentum.' : 'Describe what happens in this shot, the framing, camera move, lighting, and sound.',
    }, { quiet: true });
    if (prev && isOneTake) api.wire(prev.id, n.id, 'source');
    else if (rows[0]?.n && rows[0].n.id !== n.id) api.wire(rows[0].n.id, n.id, 'anchor');
    api.setTimeline([...api.timeline(), { id: newNodeId('t'), node: n.id }]);
    renderedKey = '';
    previewSig = '';
    update();
    toast(`Added ${n.title}`, 'good');
  }

  function moveShot(idx, dir) {
    const tl = [...api.timeline()];
    const to = idx + dir;
    if (to < 0 || to >= tl.length) return;
    [tl[idx], tl[to]] = [tl[to], tl[idx]];
    api.setTimeline(tl);
    const flow = api.doc().film?.flow;
    if (flow) { applyFlow(api.doc(), flow, { down: ctx.down() }); api.dirty(); }
    renderedKey = '';
    previewSig = '';
    update();
  }

  async function upscaleShot4k(n, j, trigger) {
    if (!j || j.status !== 'done') return;
    if (j.res === '4k') { toast('This shot is already 4K.', 'info'); return; }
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
    previewSig = '';
    update();
    toast(`Upscaling ${api.titleOf(n)} to 4K…`, 'good');
  }

  function drawStoryboardStage(rows, assets) {
    destroyStagePreview();
    const doc = api.doc();
    const f = doc.film || {};
    const curFlow = f.flow || (rows.slice(1).some((x) => x.n.tool === 'extend') ? 'one' : 'cuts');
    const all = rows.length;
    const done = rows.filter((x) => x.state === 'done').length;
    const makingAny = rows.some((x) => x.state === 'making' || x.state === 'waiting');
    const todo = rows.filter((x) => !['done', 'making', 'loading'].includes(x.state));
    const todoCost = todo.reduce((t, x) => t + shotCost(x.n), 0);
    const totalSecs = rows.reduce((t, x) => t + (Number(x.j?.seconds || x.n.seconds) || 5), 0);
    const uploadedAssets = assets.filter((a) => a.ups.length > 0);
    const down = ctx.down();

    const genAllBtn = btn(
      todo.length ? `Generate ${todo.length === all ? 'all' : todo.length} shot${todo.length === 1 ? '' : 's'}${todoCost ? ` · ${creditsText(todoCost)}` : ''}` : 'All shots rendered',
      { kind: 'primary', size: 'md', icon: 'sparkle' },
    );
    genAllBtn.disabled = !todo.length;
    genAllBtn.addEventListener('click', () => busy(genAllBtn, 'Starting…', async () => {
      if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
      if (!ctx.me) await ctx.refreshMe();
      if (todoCost > 0 && ctx.credits < todoCost) { await ctx.buyCredits({ need: todoCost }); if (ctx.credits < todoCost) return; }
      api.setFilm({ at: Date.now(), auto: true, draft: false, stage: 'storyboard' });
      api.queueShots(todo.map((x) => x.n.id), { quiet: true });
      renderedKey = '';
      update();
    }));

    const flowToggle = h('div', { class: 'cvf-flow-pill', attrs: { role: 'radiogroup', 'aria-label': 'Continuity mode' } },
      ...Object.entries(FLOW).map(([k, v]) => {
        const b = h('button', { type: 'button', text: v.name, attrs: { role: 'radio', 'aria-checked': String(curFlow === k), title: v.hint } });
        b.addEventListener('click', () => {
          if (curFlow === k) return;
          api.pushUndo(api.snapshot());
          applyFlow(doc, k, { down: ctx.down() });
          api.setFilm({ flow: k });
          api.render();
          renderedKey = '';
          update();
        });
        return b;
      }));

    const skillBar = h('div', { class: 'cvf-sb-skills', attrs: { 'aria-label': 'Director AI skills' } },
      h('span', { class: 'cvf-sb-skills-lbl' }, icon('wand', { size: 14 }), 'AI Skills:'),
      ...PROJECT_SKILLS.map((sk) => {
        const b = h('button', { type: 'button', class: 'cvf-sb-skill-btn', dataset: { active: f.skill === sk.id ? '1' : '0' }, attrs: { title: sk.desc }, text: sk.name });
        b.addEventListener('click', () => runSkillOnProject(sk.id, b));
        return b;
      }));

    const spToggleBtn = btn(smartPreviewOpen ? 'Hide Preview' : 'Smart Preview', {
      kind: 'secondary', size: 'sm', icon: 'eye',
      on: {
        click: () => {
          smartPreviewOpen = !smartPreviewOpen;
          if (!smartPreviewOpen) destroyInlinePreview();
          else syncInlinePreview(rowsNow(), assetsNow(), 'storyboard');
          renderedKey = '';
          update();
        },
      },
    });

    const prodBar = h('div', { class: 'cvf-sb-bar' },
      h('div', { class: 'cvf-sb-bar-l' },
        h('strong', { text: `${all} shot${all === 1 ? '' : 's'} · ${totalSecs}s` }),
        flowToggle,
        btn('Add shot', { kind: 'secondary', size: 'sm', icon: 'plus', on: { click: () => addNewShot() } })),
      h('div', { class: 'cvf-sb-bar-r' },
        spToggleBtn,
        done > 0 ? btn('Export MP4', { kind: 'secondary', size: 'sm', icon: 'film2', on: { click: () => setStage('export') } }) : null,
        genAllBtn));

    let progressStrip = null;
    if (makingAny || (done > 0 && done < all)) {
      const makingSum = rows.reduce((t, x) => t + (x.state === 'done' ? 1 : x.state === 'making' ? Math.min(0.95, (x.j?.progress || 5) / 100) : 0), 0);
      const pct = Math.round(Math.min(100, (all ? makingSum / all : 0) * 100));
      const bar = h('i');
      bar.style.width = `${Math.max(3, pct)}%`;
      progressStrip = h('div', { class: 'cvf-prog' },
        h('div', { class: 'cvf-prog-head' },
          h('strong', { text: makingAny ? `Rendering your film: ${done} of ${all} shots made` : `${done} of ${all} shots ready` }),
          h('span', { class: 'vs-hint', text: 'Most shots take 3 to 15 min · keep open until all shots start' })),
        h('div', { class: 'cvs-bar', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) } }, bar));
    }

    const openShotTheater = (idx) => {
      const readyRows = rows.map((r, i) => ({ r, i })).filter((y) => y.r.state === 'done');
      const start = Math.max(0, readyRows.findIndex((y) => y.i === idx));
      openTheater(readyRows.map((y) => ({
        title: `${y.i + 1}. ${api.titleOf(y.r.n)}`,
        src: videoUrl(y.r.j.id),
        poster: y.r.j.poster ? posterUrl(y.r.j.id) : null,
        ratio: y.r.j.ratio || y.r.n.ratio,
        meta: `${resLabel(y.r.j.res)} · ${clock(y.r.j.seconds)}`,
        job: y.r.j,
      })), start, { onDownload: (it) => it.job && api.download?.(it.job) });
    };

    const list = h('ol', { class: 'cvf-sb-list' }, rows.map((x, i) => {
      const n = x.n;
      const link = continuityOf(doc, rows, i);
      const ratio = RATIOS[x.j?.ratio || n.ratio] || RATIOS['16:9'];
      const cost = shotCost(n);
      const wiredIds = new Set(doc.edges.filter((e) => e.to === n.id && e.port === 'refs').map((e) => e.from));
      const wiredAssets = uploadedAssets.filter((a) => wiredIds.has(a.id));

      // ---- Left visual frame ----
      const frame = h('div', { class: 'cvf-shot-frame', dataset: { state: x.state } });
      frame.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
      if (x.state === 'done') {
        if (x.j.poster) add(frame, h('img', { src: posterUrl(x.j.id), alt: '', loading: 'lazy', decoding: 'async' }));
        const playBtn = h('button', { type: 'button', class: 'cvs-shot-play', attrs: { 'aria-label': `Play Shot ${i + 1} fullscreen` } }, icon('play', { size: 22 }));
        playBtn.addEventListener('click', () => openShotTheater(i));
        frame.addEventListener('click', (e) => { if (e.target !== playBtn) openShotTheater(i); });
        add(frame, playBtn, h('span', { class: 'cvf-frame-tag vs-num', text: `${resLabel(x.j.res)} · ${clock(x.j.seconds)}` }));
      } else if (x.state === 'making') {
        const bar = h('i');
        bar.style.width = `${Math.max(6, x.j.status === 'saving' ? 96 : x.j.progress || 8)}%`;
        add(frame,
          h('span', { class: 'cvs-shot-rec', text: 'REC' }),
          h('span', { class: 'cvf-frame-status', text: x.j?.status === 'queued' ? 'In line…' : x.j?.status === 'saving' ? 'Saving…' : `Rendering${x.j?.progress ? ` ${x.j.progress}%` : '…'}` }),
          h('span', { class: 'cvs-shot-bar' }, bar));
      } else if (x.state === 'failed' || x.state === 'blocked') {
        add(frame, icon('alert', { size: 24 }),
          h('span', { class: 'cvf-frame-err', text: x.state === 'failed' && x.j ? `${failText(x.j.error)} ${creditsText(x.j.cost)} returned.` : (x.blocked || 'Could not start') }));
      } else {
        const refThumbs = wiredAssets.flatMap((a) => (a.ups || []).slice(0, 1).map((u) => api.preview(null, u))).filter(Boolean).slice(0, 3);
        add(frame,
          refThumbs.length ? h('div', { class: 'cvf-frame-refs' }, refThumbs.map((src) => h('img', { src, alt: '' }))) : icon('film2', { size: 26 }),
          h('span', { class: 'cvf-frame-status', text: x.state === 'waiting' ? (link?.kind === 'cut' ? 'Waiting for Shot 1…' : 'Starts next…') : (n.meta?.shotType || `Shot ${i + 1} · ${n.ratio}`) }));
      }

      const mediaActs = [];
      if (n.takes?.length > 1) {
        const cur = Math.min(n.take || 0, n.takes.length - 1);
        const prevT = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Previous take', disabled: cur <= 0 ? true : null }, on: { click: () => { api.change(n.id, { take: cur - 1 }); renderedKey = ''; previewSig = ''; update(); } } }, icon('left', { size: 14 }));
        const nextT = h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Next take', disabled: cur >= n.takes.length - 1 ? true : null }, on: { click: () => { api.change(n.id, { take: cur + 1 }); renderedKey = ''; previewSig = ''; update(); } } }, icon('right', { size: 14 }));
        mediaActs.push(h('div', { class: 'cvf-takes' }, prevT, h('span', { class: 'vs-num', text: `Take ${cur + 1}/${n.takes.length}` }), nextT));
      }
      if (x.state === 'done') {
        const upBtn = x.j.res !== '4k' ? btn('4K', { kind: 'quiet', size: 'sm', icon: 'upscale', on: { click: (e) => upscaleShot4k(n, x.j, e.currentTarget) } }) : null;
        mediaActs.push(h('div', { class: 'cvf-clip-acts' },
          btn('Fullscreen', { kind: 'secondary', size: 'sm', icon: 'fit', on: { click: () => openShotTheater(i) } }),
          btn('Save', { kind: 'quiet', size: 'sm', icon: 'download', on: { click: () => api.download?.(x.j) } }),
          btn('Extend', { kind: 'quiet', size: 'sm', icon: 'extend', on: { click: () => addNewShot({ extendFrom: n.id }) } }),
          upBtn));
      }

      // ---- Right director sheet ----
      const titleIn = h('input', { class: 'vs-input cvf-shot-title-in', attrs: { type: 'text', maxlength: String(BOARD.LABEL), 'aria-label': `Shot ${i + 1} title` } });
      titleIn.value = api.titleOf(n);
      titleIn.addEventListener('change', () => api.change(n.id, { title: titleIn.value.trim().slice(0, BOARD.LABEL) || `Shot ${i + 1}` }));

      const span = modelSpan(n.model, { down });
      const secOpts = secondsAt(n.model, n.res, { down }) || { min: 4, max: 15, steps: null };
      const secsList = secOpts.steps || Array.from({ length: Math.min(30, secOpts.max) - secOpts.min + 1 }, (_, k) => secOpts.min + k);
      const secSel = h('select', { class: 'vs-input cvf-mini-sel', attrs: { 'aria-label': 'Duration' } }, secsList.map((s) => h('option', { value: String(s), text: `${s}s` })));
      secSel.value = String(n.seconds);
      secSel.addEventListener('change', () => { api.change(n.id, { seconds: Number(secSel.value) }, { fit: true }); renderedKey = ''; previewSig = ''; update(); });

      const resSel = h('select', { class: 'vs-input cvf-mini-sel', attrs: { 'aria-label': 'Quality' } }, span.res.map((r) => h('option', { value: r, text: RES[r].label })));
      resSel.value = n.res;
      resSel.addEventListener('change', () => { api.change(n.id, { res: resSel.value }, { fit: true }); renderedKey = ''; update(); });

      const refRow = uploadedAssets.length
        ? h('div', { class: 'cvf-ref-row' },
          h('span', { class: 'cvf-ref-lbl', text: 'Cast & assets:' }),
          ...uploadedAssets.map((a) => {
            const on = wiredIds.has(a.id);
            const chip = h('button', { type: 'button', class: 'cvf-ref-chip', attrs: { 'aria-pressed': String(on) } },
              icon(on ? 'check' : 'plus', { size: 12 }), h('span', { text: `@${a.name}` }));
            chip.addEventListener('click', () => {
              api.pushUndo(api.snapshot());
              setShotAsset(doc, n.id, a.id, !on);
              api.dirty();
              api.refreshShots?.();
              renderedKey = '';
              previewSig = '';
              update();
            });
            return chip;
          }))
        : h('div', { class: 'cvf-ref-row' },
          h('button', { type: 'button', class: 'vs-link-btn', text: '+ Upload cast, scene or prop photo in Step 2', on: { click: () => setStage('assets') } }));

      const dialIn = h('input', { class: 'vs-input cvf-cue-in', attrs: { type: 'text', maxlength: '200', placeholder: 'Optional dialogue line…', 'aria-label': 'Dialogue' } });
      dialIn.value = n.meta?.dialogue || '';
      dialIn.addEventListener('input', () => api.change(n.id, { meta: { ...(n.meta || {}), dialogue: dialIn.value } }, { typing: true }));

      const audIn = h('input', { class: 'vs-input cvf-cue-in', attrs: { type: 'text', maxlength: '220', placeholder: 'Sound effects & music mood…', 'aria-label': 'Sound' } });
      audIn.value = n.meta?.audio || '';
      audIn.addEventListener('input', () => api.change(n.id, { meta: { ...(n.meta || {}), audio: audIn.value } }, { typing: true }));

      const promptTa = h('textarea', { class: 'vs-input cvs-sb-prompt', dataset: { shot: n.id }, attrs: { rows: '3', maxlength: String(PROMPT.MAX), 'aria-label': `Shot ${i + 1} prompt` } });
      promptTa.value = n.prompt || '';
      promptTa.addEventListener('input', () => api.change(n.id, { prompt: promptTa.value }, { typing: true }));
      autoGrow(promptTa, 84);

      const refineAiBtn = btn('Refine with AI', {
        kind: 'quiet', size: 'sm', icon: 'wand',
        on: { click: () => openDirectorWith(`Shot ${i + 1} (${api.titleOf(n)}): `) },
      });

      const genBtn = btn(
        x.state === 'making' ? 'Rendering…'
          : x.state === 'waiting' ? 'Queued…'
            : x.state === 'done' ? `Retake${cost ? ` · ${creditsText(cost)}` : ''}`
              : x.state === 'failed' || x.state === 'blocked' ? `Retry${cost ? ` · ${creditsText(cost)}` : ''}`
                : `Generate${cost ? ` · ${creditsText(cost)}` : ''}`,
        { kind: x.state === 'done' ? 'secondary' : 'primary', size: 'sm', icon: x.state === 'done' || x.state === 'failed' ? 'refresh' : 'sparkle' },
      );
      genBtn.disabled = x.state === 'making' || x.state === 'waiting' || x.state === 'loading';
      genBtn.addEventListener('click', () => {
        if (x.state === 'failed' || x.state === 'blocked') {
          const tail = rows.slice(i).filter((y) => !['done', 'making', 'loading'].includes(y.state)).map((y) => y.n.id);
          api.queueShots(tail.length ? tail : [n.id]);
          return;
        }
        api.generate(n.id, genBtn);
      });

      const scoreVal = n.meta?.score;
      const scoreTier = scoreVal >= 8 ? 'high' : scoreVal >= 6 ? 'mid' : 'low';
      return h('li', { class: 'cvf-shot-card', dataset: { state: x.state } },
        h('div', { class: 'cvf-shot-media' }, frame, ...mediaActs),
        h('div', { class: 'cvf-shot-body' },
          h('div', { class: 'cvf-shot-head' },
            h('span', { class: 'vs-num cvs-shot-n', text: `${i + 1}` }),
            titleIn,
            scoreVal ? h('span', { class: 'cvf-score-pill vs-num', dataset: { tier: scoreTier }, text: `Score ${scoreVal}/10` }) : null,
            n.meta?.shotType ? h('span', { class: 'cvs-sb-pill', text: n.meta.shotType }) : null,
            link ? h('span', { class: 'cvs-sb-pill cvs-sb-pill-link', dataset: { kind: link.kind }, text: link.text }) : null,
            h('div', { class: 'cvf-shot-tools' },
              secSel, resSel,
              h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move up', title: 'Move up', disabled: i === 0 ? true : null }, on: { click: () => moveShot(i, -1) } }, icon('left', { size: 14 })),
              h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move down', title: 'Move down', disabled: i === rows.length - 1 ? true : null }, on: { click: () => moveShot(i, 1) } }, icon('right', { size: 14 })),
              h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Delete shot', title: 'Delete shot', disabled: rows.length <= 1 ? true : null }, on: { click: () => { api.removeNodes([n.id]); renderedKey = ''; previewSig = ''; update(); } } }, icon('trash', { size: 14 })))),
          refRow,
          promptTa,
          n.meta?.critique ? h('p', { class: 'cvf-critique' }, icon('wand', { size: 13 }), h('span', { text: n.meta.critique })) : null,
          h('div', { class: 'cvf-cue-grid' },
            h('label', { class: 'cvf-cue-box' }, h('span', { text: 'Dialogue' }), dialIn),
            h('label', { class: 'cvf-cue-box' }, h('span', { text: 'Sound' }), audIn)),
          n.meta?.endsOn ? h('p', { class: 'cvs-sb-end' }, h('strong', { text: 'Ends on: ' }), h('span', { text: n.meta.endsOn })) : null,
          h('div', { class: 'cvf-shot-foot' },
            h('span', { class: 'vs-hint vs-num', text: cost ? `${usd(cost)} · ${MODELS[n.model]?.short || ''}` : '' }),
            h('div', { class: 'vs-actions' }, refineAiBtn, genBtn))));
    }));

    const foot = h('div', { class: 'cvf-stage-foot' },
      btn('Back to Cast & Assets', { kind: 'quiet', icon: 'left', on: { click: () => setStage('assets') } }),
      h('div', { class: 'vs-actions' },
        btn('Add shot', { kind: 'secondary', icon: 'plus', on: { click: () => addNewShot() } }),
        btn('Next: Smart Preview & Export', { kind: done === all && all > 0 ? 'primary' : 'secondary', size: 'lg', icon: 'right', on: { click: () => setStage('export') } })));

    put(stageBody, prodBar, skillBar, directorNotesBanner(f), progressStrip, list, foot);
    document.title = makingAny ? `(${done}/${all}) Rendering… · ${api.title()} · Film Studio` : `Storyboard · ${api.title()} · Film Studio`;
  }

  // ---------- Stage 4: Smart Preview, Timeline & 1-Click Free MP4 Export ----------
  async function joinFilm(rows) {
    if (joining) return;
    const ids = rows.map((x) => x.j.id);
    const key = filmKey(ids);
    joining = { p: 4, words: 'Joining your shots into one MP4…' };
    renderedKey = '';
    update();
    const r = await joinShots(ctx, ids, (p, words) => {
      if (joining) { joining.p = p; joining.words = words === 'Reading your shots…' ? 'Joining your shots into one MP4…' : words; renderedKey = ''; update(); }
    });
    if (!r.ok) { joining = { p: 0, error: errorText(r.data) }; api.setFilm({ auto: false }); renderedKey = ''; update(); return; }
    looked.set(r.id, { id: r.id, status: 'done', ...r.join });
    joining = null;
    api.setFilm({ join: r.id, key, auto: false, stage: 'export' });
    renderedKey = '';
    update();
    toast('Your film MP4 is ready!', 'good');
    if (document.hidden) document.title = '✓ Film ready · AGI Studio';
  }

  function drawExportStage(rows, assets, joinedFilm, joinedId) {
    destroyInlinePreview();
    destroyStagePreview();
    const all = rows.length;
    const doneRows = rows.filter((x) => x.state === 'done');
    const allDone = doneRows.length === all && all > 0;
    const ratio = RATIOS[rows[0]?.j?.ratio || rows[0]?.n.ratio] || RATIOS['16:9'];
    const totalSecs = rows.reduce((t, x) => t + (Number(x.j?.seconds || x.n.seconds) || 5), 0);

    const cinemaBox = h('section', { class: 'cvf-cinema' });
    const tlRefs = new Map();

    if (joinedId && looked.get(joinedId) === 'looking') {
      put(cinemaBox, h('p', { class: 'vs-lead', text: 'Opening your joined film…' }));
    } else if (joinedFilm) {
      const v = h('video', {
        class: 'cvs-player', src: joinUrl(joinedFilm.id),
        poster: doneRows[0]?.j?.poster ? posterUrl(doneRows[0].j.id) : undefined,
        controls: true, playsInline: true, preload: 'metadata', attrs: { 'aria-label': api.title() },
      });
      v.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
      const dl = btn('Download MP4', { kind: 'primary', size: 'lg', icon: 'download' });
      dl.addEventListener('click', () => busy(dl, 'Downloading…', async () => { try { await saveJoin(joinedFilm.id, joinedFilm, api.title()); } catch { toast('The download stopped. Try again.', 'bad'); } }));
      put(cinemaBox,
        h('div', { class: 'cvf-cinema-head' },
          h('div', {},
            h('span', { class: 'cvf-kicker', text: `Final MP4 · ${all} shots · ${clock(totalSecs)}` }),
            h('h1', { class: 'cvs-title', text: api.title(), attrs: { tabindex: '-1' } })),
          h('div', { class: 'vs-actions' },
            dl,
            btn('Fullscreen', { kind: 'secondary', size: 'lg', icon: 'fit', on: { click: () => goFullscreen(v) } }))),
        h('div', { class: 'cvs-player-box' }, v),
        h('div', { class: 'vs-actions cvs-acts' },
          btn('Make another film', { kind: 'secondary', icon: 'sparkle', on: { click: () => ctx.nav(ctx.href('/film')) } }),
          btn('Back to Storyboard', { kind: 'quiet', icon: 'left', on: { click: () => setStage('storyboard') } }),
          btn('Open in Node Canvas', { kind: 'quiet', icon: 'canvas', on: { click: () => api.setMode('pro') } })));
    } else {
      const spHost = h('div', { class: 'cvf-sp-stage-wrap' });
      const joinAct = joining
        ? null
        : allDone
          ? btn('Join & Export One MP4 (Free)', { kind: 'primary', size: 'lg', icon: 'film2', on: { click: () => joinFilm(rowsNow()) } })
          : btn(doneRows.length ? `Render remaining ${all - doneRows.length} shot${all - doneRows.length === 1 ? '' : 's'}` : 'Render shots in Storyboard', { kind: 'primary', size: 'lg', icon: 'sparkle', on: { click: () => setStage('storyboard') } });

      let joinProg = null;
      if (joining) {
        const bar = h('i');
        bar.style.width = `${Math.max(4, joining.p || 4)}%`;
        joinProg = h('div', { class: 'cvf-prog' },
          h('div', { class: 'cvf-prog-head' },
            h('strong', { text: joining.error ? 'Could not join MP4' : (joining.words || 'Joining MP4…') }),
            joining.error ? btn('Retry join', { kind: 'primary', size: 'sm', icon: 'refresh', on: { click: () => { joining = null; joinFilm(rowsNow()); } } }) : null),
          joining.error ? h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: joining.error }) : h('div', { class: 'cvs-bar' }, bar));
      }

      put(cinemaBox,
        h('div', { class: 'cvf-cinema-head' },
          h('div', {},
            h('span', { class: 'cvf-kicker', text: `Smart Preview · ${doneRows.length}/${all} shots rendered · ${clock(totalSecs)}` }),
            h('h1', { class: 'cvs-title', text: api.title(), attrs: { tabindex: '-1' } })),
          h('div', { class: 'vs-actions' }, joinAct)),
        joinProg,
        spHost);

      stagePreview = mountSmartPreview(spHost, {
        api,
        rows,
        assets,
        compact: false,
        onJumpShot: (idx) => {
          for (const [k, el] of tlRefs) el.dataset.playing = k === idx ? '1' : '0';
        },
        onRefineShot: (idx, node) => openDirectorWith(`Shot ${idx + 1} (${api.titleOf(node)}): `),
      });
    }

    // ---- Interactive Visual Filmstrip Timeline ----
    const strip = h('ol', { class: 'cvf-tl-strip' }, rows.map((x, i) => {
      const pic = h('div', { class: 'cvf-tl-pic', dataset: { state: x.state } });
      if (x.state === 'done' && x.j.poster) add(pic, h('img', { src: posterUrl(x.j.id), alt: '', loading: 'lazy' }));
      else add(pic, icon(x.state === 'done' ? 'play' : x.state === 'making' ? 'clock' : 'film2', { size: 18 }));
      const li = h('li', {
        class: 'cvf-tl-item',
        dataset: { node: x.n.id, state: x.state, playing: i === 0 && !joinedFilm ? '1' : '0' },
      },
        pic,
        h('div', { class: 'cvf-tl-meta' },
          h('strong', {}, h('span', { class: 'vs-num cvs-shot-n', text: `${i + 1}` }), h('span', { text: api.titleOf(x.n) })),
          h('small', { text: x.state === 'done' ? `${resLabel(x.j.res)} · ${clock(x.j.seconds)}` : x.state === 'making' ? 'Rendering…' : `Animatic · ${x.n.seconds || 5}s` })),
        h('div', { class: 'cvf-tl-acts' },
          h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move left', disabled: i === 0 ? true : null }, on: { click: (e) => { e.stopPropagation(); moveShot(i, -1); } } }, icon('left', { size: 13 })),
          h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Move right', disabled: i === rows.length - 1 ? true : null }, on: { click: (e) => { e.stopPropagation(); moveShot(i, 1); } } }, icon('right', { size: 13 }))));
      tlRefs.set(i, li);
      if (stagePreview) li.addEventListener('click', () => stagePreview.jump(i, true));
      return li;
    }));

    const tlCard = h('section', { class: 'cvf-card' },
      h('div', { class: 'cvf-card-head' },
        h('div', {},
          h('h2', { class: 'cvf-h2', text: 'Film timeline' }),
          h('p', { class: 'vs-hint', text: 'Click any shot to jump Smart Preview directly there, or reorder with arrows before exporting one MP4.' }))),
      strip);

    put(stageBody, cinemaBox, tlCard);
    document.title = joinedFilm ? `${api.title()} · Film Studio` : `Smart Preview · ${api.title()} · Film Studio`;
  }

  // ---------- Main update loop ----------
  let release = null;
  function update() {
    const doc = api.doc();
    const rows = rowsNow();
    const assets = assetsNow();
    const showForm = !rows.length;
    formBox.hidden = !showForm;
    studioBox.hidden = showForm;

    const busyNow = rows.some((x) => x.state === 'waiting' || x.state === 'making');
    if (busyNow && !release) release = ctx.keepAwake?.() || null;
    if (!busyNow && release) { release(); release = null; }

    if (showForm) {
      destroyInlinePreview();
      destroyStagePreview();
      ensureComposer();
      document.title = 'Film Studio · AGI Studio';
      return;
    }

    syncSplitLayout();
    if (directorOpen) ensureDirector();
    director?.update();

    const f = doc.film || null;
    const loading = rows.some((x) => x.state === 'loading');
    const fresh = rows.filter((x) => x.state === 'new');
    if (!resumed && !loading && api.jobsReady?.() !== false && f?.auto && Date.now() - f.at < RESUME_MS && fresh.length) {
      resumed = true;
      api.queueShots(fresh.map((x) => x.n.id), { quiet: true });
      return;
    }

    const doneAll = rows.length > 0 && rows.every((x) => x.state === 'done');
    const key = doneAll ? filmKey(rows.map((x) => x.j?.id || '')) : '';
    const joinedId = doneAll && f?.join && f.key === key ? f.join : null;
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
      api.setFilm({ stage: 'export' });
      joinFilm(rows);
      return;
    }

    const stage = currentStage(rows);
    drawStepper(stage, rows, assets, joinedFilm);
    syncInlinePreview(rows, assets, stage);

    const nextKey = JSON.stringify([
      stage, api.title(), f?.flow, f?.style, f?.customStyle, f?.skill, f?.notes, smartPreviewOpen,
      joinedId, joinedFilm?.id, looked.get(joinedId) === 'looking',
      joining?.p, joining?.words, joining?.error,
      assets.map((a) => [a.id, a.name, a.role, a.ups, (api.localPics?.(a.id) || []).length]),
      rows.map((x) => [x.n.id, x.n.title, x.n.model, x.n.res, x.n.seconds, x.n.ratio, x.n.tool, x.n.take, x.n.takes?.length, x.state, x.blocked, x.j?.progress, x.j?.poster, x.n.meta?.score, x.n.meta?.critique, x.n.prompt?.slice(0, 40)]),
      doc.edges.length,
    ]);
    if (nextKey === renderedKey) return;
    const activeEl = document.activeElement;
    if (renderedKey && activeEl && stageBody.contains(activeEl) && (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT') && nextKey.startsWith(JSON.stringify([stage]).slice(0, -1))) {
      return;
    }
    renderedKey = nextKey;

    if (stage === 'script') drawScriptStage(rows);
    else if (stage === 'assets') drawAssetsStage(rows, assets);
    else if (stage === 'storyboard') drawStoryboardStage(rows, assets);
    else drawExportStage(rows, assets, joinedFilm, joinedId);
  }

  return {
    update,
    paste(files) { if (!formBox.hidden && comp) comp.paste(files); },
    destroy() { release?.(); stopUp?.(); destroyInlinePreview(); destroyStagePreview(); comp?.destroy(); },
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
