import { award } from '../trophies.js';
import { createShell, el } from '../kit/shell.js';
import { createLoop } from '../kit/loop.js';
import { pointer } from '../kit/input.js';
import { nova, project, fuse, undo } from './nova.js';
import { REWORK, DEMO, SEED, REDUCED } from '../kit/env.js';
import { cast } from '../kit/cast.js';
import { fmt, gradeOf } from '../kit/fx.js';
import { createRun, dailySeed, makeSky, fold, preview, forecast, neighbor, arm, liftsWing, x, y, SIZE, DAILY_SKIES } from './rules.js';
import { createRenderer } from './render.js';
import { say, shareText } from './lines.js';
import { createSound } from './sound.js';
import './style.css';

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'starfold', name: 'STARFOLD', root,
  howTo: REWORK ? {
    intro: 'Fold equal stars together until a single sun fills the brass crown.',
    steps: [
      ['Grow a star','Drag a star to its twin. The two become a larger star. Every other pair across the same crease grows too.'],
      ['Read the paper','Loose stars on your side travel with the paper. Dotted paths show where they will land. Fold in the other direction to change what moves.'],
      ['Protect the crown','Keep the crowned star on the table. The paper cannot carry a star off the chart or combine two different shapes.'],
      ['Try another crease','Stuck? Undo as many moves as you like. Spent folds still count. Reach par to make a perfect sky.'],
      ['Daily Run','Nurture eight suns in the same skies as everyone else. Each fold scores 100 times the number of pairs squared.'],
    ],
    touch: [['Drag or tap twice','Fold equal stars together'],['Undo','Back up one fold']],
    keys: [['Mouse','Drag or click two stars'],['Arrows','Select a star'],['Space / Enter','Lift or fold'],['U','Undo'],['Backspace','Let go'],['Esc / P','Pause']],
  } : {
    intro: 'Every sky is a sheet of paper. Clear it before you run out of folds.',
    steps: [
      ['Fold', 'Drag a star onto another of the same shape, or tap them both. Hold over a twin to see the score. Release over empty sky to cancel.'],
      ['Find the chord', 'The dotted line is your crease. All matching pairs that meet across it disappear together. Everything else unfolds.'],
      ['Save folds', 'Clear a sky to get the next sky’s par in folds. Keep up to three spares. Get one extra on every third sky, space permitting.'],
      ['Rescue a crane', 'Lift the white-winged star toward its twin. Folding the other way leaves the crane behind. Carry up to three.'],
      ['Double fold', 'Tap Double before a fold to spend one crane. The next two creases together count as one fold. Tap again to cancel before folding.'],
      ['Score', 'A fold scores 100 × pairs squared. Chain multi-pair folds for a rising bonus. Meet par or better for 250 extra.'],
      ['Daily Run', 'Eight skies, the same worldwide. A new set arrives at midnight UTC. Play as often as you like.'],
    ],
    touch: [['Drag or tap twice', 'Pair two matching stars']],
    keys: [['Mouse', 'Drag or click two stars'], ['Arrows', 'Move between stars. Left and right wrap across rows.'], ['Space / Enter', 'Select or fold'], ['D', 'Toggle double fold'], ['Backspace', 'Let go'], ['Esc / P', 'Pause']],
  },
  onPause: cancel,
  onRestart: () => start(run.mode),
  onQuit: () => queueMicrotask(title),
});
const sound = createSound(shell.audio);
const score = shell.chip('Score', 0, { accent: true });
const solarMeter = shell.meter('Solar', { tone: 'gold' });
const canvas = el('canvas', { class: 'sf-canvas', tabindex: -1, 'aria-label': 'Star chart. Drag one star onto its twin or use the arrows and Space.' });
const art = createRenderer(canvas);
const skyLabel = el('b');
const par = el('span', 'sf-par');
const folds = el('strong');
const hint = el('span');
const result = el('div', { class: 'sf-result', hidden: true });
const box = el('div', 'sf-box', result);
const caption = el('div', { class: 'sf-voice', role: 'status' },
  el('img', { src: '/images/landing/agi1-face.webp', alt: 'AGI-1', width: 41, height: 41 }), hint);
