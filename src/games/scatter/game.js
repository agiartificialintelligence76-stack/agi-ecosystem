import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { DEMO, SEED, REDUCED } from '../kit/env.js';
import { create, spin, seal, canSeal, scatterGrade, dailySeed, NAMES, PAY, SCATTER, GOLD, WILD, COLS, ROWS, STORM_MAX, ladder } from './rules.js';
import { sequence } from './show.js';
import { createRenderer } from './render.js';
import { say, shareText } from './lines.js';
import { createSound } from './sound.js';
import logo from './logo.webp';
import idle from './oni0.webp';
import strike from './oni1.webp';
import cheer from './oni2.webp';
import './style.css';

const DAILY = 10, SHOWCASE = 1602467;
const opening = [
  4, 1, 6, 0, 7,
  2, GOLD + 7, 5, 3, 1,
  3, 0, SCATTER, GOLD + 4, 2,
  6, 5, 2, 1, 4,
];

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'scatter', name: 'THUNDER SCATTER', root,
  howTo: {
    intro: 'Spin for points. Every spin is free. No purchases, prizes or cash value.',
    steps: [
      ['Start on the left', 'Match the same card in the first three or more columns. Any row counts. Two copies in each of three columns make eight winning ways.'],
      ['Gold turns wild', 'Winning cards clear. Winning gold cards flip into jokers, which can stand in for any card except a drum.'],
      ['Build a combo', 'Each cascade climbs one multiplier step. In free spins the steps double, all the way to 20×. Each new deal starts on the first step.'],
      ['Raijin Storm Crown', 'Every cascade chain (2+ tumbles in one deal) builds Storm Charge. At 3 charge, the next normal deal crowns a middle column with guaranteed Gold cards that flip Wild on win.'],
      ['Tactical Seal', 'Once every 4 normal deals, tap any card on the board before spinning to Seal it in place for the next deal—ideal for hunting 3-Drum Free Spins or Royal cascades.'],
      ['Three drums', 'Three SCATTER drums anywhere start 10 free spins. Each extra drum adds two. Three or more during the bonus add five, up to 20 spins total.'],
      ['Choose a mode', 'Free Play is endless. Daily 10 gives everyone the same ten deals each UTC day. Bonus Demo is a fixed replay with a separate score.'],
    ],
    keys: [['Space / Enter', 'Deal or stop the cards'], ['Click card', 'Seal / unseal a card when ready'], ['P / Esc', 'Pause or resume']],
    touch: [['Spin', 'Deal or stop the cards'], ['Tap a card', 'Seal / unseal a card when ready'], ['Fast', 'Speed up future spins'], ['Auto 10', 'Play up to ten deals. Tap again to cancel.']],
  },
  onPause: () => { cardOpen = false; cancelAuto(); sound.stop(); updateControls(); },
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
const icon = id => el('span', { class: 'ts-symbol ts-id-' + id, 'aria-hidden': true }, '♦♣♥♠JQKA'[id] || '');
const artwork = (src, alt = '') => el('img', { src, alt, draggable: 'false' });

const modeFree = button('tab', () => select('free'), 'Free play');
const modeDaily = button('tab', () => select('daily'), 'Daily 10');
shell.hud.append(box('tabs', modeFree, modeDaily));

const drum = box('drummer', artwork(idle), artwork(strike), artwork(cheer));
const marquee = el('div', { class: 'ts-marquee', role: 'status', 'aria-live': 'polite' });
const combo = el('b', null, 0);
const dots = Array.from({ length: 3 }, () => icon(SCATTER));
const rungs = ladder(false).map(() => el('strong'));
const remaining = el('b');
const sign = box('sign', box('combo', 'Combo ', combo), marquee, box('drums', ...dots), box('free', 'Free spin ', remaining));
const canvas = el('canvas', { width: 500, height: 488, role: 'img', 'aria-label': 'Five columns of four playing cards' });
const total = el('b'), won = el('b');
const stormOrbs = Array.from({ length: STORM_MAX }, () => el('i', 'ts-orb'));
const stormText = el('span', 'ts-storm-txt', 'STORM');
const sealText = el('span', 'ts-seal-txt', 'SEAL READY');
const powerBar = box('powers', box('storm-gauge', stormText, box('orbs', ...stormOrbs)), sealText);
const scores = box('scores', box('readout', el('small', null, 'Score'), total),
  box('readout', el('small', null, 'Win'), won));
