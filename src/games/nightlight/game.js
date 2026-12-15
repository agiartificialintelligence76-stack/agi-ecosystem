import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { DEMO, SEED, REDUCED } from '../kit/env.js';
import { LEVELS, createRun, flip, reset, advance, nearest, neighbor, shareText } from './rules.js';
import { createRenderer } from './render.js';
import { say } from './lines.js';
import './style.css';

const shell = createShell({
  game: 'nightlight', name: 'NIGHTLIGHT', root: document.getElementById('ak-root'),
  howTo: {
    intro: 'A sunrise in ten little greenhouses. No clock. Take your time.',
    steps: [
      ['Bend light', 'Tap any silver mirror to turn it a quarter turn. A gold sun shows where the light starts.'],
      ['Moth gates', 'Light entering a moth flies to its matching twin and continues in the same direction. Gold and violet pairs travel separately.'],
      ['Wake the flowers', 'Light every pink bud at once. Light keeps going through flowers.'],
      ['Split a beam', 'A diamond sends light out to both sides. A beam of any color wakes a flower.'],
      ['Score', 'Each garden earns 1,000 plus 100 per flower. Each turn over par costs 50. A hint makes one correct turn for 150. Reset keeps your turn and hint counts.'],
      ['Daily Run', 'Everyone gets the same ten gardens until midnight UTC.'],
    ],
    touch: [['Tap', 'Flip a mirror']],
    keys: [['Click', 'Flip a mirror'], ['Arrows', 'Left and right cycle mirrors. Up and down jump rows.'], ['Space / Enter', 'Flip selected mirror'], ['R', 'Reset garden'], ['H', 'Hint'], ['Esc / P', 'Pause']],
  },
  onRestart: () => begin(Boolean(run.day)),
  onQuit: () => queueMicrotask(title),
});
const score = shell.chip('Score', 0, { accent: true });
const canvas = el('canvas', { tabindex: -1, 'aria-label': 'Moonflower garden' });
const garden = el('b'), turns = el('span'), par = el('strong');
const box = el('div', 'nl-box');
const speech = el('span');
const caption = el('div', { class: 'nl-note', role: 'status' },
  el('img', { src: '/images/landing/agi1-face.webp', alt: 'AGI-1', width: 38, height: 38 }), speech);
const restart = el('button', { type: 'button', onclick: rewind }, 'Reset');
const hint = el('button', { type: 'button', onclick: help }, 'Hint −150');
const blooms = el('b');
const panel = el('div', 'nl-panel', el('div', 'nl-table',
  el('div', 'nl-header', garden, turns, par), box, caption,
  el('div', 'nl-actions', restart, blooms, hint)));
shell.stage.append(canvas, panel);
const art = createRenderer(canvas, box);
const observer = new ResizeObserver(art.layout);
observer.observe(shell.stage);
observer.observe(box);

let run, cursor, hover = -1, t = 0, timer = 0;
const today = () => new Date().toISOString().slice(0, 10);
const ready = () => !DEMO && shell.state === 'play' && !run.light.solved;

function title() {
  panel.hidden = true;
  run = null;
  const best = shell.store.best('daily:' + today());
  shell.title({
    logo: ['NIGHT', { text: 'LIGHT', tone: 'accent' }],
    tagline: 'Bend light. Wake the flowers.',
    play: 'Play', onPlay: () => begin(false), best: shell.store.best(),
    modes: [{ label: 'Daily Run', sub: best ? 'Today’s best · ' + best : '10 gardens · Same worldwide', onClick: () => begin(true) }],
    fine: '✦   6.3 ASTRA ULTRA   ✦', keysHint: false,
  });
  art.layout();
}

function hud(text) {
  garden.textContent = (run.day ? 'Daily ' : 'Garden ') + (run.level + 1) + '/' + LEVELS;
  turns.textContent = run.moves + (run.moves === 1 ? ' turn' : ' turns');
  par.textContent = run.earned ? '+' + run.earned : 'Par ' + run.board.par;
  blooms.textContent = run.light.lit.length + '/' + run.board.buds.length + ' awake';
  score.set(run.score, { pop: !!run.earned && !REDUCED && !DEMO });
  speech.textContent = text;
  describeMirror();
}

function describeMirror() {
  const { mirrors, n } = run.board;
  const cell = mirrors[cursor];
  const angle = run.mask & (1 << cursor) ? 'backslash' : 'slash';
  canvas.setAttribute('aria-label', garden.textContent + ', ' + blooms.textContent +
    '. Mirror row ' + (Math.floor(cell / n) + 1) + ', column ' + (cell % n + 1) + ', ' + angle +
    '. Arrows select, Space flips.');
}

