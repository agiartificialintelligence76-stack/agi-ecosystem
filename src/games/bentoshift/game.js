import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { counter, plate, planTrain, rush } from './domino.js';
import { REWORK, DEMO, SEED, REDUCED, TOUCH } from '../kit/env.js';
import { fmt, gradeOf, Hitstop } from '../kit/fx.js';
import { HZ, FOODS, DAILY_TICKS, createRun, dailySeed, serve, tick, plan, wants, multiplier, tea } from './rules.js';
import { createRenderer, hitTest, plateAt } from './render.js';
import { say, shareText } from './lines.js';
import './style.css';

const shell = createShell({
  game: 'bentoshift', name: 'BENTO SHIFT', root: document.getElementById('ak-root'),
  howTo: REWORK ? {
    intro: 'Build lunch orders like dominoes. Match two plates from left to right.',
    steps: [
      ['Grab a starter', 'Tap a dish or sweep the chopsticks across plates. Your dish lights up on every matching tray.'],
      ['Chain the table', 'The second dish becomes your next starter. Finish another tray within three seconds for a combo. Link all three to restore a heart.'],
      ['Omakase Rush', 'A 3-guest Domino Chain ignites Omakase Rush: 2× bonus points, a steam patience cushion, and a glowing Golden Toro Special plate on the belt!'],
      ['Tea break', 'Pour tea to stop the patience bars for five seconds, or tap a diner to reverse a tray. Four orders refill the pot.'],
      ['Last stop', 'Each missed tray costs a heart. Daily Run lasts 60 seconds.'],
    ],
    touch: [['Tap or drag','Pick dishes in order'],['Tap a guest','Reverse the tray']],
    keys: [['1–5 or click','Salmon, maki, rice ball, egg, dango'],['A S D','Reverse a tray'],['T','Pour tea'],['Esc / P','Pause']],
  } : {
    intro: 'Three hungry friends. Two dishes per tray. One very busy chef.',
    steps: [
      ['Tap the belt', 'Pick a plate matching a big dish. The little dish is next. Your first pick starts the clock.'],
      ['Share a plate', 'Every matching diner gets a bite. Plate badges count the diners sharing it. Double serves score four times as much. Triples score nine times as much and restore a heart.'],
      ['Spend a teapot', 'Tap a diner to reverse an untouched order, or pour tea to pause patience for five seconds. Four bites refill your pot. The shift clock keeps running.'],
      ['Plan ahead', 'Try serving the bunny first to line up a triple. Keep a streak for a multiplier every five hits, up to 5×.'],
      ['Mind the bars', 'A wrong plate costs everyone one second. An empty timer costs a heart. Lose all three hearts and the shift ends.'],
      ['Daily Run', 'Survive 60 seconds. Everyone gets the same orders in each seat until midnight UTC.'],
    ],
    touch: [['Tap', 'Pick a plate from the belt']],
    keys: [['Click', 'Serve a plate'], ['A S D', 'Reverse an order'], ['T', 'Pour tea'], ['1–5', 'Salmon, maki, rice ball, egg, dango'], ['Esc / P', 'Pause']],
  },
  onRestart: () => start(run.mode),
  onQuit: () => queueMicrotask(title),
});
const score = shell.chip('Score', 0, {accent:true});
const omakaseMeter = shell.meter('Omakase', { tone: 'gold' });
if (!REWORK) omakaseMeter.hide(true);
const hitstop = new Hitstop();
const canvas = el('canvas', {class:'bs-counter', tabindex:-1});
const draw = createRenderer(canvas);
const hearts = el('b'), streak = el('strong'), clock = el('span'), hint = el('span');
const bar = el('div', 'bs-bar', hearts, clock, streak);
const voice = el('div', {class:'bs-voice', role:'status'},
  el('img', {src:'/images/landing/agi1-face.webp', alt:'AGI-1', width:42, height:42}), hint);
const pour = el('button',{type:'button', class:'bs-pour'}, 'Pour tea');
const swap = el('div','bs-swap');
const teaBar = el('div','bs-tea',pour,swap);
shell.stage.append(el('div','bs-table',bar,canvas,teaBar,voice));

function teaStatus() {
  pour.disabled = run.tea < 4 || !!run.steam || run.guests.every(g => g.rest);
  pour.textContent = run.steam ? 'Tea • ' + Math.ceil(run.steam / HZ) + 's' :
    run.tea < 4 ? 'Tea ' + run.tea + '/4' : 'Pour tea • 5s';
  swap.textContent = run.tea < 4 ? 'Serve ' + (4 - run.tea) + (run.tea === 3 ? ' bite' : ' bites') + ' to refill' :
    TOUCH ? 'Tap a guest to swap dishes' : 'Swap an order • A S D';
}

function useTea(seat) {
  if (DEMO || shell.state !== 'play' || !tea(run,seat)) return;
  hint.textContent = seat < 0 ? 'hot tea! patience paused for five seconds.' : 'chef’s special. second course first.';
  shell.haptic(18);
  chime(1,3,true);
  canvas.focus({preventScroll:true});
  hud();
}
pour.addEventListener('click', () => useTea(-1));

