// Open Character Kit (kit.html): 4K canonical reference viewer (<dialog> + showModal),
// 1-click hex swatch copier, multi-model prompt cookbook tabs, agent SKILL.md + MCP config,
// 1-click Cast AGI-1 Studio CTA banner, Canon Always/Never cards, and Creator/Holder tiers.
// Strict CSP: zero inline scripts, zero inline style attributes, zero .style mutations.
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/layout.css';
import '../styles/sections.css';
import '../styles/footer.css';
import '../styles/diary.css';      // (the short safety paragraph above the bottom bar)
import '../styles/pop.css';        // Pop mode: the bold look, only while it's switched on
import '../styles/kit.css';
import { startTheme } from '../theme.js';
import { startMenu } from '../menu.js';
import {
  PALETTE,
  ASSET_FILTERS,
  KIT_ASSETS,
  CANON_RULES,
  PROMPT_RECIPES,
  AGENT_SNIPPETS,
  HOLDER_TIERS,
} from './data.js';
import { AGI1_STUDIO_PRESET, studioCastUrl } from './studio-preset.js';

const ICON = {
  down: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cross: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14.5 5-7 7 7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9.5 5 7 7-7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5M11 8.2v5.6M8.2 11h5.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5c.6 4.2 2.3 6.4 6.5 7.3-4.2.9-5.9 3.1-6.5 7.7-.6-4.6-2.3-6.8-6.5-7.7 4.2-.9 5.9-3.1 6.5-7.3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M18.6 3.8v3M17.1 5.3h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

const el = (tag, cls, attrs = {}) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null && v !== false) {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  return node;
};

let activeAssetFilter = 'all';
let viewerItems = [...KIT_ASSETS];
let viewerIndex = 0;
let activeRecipeId = PROMPT_RECIPES[0].id;
let activeAgentTab = 'skill';

// Modal elements populated by buildViewer()
let dlg, stage, badgeEl, titleEl, noteEl, metaEl, countEl, copyUrlBtn, dlBtn, prevBtn, nextBtn;

startTheme();
startMenu();
start();

function start() {
  buildStudioBanner();
  buildAssetSection();
  buildPaletteSection();
  buildCookbookSection();
  buildAgentSection();
  buildCanonSection();
  buildTiersSection();
  buildViewer();
  updateCounts();
}

function updateCounts() {
  const set = (key, val) => {
    for (const node of document.querySelectorAll(`[data-kt-count="${key}"]`)) {
      node.textContent = String(val);
    }
  };
  set('assets', KIT_ASSETS.length);
  set('models', PROMPT_RECIPES.length);
  set('swatches', PALETTE.length);
}

// ---------- 1-Click Cast in AGI Studio CTA banner ----------

