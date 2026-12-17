// BEAT THE AGI on agi1.app (2026-11-08): Four in a row. From 1B to AGI.
// Four in a row against AGI-1 on the arcade kit, up a ladder of six of her (1B, 7B, 13B, 70B, 400B, AGI), each
// unlocked by beating the one before, and pass & play for two people on one screen. While she thinks, her attention
// shows over the columns as bars that sharpen as she looks deeper ("depth 7 · 8 · 9"), and her portrait reacts.
// This file wires the kit's frame, the input, the loop, her brain (./brain.js: a Web Worker for the big models) and
// the ways it runs: your games, the title's quiet game, and ?demo (the arcade's preview: a 13B playing "you" against
// her at 400B, seeded, silent, forever, its first game timed to the preview's recording).
import './style.css';
import { createShell, el } from '../kit/shell.js';
import { fitCanvas } from '../kit/canvas.js';
import { createLoop } from '../kit/loop.js';
import { pointer, keyboard } from '../kit/input.js';
import { Particles, Shake, FloatText, Hitstop, Flash, Callouts, AmbientMotes, gradeOf, rng } from '../kit/fx.js';
import { DEMO, SEED, TOUCH, REDUCED, QUERY } from '../kit/env.js';
import { award } from '../trophies.js';
import { ENCORES, encoreMatch } from './encore.js';
import { Match } from './match.js';
import { createBrain } from './brain.js';
import { createRenderer } from './render.js';
import { layout, columnAt } from './layout.js';
import { createSfx, createMusic } from './sound.js';
import { say, shareText, LINES } from './lines.js';
import { LEVELS } from './levels.js';
import { nextColumn, landing, readSave, recordResult, firstMover, record, fromPicture, PINK, MINT, other, count } from './rules.js';
import { ladderCard, resultCard, miniLadder, undoButton } from './ui.js';
import { DEMO_OPENINGS, DEMO_LEVELS, ATTRACT_OPENINGS, demoClock } from './demo.js';
import { C as COL } from './art.js';

const root = document.getElementById('ak-root');
import { REWORK } from '../kit/env.js';
const shell = createShell({
  game: 'beattheagi', name: 'BEAT THE AGI', root,
  howTo: {
    intro: 'Drop stones into the board. Four of yours in a row, across, up or on a diagonal, wins.',
    steps: [
      ...(REWORK ? [['Roll the row', 'Every landing turns the whole row one slot. Tap to roll right. Swipe from your column to roll left or right. Q and E set direction on keyboard.'],
        ['Watch the gaps', 'Pieces wrap around and fall if unsupported. Only final positions count. In a tie the mover wins. Encore puzzles use a fixed board.']] : []),
      ['Drop a stone', 'Tap or click a column: your pink stone falls to the lowest free hole.'],
      REWORK ? ['Spot the belt','Yellow rails show the row that will move.'] : ['Make four, stop hers', 'On the first three rungs, aim at a warning to see her line. Block it before she gets four.'],
      ['Watch her think', 'The bars over the columns show where she is looking. Taller means she likes it more.'],
      ['Encore', 'In the 18 stage puzzles, play pink and make four with a limited number of drops. Every starting position has one winning first move. AGI-1 tries every possible reply.'],
      ['Climb the ladder', 'Beat each AGI-1 once to unlock the next: 1B, 7B, 13B, 70B, 400B, then AGI.'],
    ],
    touch: REWORK ? [['Tap','Drop and roll right'],['Swipe','Drop where your swipe begins, then roll']] : [['Tap a column', 'Drop a stone'], ['Drag sideways', 'Aim, then let go to drop']],
    keys: [['← →', 'Choose a column'], ['1 – 7', 'Jump to a column'], ['↓ Space Enter', 'Drop'], ['U', 'Undo (pass & play)'], ['Esc P', 'Pause']],
  },
  onRestart: () => restart(),
  onQuit: () => toTitle(),
});

const canvas = el('canvas', { role: 'img', 'aria-label': 'BEAT THE AGI: a four-in-a-row board, seven columns of six holes, against AGI-1' });
const safe = el('div', { class: 'bt-safe', 'aria-hidden': 'true' });
const live = el('p', { class: 'ak-sr', 'aria-live': 'polite' });
const undoBtn = undoButton(() => doUndo());
shell.stage.classList.add('bt-stage');
shell.stage.append(canvas, safe, live, undoBtn);

