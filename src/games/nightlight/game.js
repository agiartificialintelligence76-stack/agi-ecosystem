import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { back, flight, guide as guideFly, hintPulse, nextBed, uproot, weave } from './firefly.js';
import { REWORK, DEMO, SEED, REDUCED } from '../kit/env.js';
import { LEVELS, createRun, flip, reset, advance, nearest, neighbor, shareText } from './rules.js';
import { gradeOf } from '../kit/fx.js';
import { createRenderer } from './render.js';
import { say } from './lines.js';
import './style.css';

const shell = createShell({
  game: 'nightlight', name: 'NIGHTLIGHT', root: document.getElementById('ak-root'),
  howTo: REWORK ? {
    intro: 'Guide the firefly from the sun to the moon in one trail through every flower.',
    steps: [
      ['Wake the garden','Tap the next bud or drag along a row. Fly up, down, left or right. Leave no bud sleeping and never cross your trail.'],
      ['Moth tunnels','Step on a moth to ride straight to its twin. Look for matching wings.'],
      ['Backtrack','Tap the previous bud to undo, or Reset to clear the thread. Extra steps cost 25 points. A hint returns to a safe route and flies one step for 150.'],
      ['Full Moon Bloom','Thread every moonflower in one unbroken sweep (no undo/reset) to ignite Full Moon Bloom: golden petal fireworks, escalating Moonbeam Streak Multiplier, and free Firefly Hint Pulses!'],
      ['Daily Run','Finish ten gardens in as few steps as possible. The daily arrangement changes at midnight UTC.'],
    ],
    touch: [['Tap or drag','Guide the firefly'],['Tap previous bud','Undo']],
    keys: [['Arrows or click','Fly one cell'],['Backspace','Undo'],['R','Reset'],['H','Hint'],['Esc / P','Pause']],
  } : {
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
const moonMeter = shell.meter('Moon', { tone: 'gold' });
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
    tagline: REWORK ? 'One firefly. One unbroken trail.' : 'Bend light. Wake the flowers.',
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
  if (REWORK) {
    const flow = run.board.buds.length ? run.light.lit.length / run.board.buds.length : 0;
    const hot = Boolean(run.fullMoon || (run.moonStreak || 0) >= 1);
    moonMeter.hide(DEMO);
    moonMeter.set(run.fullMoon ? 1 : (run.unbroken ? flow : Math.min(0.4, flow * 0.4)), {
      hot,
      text: (run.moonStreak || 0) >= 2 ? `MOON ×${run.moonStreak}` : run.fullMoon ? 'FULL MOON' : 'Moon',
    });
    hint.textContent = (run.hintPulses || 0) > 0 ? `Pulse ×${run.hintPulses}` : 'Hint −150';
  } else {
    moonMeter.hide(true);
    hint.textContent = 'Hint −150';
  }
  speech.textContent = text;
  describeMirror();
}

function describeMirror() {
  if (REWORK) {
    canvas.setAttribute('aria-label',garden.textContent+', '+blooms.textContent+'. Arrows to fly. Backspace to undo.');
    return;
  }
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
  if (REWORK) {
    cursor=run.board.start;
    hud(run.board.gates.length ? 'ride a moth to its twin. finish at the moon.' : 'drag the firefly through every bud to the moon.');
    return;
  }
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
  run = (REWORK ? flight : createRun)({ day: daily ? today() : '', seed: SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0]), level: DEMO ? 4 : 0 });
  art.clearFx();
  panel.hidden = false;
  shell.started();
  enter();
  art.layout();
  if (!DEMO) canvas.focus({ preventScroll: true });
}

function end() {
  const rank = gradeOf(run.score, REWORK ? [8500, 13000, 18500, 24000] : [7500, 9500, 11200, 12600]);
  if (rank === 'S+' || rank === 'S' || rank === 'A') shell.audio.fanfare(rank);
  shell.over({
    title: 'All in bloom!',
    score: run.score, rank, bestKey: run.day ? 'daily:' + run.day : 'best',
    label: run.day ? 'Daily Run · ' + run.day : 'Garden points',
    stats: REWORK
      ? [['Gardens', LEVELS], ['Full Moons', run.fullMoons || 0], ['Moon streak', '×' + (run.bestMoonStreak || 0)], ['Turns', run.total]]
      : [['Gardens', LEVELS], ['Perfect gardens', run.perfect], ['Turns', run.total]],
    line: say('finish', run.seed + run.total),
    share: REWORK ? 'NIGHTLIGHT · Firefly Thread ' + run.day + '\n' + run.score + ' points · ' + run.perfect + ' perfect gardens' : shareText(run), onAgain: () => begin(Boolean(run.day)), onMenu: title,
  });
}