function buildStudioBanner() {
  const root = document.querySelector('[data-kt-studio]');
  if (!root) return;

  const card = el('div', 'kt-studio-card');

  const copyCol = el('div', 'kt-studio-copy');
  const pill = el('p', 'kt-studio-pill');
  pill.innerHTML = `${ICON.spark}<span>1-Click Character Casting · Built into AGI Studio</span>`;
  const h2 = el('h2', 'kt-studio-title', { id: 'kt-studio-heading' });
  h2.textContent = 'Cast AGI-1 in one click';
  const desc = el('p', 'kt-studio-desc');
  desc.textContent = 'Skip uploading turnarounds by hand. Open AGI Studio Create or Canvas with AGI-1\'s canonical 4K sheets, hex palette, and default prompt pre-wired so you can direct immediately.';

  const actions = el('div', 'kt-studio-acts');
  const createLink = el('a', 'kt-btn kt-btn-lime', { href: studioCastUrl('create') });
  createLink.innerHTML = `<span>Cast in Studio Create</span><span class="kt-arrow" aria-hidden="true">→</span>`;
  const canvasLink = el('a', 'kt-btn kt-btn-ink', { href: studioCastUrl('canvas') });
  canvasLink.innerHTML = `<span>Cast in Studio Canvas</span><span class="kt-arrow" aria-hidden="true">→</span>`;
  const copyPresetBtn = el('button', 'kt-btn kt-btn-ghost', { type: 'button' });
  copyPresetBtn.innerHTML = `${ICON.copy}<span>Copy starter prompt</span>`;
  copyPresetBtn.addEventListener('click', () => copyText(AGI1_STUDIO_PRESET.defaultPrompt, 'AGI-1 Studio prompt copied', copyPresetBtn));
  actions.append(createLink, canvasLink, copyPresetBtn);

  copyCol.append(pill, h2, desc, actions);

  const previewCol = el('div', 'kt-studio-preview', { 'aria-label': 'Pre-loaded canonical references' });
  const stack = el('div', 'kt-studio-thumbs');
  for (const ref of AGI1_STUDIO_PRESET.references.slice(0, 4)) {
    const tile = el('figure', 'kt-studio-thumb');
    const img = el('img', 'kt-studio-img', {
      src: ref.src,
      alt: `${AGI1_STUDIO_PRESET.name} ${ref.label}`,
      loading: 'lazy',
      decoding: 'async',
    });
    const cap = el('figcaption', 'kt-studio-cap');
    cap.textContent = ref.label;
    tile.append(img, cap);
    stack.append(tile);
  }
  const metaLine = el('p', 'kt-studio-meta');
  metaLine.textContent = `Preset ?cast=agi1 · ${AGI1_STUDIO_PRESET.references.length} refs · ${AGI1_STUDIO_PRESET.outfits.length} canonical outfits · ${AGI1_STUDIO_PRESET.audio.anthem} anthem ready`;
  previewCol.append(stack, metaLine);

  card.append(copyCol, previewCol);
  root.replaceChildren(card);
}

// ---------- Canonical Assets Grid + Filter Pills ----------

function buildAssetSection() {
  const tabsRoot = document.querySelector('[data-kt-asset-tabs]');
  const gridRoot = document.querySelector('[data-kt-assets]');
  if (!tabsRoot || !gridRoot) return;

  for (const f of ASSET_FILTERS) {
    const count = f.key === 'all' ? KIT_ASSETS.length : KIT_ASSETS.filter((a) => a.category === f.key).length;
    const btn = el('button', 'kt-tab', {
      type: 'button',
      role: 'tab',
      id: `kt-asset-tab-${f.key}`,
      'data-filter': f.key,
      'aria-selected': f.key === activeAssetFilter ? 'true' : 'false',
      tabindex: f.key === activeAssetFilter ? '0' : '-1',
      title: `${count} ${f.label.toLowerCase()}`,
    });
    btn.textContent = `${f.label} (${count})`;
    btn.addEventListener('click', () => selectAssetFilter(f.key));
    tabsRoot.append(btn);
  }

  tabsRoot.addEventListener('keydown', (e) => {
    const keys = ASSET_FILTERS.map((f) => f.key);
    const i = keys.indexOf(activeAssetFilter);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const nextKey = keys[(to + keys.length) % keys.length];
    selectAssetFilter(nextKey);
    document.getElementById(`kt-asset-tab-${nextKey}`)?.focus();
  });

  const list = el('ul', 'kt-grid', { role: 'list' });
  for (const asset of KIT_ASSETS) {
    list.append(makeAssetCard(asset));
  }
  gridRoot.replaceChildren(list);
  selectAssetFilter('all');
}

function selectAssetFilter(key) {
  activeAssetFilter = key;
  for (const tab of document.querySelectorAll('[data-kt-asset-tabs] .kt-tab')) {
    const on = tab.dataset.filter === key;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
    tab.tabIndex = on ? 0 : -1;
  }
  const panel = document.querySelector('[data-kt-assets]');
  panel?.setAttribute('aria-labelledby', `kt-asset-tab-${key}`);
  for (const card of document.querySelectorAll('.kt-card')) {
    card.hidden = key !== 'all' && card.dataset.category !== key;
  }
}