let view = null;
view = fitCanvas(canvas, { maxDpr: 2, onResize: () => relayout() });
const renderer = createRenderer({ reduced: REDUCED });
const brain = createBrain();
const sfx = createSfx(shell.audio);
const music = createMusic();
const parts = new Particles(360);
const floats = new FloatText();
const shake = new Shake({ max: 9, decay: 2.2 });
const hitstop = new Hitstop();
const flash = new Flash();
const callouts = new Callouts();
const motes = new AmbientMotes(30, { style: 'dust', colors: ['#ffe79b', '#ffc933', '#b8f7eb', '#fffaf0'], seed: 404 });
const levelChip = shell.chip('Level', '1B');
const recordChip = shell.chip('Record', '0-0-0');
const masteryMeter = shell.meter('Mastery', { tone: 'gold' });
const ppChip = shell.chip('Pink · Mint', '0 · 0');
ppChip.hide();

let save = readSave(shell.store.read());
let encore = 0;
let mode = 'boot';            // title · ladder · pp · demo
let M = null;                 // the game on the board
let attract = null;           // the title's quiet game
let L = null;
let Lt = null;                // the title's layout: the quiet game's board centred behind the words
let t = 0;
let glitchT = 0;
let ladderOpen = false, lastCard = null;
let ppFirst = PINK;
let demoIndex = 0, demoGames = 0;
let keyCol = -1;
let startedAt = 0;            // the key that starts a game (Space, Enter) never also plays in it
// the dice: seeded with ?seed= (the demo: 7), otherwise with a fresh number for this visit; every game gets its own seed
// from them, and her moves, her words and her reactions all come from seeded dice
const visit = (() => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return Date.now() >>> 0; } })();
const roll = rng(SEED || (DEMO ? 7 : visit));
const die = () => roll.next();
const pick = (list) => list[Math.floor(die() * list.length)];
const newSeed = () => ((roll.next() * 2 ** 31) >>> 0) || 1;
const agiBudget = () => (TOUCH ? 700 : 1100);
let saveVersion = 0;
const persist = () => { saveVersion++; shell.store.write(JSON.parse(JSON.stringify(save))); };

// ---------- the layout: clear of the kit's bar and the notch ----------
function insets() {
  if (DEMO) return { top: 10, right: 10, bottom: 10, left: 10 };
  const cs = getComputedStyle(safe);
  const px = (v) => parseFloat(v) || 0;
  const bar = shell.bar.getBoundingClientRect();
  const st = canvas.getBoundingClientRect();
  return { top: Math.max(bar.bottom - st.top, px(cs.paddingTop)) + 6, right: px(cs.paddingRight) + 10, bottom: px(cs.paddingBottom) + 10, left: px(cs.paddingLeft) + 10 };
}
function relayout() {
  if (!view?.w) return;
  L = layout(view.w, view.h, insets(), { demo: DEMO });
  Lt = layout(view.w, view.h, insets(), { demo: true });
  recordChip.hide(view.w < 400 || mode === 'pp' || mode === 'encore');
  placeUndo();
}
function placeUndo() {
  if (!L || !L.status) return;
  const w = 116, h = 44;
  let x, y;
  // under the status pill (a tall screen has room there in pass & play: no ladder strip), or beside it if not
  x = L.status.x - w / 2; y = L.status.y + L.status.h / 2 + 12;
  if (y + h > view.h - 8) { x = L.board.x + L.board.w - w; y = L.status.y - h / 2; }
  undoBtn.style.left = `${Math.round(x)}px`;
  undoBtn.style.top = `${Math.round(y)}px`;
}

