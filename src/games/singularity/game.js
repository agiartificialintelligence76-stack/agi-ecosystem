// SINGULARITY: steer the arc in Comet Keeper or tap the core in Classic.
// Each pass makes compute (FLOPs). Build the machines that
// think for you, install upgrades, catch Eureka sparks, read her log as she wakes up, and at 1Qa FLOPs go through the
// singularity: a new mind, with Insight that makes everything faster forever. No end: it keeps thinking while you're
// away (at half speed, up to 8 hours) and your mind stays on this device.
//
// The arcade kit's shell is the frame (top bar with FLOPs/s and Insight, the title, cards, toasts, sound, the play
// counter); ./econ.js has the rules, ./core.js draws the core, ./ui.js the panel, ./demo.js plays `?demo`.
import '../kit/kit.css';          // the kit's frame first, so this game's own styles come after it in the cascade
import './style.css';
import './keeper.css';
import { createObservatory } from './observatory.js';
import { createKeeper, titleArt } from './keeper.js';
import { createCarillon } from './carillon.js';
import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { fitCanvas } from '../kit/canvas.js';
import { createLoop } from '../kit/loop.js';
import { keyboard } from '../kit/input.js';
import { Hitstop, rng } from '../kit/fx.js';
import { orbit, launch, drift, syzygyRatio } from './orbit.js';
import { REWORK, DEMO, SEED, REDUCED } from '../kit/env.js';
import { GENS, N, EUREKA, AWAY, STAGES, UPGRADE_BY_ID, PERK_BY_ID, TAPS_PER_SECOND, INSIGHT_BONUS } from './data.js';
import * as E from './econ.js';
import { COMET, logLine, HELLO, WELCOME, FIRST, STAGE_LINES, FRENZY_LINES, LUMP_LINES, READY_LINE, ASCEND_LINES, PERK_LINE, AWAY_LINES } from './lines.js';
import { toSave, fromSave } from './save.js';
import * as F from './format.js';
import { Core } from './core.js';
import { createUI, FACE } from './ui.js';
import { demoMind, DemoAI, DEMO_LOOP } from './demo.js';
import { makeSounds, MUSIC } from './audio.js';
import { glyphEl } from './icons.js';

function glyphNode(name, color, cls = 'sg-chip-icon') {
  const n = glyphEl(name, color);
  if (cls) n.classList.add(cls);
  return n;
}

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'singularity', name: 'SINGULARITY', root, pausable: false,
  howTo: {
    intro: REWORK ? 'Raise a star kitten. Each pass gives you FLOPs to help it evolve. Your machines keep working while you’re away.' : "Grow AGI-1's mind from one spark of compute to the singularity. She keeps thinking while you're away.",
    steps: [
      ...(REWORK ? [['Catch the comet', 'Drag or use Left and Right to steer the mint paddle to the white dots. Each catch sends the comet through the core. Catch it near a tip to bend the next flight.'], ['Light the ring', 'A catch lights the nearest crystal. Collect all five for a 48× payout. A miss breaks your chain but keeps your crystals. Each set charts a new sky. Tap the crystals to see its optional gold challenge.'], ['Syzygy Overdrive', 'Consecutive curved passes and crystal streaks ignite Syzygy Overdrive: ×2 comet yield and bonus Radiant Star-Comets.']] : [['Tap the core', 'Every tap makes FLOPs: compute, her only currency.']]),
      ['Build machines', 'Machines make FLOPs each second. At 10, 25, 50 and 100 copies, that machine doubles its output.'],
      ['Install upgrades', REWORK ? 'Boost your comet, a machine or the whole workshop.' : 'They make your taps, one kind of machine, or everything at once faster.'],
      ['Catch Eureka sparks', 'A golden spark drifts by every minute or two: tap it for a ×7 Frenzy or a burst of FLOPs.'],
      ['Reach the singularity', 'At 1Qa FLOPs she can start over as a new mind with Insight: +2% to everything, forever, and perks.'],
    ],
    touch: [[REWORK ? 'Drag' : 'Tap', REWORK ? 'Steer the arc' : 'The core, or a machine to build it'], ['Hold', 'A machine: keep building'], ['Tap the spark', 'Catch a Eureka']],
    keys: [[REWORK ? 'Arrows' : 'Space', REWORK ? 'Steer the arc' : 'Tap the core'], ['1 – 9', 'Build that machine'], ['B', 'Build ×1 · ×10 · ×100 · MAX'], ['U', 'Upgrades'], ['E', 'Catch a Eureka spark']],
  },
  onPause: () => save(),
  onRestart: () => shell.resume(),
});
const sound = REWORK ? createCarillon(shell.audio) : makeSounds(shell.audio);
const music = REWORK ? sound.music : MUSIC();
if(REWORK)root.classList.add('sg-keeper');
const rnd = rng(SEED || (DEMO ? 7 : (Math.random() * 2 ** 32) >>> 0));