function enter() {
  cursor = 0;
  hover = -1;
  timer = 0;
  const guide = [
    'tap the mirror. the moths carry light to the bud.',
    'wake both at once. light goes through flowers!',
    'light leaves the other moth in the same direction.',
    'a hint turns one mirror for you.',
    'the diamond splits light sideways!',
  ];
  hud(run.board.gates.length === 2 ? 'two moth pairs! follow matching colors and dots.' : guide[run.level] || say('turn', run.level + run.seed));
}

function begin(daily) {
  run = createRun({ day: daily ? today() : '', seed: SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0]), level: DEMO ? 4 : 0 });
  panel.hidden = false;
  shell.started();
  enter();
  art.layout();
  if (!DEMO) canvas.focus({ preventScroll: true });
}

function end() {
  shell.over({
    title: 'All in bloom!',
    score: run.score, bestKey: run.day ? 'daily:' + run.day : 'best',
    label: run.day ? 'Daily Run · ' + run.day : 'Garden points',
    stats: [['Gardens', LEVELS], ['Perfect gardens', run.perfect], ['Turns', run.total]],
    line: say('finish', run.seed + run.total),
    share: shareText(run), onAgain: () => begin(Boolean(run.day)), onMenu: title,
  });
}

function turn(index, assist = false) {
  const previous = run.light.lit;
  if (!flip(run, index, assist)) return;
  cursor = index;
  timer = 0;
  if (run.earned && run.perfect === 3) award('nightlight');
  const opened = run.light.lit.some(cell => !previous.includes(cell));
  if (!DEMO) shell.haptic(run.earned ? [12, 25, 14] : 8);
  if (!DEMO && shell.audio.settings.sound) {
    shell.audio.tone({ type: 'triangle', freq: 840, slide: 520, dur: .085, vol: .19 });
    const notes = run.earned ? [523, 659, 784, 988, 1175] : opened ? [659, 988] : [];
    notes.forEach((freq, i) => shell.audio.tone({ freq, dur: .48, vol: .15, at: .04 + i * .075 }));
  }
  const dark = !run.light.segments.some(segment => segment.to === run.board.mirrors[index]);
  const key = run.earned ? 'bloom' : assist ? 'hint' : dark ? 'dark' : 'turn';
  hud(say(key, run.seed + run.level + run.moves));
}

function help() {
  if (!ready()) return;
  hover = -1;
  turn(nearest(run.board, run.mask).flip, true);
  canvas.focus({ preventScroll: true });
}

function rewind() {
  if (!ready()) return;
  reset(run);
  hover = -1;
  cursor = 0;
  canvas.focus({ preventScroll: true });
  shell.audio.sfx('back');
  hud('back to the start. turns still count!');
}

canvas.addEventListener('pointerdown', e => {
  if (!ready() || !e.isPrimary || e.button !== 0) return;
  canvas.focus({ preventScroll: true });
  hover = -1;
  turn(art.pick(run, e));
});
canvas.addEventListener('pointermove', e => {
  if (ready() && e.pointerType === 'mouse') {
    hover = art.pick(run, e);
    canvas.classList.toggle('nl-point', hover >= 0);
  }
});
canvas.addEventListener('pointerleave', () => { hover = -1; });
window.addEventListener('keydown', e => {
  if (e.defaultPrevented || !ready() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 'h') help();
  else if (key === 'r') rewind();
  else if (key.startsWith('arrow')) {
    cursor = neighbor(run.board, cursor, key);
    describeMirror();
    canvas.focus({ preventScroll: true });
  } else if ((key === ' ' || key === 'enter') && !e.target.closest('button,a')) turn(cursor);
  else return;
  hover = -1;
  e.preventDefault();
});

if (DEMO) begin(false);
else title();

createLoop({
  paused: () => shell.state === 'pause' || shell.state === 'over',
  update(dt) {
    t += dt;
    if (!run || run.done) return;
    timer += dt;
    if (run.light.solved) {
      if (timer < 1.35) return;
      advance(run);
      if (!run.done) enter();
      else if (DEMO) begin(false);
      else end();
    } else if (DEMO) {
      cursor = nearest(run.board, run.mask).flip;
      if (timer >= .76) turn(cursor);
    }
  },
  render(_, dt) { art.draw(run, hover >= 0 ? hover : cursor, t, dt, REDUCED); },
}).start();
