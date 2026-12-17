import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { activateCloak, heist, mirror, sneak, solve, streakMult } from './inside.js';
import { REWORK, DEMO, SEED, REDUCED } from '../kit/env.js';
import { fmt, gradeOf, Hitstop } from '../kit/fx.js';
import { createRun, dailySeed, hint, legal, canLeap, route, step, hot, DAILY, SIZE } from './rules.js';
import { createRenderer } from './render.js';
import { say, shareText } from './lines.js';
import { createSound } from './sound.js';
import './style.css';

const shell = createShell({
  game: 'catburglar', name: 'CAT BURGLAR', root: document.getElementById('ak-root'),
  howTo: REWORK ? {
    intro: 'Two burglars share a shadow. Move the black cat and the ginger kitten goes the opposite way.',
    steps: [
      ['Borrow the fish', 'Either cat can collect the key fish or the blue diamond. A wall stops the kitten while the black cat keeps moving.'],
      ['Shadow Cloak', 'Grabbing the diamond or escaping cleanly charges Shadow Cloak. Press E, Space, or Cloak to slip both cats safely through one active laser or spotlight beam!'],
      ['Leave together', 'With the fish, place one cat on the paw print and the other on the green door at the same time.'],
      ['Master thief flow', 'Chain clean escapes to escalate your Phantom Streak multiplier (up to 2x) and chase an S+ heist rank.'],
      ['Daily Run', 'Escape six galleries together. A new museum opens at midnight UTC.'],
    ],
    touch: [['Swipe or tap', 'Move black cat'], ['Tap black cat', 'Wait'], ['Cloak', 'Slip through one beam']],
    keys: [['Arrows, WASD or click', 'Move black cat'], ['E / Space', 'Shadow Cloak (or Wait)'], ['H', 'Hint'], ['Esc / P', 'Pause']],
  } : {
    intro: 'Steal the golden fish and get to the green door. Take your time. The floor only moves when you do.',
    steps: [
      ['Sneak', 'Move one square at a time. Red tiles set off the alarm. The red and dark panels swap after each step.'],
      ['Watch the camera', 'Its red beam rotates clockwise with every move. Orange dots mark the next sweep. The beam stops at displays.'],
      ['Leap', 'Tap a cyan double arrow to leap two squares once per room. You can jump over a laser or an exhibit. Land on a safe tile.'],
      ['Wait', 'Tap the cat to skip a turn and flip the panels. Never wait on red. Statues block the way.'],
      ['Escape', 'Run out of moves or trip the alarm and you lose a heart. You get three hearts per heist.'],
      ['Score', 'Escape for 500 plus 25 per spare move. Pick up the blue jewel for 350 extra. Match par without hints for 150 more.'],
      ['Daily Run', 'Clear six galleries. The route changes at midnight UTC.'],
    ],
    touch: [['Tap or swipe', 'Move one square'], ['Tap the cat', 'Wait a turn'], ['Hint', 'Show the next step']],
    keys: [['Click or arrows', 'Move one square'], ['Shift + arrow', 'Leap two squares'], ['Space', 'Wait a turn'], ['H', 'Show the next step'], ['Esc / P', 'Pause']],
  },
  onPause: () => { buffered = null; },
  onRestart: () => start(run.mode),
  onQuit: () => queueMicrotask(title),
});
const sound = createSound(shell.audio);
const score = shell.chip('Score', 0, { accent: true });
const stealthMeter = shell.meter('Stealth', { tone: 'violet' });
if (!REWORK) stealthMeter.hide(true);
const hitstop = new Hitstop();
const canvas = el('canvas', { class: 'cb-canvas', tabindex: -1, 'aria-label': 'Museum floor. Arrows to move, E for Shadow Cloak, Space to wait, H for a hint.' });
const art = createRenderer(canvas);
const roomLabel = el('b'), hearts = el('span', 'cb-hearts'), moves = el('strong');
const par = el('span', 'cb-par');
const words = el('span'), hintButton = el('button', { class: 'cb-hint', type: 'button' }, 'Hint');
const cloakButton = el('button', { class: 'cb-cloak', type: 'button', hidden: !REWORK }, 'Cloak');
const result = el('div', { class: 'cb-result', hidden: true });
const box = el('div', 'cb-box', result);
const caption = el('div', 'cb-voice',
  el('img', { src: '/images/landing/agi1-face.webp', alt: 'AGI-1', width: 41, height: 41 }),
  el('div', { role: 'status' }, words), el('div', 'cb-actions', cloakButton, hintButton));