// ---------- the mind ----------
const kept = DEMO ? null : fromSave(shell.store.read().mind);
let s = DEMO ? demoMind(rnd) : kept ? kept.mind : E.newMind();
let r = E.rates(s);
let amount = DEMO ? 1 : kept ? kept.ui.amount : 1;
let tab = DEMO ? 'build' : kept ? kept.ui.tab : 'build';
let eureka = null;               // { x, y, age, life, … } while a spark drifts by
let started = false, hiddenAt = 0, saveIn = 5, lastLog = E.logCount(s), streak = 0, lastTap = 0, folding = -1, demoClock = 0;
let comet = REWORK ? orbit() : null;
const hitstop = new Hitstop();
let activePointer=null;
let pulse = { time: 0, combo: 0, attempt: -1 };
const gate = E.tapGate(TAPS_PER_SECOND);
const refresh = () => { r = E.rates(s); };

// ---------- the screen ----------
const canvas = el('canvas', { 'aria-hidden': 'true' });
const g = {
  get comet() { return comet; }, get s() { return s; }, get r() { return r; }, get amount() { return amount; }, get tab() { return tab; },
  act: { tab: setTab, amount: setAmount, build, install, learn, ascend: askAscend, erase: askErase, sfx: (n) => sound[n]?.(), help: () => shell.showHowTo() },
};
const ui = createUI(g);
const observatory = comet && createObservatory();
const keeper = comet && createKeeper(shell,ui,g,DEMO?null:shell.store.read().keeper);
shell.stage.append(canvas, ui.root);
const core = new Core({ rnd: rng((SEED || 7) + 11), reduced: REDUCED, demo: DEMO });
const view = fitCanvas(canvas, { maxDpr: 2, onResize: (v) => { core.resize(v.w, v.h, v.dpr); layout(); } });
core.resize(view.w, view.h, view.dpr);
core.setForm(E.stageOf(s.run));
function layout() {
  const st = shell.stage.getBoundingClientRect();
  const v = ui.view.getBoundingClientRect();
  if (comet) {
    const rect=ui.dial.getBoundingClientRect();
    const w=Math.max(40,rect.width),h=Math.max(40,rect.height);
    core.setView(rect.left-st.left,rect.top-st.top,w,h);
    core.cy=core.view.y+h/2;
    core.sceneHeight=v.bottom-st.top;
    core.dial=Math.min(w,h)*.393;
    core.reach=core.dial;
    core.R=core.dial*.37;
    return;
  }
  core.setView(v.left - st.left, v.top - st.top, Math.max(40, v.width), Math.max(80, v.height), ui.readout.offsetHeight + 8);
  // the readout under the orbits, the bubble over them, the hint under the core
  ui.root.style.setProperty('--readout-top', `${(core.low).toFixed(1)}px`);
  ui.say.over(core.cy - core.view.y - core.reach);
  ui.root.style.setProperty('--core-bottom', `${(core.cy - core.view.y + core.R * 1.2).toFixed(1)}px`);
}
if (typeof ResizeObserver === 'function') new ResizeObserver(() => layout()).observe(ui.view);
addEventListener('resize', layout);
document.fonts?.ready?.then(() => { core.invalidate(); layout(); });
document.fonts?.load?.("900 40px 'AK Display'").then(() => core.invalidate()).catch(() => {});
let silLoading = false;
function loadSilhouette() {
  if (comet || silLoading) return;
  silLoading = true;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => core.setSilhouette(img);
  img.src = '/images/landing/agi1-cutout.webp';
}
if (E.stageOf(s.run) >= 4) loadSilhouette();