const cabinet = box('cabinet', sign, box('ladder', ...rungs),
  box('rim', box('reels', canvas)), powerBar, scores);

const spinLabel = el('span');
const spinButton = button('spin', press, shell.icon('again'), spinLabel);
const fastButton = button('switch', toggleFast, el('b', 'ts-fast', '»'), el('span', null, 'Fast'));
const infoButton = button('switch', info, el('b', 'ts-info', 'i'), el('span', null, 'Rules'));
const autoLabel = el('span', null, 'Auto 10');
const autoButton = button('switch', toggleAuto, el('b', 'ts-auto', shell.icon('play')), autoLabel);
const tryLabel = el('span', null, 'Bonus demo');
const tryBonus = button('switch ts-try', () => select(run.mode === 'demo' ? returnMode : 'demo'), icon(SCATTER), tryLabel);
const deck = box('deck', infoButton, fastButton, spinButton, autoButton, tryBonus);
const status = el('span', 'ts-status');
const house = box('house', box('wings', el('h1', 'ts-logo', artwork(logo, 'Thunder Scatter')), drum), cabinet);
shell.stage.append(box('sky'), house, deck, box('foot', status, el('span', null, 'Points only · No cash value')));
const paint = createRenderer(canvas);
const sessions = new Map();
let run, result, cues = [], current, elapsed = 0, clock = 0, stops = 0, hoverIndex = -1;
let fast = !DEMO && shell.store.read().fast === true;
let cardOpen = false, autoLeft = 0, returnMode = 'free';
fastButton.setAttribute('aria-pressed', String(fast));

function cancelAuto() {
  autoLeft = 0;
  autoLabel.textContent = 'Auto 10';
  autoButton.setAttribute('aria-pressed', 'false');
}

function toggleAuto() {
  if (autoLeft) { cancelAuto(); updateControls(); return; }
  if (current.type !== 'idle' || run.mode === 'demo') return;
  autoLeft = run.mode === 'daily' ? DAILY - run.state.spins : 10;
  autoButton.setAttribute('aria-pressed', 'true');
  startSpin();
}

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
  cancelAuto();
  sound.stop();
  const rows = PAY.map((pay, id) => el('tr', null, el('th', { scope: 'row' }, icon(id), NAMES[id]), ...pay.map(n => el('td', null, n))));
  const table = el('table', 'ts-table',
    el('thead', null, el('tr', null, ...['Card', '3 cols', '4 cols', '5 cols'].map(text => el('th', null, text)))),
    el('tbody', null, ...rows));
  const close = button('close', closeInfo, 'Back to table');
  close.setAttribute('data-ak-first', '');
  shell.card(el('section', 'ak-card ts-rules',
    el('h2', 'ak-card-title', 'Points per way'),
    el('p', null, 'Match from the left in at least 3 columns, any row. Count only the longest run. Two copies in each of three columns score 2 × 2 × 2 = 8 ways.'),
    table,
    el('p', null, 'Winning gold cards turn wild. Each cascade climbs one step. The ladder resets every spin and doubles during free spins.'),
    el('p', null, 'Storm Crown: 3 cascade chains (2+ tumbles) crown a middle column with guaranteed Gold cards on the next normal deal. Tactical Seal: once per 4 normal deals, tap any card to hold it for the next spin.'),
    el('p', null, '3 drums start 10 free spins, plus 2 per extra drum. During the bonus, 3 or more add 5 spins. Limit 20 total.'),
    el('p', null, 'Free simulator. No cash value. Bonus Demo is a fixed replay with separate scores.'),
    el('p', 'ts-record', 'Best spin · ' + fmt(shell.store.best('cards:spin') || 0)), close), { label: 'Points table and rules' });
}

function closeInfo() {
  cardOpen = false;
  shell.closeCard();
  updateControls();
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
  if (mode === 'demo' && run?.mode !== 'demo') returnMode = run?.mode || 'free';
  cancelAuto();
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
  announce('3 drums · 10 free spins');
  updateControls();
  if (DEMO || mode === 'demo') startSpin();
}

function announce(...parts) {
  marquee.replaceChildren(...parts);
}

