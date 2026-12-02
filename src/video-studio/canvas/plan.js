// AGI Studio's Canvas (2026-12-01): "Plan it". Describe a short film; AGI-1 (our server's AI: vid-plan) writes its shots, and
// they're laid out on the board in a frame: its character (its pictures, videos and voice: every shot is wired to them), one
// shot each, in order on the timeline. Nothing is made until Generate (or Generate all) is pressed, and every shot can be
// changed first. (The owner, the same day: presets "they can roll the dice" on, "as many shots as they want … and on the seconds
// as well … the limit only", every resolution, "name it Resolution why shape", how long each shot's words are, "seamless".)
// Simple mode (simple.js) plans with the same pieces: its options, its price and lay().
import { h, add, put, icon, btn, dialog, busy, toast } from '../ui.js';
import { errorText, num, creditsText, usd, resLabel } from '../words.js';
import { RATIOS, MODELS, MODEL_GROUPS, modelsIn, RES, modelSpan, secondsAt, snapSeconds, pickRoute, fromRate, usdText } from '../catalog.js';
import { BOARD, newNodeId } from './doc.js';
import { fitNode } from './shot.js';
import { KINDS, kindOf, rollIdea, DETAIL, DETAIL_ORDER, FLOW } from './ideas.js';
import { openStyleModal, styleLabelOf } from './styles-modal.js';

export const IDEA = { MIN: 12, MAX: 1200, SCRIPT_MAX: 4000 };

// ---------- the options, kept within what the model can make ----------
export const planDefaults = () => ({ idea: '', kind: null, style: null, customStyle: '', skill: null, source: 'idea', shots: 4, seconds: 5, res: '1080p', ratio: '16:9', model: 'seedance', detail: 'normal', flow: 'cuts', dialogue: true, character: true, name: '' });
// The most shots: 20, fewer for very detailed words, and 3 minutes in all
export const mostShots = (S) => Math.max(1, Math.min(BOARD.PLAN_SHOTS, DETAIL[S.detail].shots, Math.floor(BOARD.JOIN_SECONDS / Math.max(1, S.seconds))));
export function fitPlan(S, { down = new Set() } = {}) {
  const span = modelSpan(S.model, { down });
  if (!span.res.includes(S.res)) S.res = span.res.includes('1080p') ? '1080p' : span.res.at(-1);
  if (!span.ratios.includes(S.ratio)) S.ratio = span.ratios.includes('16:9') ? '16:9' : span.ratios[0];
  S.seconds = snapSeconds(S.model, S.res, S.seconds, { down });
  S.shots = Math.max(1, Math.min(mostShots(S), Math.round(S.shots) || 1));
  return S;
}
// What making every shot costs (each shot's own price, as the board will show it). imgs: the main character's pictures
export function planPrice(S, { imgs = 0, vids = 0, vidSeconds = 0, auds = 0, down = new Set() } = {}) {
  const q = (extra) => ({ res: S.res, seconds: S.seconds, ratio: S.ratio, img: imgs + extra, vid: vids, aud: auds, vidSeconds, promptLength: Math.min(1200, DETAIL[S.detail].most), draft: false });
  const first = pickRoute(S.model, q(0), { down });
  const extra = S.shots > 1 ? 1 : 0;
  const next = extra ? (pickRoute(S.model, q(extra), { down }).route ? pickRoute(S.model, q(extra), { down }) : first) : first;
  if (!first.route || !next.route) return null;
  const credits = first.credits + next.credits * (S.shots - 1);
  return { credits, each: first.credits };
}