const panel = el('div', 'cb-panel', el('div', 'cb-table',
  el('div', 'cb-header', roomLabel, hearts, par, moves), box, caption));
shell.stage.append(canvas, panel);

let run, action, suggested, hover, demoPath, buffered;
let time = 0, age = 0, delay = 0;
const layout = () => art.layout(shell.state === 'title', box.getBoundingClientRect());
new ResizeObserver(layout).observe(shell.stage);
new ResizeObserver(layout).observe(box);
const speak = key => { words.textContent = say(key, run.seed + run.level + run.turn + run.hearts); };
const active = () => !DEMO && shell.state === 'play' && !run.over;
const ready = () => active() && !action;
const changingRoom = () => ['escape', 'caught', 'timeout'].includes(action.type);

function title() {
  panel.hidden = true;
  run = null;
  art.clearFx();
  hitstop.clear();
  const best = shell.store.best('daily:' + dailySeed().day);
  shell.title({
    logo: ['CAT', { text: 'BURGLAR', tone: 'accent' }],
    tagline: REWORK ? 'Two cats. Opposite steps. One escape.' : 'Steal the fish. Dodge the red.',
    play: 'Play endless', onPlay: () => start('run'), best: shell.store.best(),
    modes: [{ label: 'Daily Run', sub: best ? "Today's best  ·  " + fmt(best) : '6 galleries  ·  One midnight heist',
      onClick: () => start('daily') }],
    fine: '6.3 ASTRA ULTRA', keysHint: false,
  });
  layout();
}

function hud() {
  roomLabel.textContent = run.mode === 'daily' ? 'Daily ' + run.level + '/' + DAILY : 'Room ' + run.level;
  hearts.textContent = '♥'.repeat(run.hearts) + '♡'.repeat(3 - run.hearts);
  hearts.setAttribute('aria-label', run.hearts + ' lives');
  par.textContent = 'Par ' + run.room.par;
  par.classList.toggle('cb-spent', run.hinted || run.turn >= run.room.par);
  const left = run.room.limit - run.turn;
  moves.textContent = left + (left === 1 ? ' move' : ' moves');
  moves.classList.toggle('cb-low', left <= 3);
  score.set(run.score, { pop: !REDUCED && !DEMO && (action?.type === 'escape' || action?.cloakDodge) });
  if (REWORK) {
    const charges = run.cloakCharges || 0;
    const ratio = run.cloaked || charges > 0 ? 1 : (run.flow || 0);
    const label = run.cloaked
      ? 'CLOAK ARMED'
      : charges > 0
        ? `CLOAK ×${charges}`
        : (run.streak || 0) >= 2
          ? `FLOW ×${streakMult(run.streak).toFixed(2).replace(/\.00$/, '')}`
          : 'Stealth';
    stealthMeter.set(ratio, { hot: Boolean(run.cloaked || charges > 0), text: label });
    cloakButton.textContent = run.cloaked ? 'Cloaked' : charges > 0 ? `Cloak ×${charges}` : 'Cloak';
    cloakButton.disabled = !run.cloaked && charges <= 0;
    cloakButton.classList.toggle('is-ready', charges > 0 && !run.cloaked);
    cloakButton.classList.toggle('is-armed', Boolean(run.cloaked));
  }
}