function updateControls() {
  const { state, mode } = run;
  const { type, step } = current;
  const active = type !== 'idle', rolling = type === 'roll';
  modeFree.disabled = modeDaily.disabled = tryBonus.disabled = active && mode !== 'demo';
  autoButton.disabled = mode === 'demo' || (active && !autoLeft);
  spinButton.disabled = active && !rolling;
  spinLabel.textContent = rolling ? 'Stop' : active ? '•••' : 'Spin';
  spinButton.setAttribute('aria-label', rolling ? 'Stop deal' : active ? 'Resolving spin' : 'Spin');
  root.dataset.phase = type;
  const bonus = active && (result.bonus || type === 'bonus');
  const stormArmed = state.stormColumn >= 1;
  const stormLive = active && (result?.stormColumn ?? -1) >= 1;
  root.classList.toggle('ts-bonus', bonus);
  root.classList.toggle('ts-storm', stormArmed || stormLive);
  if (bonus) remaining.textContent = type === 'bonus' || type === 'finale' ? state.free : state.free + 1 - result.awarded;
  const levels = ladder(bonus);
  const mult = !active || type === 'bonus' ? levels[0] : step.wins.length ? step.mult : result.mult;
  combo.textContent = current.combo || 0;
  rungs.forEach((rung, i) => {
    rung.textContent = '×' + levels[i];
    rung.classList.toggle('ts-lit', levels[i] === mult);
  });
  const drums = rolling ? 0 : step.board.filter(id => id === SCATTER).length;
  dots.forEach((dot, i) => dot.classList.toggle('ts-lit', i < drums));
  stormOrbs.forEach((orb, i) => orb.classList.toggle('ts-lit', stormArmed || stormLive || i < state.stormCharge));
  stormText.textContent = stormLive ? 'STORM CROWN!' : stormArmed ? 'CROWN READY' : 'STORM';
  powerBar.classList.toggle('ts-storm-hot', stormArmed || stormLive);
  const sealable = !active && mode !== 'demo' && !DEMO && canSeal(state);
  canvas.classList.toggle('ts-sealable', sealable);
  sealText.classList.toggle('ts-seal-ready', sealable);
  sealText.classList.toggle('ts-seal-locked', state.sealedIndex >= 0);
  sealText.textContent = mode === 'demo' ? 'DEMO' :
    state.sealedIndex >= 0 ? 'SEALED · ' + (state.sealedCard === SCATTER ? 'DRUM' : NAMES[state.sealedCard % GOLD].toUpperCase()) :
    sealable ? 'SEAL READY · TAP CARD' :
    state.free ? 'BONUS ACTIVE' : 'SEAL IN ' + state.sealCooldown;
  status.textContent = mode === 'demo' ? 'Bonus demo · replay' : mode === 'daily' ?
    'Daily · ' + state.spins + ' / ' + DAILY : 'Best spin · ' + fmt(shell.store.best('cards:spin') || 0);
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
  if (autoLeft && !state.free) {
    autoLeft--;
    if (autoLeft) autoLabel.textContent = 'Stop · ' + autoLeft;
    else cancelAuto();
  }
  result = spin(state);
  run.turns++;
  cues = sequence(result, board, fast);
  won.textContent = fmt(result.bonus ? result.bonusTotal - result.points : 0);
  stops = 0;
  enter();
}

// Let a cold decoder catch up before starting the clock on a spoken
// highlight. A blocked or missing audio file must never stall the game.
function speak(cue, call) {
  cue.wait = .65;
  sound.call(call, cue.rate).finally(() => { cue.wait = 0; });
}