function makeAssetCard(asset) {
  const li = el('li', 'kt-card', { 'data-id': asset.id, 'data-category': asset.category });

  const openBtn = el('button', `kt-open kt-open-${asset.aspect}`, {
    type: 'button',
    'aria-label': `Preview ${asset.title}`,
  });
  const img = el('img', `kt-thumb kt-thumb-${asset.aspect}`, {
    src: asset.src,
    alt: `${asset.title}: ${asset.note}`,
    loading: 'lazy',
    decoding: 'async',
    width: asset.w,
    height: asset.h,
  });
  const badge = el('span', 'kt-tag');
  badge.textContent = asset.badge;
  const fmt = el('span', 'kt-fmt');
  fmt.textContent = asset.format;
  const zoom = el('span', 'kt-zoom', { 'aria-hidden': 'true' });
  zoom.innerHTML = ICON.zoom;
  openBtn.append(img, badge, fmt, zoom);
  openBtn.addEventListener('click', () => openViewer(asset));

  const body = el('div', 'kt-body');
  const words = el('div', 'kt-words');
  const name = el('h3', 'kt-name');
  name.textContent = asset.title;
  const note = el('p', 'kt-note');
  note.textContent = asset.note;
  words.append(name, note);

  const dl = el('a', 'kt-dl', {
    href: asset.src,
    download: asset.downloadName,
    'aria-label': `Download ${asset.title}`,
    title: `Download ${asset.downloadName}`,
  });
  dl.innerHTML = ICON.down;

  body.append(words, dl);
  li.append(openBtn, body);
  return li;
}

// ---------- Native <dialog> Modal Preview Viewer ----------

