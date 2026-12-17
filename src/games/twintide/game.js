import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { duet, swim, swapKoi, eclipseRatio, waltzRank } from './duet.js';
import { REWORK, DEMO, REDUCED, SEED, TOUCH } from '../kit/env.js';
import { Hitstop, gradeOf } from '../kit/fx.js';
import { DAILY, createRun, dailySeed, pilot, step } from './rules.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { say, shareText } from './lines.js';
import './style.css';

let run, ready;
const held = new Set();
const shell = createShell({
  game: 'twintide', name: 'TWIN TIDE', root: document.getElementById('ak-root'),
  howTo: REWORK ? {
    intro: 'Guide the red koi toward the orange sun. Its twin mirrors you across the pool.',
    steps: [
      ['Turn the pair', 'Point anywhere around the pond to set the red nose. Bring both colours together when the ripple meets the white circle.'],
      ['Read the current', 'Watch for drifting pearls. Touch the moon in the middle to trade places.'],
      ['Perfect catch', 'Hit the tiny centre of the arc to earn a lantern. It protects your next miss. Gold pairs heal a heart.'],
      ['Eclipse Harmony', 'Catching Sun and Moon pairs in unbroken rhythm charges Eclipse Grace. Full Eclipse triggers a Golden Lotus Wave that clears dark eddies and activates ×2 Waltz Harmony!'],
      ['Daily Run', 'Swim all 40 pairs before your three hearts run out.'],
    ],
    touch: [['Drag or tap', 'Aim red'], ['Tap moon', 'Swap']],
    keys: [['Left / Right', 'Turn'], ['Space', 'Swap'], ['P or Esc', 'Pause']],
  } : {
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

const canvas = el('canvas', { tabindex: -1, 'aria-label': REWORK ? 'Point red at the sun. Tap the moon to swap.' : 'Hold to split the koi. Release to reunite. Catch pearls and avoid rocks.' });
const hint = el('div', 'tt-hint');
const progress = el('div', 'tt-progress');
const comment = el('div', 'tt-comment');
const coach = el('div', 'tt-coach', el('img', { src: '/images/landing/agi1-face.webp', alt: 'AGI-1' }), comment);
shell.stage.append(canvas, progress, coach, hint);
const score = shell.chip('Score', 0, { accent: true });
const hearts = shell.chip('', '');
hearts.node.classList.add('tt-hearts');
const meterEclipse = REWORK ? shell.meter('Eclipse', { tone: 'gold' }) : null;
const hitstop = new Hitstop();
const art = createRenderer(canvas);
const sound = createSound(shell.audio);
let hideAt = 0;

function title() {
  const best = shell.store.best('daily:' + dailySeed().day);
  shell.title({
    logo: ['TWIN', { text: 'TIDE', tone: 'accent' }],
    tagline: REWORK ? 'Turn the twins. Catch a sunrise.' : 'Two koi. One touch. A river of pearls.',
    play: 'Play', onPlay: () => start('endless'),
    best: shell.store.best(), keysHint: false,
    modes: [{ label: 'Daily Run', sub: best ? "Today's best · " + best.toLocaleString('en-US') : REWORK ? '40 pairs' : '40 gates', onClick: () => start('daily') }],
  });
}

function hud() {
  score.set(run.score, { pop: !REDUCED && run.score > 0 });
  hearts.set('♥'.repeat(run.hearts) + '♡'.repeat(3 - run.hearts));
  hearts.node.setAttribute('aria-label', run.hearts + ' hearts');
  if (REWORK) {
    progress.textContent = (run.mode === 'daily' ? 'Daily  ' + run.gates + '/40' : 'Pairs  ' + run.pairs)
      + (run.ward ? '   •   Shield' : '') + (run.streak > 1 ? '   •   ' + run.streak + ' in a row' : '');
    const hot = run.eclipsePairs > 0;
    meterEclipse?.set(eclipseRatio(run), { hot, text: hot ? 'Eclipse ×2' : 'Eclipse' });
    return;
  }
  progress.textContent = (run.mode === 'daily' ? 'Daily Run  ' + run.gates + '/' + DAILY : 'Gates  ' + run.gates)
    + '  •  ☀ ' + (run.suns % 5) + '/5' + (run.streak >= 2 ? '  •  ' + run.streak + ' chain' : '');
}

function tip() {
  if (REWORK) {
    hint.textContent = run.gates < 2 ? 'Aim red at orange  ·  Drag or use ← →' :
      run.gates === 2 ? 'Watch the pearl drift' : 'Tap the moon or Space to swap';
    hint.hidden = DEMO || run.gates > 4;
    return;
  }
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
  run = (REWORK ? duet : createRun)({ mode, ...options });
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

function point(p, first) {
  if (!REWORK || DEMO || shell.state !== 'play' || run.over) return;
  const x = p.x - canvas.clientWidth / 2, y = p.y - canvas.clientHeight / 2;
  const r = Math.min(canvas.clientWidth, canvas.clientHeight) / 468;
  if (Math.hypot(x,y) > 42*r) run.aim = Math.atan2(y,x);
  else if (first) swapKoi(run);
}
pointer(canvas, {
  move: p => point(p, false),
  down(p) {
    canvas.focus({ preventScroll: true });
    point(p, true);
    control(p.id, true);
  },
  up: p => control(p.id, false),
});
window.addEventListener('keydown', e => {
  if (REWORK && !DEMO && shell.state === 'play' && !e.defaultPrevented && !e.target.closest?.('button')) {
    if (['Space','ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) {
        control(e.code,true);
        if (e.code === 'Space') swapKoi(run);
      }
    }
    return;
  }
  if (e.defaultPrevented || e.repeat || e.code !== 'Space' || shell.state !== 'play' || e.target.closest?.('button')) return;
  e.preventDefault();
  control('space', true);
});
window.addEventListener('keyup', e => { if (REWORK) control(e.code, false); else if (e.code === 'Space') control('space', false); });
window.addEventListener('blur', () => { held.clear(); if (!DEMO && shell.state === 'play') shell.pause(); });

function finish() {
  const rank = run.duet
    ? waltzRank(run)
    : gradeOf(run.score, run.mode === 'daily' ? [4000, 7500, 10500, 12000] : [2000, 5000, 9000, 14000]);
  if (!DEMO && (run.won || rank === 'S' || rank === 'S+')) shell.audio.fanfare(rank);
  const stats = [['Gates', run.gates], ['Pearl pairs', run.pairs], ['Best streak', run.best], ['Sun pairs', run.suns], ['Lanterns', run.lanterns]];
  if (run.duet) stats.push(['Eclipses', run.eclipses || 0]);
  shell.over({
    title: run.won ? 'Headwaters!' : 'Tide out',
    rank,
    label: run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless points',
    score: run.score, bestKey: run.mode === 'daily' ? 'daily:' + run.day : 'best',
    stats,
    line: REWORK ? (run.won ? 'you made a river feel like a duet.' : 'sun and moon are asking for an encore.') : say(run.won ? 'won' : 'over', run.score + run.seed),
    share: shareText(run), onAgain: () => start(run.mode), onMenu: title,
  });
}

function update(dt) {
  if (shell.state !== 'play' || ready) return;
  if (hitstop.step(dt)) return;
  const event = REWORK ? swim(run, Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')), DEMO) : step(run, DEMO ? pilot(run) : held.size > 0);
  if (!REWORK && run.tick === run.lit && !DEMO) {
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
  if (event.eclipseTriggered || (event.caught && event.row.gold && event.perfect)) hitstop.hit(.045);
  if (run.streak === 10 && (REWORK || !event.row.gold)) award('twintide');
  sound.event(event, run);
  if (event.hit || event.caught) shell.haptic(event.hit ? [35, 30, 25] : event.eclipseTriggered ? [16, 28, 16] : event.row.gold ? 15 : 7);
  tip();
  if (run.over) { finish(); return; }

  if (REWORK || run.gates <= 3 || !hint.hidden) { coach.hidden = true; return; }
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