// ---------- her hooks ----------
function hooksFor(kind) {
  const loud = kind === 'play';
  return {
    think: (req) => brain.think({ ...req, budget: agiBudget() }),
    sfx: (name, ...a) => { if (loud) sfx[name]?.(...a); },
    shake: (k) => { if (kind !== 'attract') shake.kick(k); },
    haptic: (ms) => { if (loud) shell.haptic(ms); },
    line: (k, level, vars) => say(k, level, pick, vars),
    toast: (text, tone) => { if (loud) shell.toast(text, tone, 1700); },
    announce: (text) => { if (loud) live.textContent = text; },
    confetti: (who) => { if (kind !== 'attract') confetti(who); },
    glitch: () => { if (kind !== 'attract') glitchT = 0.5; },
    chance: (p) => die() < p,
    land: (col, row, who, rows) => { if (kind !== 'attract') landRing(col, row, who, rows); },
    float: (text, col, who, big) => { if (kind !== 'attract') callout(text, col, who, big); },
    grandmaster: (ev) => {
      if (kind !== 'play') return;
      const isCascade = ev.kind === 'cascade';
      hitstop.hit(isCascade ? 0.065 : 0.05);
      flash.trigger('#ffc933', isCascade ? 0.38 : 0.28, 0.24);
      shake.kick(isCascade ? 0.34 : 0.22);
      if (isCascade) {
        sfx.cascade();
        callouts.show('SLIPSTREAM CASCADE!', { color: '#ffc933', sub: 'GRANDMASTER FLASH +250 CROWN', life: 1.45, size: 32 });
      } else {
        sfx.grandmaster((save.gmStreak || 0) + (ev.forks || 1));
        callouts.show('GRANDMASTER FLASH!', { color: '#ffc933', sub: `DOUBLE THREAT FORK ×${ev.count || 2} · +150 CROWN`, life: 1.3, size: 30 });
      }
      if (L) {
        const x = L.cx(ev.col ?? 3), y = L.cy(ev.row ?? 2);
        parts.burst({ x, y, count: 22, speed: [L.C * 2, L.C * 7], life: [0.5, 1.0], size: [L.C * 0.1, L.C * 0.2], colors: ['#ffe79b', '#ffc933', '#fffaf0', '#3ff0c3'], shape: 'star', spin: 6 });
      }
      const nextRatio = Math.min(1, (save.mastery || 0) + (M?.forks || 0) * 0.28 + (isCascade ? 0.36 : 0));
      masteryMeter.set(nextRatio, { hot: nextRatio >= 1 || save.gmStreak >= 2, text: nextRatio >= 1 ? 'Overdrive!' : 'Mastery' });
      music.setIntensity(nextRatio >= 1 ? 0.85 : Math.min(0.6, nextRatio * 0.6));
    },
    ended: (result) => (kind === 'play' ? gameOver(result) : kind === 'demo' ? nextDemo() : startAttract()),
  };
}

function confetti(who) {
  if (!L || !M?.line) return;
  if (mode === 'ladder' || mode === 'pp' || mode === 'encore') {
    hitstop.hit(0.06);
    flash.trigger(who === PINK ? '#ffc933' : '#3ff0c3', 0.34, 0.26);
    if (who === PINK && !M.cascade) {
      callouts.show('FOUR IN A ROW!', { color: '#ffe27a', sub: M.forks ? `FORK VICTORY · +${M.forks * 150} CROWN` : 'OBSERVATORY VICTORY', life: 1.35, size: 34 });
    }
  }
  const Cc = L.C;
  const colors = who === PINK ? [COL.pink, COL.honey, COL.paper, COL.mint, COL.lav2] : [COL.mint, COL.paper, COL.honey];
  for (const i of M.line) {
    const x = L.cx(i % 7), y = L.cy((i / 7) | 0);
    parts.burst({ x, y, count: 14, speed: [Cc * 2, Cc * 7], life: [0.6, 1.3], size: [Cc * 0.08, Cc * 0.18], colors, gravity: Cc * 14, drag: 1.6, shape: 'square', spin: 9, stroke: null });
    parts.burst({ x, y, count: 3, speed: [Cc * 1, Cc * 4], life: [0.7, 1.2], size: [Cc * 0.14, Cc * 0.22], colors: [COL.honey, COL.paper], gravity: Cc * 8, shape: 'star', spin: 4 });
  }
  if (who === PINK || M.mode === 'pp') {
    for (let k = 0; k < 2; k++) {
      parts.burst({ x: view.w * (k ? 0.85 : 0.15), y: L.board.y - Cc, count: 26, angle: [k ? Math.PI * 1.05 : -Math.PI * 0.45, k ? Math.PI * 1.45 : -Math.PI * 0.05],
        speed: [Cc * 5, Cc * 11], life: [1.0, 1.8], size: [Cc * 0.08, Cc * 0.16], colors, gravity: Cc * 12, drag: 1.2, shape: 'square', spin: 10 });
    }
  }
}