let run, effects, wait, t = 0, wasOmakase = false;

function chime(kind, notes, complete) {
  const a = shell.audio;
  if (DEMO || !a.settings.sound) return;
  if (!notes) {
    a.tone({freq:216,slide:78,dur:.21,vol:.13,type:'triangle'});
    a.impact(0.65);
    return;
  }
  const base = [330,392,440,523,587][kind];
  a.noise({at:0,dur:.055,type:'bandpass',filter:1200,slideFilter:3700,vol:.06});
  for (let i=0;i<notes;i++) {
    const freq = base * [1,1.25,1.5][i];
    a.tone({freq,at:i*.06,dur:.32,vol:.10,release:.28});
    a.tone({freq:freq*2.01,at:i*.06,dur:.09,vol:.04});
  }
  if (complete) a.tone({freq:base*2,at:notes*.06,dur:.43,vol:.065,release:.39});
}

function title() {
  run = null;
  wasOmakase = false;
  draw.clearFx();
  hitstop.clear();
  const best = shell.store.best('daily:' + dailySeed().day);
  shell.title({
    logo:['BENTO',{text:'SHIFT',tone:'accent'}],
    tagline:REWORK ? 'Link three lunches on the last train.' : 'One plate. Three happy bellies.',
    play:'Play endless', onPlay:() => start('run'), best:shell.store.best(),
    modes:[{label:'Daily Run',sub:best ? 'Today’s best · ' + fmt(best) : '60 seconds · Same orders worldwide',
      onClick:() => start('daily')}],
    keysHint:false, fine:'✦   6.3 ASTRA ULTRA   ✦',
  });
}

function updateMeter() {
  if (!REWORK || !run?.omakase) return;
  const o = run.omakase;
  const ratio = o.active ? o.fever / o.maxFever : o.gauge;
  omakaseMeter.set(ratio, { hot: o.active, text: o.active ? 'OMAKASE ×2' : 'Omakase' });
}

function hud() {
  if (DEMO) return;
  teaStatus();
  hearts.textContent = '♥'.repeat(run.lives) + '♡'.repeat(3-run.lives);
  const mult = multiplier(run) * (run.omakase?.active ? run.omakase.mult : 1);
  streak.textContent = mult + '× · ' + run.streak + ' hits';
  clock.textContent = run.mode === 'daily' ? 'Daily · ' + Math.ceil((DAILY_TICKS-run.elapsed)/HZ) + 's'
    : run.served + (run.served === 1 ? ' bento' : ' bentos');
  score.set(run.score, {pop:!REDUCED && run.score > score.value});
  updateMeter();
  describeOrders();
}

function describeOrders() {
  canvas.setAttribute('aria-label', (REWORK ? 'Pick both dishes in order. ' : 'Tap plates or press 1 to 5. Orders, left to right. ') +
    run.guests.map(g => g.rest ? 'Resting' : REWORK ? g.order.map(k=>FOODS[k]).join(' then ') : FOODS[wants(g)] + ' key ' + (wants(g)+1)).join(', '));
}

function start(mode) {
  const options = mode === 'daily' ? dailySeed() : {seed:SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0])};
  run = (REWORK ? counter : createRun)({mode,...options});
  effects = [];
  wait = 59;
  wasOmakase = false;
  draw.clearFx();
  hitstop.clear();
  shell.started({ count:!DEMO });
  if (DEMO) return;
  hint.textContent = REWORK ? 'tap two dishes per tray left to right. chain 3 for Omakase Rush!' : 'swap the bunny’s dishes to set up a triple.';
  hud();
  canvas.focus({preventScroll:true});
  chime(0,3,true);
}

function end() {
  if (DEMO) { start('run'); return; }
  const rank = gradeOf(run.score, [1200, 3200, 6500, 11000]);
  if (run.won || run.score >= 3200) shell.audio.fanfare(rank);
  const stats = [['Bentos',run.served],['Best streak',run.bestStreak],['Doubles',run.doubles],['Triples',run.triples]];
  if (REWORK && run.omakase) stats.push(['Omakase rushes', run.omakase.rushes], ['Golden specials', run.omakase.goldenServed]);
  shell.over({
    title:run.won ? 'Lunch rush cleared!' : 'Kitchen closed',
    score:run.score, rank, bestKey:run.mode === 'daily' ? 'daily:' + run.day : 'best',
    label:run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless points',
    stats,
    line:say(run.won ? 'won' : 'over',run.score), share:shareText(run),
    onAgain:() => start(run.mode), onMenu:title,
  });
}

