import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { DEMO, SEED, REDUCED, TOUCH } from '../kit/env.js';
import { fmt } from '../kit/fx.js';
import { createRun, dailySeed, hold, release, cancel, aim, atRelay, relayCenter, boost, tick, pilot, DAILY, HZ } from './rules.js';
import { createRenderer } from './render.js';
import { say, shareText } from './lines.js';
import './style.css';

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'skyhook', name: 'SKYHOOK', root,
  howTo: {
    intro: 'A cat, a package and a very long postal route. Deliver to the next planet before you run out of stamps.',
    steps: [
      ['Swing', 'Hold anywhere on the sky. The cat swings around the planet. You can take as many laps as you like.'],
      ['Let go on mint', 'The dotted line shows your launch path. Release when it turns mint to catch the next orbit. A miss costs a stamp.'],
      ['Thread the gold', 'Line up the parcel for a gold delivery. Three gold in a row restore a stamp, up to three.'],
      ['Relay boost', 'After launch, tap again inside the pink gate. One try per flight, worth 100 extra points. Link gates to add 25 each, up to 200. A missed gate costs no stamp.'],
      ['Score', 'Each delivery earns 100, plus 100 for gold and 25 on your first lap. Each previous gold in your streak adds 20, up to 100.'],
      ['Daily Run', 'Deliver to 12 planets on the same route as everyone else. A fresh route starts at midnight UTC.'],
    ],
    touch: [['Hold', 'Swing'], ['Release', 'Launch'], ['Tap in flight', 'Boost at the pink gate']],
    keys: [['Mouse / Space', 'Hold to swing, release to launch'], ['Esc / P', 'Pause']],
  },
  onPause: abort,
  onResume: () => canvas.focus({ preventScroll: true }),
  onRestart: () => start(run.mode),
  onQuit: () => queueMicrotask(title),
});

const score = shell.chip('Score', 0, { accent: true });
const canvas = el('canvas', { tabindex: -1, 'aria-label': 'Skyhook. Hold the mouse or Space to swing. Release on mint.' });
const field = el('div', 'sh-field');
const route = el('span');
const stamps = el('span');
const info = el('div', 'sh-info', route, stamps);
const hint = el('b');
const voice = el('span', { role: 'status' });
const footer = el('div', 'sh-footer', hint, el('div', 'sh-voice',
  el('img', { width: 30, height: 30, src: '/images/landing/agi1-face.webp', alt: 'AGI-1' }), voice));
shell.stage.append(canvas, field, info, footer);
const render = createRenderer(canvas, field);

let run, input, event, cue, time = 0;
function tone(freq, slide, dur, at = 0, vol = .085) {
  if (DEMO || !shell.audio.settings.sound) return;
  shell.audio.tone({ freq, slide, dur, vol, at, type: 'triangle', release: dur * .87 });
}
function jingle(notes) {
  notes.forEach((n, i) => tone(n, n, .37, i * .078));
}

function title() {
  run = null;
  const best = shell.store.best('daily:' + dailySeed().day);
  shell.title({
    logo: ['SKY', { text: 'HOOK', tone: 'accent' }],
    tagline: 'Swing through space. Deliver the mail.',
    play: 'Play endless', onPlay: () => start('run'), best: shell.store.best(),
    modes: [{ label: 'Daily Run', sub: best ? 'Today’s best · ' + fmt(best) : '12 stops · Same route worldwide',
      onClick: () => start('daily') }],
    fine: '6.3 ASTRA ULTRA', keysHint: false,
  });
}

function hud() {
  score.set(run.score, { pop: run.score > 0 && !DEMO && !REDUCED });
  route.textContent = run.mode === 'daily' ? 'Daily · ' + run.delivered + '/' + DAILY : run.delivered + ' delivered';
  stamps.textContent = 'Stamps ' + '◆'.repeat(run.stamps) + '◇'.repeat(3 - run.stamps);
}

function start(mode) {
  const options = mode === 'daily' ? dailySeed() : { seed: SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0]) };
  run = createRun({ mode, ...options });
  event = input = cue = null;
  shell.started({ count: !DEMO });
  hud();
  guide();
  if (!DEMO) {
    canvas.focus({ preventScroll: true });
    voice.textContent = 'release on mint. tap again at the pink gate!';
    jingle([392, 587, 784]);
  }
}

