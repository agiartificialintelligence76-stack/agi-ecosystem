// AGI Film Studio (2026-12-02): 1:1 Dreamina Drama Studio Visual Style Picker Modal.
// Features Search styles, category tabs (Official · My styles · Live-action · 2D · 3D), + Create style (saved locally),
// 4-column visual preview grid starting with the None (auto) tile + all 29 visual style plates from /film-styles/*.webp.
// Strictly DOM-built via ui.js (never innerHTML or inline styles).
import { h, add, put, icon, btn, dialog, toast } from '../ui.js';
import { STYLES, STYLE_CATS, styleOf } from './ideas.js';

const STORAGE_KEY = 'vs_custom_styles_v1';
const MAX_CUSTOM = 16;

const cleanText = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function loadCustomStyles() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.look === 'string')
      .map((x) => ({
        id: cleanText(x.id, 32),
        name: cleanText(x.name, 36),
        look: cleanText(x.look, 160),
        cat: ['live', '2d', '3d'].includes(x.cat) ? x.cat : 'live',
        custom: true,
      }))
      .filter((x) => x.id && x.name && x.look)
      .slice(0, MAX_CUSTOM);
  } catch {
    return [];
  }
}

export function saveCustomStyles(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_CUSTOM)));
  } catch { /* ignore quota */ }
}

// Resolve either an official style id or a custom style description into display metadata
export function styleLabelOf(styleId, customStyle = '') {
  const official = styleOf(styleId);
  if (official) return { name: official.name, img: official.img, custom: false, style: official };
  if (customStyle) {
    const match = loadCustomStyles().find((c) => c.look === customStyle || c.name === customStyle);
    return { name: match ? match.name : 'Custom style', img: null, custom: true, style: match || { name: 'Custom style', look: customStyle } };
  }
  return null;
}