// ---------- the dialog (Pro) ----------
export function openPlan(api) {
  const { ctx } = api;
  const down = ctx.down();
  const S = fitPlan(planDefaults(), { down });
  const d = dialog({ title: 'Plan a short film', sub: 'Describe it, and AGI-1 lays out its shots on this board. Nothing is made, or charged, until you press Generate.', size: 'lg', cls: 'cv-plan-dlg' });
  const idea = h('textarea', { class: 'vs-input cv-plan-idea', attrs: { rows: '3', maxlength: String(IDEA.MAX), placeholder: 'At a rain-streaked train station, an heirloom watch stops the exact second a long-lost partner steps off the train.', 'aria-label': 'Your film' } });
  const count = h('span', { class: 'vs-hint vs-num', text: `0 / ${num(IDEA.MAX)}` });
  const counted = () => { count.textContent = `${num([...idea.value].length)} / ${num(IDEA.MAX)}`; };
  idea.addEventListener('input', () => { S.idea = idea.value; counted(); });
  const kinds = kindPicker(S, (text) => { idea.value = text; S.idea = text; counted(); idea.focus(); });

  const opts = h('div', { class: 'cv-plan-opts' });
  const price = h('p', { class: 'cv-plan-price', attrs: { role: 'status' } });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const draw = () => {
    fitPlan(S, { down });
    const span = modelSpan(S.model, { down });
    const sec = secondsAt(S.model, S.res, { down }) || { min: 1, max: 15, steps: null };
    const model = h('select', { class: 'vs-input', attrs: { 'aria-label': 'Model' } }, MODEL_GROUPS.map((g) => {
      const ids = modelsIn(g.id);
      return ids.length ? h('optgroup', { attrs: { label: g.name } }, ids.map((id) => h('option', { value: id, text: MODELS[id].name }))) : null;
    }));
    model.value = S.model;
    model.addEventListener('change', () => { S.model = model.value; draw(); });
    const stylePick = styleLabelOf(S.style, S.customStyle);
    const styleBtn = h('button', { type: 'button', class: 'cv-chip cvf-style-pick-btn' },
      stylePick?.img ? h('img', { src: stylePick.img, alt: '', class: 'cvs-pill-thumb' }) : icon('image', { size: 15 }),
      h('span', { text: stylePick ? stylePick.name : 'Auto (match genre)' }),
      h('small', { text: 'Browse 29 styles' }));
    styleBtn.addEventListener('click', () => openStyleModal({
      selected: S.style, customStyle: S.customStyle,
      onPick: ({ style, customStyle }) => { S.style = style; S.customStyle = customStyle; draw(); },
    }));
    put(opts,
      h('div', { class: 'cv-plan-nums' },
        stepper('Shots', S.shots, 1, mostShots(S), (v) => { S.shots = v; draw(); }, { hint: `up to ${mostShots(S)}` }),
        sec.steps
          ? chipRow('Seconds each', sec.steps.map((v) => ({ v, label: `${v} s` })), S.seconds, (v) => { S.seconds = v; draw(); })
          : stepper('Seconds each', S.seconds, sec.min, sec.max, (v) => { S.seconds = v; draw(); }, { hint: `${sec.min} to ${sec.max} s` }),
        h('div', { class: 'cv-plan-total' }, h('span', { class: 'vs-label', text: 'Film' }), h('strong', { class: 'vs-num', text: total(S) }))),
      h('label', { class: 'vs-field cv-plan-model' }, h('span', { class: 'vs-label', text: 'Model' }), model),
      chipRow('Resolution', span.res.map((r) => ({ v: r, label: RES[r].label, note: `${usdText(fromRate(S.model, r, S.seconds))}/s` })), S.res, (v) => { S.res = v; draw(); }),
      chipRow('Aspect ratio', span.ratios.map((r) => ({ v: r, label: r, note: RATIOS[r].label, glyph: r })), S.ratio, (v) => { S.ratio = v; draw(); }),
      chipRow('Words for each shot', DETAIL_ORDER.map((k) => ({ v: k, label: DETAIL[k].name, note: DETAIL[k].hint })), S.detail, (v) => { S.detail = v; draw(); }),
      h('div', { class: 'vs-field cv-chip-field' }, h('span', { class: 'vs-label', text: 'Visual style' }), h('div', { class: 'cv-chips' }, styleBtn)),
      chipRow('Flow', Object.entries(FLOW).map(([k, f]) => ({ v: k, label: f.name, note: f.hint })), S.flow, (v) => { S.flow = v; draw(); }),
      dialogueRow(S),
      characterRow(S));
    const p = planPrice(S, { imgs: S.character ? 2 : 0, down });
    put(price, p
      ? h('span', {}, h('strong', { class: 'vs-num', text: `About ${creditsText(p.credits)}` }), ` (${usd(p.credits)}) to make all ${S.shots} shot${S.shots === 1 ? '' : 's'}, ${creditsText(p.each)} each. Charged only when you press Generate.`)
      : h('span', { text: `${MODELS[S.model].name} can't make ${S.seconds} s at ${resLabel(S.res)}. Change the length or the resolution.` }));
  };
  draw();
  add(d.body,
    h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', text: 'Your film' }), count), idea, kinds),
    opts, price, msg);
  const go = btn('Plan it', { kind: 'primary', icon: 'sparkle' });
  d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), go);
  setTimeout(() => idea.focus(), 30);
  go.addEventListener('click', () => busy(go, 'Planning…', async () => {
    msg.hidden = true;
    const text = idea.value.trim();
    if ([...text].length < IDEA.MIN) { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = errorText({ error: 'plan_short' }); idea.focus(); return; }
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    const r = await askPlan(ctx, { ...S, idea: text });
    if (!r.ok) { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = errorText(r.data); return; }
    const laid = lay(api, r.data.plan, S);
    if (!laid) return;
    d.close();
    toast(`${r.data.plan.shots.length} shots laid out${r.data.plan.character ? `: add pictures of ${r.data.plan.character.name}` : ''}`, 'good', { ms: 7000 });
  }));
}
// AGI-1 asked for the plan
// (pics: up to 3 pictures of the main character for AGI-1 to see; refs: they have pictures or videos, so their look isn't
// written; inline: they have none and no card, so each shot's words say how they look)
export const askPlan = (ctx, S, { pics = [], refs = false, inline = false } = {}) => ctx.act('vid-plan', {
  idea: S.idea, shots: S.shots, seconds: S.seconds, ratio: S.ratio, character: S.character, kind: S.kind, style: S.style || null,
  customStyle: !S.style && S.customStyle ? S.customStyle : '',
  skill: S.skill || null, source: S.source === 'script' ? 'script' : S.source === 'remake' ? 'remake' : 'idea', detail: S.detail, flow: S.flow,
  dialogue: S.dialogue !== false, name: S.name, refs: refs || pics.length > 0, pics, inline,
});