const keyHint = el('span', 'ak-sr');
const quote = el('strong', { class: 'sf-quote', hidden: true });
const double = el('button', { class:'sf-double', type:'button', 'aria-pressed':'false' });
caption.append(quote, keyHint, double);
const host = cast('starfold');
host.ready.then(loaded => {
  if (loaded) caption.querySelector('img').src = host.image.src;
});
double.addEventListener('click', toggleDouble);

function toggleDouble() {
  if (REWORK) {
    if (!playing() || press || !undo(run)) return;
    cancel();
    cursor=-1;
    sound.pick(0);
    hud();
    hint.textContent='paper remembers. try folding from the other side.';
    canvas.focus({preventScroll:true});
    return;
  }
  if (!playing() || press || !arm(run)) return;
  cancel();
  hud();
  canvas.focus({preventScroll:true});
  sound.preview(run.armed ? 3 : 1);
  hint.textContent = run.armed ? 'two creases for one fold. pick your first pair.' : 'crane saved for later.';
}
const panel = el('div', 'sf-panel', el('div', 'sf-table',
  el('div', 'sf-header', skyLabel, par, folds), box, caption));
shell.stage.append(canvas, panel);

let run, focus = -1, target = -1, cursor = -1, hits = [], drag, press;
let turn, elapsed = 0, entering = 0, t = 0, idle = 0, botMoves, botTime;
const playing = () => shell.state === 'play' && !DEMO && !turn && !run.over;
const empty = Array(SIZE * SIZE).fill(null);
const firstStar = () => run.board.findIndex(v => v !== null);
const speak = key => { hint.textContent = say(key, run.seed + run.sky * 3 + run.pairs); };
const layout = () => art.layout(shell.state === 'title', box.getBoundingClientRect());
new ResizeObserver(layout).observe(shell.stage);
new ResizeObserver(layout).observe(box);

function title() {
  panel.hidden = true;
  run = null;
  const { day } = dailySeed(), best = shell.store.best('daily:' + day);
  const logo = el('h1', { class: 'ak-logo', 'aria-label': 'STARFOLD' },
    el('span', 'ak-logo-line', 'STAR'), el('span', 'ak-logo-line is-accent', 'FOLD'));
  shell.title({
    logo, tagline: REWORK ? 'Fold a sky full of stars into one sun.' : 'Fold the sky. Pair the stars.',
    play: 'Play endless', onPlay: () => start('run'), best: shell.store.best(),
    modes: [{ label: 'Daily Run', sub: best ? 'Today’s best  ·  ' + fmt(best) : '8 skies  ·  Same puzzle worldwide', onClick: () => start('daily') }],
    fine: '✦   6.3 ASTRA ULTRA   ✦', keysHint: false,
  });
  layout();
}

function hud() {
  delete caption.dataset.pose;
  double.hidden = DEMO || (!run.cranes && !run.echo);
  double.disabled = !!run.echo;
  double.setAttribute('aria-pressed',String(run.armed));
  double.textContent = run.echo ? '2 of 2' : run.armed ? 'Cancel' : 'Double ×' + run.cranes;
  skyLabel.textContent = run.mode === 'daily' ? 'Daily ' + run.sky + '/' + DAILY_SKIES : 'Sky ' + String(run.sky).padStart(2, '0');
  par.textContent = 'Par ' + run.par;
  folds.textContent = run.folds + (run.folds === 1 ? ' fold' : ' folds');
  folds.classList.toggle('sf-low', !REWORK && run.folds <= 1);
  if (REWORK) {
    folds.textContent=run.used+(run.used===1?' fold':' folds');
    double.hidden=DEMO;
    double.disabled=!run.history.length;
    double.textContent='Undo';
    double.removeAttribute('aria-pressed');
  }
  score.set(run.score, { pop: run.score > 0 && !REDUCED && !DEMO });
  const streak = run.solarStreak || 0;
  solarMeter.hide(DEMO || !REWORK);
  solarMeter.set(Math.min(1, streak / 4), { hot: streak >= 2, text: streak >= 2 ? `SOLAR ×${streak}` : 'Solar' });
  canvas.setAttribute('aria-label', skyLabel.textContent + ', ' + folds.textContent + (REWORK ? '. Keep the crown still' : ' left') + '. Use arrows to pick a star and Space to select it.');
}

