import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { DEMO, SEED, REDUCED } from '../kit/env.js';
import { create, spin, dailySeed, NAMES, PAY, SCATTER } from './rules.js';
import { sequence } from './show.js';
import { createRenderer } from './render.js';
import { say, shareText } from './lines.js';
import { createSound } from './sound.js';
import logo from './logo.webp';
import idle from './oni0.webp';
import strike from './oni1.webp';
import cheer from './oni2.webp';
import './style.css';

const DAILY = 10, SHOWCASE = 305;
const opening = [
  2, 7, 6, 3, 5, 0,
  3, 1, 4, 0, 8, 2,
  6, 8, 2, -5, 1, 7,
  5, 0, 3, 6, 7, 4,
  1, 4, 5, 2, 0, 3,
];

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'scatter', name: 'THUNDER SCATTER', root,
  howTo: {
    intro: 'Spin for points. Every spin is free. No purchases, prizes or cash value.',
    steps: [
      ['Eight anywhere', 'Match 8 or more of a symbol anywhere. All matching symbols clear together. New ones tumble in until the board settles.'],
      ['Listen for thunder', 'On a scoring spin, lightning orbs add up and multiply the entire tumble. A 4× and a 5× make 9×.'],
      ['Four drums', 'Land 4 or more SCATTER drums for 8 automatic free spins. In the bonus, winning multipliers carry forward. Three drums add 3 spins, up to 20 total.'],
      ['Choose a mode', 'Free Play is endless. Daily 10 gives everyone the same ten spins each UTC day. Bonus Demo replays a fixed example without changing your score.'],
    ],
    keys: [['Space / Enter', 'Spin or stop the reels'], ['P / Esc', 'Pause or resume']],
    touch: [['Spin', 'Start or stop the reels'], ['Fast', 'Change speed for future spins']],
  },
  onPause: () => { cardOpen = false; sound.stop(); },
  onRestart: () => select(run.mode, true),
  onQuit() {
    // A paused spin is already resolved. Discard the interrupted run so
    // returning to Daily can never reveal a partially consumed seed.
    sessions.delete(run.mode);
    select('free', run.mode === 'free');
  },
});
const sound = createSound(shell.audio);
const fmt = n => n.toLocaleString('en-US');
const box = (className, ...kids) => el('div', 'ts-' + className, ...kids);
const button = (className, action, ...kids) => el('button', { type: 'button', class: 'ts-' + className, onclick: action }, ...kids);
const icon = id => el('span', { class: 'ts-symbol ts-id-' + id, 'aria-hidden': true });
const artwork = (src, alt = '') => el('img', { src, alt, draggable: 'false' });

const modeFree = button('tab', () => select('free'), 'Free play');
const modeDaily = button('tab', () => select('daily'), 'Daily 10');
const badge = el('span', 'ts-badge');
shell.hud.append(box('tabs', modeFree, modeDaily), badge);
const drum = box('drummer', artwork(idle), artwork(strike), artwork(cheer));
const tryLabel = el('span', null, 'Bonus demo');
const tryBonus = button('try', () => select(run.mode === 'demo' ? 'free' : 'demo'), icon(SCATTER), tryLabel);
const marquee = el('div', { class: 'ts-marquee', role: 'status', 'aria-live': 'polite' });
const multiplier = el('strong', null, '1×');
const bank = box('bank', el('small', null, 'Multiplier'), multiplier);
const canvas = el('canvas', { width: 600, height: 500, role: 'img', 'aria-label': 'Six reels of five symbols' });
const cabinet = box('cabinet', box('sign', marquee, bank), box('rim', box('reels', canvas),
  ...Array.from({ length: 4 }, () => el('i', 'ts-corner'))));
const total = el('b'), won = el('b');
const spinLabel = el('span');
const spinButton = button('spin', press, shell.icon('again'), spinLabel);
const fastButton = button('switch', toggleFast, el('b', 'ts-fast', '»'), el('span', null, 'Fast'));
const infoButton = button('switch', info, el('b', 'ts-info', 'i'), el('span', null, 'Rules'));
const deck = box('deck', infoButton, box('readout', el('small', null, 'Score'), total),
  spinButton, box('readout', el('small', null, 'Win'), won), fastButton);
const status = el('span', 'ts-status');
const house = box('house', box('wings', el('h1', 'ts-logo', artwork(logo, 'Thunder Scatter')), drum, tryBonus), cabinet);
shell.stage.append(box('sky'), house, deck, box('foot', status, el('span', null, 'Points only · No cash value')));
const paint = createRenderer(canvas);
const sessions = new Map();
let run, result, cues = [], current, elapsed = 0, clock = 0, stops = 0;
let fast = !DEMO && shell.store.read().fast === true;
let cardOpen = false;
fastButton.setAttribute('aria-pressed', String(fast));