// Opens the 1:1 visual Style Picker Modal.
// onPick({ style: string | null, customStyle: string })
export function openStyleModal({ selected = null, customStyle = '', onPick } = {}) {
  const d = dialog({ title: 'Visual style', size: 'lg', cls: 'cvf-style-dlg' });
  let tab = customStyle && !selected ? 'mine' : 'official';
  let query = '';
  let creating = false;
  let customs = loadCustomStyles();

  const searchIn = h('input', {
    class: 'vs-input cvf-style-search-in',
    attrs: { type: 'search', placeholder: 'Search styles', 'aria-label': 'Search styles', maxlength: '60' },
  });
  searchIn.addEventListener('input', () => { query = searchIn.value.trim().toLowerCase(); drawGrid(); });
  const searchBar = h('div', { class: 'cvf-style-search' }, icon('search', { size: 16 }), searchIn);

  const tabsRow = h('div', { class: 'cvf-style-tabs', attrs: { role: 'tablist', 'aria-label': 'Style categories' } });
  const createBtn = btn('Create style', { kind: 'secondary', size: 'sm', icon: 'plus', cls: 'cvf-style-create-btn' });
  createBtn.addEventListener('click', () => { creating = !creating; drawCreateForm(); });

  const bar = h('div', { class: 'cvf-style-bar' }, tabsRow, createBtn);
  const createBox = h('div', { class: 'cvf-style-form', hidden: true });
  const grid = h('div', { class: 'cvf-style-grid', attrs: { role: 'listbox', 'aria-label': 'Visual styles' } });

  function pick(styleId, customLook = '') {
    onPick?.({ style: styleId, customStyle: customLook });
    d.close();
  }

  function drawTabs() {
    put(tabsRow, STYLE_CATS.map((c) => {
      const b = h('button', {
        type: 'button',
        class: 'cvf-style-tab',
        text: c.id === 'mine' && customs.length ? `${c.label} (${customs.length})` : c.label,
        attrs: { role: 'tab', 'aria-selected': String(tab === c.id) },
      });
      b.addEventListener('click', () => { tab = c.id; drawTabs(); drawGrid(); });
      return b;
    }));
  }

  function drawCreateForm() {
    createBox.hidden = !creating;
    if (!creating) { put(createBox); return; }
    const nameIn = h('input', { class: 'vs-input', attrs: { type: 'text', maxlength: '36', placeholder: 'Style name (e.g. Moody Rainy Noir)', 'aria-label': 'Style name' } });
    const catSel = h('select', { class: 'vs-input', attrs: { 'aria-label': 'Medium' } },
      h('option', { value: 'live', text: 'Live-action' }),
      h('option', { value: '2d', text: '2D' }),
      h('option', { value: '3d', text: '3D' }));
    const lookIn = h('textarea', { class: 'vs-input', attrs: { rows: '2', maxlength: '160', placeholder: 'Describe lighting, color palette, lens texture and visual medium (up to 160 chars)…', 'aria-label': 'Style visual direction' } });
    const save = btn('Save & use style', { kind: 'primary', size: 'sm', icon: 'check' });
    save.addEventListener('click', () => {
      const name = cleanText(nameIn.value, 36);
      const look = cleanText(lookIn.value, 160);
      if (name.length < 2 || look.length < 8) { toast('Give your style a name and a short visual description.', 'bad'); return; }
      const item = { id: `c_${Date.now().toString(36)}`, name, look, cat: catSel.value, custom: true };
      customs = [item, ...customs.filter((x) => x.name.toLowerCase() !== name.toLowerCase())].slice(0, MAX_CUSTOM);
      saveCustomStyles(customs);
      creating = false;
      tab = 'mine';
      toast(`Saved style “${name}”`, 'good');
      pick(null, item.look);
    });
    put(createBox,
      h('div', { class: 'cvf-style-form-row' }, nameIn, catSel),
      lookIn,
      h('div', { class: 'vs-actions' },
        btn('Cancel', { kind: 'quiet', size: 'sm', on: { click: () => { creating = false; drawCreateForm(); } } }),
        save));
    setTimeout(() => nameIn.focus(), 20);
  }

  function cardForNone() {
    const on = !selected && !customStyle;
    const b = h('button', {
      type: 'button',
      class: 'cvf-style-card cvf-style-none',
      attrs: { role: 'option', 'aria-selected': String(on), 'aria-label': 'No fixed style (Auto)', title: 'Auto — match genre' },
    },
      icon('ban', { size: 28 }),
      h('span', { class: 'cvf-style-none-sub', text: 'None (Auto)' }));
    b.addEventListener('click', () => pick(null, ''));
    return b;
  }

  function cardForOfficial(st) {
    const on = Boolean(selected && styleOf(selected)?.id === st.id);
    const img = h('img', { src: st.img, alt: '', loading: 'lazy', decoding: 'async' });
    const b = h('button', {
      type: 'button',
      class: 'cvf-style-card',
      attrs: { role: 'option', 'aria-selected': String(on), title: `${st.name} — ${st.hint}` },
    },
      img,
      h('span', { class: 'cvf-style-shade', attrs: { 'aria-hidden': 'true' } }),
      h('span', { class: 'cvf-style-name', text: st.name }));
    b.addEventListener('click', () => pick(st.id, ''));
    return b;
  }

  function cardForCustom(c) {
    const on = !selected && customStyle === c.look;
    const rm = h('button', {
      type: 'button',
      class: 'cvf-style-rm',
      attrs: { 'aria-label': `Delete ${c.name}`, title: 'Delete custom style' },
    }, icon('trash', { size: 13 }));
    rm.addEventListener('click', (e) => {
      e.stopPropagation();
      customs = customs.filter((x) => x.id !== c.id);
      saveCustomStyles(customs);
      if (on) onPick?.({ style: null, customStyle: '' });
      drawTabs();
      drawGrid();
    });
    const wrap = h('div', { class: 'cvf-style-custom-wrap' });
    const b = h('button', {
      type: 'button',
      class: 'cvf-style-card cvf-style-custom',
      attrs: { role: 'option', 'aria-selected': String(on), title: c.look },
    },
      h('span', { class: 'cvf-style-custom-tag', text: c.cat === 'live' ? 'Live-action' : c.cat.toUpperCase() }),
      h('span', { class: 'cvf-style-custom-desc', text: c.look }),
      h('span', { class: 'cvf-style-name', text: c.name }));
    b.addEventListener('click', () => pick(null, c.look));
    add(wrap, b, rm);
    return wrap;
  }

  function drawGrid() {
    const matchQ = (name, extra = '') => !query || `${name} ${extra}`.toLowerCase().includes(query);
    if (tab === 'mine') {
      const list = customs.filter((c) => matchQ(c.name, c.look));
      if (!list.length) {
        put(grid, h('div', { class: 'cvf-style-empty' },
          h('p', { class: 'vs-muted', text: customs.length ? 'No saved styles match that search.' : 'No custom styles yet. Create your own reusable visual style to lock across any film.' }),
          btn('+ Create style', { kind: 'primary', size: 'sm', on: { click: () => { creating = true; drawCreateForm(); } } })));
        return;
      }
      put(grid, cardForNone(), ...list.map(cardForCustom));
      return;
    }
    const official = STYLES.filter((s) => (tab === 'official' || s.cat === tab) && matchQ(s.name, `${s.hint} ${s.cat}`));
    const extraCustom = tab === 'official' ? [] : customs.filter((c) => c.cat === tab && matchQ(c.name, c.look));
    if (!official.length && !extraCustom.length) {
      put(grid, h('div', { class: 'cvf-style-empty' }, h('p', { class: 'vs-muted', text: 'No styles match that search.' })));
      return;
    }
    put(grid, ...(query ? [] : [cardForNone()]), ...official.map(cardForOfficial), ...extraCustom.map(cardForCustom));
  }

  add(d.body, searchBar, bar, createBox, grid);
  drawTabs();
  drawGrid();
  setTimeout(() => searchIn.focus(), 30);
  return d;
}
