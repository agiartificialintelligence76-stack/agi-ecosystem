// Draw a zebra crossing before departure. The street runs in world space,
// so even a stopped car behind the pedestrian blocks a later zigzag.
import { roll, pick, clamp, text, disc, box, sky, path, line, glow, star } from '../kit/ink.js';

export const info = {
  title: 'Raincheck', genre: 'Street arcade', line: 'Paint crosswalks and stop rainy traffic', tags: ['action', 'arcade'],
  goal: 'Pick up six stars on successful crossings', hint: 'Draw through stars. Tap Walk in a gap.',
  steps: [
    ['Paint a route', 'Drag across four lanes to bend your crossing through gold stars. Departure and destination stay fixed.'],
    ['Send a walker', 'Watch traffic and tap Walk. Shorter paths are faster. Only stars delivered safely count.'],
    ['Turn lights red', 'During a walk tap an approaching lane to freeze its traffic. A stopped car still blocks the road. Get eight walkers home before three collisions.'],
  ],
  keys: [['1 to 4', 'Select lane or stop its cars'], ['Left / Right', 'Move selected waypoint'], ['Space', 'Walk']],
  touch: [['Tap or drag', 'Shape the crossing'], ['Tap Walk', 'Leave the sidewalk'], ['Tap a lane', 'Stop its cars']],
  win: 'eight dry pairs of socks. a city record.', lose: 'i am applying for a footbridge.',
  accent: '#ffdf63', bg: '#161337',
};

const Y = i => 163 + i * 87;
const positions = [57, 130, 200, 270, 343];
const lane = y => clamp(Math.round((y - Y(0)) / 87), 0, 3);
const wrap = x => (x + 548) % 500 - 48;
const gold = '#ffdf63', ink = '#11112b', mint = '#47ffe1', red = '#ff557c';
const cars = ['#ff6578', '#72c2ff', '#b28eff', '#ffca57', '#61ded9'];
const nodes = s => [[s.goal, 88], ...s.route.map((x, i) => [x, Y(i)]), [s.start, 500]];

function crossing(s) {
  s.start = pick(s, positions);
  s.goal = pick(s, positions.filter(x => x !== s.start));
  s.route = [1, 2, 3, 4].map(i => s.goal + (s.start - s.goal) * i / 5);
  s.roads = s.route.map((_, i) => ({
    speed: (88 + 14 * s.home + roll(s) * 21) * (i % 2 ? 1 : -1),
    x: -42 + 470 * roll(s), color: pick(s, cars),
    double: i < s.home - 3, stop: false,
    gem: pick(s, positions), got: false,
  }));
  s.i = 4; s.x = s.start; s.y = 500;
  s.wait = 0; s.walk = false; s.stops = 2;
  s.hint = info.hint;
}

export function create(seed) {
  const s = { seed, score: 0, t: 0, lives: 3, home: 0, gems: 0, focus: 3 };
  crossing(s);
  return s;
}

function signal(s, i) {
  const road = s.roads[i];
  if (!s.walk) { s.focus = i; return; }
  if (road.stop || !s.stops) return;
  road.stop = true; s.stops--; s.sound = 'drop';
}

export function input(s, e) {
  if (s.over || s.wait) return;
  if (e.type === 'blur' || e.type === 'cancel' || e.type === 'up') { s.drag = false; return; }
  const key = e.type === 'key' ? e.key : '';
  if (!s.walk && ((e.type === 'down' && e.y >= 530) || key === ' ' || key === 'enter')) {
    s.walk = true; s.sound = 'select'; s.drag = false;
    s.hint = 'Tap a lane to freeze approaching cars';
    return;
  }
  if (/^[1-4]$/.test(key)) signal(s, Number(key) - 1);
  if (!s.walk && (key === 'arrowleft' || key === 'arrowright')) {
    s.route[s.focus] = clamp(s.route[s.focus] + (key === 'arrowleft' ? -24 : 24), 32, 368);
  }
  if (e.type === 'down') {
    if (s.walk) {
      if (e.y >= 120 && e.y <= 467) signal(s, lane(e.y));
      return;
    }
    s.drag = true;
  }
  if (s.drag && !s.walk && ['down', 'move'].includes(e.type) && e.y >= 120 && e.y <= 467) {
    s.focus = lane(e.y); s.route[s.focus] = clamp(e.x, 32, 368);
  }
}

