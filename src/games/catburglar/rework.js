// The museum vault is a billiard table. A failed pounce never changes the
// next vault. The dashed preview and the live cat follow the very same ray.
import { roll, clamp, box, disc, line, path, text, sky, glow, star } from '../kit/ink.js';

export const info = {
  title: 'Velvet Heist', genre: 'Trick shots', line: 'Bank feline leaps through museum jewels', tags: ['puzzle', 'arcade'],
  goal: 'Clear 4 vaults in one heist', hint: 'Aim through gems, release to leap',
  steps: [['Pounce', 'Drag anywhere inside the vault. Follow the dotted line to grab every jewel before your leaps run out.'],
    ['Bank or cling', 'Bank bounces off one wall. Cling stops at the first wall. Linking jewels in one leap multiplies their value.'],
    ['Break in', 'Fish grant a leap. Red eyes cost one extra and move after every leap. Clear all nine vaults.']],
  keys: [['Arrows', 'Aim, hold to speed up'], ['B', 'Bank or cling'], ['Space', 'Pounce']],
  touch: [['Drag and release', 'Plan and leap'], ['Bottom button', 'Bank or cling']],
  win: 'nine vaults. zero fingerprints. several paw prints.', lose: 'i told the curator you were an installation.',
  accent: '#ffe382', bg: '#170e2d',
};
const mint = '#68fff1', amber = '#ffdf83', red = '#ff416e', white = '#fff9eb', ink = '#190f30';
const size = Math.hypot;
function setup(s) {
  s.x = 32; s.y = 490; s.angle = -.96; s.bank = true;
  const count = 2 + Math.floor((s.room - 1) / 3);
  s.left = count + 1;
  const cells = [];
  for (const x of [84, 161, 238, 315]) for (const y of [136, 212, 288, 364, 440]) cells.push({ x, y });
  s.items = [];
  const add = type => {
    const p = cells.splice(Math.floor(roll(s) * cells.length), 1)[0];
    s.items.push({ ...p, type, dir: p.x < 200 ? 1 : -1 });
  };
  for (let i = 0; i < count; i++) add('gem');
  add('fish');
  if (s.room >= 2) add('eye');
  if (s.room >= 5) add('eye');
  if (s.room >= 8) add('eye');
  const g = s.items[0];
  s.angle = Math.atan2(g.y - s.y, g.x - s.x);
}
export function create(seed) {
  const s = { seed, score: 0, t: 0, room: 1, cleared: 0, trail: [], sparks: [], chain: 0, peak: 0 };
  setup(s);
  return s;
}
export function trace(s, angle = s.angle) {
  let x = s.x, y = s.y, dx = Math.cos(angle), dy = Math.sin(angle), len = 0;
  const points = [{ x, y, len }], hits = [];
  // The cat is already clinging to the wall, so aim back into the room.
  if ((x <= 32 && dx < 0) || (x >= 368 && dx > 0)) dx *= -1;
  if ((y <= 83 && dy < 0) || (y >= 490 && dy > 0)) dy *= -1;
  for (let leg = 0; leg < 1 + Number(s.bank); leg++) {
    const tx = Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? 368 : 32) - x) / dx;
    const ty = Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? 490 : 83) - y) / dy;
    const dist = Math.min(tx, ty);
    for (const p of s.items) {
      const t = clamp((p.x - x) * dx + (p.y - y) * dy, 0, dist);
      if (size(p.x - x - t * dx, p.y - y - t * dy) < 27 && !hits.some(h => h.p === p)) {
        hits.push({ p, at: len + t });
      }
    }
    x = tx <= ty + 1e-6 ? (dx > 0 ? 368 : 32) : x + dx * dist;
    y = ty <= tx + 1e-6 ? (dy > 0 ? 490 : 83) : y + dy * dist;
    if (tx <= ty + 1e-6) dx *= -1;
    if (ty <= tx + 1e-6) dy *= -1;
    len += dist;
    points.push({ x, y, len });
  }
  return { points, hits: hits.sort((a, b) => a.at - b.at), len, travelled: 0 };
}
function leap(s) {
  s.flight = trace(s); s.chain = 0; s.left--; s.sound = 'whoosh'; s.turn = 0;
}
export function input(s, e) {
  if (e.type === 'blur' || e.type === 'cancel') { s.hold = false; s.turn = 0; return; }
  if (e.type === 'release') { s.turn = 0; return; }
  if (s.over || s.flight) return;
  if (e.type === 'down' && e.y > 517) {
    s.bank = !s.bank; s.sound = 'tap'; return;
  }
  if (e.type === 'down' && !s.hold) s.hold = { id: e.id };
  if (s.hold && e.id === s.hold.id && ['down', 'up', 'move'].includes(e.type)) {
    const valid = size(e.y - s.y, e.x - s.x) > 10;
    if (valid) s.angle = Math.atan2(e.y - s.y, e.x - s.x);
    if (e.type === 'up') { s.hold = false; if (valid) leap(s); }
  }
  if (e.type === 'key') {
    if (e.key === 'b') { s.bank = !s.bank; s.sound = 'tap'; }
    if (e.key.startsWith('arrow')) {
      s.turn = e.key === 'arrowright' || e.key === 'arrowdown' ? 1 : -1;
      s.angle += .025 * s.turn; s.since = s.t;
    }
    if (e.key === ' ' || e.key === 'enter') { s.hold = false; leap(s); }
  }
}
export function tick(s, dt) {
  if (s.over) return;
  s.sparks = s.sparks.filter(p => s.t - p.time < .42);
  if (s.trail.length && !s.flight) s.trail.shift();
  if (s.turn) s.angle += dt * s.turn * (s.t - s.since < .25 ? .52 : 1.52);
  const f = s.flight;
  if (!f) return;
  f.travelled = Math.min(f.len, f.travelled + 890 * dt);
  const i = f.travelled > f.points[1].len ? 2 : 1;
  const a = f.points[i - 1], b = f.points[i], u = (f.travelled - a.len) / (b.len - a.len || 1);
  s.x = u === 1 ? b.x : a.x + (b.x - a.x) * u;
  s.y = u === 1 ? b.y : a.y + (b.y - a.y) * u;
  s.trail.push([s.x, s.y]); if (s.trail.length > 8) s.trail.shift();
  while (f.hits.length && f.hits[0].at <= f.travelled) {
    const p = f.hits.shift().p;
    s.items.splice(s.items.indexOf(p), 1);
    s.sparks.push({ ...p, time: s.t });
    if (p.type === 'eye') { s.left--; s.sound = 'hurt'; }
    if (p.type === 'fish') { s.left++; s.sound = 'power'; s.score += 40; }
    if (p.type === 'gem') {
      s.score += ++s.chain * 100; s.peak = Math.max(s.peak, s.chain);
      s.sound = s.chain > 1 ? 'combo' : 'coin';
    }
  }
  if (f.travelled < f.len) return;
  s.flight = null;
  const target = s.items.find(p => p.type === 'gem');
  if (!target) {
    s.score += Math.max(s.left, 0) * 75;
    s.cleared++; s.star = s.cleared >= 4;
    if (s.room < 9) { s.room++; setup(s); s.trail = []; s.sound = 'clear'; return; }
    s.won = true;
  }
  if (s.won || s.left <= 0) {
    s.over = true; s.stats = [['Vaults', s.cleared], ['Longest chain', s.peak]]; return;
  }
  for (const p of s.items) if (p.type === 'eye') {
    if (p.x + p.dir * 76 > 330 || p.x + p.dir * 76 < 70) p.dir *= -1;
    if (!s.items.some(q => q.y === p.y && Math.abs(q.x - (p.x + p.dir * 76)) < 40)) p.x += p.dir * 76;
  }
  s.angle = Math.atan2(287 - s.y, 200 - s.x);
}
export function bot(s) {
  if (s.over || s.flight || s.t < (s.plan || .6)) return;
  let best = -Infinity, angle;
  for (let i = 0; i < 360; i++) {
    const a = i * Math.PI / 180;
    const n = trace(s, a).hits.reduce((v, h) => v + ({ gem: 3, fish: 1, eye: -2 })[h.p.type], 0);
    if (n > best) { angle = a; best = n; }
  }
  input(s, { type: 'down', x: s.x + Math.cos(angle) * 14, y: s.y + Math.sin(angle) * 14, id: 1 });
  input(s, { type: 'key', key: ' ' }); s.plan = s.t + 1.4;
}
export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t;
  sky(c, '#211238', '#843d61');
  box(c, 14, 60, 372, 453, 20, '#2e1a48', amber, 2);
  for (let i = 0; i < 3; i++) {
    const x = 36 + i * 113;
    box(c, x, 93, 103, 338, 50, '#130e28', '#77507c', 4);
    box(c, x + 6, 99, 91, 322, 46, '#42366a');
    if (i === 1) { glow(c, 201, 158, 86, '#faad86'); disc(c, 201, 158, 32, '#ffdba8'); }
    for (let k = 0; k < 5; k++) {
      const y = 215 + (17 * k + 70 * i) % 92;
      box(c, x + 7 + k * 18, y, 17, 393 - y, 2, '#211637');
      for (let j = 0; j < 6; j++) box(c, x + 11 + k * 18, y + j * 14 + 5, 4, 6, 0, '#d8a17355');
    }
    line(c, x + 52, 95, x + 52, 401, '#241332', 6);
    line(c, x, 185, x + 102, 185, '#241332', 6);
    box(c, x - 5, 392, 112, 14, 3, '#684066');
  }
  for (const x of [20, 380]) {
    const d = x < 200 ? 1 : -1;
    for (let k = 0; k < 4; k++) path(c, [[x, 68], [x + d * (102 - 22 * k), 68], [x + d * 8, 213], [x, 392]], k % 2 ? '#812242' : '#aa3154');
  }
  text(c, 'VAULT   ' + s.room + ' / 9', 25, 32, 16, white, 'left');
  text(c, Math.max(0, s.left) + ' LEAPS', 375, 32, 16, amber, 'right');
  const preview = s.flight || trace(s);
  if (!s.flight) {
    c.setLineDash([2, 9]); c.lineDashOffset = -t * 28;
    path(c, preview.points.map(p => [p.x, p.y]), null, s.hold ? white : mint, 3);
    c.setLineDash([]);
    for (const p of preview.points.slice(1)) disc(c, p.x, p.y, 7, ink, mint, 2);
  }
  for (const p of s.items) {
    const { x, y, type } = p;
    const color = type === 'gem' ? mint : type === 'fish' ? amber : red;
    glow(c, x, y, 40, color);
    if (preview.hits.some(h => h.p === p)) disc(c, x, y, 25 + Math.sin(t * 5), '#13072444', color, 2);
    if (type === 'gem') {
      path(c, [[x-18,y-5],[x-10,y-15],[x+10,y-15],[x+18,y-5],[x,y+16]], mint, white, 2);
      path(c, [[x-18,y-5],[x+18,y-5],[x,y+16]], '#1882ba');
      path(c, [[x-8,y-5],[x,y-15],[x+8,y-5],[x,y+16]], '#96f6ff');
      star(c, x+10, y-11, 7, white, 4);
    } else if (type === 'eye') {
      disc(c, x, y, 18, ink, red, 3); disc(c, x, y, 11, white); disc(c, x+4*p.dir, y, 7, red);
    } else {
      path(c, [[x-18,y-10],[x-18,y+10],[x-4,y]], amber); disc(c, x+4, y, 11, amber); disc(c,x+9,y-3,2,ink);
    }
  }
  if (!reduced) {
    for (const p of s.sparks) for (let i = 0; i < 8; i++) {
      const u = s.t - p.time;
      star(c, p.x + Math.cos(i * .785) * u * 125, p.y + Math.sin(i * .785) * u * 125, 6 - u * 13, p.type === 'eye' ? red : amber, 4);
    }
    s.trail.forEach(([x,y], i) => disc(c, x, y, i+4, '#ffdc8844'));
  }
  c.save(); c.translate(s.x, s.y);
  path(c, [[-17,-2],[-18,-22],[0,-10],[17,-22],[17,2]], ink, amber, 2);
  disc(c, 0, 0, 18, ink);
  for (const x of [-8,8]) { disc(c,x,-2,5,amber); line(c,x,-5,x,-1,ink,2); }
  path(c,[[-3,4],[3,4],[0,7]],'#ff87a7');
  line(c,-11,14,11,14,red,5); disc(c,0,17,4,amber); c.restore();
  box(c, 34, 529, 332, 55, 18, s.bank ? mint : amber);
  text(c, s.bank ? 'BANK   /   bounce once' : 'CLING   /   stop at wall', 200, 557, 18, ink);
}