function cancel() {
  if (!turn) delete caption.dataset.pose;
  focus = target = -1;
  press = drag = null;
  hits = [];
  idle = 0;
  quote.hidden = true;
  hint.hidden = false;
  keyHint.textContent = '';
  if (!turn) {
    result.hidden = true;
    if (run) par.textContent = 'Par ' + run.par;
  }
}

function start(mode) {
  const options = mode === 'daily' ? dailySeed() : { seed: SEED || (DEMO ? 7 : crypto.getRandomValues(new Uint32Array(1))[0]) };
  run = (REWORK ? nova : createRun)({ mode, ...options });
  cursor = -1;
  turn = null;
  art.clearFx();
  cancel();
  entering = 0;
  panel.hidden = false;
  shell.started();
  hud();
  layout();
  if (DEMO) {
    botMoves = REWORK ? run.moves.slice() : makeSky(run.seed, 1).moves;
    botTime = 0;
  } else {
    canvas.focus({ preventScroll: true });
    sound.start();
    hint.textContent = REWORK ? 'drag twins together. keep the brass crown still.' : 'drag the winged star to its twin to free a crane.';
  }
}

function end() {
  sound.end(run.won);
  const rank = gradeOf(run.score, [1200, 3200, 6200, 9800]);
  if (rank === 'S+' || rank === 'S' || rank === 'A') shell.audio.fanfare(rank);
  shell.over({
    title: run.won ? 'All eight skies!' : 'Out of folds',
    score: run.score, rank, bestKey: run.mode === 'daily' ? 'daily:' + run.day : 'best',
    label: run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless points',
    stats: [['Skies cleared', run.cleared], REWORK ? ['Solar streak', '×' + (run.bestSolarStreak || 0)] : ['Cranes freed', run.rescued], ['Perfect skies', run.perfect], REWORK ? ['Golden folds', run.goldenFolds || 0] : ['Pairs', run.pairs], ['Best fold', run.bestFold + (run.bestFold === 1 ? ' pair' : ' pairs')]],
    line: say(run.won ? 'won' : 'over', run.pairs),
    share: REWORK ? 'STARFOLD · Supernova ' + run.day + '\n' + run.score + ' points · ' + run.cleared + ' suns · ' + run.perfect + ' perfect' : shareText(run), onAgain: () => start(run.mode), onMenu: title,
  });
}

function select(i) {
  if (REWORK) caption.dataset.pose = 'aim';
  focus = i;
  target = -1;
  hits = [];
  drag = null;
  idle = 0;
  quote.hidden = true;
  hint.hidden = false;
  par.textContent = 'Par ' + run.par;
  if (!DEMO) sound.pick(run.board[i]);
}

function aim(i) {
  if (i === focus || run.board[i] !== run.board[focus]) i = -1;
  if (i === target) return;
  target = i;
  if (REWORK) {
    const p=project(run.board,run.nest,focus,i);
    hits=p?.pairs || [];
    quote.hidden=DEMO || i<0;
    hint.hidden=!quote.hidden;
    if (p) {
      if (!DEMO) sound.preview(hits.length);
      quote.textContent=p.clear?'A new sun!':hits.length+' fusion'+(hits.length===1?'':'s')+(p.drift.length?' · '+p.drift.length+' drifting':'');
    } else quote.textContent='Blocked · Try the other side';
    return;
  }
  hits = preview(run.board, focus, i);
  quote.hidden = DEMO || !hits.length;
  hint.hidden = !quote.hidden;
  if (hits.length) {
    if (!DEMO) {
      sound.preview(hits.length);
      const next = forecast(run, hits);
      const bonus = next.perfect ? 'perfect clear' : next.clear ? 'sky clear'
        : run.folds === 1 ? 'last fold!' : next.chain > 1 ? 'chain ' + next.chain : 'on release';
      quote.textContent = '+' + fmt(next.points) + ' pts · ' + (liftsWing(run,hits) ? 'crane rescued' : bonus);
    }
    par.textContent = hits.length + (hits.length === 1 ? ' pair' : ' pairs!');
  } else par.textContent = 'Par ' + run.par;
}

