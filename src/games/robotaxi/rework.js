// A tiny top-down cab. Steering rotates the chassis separately from its
// momentum, so the rear swings wide and a late release overshoots the curb.
import { pick, clamp, line, text, box, path, sky, disc, glow } from '../kit/ink.js';

export const info = {
  title: 'Drift Dispatch', genre: 'Driving', line: 'Drift city blocks and park for fares', tags: ['arcade', 'action'],
  goal: 'Deliver three passengers without a scrape', hint: 'Hold a road to steer. Release to park.',
  steps: [
    ['Find the rider', 'Drive along the roads to the yellow pickup. Stop in the circle, then bring the rider to the mint flag.'],
    ['Take corners', 'Aim down the next street just before a turn. Your momentum carries you sideways. Clean drifts add points.'],
    ['Beat the clock', 'Drop-offs add four seconds. Wall scrapes break your clean streak. Deliver all seven riders before sunrise.'],
  ],
  keys: [['Arrows / WASD', 'Steer in a map direction'], ['Release', 'Brake and park']],
  touch: [['Hold or drag', 'Steer towards your finger'], ['Release', 'Brake and park']],
  win: 'seven five-star reviews. one very dizzy pigeon.', lose: 'we missed sunrise. the city looks good in pink, though.',
  accent: '#ffe366', bg: '#171136',
};

const ink = '#101430', yellow = '#ffdb54', aqua = '#51f6e3', red = '#ff6079';
const X = col => 46 + 154 * col, Y = row => 91 + 147 * row;
const junctions = Array.from({ length: 12 }, (_, i) => ({ x: X(i % 3), y: Y(Math.floor(i / 3)) }));
const buildings = Array.from({ length: 6 }, (_, i) => ({ x: X(i % 2) + 77, y: Y(Math.floor(i / 2)) + 73.5 }));
const speed = s => Math.hypot(s.vx, s.vy);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dirs = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };

export function create(seed) {
  const s = { seed, t: 0, clock: 43, score: 0, rides: 0, x: X(1), y: Y(3), vx: 0, vy: 0, heading: -Math.PI / 2,
    held: {}, started: false, streak: 0, drift: 0, cool: 0, track: [], target: junctions[7] };
  s.nextStop = pick(s, [junctions[0], junctions[2], junctions[3], junctions[5]]);
  return s;
}

export function input(s, e) {
  if (s.over) return;
  if (e.type === 'blur') { s.finger = null; s.held = {}; }
  if (e.type === 'down' || (e.type === 'move' && s.finger && s.finger.id === e.id)) {
    s.finger = { x: e.x, y: e.y, id: e.id }; s.started = true;
  }
  if (['up', 'cancel'].includes(e.type) && s.finger?.id === e.id) s.finger = null;
  if (e.type === 'key' && Object.hasOwn(dirs, e.key)) {
    s.held[e.key] = true; s.started = true;
  }
  if (e.type === 'release') delete s.held[e.key];
}

function drive(s, dt) {
  let x = 0, y = 0;
  for (const k of Object.keys(s.held)) { x += dirs[k][0]; y += dirs[k][1]; }
  const usingKeys = !!(x || y);
  if (!usingKeys && s.finger) {
    x = s.finger.x - s.x;
    y = s.finger.y - s.y;
  }
  const gas = usingKeys ? 1 : clamp((Math.hypot(x, y) - 5) / 55, 0, 1);
  const desired = Math.atan2(y, x) - s.heading;
  const angle = Math.atan2(Math.sin(desired), Math.cos(desired));
  if (gas) s.heading += clamp(angle, -dt * 10, dt * 10);
  const along = Math.cos(s.heading), across = Math.sin(s.heading);
  const slip = Math.abs(s.vx * across - s.vy * along);
  const target = 232 * gas * Math.max(0, Math.cos(angle * .78));
  const response = 1 - Math.exp(-dt * (gas ? 8.2 : 12));
  s.vx += (along * target - s.vx) * response;
  s.vy += (across * target - s.vy) * response;
  if (gas && slip > 63 && !s.cool) s.drift += slip * dt;
  if (s.drift > 12) {
    s.drift = 0; s.score += 25; s.driftAt = s.t; s.sound = 'whoosh';
  }
  s.track.push({ x: s.x - along * 9, y: s.y - across * 9, a: along, b: across, slip });
  if (s.track.length > 22) s.track.shift();
}

function collision(s, dx, dy) {
  const amount = dx * s.vx + dy * s.vy;
  if (amount > -1) return;
  s.vx -= 1.23 * amount * dx;
  s.vy -= 1.23 * amount * dy;
  if (amount < -34 && s.cool === 0) {
    s.streak = 0; s.scraped = true; s.cool = .7; s.sound = 'hit';
    s.drift = 0;
  }
}

function travel(s, dt) {
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.x < 16 || s.x > 384) {
    collision(s, s.x < 16 ? 1 : -1, 0);
    s.x = clamp(s.x, 16, 384);
  }
  if (s.y < 62 || s.y > 561) {
    collision(s, 0, s.y < 62 ? 1 : -1);
    s.y = clamp(s.y, 62, 561);
  }
  for (const b of buildings) {
    const dx = s.x - clamp(s.x, b.x - 43, b.x + 43);
    const dy = s.y - clamp(s.y, b.y - 39, b.y + 39);
    const d = Math.hypot(dx, dy);
    if (d >= 11 || d === 0) continue;
    s.x += dx * (11 / d - 1); s.y += dy * (11 / d - 1);
    collision(s, dx / d, dy / d);
  }
}

