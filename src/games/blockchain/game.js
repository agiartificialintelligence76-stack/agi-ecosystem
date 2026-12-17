// BLOCKCHAIN on agi1.app (2026-11-08): Place blocks. Clear lines. Keep the chain alive.
// An 8 × 8 block puzzle on the arcade kit: drag one of three pieces onto the board (touch, mouse, or 1 2 3 + arrows +
// Space), fill rows and columns to clear them, and keep clearing to grow the CHAIN. This file wires the kit's frame
// (./../kit/shell.js), the input, the loop and the three ways it runs: the player's run, the title's little board
// playing itself, and `?demo` (the arcade's preview: its own player, seeded, silent, forever).
import './style.css';
import { createShell, el } from '../kit/shell.js';
import { award } from '../trophies.js';
import { wire, VEIN_MOVES } from './run.js';
import { fitCanvas } from '../kit/canvas.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { DEMO, SEED, TOUCH, QUERY } from '../kit/env.js';
import { rng, fmt, gradeOf } from '../kit/fx.js';
import { Session } from './session.js';
import { Bot } from './bot.js';
import { createRenderer } from './render.js';
import { createSfx, createMusic } from './sound.js';
import { demoOpening, chooseMove } from './ai.js';
import { endLine, shareText } from './lines.js';
import { PIECE } from './rules.js';

import { REWORK } from '../kit/env.js';
import { shaft, rotate } from './mine.js';
const TAGLINE = REWORK ? 'Tap to rotate. Clear lines to unearth crystals.' : 'Place blocks. Clear lines. Keep the chain alive.';
const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'blockchain', name: 'BLOCKCHAIN', root,
  howTo: {
    intro: REWORK ? 'Excavate every crystal to reach the next shaft. Tap a tray piece to turn it, then drag to place.' : 'Fill whole rows and columns on the 8 × 8 board to clear them. Clear again and again to grow your chain.',
    steps: [
      ['Drag a piece', 'Pick any of your three pieces and drop it on the board. Watch its empty slot for the points you would earn. Red warns of a broken chain.'],
      ['Clear lines', 'A full row or column clears. Clear several in one drop for a much bigger score.'],
      REWORK ? ['Break the rock', 'A full line drops everything above it. Clear crystals directly or let them fall to the floor. Stack the board for cascading clears.'] : ['Complete the circuit', 'Cover both lightning sockets before the tray runs out. The last piece splits off a single block you can tuck into any gap. New tray, new circuit.'],
      ['Keep the chain alive', 'Every clear adds a link and multiplies your points. Three drops in a row without a clear break it.'],
      ['Hold & Vein Overload', 'Press C / Shift or tap HOLD to reserve/swap a piece once per drop. Clearing 2+ lines or lighting both sockets triggers Core Vein Overload for 2× gem and clear value!'],
      ['Mind the room', 'When none of your pieces fits anywhere, the run is over. A new tray comes once all three are placed.'],
    ],
    touch: [['Drag', 'Lift a piece and drop it'], ['Tap HOLD', 'Reserve or swap a piece'], ['Let go off the board', 'It goes back to the tray']],
    keys: [...(REWORK ? [['R', 'Rotate piece']] : []), ['C / Shift', 'Hold / swap piece'], ['Drag', 'Move a piece with the mouse'], ['1 2 3', 'Pick a piece'], ['Arrows', 'Move it'], ['Space', 'Drop it'], ['Esc', 'Put it back'], ['P', 'Pause']],
  },
  onPause: () => { se?.cancelDrag(true); dragId = null; },
  onRestart: () => newRun(),
  onQuit: () => toTitle(),
});

const canvas = el('canvas', { role: 'img', 'aria-label': 'BLOCKCHAIN: the 8 by 8 board and your three pieces' });
const safe = el('div', { class: 'bc-safe', 'aria-hidden': 'true' });
const live = el('p', { class: 'ak-sr', 'aria-live': 'polite' });
shell.stage.append(canvas, safe, live);
const renderer = createRenderer();
const sfx = createSfx(shell.audio);
const music = createMusic();
const scoreChip = shell.chip('Score', 0);
const coreMeter = shell.meter('Core', { tone: 'gold' });
const bestChip = shell.chip('Best', shell.store.best() ?? 0);
let L = null;
let view = null;
view = fitCanvas(canvas, { maxDpr: 2, onResize: () => relayout() });

