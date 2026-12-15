// A floor becomes a ceiling when polarity changes. Open shafts are dangerous
// in both directions. The player always has direct control of horizontal motion.
import { roll, clamp, path, box, line, disc, text, sky, glow, star } from '../kit/ink.js';

export const info = {
  title: 'Ceiling Run', genre: 'Platformer', line: 'Flip gravity to escape a floating prison', tags: ['action', 'arcade'],
  goal: 'Clear two blocks without losing a shield', hint: 'Move sideways. Flip gravity to climb a gap.',
  steps: [
    ['Break out', 'Flip gravity and walk along the ceiling. Fly through gaps to reach the green airlock in each of six prison blocks.'],
    ['Switch lanes', 'Cross each red sentry on the opposite surface. Flip back towards the ceiling after passing it. Avoid dropping back down a shaft.'],
    ['Steal data', 'Collect gold chips along the way. Lose all shields or run out of oxygen and the escape ends.'],
  ],
  keys: [['Left / Right', 'Hold to run'], ['Space / Up', 'Flip gravity']],
  touch: [['Hold ◀ / ▶', 'Run'], ['Flip or tap above', 'Reverse gravity']],
  win: 'there was no rule about leaving through the ceiling.', lose: 'good news. the floor still likes you.',
  accent: '#68f6d9', bg: '#081d2c',
};

const base = i => 507 - i * 94;
const span = d => d > 0 ? [13, 272] : [128, 387];
const lane = s => clamp(Math.floor((base(0) - s.y) / 94), 0, 4);
const sentryX = (s, i) => 200 + Math.sin(2.3 * s.t + i) * Math.min(11, s.level * 2);
const guardAt = (i, side) => base(i) - (side === 1 ? 20 : 74);

function block(s) {
  s.level++;
  s.x = 200; s.y = base(0) - 17;
  s.g = 1;
  s.gaps = [];
  s.started = false;
  s.held = {};
  s.oxy = 29 - s.level;
  s.patrols = [];
  const first = roll(s) < .5 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    s.gaps.push(i % 2 ? -first : first);
    if (i === 0) continue;
    const side = s.level === 1 ? (i === 2 ? -1 : 1) : roll(s) < .5 ? 1 : -1;
    s.patrols.push({ i, side, collected: false });
  }
  s.spawnHP = s.hp;
}

export function create(seed) {
  const s = { seed, t: 0, score: 0, hp: 4, level: 0, chips: 0, clean: 0, shield: 0, wait: 0 };
  block(s);
  return s;
}

export function input(s, e) {
  if (e.type === 'blur') { s.held = {}; return; }
  if (s.wait || s.over) return;
  const id = e.type === 'key' || e.type === 'release' ? e.key : e.id;
  if (['up', 'release', 'cancel'].includes(e.type)) { delete s.held[id]; return; }
  let flip = false;
  if (e.type === 'key') {
    flip = ['arrowup', ' ', 'w'].includes(e.key);
    if (['arrowleft', 'a'].includes(e.key)) s.held[id] = -1;
    if (['arrowright', 'd'].includes(e.key)) s.held[id] = 1;
  } else if (e.type === 'down') {
    flip = e.y < 522 || (e.x >= 121 && e.x < 279);
    if (!flip) s.held[id] = Math.sign(e.x - 200);
  } else if (e.type === 'move' && s.held[id] && Math.abs(e.x - 200) > 80) {
    s.held[id] = Math.sign(e.x - 200);
  }
  if (flip) {
    s.g *= -1; s.sound = 'whoosh'; s.pitch = s.g === 1 ? .8 : 1.3;
  }
  if (flip || s.held[id]) s.started = true;
}

function finish(s, won) {
  s.over = true; s.won = won;
  s.stats = [['Blocks escaped', s.level - Number(!won)], ['Data chips', s.chips]];
}

export function tick(s, dt) {
  if (s.over || !s.started) return;
  if (s.wait) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait === 0) {
      if (s.level === 6) finish(s, true);
      else block(s);
    }
    return;
  }
  s.oxy -= dt;
  s.shield = Math.max(0, s.shield - dt);
  const dx = Math.sign(Object.values(s.held).reduce((n, d) => n + d, 0));
  const x = clamp(s.x + dx * dt * 163, 27, 373);
  let y = clamp(s.y + s.g * 291 * dt, base(5) + 17, base(0) - 17);
  for (let i = 0; i < 4; i++) {
    const h = base(i + 1);
    const wall = s.gaps[i] * (x - 200) < 85;
    if (!wall) continue;
    if (Math.abs(s.y - h) < 17) continue;
    if (s.g === -1 && s.y >= h + 17) y = Math.max(y, h + 17);
    if (s.g === 1 && s.y <= h - 17) y = Math.min(y, h - 17);
  }
  if (!s.gaps.some((d, i) => d * (x - 200) < 85 && Math.abs(s.y - base(i + 1)) < 17)) s.x = x;
  s.y = y;
  if (dx) s.face = dx;
  for (const p of s.patrols) {
    if (!s.shield && Math.hypot(s.x - sentryX(s, p.i), y - guardAt(p.i, p.side)) < 26) {
      s.hp--; s.shield = 1.2; s.sound = 'hurt';
    }
    if (!p.collected && Math.hypot(s.x - 200, y - guardAt(p.i, -p.side)) < 24) {
      p.collected = true; s.score += 80; s.chips++; s.sound = 'coin';
    }
  }
  if (!s.hp || s.oxy <= 0) { finish(s, false); return; }
  if (Math.abs(s.x - 200) < 24 && lane(s) === 4) {
    s.score += 100 + Math.ceil(s.oxy) * 10;
    s.wait = 1;
    s.sound = 'levelup';
    if (s.hp === s.spawnHP && ++s.clean >= 2) s.star = true;
  }
}

