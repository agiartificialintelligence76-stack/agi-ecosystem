// The ship must be loaded in order. Only reshuffles use fuel, so a round
// can still be won on an empty tank. Budget it with a feasible greedy replay.
import { pick, roll, box, path, disc, text, line, sky, glow, star } from '../kit/ink.js';

export const info = {
  title: 'Night Freight', genre: 'Logistics', line: 'Dig out cargo and load the midnight ship', tags: ['puzzle', 'chill'],
  goal: 'Ship five crates in a row without a shuffle', hint: 'Select a stack, then a dock or the ship.',
  steps: [
    ['Follow the manifest', 'The leftmost ticket is next. Select a stack to lift the top crate, then tap the ship to load it.'],
    ['Dig', 'To reach a buried crate, move cargo to another stack. Each transfer burns one fuel. A stack holds five crates.'],
    ['Save fuel', 'Loading the ship is free. Keep loading to build a multiplier. Empty all five ports to win.'],
  ],
  keys: [['1 to 4', 'Pick up or drop at a dock'], ['Space', 'Ship a crate']],
  touch: [['Tap or drag', 'Lift and place a crate']],
  win: 'that boat is definitely going to float. probably.', lose: 'we are now an extremely organized island.',
  accent: '#ffd565', bg: '#12152b',
};

const cargo = ['#fd6d61', '#48e7cc', '#ffd159', '#af9bff', '#87d2ff'];
const ink = '#16162e', gold = '#ffdf7b';
const floor = 511, gap = 49, X = i => 56 + 96 * i;
const top = stack => stack[stack.length - 1];
const SHIP = 4;

function move(stacks, order) {
  const depth = stacks.map(stack => stack.includes(order[0]) ? stack.length - 1 - stack.lastIndexOf(order[0]) : 99);
  const i = depth.indexOf(Math.min(...depth));
  if (depth[i] === 0) return [i, SHIP];
  // Prefer to keep the next ticket exposed.
  const choices = stacks.map((b, j) => i === j || b.length === 5 ? Infinity :
    b.length + Number(top(b) === order[1]) * 4);
  return [i, choices.indexOf(Math.min(...choices))];
}

function port(s) {
  s.port++;
  s.stacks = [[], [], [], []];
  s.order = [];
  s.combo = 0; s.lift = -1; s.drag = null;
  for (let j = 0; j < Math.min(15, 8 + 2 * s.port); j++) {
    const type = Math.floor(roll(s) * Math.min(5, s.port + 2));
    pick(s, s.stacks.filter(stack => stack.length < 5)).push(type);
    s.order.splice(Math.floor(roll(s) * (j + 1)), 0, type);
  }
  if (s.port === 1) {
    const first = top(s.stacks.find(stack => stack.length));
    s.order.splice(s.order.indexOf(first), 1);
    s.order.unshift(first);
  }
  s.total = s.order.length;
  const stacks = s.stacks.map(stack => stack.slice()), order = s.order.slice();
  s.fuel = Math.max(0, 4 - s.port);
  while (order.length) {
    const [src, dest] = move(stacks, order);
    const item = stacks[src].pop();
    if (dest === SHIP) order.shift();
    else { stacks[dest].push(item); s.fuel++; }
  }
}

export function create(seed) {
  const s = { seed, t: 0, score: 0, port: 0, wait: 0, shipped: 0, best: 0, lastX: 200 };
  port(s);
  return s;
}

function finish(s, won) {
  s.won = won; s.over = true;
  s.stats = [['Crates shipped', s.shipped], ['Longest streak', s.best]];
}

function select(s, i) {
  if (i === s.lift) { s.lift = -1; s.sound = 'back'; return; }
  if (s.lift === -1) {
    if (i === SHIP || !s.stacks[i].length) return;
    s.lift = i; s.sound = 'tap'; s.lastX = X(i);
    return;
  }
  const src = s.stacks[s.lift];
  const item = top(src);
  if (i === SHIP && item !== s.order[0]) {
    s.toast = 'Match the first ticket'; s.sound = 'error'; return;
  }
  if (i !== SHIP && (s.stacks[i].length >= 5 || !s.fuel)) {
    s.toast = s.fuel ? 'Stack full' : 'Ship only · tank empty'; s.sound = 'error'; return;
  }
  src.pop();
  s.fx = { item, x: X(s.lift), y: floor - (src.length + .5) * gap, dest: i, time: s.t };
  s.lastX = i === SHIP ? 202 : X(i);
  if (i === SHIP) {
    s.shipped++; s.order.shift(); s.combo++;
    s.best = Math.max(s.best, s.combo);
    if (s.combo >= 5) s.star = true;
    s.score += 40 * Math.min(5, s.combo);
    s.sound = 'coin'; s.pitch = 1 + .08 * Math.min(5, s.combo);
  } else {
    s.fuel--; s.combo = 0;
    s.stacks[i].push(item);
    s.sound = 'drop'; s.pitch = 1;
  }
  s.lift = -1;
  if (!s.order.length) {
    s.score += 100 * s.fuel;
    s.wait = 1.2; s.sound = 'levelup';
  } else if (!s.fuel && s.stacks.every(b => top(b) !== s.order[0])) finish(s, false);
}

const target = (x, y) => y < 223 ? SHIP : Math.min(3, Math.floor(x / 100));
export function input(s, e) {
  if (s.wait || s.over) return;
  if (e.type === 'key') {
    if (/^[1-4]$/.test(e.key)) select(s, Number(e.key) - 1);
    if (e.key === ' ' || e.key === 'enter') select(s, SHIP);
  } else if (e.type === 'down' && !s.drag) {
    const src = target(e.x, e.y), lifting = s.lift < 0;
    select(s, src);
    if (lifting && s.lift >= 0) s.drag = { id: e.id, src };
  } else if (e.type === 'up' && s.drag && s.drag.id === e.id) {
    const dest = target(e.x, e.y);
    if (e.x >= 0 && e.x < 400 && e.y >= 0 && e.y < 600 && dest !== s.drag.src) select(s, dest);
    s.drag = null;
  } else if (e.type === 'blur' || e.type === 'cancel') s.drag = null;
}