function drop(i) {
  const event = (REWORK ? fuse : fold)(run, focus, i);
  if (!event) {
    cancel();
    if (i >= 0) {
      if (REWORK) hint.textContent='match shapes. keep the crown down and all stars on paper.';
      else speak('miss'); sound.miss(); }
    return;
  }
  turn = event;
  if (REWORK) caption.dataset.pose = 'joy';
  cancel();
  elapsed = 0;
  const n = event.pairs.length;
  result.hidden = true;
  result.textContent = (event.perfect ? 'Solar Crown' : event.goldenFold ? 'Golden Fold' : n > 1 ? n + ' pairs' : 'Pair') + '  +' + fmt(event.points);
  if (!DEMO) {
    if (event.perfect && run.perfect === 3) award('starfold');
    sound.release(n);
    if (event.goldenFold && !event.clear) {
      sound.constellation(event.solarStreak || n);
      art.flash('#ffd76b', 0.22, 0.16);
      art.callout('GOLDEN FOLD!', { color: '#ffc933', sub: `+${event.goldenBonus} CONSTELLATION RESONANCE`, size: 28, yRatio: 0.22 });
    }
    shell.haptic(n > 1 ? [12, 28, 16] : 9);
    if (REWORK) {
      hint.textContent=event.clear?'one small sun. a whole new sky.':'fold the twins into one. undo to try another angle.';
    } else if (event.first) hint.textContent = 'one more crease. still the same fold!';
    else if (event.rescued) hint.textContent = 'one crane freed. tap double for two creases.';
    else speak(event.perfect ? 'perfect' : event.clear ? 'clear' : run.folds <= 1 ? 'low' : n > 2 ? 'multi' : n === 2 ? 'double' : 'single');
  }
}

function resolveTurn(dt) {
  const before = elapsed;
  elapsed += dt;
  if (before < .22 && elapsed >= .22) {
    result.hidden = false;
    if (turn.clear && !DEMO && !run.over) {
      sound.clear(turn.sky, turn.solarStreak || 0);
      art.flash('#ffc933', 0.4, 0.28);
      if (turn.perfect) {
        const st = turn.solarStreak || 1;
        art.callout(st >= 2 ? `SOLAR STREAK ×${st}!` : 'SOLAR CROWN!', { color: '#ffc933', sub: st >= 2 ? `PAR PERFECT · +${turn.streakBonus} BONUS` : 'PAR PERFECT CLEAR', size: 30, yRatio: 0.22 });
      }
    }
  }
  if (elapsed < (turn.clear || run.over ? .94 : .63)) return;
  entering = turn.clear ? 0 : 1;
  turn = null;
  result.hidden = true;
  hud();
  if (cursor >= 0) cursor = firstStar();
  if (run.over) {
    if (DEMO) start('run'); else end();
  } else if (DEMO && !botMoves.length) {
    botMoves = REWORK ? run.moves.slice() : makeSky(run.seed, run.sky).moves;
  } else if (REWORK) {
    if (!run.over && !DEMO) {
      const stars=run.board.flatMap((v,i)=>v==null?[]:[i]);
      if (!stars.some(a=>stars.some(b=>project(run.board,run.nest,a,b)))) hint.textContent='no creases left. undo to change the fold.';
    }
  } else if (run.sky === 2 && !run.used && !run.echo) {
    hint.textContent = run.cranes ? 'double lets you make two creases for one fold.' : 'start with the winged star to free a crane.';
  }
}