function pick(index) {
  const event = (REWORK ? plate : serve)(run,index);
  if (!event) return;
  const [x,y] = plateAt(run,index,REDUCED);
  if (!REDUCED && (!REWORK || event.finished || !event.starter || event.golden)) effects.push({...event,x,y,at:run.elapsed});
  draw.onServe(event, x, y);
  const n = event.combo || event.seats.length;
  if (event.omakaseIgnited || n === 3) hitstop.hit(0.06);
  else if (event.golden) hitstop.hit(0.045);
  if (DEMO) return;
  if (REWORK) {
    if (n===3) award('bentoshift');
    if (event.omakaseIgnited) {
      shell.audio.fever(true);
      shell.audio.comboChime(5, { base: 440, vol: 0.18 });
      hint.textContent = 'omakase rush! 2× bonus + golden toro special on the belt!';
    } else if (event.golden) {
      shell.audio.sfx('shimmer', { pitch: 1.18 });
      shell.audio.sfx('crit', { pitch: 1.05 });
      hint.textContent = 'golden toro special! +' + fmt(event.points) + ' points!';
    } else {
      if (n >= 1) shell.audio.comboChime(n + (run.omakase?.active ? 2 : 0), { base: 392, vol: 0.15 });
      hint.textContent = n===3 ? 'through service! all three on one ticket.' :
        n===2 ? 'double! catch the third for Omakase Rush!' :
        n ? 'last dish carries over. link another tray!' :
        event.starter ? FOODS[event.kind].toLowerCase()+' in hand. pick the dish on its right.' :
        'no takers. start from a left dish.';
    }
    chime(event.kind,n || Number(event.starter),event.finished);
    shell.haptic(n>1 || event.golden ? 22 : 7);
    hud();
    return;
  }
  if (n === 3) award('bentoshift');
  const message = n===3 ? 'triple' : n===2 ? 'double' : event.finished ? 'full' : n ? 'hit' : 'miss';
  hint.textContent = say(message,run.seed+run.elapsed);
  shell.haptic(n > 1 ? 20 : 9);
  chime(event.kind,n,event.finished);
  hud();
}

let dragged=-1;
pointer(canvas, {
  move({x,y,primary}) {
    if (!primary || dragged<0 || !REWORK || DEMO || shell.state!=='play') return;
    const box=canvas.getBoundingClientRect();
    const index=hitTest(run,800*x/box.width,740*y/box.height,REDUCED);
    if (index>=0 && index!==dragged) { dragged=index; pick(index); }
  },
  up() { dragged=-1; },
  down({x,y}) {
    if (DEMO || shell.state !== 'play') return;
    const box = canvas.getBoundingClientRect();
    if (740*y/box.height <= 422) {
      useTea(Math.floor(x*3/box.width));
      return;
    }
    dragged=hitTest(run,800*x/box.width,740*y/box.height,REDUCED);
    pick(dragged);
  },
});
addEventListener('keydown', e => {
  if (DEMO || shell.state !== 'play' || e.repeat || e.defaultPrevented || e.altKey || e.metaKey ||
      e.ctrlKey || !/^[1-5asdt]$/i.test(e.key)) return;
  e.preventDefault();
  if (/^[asdt]$/i.test(e.key)) return useTea('asd'.indexOf(e.key.toLowerCase()));
  pick(run.belt.findIndex(p => !p.refill && p.kind === Number(e.key)-1));
});

if (DEMO) start('run');
else title();

createLoop({
  step:1/HZ, paused:() => shell.state === 'pause' || shell.state === 'over',
  update(dt) {
    t += dt;
    draw.updateFx(dt, run);
    if (!run || run.over) return;
    if (hitstop.step(dt)) return;
    if (DEMO && --wait <= 0) {
      if (!REWORK && !run.started) tea(run,1);
      else if (run.tea===4 && !run.steam) tea(run);
      const index = REWORK ? planTrain(run) : plan(run);
      pick(index);
      wait = index < 0 ? 8 : 91;
    }
    const arriving = !DEMO && (REWORK ? run.arrive===1 : run.guests.some(g => g.rest === 1));
    const steaming = !!run.steam;
    const lost = REWORK ? rush(run) : tick(run);
    if (REWORK && run.omakase) {
      if (wasOmakase && !run.omakase.active && !DEMO) shell.audio.fever(false);
      wasOmakase = run.omakase.active;
      if (run.elapsed % 6 === 0) updateMeter();
    }
    if (REWORK && arriving) hint.textContent = run.omakase?.active ? 'omakase rush! snag the golden plate for huge points!' : 'new table! find a starter to link all three.';
    if (!DEMO && steaming && run.steam % HZ === 0) teaStatus();
    if (run.over) { end(); return; }
    if (arriving && !lost) { describeOrders(); teaStatus(); }
    if (!DEMO && lost) {
      hint.textContent = say('lost',run.elapsed);
      draw.onLost();
      chime(1,0);
      hud();
    } else if (!DEMO && run.started && run.mode === 'daily' && run.elapsed % HZ === 0) {
      clock.textContent = 'Daily · ' + (DAILY_TICKS-run.elapsed)/HZ + 's';
    }
    while (effects.length && run.elapsed-effects[0].at > HZ*.72) effects.shift();
  },
  render() { draw(run,t,effects,REDUCED,!TOUCH && !DEMO,!DEMO); },
}).start();