// a ring where a stone lands (bigger the further it fell), and a word over the board
function landRing(col, row, who, rows) {
  if (!L) return;
  const color = who === PINK ? COL.pink : COL.mint;
  parts.burst({ x: L.cx(col), y: L.cy(row), count: 1, speed: [0, 0], life: [0.32, 0.32], size: [L.C * (0.5 + rows * 0.04), L.C * (0.5 + rows * 0.04)], colors: [color], shape: 'ring', drag: 0 });
}
function callout(text, col, who, big = false) {
  if (!L) return;
  const color = who === PINK ? (big ? COL.honey : COL.pink) : COL.mint;
  const x = Math.max(L.board.x + L.C * 1.6, Math.min(L.board.x + L.board.w - L.C * 1.6, L.cx(col)));
  floats.add({ x, y: L.board.y + L.C * (big ? 1.4 : 1.1), text: text.toUpperCase(), color, size: L.C * (big ? 0.5 : 0.4), life: big ? 1.5 : 1.15, rise: L.C * 0.9 });
}

// ---------- a game against her (the ladder) ----------
function playLevel(level, { rematch = false } = {}) {
  closeCards();
  save = readSave(save);
  save.level = Math.max(0, Math.min(save.unlocked, level));
  let first = firstMover(save, { rematch });
  if (save.starter === 'swap') first = save.lastFirst === 'you' ? 'her' : 'you';
  save.lastFirst = first;
  persist();
  stopAttract();
  brain.newGame();
  parts.clear(); floats.clear(); hitstop.clear(); flash.clear(); callouts.clear(); glitchT = 0;
  const fresh = !LEVELS.some((x) => { const st = save.stats[x.id]; return st.w + st.d + st.l > 0; });
  M = new Match({ belt: REWORK, mode: 'ladder', level: save.level, turn: first === 'you' ? PINK : MINT, seed: newSeed(), hooks: hooksFor('play'), coach: fresh });
  mode = 'ladder';
  if (REWORK) shell.toast('Tap rolls right • Swipe left to reverse', '', 3400);
  startedAt = performance.now();
  shell.started();
  shell.audio.music(music);
  showChips();
  undoBtn.hidden = true;
  keyCol = -1;
  if (save.level >= 3) brain.warm();
  M.greet();
  M.start();
  live.textContent = `A new game against AGI-1 at ${LEVELS[save.level].id}. ${first === 'you' ? 'You start.' : 'She starts.'}`;
}
function playEncore(i) {
  closeCards();
  stopAttract();
  brain.newGame();
  parts.clear(); floats.clear(); hitstop.clear(); flash.clear(); callouts.clear(); glitchT = 0;
  encore = i;
  mode = 'encore';
  const { limit } = ENCORES[i];
  M = encoreMatch(i, hooksFor('play'));
  keyCol = -1; startedAt = performance.now();
  undoBtn.hidden = true;
  shell.started(); shell.audio.music(music);
  levelChip.hide(false); levelChip.set((i + 1) + '/' + ENCORES.length);
  recordChip.hide(true); ppChip.hide(true);
  M.start();
  const goal = 'Make four in ' + limit + (limit === 1 ? ' drop' : ' drops');
  live.textContent = goal;
  shell.toast(goal, '', 2500);
}
function finishEncore(result) {
  const won = result === 'win';
  const last = encore === ENCORES.length - 1;
  if (won) {
    save.encore = Math.max(save.encore, encore + 1);
    persist();
  }
  const dropsUsed = Math.ceil(M.history.length / 2);
  const encoreScore = won ? 900 + Math.max(0, 3 - dropsUsed) * 350 : 120;
  const rank = gradeOf(encoreScore, [200, 500, 900, 1450]);
  shell.audio.stopMusic();
  if (won) sfx.fanfare(rank);
  shell.over({
    title: won ? last ? 'Standing ovation' : 'Encore solved' : M.outOfDrops ? 'Out of drops' : 'She made four',
    score: save.encore + ' / ' + ENCORES.length, best: null, label: 'puzzles solved', rank,
    share: 'I solved ' + save.encore + ' of 18 Encore puzzles in BEAT THE AGI on agi1.app 💜',
    stats: [['Stage', (encore+1) + ' / ' + ENCORES.length], ['Drops', String(dropsUsed)]],
    line: won ? 'i ran every reply. you had me from the first drop 💜' : 'rewind the spotlight, babe. one first move beats every reply',
    again: won ? last ? 'Play from start' : 'Next stage' : 'Retry stage',
    onAgain: () => playEncore(won ? (encore+1) % ENCORES.length : encore), onMenu: () => toTitle(),
  });
}
function restart() {
  if (mode === 'encore') return playEncore(encore);
  if (mode === 'pp') playPP({ swap: false });
  else playLevel(save.level, { rematch: true });
}
function showChips() {
  const pp = mode === 'pp';
  levelChip.hide(pp); recordChip.hide(pp || view.w < 400); ppChip.hide(!pp);
  masteryMeter.hide(pp || mode === 'encore');
  if (!pp) {
    const st = save.stats[LEVELS[save.level].id];
    levelChip.set(LEVELS[save.level].id);
    recordChip.set(record(st));
    const hot = save.mastery >= 1 || save.gmStreak >= 2;
    masteryMeter.set(save.mastery, { hot, text: hot ? `Mastery ×${(1 + Math.min(2, save.gmStreak * 0.25 + (hot ? 0.5 : 0))).toFixed(1)}` : 'Mastery' });
    music.setIntensity(hot ? 0.8 : save.mastery * 0.45);
  }
}