function park(s) {
  if (!s.rider) {
    s.target = s.nextStop; s.rider = true; s.sound = 'coin';
    s.hint = 'Stop at the mint flag to drop off';
  } else {
    s.rides++; s.clock += 4;
    if (!s.scraped) s.streak++;
    if (s.streak >= 3) s.star = true;
    s.score += 200 + 50 * s.streak;
    s.scraped = false; s.rider = false; s.sound = 'combo';
    s.hint = 'Next pickup · follow the gold beacon';
    s.target = pick(s, junctions.filter(p => distance(s, p) > 120 && distance(s, p) < 320));
    s.nextStop = pick(s, junctions.filter(p => distance(s.target, p) > 240));
  }
  s.botPath = null;
}

export function tick(s, dt) {
  if (!s.started || s.over) return;
  s.clock -= dt; s.cool = Math.max(0, s.cool - dt);
  drive(s, dt); travel(s, dt);
  if (distance(s, s.target) < 28 && speed(s) < 44 && s.clock > 0) park(s);
  if (s.clock <= 0 || s.rides === 7) {
    s.over = true; s.won = s.rides === 7;
    if (s.won) s.score += Math.round(s.clock * 10);
    s.stats = [['Riders home', s.rides], ['Clean streak', s.streak]];
  }
}

export function bot(s) {
  if (!s.botPath) {
    const from = junctions.reduce((a, b) => distance(s, a) < distance(s, b) ? a : b);
    s.botPath = [{ x: from.x, y: s.target.y }, s.target];
  }
  if (s.botPath.length > 1 && distance(s, s.botPath[0]) < 8) s.botPath.shift();
  input(s, { type: 'down', id: 1, ...s.botPath[0] });
}

function tower(c, x, y, i) {
  const color = [red, '#75a5ff', aqua, '#d488ff', yellow, '#ff87cc'][i];
  glow(c, x, y, 90, color + '88');
  box(c, x - 45, y - 39, 90, 84, 12, '#0f0b24', '#08091a', 4);
  for (let j = 0; j < 4; j++)
    line(c, x - 31 + j * 17, y + 38, x - 21 + j * 17, y + 38, color, 4);
  box(c, x - 43, y - 40, 86, 72, 10, '#292956', color, 2);
  box(c, x - 36, y - 33, 72, 59, 5, '#141530', '#5b5789');
  text(c, ['KTV', 'PARK', 'CAFE', 'POOL', 'HOTEL', 'CLUB'][i], x, y - 14, 14, color);
  for (const d of [-17, 17]) {
    box(c, x + d - 10, y, 20, 18, 3, '#323356');
    for (let k = 4; k < 16; k += 4) line(c, x + d - 5, y + k, x + d + 5, y + k, '#141530');
  }
}

export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t;
  sky(c, '#2a2553', '#171835');
  for (let i = 0; i < 4; i++) {
    for (let x = 0; x < 400; x += 29) line(c, x, Y(i), x + 14, Y(i), '#eddef637', 3);
    if (i < 3) for (let y = 55; y < 569; y += 29) line(c, X(i), y, X(i), y + 14, '#eddef637', 3);
  }
  for (const [i, b] of buildings.entries()) tower(c, b.x, b.y, i);
  if (!reduced) for (const p of s.track) {
    for (const d of [-6, 6]) disc(c, p.x - p.b * d, p.y + p.a * d, 2.4, p.slip > 53 ? '#8ee9ff88' : '#0f122959');
  }
  const target = s.target, color = s.rider ? aqua : yellow;
  glow(c, target.x, target.y, 55, color + 'a0');
  disc(c, target.x, target.y, 27 + 2 * Math.sin(4 * t), ink + 'c0', color, 3);
  if (s.rider) {
    line(c, target.x - 8, target.y - 13, target.x - 8, target.y + 12, aqua, 3);
    path(c, [[target.x - 8,target.y - 13],[target.x + 13,target.y - 7],[target.x - 8,target.y + 1]], aqua);
  } else {
    disc(c, target.x, target.y - 7, 7, color);
    box(c, target.x - 10, target.y + 2, 20, 11, 5, color);
  }
  if (s.finger) {
    line(c, s.x, s.y, s.finger.x, s.finger.y, '#dbffff50', 1.5);
    disc(c, s.finger.x, s.finger.y, 7, '#dbffff50', '#ffffff', 1);
  }
  c.save(); c.translate(s.x, s.y); c.rotate(s.heading);
  path(c, [[13,-8],[60,-17],[60,17],[13,8]], '#fff8b627');
  box(c, -18, -11, 36, 22, 6, s.cool ? red : yellow, '#08071b', 2);
  box(c, -10, -9, 20, 18, 4, ink);
  box(c, -6, -7, 10, 14, 2, s.rider ? aqua : yellow);
  for (const d of [-6,6]) {
    disc(c, 15, d, 2.5, '#fffce9');
    disc(c, -16, d, 2, red);
  }
  c.restore();
  box(c, 0, 0, 400, 49, 0, ink);
  text(c, 'RIDES  ' + s.rides + '/7', 12, 25, 15, '#fff5fa', 'left');
  text(c, Math.ceil(s.clock) + 's', 200, 25, 20, s.clock < 10 ? red : yellow);
  text(c, s.rider ? 'DROP OFF' : 'PICKUP', 388, 25, 15, color, 'right');
  box(c, 0, 572, 400, 28, 0, ink);
  const message = s.cool ? 'SCRAPE' : s.t - s.driftAt < .65 ? 'DRIFT +25' : 'CLEAN STREAK   ' + s.streak;
  text(c, message, 200, 586, 14, s.cool ? red : aqua);
}