let mode = 'boot';            // title · play · demo
let se = null;                // the run on the screen (the player's, or the demo's)
let bot = null;               // the demo's player
let attract = null, attractBot = null;
let runs = 0, demoRuns = 0, dragId = null, hover = -1;
const demoRoll = rng(SEED || 7);
const pick = (list) => list[Math.floor((DEMO ? demoRoll.next() : Math.random()) * list.length)];

// ---------- the layout: clear of the kit's bar and the notch ----------
function insets() {
  if (DEMO) return { top: 12, right: 12, bottom: 12, left: 12 };
  const cs = getComputedStyle(safe);
  const px = (v) => parseFloat(v) || 0;
  const bar = shell.bar.getBoundingClientRect();
  const st = canvas.getBoundingClientRect();
  return {
    top: Math.max(bar.bottom - st.top, px(cs.paddingTop)) + 8,
    right: px(cs.paddingRight) + 12, bottom: px(cs.paddingBottom) + 12, left: px(cs.paddingLeft) + 12,
  };
}
function relayout() {
  if (!view) return;
  const before = L;
  L = renderer.layout(view.w, view.h, view.dpr, insets());
  for (const s of [se, attract]) {
    if (!s) continue;
    s.L = L;
    // things in flight were placed for the old size
    if (before && (before.C !== L.C || before.gx !== L.gx || before.gy !== L.gy)) { s.parts.clear(); s.floats.clear(); s.labels = s.labels.filter((l) => l.stay); }
  }
  // the score's chip only where the bar has room (on a phone the big score sits right under it)
  scoreChip.hide(view.w < 640);
  coreMeter.hide(DEMO);
}

// ---------- the player's run ----------
const hooks = {
  sfx: (name, ...a) => sfx[name]?.(...a),
  haptic: (ms) => shell.haptic(ms),
  over: (s) => endRun(s),
  drop: (r) => {
    if (mode !== 'play') return;
    if (r.lines >= 2) award('blockchain');
    if (r.bonus) shell.toast('Circuit complete · bonus block!');
  },
  pick,
};
function newRun() {
  stopAttract();
  dragId = null;
  const seed = SEED && runs === 0 ? SEED : ((Math.random() * 2 ** 31) >>> 0) || 1;
  const kept = shell.store.read();
  se = new Session({ seed, best: shell.store.best(), ticker: Number(kept.confirmed) || 0, hooks });
  se.L = L;
  if (REWORK) shaft(se.s);
  else se.s.sockets = wire(se.s);
  runs++;
  mode = 'play';
  shell.started();
  shell.audio.music(music);
  coreMeter.set(0, { hot: false, text: 'Core' });
  shell.toast(REWORK ? 'Tap to rotate • C/HOLD to swap • 2+ lines = Vein 2×' : 'Cover both bolts for Vein 2× • C/HOLD to swap', '', 3600);
  bestChip.set(shell.store.best() ?? 0);
  if (runs === 1) setTimeout(() => { if (se && se.time < 3 && !se.cleared) se.speak('start', 0, { force: true }); }, 700);
  // a first run ever: a ghost finger shows the first drop, until the player makes one
  if (!Number(kept.runs) && !Number(kept.confirmed)) {
    const mv = chooseMove(se.s);
    if (mv) se.hint = { slot: mv.slot, x: mv.x, y: mv.y, t0: 1.4 };
  }
  announce('A new run. Drag a piece onto the board, or press 1, 2 or 3.');
}
function endRun(s) {
  if (DEMO) { newDemoRun(); return; }
  if (s !== se) return;
  const st = s.s;
  shell.audio.stopMusic();
  const prev = shell.store.best();
  const isBest = st.score > 0 && (prev == null || st.score > prev);
  shell.store.update((d) => {
    d.confirmed = (Number(d.confirmed) || 0) + st.lines;
    d.bestChain = Math.max(Number(d.bestChain) || 0, st.bestChain);
    d.perfects = (Number(d.perfects) || 0) + st.perfects;
  });
  const rank = gradeOf(st.score, [1200, 3500, 7500, 14000]);
  if (rank === 'S+' || rank === 'S' || rank === 'A') shell.audio.fanfare(rank);
  shell.over({
    score: st.score, rank, label: 'points',
    stats: [['Lines', fmt(st.lines)], ['Best chain', `×${Math.max(st.bestChain, 0)}`], ['Blocks placed', fmt(st.pieces)], ['Perfects', fmt(st.perfects)]],
    line: endLine(st.score, isBest, pick, prev),
    share: shareText(st),
    onAgain: () => newRun(),
    onMenu: () => toTitle(),
  });
  bestChip.set(shell.store.best() ?? 0);
  announce(`No room left. ${fmt(st.score)} points, ${st.lines} lines.`);
  if (isBest) s.confetti(L.center.x, L.frame.y + L.C, 80);
}
function announce(text) { live.textContent = text; }