function start(mode) {
  const options = mode === 'daily' ? dailySeed() : { seed: SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0]) };
  run = (REWORK ? heist : createRun)({ mode, ...options });
  buffered = suggested = hover = action = null;
  art.clearFx();
  hitstop.clear();
  result.hidden = true;
  panel.hidden = false;
  shell.started();
  hud();
  layout();
  if (DEMO) {
    demoPath = (REWORK ? solve : route)(run.room, {}, true);
    delay = .22;
  } else {
    words.textContent = REWORK ? 'move black. ginger goes opposite. grab fish + diamond to charge Shadow Cloak!' : 'steal the fish. tap cyan to leap once!';
    canvas.focus({ preventScroll: true });
    sound('start');
  }
}

function finish() {
  const rank = gradeOf(run.score, [1200, 2600, 4500, 7000]);
  if (!DEMO && (run.won || run.score >= 2600)) shell.audio.fanfare(rank);
  const stats = [['Fish stolen', run.cleared], ['Jewels collected', run.gems], ['At par', run.perfect]];
  if (REWORK) stats.push(['Best streak', run.bestStreak || 0], ['Cloak slips', run.cloakDodges || 0]);
  shell.over({
    title: run.won ? 'Clean getaway!' : 'Caught red-pawed',
    score: run.score, rank, bestKey: run.mode === 'daily' ? 'daily:' + run.day : 'best',
    label: run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless heist',
    stats,
    line: say(run.won ? 'won' : 'over', run.level + run.gems),
    share: shareText(run), onAgain: () => start(run.mode), onMenu: title,
  });
}

function triggerCloak() {
  if (!REWORK || !ready()) return false;
  if (!activateCloak(run)) {
    words.textContent = run.cloaked
      ? 'Shadow Cloak is armed! Step right through any laser or spotlight.'
      : 'Grab a diamond or escape cleanly to charge Shadow Cloak.';
    return false;
  }
  hud();
  art.onCloak(run);
  sound('cloak');
  shell.haptic(14);
  words.textContent = 'Shadow Cloak armed! Both cats can slip through one spotlight beam.';
  canvas.focus({ preventScroll: true });
  return true;
}
cloakButton.addEventListener('click', triggerCloak);

function showHint() {
  if (!ready()) return;
  if (REWORK) {
    run.hinted=true;
    suggested=solve(run.room,run)?.[0];
  } else suggested = hint(run);
  hud();
  if (suggested == null) words.textContent = REWORK ? 'no time left. tap black to wait out the clock.' : 'no walking route left. try a leap if you can.';
  else if (suggested === run.pos) words.textContent = 'tap the cat to wait. no par bonus this room.';
  else speak('hint');
  sound('hint');
  canvas.focus({ preventScroll: true });
}
hintButton.addEventListener('click', showHint);

function move(to) {
  action = (REWORK ? sneak : step)(run, to);
  if (!action) {
    words.textContent = 'one tile at a time. tap the cat to wait.';
    return;
  }
  age = 0;
  suggested = hover = null;
  const { type, points, turn } = action;
  const badge = { caught: 'Alarm!', escape: '+' + fmt(points), timeout: 'Out of moves' }[type];
  result.hidden = DEMO || !badge;
  if (badge) result.textContent = badge;
  art.onAction(action, run);
  if (action.cloakDodge) hitstop.hit(0.055);
  else if (type === 'escape') hitstop.hit(0.06);
  else if (type === 'caught') hitstop.hit(0.05);
  if (DEMO) return;
  if (type === 'escape' && action.gem) award('catburglar');
  if (action.cloakDodge) sound('dodge', turn, run.streak || 1);
  sound(type, turn, action.streak || run.streak || 1);
  if (action.leap) sound('leap');
  shell.haptic(type === 'caught' ? [26, 30, 26] : action.cloakDodge ? 16 : 7);
  if (!badge) hud();
  if (REWORK && !badge) {
    if (action.cloakDodge) words.textContent = 'Phantom slip! +120 through the spotlight beam.';
    else if (type === 'gem') words.textContent = action.cloakEarned ? 'Diamond secured + Shadow Cloak charged (press E)!' : 'that sparkle is worth 350 at the exit.';
    else if (hot(run.room,run.pos,run.turn) || hot(run.room,run.pal,run.turn)) words.textContent = 'get both tails off red this turn, or arm Cloak (E)!';
    else if (run.fish) words.textContent = 'one on the paw print, one at the green door.';
    else words.textContent = 'either cat can grab the fish. walls stop ginger.';
  } else if (type !== 'step') speak(type);
  else if (hot(run.room, run.pos, run.turn)) words.textContent = 'move off red now. no waiting here!';
  else if (action.leap) words.textContent = 'nice vault. one leap per room.';
  else if (to === run.room.exit) words.textContent = 'door locked. the golden fish is the key.';
  else if (run.fish) words.textContent = 'head for the green door.';
  else if (run.level === 1 && run.turn <= 3) words.textContent = 'the camera turns clockwise. tap the cat to wait.';
  else words.textContent = 'fish first, then the door. par is ' + run.room.par + '.';
}