// the HUD chips in the kit's bar
const chipRate = shell.chip('FLOPs/s', '0', { fmtFn: (v) => v });
const chipInsight = shell.chip('Insight', '0', { fmtFn: (v) => v, accent: true });
const meterSyzygy = comet ? shell.meter('Syzygy', { tone: 'gold' }) : null;
// on a narrow phone the chips keep a glyph instead of their words (the rate says /s itself)
chipRate.node.classList.add('sg-chip-rate');
chipInsight.node.classList.add('sg-chip-insight');
chipRate.node.prepend(glyphNode('spark', '#ffc933'));
chipInsight.node.prepend(glyphNode('nature', '#3ff0c3'));
chipRate.node.setAttribute('aria-label', 'FLOPs per second');
if(comet)chipRate.hide(true);
chipInsight.node.setAttribute('aria-label', 'Insight');
let hudIn = 0;
function hud(dt) {
  hudIn -= dt;
  if (hudIn > 0) return;
  hudIn = 0.25;
  chipRate.set(`${F.rate(r.total)}/s`);
  chipInsight.set(F.count(s.insight));
  chipInsight.hide(!(s.insight > 0 || s.ready));
}

// ---------- taps ----------
function steer(e) {
  if (!playing() || core.fold >= 0) return;
  const box=shell.stage.getBoundingClientRect();
  const dx=e.clientX-box.left-core.cx,dy=e.clientY-box.top-core.cy;
  if(Math.hypot(dx,dy)>6) comet.aim=Math.atan2(dy,dx);
  launch(comet);ui.hint(false);
}
if(REWORK){
  ui.root.classList.add('sg-orbit');
  ui.tapzone.setAttribute('aria-label','Drag to catch the comet');
  ui.root.querySelector('.sg-tip').textContent='Build a Spark Notebook at 15 FLOPs. It keeps thinking while you’re away.';
  ui.root.querySelector('.sg-hint').textContent='Drag the arc, then follow the dots';
  addEventListener('blur',()=>{comet.keys=0;activePointer=null});
  ui.tapzone.addEventListener('pointermove',e=>{if(e.pointerId===activePointer)steer(e)});
  ui.tapzone.addEventListener('lostpointercapture',()=>{activePointer=null});
}

ui.tapzone.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || !playing()) return;
  e.preventDefault();
  const st = shell.stage.getBoundingClientRect();
  if(comet){
    activePointer=e.pointerId;ui.tapzone.setPointerCapture(activePointer);steer(e);return;
  }
  tapAt(e.clientX - st.left, e.clientY - st.top);
});
ui.tapzone.addEventListener('click', (e) => { if (e.detail === 0) tapAt(core.cx, core.cy); });   // Enter on the button
ui.eurekaBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); catchEureka(); });
ui.eurekaBtn.addEventListener('click', (e) => { if (e.detail === 0) catchEureka(); });

const playing = () => (shell.state === 'play' || DEMO) && folding < 0;
function tapAt(x, y) {
  if (!playing()) return;
  if (comet) {
    if (core.fold < 0) { launch(comet); ui.hint(false); }
    return;
  }
  if (eureka && Math.hypot(x - eureka.x, y - eureka.y) < 44) { catchEureka(); return; }
  const now = performance.now() / 1000;
  if (!gate(now)) return;
  streak = now - lastTap < 0.45 ? streak + 1 : 0;
  lastTap = now;
  const v = E.tapCore(s, r);
  if (!DEMO && E.syncPulse(pulse)) {
    core.shock(core.R, core.R * 2.6, '#69fdf2');
    shell.haptic(12);
    if (pulse.combo === 3) {
      award('singularity');
      const gain = Math.max(r.base * 4, r.tap * 12);
      s.flops += gain; s.all += gain; s.run += gain;
      core.eurekaBurst(core.cx, core.cy, true);
      sound.eureka(true);
      shell.toast('Fusion · +' + F.flops(gain) + ' FLOPs', 'good');
    } else {
      core.float(core.cx, core.cy - core.R, 'SYNC ' + pulse.combo + '/3', { c: '#75fff0', size: 17, life: .9, rise: 20 });
      sound.milestone();
    }
  }
  const streakUp = [25, 50, 100, 200, 400].includes(streak);
  core.tap(x, y, `+${F.flops(v)}`, { frenzy: s.frenzy > 0, big: streakUp });
  sound.tap(streak);
  if (streakUp) {
    core.float(core.cx, core.cy + core.R * 1.25, `STREAK ${streak}`, { c: '#3ff0c3', size: Math.min(20, core.R * 0.34), life: 1.2, rise: 30 });
    core.burst(core.cx, core.cy, 18, ['#3ff0c3', '#fffaf0', '#ffc933'], [120, 320], [0.4, 0.8], [2, 4]);
    sound.milestone();
  }
  if (s.taps === 6) ui.hint(false);
  if (streak % 5 === 0) shell.haptic(6);
}

