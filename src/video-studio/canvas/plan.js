// AGI Studio's Canvas (2026-12-01): "Plan it". Describe a short film; AGI-1 (our server's AI: vid-plan) writes its shots, and
// they're laid out on the board in a frame: its character (pictures to add: every shot is wired to them), one shot each, in
// order on the timeline. Nothing is made until Generate (or Generate all) is pressed, and every shot can be changed first.
import { h, add, btn, dialog, busy, toast } from '../ui.js';
import { errorText, num } from '../words.js';
import { RATIOS, MODELS } from '../catalog.js';
import { BOARD, newNodeId } from './doc.js';
import { fitNode } from './shot.js';

const IDEA = { MIN: 12, MAX: 1200 };

export function openPlan(api) {
  const { ctx } = api;
  const d = dialog({ title: 'Plan a short film', sub: 'Describe it, and AGI-1 lays out its shots on this board. Nothing is made, or charged, until you press Generate.', size: 'md' });
  const idea = h('textarea', { class: 'vs-input cv-plan-idea', attrs: { rows: '4', maxlength: String(IDEA.MAX), placeholder: 'A delivery robot in a rainy neon city finds a lost kitten and takes it home.', 'aria-label': 'Your film' } });
  const count = h('span', { class: 'vs-hint vs-num', text: `0 / ${num(IDEA.MAX)}` });
  idea.addEventListener('input', () => { count.textContent = `${num([...idea.value].length)} / ${num(IDEA.MAX)}`; });
  const S = { shots: 4, seconds: 5, ratio: '16:9', character: true, model: 'seedance' };
  const chips = (label, values, key, text = (v) => String(v)) => {
    const row = h('div', { class: 'vs-filters', attrs: { role: 'radiogroup', 'aria-label': label } });
    const draw = () => {
      row.replaceChildren(...values.map((v) => {
        const b = h('button', { type: 'button', class: 'vs-chip', text: text(v), attrs: { role: 'radio', 'aria-checked': String(S[key] === v) } });
        b.addEventListener('click', () => { S[key] = v; draw(); });
        return b;
      }));
    };
    draw();
    return h('div', { class: 'vs-field' }, h('span', { class: 'vs-label', text: label }), row);
  };
  const character = h('input', { type: 'checkbox', checked: true });
  character.addEventListener('change', () => { S.character = character.checked; });
  const model = h('select', { class: 'vs-input', attrs: { 'aria-label': 'Model' } }, Object.keys(MODELS).map((id) => h('option', { value: id, text: MODELS[id].name })));
  model.value = S.model;
  model.addEventListener('change', () => { S.model = model.value; });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  add(d.body,
    h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', text: 'Your film' }), count), idea),
    h('div', { class: 'cv-plan-row' },
      chips('Shots', [3, 4, 5, 6, 8], 'shots'),
      chips('Each', [5, 8, 10], 'seconds', (v) => `${v} s`),
      chips('Shape', ['16:9', '9:16', '1:1'], 'ratio', (v) => `${v} ${RATIOS[v].label}`)),
    h('div', { class: 'cv-plan-row' },
      h('label', { class: 'vs-field' }, h('span', { class: 'vs-label', text: 'Model' }), model),
      h('label', { class: 'vs-toggle cv-plan-char' }, character, h('span', {}, 'One main character', h('small', { text: 'Add their pictures after: every shot uses them, so they look the same.' })))),
    msg);
  const go = btn('Plan it', { kind: 'primary', icon: 'sparkle' });
  d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), go);
  setTimeout(() => idea.focus(), 30);
  go.addEventListener('click', () => busy(go, 'Planning…', async () => {
    msg.hidden = true;
    const text = idea.value.trim();
    if ([...text].length < IDEA.MIN) { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = errorText({ error: 'plan_short' }); idea.focus(); return; }
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    const r = await ctx.act('vid-plan', { idea: text, shots: S.shots, seconds: S.seconds, ratio: S.ratio, character: S.character });
    if (!r.ok) { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = errorText(r.data); return; }
    lay(api, r.data.plan, S);
    d.close();
    toast(`${r.data.plan.shots.length} shots laid out${r.data.plan.character ? `: add pictures of ${r.data.plan.character.name}` : ''}`, 'good', { ms: 7000 });
  }));
}

// The plan, on the board: right of what's there, in a frame, its character on the left, its shots in a row, on the timeline
function lay(api, plan, S) {
  const before = api.snapshot();
  const doc = api.doc();
  const room = BOARD.NODES - doc.nodes.length;
  if (room < plan.shots.length + 3) { api.say(`This board has room for ${room} more cards: start a new board for this film.`, 'bad'); return; }
  const right = doc.nodes.length ? Math.max(...doc.nodes.map((n) => n.x + (n.type === 'group' ? n.w : 340))) + 160 : 0;
  const top = doc.nodes.length ? Math.min(...doc.nodes.map((n) => n.y)) : 0;
  const x0 = right, y0 = top;
  const step = 380;
  const made = [];
  const char = plan.character ? { id: newNodeId('n'), type: 'character', x: x0 + 40, y: y0 + 90, name: plan.character.name, ups: [], title: plan.character.name } : null;
  const note = { id: newNodeId('n'), type: 'note', x: x0 + 40, y: y0 + (char ? 380 : 90), w: 280, title: 'The film', text: [plan.logline, char && plan.character.look ? `${plan.character.name}: ${plan.character.look}` : ''].filter(Boolean).join('\n\n') };
  if (char) made.push(char);
  made.push(note);
  const sx = x0 + 400;
  const shots = plan.shots.map((s, i) => {
    const n = {
      id: newNodeId('n'), type: 'video', x: sx + i * step, y: y0 + 90, title: s.title.slice(0, BOARD.LABEL), tool: char ? 'refs' : 'text',
      model: S.model, res: '1080p', seconds: s.seconds, ratio: S.ratio, draft: false, upRes: '4k', prompt: s.prompt, takes: [], take: 0,
    };
    fitNode(n, { down: api.ctx.down(), hevc: api.ctx.hevc });
    return n;
  });
  made.push(...shots);
  const width = sx + shots.length * step - x0 + 20;
  const group = { id: newNodeId('g'), type: 'group', x: x0, y: y0, w: width, h: 760, title: plan.title.slice(0, BOARD.LABEL), tone: 'tungsten' };
  doc.nodes.unshift(group);
  doc.nodes.push(...made);
  if (char) for (const s of shots) doc.edges.push({ id: newNodeId('e'), from: char.id, to: s.id, port: 'refs' });
  for (const s of shots) if (doc.timeline.length < BOARD.TIMELINE) doc.timeline.push({ id: newNodeId('t'), node: s.id });
  if (/^Untitled board$/.test(api.title())) api.setTitle(plan.title);
  api.pushUndo(before);
  api.render();
  api.dirty();
  requestAnimationFrame(() => api.fit());
}