// Accept one move during a paw hop. A repeat tap never queues a wait, and
// danger tiles always require a fresh press after the floor has switched.
function requestMove(to) {
  if (!active()) return;
  if (!action) move(to);
  else if (!changingRoom() && buffered == null && to !== run.pos &&
      legal(run.room, run.pos, to) && (!REWORK || (mirror(run.room,run.pos,run.pal,to)!=null && (run.cloaked || !hot(run.room,mirror(run.room,run.pos,run.pal,to),run.turn)))) && (run.cloaked || !hot(run.room, to, run.turn))) buffered = to;
}

const offsets = { left: -1, right: 1, down: SIZE, up: -SIZE };
pointer(canvas, {
  down(p) {
    if (ready() && p.primary) canvas.focus({ preventScroll: true });
  },
  hover(p) {
    if (!ready()) return;
    hover = art.at(p);
    canvas.classList.toggle('cb-hover', legal(run.room, run.pos, hover) || canLeap(run,hover));
  },
  tap(p) {
    if (!active() || !p.primary) return;
    const to = art.at(p);
    if (to >= 0) requestMove(to);
  },
  swipe(p, dir) {
    if (active() && p.primary) requestMove(run.pos + offsets[dir]);
  },
});
window.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !active()) return;
  if (e.key === ' ' && e.target.closest?.('button,a')) return;
  const key = e.key.toLowerCase();
  const dir = { w: 'up', a: 'left', s: 'down', d: 'right' }[key] || key.replace('arrow', '');
  if (key !== 'h' && key !== 'e' && key !== ' ' && !Object.hasOwn(offsets, dir)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (key === 'h') showHint();
  else if (key === 'e') triggerCloak();
  else if (key === ' ' && REWORK && (run.cloakCharges || 0) > 0 && !run.cloaked) triggerCloak();
  else requestMove(run.pos + (offsets[dir] || 0) * (!REWORK && e.shiftKey ? 2 : 1));
});

if (DEMO) start('run');
else title();

createLoop({
  paused: () => shell.state === 'pause' || shell.state === 'over',
  update(dt) {
    time += dt;
    art.updateFx(dt, run);
    if (!run) return;
    if (hitstop.step(dt)) return;
    if (action) {
      age += dt;
      const transition = changingRoom();
      if (age < (transition ? .75 : action.leap ? .27 : .14)) return;
      result.hidden = true;
      if (transition) {
        hud();
        if (REWORK) words.textContent = 'collect the fish. finish on paw and door together.';
      }
      action = null;
      if (run.over) return DEMO ? start('run') : finish();
      if (buffered != null) {
        const next = buffered;
        buffered = null;
        move(next);
      }
      if (DEMO && !demoPath.length) demoPath = (REWORK ? solve : route)(run.room, {}, true);
    }
    if (DEMO && (delay -= dt) <= 0) {
      move(demoPath.shift());
      delay = .24;
    }
  },
  render() { art.draw(run, action, age, time, suggested, hover, REDUCED); },
}).start();