// ---------- building, installing, learning ----------
function setTab(t) {
  tab = t;
  if (t === 'log') { ui.logOpened(s.seen); s.seen = E.logCount(s); }
  ui.showTab(t);
}
function setAmount(a) {
  amount = a;
  sound.select();
  ui.frame(true);
}
function build(k, { hold = false } = {}) {
  if (!playing()) return;
  const before = s.owned[k];
  const n = E.build(s, k, amount);
  if (!n) {
    if (!hold) {
      sound.nope();
      ui.shake(ui.row(k));
      const shortage = E.plan(s, k, amount).cost - s.flops;
      shell.toast(F.need(shortage) + ' more FLOPs needed', 'warn', 1350);
    }
    return;
  }
  const m0 = E.milestones(before), m1 = E.milestones(s.owned[k]);
  refresh();
  core.built(k, n);
  ui.flashRow(k, m1 > m0);
  if (DEMO) ui.scrollToRow(k);
  if (m1 > m0) {
    const x = 2 ** (m1 - m0);
    core.float(core.cx, core.cy - core.R * 1.7, `${GENS[k].many.toUpperCase()} x${x}`, { c: '#3ff0c3', size: Math.min(20, core.R * 0.32), life: 1.5, rise: 36 });
    sound.milestone();
  } else sound.build(k, n > 1);
  if (!s.firsts.has(k)) { s.firsts.add(k); if (!DEMO) ui.say(FIRST[k]); }
  ui.frame(true);
}
function install(id) {
  if (!playing()) return;
  if (!E.install(s, id)) { sound.nope(); ui.shake(ui.upCard(id)); return; }
  refresh();
  sound.upgrade();
  core.pulseV += 1.5;
  core.shock(core.R * 0.8, core.R * 2.4, '#3ff0c3', 0.6, 3);
  core.float(core.cx, core.cy - core.R * 1.7, UPGRADE_BY_ID[id].name.toUpperCase(), { c: '#ffc933', size: Math.min(19, core.R * 0.3), life: 1.5, rise: 36 });
  ui.frame(true);
}
function learn(id) {
  if (!E.learn(s, id)) { sound.nope(); ui.shake(ui.perkBtn(id)); return; }
  refresh();
  sound.perk();
  core.float(core.cx, core.cy - core.R * 1.7, PERK_BY_ID[id].name.toUpperCase(), { c: '#3ff0c3', size: Math.min(20, core.R * 0.32), life: 1.6, rise: 36 });
  core.pulseV += 2;
  if (s.perks.size === 1) ui.say(PERK_LINE, 5200, { tag: 'Perk learned' });
  save();
  ui.frame(true);
}

// ---------- Eureka sparks ----------
function spawnEureka() {
  // it drifts across the band of the orbits: never under her bubble or the readout
  const v = core.view, pad = 40;
  const left = rnd.next() < 0.5;
  const band = Math.max(30, core.reach * 0.85);
  const yy = () => core.cy - band + rnd.next() * band * 2;
  const x0 = left ? v.x + pad : v.x + v.w - pad, x1 = left ? v.x + v.w - pad : v.x + pad;
  eureka = {
    x0, y0: yy(), x1, y1: yy(), x: x0, y: 0, age: 0, life: EUREKA.life, wob: rnd.next() * 6.28,
    trail: Array.from({ length: 16 }, () => ({ x: 0, y: 0, on: false })), head: 0, drop: 0,
  };
  if (DEMO) { eureka.x0 = core.cx - core.R * 2.6; eureka.x1 = core.cx + core.R * 3.2; eureka.y0 = core.cy - core.R * 1.4; eureka.y1 = core.cy - core.R * 0.6; }
  moveEureka(0);
  ui.eurekaBtn.hidden = false;
  sound.eurekaAppear();
}
function moveEureka(dt) {
  const e = eureka;
  e.age += dt;
  const k = Math.min(1, e.age / e.life);
  e.x = e.x0 + (e.x1 - e.x0) * k;
  e.y = e.y0 + (e.y1 - e.y0) * k + Math.sin(e.age * 2.2 + e.wob) * 16;
  if ((e.drop += dt) > 0.045) {
    e.drop = 0;
    const p = e.trail[e.head];
    p.x = e.x; p.y = e.y; p.on = true;
    e.head = (e.head + 1) % e.trail.length;
  }
}
function catchEureka() {
  if (!eureka || !playing()) return;
  const { x, y } = eureka;
  eureka = null;
  ui.eurekaBtn.hidden = true;
  const got = E.catchEureka(s, r, rnd.next(), DEMO ? (s.eurekas === 21 ? 'frenzy' : 'lump') : null);
  refresh();
  core.eurekaBurst(x, y, got.kind === 'frenzy');
  sound.eureka(got.kind === 'frenzy');
  shell.haptic([10, 30, 16]);
  s.nextEureka = DEMO ? 9 + rnd.next() * 3 : E.eurekaGap(r, rnd.next());
  if (got.kind === 'frenzy') {
    core.float(x, y - 10, `FRENZY x${got.x}`, { c: '#ff4da6', size: 26, life: 1.4, rise: 60 });
    ui.say(rnd.pick(FRENZY_LINES), 4600, { now: true, tag: `Frenzy ×${got.x} · ${got.seconds}s` });
  } else {
    core.float(x, y - 10, `+${F.flops(got.flops)}`, { c: '#ffc933', size: 30, life: 1.5, rise: 70 });
    ui.say(rnd.pick(LUMP_LINES), 4600, { now: true, tag: `Eureka · +${F.flops(got.flops)}` });
  }
}