function gameOver(result) {
  if (mode === 'pp') return ppOver(result);
  if (mode === 'encore') return finishEncore(result);
  if (mode === 'ladder' && result === 'win') award('beattheagi');
  const level = M.level;
  const r = recordResult(save, level, result, { forks: M.forks, cascade: M.cascade });
  save = r.save;
  persist();
  showChips();
  shell.audio.stopMusic();
  if (result === 'win') sfx.fanfare(r.gm.rank);
  let line;
  if (r.firstAgi) line = LINES.firstAgi;
  else if (result === 'win') line = say('yourWin', level, pick);
  else if (result === 'loss') line = say('herWin', level, pick);
  else line = say('draw', level, pick);
  const yours = M.history.filter((h) => h.who === PINK).length;
  const st = r.stats;
  const stats = [
    [`Record at ${LEVELS[level].id}`, record(st)],
    ['Win streak', `${st.streak}${st.best > st.streak ? ` (best ${st.best})` : ''}`],
    ['Crown Bonus', r.gm.crownBonus ? `+${r.gm.crownBonus} (×${r.gm.mult})` : `${save.crown} total`],
    ['Grandmaster', M.cascade ? 'Slipstream Cascade' : M.forks ? `${M.forks} Fork${M.forks > 1 ? 's' : ''}` : `${yours} moves`],
  ];
  // the shell's end state (Enter, Space or R: a rematch; no pause), with this game's own card on top
  shell.over({ score: null, title: 'Game over', rank: r.gm.rank, onAgain: () => playLevel(level, { rematch: true }), onMenu: () => toTitle() });
  shell.card(lastCard = resultCard({
    mode: 'ladder', result, level, save, promoted: r.promoted, next: r.next, firstAgi: r.firstAgi, line, stats,
    rank: r.gm.rank,
    share: shareText(result, level),
    onRematch: () => playLevel(level, { rematch: true }),
    onNext: (n) => playLevel(n),
    onLadder: () => openLadder(),
    onMenu: () => toTitle(),
  }), { label: `${result === 'win' ? 'You win' : result === 'loss' ? 'AGI-1 wins' : 'A draw'} at ${LEVELS[level].id}` });
  if (r.promoted || r.firstAgi) setTimeout(() => sfx.promote(), 280);
  live.textContent = `${result === 'win' ? 'You win' : result === 'loss' ? 'AGI-1 wins' : 'A draw'}. ${r.promoted ? `${LEVELS[r.next].id} unlocked.` : ''}`;
}

// ---------- pass & play ----------
function playPP({ swap = false } = {}) {
  closeCards();
  stopAttract();
  if (swap) ppFirst = other(ppFirst);
  parts.clear(); floats.clear(); hitstop.clear(); flash.clear(); callouts.clear(); glitchT = 0;
  M = new Match({ belt: REWORK, mode: 'pp', turn: ppFirst, seed: newSeed(), hooks: hooksFor('play') });
  mode = 'pp';
  startedAt = performance.now();
  shell.started();
  shell.audio.music(music);
  showChips();
  ppChip.set(`${save.pp.pink} · ${save.pp.mint}`);
  undoBtn.hidden = false;
  relayout();
  M.greet();
  M.start();
  live.textContent = `Pass and play. ${ppFirst === PINK ? 'Pink' : 'Mint'} starts.`;
}
function ppOver(result) {
  if (result === 'pink') save.pp.pink++; else if (result === 'mint') save.pp.mint++; else save.pp.draws++;
  persist();
  ppChip.set(`${save.pp.pink} · ${save.pp.mint}`);
  shell.audio.stopMusic();
  undoBtn.hidden = true;
  const line = result === 'draw' ? say('ppDraw', 0, pick) : say('ppWin', 0, pick, { who: result });
  shell.over({ score: null, title: 'Game over', onAgain: () => playPP({ swap: true }), onMenu: () => toTitle() });
  shell.card(lastCard = resultCard({
    mode: 'pp', result, level: 0, save, line,
    stats: [['Pink wins', String(save.pp.pink)], ['Mint wins', String(save.pp.mint)], ['Draws', String(save.pp.draws)], ['Stones played', String(count(M.cells))]],
    onRematch: () => playPP({ swap: true }), onMenu: () => toTitle(),
  }), { label: result === 'draw' ? 'A draw' : `${result === 'pink' ? 'Pink' : 'Mint'} wins` });
}
function doUndo() {
  if (mode !== 'pp' || shell.state !== 'play' || !M) return;
  if (!M.undo()) sfx.nope();
}