function end() {
  jingle(run.won ? [523, 659, 784, 1047] : [392, 330, 262, 196]);
  shell.over({
    title: run.won ? 'Route complete!' : 'Out of stamps',
    score: run.score, bestKey: run.mode === 'daily' ? 'daily:' + run.day : 'best',
    label: run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless points',
    stats: [['Delivered', run.delivered], ['Gold', run.perfect], ['Relays', run.relays], ['Best gold chain', run.bestChain]],
    line: say(run.won ? 'won' : 'over', run.seed + run.score),
    share: shareText(run), onAgain: () => start(run.mode), onMenu: title,
  });
}

function begin(id) {
  if (DEMO || input != null || shell.state !== 'play') return false;
  if (run.phase === 'flight') {
    const result = boost(run);
    if (result === null) return false;
    if (result) {
      shell.haptic([16,25,8]);
      jingle([740,988,1480]);
      voice.textContent = 'express delivery. hang on to your whiskers!';
    } else {
      tone(220,140,.15);
      voice.textContent = 'gate missed. your parcel is still safe.';
    }
    return true;
  }
  input = id;
  if (hold(run)) tone(190, 430, .19);
  return true;
}

function launch(id) {
  if (input !== id) return;
  input = null;
  if (!release(run)) return;
  tone(620, 145, .25);
  if (shell.audio.settings.sound) {
    shell.audio.noise({ type: 'bandpass', filter: 3300, slideFilter: 500, vol: .085, dur: .24 });
  }
}

function abort() {
  input = null;
  if (run) cancel(run);
}

canvas.addEventListener('pointerdown', e => {
  if (e.button || !e.isPrimary || !begin(e.pointerId)) return;
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', e => launch(e.pointerId));
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, e => { if (e.pointerId === input) abort(); });
}
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey ||
      e.target.closest?.('button, a, input, select, textarea')) return;
  if (begin('key')) e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === 'Space') launch('key'); });
addEventListener('blur', abort);

const cues = {
  ready: TOUCH ? 'Hold to swing' : 'Hold mouse or Space to swing',
  swing: 'Release on mint',
  hit: 'Release now!',
  gold: 'Release for gold!',
  flight: 'In flight',
  approach: 'Tap at the pink gate',
  relay: TOUCH ? 'Tap now!' : 'Tap or press Space!',
  boosted: 'Express boost!',
  passed: 'Gate passed',
  dock: 'Delivered!',
  early: 'Too early',
  late: 'Too late',
  refund: 'Bonus stamp!',
};

function guide() {
  let next = run.phase;
  if (next === 'swing') {
    const path = aim(run);
    if (path.hit) next = path.perfect ? 'gold' : 'hit';
  }
  if (next === 'flight' && run.flight.hit) {
    next = run.flight.boost ? 'boosted' : run.flight.boost === false ? 'passed' :
      atRelay(run) ? 'relay' : run.elapsed > run.duration * (relayCenter(run) + .16) ? 'passed' : 'approach';
  }
  if (next === 'relay' && cue !== next) tone(880,1175,.13);
  if (next === 'dock' && !event.hit) next = event.miss;
  if (next === 'dock' && event.refund) next = 'refund';
  if (next === cue) return;
  if (next === 'hit' && cue !== 'gold') tone(660, 784, .15);
  if (next === 'gold') tone(988, 1175, .14);
  cue = next;
  hint.textContent = cues[next] || '';
  hint.dataset.cue = next;
}

if (DEMO) start('run');
else title();

createLoop({
  step: 1 / HZ,
  paused: () => shell.state === 'pause' || shell.state === 'over',
  update(dt) {
    time += dt;
    if (!run) return;
    if (input != null && run.phase === 'ready') {
      hold(run);
      tone(190, 430, .19);
    }
    const result = DEMO ? pilot(run) : tick(run);
    if (result) {
      if (run.chain === 3) award('skyhook');
      event = { ...result, at: run.time };
      if (run.over) return end();
      if (!DEMO) {
        hud();
        const key = result.refund ? 'refund' : result.perfect ? 'perfect' : result.hit ? 'caught' : result.miss;
        voice.textContent = say(key, run.seed + run.delivered + run.stamps);
        if (result.hit) jingle(result.perfect ? [587, 740, 880, 1175] : [523, 784]);
        else tone(260, 92, .49);
        shell.haptic(result.perfect ? [13, 28, 10] : 9);
      }
    }
    if (!DEMO) guide();
  },
  render() { render(run, time, event); },
}).start();