function turn(index, assist = false) {
  const previous = run.light.lit;
  if (REWORK) {
    if (index===run.light.segments.at(-1)?.from) {
      if (back(run)) {
        cursor=run.thread.at(-1);
        hud('let’s try the other way round.');
        if (!DEMO) shell.audio.sfx('back');
      }
      return;
    }
    if (!weave(run,index,assist)) {
      if (index===run.board.end) speech.textContent='a few flowers are still asleep!';
      return;
    }
  } else if (!flip(run, index, assist)) return;
  cursor = index;
  timer = 0;
  if (run.earned && run.perfect === 3) award('nightlight');
  if (REWORK && run.fullMoon) {
    art.triggerFullMoon(run);
    if (!DEMO && shell.audio.settings.sound) {
      shell.audio.fever(true);
      shell.audio.comboChime(Math.min(12, 4 + (run.moonStreak || 1) * 2), { base: 523.25, vol: 0.16 });
    }
  }
  const opened = run.light.lit.some(cell => !previous.includes(cell));
  if (!DEMO) shell.haptic(run.earned ? [12, 25, 14] : 8);
  if (!DEMO && shell.audio.settings.sound) {
    shell.audio.tone({ type: 'triangle', freq: 840, slide: 520, dur: .085, vol: .19 });
    if (opened && REWORK && run.unbroken) shell.audio.comboChime(Math.min(12, run.light.lit.length), { base: 440, vol: 0.12 });
    const notes = run.earned ? [523, 659, 784, 988, 1175] : opened ? [659, 988] : [];
    notes.forEach((freq, i) => shell.audio.tone({ freq, dur: .48, vol: .15, at: .04 + i * .075 }));
  }
  if (REWORK) {
    cursor=run.thread.at(-1);
    hud(run.earned ? say('bloom',run.seed+run.level) :
      run.thread.length===run.board.order.length-1 ? 'all awake! fly to the moon.' :
      'visit every bud. tap the last step to undo.');
    return;
  }
  const dark = !run.light.segments.some(segment => segment.to === run.board.mirrors[index]);
  const key = run.earned ? 'bloom' : assist ? 'hint' : dark ? 'dark' : 'turn';
  hud(say(key, run.seed + run.level + run.moves));
}

function help() {
  if (!ready()) return;
  hover = -1;
  if (REWORK && (run.hintPulses || 0) > 0) {
    const cell = hintPulse(run);
    if (cell >= 0) {
      if (!DEMO) shell.audio.sfx('shimmer');
      hud('firefly pulse lit the next flower — no penalty!');
      canvas.focus({ preventScroll: true });
      return;
    }
  }
  turn(REWORK ? guideFly(run) : nearest(run.board, run.mask).flip, true);
  canvas.focus({ preventScroll: true });
}

function rewind() {
  if (!ready()) return;
  if (REWORK) uproot(run); else reset(run);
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
  if (REWORK) canvas.setPointerCapture(e.pointerId);
  turn(art.pick(run, e));
});
canvas.addEventListener('pointermove', e => {
  if (ready() && REWORK && e.isPrimary && canvas.hasPointerCapture(e.pointerId)) {
    const next=art.pick(run,e), last=run.thread.at(-1), n=run.board.n;
    const d=next-last;
    const dir=d%n===0 ? Math.sign(d)*n : Math.sign(d);
    if (next>=0 && d && (d%n===0 || Math.floor(next/n)===Math.floor(last/n))) {
      for (let i=last+dir; i!==next+dir && ready(); i+=dir) {
        turn(i);
        if (run.thread.at(-1)!==i) break;
      }
    }
    return;
  }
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
  else if (REWORK && key==='backspace') turn(run.light.segments.at(-1)?.from);
  else if (REWORK && key.startsWith('arrow')) {
    turn(run.thread.at(-1) + ({arrowdown:run.board.n,arrowup:-run.board.n,arrowleft:-1,arrowright:1})[key]);
  }
  else if (REWORK) return;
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
      if (REWORK) nextBed(run); else advance(run);
      if (!run.done) enter();
      else if (DEMO) begin(false);
      else end();
    } else if (DEMO) {
      if (REWORK) {
        if (timer>=.29) turn(guideFly(run));
        return;
      }
      cursor = nearest(run.board, run.mask).flip;
      if (timer >= .76) turn(cursor);
    }
  },
  render(_, dt) { art.draw(run, hover >= 0 ? hover : cursor, t, dt, REDUCED); },
}).start();