export function tick(s, dt) {
  if (s.wait && (s.wait = Math.max(0, s.wait - dt)) === 0) {
    if (s.port === 5) finish(s, true);
    else port(s);
  }
}

export function bot(s) {
  if (s.wait || s.t < (s.next || .55)) return;
  const [src, dest] = move(s.stacks, s.order);
  input(s, { type: 'key', key: s.lift < 0 ? String(src + 1) : dest === SHIP ? ' ' : String(dest + 1) });
  s.next = s.t + (s.lift < 0 ? .58 : .42);
}

function crate(c, x, y, id, scale = 1) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  box(c, -41, -22, 82, 45, 5, cargo[id], ink, 2);
  line(c, -36, -17, 36, -17, '#ffffff80', 3);
  for (const d of [-33, -26, 26, 33]) line(c, d, -12, d, 15, '#1a11283d', 4);
  if (!id) disc(c, 0, 1, 10, ink);
  else if (id === 1) star(c, 0, 1, 13, ink);
  else if (id === 2) path(c, [[0,-10], [12,10], [-12,10]], ink);
  else if (id === 3) box(c, -9, -8, 18, 18, 3, ink);
  else { line(c, -8, -7, 8, 9, ink, 6); line(c, -8, 9, 8, -7, ink, 6); }
  c.restore();
}

export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t;
  sky(c, '#5b468c', '#1a1636');
  glow(c, 332, 162, 199, '#ff6f66');
  disc(c, 335, 166, 41, '#ffcc87');
  for (let i = 0; i < 13; i++) {
    const h = 22 + (i * i % 7) * 6;
    box(c, 32 * i, 202 - h, 31, h, 1, '#402f54');
    line(c, 32 * i + 6, 210 - h, 32 * i + 22, 210 - h, '#e7ae8a', 3);
  }
  box(c, 0, 196, 400, 405, 0, '#0e213c');
  for (let i = 0; i < 110; i++) {
    const x = (i * 61 + t * 13) % 420 - 20, y = 203 + i * 17 % 315;
    line(c, x, y, x + 12, y, '#599bb052');
  }
  box(c, 0, 0, 400, 106, 0, ink);
  text(c, 'PORT ' + s.port + '/5', 12, 23, 15, '#ffdfb6', 'left');
  text(c, 'FUEL  ' + s.fuel, 388, 23, 15, gold, 'right');
  text(c, (s.total - s.order.length) + ' / ' + s.total + ' LOADED', 200, 23, 14, '#eeebff');
  for (let i = 0; i < 4; i++) {
    if (i < s.order.length) crate(c, 54 + i * 97, 68, s.order[i], i ? .79 : 1);
  }
  box(c, 6, 40, 96, 56, 9, null, gold, 2);
  c.save(); c.translate(reduced ? 0 : -Math.pow(1 - s.wait / 1.2, 2) * 400 * Number(!!s.wait), Math.sin(t * 3) * 3);
  path(c, [[43, 158], [341, 158], [320, 197], [68, 197]], ink, '#eb947e', 2);
  box(c, 252, 129, 68, 30, 3, '#ffdec3', ink, 2);
  box(c, 278, 111, 22, 22, 2, '#c0475b', ink, 2);
  for (let i = 0; i < 4; i++) disc(c, 263 + 15 * i, 143, 4, ink);
  const ready = s.lift >= 0 && top(s.stacks[s.lift]) === s.order[0];
  box(c, 81, 126, 159, 58, 12, ready ? gold : ink, gold, 2);
  text(c, 'LOAD SHIP', 160, 155, 18, ready ? ink : gold);
  c.restore();
  line(c, 8, 229, 392, 229, '#887da6', 6);
  const moving = s.fx && !reduced && s.t - s.fx.time < .3;
  const dx = moving ? (s.t - s.fx.time) / .3 : 1;
  const hook = moving ? s.fx.x + (s.lastX - s.fx.x) * dx : s.lastX;
  box(c, hook - 26, 215, 52, 25, 4, gold, ink, 2);
  for (let i = -18; i <= 12; i += 10) line(c, hook + i, 234, hook + i + 6, 222, ink, 5);
  for (const [i, stack] of s.stacks.entries()) {
    const x = X(i), active = i === s.lift;
    box(c, x - 44, 261, 88, 256, 10, active ? '#fff08922' : '#12132777', active ? gold : '#79719b80', 2);
    stack.forEach((item, j) => {
      const last = j === stack.length - 1;
      if (moving && i === s.fx.dest && last) return;
      const y = floor - (j + .5) * gap - (active && last ? 12 : 0);
      if (active && last) {
        line(c, x, 240, x, y - 19, gold, 3);
        line(c, x - 16, y - 21, x + 16, y - 21, gold, 6);
      }
      crate(c, x, y, item);
    });
    box(c, x - 43, 522, 86, 55, 12, active ? gold : '#403865', '#978fb8', 1);
    text(c, i + 1, x, 550, 19, active ? ink : '#fff9e4');
  }
  if (moving) {
    const end = s.fx.dest === SHIP ? 153 : floor - (s.stacks[s.fx.dest].length - .5) * gap;
    crate(c, hook, s.fx.y + (end - s.fx.y) * dx - Math.sin(dx * Math.PI) * 73, s.fx.item);
  }
  if (s.wait) text(c, 'ALL ABOARD!', 200, 360, 30, gold);
}