// ---------- the title: its little board plays itself behind the logo ----------
function startAttract() {
  const o = demoOpening(((Math.random() * 1e6) | 0) + 1, { tries: 6, drops: 4 });
  attract = new Session({ seed: o.seed, board: o.board, quiet: true, hooks: { over: () => startAttract() } });
  attract.L = L;
  if (REWORK) shaft(attract.s);
  attractBot = new Bot(attract, { pace: 0.85, firstWait: 0.6 });
}
function stopAttract() { attract = null; attractBot = null; }
function toTitle() {
  mode = 'title';
  shell.audio.stopMusic();
  se?.cancelDrag(true);
  se = null;
  if (!attract) startAttract();
  shell.title({
    logo: ['BLOCK', { text: 'CHAIN', tone: 'accent' }],
    tagline: TAGLINE,
    best: shell.store.best(),
    extra: record(),
    onPlay: () => newRun(),
  });
}
// the player's record under the buttons, once there is one: their longest chain and every block they've confirmed
function record() {
  const d = shell.store.read();
  const parts = [];
  if (Number(d.bestChain) > 0) parts.push(`Best chain ×${Number(d.bestChain)}`);
  if (Number(d.confirmed) > 0) parts.push(`${fmt(Number(d.confirmed))} blocks confirmed`);
  return parts.length ? el('p', 'bc-record', parts.join(' · ')) : null;
}

// ---------- the demo (?demo): its own player, from a half-full board, forever ----------
function newDemoRun() {
  const seed = (SEED || 7) + demoRuns * 7919;
  demoRuns++;
  const o = demoOpening(seed);
  se = new Session({ seed: o.seed, board: o.board, ticker: 1284 + demoRuns * 37, hooks: { over: () => newDemoRun(), pick } });
  se.L = L;
  if (REWORK) shaft(se.s);
  bot = new Bot(se, { firstWait: demoRuns === 1 ? 0.25 : 0.5 });
  mode = 'demo';
}

// ---------- touch and mouse ----------
const playing = () => mode === 'play' && shell.state === 'play' && se && !se.busy;
function slotAt(x, y) {
  if (!L) return -1;
  const m = L.C * 0.18;
  for (let k = 0; k < 3; k++) {
    const sl = L.slots[k];
    if (x >= sl.x - m && x <= sl.x + sl.w + m && y >= sl.y - m && y <= sl.y + sl.h + m && se.s.tray[k] >= 0) return k;
  }
  return -1;
}
function inHold(x, y) {
  if (!L?.hold) return false;
  const h = L.hold;
  return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
}
function triggerHold() {
  if (!playing() || se.drag) return;
  const res = se.hold();
  if (res) {
    announce(res.swapped ? 'Swapped piece with Hold.' : 'Piece stored in Hold.');
  } else {
    shell.toast(se.s.holdUsed ? 'Place a piece before holding again' : 'No piece to hold');
  }
}
pointer(canvas, {
  down(p) {
    if (!playing() || se.drag) return;
    if (inHold(p.x, p.y)) { triggerHold(); return; }
    const k = slotAt(p.x, p.y);
    if (k < 0) return;
    if (se.startDrag(k, p.x, p.y, { touch: p.type !== 'mouse' })) { dragId = p.id; canvas.style.cursor = 'grabbing'; }
  },
  move(p) { if (se?.drag && p.id === dragId) se.moveDrag(p.x, p.y); },
  up(p) {
    if (!se?.drag || p.id !== dragId) return;
    dragId = null;
    canvas.style.cursor = '';
    const type = p.event?.type;
    // the system took the touch away (a call, a gesture, the window losing focus): back it goes, nothing dropped
    if (type === 'pointercancel' || type === 'lostpointercapture') { se.cancelDrag(); return; }
    // a quick tap on a piece just lifts and settles it again, quietly
    if (p.t < 0.22 && Math.hypot(p.dx, p.dy) < 10) {
      const slot = se.drag.slot;
      se.cancelDrag(true);
      if (REWORK) {
        se.tray[slot].back = null;
        se.sfx(rotate(se.s, slot) ? 'chainUp' : 'pick', 2);
      }
      return;
    }
    se.endDrag();
  },
  hover(p) {
    if (!playing() || se.drag) { hover = -1; return; }
    hover = p.type === 'mouse' ? slotAt(p.x, p.y) : -1;
    canvas.style.cursor = hover >= 0 || (p.type === 'mouse' && inHold(p.x, p.y)) ? 'grab' : '';
  },
});