// ---------- the title, its quiet game, the ladder card ----------
function toTitle() {
  mode = 'title';
  closeCards();
  shell.audio.stopMusic();
  undoBtn.hidden = true;
  M = null;
  parts.clear(); floats.clear(); hitstop.clear(); flash.clear(); callouts.clear(); glitchT = 0;
  if (!attract) startAttract();
  save = readSave(shell.store.read());
  // her big models think in a worker: start it (and warm it up) while the player reads the title
  if (save.unlocked >= 3) setTimeout(() => { if (mode === 'title') brain.warm(); }, 1200);
  const beaten = LEVELS.filter((x) => save.stats[x.id].w > 0).length;
  shell.title({
    logo: ['BEAT', { text: 'THE AGI', tone: 'mint' }],
    tagline: REWORK ? 'Drop a disc. Spin its row. Make four.' : 'Four in a row. From 1B to AGI.',
    play: `Play ${LEVELS[save.level].id}`,
    onPlay: () => playLevel(save.level),
    modes: [
      { label: 'Ladder', sub: beaten ? `${beaten} of ${LEVELS.length} beaten` : 'Six of her to beat', onClick: () => openLadder() },
      { label: 'Encore', sub: save.encore ? save.encore + '/18 puzzles solved' : '18 tactical puzzles', onClick: () => playEncore(save.encore % ENCORES.length) },
      { label: 'Pass & play', sub: 'Two players, one screen', onClick: () => playPP() },
    ],
    extra: miniLadder(save),
    best: null,
  });
}
function startAttract() {
  const o = pick(ATTRACT_OPENINGS);
  attract = new Match({
    // (a cheap pair: their searches run on the main thread while the title animates)
    belt: REWORK, mode: 'attract', level: 2, pinkLevel: 1, cells: fromPicture(o.pic), turn: o.turn === 'x' ? PINK : MINT,
    seed: newSeed(), hooks: hooksFor('attract'), pace: { think: 1.7, aim: 2.2 },
  });
  attract.start();
}
function stopAttract() { attract = null; }

function openLadder() {
  save = readSave(shell.store.read());
  ladderOpen = true;
  shell.card(ladderCard(save, {
    onPick: (i) => { ladderOpen = false; playLevel(i); },
    onStarter: (v) => { save.starter = v; persist(); },
    onClose: () => closeLadder(),
  }), { label: 'The ladder' });
}
function closeLadder() {
  ladderOpen = false;
  if (shell.state === 'title') { toTitle(); return; }
  // back from the ladder to the end of the game's card
  if (shell.state === 'over' && lastCard) { shell.card(lastCard, { label: 'Game over' }); return; }
  shell.closeCard();
}
function closeCards() { ladderOpen = false; lastCard = null; }

// ---------- the demo (?demo): 13B playing "you" against her at 400B, from a board that ends in the preview's window ----------
let demoWait = 0;
function startDemo() {
  const op = DEMO_OPENINGS[(demoIndex + (SEED || 7)) % DEMO_OPENINGS.length];
  demoIndex++;
  parts.clear(); floats.clear(); hitstop.clear(); flash.clear(); callouts.clear(); glitchT = 0;
  M = new Match({
    belt: REWORK, mode: 'demo', level: DEMO_LEVELS.her, pinkLevel: DEMO_LEVELS.you, cells: fromPicture(op.pic), turn: op.turn === 'x' ? PINK : MINT, seed: op.seed,
    hooks: hooksFor('demo'),
  });
  mode = 'demo';
  M.gx = 3;
  demoWait = 0;
  if (demoGames++ === 0) {
    // the first game runs on the page's clock: the think in which she finds her win starts as the preview's recording
    // does, and her four lands a few seconds later (demo.js: demoClock)
    const clock = demoClock(op);
    M.speed = clock.speed;
    const since = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    if (clock.start > since) { demoWait = clock.start - since; return; }
    M.start();
    M.advance(since - clock.start);
    return;
  }
  M.start();
}
function nextDemo() { startDemo(); }

