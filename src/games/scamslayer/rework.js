// A masquerade in three acts. Identity lives on the actor; a letter stays
// with a spotlight. Every dance step is a permutation of two or three actors.
import { pick, box, disc, line, star, text, sky, glow, path } from '../kit/ink.js';

export const info = {
  title: 'Masks Off', genre: 'Tracking', line: 'Track hidden fakes at a masked ball', tags: ['arcade', 'action'],
  goal: 'Catch three crews without a scan', hint: 'Remember the red fakes. Follow their masks.',
  steps: [
    ['Meet the crew', 'Red spotlights reveal the fakes. Follow their masks once they disguise themselves.'],
    ['Watch the dance', 'Pairs swap or trios rotate. Hit Slow once per dance to stretch the next move.'],
    ['Unmask', 'Mark every fake and press Reveal. Scan flashes one fake for fewer points. Survive eight dances on three shields.'],
  ],
  keys: [['A to F', 'Mark or clear a mask'], ['S', 'Slow or scan'], ['Enter', 'Reveal']],
  touch: [['Tap masks', 'Mark or clear'], ['Tap Slow / Scan', 'Slow the dance or scan afterward']],
  win: 'they came for a masquerade. you brought a seating chart.', lose: 'on the bright side, i got six new aliases.',
  accent: '#ffc850', bg: '#1a112a',
};

const slots = [0, 1, 2, 3, 4, 5];
const bit = (mask, i) => Boolean(mask & (1 << i));
const count = mask => mask ? 1 + count(mask & (mask - 1)) : 0;
const position = i => [103 + 194 * (i % 2), 149 + 142 * Math.floor(i / 2)];
const available = (list, used) => list.filter(i => !used.includes(i));

function deal(s) {
  s.k = ++s.round < 4 ? 1 : 2;
  s.fake = 1 << pick(s, slots);
  if (s.k === 2) s.fake |= 1 << pick(s, slots.filter(i => !bit(s.fake, i)));
  s.moves = 2 + Math.ceil(s.round / 2);
  s.clock = 1.65;
  s.mark = s.seen = 0;
  s.slow = false;
  s.cycle = [];
  s.phase = 'peek';
  s.hint = info.hint;
  s.outfit = pick(s, slots);
}

export function create(seed) {
  const s = { seed, t: 0, score: 0, round: 0, solved: 0, clean: 0, lives: 3 };
  deal(s);
  return s;
}

function turn(s) {
  s.phase = 'dance';
  const a = pick(s, s.moves % 2 ? slots : slots.filter(i => bit(s.fake, i)));
  const b = pick(s, slots.filter(i => !bit(s.fake, i) && i !== a));
  s.cycle = [a, b];
  if (s.round >= 5 && s.moves % 2 === 1) s.cycle.push(pick(s, available(slots, s.cycle)));
  s.clock = s.duration = .97 - .051 * s.round;
  s.sound = 'whoosh';
  s.hint = 'Follow the disguises · Slow stretches a move';
}

function next(s, i) {
  const j = s.cycle.indexOf(i);
  return j < 0 ? i : s.cycle[(j + 1) % s.cycle.length];
}

export function input(s, e) {
  if (s.over) return;
  let key = e.type === 'key' ? e.key : '';
  if (e.type === 'down') {
    if (e.y >= 82 && e.y < 508) key = 'abcdef'[Math.floor((e.y - 82) / 142) * 2 + Number(e.x >= 200)];
    if (e.y >= 520 && e.y < 586) key = e.x < 150 ? 's' : 'enter';
  }
  if (s.phase === 'dance' && key === 's' && !s.slow) {
    s.slow = true; s.slowUntil = s.t + 1.6; s.sound = 'drop';
  }
  if (s.phase !== 'hunt') return;
  if (/^[a-f]$/.test(key)) {
    const i = key.charCodeAt(0) - 97;
    if (!bit(s.mark, i) && count(s.mark) === s.k) {
      s.sound = 'error'; s.toast = 'Clear a mark first';
      return;
    }
    s.mark ^= 1 << i;
    s.sound = bit(s.mark, i) ? 'slice' : 'back';
  }
  if (key === 's' && !s.seen) {
    const unmarked = slots.filter(i => bit(s.fake, i) && !bit(s.mark, i));
    s.seen = unmarked.length ? 1 << pick(s, unmarked) : s.fake & -s.fake;
    s.sound = 'power';
  }
  if (key !== 'enter') return;
  if (count(s.mark) < s.k) { s.toast = 'Mark ' + s.k + (s.k === 1 ? ' fake' : ' fakes'); return; }
  s.phase = 'show'; s.clock = 1.3;
  if (s.mark === s.fake) {
    s.solved++;
    s.score += 100 * s.round + (s.seen ? 0 : 200) + (s.slow ? 0 : 100);
    if (!s.seen && ++s.clean >= 3) s.star = true;
    s.sound = 'combo';
  } else {
    s.lives--; s.sound = 'hurt';
  }
}

export function tick(s, dt) {
  if (s.phase === 'hunt' || s.over) return;
  s.clock -= dt * (s.phase === 'dance' && s.t < s.slowUntil ? .4 : 1);
  if (s.clock > 0) return;
  if (s.phase === 'peek') turn(s);
  else if (s.phase === 'dance') {
    s.fake = slots.filter(i => bit(s.fake, i)).reduce((v, i) => v | (1 << next(s, i)), 0);
    if (--s.moves) turn(s);
    else {
      s.phase = 'hunt'; s.sound = 'tap';
      s.hint = 'Mark the fakes. Press Reveal when ready.';
    }
  } else if (!s.lives || s.round === 8) {
    s.over = true; s.won = s.lives > 0;
    s.stats = [['Crews caught', s.solved], ['No scan', s.clean]];
  } else deal(s);
}