// ---------- the keyboard: 1 2 3 pick, arrows move, Space or Enter drops, Esc puts it back ----------
// (on the capture side, so Esc with a piece in hand puts it back instead of pausing: the shell skips handled keys)
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !playing()) return;
  if (e.target?.closest?.('input, textarea, select')) return;
  const k = e.key;
  const first = () => [0, 1, 2].find((s) => se.s.tray[s] >= 0);
  if ((k.toLowerCase() === 'c' || k === 'Shift') && !se.busy && !se.drag) {
    e.preventDefault();
    if (!e.repeat) triggerHold();
    return;
  }
  if (REWORK && k.toLowerCase() === 'r' && !se.busy && !se.drag) {
    e.preventDefault();
    const slot = se.kb?.slot ?? first();
    if (slot != null && !e.repeat) { rotate(se.s, slot); se.pickKey(slot); }
    return;
  }
  if (k === '1' || k === '2' || k === '3') { e.preventDefault(); if (!e.repeat) se.pickKey(Number(k) - 1); return; }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[k]) {
    e.preventDefault();
    if (!se.kb) { const f = first(); if (f != null) se.pickKey(f); return; }
    se.moveKey(...arrows[k]);
    return;
  }
  if (k === ' ' || k === 'Enter') {
    if (e.target?.closest?.('button, a')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!se.kb) { const f = first(); if (f != null) se.pickKey(f); return; }
    const r = se.placeKey();
    if (r && r.lines) announce(`${r.lines} ${r.lines > 1 ? 'lines' : 'line'} cleared. Chain ${r.chain}.`);
    return;
  }
  if (k === 'Escape' && se.kb) { e.preventDefault(); se.cancelKey(); }
}, { capture: true });

// ---------- the loop ----------
const loop = createLoop({
  update(dt) {
    if (mode === 'demo') { bot.update(dt); se.update(dt); return; }
    if (mode === 'play' && se) se.update(dt);
  },
  render(alpha, frameDt) {
    const g = view.begin();
    if (!L) relayout();
    if (mode === 'title' && attract) {
      attractBot.update(frameDt);
      attract.update(frameDt);
      renderer.draw(g, attract, { title: true, bot: attractBot });
      return;
    }
    if (!se) return;
    if (mode === 'play' && shell.state === 'over') se.update(frameDt);
    renderer.draw(g, se, { bot: mode === 'demo' ? bot : null, keys: mode === 'play' && !TOUCH, hover: se.drag ? -1 : hover });
    if (mode === 'play') {
      scoreChip.set(se.disp.score);
      const veinOn = (se.s.veinMoves || 0) > 0;
      coreMeter.set(veinOn ? se.s.veinMoves / VEIN_MOVES : (se.s.veinCharge || 0), {
        hot: veinOn,
        text: veinOn ? `VEIN 2× (${se.s.veinMoves})` : 'Core',
      });
      music.setIntensity(veinOn ? 0.9 : (se.s.veinCharge || 0) * 0.45);
    }
  },
  paused: () => shell.state !== 'play' && !DEMO,
});

// QA (`?qa`): a handle for the screenshot scripts (stage a board, read the run); never on a link from the site
if (QUERY.has('qa')) {
  window.__bc = {
    get se() { return se; },
    get L() { return L; },
    // stage(rows of '.'/'1-7', [piece ids]): the current run's board and tray as given
    stage(rows, tray, extra = {}) {
      const b = se.s.board;
      rows.forEach((row, y) => [...row].forEach((ch, x) => { b[y * 8 + x] = ch === '.' ? 0 : Number(ch); }));
      se.s.tray = tray.map((id) => (id == null ? -1 : PIECE[id]));
      Object.assign(se.s, extra);
      se.s.over = false;
      se.checkDanger(true);
    },
    drop(slot, x, y) { return se.drop(slot, x, y); },
    // how long n frames take to draw (ms each)
    bench(n = 60) {
      const g = view.ctx, t0 = performance.now();
      for (let i = 0; i < n; i++) renderer.draw(g, se || attract, {});
      return (performance.now() - t0) / n;
    },
  };
}

// the canvas's words wait for the arcade's fonts (never longer than a moment)
const fonts = Promise.all([
  "900 40px 'AK Display'", "650 16px 'AK Mono'", "italic 400 18px 'AK Serif'",
].map((f) => document.fonts?.load(f).catch(() => null)));
Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(() => {
  relayout();
  if (DEMO) newDemoRun(); else toTitle();
  loop.start();
});