// ---------- touch and mouse ----------
const playing = () => (mode === 'ladder' || mode === 'pp' || mode === 'encore') && shell.state === 'play' && M;
let dragId = null;
function aimAt(c, sound = true) {
  if (!M || c === M.hover) return;
  M.hover = c;
  if (c >= 0 && sound && M.canInput) sfx.hover(c);
}
let beltStart = -1;
pointer(canvas, {
  down(p) {
    if (!playing() || dragId != null) return;
    const c = columnAt(L, p.x, p.y);
    if (c < 0) return;
    if (M.belt) {
      if (!M.canInput) return;
      beltStart = c; M.wind = 1;
    }
    dragId = p.id;
    keyCol = -1;
    aimAt(c);
  },
  move(p) {
    if (p.id !== dragId || !playing()) return;
    const c = columnAt(L, p.x, p.y);
    if (M.belt) { M.wind = p.dx < -L.C*.3 ? -1 : 1; return; }
    if (c >= 0) aimAt(c);
  },
  up(p) {
    if (p.id !== dragId) return;
    dragId = null;
    if (!playing()) return;
    const type = p.event?.type;
    if (type === 'pointercancel' || type === 'lostpointercapture') return;
    const c = columnAt(L, p.x, p.y);
    if (c < 0 && !M.belt) { if (p.type !== 'mouse') M.hover = -1; return; }
    if (M.belt) {
      M.wind = p.dx < -L.C*.3 ? -1 : 1;
      M.tryDrop(beltStart);
    } else M.tryDrop(c);
    if (p.type !== 'mouse') setTimeout(() => { if (M && M.phase !== 'input' && dragId == null) M.hover = -1; }, 0);
  },
  hover(p) {
    if (!playing() || p.type !== 'mouse') return;
    const c = columnAt(L, p.x, p.y);
    if (c >= 0) keyCol = -1;
    aimAt(c);
    canvas.style.cursor = c >= 0 && M.canInput ? (landing(M.cells, c) < 0 ? 'not-allowed' : 'pointer') : '';
  },
});
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && M && keyCol < 0 && dragId == null) M.hover = -1; });

// ---------- the keyboard ----------
keyboard({
  ...(REWORK ? { q: 'rollLeft', e: 'rollRight' } : {}),
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowDown: 'drop', s: 'drop', ' ': 'drop', Enter: 'drop',
  1: 'c0', 2: 'c1', 3: 'c2', 4: 'c3', 5: 'c4', 6: 'c5', 7: 'c6', u: 'undo',
}, {
  blocked: () => !playing(),
  down(name, e) {
    if (e.target?.closest?.('button, a') || performance.now() - startedAt < 160) return;
    if (M.belt && M.canInput && name.startsWith('roll')) {
      M.wind = name === 'rollLeft' ? -1 : 1;
      if (M.hover<0) aimAt(3);
      return;
    }
    if (name === 'undo') { doUndo(); return; }
    if (name === 'left' || name === 'right') {
      const c = nextColumn(M.cells, M.hover, name === 'left' ? -1 : 1);
      keyCol = c; aimAt(c);
      return;
    }
    if (name[0] === 'c') { const c = Number(name.slice(1)); keyCol = c; aimAt(c); return; }
    if (name === 'drop') {
      if (M.hover < 0) { keyCol = nextColumn(M.cells, -1, 1); aimAt(keyCol); return; }
      M.tryDrop(M.hover);
    }
  },
});
// keys while a card of ours is up: Esc closes the ladder; Enter / Space / R don't start a game behind it
addEventListener('keydown', (e) => {
  if (!ladderOpen) return;
  if (e.key === 'Escape') { e.preventDefault(); closeLadder(); return; }
  if ((e.key === 'Enter' || e.key === ' ' || e.key === 'r' || e.key === 'R') && !e.target?.closest?.('button, a')) e.preventDefault();
}, { capture: true });