function toggleFast() {
  fast = !fast;
  fastButton.setAttribute('aria-pressed', String(fast));
  shell.store.update(data => { data.fast = fast; });
  sound.unlock();
  shell.audio.sfx('select');
}

function info() {
  if (cardOpen) return;
  cardOpen = true;
  sound.stop();
  const rows = PAY.map((pay, id) => el('tr', null, el('th', { scope: 'row' }, icon(id), NAMES[id]), ...pay.map(n => el('td', null, n))));
  const table = el('table', 'ts-table',
    el('thead', null, el('tr', null, ...['Symbol','8–9','10–11','12+'].map(text => el('th', null, text)))),
    el('tbody', null, ...rows));
  const close = button('close', closeInfo, 'Back to reels');
  close.setAttribute('data-ak-first', '');
  shell.card(el('section', 'ak-card ts-rules',
    el('h2', 'ak-card-title', 'Points table'),
    el('p', null, 'Match 8+ anywhere. Matches clear and refill. Add the orbs, then multiply all the points from this spin.'),
    table,
    el('p', null, '4 drums start 8 free spins. Winning multipliers carry over. 3 drums during the bonus add 3 spins, up to 20 total.'),
    el('p', null, 'Every spin is free. Points have no cash value. Bonus Demo is a fixed replay with separate scores.'),
    el('p', 'ts-record', 'Best spin · ' + fmt(shell.store.best('spin') || 0)), close), { label: 'Points table and rules' });
}

function closeInfo() {
  cardOpen = false;
  shell.closeCard();
}

function session(mode) {
  const daily = dailySeed();
  const seed = mode === 'daily' ? daily.seed : mode === 'demo' ? SHOWCASE :
    SEED || crypto.getRandomValues(new Uint32Array(1))[0];
  return { mode, state: create(seed), board: opening, day: mode === 'daily' ? daily.day : '',
    best: 0, last: 0, counted: false, turns: 0 };
}

function select(mode, reset = false) {
  if (!reset && run && (mode === run.mode || (current.type !== 'idle' && run.mode !== 'demo'))) return;
  sound.stop();
  sound.bonusMusic(false);
  if (reset || mode === 'demo' || !sessions.has(mode)) sessions.set(mode, session(mode));
  run = sessions.get(mode);
  shell.started({ count: false });
  root.dataset.mode = mode;
  modeFree.setAttribute('aria-pressed', String(mode === 'free'));
  modeDaily.setAttribute('aria-pressed', String(mode === 'daily'));
  tryLabel.textContent = mode === 'demo' ? 'Exit demo' : 'Bonus demo';
  current = { type: 'idle', step: { board: run.board } };
  cues = [];
  elapsed = 0;
  result = null;
  total.textContent = fmt(run.state.total);
  won.textContent = fmt(run.last);
  multiplier.textContent = '1×';
  announce('8+ anywhere', '·', icon(SCATTER), '4 drums = 8 free spins');
  updateControls();
  if (DEMO || mode === 'demo') startSpin();
}

function announce(...parts) {
  marquee.replaceChildren(...parts);
}

function updateControls() {
  const { state, mode } = run;
  const active = current.type !== 'idle', rolling = current.type === 'roll';
  const busy = active && mode !== 'demo';
  modeFree.disabled = modeDaily.disabled = tryBonus.disabled = busy;
  spinButton.disabled = active && !rolling;
  spinLabel.textContent = rolling ? 'Stop' : active ? '•••' : 'Spin';
  spinButton.setAttribute('aria-label', rolling ? 'Stop reels' : active ? 'Resolving spin' : 'Spin');
  root.dataset.phase = current.type;
  root.classList.toggle('ts-bonus', !!(result?.bonus && active || current.type === 'bonus'));
  const n = result?.bonus && active && current.type !== 'finale' ? state.free + 1 - result.awarded : 0;
  badge.textContent = n ? n + ' free spin' + (n === 1 ? '' : 's') : '';
  badge.hidden = !n;
  status.textContent = mode === 'demo' ? 'Bonus demo · replay' : mode === 'daily' ?
    'Daily · ' + state.spins + ' / ' + DAILY : 'Best spin · ' + fmt(shell.store.best('spin') || 0);
}

function press() {
  if (DEMO || cardOpen || shell.state !== 'play') return;
  if (current.type === 'idle' && run.mode === 'demo') select('demo', true);
  else if (current.type === 'idle') startSpin();
  else if (current.type === 'roll') elapsed = current.seconds;
}

function startSpin() {
  sound.unlock();
  if (!run.counted && !DEMO) {
    run.counted = true;
    shell.started();
  }
  const { state, board } = run;
  const previous = state.mult;
  result = spin(state);
  run.turns++;
  cues = sequence(result, board, previous, fast);
  won.textContent = '0';
  stops = 0;
  enter();
}

