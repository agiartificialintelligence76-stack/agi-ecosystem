import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { DEMO, REDUCED, SEED, TOUCH } from '../kit/env.js';
import { DAILY, createRun, dailySeed, pilot, step } from './rules.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { say, shareText } from './lines.js';
import './style.css';

let run, ready;
const held = new Set();
const shell = createShell({
  game: 'twintide', name: 'TWIN TIDE', root: document.getElementById('ak-root'),
  howTo: {
    intro: 'Steer two koi with one finger. Line up their noses with the pearls. The rings at nose height light up when you line up.',
    steps: [
      ['Split and reunite', 'Hold to pass a center rock. Release to slip between two rocks. Three bumps end your swim.'],
      ['Catch both pearls', 'Each pair is worth 100 points. Consecutive pairs add 20 per gate, up to 300. A narrow escape earns 40.'],
      ['Lantern blessing', 'Meet the pink lanterns with both noses to block one bump. Look for a quick detour on repeated lanes. You can carry one blessing.'],
      ['Find the sun', 'Time your switch so the koi meet the gold pair halfway. Each is worth 300. Every five restore one heart.'],
      ['Daily Run', 'Swim 40 gates on the same course as everyone else. A new river arrives at midnight UTC.'],
    ],
    touch: [['Hold anywhere', 'Split'], ['Release', 'Reunite']],
    keys: [['Space or mouse', 'Hold to split, release to reunite'], ['P or Esc', 'Pause']],
  },
  onPause: () => held.clear(),
  onResume: () => { tip(); canvas.focus({ preventScroll: true }); },
  onRestart: () => start(run.mode),
  onQuit: () => queueMicrotask(title),
});

const canvas = el('canvas', { tabindex: -1, 'aria-label': 'Hold to split the koi. Release to reunite. Catch pearls and avoid rocks.' });
const hint = el('div', 'tt-hint');
const progress = el('div', 'tt-progress');
const comment = el('div', 'tt-comment');
const coach = el('div', 'tt-coach', el('img', { src: '/images/landing/agi1-face.webp', alt: 'AGI-1' }), comment);
shell.stage.append(canvas, progress, coach, hint);
const score = shell.chip('Score', 0, { accent: true });
const hearts = shell.chip('', '');
hearts.node.classList.add('tt-hearts');
const art = createRenderer(canvas);
const sound = createSound(shell.audio);
let hideAt = 0;

function title() {
  const best = shell.store.best('daily:' + dailySeed().day);
  shell.title({
    logo: ['TWIN', { text: 'TIDE', tone: 'accent' }],
    tagline: 'Two koi. One touch. A river of pearls.',
    play: 'Play', onPlay: () => start('endless'),
    best: shell.store.best(), keysHint: false,
    modes: [{ label: 'Daily Run', sub: best ? "Today's best · " + best.toLocaleString('en-US') : '40 gates', onClick: () => start('daily') }],
  });
}

function hud() {
  score.set(run.score, { pop: !REDUCED && run.score > 0 });
  hearts.set('♥'.repeat(run.hearts) + '♡'.repeat(3 - run.hearts));
  hearts.node.setAttribute('aria-label', run.hearts + ' hearts');
  progress.textContent = (run.mode === 'daily' ? 'Daily Run  ' + run.gates + '/' + DAILY : 'Gates  ' + run.gates)
    + '  •  ☀ ' + (run.suns % 5) + '/5' + (run.streak >= 2 ? '  •  ' + run.streak + ' chain' : '');
}

function tip() {
  const hold = TOUCH ? 'Hold anywhere' : 'Hold mouse or Space';
  if (ready) hint.textContent = hold + ' to split • Pink lanterns shield you';
  else if (run.gates === 0) hint.textContent = held.size ? 'Keep holding for the pearls' : hold + ' to split';
  else if (run.gates === 1) hint.textContent = held.size ? 'Release to reunite' : 'Stay together';
  else hint.textContent = 'Hold to split   •   Release to reunite';
  const teachSun = run.rows[0]?.gold && !run.suns && run.gates < 9;
  if (teachSun) hint.textContent = 'Switch halfway for a sun pair';
  hint.hidden = DEMO || (!teachSun && run.gates > 3);
}