// ---------- the singularity ----------
function askAscend() {
  if (!E.canAscend(s)) { sound.nope(); return; }
  const gain = E.insightGain(s);
  const now = Math.round(s.insight * INSIGHT_BONUS * 100), then = Math.round((s.insight + gain) * INSIGHT_BONUS * 100);
  const go = el('button', { class: 'ak-btn ak-btn-primary', type: 'button', 'data-ak-first': true }, 'Go singular');
  const no = el('button', { class: 'ak-btn ak-btn-sm ak-btn-ghost', type: 'button' }, 'Not yet');
  go.addEventListener('click', () => { shell.closeCard(); ascend(); });
  no.addEventListener('click', () => shell.closeCard());
  const rankTag = keeper ? el('p', `ak-rank is-rank-${keeper.rank.toLowerCase().replace('+', 'plus')}`, el('span', 'ak-rank-kicker', 'RANK'), el('b', null, keeper.rank)) : null;
  const card = el('div', 'ak-card sg-card',
    el('p', 'ak-card-kicker', 'The singularity'),
    rankTag,
    el('h2', 'ak-card-title', 'Start a new mind?'),
    el('p', 'sg-card-big', el('b', null, `+${F.count(gain)}`), ' Insight'),
    el('p', 'sg-card-sub', `Everything gets ${then}% faster, forever (${now}% now).`),
    el('ul', 'sg-card-list',
      el('li', 'is-keep', glyphNode('check', '#3ff0c3', ''), el('span', null, REWORK ? 'Kept: Insight, perks, log, stats and your star atlas' : 'Kept: Insight, perks, her log and your stats')),
      el('li', 'is-lose', glyphNode('again', '#e4d9ff', ''), el('span', null, s.perks.has('total') ? 'Starts over: FLOPs and machines (your upgrades stay: Total Recall)' : 'Starts over: FLOPs, machines and upgrades'))),
    el('div', 'ak-say', el('img', { src: FACE, alt: '', width: 46, height: 46 }), el('p', null, el('span', 'ak-sr', 'AGI-1: '), 'i\'ll remember you. i promise 💜')),
    el('div', 'ak-card-actions', go, no));
  shell.card(card, { label: 'Start a new mind?' });
}
function ascend() {
  if (!E.canAscend(s)) return;
  folding = 1.35;              // the reset happens under the flash
  eureka = null;
  ui.eurekaBtn.hidden = true;
  core.fold0(0);
  sound.ascend();
  if (keeper) shell.audio.fanfare(keeper.rank);
}
function ascendNow() {
  if (REWORK) { comet=orbit(); keeper.restore(comet); ui.hint(true); }
  pulse = { time: 0, combo: 0, attempt: -1 };
  const gain = E.ascend(s);
  refresh();
  lastLog = E.logCount(s);
  s.nextEureka = Math.max(s.nextEureka, 25);
  ui.say(rnd.pick(ASCEND_LINES), 5600, { now: true, tag: `Singularity #${s.sing} · +${gain} Insight` });
  setTab(s.sing === 1 ? 'insight' : 'build');
  if (s.sing === 1) ui.selectPerk(null);
  save();
}
function askErase() {
  const yes = el('button', { class: 'ak-btn sg-btn-danger', type: 'button' }, 'Erase it all');
  const no = el('button', { class: 'ak-btn ak-btn-primary', type: 'button', 'data-ak-first': true }, 'Keep my mind');
  yes.addEventListener('click', () => { shell.closeCard(); erase(); });
  no.addEventListener('click', () => shell.closeCard());
  shell.card(el('div', 'ak-card sg-card',
    el('p', 'ak-card-kicker', 'Erase this mind'),
    el('h2', 'ak-card-title', 'Start from nothing?'),
    el('p', 'sg-card-sub', 'Everything here is deleted from this device: FLOPs, machines, Insight, perks and her log. It can\'t be undone.'),
    el('div', 'ak-card-actions', no, yes)), { label: 'Erase this mind?' });
}
function erase() {
  if(REWORK){comet=orbit();keeper.reset();}
  pulse = { time: 0, combo: 0, attempt: -1 };
  s = E.newMind();
  refresh();
  eureka = null;
  ui.eurekaBtn.hidden = true;
  lastLog = 0;
  core.setForm(0);
  shell.store.update((d) => { delete d.mind; delete d.keeper; });
  setTab('build');
  ui.say(REWORK ? COMET.hello : HELLO, 6000, { now: true });
  ui.hint(true);
  save();
}