export function bot(s) {
  if (s.phase !== 'hunt' || s.t < (s.next || 0)) return;
  s.next = s.t + .75;
  const i = slots.find(i => bit(s.mark ^ s.fake, i));
  input(s, { type: 'key', key: i == null ? 'enter' : 'abcdef'[i] });
}

const gold = '#ffd365', ink = '#211327', red = '#ff556e', mint = '#6af6be';
const outfits = ['#ff688e', '#5ae5ca', '#b795ff', '#ffc649', '#81d3ff', '#ff8c59'];

function portrait(c, i, t) {
  const color = outfits[i], tilting = .05 * Math.sin(t * 2.5 + i * 7);
  c.save();
  c.rotate(tilting);
  glow(c, 0, 0, 56, color + '8a');
  path(c, [[-38, 34], [-24, 15], [24, 15], [38, 34]], ink, color, 2);
  for (let side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    const silhouette = [
      [[2, -5], [34, -39], [28, 9]],
      [[0, -5], [22, -40], [23, -26], [38, -28], [18, 10]],
      [[8, -13], [22, -40], [22, -22], [39, -32], [26, 5]],
      [[5, -17], [38, -15], [27, -7], [41, -5], [18, 16]],
      [[7, -5], [16, -41], [25, -15], [34, -35], [28, 9]],
      [[6, -16], [36, -29], [27, -9], [37, 4], [11, 16]],
    ][i];
    path(c, silhouette, color, ink, 2);
    c.restore();
  }
  disc(c, 0, -1, 26, color, ink, 2);
  path(c, [[-28, -9], [0, -3], [28, -9], [21, 10], [0, 23], [-21, 10]], ink);
  for (const side of [-1, 1]) {
    line(c, side * 8, 6, side * 17, 1, '#fff1d9', 4);
    line(c, side * 8, 22, side * 18, 31, gold, 2);
  }
  star(c, 0, -14, 8, '#fff6d6', 4);
  c.restore();
}


function actor(c, s, i, t, reduced) {
  const [x, y] = position(i);
  const dst = s.phase === 'dance' ? next(s, i) : i;
  const [u, v] = position(dst);
  const moving = dst !== i;
  const phase = moving ? 1 - s.clock / s.duration : 0;
  const a = .5 - .5 * Math.cos(phase * Math.PI);
  // The two halves of a swap need separate paths even in reduced motion.
  // Drop the tilt and zoom instead so identical masks remain trackable.
  const arc = Math.sin(a * Math.PI) * .23;
  const px = x + (u - x) * a - (v - y) * arc;
  const py = y + (v - y) * a + (u - x) * arc;
  const visible = s.phase === 'peek' || s.phase === 'show' || bit(s.seen, i);
  const border = visible ? (bit(s.fake, i) ? red : mint) : moving ? gold : '#ad82d8';
  if (moving) {
    line(c, x, y, px, py, gold + '66', 8);
    if (reduced) line(c, x, y, u, v, gold + '88', 2);
  }
  c.save(); c.translate(px, py - 8);
  if (!reduced && moving) c.scale(1.1, 1.1);
  glow(c, 0, 0, 73, border + '70');
  disc(c, 0, 0, 45, ink, border, 3);
  portrait(c, s.outfit, t);
  if (visible) {
    box(c, -42, 29, 84, 30, 15, border);
    text(c, bit(s.fake, i) ? 'FAKE' : 'CLEAR', 0, 44, 14, ink);
  }
  c.restore();
}

export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t;
  sky(c, '#390b2e', '#0c0c20');
  for (let x = 0; x < 400; x += 16) line(c, x, 0, x - 24, 600, '#ff637015', 8);
  text(c, 'BALL  0' + s.round + ' / 08', 15, 26, 16, gold, 'left');
  for (let i = 0; i < 3; i++) {
    const x = 314 + 29 * i;
    path(c, [[x - 10, 18], [x, 14], [x + 10, 18], [x + 8, 31], [x, 38], [x - 8, 31]], i < s.lives ? mint : '#553248');
  }
  const title = { peek: 'Remember the red', dance: 'Follow  ·  ' + s.moves + ' left',
    hunt: s.k === 1 ? 'Find the fake' : 'Find both fakes', show: s.mark === s.fake ? 'CREW CAUGHT!' : 'WRONG CALL' };
  text(c, title[s.phase], 200, 58, 23, '#fff4dc');
  for (const i of slots) {
    const [x, y] = position(i), marked = bit(s.mark, i);
    box(c, x - 92, y - 65, 184, 131, 15, marked ? '#7f3535' : '#291835', marked ? gold : '#785378', marked ? 3 : 1);
    disc(c, x - 66, y - 40, 16, marked ? gold : '#fbebd8');
    text(c, 'ABCDEF'[i], x - 66, y - 40, 19, ink);
    if (marked) star(c, x + 66, y - 40, 15, gold);
  }
  for (const i of slots) actor(c, s, i, t, reduced);
  const scan = s.phase === 'hunt' || s.phase === 'show';
  const used = scan ? s.seen : s.slow;
  box(c, 11, 522, 128, 62, 15, used ? '#342139' : '#5f408b');
  text(c, used ? 'USED' : scan ? 'SCAN' : 'SLOW', 75, 553, 16, '#ffe7ea');
  box(c, 150, 522, 239, 62, 15, count(s.mark) === s.k ? gold : '#bc9261');
  text(c, 'REVEAL    ' + count(s.mark) + ' / ' + s.k, 269, 553, 19, ink);
}
