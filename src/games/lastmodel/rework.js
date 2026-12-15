// Every shell is an enemy until you jump. Its old targeting geometry becomes
// yours on impact. Preview uses the same shot resolution as a committed move.
import { roll, pick, clamp, disc, line, box, path, text, sky, star, glow } from '../kit/ink.js';

export const info = {
  title: 'Body Snatch', genre: 'Tactics', line: 'Hijack bots to turn their attacks around', tags: ['action', 'puzzle'],
  goal: 'Hijack and erase three bots in a turn', hint: 'Hold a nearby bot to preview. Release to leap.',
  steps: [
    ['Leap', 'You are the blue ghost. Leap onto a bot within two tiles. It fires its symbol in every matching direction, erasing anything it hits.'],
    ['Dodge', 'Surviving bots strike the red zones, then switch patterns. Taking a hit costs one core. Step to an adjacent empty tile to dodge or get closer.'],
    ['Survive', 'Clear six floors. Each leap or step uses one turn. Clear a floor to restore a core and refill turns.'],
  ],
  keys: [['Arrows', 'Preview a tile'], ['Space', 'Leap or step']],
  touch: [['Hold and slide', 'Preview attacks'], ['Release', 'Commit (slide off to cancel)']],
  win: 'the only model left is running on borrowed parts.', lose: 'your last backup is a very nice screensaver.',
  accent: '#58ffef', bg: '#080d21',
};

const ids = Array.from({ length: 25 }, (_, i) => i);
const X = i => i % 5, Y = i => Math.floor(i / 5);
const tile = (x, y) => x >= 0 && x < 5 && y >= 0 && y < 5 ? x + y * 5 : -1;
const pos = i => [52 + 74 * X(i), 126 + 74 * Y(i)];
const at = e => tile(Math.floor((e.x - 15) / 74), Math.floor((e.y - 89) / 74));
const distance = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));
const shapes = ['+', '×', '○'];
const patterns = ['Cross', 'Diagonal', 'Surround'];
const colors = ['#ff8961', '#ffc651', '#fa7acc'];

function floor(s) {
  s.floor++;
  s.steps = s.floor + 7;
  s.hp = Math.min(5, s.hp + 1);
  s.hero = 12;
  s.aim = -1;
  s.bots = [];
  const choices = ids.filter(i => i !== s.hero);
  for (let i = 0; i < 4 + s.floor; i++) {
    const p = choices.splice(Math.floor(roll(s) * choices.length), 1)[0];
    s.bots.push({ p, kind: pick(s, s.floor === 1 ? [0, 1] : [0, 1, 2]) });
  }
}

export function create(seed) {
  const s = { seed, t: 0, score: 0, hp: 5, floor: 0, wait: 0, kills: 0, peak: 0 };
  floor(s);
  return s;
}

function hits({p, kind}, b) {
  if (p === b) return false;
  if (!kind) return X(p) === X(b) || Y(p) === Y(b);
  if (kind === 1) return Math.abs(X(p) - X(b)) === Math.abs(Y(p) - Y(b));
  return distance(p, b) === 1;
}

export function preview(s, i) {
  const jump = s.bots.find(b => i === b.p);
  if (i < 0 || i > 24 || s.hero === i || distance(s.hero, i) > (jump ? 2 : 1)) return null;
  const burst = jump ? ids.filter(id => hits(jump, id)) : [];
  const left = s.bots.filter(b => b.p !== i && !burst.includes(b.p));
  const damage = Number(left.some(b => hits(b, i)));
  return { i, left, burst, damage, jump, n: s.bots.length - left.length };
}

function leap(s) {
  const plan = preview(s, s.aim);
  if (!plan) {
    s.sound = 'error';
    return;
  }
  const { i, left, burst, damage, n } = plan;
  s.fx = { from: s.hero, to: i, burst, time: s.t, n, damage };
  s.bots = left.map(b => ({ p: b.p, kind: (b.kind + 1) % 3 }));
  s.hero = i;
  s.hp -= damage;
  s.steps--;
  s.score += 50 * n * n;
  s.kills += n;
  s.peak = Math.max(s.peak, n);
  if (n >= 3) s.star = true;
  s.wait = left.length ? .32 : .95;
  s.sound = damage ? 'hurt' : n > 1 ? 'combo' : n === 1 ? 'power' : 'whoosh';
  s.aim = -1;
}

export function input(s, e) {
  if (s.wait || s.over) return;
  if (e.type === 'key') {
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[e.key];
    if (d) {
      const i = s.aim === -1 ? s.hero : s.aim;
      s.aim = tile(clamp(X(i) + d[0], 0, 4), clamp(Y(i) + d[1], 0, 4));
    } else if (e.key === ' ' || e.key === 'enter') leap(s);
  } else if (e.type === 'down' && !s.drag) {
    s.drag = { id: e.id };
    s.aim = at(e);
  } else if (e.type === 'blur' || e.type === 'cancel') {
    s.drag = null; s.aim = -1;
  } else if (s.drag && e.id === s.drag.id) {
    s.aim = at(e);
    if (e.type === 'up') {
      s.drag = null;
      if (s.aim >= 0 && s.aim !== s.hero) leap(s);
    }
  }
}