function buildViewer() {
  dlg = el('dialog', 'kt-viewer', { 'aria-labelledby': 'kt-v-title' });
  const wrap = el('div', 'kt-v-in');
  stage = el('div', 'kt-v-stage');

  prevBtn = el('button', 'kt-v-nav kt-v-prev', { type: 'button', 'aria-label': 'Previous asset' });
  prevBtn.innerHTML = ICON.prev;
  nextBtn = el('button', 'kt-v-nav kt-v-next', { type: 'button', 'aria-label': 'Next asset' });
  nextBtn.innerHTML = ICON.next;
  const closeBtn = el('button', 'kt-v-btn kt-v-round kt-v-close', { type: 'button', 'aria-label': 'Close preview' });
  closeBtn.innerHTML = ICON.close;

  const bar = el('div', 'kt-v-bar');
  const words = el('div', 'kt-v-words');
  badgeEl = el('p', 'kt-v-kind');
  titleEl = el('h2', 'kt-v-title', { id: 'kt-v-title' });
  noteEl = el('p', 'kt-v-note');
  metaEl = el('p', 'kt-v-meta');
  words.append(badgeEl, titleEl, noteEl, metaEl);

  const acts = el('div', 'kt-v-acts');
  countEl = el('span', 'kt-v-count');
  copyUrlBtn = el('button', 'kt-v-btn', { type: 'button', title: 'Copy direct image URL' });
  copyUrlBtn.innerHTML = `${ICON.link}<span>Copy URL</span>`;
  dlBtn = el('a', 'kt-v-btn kt-v-main', { title: 'Download original file' });
  dlBtn.innerHTML = `${ICON.down}<span>Download</span>`;
  acts.append(countEl, copyUrlBtn, dlBtn);

  bar.append(words, acts);
  wrap.append(stage, bar);
  dlg.append(closeBtn, wrap);
  document.body.append(dlg);

  closeBtn.addEventListener('click', () => dlg.close());
  prevBtn.addEventListener('click', () => stepViewer(-1));
  nextBtn.addEventListener('click', () => stepViewer(1));
  copyUrlBtn.addEventListener('click', () => {
    const item = viewerItems[viewerIndex];
    if (!item) return;
    copyText(`${location.origin}${item.src}`, 'Direct asset URL copied', copyUrlBtn);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', clearViewerStage);
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1); }
  });

  let x0 = null;
  stage.addEventListener('touchstart', (e) => { x0 = e.touches[0]?.clientX ?? null; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? x0) - x0;
    x0 = null;
    if (Math.abs(dx) > 60) stepViewer(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function openViewer(asset) {
  viewerItems = activeAssetFilter === 'all'
    ? [...KIT_ASSETS]
    : KIT_ASSETS.filter((a) => a.category === activeAssetFilter);
  viewerIndex = Math.max(0, viewerItems.findIndex((a) => a.id === asset.id));
  renderViewer();
  if (!dlg.open) dlg.showModal();
}

function stepViewer(delta) {
  if (viewerItems.length < 2) return;
  viewerIndex = (viewerIndex + delta + viewerItems.length) % viewerItems.length;
  renderViewer();
}

function clearViewerStage() {
  for (const node of [...stage.children]) {
    if (node !== prevBtn && node !== nextBtn) node.remove();
  }
}

function renderViewer() {
  const item = viewerItems[viewerIndex];
  if (!item) return;
  clearViewerStage();

  const img = el('img', 'kt-v-media', {
    src: item.src,
    alt: `${item.title}: ${item.note}`,
    width: item.w,
    height: item.h,
    decoding: 'async',
  });
  stage.append(prevBtn, img, nextBtn);

  prevBtn.hidden = nextBtn.hidden = viewerItems.length < 2;
  badgeEl.textContent = `${item.badge} · ${item.format}`;
  titleEl.textContent = item.title;
  noteEl.textContent = item.note;
  metaEl.textContent = item.src;
  countEl.textContent = `${viewerIndex + 1} / ${viewerItems.length}`;
  dlBtn.href = item.src;
  dlBtn.setAttribute('download', item.downloadName);
  dlBtn.setAttribute('aria-label', `Download ${item.title}`);

  const next = viewerItems[(viewerIndex + 1) % viewerItems.length];
  if (next) { const pre = new Image(); pre.src = next.src; }
}

// ---------- 1-Click Hex Swatch Copy ----------

function buildPaletteSection() {
  const root = document.querySelector('[data-kt-palette]');
  if (!root) return;

  const list = el('ul', 'kt-palette-grid', { role: 'list' });
  for (const sw of PALETTE) {
    const li = el('li', 'kt-swatch-item');
    const btn = el('button', 'kt-swatch', {
      type: 'button',
      'aria-label': `Copy ${sw.name} hex code ${sw.hex}`,
    });

    const chip = el('div', 'kt-swatch-chip', { 'data-swatch': sw.slug });
    const hexTag = el('span', 'kt-swatch-hex');
    hexTag.textContent = sw.hex;
    const copyHint = el('span', 'kt-swatch-pill');
    copyHint.textContent = 'Click to copy';
    chip.append(hexTag, copyHint);

    const meta = el('div', 'kt-swatch-body');
    const name = el('h3', 'kt-swatch-name');
    name.textContent = sw.name;
    const role = el('p', 'kt-swatch-role');
    role.textContent = sw.role;
    const usage = el('p', 'kt-swatch-usage');
    usage.textContent = sw.usage;
    meta.append(name, role, usage);

    btn.append(chip, meta);
    btn.addEventListener('click', () => {
      copyText(sw.hex, `Copied ${sw.hex} (${sw.name})`, btn, copyHint, 'Copied!');
    });

    li.append(btn);
    list.append(li);
  }

  const foot = el('div', 'kt-palette-foot');
  const allBtn = el('button', 'kt-btn kt-btn-ghost', { type: 'button' });
  allBtn.innerHTML = `${ICON.copy}<span>Copy full palette CSS variables</span>`;
  allBtn.addEventListener('click', () => {
    const block = PALETTE.map((s) => `--agi1-${s.slug}: ${s.hex}; /* ${s.name} */`).join('\n');
    copyText(block, 'Copied all 6 palette hex variables', allBtn);
  });
  foot.append(allBtn);

  root.replaceChildren(list, foot);
}

// ---------- Interactive Model Prompt Cookbook ----------

function buildCookbookSection() {
  const root = document.querySelector('[data-kt-cookbook]');
  if (!root) return;

  const bar = el('div', 'kt-tabs', { role: 'tablist', 'aria-label': 'AI generation models' });
  for (const r of PROMPT_RECIPES) {
    const tab = el('button', 'kt-tab', {
      type: 'button',
      role: 'tab',
      id: `kt-recipe-tab-${r.id}`,
      'data-recipe': r.id,
      'aria-selected': r.id === activeRecipeId ? 'true' : 'false',
      tabindex: r.id === activeRecipeId ? '0' : '-1',
    });
    tab.textContent = r.label;
    tab.addEventListener('click', () => selectRecipe(r.id));
    bar.append(tab);
  }

  bar.addEventListener('keydown', (e) => {
    const ids = PROMPT_RECIPES.map((r) => r.id);
    const i = ids.indexOf(activeRecipeId);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const nextId = ids[(to + ids.length) % ids.length];
    selectRecipe(nextId);
    document.getElementById(`kt-recipe-tab-${nextId}`)?.focus();
  });

  const panel = el('div', 'kt-recipe-panel', {
    role: 'tabpanel',
    'data-kt-recipe-panel': '',
    'aria-labelledby': `kt-recipe-tab-${activeRecipeId}`,
  });

  root.replaceChildren(bar, panel);
  renderRecipePanel();
}

function selectRecipe(id) {
  activeRecipeId = id;
  for (const tab of document.querySelectorAll('[data-kt-cookbook] .kt-tab')) {
    const on = tab.dataset.recipe === id;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
    tab.tabIndex = on ? 0 : -1;
  }
  const panel = document.querySelector('[data-kt-recipe-panel]');
  panel?.setAttribute('aria-labelledby', `kt-recipe-tab-${id}`);
  renderRecipePanel();
}

function renderRecipePanel() {
  const panel = document.querySelector('[data-kt-recipe-panel]');
  const recipe = PROMPT_RECIPES.find((r) => r.id === activeRecipeId) || PROMPT_RECIPES[0];
  if (!panel || !recipe) return;

  const head = el('div', 'kt-recipe-head');
  const titleWrap = el('div', 'kt-recipe-title-wrap');
  const tag = el('span', 'kt-recipe-tag');
  tag.textContent = recipe.tag;
  const h3 = el('h3', 'kt-recipe-title');
  h3.textContent = recipe.label;
  const best = el('p', 'kt-recipe-best');
  best.textContent = recipe.bestFor;
  titleWrap.append(tag, h3, best);

  const acts = el('div', 'kt-recipe-acts');
  const copyBtn = el('button', 'kt-btn kt-btn-lime', { type: 'button' });
  copyBtn.innerHTML = `${ICON.copy}<span>Copy prompt</span>`;
  copyBtn.addEventListener('click', () => copyText(recipe.prompt, `${recipe.label} prompt copied`, copyBtn));
  const castLink = el('a', 'kt-btn kt-btn-ghost', { href: studioCastUrl('create') });
  castLink.textContent = 'Cast in Studio →';
  acts.append(copyBtn, castLink);
  head.append(titleWrap, acts);

  const meta = el('div', 'kt-recipe-meta');
  const refsWrap = el('div', 'kt-recipe-chips');
  const refsLabel = el('span', 'kt-recipe-label');
  refsLabel.textContent = 'Refs:';
  refsWrap.append(refsLabel);
  for (const ref of recipe.refs) {
    const chip = el('span', 'kt-chip');
    chip.textContent = ref;
    refsWrap.append(chip);
  }
  const settingsEl = el('p', 'kt-recipe-settings');
  settingsEl.textContent = recipe.settings;
  meta.append(refsWrap, settingsEl);

  const pre = el('pre', 'kt-code');
  const code = el('code', 'kt-code-in');
  code.textContent = recipe.prompt;
  pre.append(code);

  const note = el('p', 'kt-recipe-note');
  note.textContent = `Pro tip: ${recipe.notes}`;

  panel.replaceChildren(head, meta, pre, note);
}

// ---------- Agent SKILL.md & MCP Copy Block ----------

function buildAgentSection() {
  const root = document.querySelector('[data-kt-agent]');
  if (!root) return;

  const tabs = [
    { key: 'skill', label: 'SKILL.md', file: 'SKILL.md', desc: 'Drop into Antigravity, Claude, Codex, or Cursor so any agent knows AGI-1\'s canon, hex codes, refs & safety rules.' },
    { key: 'mcp', label: 'MCP Config JSON', file: 'agi1-kit-mcp.json', desc: 'Portable MCP config exposing canonical 4K reference URLs, contract truth & 1-click AGI Studio cast links.' },
  ];

  const bar = el('div', 'kt-tabs', { role: 'tablist', 'aria-label': 'Agent integration snippets' });
  for (const t of tabs) {
    const btn = el('button', 'kt-tab', {
      type: 'button',
      role: 'tab',
      id: `kt-agent-tab-${t.key}`,
      'data-agent': t.key,
      'aria-selected': t.key === activeAgentTab ? 'true' : 'false',
      tabindex: t.key === activeAgentTab ? '0' : '-1',
    });
    btn.textContent = t.label;
    btn.addEventListener('click', () => selectAgentTab(t.key, tabs));
    bar.append(btn);
  }

  bar.addEventListener('keydown', (e) => {
    const keys = tabs.map((t) => t.key);
    const i = keys.indexOf(activeAgentTab);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const nextKey = keys[(to + keys.length) % keys.length];
    selectAgentTab(nextKey, tabs);
    document.getElementById(`kt-agent-tab-${nextKey}`)?.focus();
  });

  const panel = el('div', 'kt-agent-panel', {
    role: 'tabpanel',
    'data-kt-agent-panel': '',
    'aria-labelledby': `kt-agent-tab-${activeAgentTab}`,
  });

  root.replaceChildren(bar, panel);
  renderAgentPanel(tabs);
}

function selectAgentTab(key, tabs) {
  activeAgentTab = key;
  for (const tab of document.querySelectorAll('[data-kt-agent] .kt-tab')) {
    const on = tab.dataset.agent === key;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
    tab.tabIndex = on ? 0 : -1;
  }
  const panel = document.querySelector('[data-kt-agent-panel]');
  panel?.setAttribute('aria-labelledby', `kt-agent-tab-${key}`);
  renderAgentPanel(tabs);
}

function renderAgentPanel(tabs) {
  const panel = document.querySelector('[data-kt-agent-panel]');
  const active = tabs.find((t) => t.key === activeAgentTab) || tabs[0];
  if (!panel || !active) return;

  const content = active.key === 'skill' ? AGENT_SNIPPETS.skillMd : AGENT_SNIPPETS.mcpConfig;

  const top = el('div', 'kt-agent-top');
  const info = el('div', 'kt-agent-info');
  const fileTag = el('span', 'kt-chip');
  fileTag.textContent = active.file;
  const desc = el('p', 'kt-agent-desc');
  desc.textContent = active.desc;
  info.append(fileTag, desc);

  const acts = el('div', 'kt-agent-acts');
  const copyBtn = el('button', 'kt-btn kt-btn-lime', { type: 'button' });
  copyBtn.innerHTML = `${ICON.copy}<span>Copy ${active.label}</span>`;
  copyBtn.addEventListener('click', () => copyText(content, `${active.file} copied to clipboard`, copyBtn));

  const dlBtnLocal = el('button', 'kt-btn kt-btn-ghost', { type: 'button' });
  dlBtnLocal.innerHTML = `${ICON.down}<span>Download</span>`;
  dlBtnLocal.addEventListener('click', () => downloadTextFile(active.file, content));
  acts.append(copyBtn, dlBtnLocal);
  top.append(info, acts);

  const pre = el('pre', 'kt-code kt-code-tall');
  const code = el('code', 'kt-code-in');
  code.textContent = content;
  pre.append(code);

  panel.replaceChildren(top, pre);
}

function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = el('a', 'kt-copy-sink', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Downloaded ${filename}`);
}

// ---------- Canon Always / Never Cards ----------

function buildCanonSection() {
  const root = document.querySelector('[data-kt-canon]');
  if (!root) return;

  const grid = el('div', 'kt-canon-grid');
  grid.append(
    makeCanonCard('always', 'Always Do', 'Canon visual & voice locks', CANON_RULES.always, ICON.check),
    makeCanonCard('never', 'Never Do', 'Drift & safety guardrails', CANON_RULES.never, ICON.cross),
  );
  root.replaceChildren(grid);
}

function makeCanonCard(kind, heading, sub, items, iconSvg) {
  const card = el('article', `kt-canon-card kt-canon-${kind}`);
  const head = el('div', 'kt-canon-head');
  const badge = el('span', `kt-canon-badge kt-canon-badge-${kind}`);
  badge.innerHTML = `${iconSvg}<span>${heading}</span>`;
  const subEl = el('p', 'kt-canon-sub');
  subEl.textContent = sub;
  head.append(badge, subEl);

  const ul = el('ul', 'kt-canon-list', { role: 'list' });
  for (const item of items) {
    const li = el('li', 'kt-canon-item');
    const mark = el('span', `kt-canon-mark kt-canon-mark-${kind}`, { 'aria-hidden': 'true' });
    mark.innerHTML = iconSvg;
    const textWrap = el('div', 'kt-canon-text');
    const title = el('h3', 'kt-canon-item-title');
    title.textContent = item.title;
    const detail = el('p', 'kt-canon-item-detail');
    detail.textContent = item.detail;
    textWrap.append(title, detail);
    li.append(mark, textWrap);
    ul.append(li);
  }

  card.append(head, ul);
  return card;
}

// ---------- Creator & Holder Tiers ----------

function buildTiersSection() {
  const root = document.querySelector('[data-kt-tiers]');
  if (!root) return;

  const grid = el('div', 'kt-tiers-grid');
  for (const t of HOLDER_TIERS) {
    const card = el('article', `kt-tier kt-tier-${t.accent}`);
    const badge = el('span', 'kt-tier-badge');
    badge.textContent = t.badge;
    const name = el('h3', 'kt-tier-name');
    name.textContent = t.tier;
    const sub = el('p', 'kt-tier-sub');
    sub.textContent = t.subtitle;

    const ul = el('ul', 'kt-tier-perks', { role: 'list' });
    for (const perk of t.perks) {
      const li = el('li', 'kt-tier-perk');
      const dot = el('span', 'kt-tier-dot', { 'aria-hidden': 'true' });
      const text = el('span', 'kt-tier-perk-text');
      text.textContent = perk;
      li.append(dot, text);
      ul.append(li);
    }

    const ctaAttrs = { href: t.ctaHref };
    if (t.external) {
      ctaAttrs.target = '_blank';
      ctaAttrs.rel = 'noopener noreferrer';
    }
    const cta = el('a', `kt-btn ${t.id === 'director' ? 'kt-btn-lime' : 'kt-btn-ink'} kt-tier-cta`, ctaAttrs);
    cta.textContent = t.external ? `${t.ctaLabel} ↗` : `${t.ctaLabel} →`;

    const note = el('p', 'kt-tier-note');
    note.textContent = t.note;

    card.append(badge, name, sub, ul, cta, note);
    grid.append(card);
  }

  root.replaceChildren(grid);
}

// ---------- Clipboard + Accessible Status Toast ----------

async function copyText(text, successMsg, triggerBtn, labelNode = null, tempLabel = 'Copied!') {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    ok = fallbackCopy(text);
  }
  showToast(ok ? successMsg : 'Copy unavailable — select and copy manually');
  if (!ok || !triggerBtn) return;

  triggerBtn.classList.add('is-copied');
  const targetLabel = labelNode || triggerBtn.querySelector('span');
  const prevText = targetLabel ? targetLabel.textContent : '';
  if (targetLabel) targetLabel.textContent = tempLabel;

  clearTimeout(triggerBtn._ktCopyTimer);
  triggerBtn._ktCopyTimer = setTimeout(() => {
    triggerBtn.classList.remove('is-copied');
    if (targetLabel && prevText) targetLabel.textContent = prevText;
  }, 1600);
}

function fallbackCopy(text) {
  try {
    const ta = el('textarea', 'kt-copy-sink', { readonly: true, 'aria-hidden': 'true', tabindex: '-1' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

let toastTimer = 0;
function showToast(text) {
  let node = document.querySelector('.kt-toast');
  if (!node) {
    node = el('p', 'kt-toast', { role: 'status', 'aria-live': 'polite', hidden: true });
    document.body.append(node);
  }
  const host = dlg?.open ? dlg : document.body;
  if (node.parentNode !== host) host.append(node);
  node.textContent = text;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2000);
}
