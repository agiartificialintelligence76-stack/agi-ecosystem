// AGI Studio, the video studio (2026-11-29): the page's small toolkit. Everything is built with DOM calls and textContent
// (never innerHTML: the site's CSP and our own rule); styles are classes in src/styles/video-studio.css.

// ---------- elements ----------
// h('button', { class: 'vs-btn', text: 'Go', on: { click }, attrs: { 'aria-label': … }, dataset: { … } }, ...children)
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'attrs') for (const [a, x] of Object.entries(v)) { if (x !== undefined && x !== null && x !== false) el.setAttribute(a, x === true ? '' : String(x)); }
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, ...kids);
  return el;
}
export function add(el, ...kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
export function put(el, ...kids) { el.replaceChildren(); return add(el, ...kids); }
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- icons (24 × 24, drawn with lines) ----------
const SVG = 'http://www.w3.org/2000/svg';
const P = {
  type: ['M5 7V5h14v2', 'M12 5v14', 'M9 19h6'],
  image: ['M4 5h16v14H4z', 'm4 16 5-5 4 4 2.5-2.5L20 17', 'M15.5 9.5h.01'],
  frames: ['M2.5 7h7v10h-7z', 'M14.5 7h7v10h-7z', 'M10.5 12h3', 'm12.3 10.5 1.5 1.5-1.5 1.5'],
  layers: ['m12 4 8 4-8 4-8-4 8-4Z', 'm4 12 8 4 8-4', 'm4 16 8 4 8-4'],
  motion: ['M13 4.5a1.5 1.5 0 1 0 0 .01', 'm9 20 2.5-5.5L14 17v3', 'm7.5 11 3-3 3 1 2 3 2.5.5', 'M11.5 14.5 10.5 8', 'M3 9h3M2 13h4'],
  wave: ['M4 10v4', 'M8 7v10', 'M12 4v16', 'M16 8v8', 'M20 11v2'],
  extend: ['M4 5.5v13l8.5-6.5L4 5.5Z', 'M17.5 8.5v7', 'M14 12h7'],
  upscale: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5', 'M9 12h6', 'M12 9v6'],
  plus: ['M12 5v14', 'M5 12h14'],
  close: ['m6 6 12 12', 'M18 6 6 18'],
  download: ['M12 4v11', 'm7 10 5 5 5-5', 'M5 20h14'],
  upload: ['M12 20V9', 'm7 14 5-5 5 5', 'M5 4h14'],
  trash: ['M4 7h16', 'M10 4h4', 'M6 7l1 13h10l1-13', 'M10 11v6M14 11v6'],
  copy: ['M8 8h11v12H8z', 'M5 16V4h11'],
  play: ['M7 5v14l11-7L7 5Z'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  alert: ['M12 4 2.5 20h19L12 4Z', 'M12 10v4.5', 'M12 17.5h.01'],
  wallet: ['M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V7Z', 'M4 7l11-3v3', 'M16 13.5h.01'],
  bolt: ['M13 3 5 14h6l-1 7 8-11h-6l1-7Z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7.5V12l3 2'],
  refresh: ['M20 11a8 8 0 0 0-14.5-4.5L4 8', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.5 4.5L20 16', 'M20 20v-4h-4'],
  film: ['M4 4h16v16H4z', 'M8 4v16M16 4v16', 'M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4'],
  chevron: ['m7 10 5 5 5-5'],
  right: ['m10 7 5 5-5 5'],
  left: ['m14 7-5 5 5 5'],
  sparkle: ['M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7Z'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  external: ['M14 4h6v6', 'm20 4-8.5 8.5', 'M18 14v6H4V6h6'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 11v5.5', 'M12 7.5h.01'],
  repeat: ['M4 12a6 6 0 0 1 6-6h10', 'm17 3 3 3-3 3', 'M20 12a6 6 0 0 1-6 6H4', 'm7 21-3-3 3-3'],
  at: ['M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1'],
  lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  logout: ['M10 4H5v16h5', 'm15 8 4 4-4 4', 'M9 12h10'],
  grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  rec: ['M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z'],
  mute: ['M4 9h4l5-4v14l-5-4H4V9Z', 'm16 9.5 5 5', 'm21 9.5-5 5'],
  sound: ['M4 9h4l5-4v14l-5-4H4V9Z', 'M16.5 8.5a5 5 0 0 1 0 7', 'M19 6a8.5 8.5 0 0 1 0 12'],
  wand: ['m4 20 10.5-10.5', 'm12.5 7.5 4 4', 'M17.5 3v3M16 4.5h3', 'M20.5 9v2M19.5 10h2', 'M9 3.5v2M8 4.5h2'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7l-1.2 1.2', 'M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.2-1.2'],
  // (2026-12-01) Canvas
  canvas: ['M3.5 4h7v5.5h-7z', 'M13.5 14.5h7V20h-7z', 'M10.5 6.75h2.75a2 2 0 0 1 2 2v5.75'],
  note: ['M5 3.5h14v17H5z', 'M8.5 8.5h7', 'M8.5 12h7', 'M8.5 15.5h4'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  frame: ['M3 4.5h18v15H3z', 'M3 8.5h18'],
  zoomin: ['M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'm20.5 20.5-5-5', 'M10.5 7.5v6', 'M7.5 10.5h6'],
  zoomout: ['M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'm20.5 20.5-5-5', 'M7.5 10.5h6'],
  fit: ['M9 4H4v5', 'M15 4h5v5', 'M9 20H4v-5', 'M15 20h5v-5', 'M9 9h6v6H9z'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5a5.5 5.5 0 0 0 0 11H13'],
  strip: ['M3 5h18v14H3z', 'M3 9h18', 'M3 15h18', 'M7 5v4M12 5v4M17 5v4M7 15v4M12 15v4M17 15v4'],
  dots: ['M5.5 12h.01', 'M12 12h.01', 'M18.5 12h.01'],
  wire: ['M5 18a2 2 0 1 0 0-.01', 'M19 6a2 2 0 1 0 0-.01', 'M6.5 16.5C11 15 9 8 17.5 7.5'],
  // (2026-12-01) Plan it's dice and steppers; Simple mode
  minus: ['M5 12h14'],
  dice: ['M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M7.6 8.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0', 'M14.6 8.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0', 'M11.1 12a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0', 'M7.6 15.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0', 'M14.6 15.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0'],
  film2: ['M4 5h16v14H4z', 'M4 9h3M4 15h3M17 9h3M17 15h3', 'M10 9.5v5l4-2.5z'],
  // (2026-12-02) MCP tab & Film Studio Style modal
  plug: ['M12 22v-5', 'M9 8V2', 'M15 8V2', 'M18 8v5a6 6 0 0 1-12 0V8Z'],
  key: ['M21 2l-2 2', 'M15.5 7.5l2 2L19 8l-2-2', 'M11.39 11.61A5.5 5.5 0 1 1 7.5 10a5.5 5.5 0 0 1 3.89 1.61Z', 'M11.5 11.5 21 2'],
  terminal: ['m4 17 6-6-6-6', 'M12 19h8'],
  eye: ['M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'm21 21-4.3-4.3'],
  ban: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'm5.6 5.6 12.8 12.8'],
  // (2026-12-03) 1:1 Drama Studio controls: send arrow, sidebar toggle, quote clip, memory brain, flat grid
  arrowup: ['M12 19V5', 'm6 11 6-6 6 6'],
  sidebar: ['M3 5h18v14H3z', 'M15 5v14'],
  quote: ['M7 8h4v4H7z', 'M7 12c0 2.5 1.5 4 3.5 4.5', 'M14 8h4v4h-4z', 'M14 12c0 2.5 1.5 4 3.5 4.5'],
  brain: ['M9.5 4a3 3 0 0 0-3 3v.5a2.5 2.5 0 0 0-2 2.5 2.5 2.5 0 0 0 1 2 2.5 2.5 0 0 0-.5 1.5 3 3 0 0 0 3 3h1.5V4Z', 'M14.5 4a3 3 0 0 1 3 3v.5a2.5 2.5 0 0 1 2 2.5 2.5 2.5 0 0 1-1 2 2.5 2.5 0 0 1 .5 1.5 3 3 0 0 1-3 3h-1.5V4Z', 'M12 4v14'],
  list: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
};
export function icon(name, { size = 20, cls = '' } = {}) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('fill', name === 'rec' ? 'currentColor' : 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', `vs-icon${cls ? ` ${cls}` : ''}`);
  for (const d of P[name] || P.info) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}

// ---------- buttons ----------
// kind: 'primary' (spends or starts something), 'secondary', 'quiet', 'danger'; size: 'sm' | 'md' | 'lg'
export function btn(label, { kind = 'secondary', size = 'md', icon: ic = null, attrs = {}, on = {}, cls = '' } = {}) {
  const b = h('button', { type: 'button', class: `vs-btn vs-btn-${kind} vs-btn-${size}${cls ? ` ${cls}` : ''}`, attrs, on });
  if (ic) add(b, icon(ic, { size: size === 'sm' ? 16 : 18 }));
  if (label) add(b, h('span', { text: label }));
  return b;
}
export function linkBtn(label, href, { kind = 'secondary', size = 'md', icon: ic = null, attrs = {}, cls = '', data = null } = {}) {
  const a = h('a', { href, class: `vs-btn vs-btn-${kind} vs-btn-${size}${cls ? ` ${cls}` : ''}`, attrs, dataset: data || undefined });
  if (ic) add(a, icon(ic, { size: size === 'sm' ? 16 : 18 }));
  if (label) add(a, h('span', { text: label }));
  return a;
}
// A button busy while fn runs (its label says what's happening; never pressed twice)
export async function busy(button, label, fn) {
  if (button.dataset.busy === '1') return undefined;
  button.dataset.busy = '1';
  const before = [...button.childNodes];
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  put(button, h('span', { class: 'vs-spin', attrs: { 'aria-hidden': 'true' } }), h('span', { text: label }));
  try { return await fn(); } finally {
    put(button, ...before);
    button.disabled = false;
    button.removeAttribute('aria-busy');
    delete button.dataset.busy;
  }
}
export function say(el, text, kind = '') {
  if (!el) return;
  el.textContent = text || '';
  el.hidden = !text;
  el.dataset.kind = kind;
}

// ---------- dialogs (the browser's own <dialog>: focus kept inside, Escape closes) ----------
const open = new Set();
export function dialog({ title, sub = '', size = 'md', cls = '' } = {}) {
  const head = h('header', { class: 'vs-dlg-head' }, h('div', {},
    h('h2', { class: 'vs-dlg-title', text: title, attrs: { id: `dlg-${Math.random().toString(36).slice(2)}` } }),
    sub ? h('p', { class: 'vs-dlg-sub', text: sub }) : null));
  const x = h('button', { type: 'button', class: 'vs-dlg-x', attrs: { 'aria-label': 'Close' } }, icon('close'));
  add(head, x);
  const body = h('div', { class: 'vs-dlg-body' });
  const foot = h('footer', { class: 'vs-dlg-foot', hidden: true });
  const el = h('dialog', { class: `vs-dlg vs-dlg-${size}${cls ? ` ${cls}` : ''}`, attrs: { 'aria-labelledby': head.querySelector('h2').id } }, head, body, foot);
  document.body.append(el);
  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const close = () => { if (el.open) el.close(); };
  el.addEventListener('close', () => { open.delete(api); el.remove(); resolve(); });
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  x.addEventListener('click', close);
  el.showModal();
  const api = { el, body, foot, close, done, setFoot(...kids) { put(foot, ...kids); foot.hidden = !kids.flat().filter(Boolean).length; } };
  open.add(api);
  return api;
}
export const closeDialogs = () => { for (const d of [...open]) d.close(); };

// ---------- toasts ----------
export function toast(text, kind = 'info', { action = null, ms = 5200 } = {}) {
  let tray = $('[data-vs-toasts]');
  if (!tray) { tray = h('div', { class: 'vs-toasts', dataset: { vsToasts: '' }, attrs: { 'aria-live': 'polite' } }); document.body.append(tray); }
  const t = h('div', { class: `vs-toast vs-toast-${kind}` }, icon(kind === 'good' ? 'check' : kind === 'bad' ? 'alert' : 'info', { size: 18 }), h('span', { text }));
  if (action) {
    const a = h('button', { type: 'button', class: 'vs-toast-act', text: action.label });
    a.addEventListener('click', () => { action.run(); t.remove(); });
    t.append(a);
  }
  tray.append(t);
  setTimeout(() => t.classList.add('vs-toast-out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