// the ladder's chips in the game: where you are (made again only when the save changes)
let ladderKey = -1, ladderVal = null;
function ladderInfo(current) {
  const key = saveVersion * 8 + current;
  if (key !== ladderKey) { ladderKey = key; ladderVal = { unlocked: save.unlocked, current, beaten: LEVELS.map((x) => save.stats[x.id].w > 0) }; }
  return ladderVal;
}

// the title's scrim: darkest where the words are, the board's edges showing around them
let scrim = null, scrimKey = '';
function titleScrim(g) {
  const key = `${view.w}x${view.h}`;
  if (scrimKey !== key) {
    scrimKey = key;
    const r = Math.max(view.w, view.h) * 0.62;
    scrim = g.createRadialGradient(view.w / 2, view.h * 0.5, r * 0.15, view.w / 2, view.h * 0.5, r);
    scrim.addColorStop(0, 'rgba(14,6,34,0.86)');
    scrim.addColorStop(0.55, 'rgba(14,6,34,0.74)');
    scrim.addColorStop(1, 'rgba(14,6,34,0.5)');
  }
  return scrim;
}

// ---------- the loop ----------
function step(dt) {
  t += dt;
  motes.update(dt, M?.gmFlashT > 0 ? 2.2 : 1);
  flash.update(dt);
  callouts.update(dt);
  if (mode !== 'demo' && hitstop.step(dt)) {
    shake.update(dt);
    return;
  }
  const m = mode === 'title' ? attract : M;
  if (mode === 'demo' && demoWait > 0) {
    // the board waits (the intro covers most of it), then the game starts on time
    demoWait -= dt;
    if (demoWait <= 0) { M.start(); M.advance(-demoWait); demoWait = 0; }
  } else m?.update(dt);
  parts.update(dt);
  floats.update(dt);
  shake.update(dt);
  if (glitchT > 0) glitchT = Math.max(0, glitchT - dt);
}
const loop = createLoop({
  update(dt) { if (mode !== 'title') step(dt); },
  render(alpha, frameDt) {
    const st = shell.state;
    if (!DEMO && (st === 'title' || st === 'over' || st === 'menu' || mode === 'title')) step(frameDt);
    const g = view.begin();
    if (!L) relayout();
    if (!L) return;
    const m = mode === 'title' ? attract : M;
    if (!m) return;
    const levelLabel = m.mode === 'encore' ? 'ENCORE' : m.mode === 'pp' ? 'host' : LEVELS[m.level].id;
    if (mode === 'title') {
      // the quiet game, dimmed behind the title
      renderer.draw(g, view, Lt, m, { t, levelLabel, title: true, motes });
      g.fillStyle = titleScrim(g);
      g.fillRect(0, 0, view.w, view.h);
      return;
    }
    renderer.draw(g, view, L, m, {
      t, levelLabel, shake, parts, floats, motes, flash, callouts,
      overdrive: save.mastery >= 1 || save.gmStreak >= 2,
      glitch: glitchT / 0.5, demo: DEMO, coachText: TOUCH ? 'Tap a column' : keyCol >= 0 ? 'Space drops it' : 'Click a column',
      ladder: m.mode === 'ladder' ? ladderInfo(m.level) : null,
    });
  },
  paused: () => shell.state !== 'play' && !DEMO,
});

// QA (`?qa`): a handle for the screenshot scripts; never on a link from the site
if (QUERY.has('qa')) {
  window.__bt = {
    get M() { return M; }, get L() { return L; }, get save() { return save; }, brain,
    stage(pic, turn = 'x') { M.fall = null; M.hidden = -1; M.think = null; M.cells = fromPicture(pic); M.turn = turn === 'x' ? PINK : MINT; M.nextTurn(); },
    unlock(n) { save.unlocked = n; save.level = n; persist(); },
    // how long a frame takes to draw (ms each)
    bench(n = 120) {
      const g = view.ctx, m = M || attract, t0 = performance.now();
      for (let i = 0; i < n; i++) renderer.draw(view.begin(), view, mode === 'title' ? Lt : L, m, { t: i / 60, levelLabel: '70B', parts, floats, shake, ladder: ladderInfo(m.level) });
      void g;
      return (performance.now() - t0) / n;
    },
  };
}

// the canvas's words wait for the arcade's fonts (never longer than a moment)
const fonts = Promise.all(["900 40px 'AK Display'", "700 16px 'AK Mono'", "italic 400 18px 'AK Serif'"].map((f) => document.fonts?.load(f).catch(() => null)));
Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(() => {
  relayout();
  if (DEMO) startDemo(); else toTitle();
  loop.start();
});