// ---------- the parts of the form ----------
const total = (S) => { const t = S.shots * S.seconds; return t >= 60 ? `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}` : `${t} s`; };
// a number typed or stepped, kept within lo..hi
export function stepper(label, value, lo, hi, onChange, { hint = '' } = {}) {
  const input = h('input', { class: 'vs-input cv-step-in vs-num', attrs: { type: 'number', inputmode: 'numeric', min: String(lo), max: String(hi), step: '1', 'aria-label': label } });
  input.value = String(value);
  const set = (v) => { const n = Math.max(lo, Math.min(hi, Math.round(Number(v)) || lo)); input.value = String(n); if (n !== value) onChange(n); };
  const minus = h('button', { type: 'button', class: 'cv-step-btn', attrs: { 'aria-label': `Fewer: ${label}`, disabled: value <= lo ? true : null } }, icon('minus', { size: 16 }));
  const plus = h('button', { type: 'button', class: 'cv-step-btn', attrs: { 'aria-label': `More: ${label}`, disabled: value >= hi ? true : null } }, icon('plus', { size: 16 }));
  minus.addEventListener('click', () => set(value - 1));
  plus.addEventListener('click', () => set(value + 1));
  input.addEventListener('change', () => set(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); set(input.value); } });
  return h('div', { class: 'vs-field cv-step' }, h('span', { class: 'vs-label', text: label }),
    h('div', { class: 'cv-step-box' }, minus, input, plus),
    hint ? h('span', { class: 'vs-hint', text: hint }) : null);
}
// one of a few, as chips: items [{ v, label, note?, glyph? }]
export function chipRow(label, items, value, onChange) {
  const row = h('div', { class: 'cv-chips', attrs: { role: 'radiogroup', 'aria-label': label } }, items.map((it) => {
    const b = h('button', { type: 'button', class: 'cv-chip', attrs: { role: 'radio', 'aria-checked': String(value === it.v), title: it.note || '' } },
      it.glyph ? ratioGlyph(it.glyph) : null, h('span', { text: it.label }), it.note ? h('small', { text: it.note }) : null);
    b.addEventListener('click', () => { if (value !== it.v) onChange(it.v); });
    return b;
  }));
  return h('div', { class: 'vs-field cv-chip-field' }, h('span', { class: 'vs-label', text: label }), row);
}
const ratioGlyph = (r) => {
  const { w, h: hh } = RATIOS[r];
  const g = h('span', { class: 'cv-ratio', attrs: { 'aria-hidden': 'true' } });
  const big = Math.max(w, hh);
  g.style.width = `${Math.round((w / big) * 16)}px`;
  g.style.height = `${Math.round((hh / big) * 16)}px`;
  return g;
};
// the kinds of film, and the dice: onIdea(text) puts an idea in
export function kindPicker(S, onIdea, { label = 'Ideas' } = {}) {
  const row = h('div', { class: 'cv-kinds', attrs: { role: 'radiogroup', 'aria-label': 'Kind of film' } });
  const dice = h('button', { type: 'button', class: 'cv-dice', attrs: { 'aria-label': 'Roll an idea', title: 'Roll an idea' } }, icon('dice', { size: 18 }), h('span', { text: 'Roll an idea' }));
  const draw = () => {
    row.replaceChildren(...KINDS.map((k) => {
      const b = h('button', { type: 'button', class: 'cv-kind', text: k.name, attrs: { role: 'radio', 'aria-checked': String(S.kind === k.id) } });
      b.addEventListener('click', () => {
        const picked = S.kind !== k.id;
        S.kind = picked ? k.id : null;
        draw();
        // a kind picked with nothing written yet (or a rolled idea there): one of its ideas
        if (picked && (!S.idea.trim() || S.rolled === S.idea)) roll();
      });
      return b;
    }));
  };
  const roll = () => {
    const r = rollIdea(S.kind, S.idea);
    if (!S.kind) { S.kind = r.kind; draw(); }
    S.rolled = r.idea;
    onIdea(r.idea);
    dice.classList.remove('is-rolling');
    void dice.offsetWidth;
    dice.classList.add('is-rolling');
  };
  dice.addEventListener('click', roll);
  draw();
  return h('div', { class: 'cv-kind-field' }, h('div', { class: 'cv-kind-head' }, h('span', { class: 'vs-label', text: label }), dice), row);
}
function dialogueRow(S) {
  const box = h('input', { type: 'checkbox', checked: S.dialogue !== false });
  box.addEventListener('change', () => { S.dialogue = box.checked; });
  return h('label', { class: 'vs-toggle' }, box, h('span', {}, 'Spoken dialogue & sound design', h('small', { text: 'Short natural lines when the drama calls for it, plus SFX and score. Turn off for visuals and sound effects only.' })));
}
function characterRow(S) {
  const box = h('input', { type: 'checkbox', checked: S.character });
  const name = h('input', { class: 'vs-input cv-plan-name', attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: 'Their name (optional)', 'aria-label': 'The main character’s name' } });
  name.value = S.name;
  name.disabled = !S.character;
  name.addEventListener('input', () => { S.name = name.value.replace(/[^\p{L}\p{N} '-]/gu, '').slice(0, BOARD.NAME); });
  box.addEventListener('change', () => { S.character = box.checked; name.disabled = !box.checked; });
  return h('div', { class: 'cv-plan-char' },
    h('label', { class: 'vs-toggle' }, box, h('span', {}, 'One main character', h('small', { text: 'Add their pictures, videos or voice after: every shot uses them, so they look the same.' }))),
    name);
}

// ---------- Film Studio asset & continuity helpers ----------
const escRe = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const wordMatch = (text, name) => Boolean(name && new RegExp(`(^|[^\\p{L}\\p{N}_])@?${escRe(name)}(?![\\p{L}\\p{N}_])`, 'iu').test(String(text || '')));
export const tagName = (text, name, addAt = true) => {
  if (!name || typeof text !== 'string') return text || '';
  if (addAt) return text.replace(new RegExp(`(^|[^@\\p{L}\\p{N}_])(${escRe(name)})(?![\\p{L}\\p{N}_])`, 'giu'), '$1@$2');
  return text.replace(new RegExp(`@(${escRe(name)})(?![\\p{L}\\p{N}_])`, 'giu'), '$1');
};

// Re-syncs a shot's tool ('text' vs 'refs') after refs edges change (keeps 'extend' / 'edit' / 'upscale' / 'motion' / 'audio' / 'image' / 'frames')
export function syncShotTool(doc, shot) {
  if (!shot || shot.type !== 'video') return;
  if (shot.tool !== 'text' && shot.tool !== 'refs') return;
  const hasRef = doc.edges.some((e) => e.to === shot.id && e.port === 'refs');
  shot.tool = hasRef ? 'refs' : 'text';
}

// Wires/unwires a single asset (character / scene / prop) into a shot and updates @Name in the shot's prompt
export function setShotAsset(doc, shotId, assetId, on) {
  const shot = doc.nodes.find((n) => n.id === shotId && n.type === 'video');
  const asset = doc.nodes.find((n) => n.id === assetId && n.type === 'character');
  if (!shot || !asset) return false;
  const exists = doc.edges.some((e) => e.from === assetId && e.to === shotId && e.port === 'refs');
  if (on && !exists) {
    if (shot.tool === 'text') shot.tool = 'refs';
    if (shot.tool === 'refs' || shot.tool === 'extend' || shot.tool === 'edit') {
      doc.edges.push({ id: newNodeId('e'), from: assetId, to: shotId, port: 'refs' });
      if (asset.name) shot.prompt = tagName(shot.prompt, asset.name, true);
    }
  } else if (!on && exists) {
    doc.edges = doc.edges.filter((e) => !(e.from === assetId && e.to === shotId && e.port === 'refs'));
    if (asset.name) shot.prompt = tagName(shot.prompt, asset.name, false);
    syncShotTool(doc, shot);
  }
  return true;
}

// Called when an asset gets its first upload (auto-wires to matching shots) or loses its last upload (auto-unwires cleanly)
export function syncAssetUploads(doc, assetId) {
  const asset = doc.nodes.find((n) => n.id === assetId && n.type === 'character');
  if (!asset) return;
  const shots = doc.timeline.map((t) => doc.nodes.find((n) => n.id === t.node && n.type === 'video')).filter(Boolean);
  if (!asset.ups?.length) {
    for (const s of shots) setShotAsset(doc, s.id, assetId, false);
    return;
  }
  const alreadyWired = shots.some((s) => doc.edges.some((e) => e.from === assetId && e.to === s.id && e.port === 'refs'));
  if (alreadyWired) return;
  const matched = shots.filter((s) => (s.meta?.assets || []).some((a) => a.toLowerCase() === (asset.name || '').toLowerCase()) || wordMatch(s.prompt, asset.name));
  const targets = matched.length ? matched : (!asset.role || asset.role === 'character' ? shots : shots.slice(0, 1));
  for (const s of targets) setShotAsset(doc, s.id, assetId, true);
}

// Switches a Film Studio project between 'cuts' (Shot 1 visual anchor + parallel cuts) and 'one' (continuous Extend chain)
export function applyFlow(doc, flow, { down = new Set() } = {}) {
  const shots = doc.timeline.map((t) => doc.nodes.find((n) => n.id === t.node && n.type === 'video')).filter(Boolean);
  if (shots.length < 2) return;
  const shotIds = new Set(shots.map((s) => s.id));
  const one = flow === 'one';
  // Remove shot-to-shot source/anchor edges among timeline shots, then rebuild cleanly
  doc.edges = doc.edges.filter((e) => !(shotIds.has(e.from) && shotIds.has(e.to) && (e.port === 'source' || e.port === 'anchor')));
  const first = shots[0];
  const maxImg = modelSpan(first.model || 'seedance', { down }).img || 0;
  shots.forEach((s, i) => {
    const hasRefs = doc.edges.some((e) => e.to === s.id && e.port === 'refs');
    if (i === 0) {
      if (s.tool === 'extend') s.tool = hasRefs ? 'refs' : 'text';
      return;
    }
    if (one) {
      s.tool = 'extend';
      doc.edges.push({ id: newNodeId('e'), from: shots[i - 1].id, to: s.id, port: 'source' });
      if (i >= 2 && maxImg >= 3) doc.edges.push({ id: newNodeId('e'), from: first.id, to: s.id, port: 'anchor' });
    } else {
      if (s.tool === 'extend') s.tool = hasRefs ? 'refs' : 'text';
      if (maxImg >= 2) doc.edges.push({ id: newNodeId('e'), from: first.id, to: s.id, port: 'anchor' });
    }
  });
}

// ---------- the plan, on the board ----------
// Right of what's there, in a frame: its assets (characters, scenes, props) on the left, its shots in a row (one take: each
// continues the one before), on the timeline. studio: true creates rich Film Studio Cast/Scenes/Props cards and only wires
// assets that already have uploaded files (never blocking renders with empty asset slots). → { group, character, shots: [ids] } or null
export function lay(api, plan, S, { ups = [], studio = false } = {}) {
  const before = api.snapshot();
  const doc = api.doc();
  const room = BOARD.NODES - doc.nodes.length;
  const extraAssets = studio ? (plan.cast?.length || 0) + (plan.scenes?.length || 0) + (plan.props?.length || 0) : (plan.character ? 1 : 0);
  if (room < plan.shots.length + Math.max(3, extraAssets + 2)) { api.say(`This project has room for ${room} more cards: start a new film.`, 'bad'); return null; }
  const right = doc.nodes.length ? Math.max(...doc.nodes.map((n) => n.x + (n.type === 'group' ? n.w : 340))) + 160 : 0;
  const top = doc.nodes.length ? Math.min(...doc.nodes.map((n) => n.y)) : 0;
  const x0 = right, y0 = top;
  const step = 380;
  const made = [];
  const assetNodes = [];

  if (studio) {
    // Build Cast, Scenes & Props asset cards from the AI breakdown (first character receives any upfront uploaded files)
    const seen = new Set();
    const pushAsset = (name, look, role, files = []) => {
      const clean = String(name || '').trim().slice(0, BOARD.NAME);
      if (!clean || seen.has(clean.toLowerCase())) return null;
      seen.add(clean.toLowerCase());
      const node = {
        id: newNodeId('n'), type: 'character', x: x0 + 40, y: y0 + 90 + assetNodes.length * 165,
        name: clean, title: clean, ups: files.slice(0, BOARD.CHAR_FILES),
        ...(role === 'scene' || role === 'prop' ? { role } : {}),
        ...(look ? { desc: String(look).slice(0, 300) } : {}),
      };
      assetNodes.push(node);
      made.push(node);
      return node;
    };
    const castList = Array.isArray(plan.cast) && plan.cast.length ? plan.cast : (plan.character ? [plan.character] : []);
    castList.forEach((c, idx) => pushAsset(c.name, c.look, 'character', idx === 0 ? ups : []));
    if (!castList.length && ups.length) pushAsset(S.name || 'Lead', '', 'character', ups);
    for (const sc of Array.isArray(plan.scenes) ? plan.scenes : []) pushAsset(sc.name, sc.look, 'scene');
    for (const pr of Array.isArray(plan.props) ? plan.props : []) pushAsset(pr.name, pr.look, 'prop');
  } else if (plan.character) {
    const ch = { id: newNodeId('n'), type: 'character', x: x0 + 40, y: y0 + 90, name: plan.character.name, ups: ups.slice(0, BOARD.CHAR_FILES), title: plan.character.name };
    assetNodes.push(ch);
    made.push(ch);
  }
  const char = assetNodes[0] || null;
  const bibleLines = plan.bible ? [
    plan.bible.style ? `Style: ${plan.bible.style}` : '',
    plan.bible.world ? `World & props: ${plan.bible.world}` : '',
    plan.bible.sound ? `Sound: ${plan.bible.sound}` : '',
  ].filter(Boolean) : [];
  const noteY = y0 + (assetNodes.length ? 90 + assetNodes.length * 165 + 40 : 90);
  const note = { id: newNodeId('n'), type: 'note', x: x0 + 40, y: noteY, w: 280, title: 'The film', text: [plan.logline, ...bibleLines, char && plan.character?.look ? `${char.name}: ${plan.character.look}` : ''].filter(Boolean).join('\n\n') };
  made.push(note);
  const sx = x0 + 400;
  const one = S.flow === 'one';
  const wiredAssets = studio ? assetNodes.filter((a) => a.ups.length > 0) : assetNodes;
  const shots = plan.shots.map((s, i) => {
    const meta = {
      ...(s.shotType ? { shotType: s.shotType } : {}),
      ...(s.startsFrom ? { startsFrom: s.startsFrom } : {}),
      ...(s.dialogue ? { dialogue: s.dialogue } : {}),
      ...(s.audio ? { audio: s.audio } : {}),
      ...(s.endsOn ? { endsOn: s.endsOn } : {}),
      ...(s.score ? { score: s.score } : {}),
      ...(s.critique ? { critique: s.critique } : {}),
      ...(Array.isArray(s.assets) && s.assets.length ? { assets: s.assets } : {}),
    };
    let prompt = s.prompt;
    if (studio) {
      // Strip @ from unwired assets so shots render cleanly without blocking when optional reference photos aren't uploaded
      for (const a of assetNodes) if (!a.ups.length && a.name) prompt = tagName(prompt, a.name, false);
    }
    const n = {
      id: newNodeId('n'), type: 'video', x: sx + i * step, y: y0 + 90, title: s.title.slice(0, BOARD.LABEL),
      tool: one && i > 0 ? 'extend' : wiredAssets.length ? 'refs' : 'text',
      model: S.model, res: S.res, seconds: s.seconds || S.seconds, ratio: S.ratio, draft: false, upRes: '4k', prompt, takes: [], take: 0,
      ...(Object.keys(meta).length ? { meta } : {}),
    };
    fitNode(n, { down: api.ctx.down(), hevc: api.ctx.hevc });
    return n;
  });
  made.push(...shots);
  const width = sx + shots.length * step - x0 + 20;
  const height = Math.max(800, noteY - y0 + 260);
  const group = { id: newNodeId('g'), type: 'group', x: x0, y: y0, w: width, h: height, title: plan.title.slice(0, BOARD.LABEL), tone: 'tungsten' };
  doc.nodes.unshift(group);
  doc.nodes.push(...made);
  // (2026-12-02) Video-only visual anchoring:
  // - One take: each shot extends the previous shot's last frame + clip, and Shot 3+ also anchor to Shot 1 to prevent drift.
  // - Drama cuts: Shot 1 renders first as the visual anchor; Shots 2..N run in parallel locked to Shot 1's clip + frame.
  const maxImg = modelSpan(S.model, { down: api.ctx.down() }).img || 0;
  const charImgs = ups.length;
  const canAnchorCut = !one && maxImg >= charImgs + 1;
  const canAnchorLong = one && maxImg >= charImgs + 2;
  shots.forEach((s, i) => {
    if (one && i > 0) doc.edges.push({ id: newNodeId('e'), from: shots[i - 1].id, to: s.id, port: 'source' });
    if (one && i >= 2 && canAnchorLong) doc.edges.push({ id: newNodeId('e'), from: shots[0].id, to: s.id, port: 'anchor' });
    if (!one && i > 0 && canAnchorCut) doc.edges.push({ id: newNodeId('e'), from: shots[0].id, to: s.id, port: 'anchor' });
    for (const a of wiredAssets) doc.edges.push({ id: newNodeId('e'), from: a.id, to: s.id, port: 'refs' });
  });
  for (const s of shots) if (doc.timeline.length < BOARD.TIMELINE) doc.timeline.push({ id: newNodeId('t'), node: s.id });
  if (/^Untitled (board|film)$/.test(api.title())) api.setTitle(plan.title);
  api.pushUndo(before);
  api.render();
  api.dirty();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => api.fit());
  return { group: group.id, character: char?.id || null, shots: shots.map((s) => s.id) };
}
// Pure helper: builds a fresh Film Studio project doc from a plan (used by the Film Studio landing composer to jump straight in)
export function buildStudioDoc(plan, S, { ups = [], down = new Set(), hevc = null } = {}) {
  const doc = { v: 1, view: { x: 0, y: 0, z: 1 }, nodes: [], edges: [], timeline: [] };
  let title = plan.title || 'Untitled film';
  const shim = {
    doc: () => doc,
    snapshot: () => '',
    pushUndo: () => {},
    render: () => {},
    dirty: () => {},
    fit: () => {},
    say: () => {},
    title: () => title,
    setTitle: (t) => { title = t; },
    ctx: { down: () => down, hevc },
  };
  const laid = lay(shim, plan, S, { ups, studio: true });
  if (!laid) return null;
  doc.film = {
    at: Date.now(),
    auto: S.autoRun === true,
    draft: S.autoRun !== true,
    stage: S.autoRun === true ? 'storyboard' : 'assets',
    logline: plan.logline || '',
    sourceIdea: S.idea || '',
    sourceMode: S.source === 'script' ? 'script' : S.source === 'remake' ? 'remake' : 'idea',
    style: S.style || '',
    customStyle: !S.style && S.customStyle ? S.customStyle : '',
    kind: S.kind || '',
    skill: S.skill || '',
    ...(plan.notes ? { notes: plan.notes } : {}),
    flow: S.flow === 'one' ? 'one' : 'cuts',
    dialogue: S.dialogue !== false,
    bible: plan.bible || null,
    join: null,
    key: '',
  };
  return { doc, title: plan.title || 'Untitled film', shots: laid.shots };
}
export { kindOf };