export function tick(s, dt) {
  if (!s.wait || s.over) return;
  s.wait = Math.max(0, s.wait - dt);
  if (s.wait) return;
  if (!s.bots.length) s.score += 100 * s.steps;
  if ((!s.bots.length && s.floor === 6) || !s.hp || (!s.steps && s.bots.length)) {
    s.over = true;
    s.won = !s.bots.length;
    s.stats = [['Bots erased', s.kills], ['Biggest combo', s.peak]];
  } else if (!s.bots.length) floor(s);
}

export function bot(s) {
  if (s.wait || s.t < (s.next || .35)) return;
  if (s.drag) {
    input(s, { type: 'up', id: 1, x: s.drag.x, y: s.drag.y });
    s.next = s.t + .5;
    return;
  }
  const quality = p => p.n ? p.n * 9 - p.damage * 12 :
    -Math.min(...s.bots.map(b => distance(b.p, p.i))) - p.damage / 2 - 8;
  const [plan] = ids.map(i => preview(s, i)).filter(Boolean).sort((a, b) => quality(b) - quality(a));
  if (plan) {
    const [x, y] = pos(plan.i);
    input(s, { type: 'down', id: 1, x, y });
    Object.assign(s.drag, { x, y });
    s.next = s.t + .4;
  }
}

const teal = '#58ffef', ink = '#0b1127', red = '#ff566f';
function botFace(c, x, y, kind, t) {
  const col = colors[kind];
  c.save(); c.translate(x, y + 2 * Math.sin(t * 3 + x));
  box(c, -22, -16, 44, 38, 10, ink);
  for (const a of [-1, 1]) {
    path(c, [[a * 12, -14], [a * 22, -24], [a * 19, -2]], col, ink);
    box(c, a * 22 - 4, -5, 9, 17, 4, col, ink);
  }
  box(c, -21, -17, 42, 35, 9, col, ink);
  box(c, -17, -12, 34, 17, 6, ink);
  for (const a of [-1, 1]) line(c, a * 6, -2, a * 11, -6, col, 3);
  disc(c, 0, 15, 12, ink, col, 2);
  text(c, shapes[kind], 0, 14, 19, '#ffffff');
  c.restore();
}

export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t, plan = preview(s, s.aim);
  sky(c, '#10182a', '#171434');
  glow(c, 200, 40, 300, '#13485f');
  for (let x = 0; x < 400; x += 10) line(c, x, 0, x - 100, 600, '#bffcff08');
  text(c, 'FLOOR   0' + s.floor + ' / 06', 18, 32, 16, teal, 'left');
  for (let i = 0; i < 5; i++) {
    const x = 269 + 24 * i;
    path(c, [[x, 19], [x + 9, 31], [x, 43], [x - 9, 31]], i < s.hp ? teal : '#324357');
  }
  text(c, s.steps + ' TURNS', 18, 66, 15, s.steps <= 2 ? red : '#fff4e2', 'left');
  text(c, s.bots.length + ' HOSTILES', 382, 66, 15, '#ffd7c5', 'right');
  box(c, 10, 85, 380, 382, 13, '#070b1b', '#48788e', 2);
  for (const i of ids) {
    const [x, y] = pos(i);
    const danger = (plan?.left || s.bots).some(b => hits(b, i));
    const burst = plan?.burst.includes(i), active = s.aim === i;
    const reachable = preview(s, i);
    const col = burst ? teal : danger ? red : '#557891';
    box(c, x - 34, y - 34, 68, 68, 8, burst ? '#15666b' : danger ? '#401c39' : '#1a2842',
      active ? '#fefde9' : col + '65', active ? 3 : 1);
    if (danger && !burst) for (let j = 0; j < 4; j++)
      line(c, x - 26 + j * 10, y + 25, x - 1 + j * 10, y - 25, '#ff747722', 4);
    if (reachable) disc(c, x - 25, y - 24, 3, teal);
    const b = s.bots.find(b => b.p === i);
    if (b) botFace(c, x, y, b.kind, t);
    if (i === s.hero) {
      glow(c, x, y, 47, teal);
      const dy = Math.sin(t * 4) * 3;
      disc(c, x, y - 5 + dy, 18, teal);
      path(c, [[x - 18, y - 5 + dy], [x + 18, y - 5 + dy], [x + 18, y + 20], [x + 8, y + 14], [x, y + 21], [x - 8, y + 14], [x - 18, y + 20]], teal);
      for (const d of [-6, 6]) line(c, x + d, y - 8 + dy, x + d, y - 1 + dy, ink, 4);
    }
  }
  if (s.wait && s.fx && !reduced) {
    const { from, to, burst, time } = s.fx, a = 1 - (s.t - time) / .36;
    if (a > 0) {
      line(c, ...pos(from), ...pos(to), teal, a * 10);
      for (const i of burst) star(c, ...pos(i), 32 * a, '#fff4e2', 4);
    }
  }
  const outcome = s.fx?.damage ? 'Hit!  −1 core' : s.fx?.n + ' erased';
  const report = plan ? (plan.n ? plan.n + ' erased' : 'Step') + (plan.damage ? '  ·  −1 core' : '  ·  Safe') :
    s.wait ? (s.bots.length ? outcome : 'Floor clear!') : s.aim >= 0 ? 'Out of range' : 'Red tiles take fire';
  text(c, report, 200, 494, 19, plan?.damage ? red : teal);
  for (let i = 0; i < 3; i++) {
    const x = 68 + 132 * i;
    text(c, shapes[i], x, 533, 24, colors[i]);
    text(c, patterns[i], x, 558, 14, '#fff6ed');
  }
  text(c, 'Blue dot   ·   In range', 200, 587, 13, '#9abfd4');
}