const traffic = r => r.double ? [r.x, wrap(r.x + 250)] : [r.x];
function nextPosition(s, dt) {
  const [tx, ty] = nodes(s)[s.i];
  const d = Math.hypot(tx - s.x, ty - s.y);
  const f = d ? Math.min(1, dt * 152 / d) : 1;
  s.x += (tx - s.x) * f; s.y += (ty - s.y) * f;
  if (f === 1) s.i--;
}

export function tick(s, dt) {
  if (s.over) return;
  if (s.wait) {
    s.wait = Math.max(0, s.wait - dt);
    if (!s.wait) {
      if (s.home === 8 || !s.lives) {
        s.won = !!s.lives; s.over = true;
        s.stats = [['Home safe', s.home], ['Stars brought home', s.gems]];
      } else crossing(s);
    }
    return;
  }
  for (const r of s.roads) if (!r.stop) r.x = wrap(r.x + dt * r.speed);
  if (!s.walk) return;
  nextPosition(s, dt);
  for (const [i, r] of s.roads.entries()) {
    if (Math.abs(Y(i) - s.y) > 22) continue;
    if (traffic(r).some(x => Math.abs(x - s.x) < 38)) {
      s.lives--; s.wait = .95; s.hit = true; s.sound = 'hurt'; return;
    }
    if (!r.got && Math.hypot(r.gem - s.x, Y(i) - s.y) < 22) {
      r.got = true; s.sound = 'coin';
    }
  }
  if (s.i < 0) {
    s.home++; s.wait = .95; s.hit = false; s.sound = 'clear';
    const gems = s.roads.filter(r => r.got).length;
    s.gems += gems;
    if (s.gems >= 6) s.star = true;
    s.score += 100 + gems * gems * 35 + s.stops * 60;
  }
}

// Rehearse a departure with the real walker model. A light is useful only
// when the stationary car would be clear of the whole crossing.
function rehearse(s) {
  const q = { ...s, walk: true, roads: s.roads.map(r => ({ ...r })) };
  const flags = [];
  while (q.i >= 0) {
    nextPosition(q, 1 / 60);
    for (let i = 0; i < 4; i++) {
      const r = q.roads[i];
      r.x = wrap(r.x + r.speed / 60);
      if (Math.abs(Y(i) - q.y) > 22) continue;
      const under = x => Math.abs(q.x - x) < 42;
      if (traffic(r).some(under) && !flags.includes(i)) flags.push(i);
      if (flags.includes(i) && traffic(s.roads[i]).some(under)) return null;
    }
  }
  return flags.length <= s.stops ? flags : null;
}

export function bot(s) {
  if (s.wait || s.walk || s.t < (s.next || .38)) return;
  s.next = s.t + .13;
  if (s.route.some((x, i) => x !== s.roads[i].gem)) {
    const j = s.route.findLastIndex((x, i) => x !== s.roads[i].gem);
    input(s, { type: 'down', x: s.roads[j].gem, y: Y(j) });
    input(s, { type: 'up' }); s.next = s.t + .25; return;
  }
  const flags = rehearse(s);
  if (flags) {
    input(s, { type: 'key', key: ' ' });
    for (const i of flags) input(s, { type: 'key', key: String(i + 1) });
  }
}

function car(c, x, y, r) {
  c.save(); c.translate(x, y); c.scale(Math.sign(r.speed), 1);
  path(c, [[28,-13],[83,-26],[86,25],[28,12]], '#fceca12e');
  box(c, -32, -14, 64, 36, 10, '#08062080');
  box(c, -31, -18, 62, 36, 10, r.color, ink, 2);
  box(c, -20, -15, 39, 30, 6, ink);
  box(c, -14, -14, 22, 28, 4, r.color);
  line(c, -11, -10, 5, -10, '#ffffff90', 2);
  for (const d of [-1, 1]) {
    disc(c, 27, 10 * d, 3.5, '#ffffcc');
    disc(c, -29, 10 * d, 3, red);
    if (r.stop) glow(c, -29, 10 * d, 14, red);
  }
  c.restore();
}