// ---------- every step ----------
function volley(dt) {
  const before=comet.lit.filter(Boolean).length;
  const hit=drift(comet,dt,DEMO);
  if(!hit)return;
  const payout=E.tapCore(s,r)*(hit.effectivePower || hit.power);
  const bonus=payout-r.tap;
  s.flops+=bonus;s.all+=bonus;s.run+=bonus;
  const a=comet.ripples.at(-1).angle;
  const x=core.cx+Math.cos(a)*core.dial*.83,y=core.cy+Math.sin(a)*core.dial*.83;
  observatory.hit(hit,core.t,a);
  keeper.impact(comet,hit);
  sound.impact({...hit,chain:comet.chain,fresh:hit.full || comet.lit.filter(Boolean).length>before});
  if(!hit.caught){
    core.float(x,y,'+'+F.flops(payout),{c:'#ffa8a8',size:14,life:.65,rise:12});
    return;
  }
  shell.audio.comboChime(comet.chain,{base:hit.syzygyActive?523.25:440,vol:.11});
  core.tap(x,y,'+'+F.flops(payout),{frenzy:s.frenzy>0 || hit.syzygyActive,big:hit.full || hit.starComet || hit.syzygyTriggered});
  if(hit.syzygyTriggered){
    if(!DEMO) hitstop.hit(.055);
    shell.audio.fever(true);
    shell.audio.sfx('shimmer',{pitch:1.15});
    core.shock(core.R*.7,core.R*3.1,'#ffc933',.65,4);
    core.eurekaBurst(core.cx,core.cy,true);
    shell.haptic([12,24,18]);
  } else if(hit.starComet){
    if(!DEMO) hitstop.hit(.045);
    shell.audio.sfx('crit',{pitch:1.1});
    shell.audio.sfx('parry',{pitch:1.2});
    core.shock(core.R*.8,core.R*2.5,'#7df7e0',.45,3);
    shell.haptic([10,20]);
  }
  if(hit.full){
    if(!DEMO){ award('singularity'); save(); hitstop.hit(.05); }
    core.eurekaBurst(core.cx,core.cy,true);
    shell.haptic([10,30,18]);
  }else if(!hit.syzygyTriggered && !hit.starComet) shell.haptic(6);
}