function enter() {
  elapsed = 0;
  if (!cues.length) { settled(); return; }
  current = cues.shift();
  const { type, step, win, call } = current;
  updateControls();
  if (call) speak(current, call);
  switch (type) {
    case 'roll':
      sound.play(result.stormColumn >= 1 ? 'storm' : 'spin');
      announce(result.stormColumn >= 1 ? 'Raijin Storm Crown · Gold column!' :
        result.bonus ? fmt(run.state.bonusTotal - result.points) + ' bonus points' : 'Match from the left');
      break;
    case 'light':
      sound.play('win');
      announce(icon(win.id), NAMES[win.id], '·', win.ways + (win.ways === 1 ? ' way' : ' ways'));
      break;
    case 'strike':
      if (step.mult > 1) sound.play('thunder');
      shell.haptic(16);
      announce(fmt(step.base) + ' × ' + step.mult + ' = ' + fmt(step.points));
      won.textContent = fmt((result.bonus ? result.bonusTotal - result.points : 0) + current.won);
      total.textContent = fmt(run.state.total - result.points + current.won);
      break;
    case 'flip':
      sound.play('flip');
      announce('Gold turns wild!');
      break;
    case 'burst': sound.play('pop'); break;
    case 'drop': sound.play('drop'); break;
    case 'rest':
      announce(result.scatters >= 3 ? 'Bonus limit reached' : result.scatters ?
        result.scatters + ' of 3 drums' : say('miss', run.state.rng));
      break;
    case 'collect': {
      const hit = result.points >= 250;
      sound.play(hit ? 'big' : 'total');
      shell.haptic(hit ? [25, 60, 30] : 12);
      announce(fmt(result.points) + ' points · ' + result.mult + '× peak');
      break;
    }
    case 'bonus':
      if (!result.bonus) sound.bonusMusic(true);
      sound.play('bonus');
      speak(current, 'scatter');
      announce(result.scatters + ' drums · +' + result.awarded + ' spins');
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
  run.last = result.bonus ? result.bonusTotal : result.points;
  if (!DEMO && mode !== 'demo' && result.points) shell.store.recordBest('cards:spin', result.points);
  if (state.free || autoLeft || DEMO) { startSpin(); return; }
  current = { type: 'idle', step: result.steps.at(-1) };
  updateControls();
  const summary = run.board.map(id => id === SCATTER ? 'drum' : id === WILD ? 'wild' :
    (id >= GOLD ? 'gold ' : '') + NAMES[id % GOLD]);
  canvas.setAttribute('aria-label', 'Final board by row. ' + summary.join(', '));
  if (mode === 'demo') {
    announce('Demo complete · ' + fmt(state.total) + ' points');
    spinLabel.textContent = 'Replay';
    spinButton.setAttribute('aria-label', 'Replay bonus demo');
  } else if (mode === 'daily' && state.spins >= DAILY) {
    const rank = scatterGrade(state.total);
    if (!DEMO) shell.audio.fanfare(rank);
    shell.over({
      title: 'Daily 10 · ' + run.day, score: state.total, label: 'Points', rank,
      bestKey: 'cards:daily:' + run.day,
      stats: [['Best spin', fmt(run.best)], ['Free spins', run.turns - DAILY], ['Storm crowns', state.stormTriggers], ['Seals used', state.sealsUsed]],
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
  if (current.wait > 0) {
    current.wait -= dt;
    if (current.wait <= 0) sound.stop();
    return;
  }
  elapsed += dt;
  if (current.type === 'roll') {
    const progress = elapsed / current.seconds;
    while (stops < COLS && progress >= .61 + stops * .075) {
      sound.play('stop');
      stops++;
    }
  }
  if (elapsed >= current.seconds) enter();
}

function cardAt(e) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return -1;
  const col = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
  const row = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
  return row * COLS + col;
}
canvas.addEventListener('pointermove', e => {
  if (DEMO || cardOpen || shell.state !== 'play' || current.type !== 'idle' || run.mode === 'demo' || !canSeal(run.state)) {
    hoverIndex = -1;
    return;
  }
  hoverIndex = cardAt(e);
});
canvas.addEventListener('pointerleave', () => { hoverIndex = -1; });
canvas.addEventListener('pointerdown', e => {
  if (DEMO || cardOpen || shell.state !== 'play' || e.button !== 0) return;
  if (current.type !== 'idle' || run.mode === 'demo' || !canSeal(run.state)) return;
  const idx = cardAt(e);
  if (idx < 0) return;
  sound.unlock();
  const locked = seal(run.state, idx, run.board);
  sound.play(locked ? 'seal' : 'stop');
  shell.haptic(12);
  announce(locked ? 'Card sealed for next spin!' : 'Seal cleared');
  updateControls();
});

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
    paint(current, REDUCED && current.type === 'idle' ? 1 : p, clock, result, {
      stormColumn: run.state.stormColumn,
      sealedIndex: run.state.sealedIndex,
      canSeal: run.mode !== 'demo' && !DEMO && canSeal(run.state),
      hoverIndex,
    });
  },
}).start();