function start(mode) {
  held.clear();
  hideAt = 0;
  ready = !DEMO;
  const options = mode === 'daily' ? dailySeed() : { seed: SEED || Math.floor(Math.random() * 2 ** 32) };
  run = createRun({ mode, ...options });
  shell.started({ count: !DEMO });
  art.reset();
  coach.hidden = true;
  hud();
  tip();
  if (!DEMO) {
    canvas.focus({ preventScroll: true });
    sound.start();
  }
}

function control(id, down) {
  if (DEMO || shell.state !== 'play' || run.over) return;
  const was = held.size > 0;
  if (down) {
    held.add(id);
    ready = false;
  } else held.delete(id);
  if (was !== (held.size > 0)) {
    sound.move(!was);
    tip();
  }
}

pointer(canvas, {
  down(p) {
    canvas.focus({ preventScroll: true });
    control(p.id, true);
  },
  up: p => control(p.id, false),
});
window.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.repeat || e.code !== 'Space' || shell.state !== 'play' || e.target.closest?.('button')) return;
  e.preventDefault();
  control('space', true);
});
window.addEventListener('keyup', e => { if (e.code === 'Space') control('space', false); });
window.addEventListener('blur', () => { held.clear(); if (!DEMO && shell.state === 'play') shell.pause(); });

function finish() {
  shell.over({
    title: run.won ? 'Headwaters!' : 'Tide out',
    label: run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless points',
    score: run.score, bestKey: run.mode === 'daily' ? 'daily:' + run.day : 'best',
    stats: [['Gates', run.gates], ['Pearl pairs', run.pairs], ['Best streak', run.best], ['Sun pairs', run.suns], ['Lanterns', run.lanterns]],
    line: say(run.won ? 'won' : 'over', run.score + run.seed),
    share: shareText(run), onAgain: () => start(run.mode), onMenu: title,
  });
}

function update() {
  if (shell.state !== 'play' || ready) return;
  const event = step(run, DEMO ? pilot(run) : held.size > 0);
  if (run.tick === run.lit && !DEMO) {
    shell.haptic(16);
    sound.start();
    hint.textContent = 'Lantern lit • One safe bump';
    hint.hidden = false;
    coach.hidden = true;
  }
  if (run.tick === hideAt) coach.hidden = true;
  if (!event) return;
  art.event(event, run);
  hud();
  if (DEMO) {
    if (run.over) start('endless');
    return;
  }
  if (run.streak === 10 && !event.row.gold) award('twintide');
  sound.event(event, run);
  if (event.hit || event.caught) shell.haptic(event.hit ? [35, 30, 25] : event.row.gold ? 15 : 7);
  tip();
  if (run.over) { finish(); return; }

  if (run.gates <= 3 || !hint.hidden) { coach.hidden = true; return; }
  if (event.saved) {
    hint.textContent = 'Lantern saved a heart!';
    hint.hidden = false;
    coach.hidden = true;
    return;
  }
  const line = event.heal ? 'heal' : event.hit ? 'hit' : event.row.gold && event.caught ? 'sun'
    : run.gates === 4 && !event.row.gold ? 'splash'
    : run.streak && run.streak % 5 === 0 && !event.row.gold ? 'combo' : null;
  if (line && (event.heal || event.hit || run.tick > hideAt + 100)) {
    comment.textContent = say(line, run.gates + run.suns + run.seed);
    coach.hidden = false;
    hideAt = run.tick + 200;
  }
}

if (DEMO) start('endless');
else title();
createLoop({
  paused: () => shell.state !== 'play' || ready,
  update,
  render: (_, dt) => art.draw(run, shell.state === 'title', shell.state === 'pause' ? 0 : dt),
}).start();