let checkIn = 0;
function step(dt) {
  if (folding >= 0) {
    folding -= dt;
    if (folding < 0) { if (DEMO) demoReset(); else ascendNow(); }
    return;
  }
  if(comet && !hitstop.step(dt)) volley(dt);
  if (!DEMO) pulse.time += dt;
  if (E.tick(s, dt, r)) { refresh(); sound.frenzyEnd(); }
  if (eureka) {
    moveEureka(dt);
    if (eureka.age >= eureka.life) { eureka = null; ui.eurekaBtn.hidden = true; s.nextEureka = DEMO ? 6 : E.eurekaGap(r, rnd.next()); }
  } else if ((s.nextEureka -= dt) <= 0) spawnEureka();
  if ((checkIn -= dt) <= 0) { checkIn = 0.1; checks(); }
  if (DEMO) {
    ai.step(dt, demoApi);
    if ((demoClock += dt) >= DEMO_LOOP) { demoClock = 0; folding = 1.35; eureka = null; core.fold0(E.stageOf(demoStart().run)); }
  } else if ((saveIn -= dt) <= 0) { saveIn = 5; save(); }
}
function checks() {
  const st = E.stageOf(s.run);
  if (st > s.stage) {
    s.stage = st;
    core.formUp(st);
    sound.stage();
    ui.say(STAGE_LINES[st], 5200, { now: true, tag: `New form · ${STAGES[st].name}` });
  }
  if (st >= 4) loadSilhouette();
  const lc = E.logCount(s);
  if (lc > lastLog) {
    for (let i = lastLog; i < lc; i++) ui.say(logLine(i, REWORK), 5200, { tag: `Log #${i + 1}` });
    lastLog = lc;
    sound.line();
    if (s.perks.has('recall')) refresh();
    if (tab === 'log') s.seen = lc;
  }
  if (!s.ready && E.canAscend(s)) {
    s.ready = true;
    ui.say(READY_LINE, 7000, { tag: 'The singularity is open' });
    sound.stage();
  }
}

// ---------- the demo ----------
const ai = new DemoAI(rnd);
const demoApi = {
  get s() { return s; }, get r() { return r; }, get eureka() { return eureka; },
  get cx() { return core.cx; }, get cy() { return core.cy; }, get R() { return core.R; },
  tap: (x, y) => tapAt(x, y), catchEureka: () => catchEureka(), build: (k) => build(k), install: (id) => install(id),
};
let demoSeed = SEED || 7;
const demoStart = () => demoMind(rng(demoSeed));
function demoReset() {
  demoSeed += 1;
  s = demoStart();
  refresh();
  lastLog = E.logCount(s);
}

// ---------- saving, coming back ----------
function save() {
  if (DEMO || !started) return;
  try { shell.store.update((d) => { d.mind = toSave(s, { at: Date.now(), ui: { tab, amount } }); if(keeper)d.keeper=keeper.snapshot(); }); } catch { /* storage full or blocked: this visit only */ }
}
addEventListener('pagehide', save);
addEventListener('beforeunload', save);
// the tab hidden: the kit pauses (and we save); back: no pause card for an idle game, and the time away counts
document.addEventListener('visibilitychange', () => {
  if (DEMO) return;
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); save(); return; }
  if (shell.state === 'pause') shell.resume();
  if (!hiddenAt || !started) return;
  const away = (Date.now() - hiddenAt) / 1000;
  hiddenAt = 0;
  welcomeBack(away, { quiet: away < AWAY.min * 4 });
});
function welcomeBack(away, { quiet = false } = {}) {
  if (!(away > 1)) return;
  const gain = E.awayGain(s, away, r);
  E.applyAway(s, gain);
  refresh();
  if (!(gain.flops > 0) || away < AWAY.min) return;
  if (quiet) { shell.toast(`+${F.flops(gain.flops)} FLOPs while you were away`, 'good'); return; }
  const big = el('p', 'ak-score', `+${F.flops(gain.flops)}`);
  const ok = el('button', { class: 'ak-btn ak-btn-primary', type: 'button', 'data-ak-first': true }, 'Welcome back');
  ok.addEventListener('click', () => { shell.closeCard(); sound.select(); });
  shell.card(el('div', 'ak-card ak-over-card sg-card',
    el('p', 'ak-card-kicker', 'While you were away'),
    big, el('p', 'ak-score-label', 'FLOPs'),
    el('p', 'sg-card-sub', `Away ${F.duration(gain.away)}. She kept thinking at ${Math.round(gain.pct * 100)}% speed${gain.capped ? ` (up to ${Math.round(gain.cap / 3600)} hours)` : ''}.`),
    el('div', 'ak-say', el('img', { src: FACE, alt: '', width: 46, height: 46 }), el('p', null, el('span', 'ak-sr', 'AGI-1: '), rnd.pick(AWAY_LINES))),
    el('div', 'ak-card-actions', ok)), { label: 'While you were away' });
  sound.eureka(false);
}