function enter() {
  elapsed = 0;
  if (!cues.length) { settled(); return; }
  current = cues.shift();
  const { type, mult, step, base, value } = current;
  updateControls();
  multiplier.textContent = fmt(Math.max(1, mult)) + '×';
  const hit = result.points >= 250;
  switch (type) {
    case 'roll':
      sound.play('spin');
      announce(result.bonus ? 'Free spin · ' + fmt(run.state.bonusTotal - result.points) + ' bonus points' : '8+ anywhere  •  Match to tumble');
      break;
    case 'strike':
      sound.play('thunder');
      sound.call(value, current.rate);
      shell.haptic(20);
      announce(mult > value ? (mult - value) + '× + ' + value + '× = ' + mult + '×' : value + '× Thunder!');
      break;
    case 'light':
      sound.play('win');
      announce(...step.wins.flatMap(w => [icon(w.id), w.count + ' matched  +' + fmt(w.points)]));
      won.textContent = fmt(base);
      break;
    case 'burst': sound.play('pop'); break;
    case 'drop': sound.play('drop'); break;
    case 'rest':
      announce(result.awarded ? 'Drum roll!' : result.scatters ? result.scatters + ' of ' + (result.bonus ? 3 : 4) + ' drums' : say('miss', run.state.rng));
      break;
    case 'collect':
      sound.play(hit ? 'big' : 'total');
      shell.haptic(hit ? [25, 60, 30] : 12);
      announce(fmt(base) + (result.mult > 1 ? ' × ' + fmt(result.mult) + ' = ' + fmt(result.points) : '') + ' points');
      total.textContent = fmt(run.state.total);
      won.textContent = fmt(result.points);
      break;
    case 'bonus':
      if (!result.bonus) sound.bonusMusic(true);
      sound.play('bonus');
      sound.call('scatter');
      announce(result.scatters + ' drums · +' + result.awarded + ' free spins');
      break;
    case 'finale':
      sound.bonusMusic(false);
      sound.play('big');
      announce('Bonus total · ' + fmt(result.bonusTotal));
      break;
  }
}

function settled() {
  const { state, mode } = run;
  run.board = result.steps.at(-1).board;
  run.best = Math.max(run.best, result.points);
  run.last = result.points;
  if (!DEMO && mode !== 'demo' && result.points) shell.store.recordBest('spin', result.points);
  if (state.free || DEMO) { startSpin(); return; }
  current = { type: 'idle', step: result.steps.at(-1) };
  updateControls();
  const summary = run.board.map(id => id === SCATTER ? 'drum' : id < 0 ? -id + ' times' : NAMES[id]);
  canvas.setAttribute('aria-label', 'Final board by row. ' + summary.join(', '));
  if (mode === 'demo') {
    announce('Demo complete · ' + fmt(state.total) + ' points');
    spinLabel.textContent = 'Replay';
    spinButton.setAttribute('aria-label', 'Replay bonus demo');
  } else if (mode === 'daily' && state.spins >= DAILY) {
    shell.over({
      title: 'Daily 10 · ' + run.day, score: state.total, label: 'Points',
      bestKey: 'daily:' + run.day, stats: [['Best spin', fmt(run.best)], ['Free spins', run.turns - DAILY]],
      line: say(run.turns > DAILY ? 'free' : run.best >= 250 ? 'big' : 'win', state.rng),
      share: shareText({ day: run.day, score: state.total, best: run.best }),
      onMenu: () => { sessions.delete('daily'); select('free'); },
      onAgain: () => select('daily', true),
    });
  }
}

function tick(dt) {
  clock += dt;
  if (current.type === 'idle') return;
  elapsed += dt;
  if (current.type === 'roll') {
    const progress = elapsed / current.seconds;
    while (stops < 6 && progress >= .432 + stops * .079) {
      sound.play('stop');
      stops++;
    }
  }
  if (elapsed >= current.seconds) enter();
}

addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || DEMO) return;
  if (cardOpen && e.key === 'Escape') { e.preventDefault(); closeInfo(); return; }
  if (shell.state !== 'play' || cardOpen || ![' ', 'Enter'].includes(e.key)) return;
  if (e.target.closest?.('button, a') && e.target !== spinButton) return;
  e.preventDefault();
  if (!e.repeat) press();
});
select('free');
createLoop({
  paused: () => shell.state !== 'play' || cardOpen || (DEMO && !!document.getElementById('agi-intro')),
  update: tick,
  render() {
    if (shell.state !== 'play' || cardOpen) return;
    const p = current.seconds ? Math.min(1, elapsed / current.seconds) : 1;
    const pose = current.type === 'strike' && p < .68 ? 'hit' :
      current.type === 'bonus' || current.type === 'finale' || (current.type === 'collect' && result.points >= 250) ? 'cheer' : 'idle';
    if (root.dataset.pose !== pose) root.dataset.pose = pose;
    paint(current, REDUCED && current.type === 'idle' ? 1 : p, clock, result);
  },
}).start();