export function bot(s) {
  if (s.wait || s.over) return;
  const i = lane(s);
  const d = s.gaps[i] || -s.gaps[3];
  const x = (s.x - 200) * d;
  const p = s.patrols[i - 1];
  const side = p && x >= -72 && x < 46 ? -p.side : -1;
  if (s.g !== side) input(s, { type: 'key', key: ' ' });
  if (!s.held[d < 0 ? 'arrowleft' : 'arrowright']) {
    input(s, { type: 'release', key: d > 0 ? 'arrowleft' : 'arrowright' });
    input(s, { type: 'key', key: d < 0 ? 'arrowleft' : 'arrowright' });
  }
}

const mint = '#68f6d9', ink = '#071721', gold = '#ffcf5b';
export function draw(c, s, reduced) {
  sky(c, '#20244a', '#09202d');
  const t = reduced ? 0 : s.t;
  glow(c, 180, 90, 210, '#394285');
  for (let i = 0; i < 75; i++) disc(c, (53 * i) % 399, (i * i * 11) % 511, i % 3 * .55, '#d3dffa90');
  disc(c, 58, 95, 38, '#91cde8');
  disc(c, 72, 83, 38, '#343873');
  for (let i = 0; i < 17; i++) {
    const top = 240 + 89 * Math.sin(i * 8);
    box(c, i * 26, top, 24, 530 - top, 2, '#122033');
    for (let j = 0; j < 8; j++)
      line(c, i * 26 + 5, top + 16 * j + 8, i * 26 + 14, top + 16 * j + 8, '#2f4858', 4);
  }
  box(c, 0, 0, 400, 37, 0, ink);
  text(c, 'BLOCK ' + s.level + '/6', 17, 20, 15, '#eeeafa', 'left');
  text(c, 'O₂  ' + Math.ceil(s.oxy) + 's', 201, 20, 15, s.oxy > 7 ? mint : gold);
  for (let i = 0; i < 4; i++) box(c, 308 + 20 * i, 12, 15, 15, 4, s.hp > i ? mint : '#204551');
  for (const x of [0, 387]) box(c, x, 32, 13, 479, 1, ink);
  for (let i = 0; i < 6; i++) {
    const y = base(i), gap = s.gaps[i - 1];
    const [a, b] = gap ? span(gap) : [0, 400];
    box(c, a, y - 5, b - a, 11, 3, '#13102b', '#58859d');
    line(c, a + 2, y - 4, b - 2, y - 4, mint, 2);
    for (let x = a + 6; x < b - 8; x += 14) line(c, x, y + 3, x + 5, y - 1, '#3f526c', 3);
    if (gap) {
      const x = 200 + 135 * gap;
      for (let k = 0; k < 2; k++) {
        const h = y + 4 - 10 * k + 3 * Math.sin(t * 4);
        path(c, [[x - 10, h + 4], [x, h - 2], [x + 10, h + 4]], null, mint, 3);
      }
    }
  }
  glow(c, 200, 84, 60, '#29ce96');
  box(c, 174, 47, 52, 74, 8, '#165558', mint, 2);
  text(c, 'EXIT', 200, 84, 17, mint);
  for (const p of s.patrols) {
    const x = sentryX(s, p.i), y = guardAt(p.i, p.side);
    glow(c, x, y, 35, '#ef1847');
    box(c, x - 18, y - 12, 36, 24, 6, '#d1214a', '#ffab98', 2);
    box(c, x - 14, y - 7, 28, 14, 6, '#390d27');
    disc(c, x + 7 * Math.cos(t * 5), y, 5, '#ffedde');
    if (!p.collected) {
      const h = guardAt(p.i, -p.side);
      glow(c, 200, h, 26, '#d18c2d');
      box(c, 190, h - 10, 20, 20, 4, gold);
      star(c, 200, h, 8, '#8d551c', 4, t);
    }
  }
  c.save(); c.translate(s.x, s.y); c.scale(s.face || 1, s.g);
  if (s.shield) disc(c, 0, 0, 22, '#ff455866', '#ff8995', 2);
  line(c, -10, 5, -24, 4 * Math.sin(t * 17), gold, 4);
  box(c, -13, -12, 26, 24, 8, '#effefb', ink, 1);
  box(c, -5, -9, 17, 12, 4, '#0a1734');
  line(c, 6, -5, 6, -2, mint, 3);
  c.restore();
  for (let i = -1; i <= 1; i++) {
    const x = 200 + i * 140;
    box(c, x - 53, 529, 106, 59, 15, i ? '#25475c' : mint, i ? '#6993aa' : ink, 2);
    if (i) path(c, [[x + 12 * i, 559], [x - 10 * i, 546], [x - 10 * i, 572]], '#f8faff');
    else text(c, s.g > 0 ? 'FLIP ↑' : 'FLIP ↓', x, 559, 19, ink);
  }
  if (s.wait || !s.started) {
    box(c, 85, 279, 230, 47, 15, ink, mint, 2);
    text(c, s.wait ? 'BLOCK CLEARED!' : 'Flip up, then run ' + (s.gaps[0] > 0 ? 'right' : 'left'), 200, 302, 17, mint);
  }
}