// ---------- keys ----------
const KEYS = { ...(REWORK?{ArrowLeft:'left',ArrowRight:'right'}:{}), Space: 'tap', ' ': 'tap', b: 'amount', u: 'upgrades', e: 'eureka', i: 'insight', l: 'log' };
for (let i = 1; i <= 9; i++) { KEYS[`Digit${i}`] = `g${i - 1}`; KEYS[`Numpad${i}`] = `g${i - 1}`; }
keyboard(KEYS, {
  blocked: () => shell.state !== 'play' || !shell.root.querySelector('.ak-layer').hidden,
  down(name) {
    if (name === 'left' || name === 'right') {
      if (playing() && core.fold < 0) { comet.keys = name === 'left' ? -1 : 1; ui.hint(false); }
      return;
    }
    if (name === 'tap') tapAt(core.cx + (rnd.next() - 0.5) * core.R, core.cy + (rnd.next() - 0.5) * core.R);
    else if (name === 'amount') setAmount([1, 10, 100, 'max'][([1, 10, 100, 'max'].indexOf(amount) + 1) % 4]);
    else if (name === 'upgrades') setTab(tab === 'upgrades' ? 'build' : 'upgrades');
    else if (name === 'insight') setTab(tab === 'insight' ? 'build' : 'insight');
    else if (name === 'log') setTab(tab === 'log' ? 'build' : 'log');
    else if (name === 'eureka') catchEureka();
    else if (name[0] === 'g') {
      const k = Number(name.slice(1));
      if (tab !== 'build') setTab('build');
      if (!ui.row(k).hidden) build(k);
    }
  },
  up(name){if(comet&&(name==='left'||name==='right'))comet.keys=0},
});

// ---------- the title, the start ----------
function start() {
  if (started) return;
  started = true;
  shell.started();
  ui.root.classList.remove('is-title');
  layout();
  if (DEMO) { setTab('build'); return; }
  if (comet) ui.hint(true);
  shell.audio.music(music);
  if (kept) {
    const away = (Date.now() - kept.at) / 1000;
    if (away >= AWAY.min) welcomeBack(away);
    else ui.say(rnd.pick(REWORK ? COMET.welcome : WELCOME));
  } else {
    ui.say(REWORK ? COMET.hello : HELLO, 6500);
    ui.hint(true);
  }
  setTab(tab);
  save();
}
function toTitle() {
  ui.root.classList.add('is-title');
  const extra = kept && kept.mind.all > 0 ? el('div', 'sg-title-meta',
    el('span', 'ak-best', 'FLOPs ever', el('b', null, F.flops(kept.mind.all))),
    kept.mind.insight > 0 ? el('span', 'ak-best', 'Insight', el('b', null, F.count(kept.mind.insight))) : null) : null;
  shell.title({
    logo: ['SINGU', { text: 'LARITY', tone: 'accent' }], tagline: REWORK ? 'Catch comets. Raise a star. Map an endless sky.' : 'One spark of compute. Then everything.',
    play: kept ? 'Continue' : REWORK ? 'Start playing' : 'New mind', onPlay: start, best: null, extra,
    fine: 'Free to play · no wallet needed · your mind stays on this device',
  });
  if(comet)titleArt(root);
}

// ---------- the loop ----------
const W = { owned: null, rate: 0, frenzy: 0, frenzyMax: 0, progress: 0, eureka: null };
createLoop({
  update: step,
  render(_alpha, frameDt) {
    W.pulse = comet ? null : pulse;
    W.owned = s.owned; W.rate = r.total; W.frenzy = s.frenzy; W.frenzyMax = s.frenzyMax;
    W.progress = E.stageProgress(s.run); W.eureka = eureka;
    core.update(frameDt, W);
    const ctx = view.begin(false);
    if(comet){
      const syz = comet.syzygyTimer > 0;
      sound.setState({stage:core.form,chain:comet.chain,frenzy:s.frenzy,syzygy:syz});
      keeper.frame(comet,s);
      meterSyzygy?.set(syzygyRatio(comet), { hot: syz, text: syz ? 'Syzygy ×2' : 'Syzygy' });
      observatory.update(frameDt, syz);
      W.skySeed=DEMO?0:keeper.skySeed;
      observatory.paint(ctx,core,comet,W,!started,DEMO);
    }else core.draw(ctx,W);
    if (eureka) ui.eurekaBtn.style.transform = `translate(${(eureka.x - 32).toFixed(1)}px, ${(eureka.y - 32).toFixed(1)}px)`;
    ui.root.classList.toggle('is-title', shell.state === 'title');
    ui.frame();
    hud(frameDt);
  },
  paused: () => !(shell.state === 'play' || DEMO),
}).start();

layout();
ui.showTab(tab);
if (DEMO) { ui.root.classList.add('is-demo'); start(); }
else toTitle();
if (comet && typeof ResizeObserver === 'function') new ResizeObserver(layout).observe(ui.dial);