pointer(canvas, {
  down(p) {
    if (!playing() || press || !p.primary) return;
    cursor = -1;
    canvas.focus({ preventScroll: true });
    const i = art.at(p, run.board);
    if (i < 0) { cancel(); return; }
    press = { id: p.id, cell: i, prior: focus };
    if (focus < 0) select(i);
    else aim(i);
  },
  hover(p) {
    if (!playing()) return;
    const i = art.at(p, run.board);
    canvas.classList.toggle('sf-hover', i >= 0);
    if (focus >= 0) aim(i);
  },
  move(p) {
    if (!playing() || press?.id !== p.id || Math.hypot(p.dx, p.dy) < 5) return;
    if (!drag && press.cell !== focus) {
      // Ignore a little finger jitter on the second tap of a pair.
      if (art.at(p, run.board) === press.cell) return;
      select(press.cell);
    }
    drag = art.local(p);
    aim(art.at(p, run.board));
  },
  up(p) {
    if (!playing() || press?.id !== p.id) return;
    const prior = press.prior;
    press = null;
    if (p.event.type !== 'pointerup') { cancel(); return; }
    const i = art.at(p, run.board);
    if (!drag && i === focus && prior < 0) return;
    if (i === focus) { cancel(); return; }
    drop(i);
  },
});

addEventListener('keydown', e => {
  if (e.defaultPrevented || !playing() || press || e.altKey || e.metaKey || e.ctrlKey ||
      e.target.closest?.('a, button, input, select')) return;
  if (e.key.toLowerCase()===(REWORK?'u':'d') && !e.repeat) {
    e.preventDefault();
    toggleDouble();
    return;
  }
  const arrow = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
  if (!arrow && ![' ', 'Enter', 'Backspace'].includes(e.key)) return;
  e.preventDefault();
  if (e.repeat && !arrow) return;
  if (e.key === 'Backspace') { cancel(); return; }
  if (cursor < 0) cursor = firstStar();
  else if (arrow) cursor = neighbor(run.board, cursor, e.key);
  if (!arrow) {
    if (focus < 0) select(cursor);
    else if (focus === cursor) { cancel(); }
    else drop(cursor);
  } else if (focus >= 0) aim(cursor);
  const kind = run.board[cursor];
  if (!turn && kind != null) keyHint.textContent = ' ' + ['Gold', 'Mint', 'Rose', 'Lilac'][kind] +
    ' star, row ' + (y(cursor) + 1) + ', column ' + (x(cursor) + 1) + (cursor === focus ? ', selected' : '');
});

function demo(dt) {
  botTime += dt;
  const [a, b] = botMoves[0];
  if (botTime >= .22 && focus < 0) {
    if (run.cranes && !run.used && !run.echo && botMoves.length > 1) arm(run);
    select(a);
  }
  if (botTime >= .37) aim(b);
  if (botTime >= .93) {
    botTime = 0;
    botMoves.shift();
    drop(b);
  }
}

if (DEMO) start('run');
else title();

createLoop({
  paused: () => shell.state === 'pause' || shell.state === 'over',
  update(dt) {
    t += dt;
    if (!run) return;
    entering += dt;
    if (turn) resolveTurn(dt);
    else if (DEMO) demo(dt);
    else if (focus < 0) idle += dt;
  },
  render() {
    // On the first sky, silently demonstrate the crease until the first press.
    const guide = run && (!REWORK || !run.history.length) && run.sky === 1 && !DEMO && !turn && cursor < 0 && focus < 0 &&
      idle > 1.35 && (REDUCED || idle % 4 < 3);
    const a = guide ? (REWORK ? run.moves[0][0] : run.wing) : focus;
    const b = guide ? (REWORK ? run.moves[0][1] : run.board.lastIndexOf(run.board[a])) : target;
    art.draw({ t, run, board: turn?.clear ? (REWORK ? turn.after : empty) : run?.board, turn, elapsed, entering,
      focus: a, target: b, cursor, hits: guide ? (REWORK ? project(run.board,run.nest,a,b).pairs : preview(run.board, a, b)) : hits, drag, reduced: REDUCED });
  },
}).start();