export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t;
  sky(c, '#371951', '#192046');
  for (let j = 0; j < 6; j++) {
    const x = j * 68 - 4;
    for (const y of [59, 502]) {
      box(c, x, y - 15, 65, 72, 5, '#39354f', ink);
      box(c, x + 5, y - 13, 55, 17, 3, j % 2 ? '#a352a5' : '#416398');
      for (let k = 0; k < 4; k++) line(c, x + 10 + k * 12, y - 8, x + 16 + k * 12, y - 8, '#ffd88d', 3);
    }
  }
  box(c, 0, 120, 400, 347, 0, '#1c1c3c');
  for (let i = 0; i < 4; i++) {
    const y = Y(i);
    if (i < 3) for (let x = 0; x < 400; x += 40) line(c, x, y + 44, x + 22, y + 44, '#7288af', 3);
    if (s.roads[i].stop) box(c, 0, y - 41, 400, 82, 1, '#fb48651f');
  }
  const pts = nodes(s);
  for (let i = 0; i < 5; i++) {
    const [x, y] = pts[i], [u, v] = pts[i + 1];
    c.save(); c.translate(x, y); c.rotate(Math.atan2(v - y, u - x));
    const dist = Math.hypot(x - u, y - v);
    line(c, 0, 0, dist, 0, '#56e9ce38', 32);
    for (let j = 4; j < dist; j += 13) line(c, j, -14, j, 14, '#bfffee8c', 7);
    c.restore();
  }
  box(c, s.goal - 32, 68, 64, 40, 8, ink, mint, 2);
  text(c, 'HOME', s.goal, 88, 15, mint);
  for (const [i, r] of s.roads.entries()) {
    const y = Y(i);
    if (!s.walk) disc(c, s.route[i], y, 18, '#080d2d77', i === s.focus ? '#ffffff' : mint, 3);
    if (!r.got) {
      glow(c, r.gem, y, 26, '#dc7856');
      star(c, r.gem, y, 15, gold, 5, .2 * Math.sin(t * 3));
    }
    for (const x of traffic(r)) car(c, x, y, r);
    const signal = r.stop ? red : mint;
    disc(c, 17, y - 22, 13, ink, signal, 2);
    text(c, i + 1, 17, y - 22, 14, signal);
  }
  for (let i = 0; i < 72; i++) {
    const x = 410 - (i * 79 + t * 61) % 430, y = (i * 29 + t * 200) % 600;
    line(c, x, y, x - 4, y + 13, '#abc8ff42', 1);
  }
  const x = s.x, y = s.y;
  disc(c, x, y + 5, 19, '#090a2388');
  disc(c, x, y, 17, gold, ink, 2);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3 + .5;
    line(c, x - 15 * Math.cos(a), y - 15 * Math.sin(a), x + 15 * Math.cos(a), y + 15 * Math.sin(a), '#f3964a');
  }
  disc(c, x, y, 4, '#fff8df');
  box(c, 0, 0, 400, 42, 0, ink);
  text(c, 'HOME  ' + s.home + '/8', 12, 22, 15, mint, 'left');
  text(c, 'STARS  ' + s.gems, 200, 22, 15, gold);
  text(c, 'LIVES  ' + s.lives, 387, 22, 15, '#ff9ab0', 'right');
  box(c, 10, 535, 380, 55, 14, s.walk ? ink : gold);
  text(c, s.wait ? (s.hit ? 'Road blocked!' : 'Home safe!') : s.walk ? 'TAP A LANE TO STOP   ·   ' + s.stops + ' LEFT' : 'WALK', 200, 562, 18, s.walk ? mint : ink);
}
