// The offsets are in eighth notes. Left-to-right gears form a triangular
// matrix, so each scramble has a constructive solution within the budget.
import { roll, box, disc, line, star, text, sky, glow, path } from '../kit/ink.js';

export const info = {
  title: 'Vinyl Bloom', genre: 'Music puzzle', line: 'Turn linked records to remix a heartbeat', tags: ['puzzle', 'chill'],
  goal: 'Release four records in one set', hint: 'Turn each track to fill its white halos',
  steps: [
    ['Mix live', 'Turn a record one notch with its arrows. Match the colored notes to the white halos before you run out of moves.'],
    ['Watch the gears', 'A link spins the next record too. Start with the outside Bass ring, then Chime, then Keys.'],
    ['Go platinum', 'Finish all seven tracks. Unused moves turn into encore points.'],
  ],
  keys: [['1 / 2 / 3', 'Choose Bass, Chime, Keys'], ['Left / Right', 'Turn by one beat']],
  touch: [['Tap − or +', 'Turn one track'], ['Drag', 'Scratch a ring']],
  win: 'your heartbeat just went platinum.', lose: 'i kept the outtakes. they have range.',
  accent: '#ff87bd', bg: '#1a092a',
};

const colors = ['#ff789f', '#67f5ed', '#ffe169'];
const labels = ['BASS', 'CHIME', 'KEYS'];
const radii = [157, 109, 61];
const tau = Math.PI * 2, step = tau / 8;
const wrap = n => (n + 8) % 8;
const angle = (x, y) => Math.atan2(y - 234, x - 200);
const position = (a, r) => [200 + r * Math.sin(a), 234 - r * Math.cos(a)];

function record(s) {
  s.song++;
  s.notes = [0, 1, 2].map((_, i) => {
    const r = Math.floor(roll(s) * 8);
    return [0, i + 1, 5 + (i % 2)].map(d => wrap(r + d));
  });
  s.link = [s.song > 1 ? (s.song >= 4 ? 1 : -1) : 0, s.song >= 3 ? (s.song === 6 ? 2 : -1) : 0, 0];
  s.offset = [0, 0, 0];
  s.moves = s.song === 1 ? 6 : s.song < 5 ? 4 : 2;
  for (let i = 0; i < 3; i++) {
    const amount = (1 + Math.floor(roll(s) * Math.min(4, s.song))) * (roll(s) < .5 ? -1 : 1);
    rotate(s, i, amount);
    s.moves += Math.abs(amount);
  }
  s.focus = 0;
  s.tween = [0, 0, 0];
  s.hint = s.song === 1 ? info.hint : 'Gears move the next ring too · start with Bass';
}

function rotate(s, i, d) {
  s.offset[i] = wrap(s.offset[i] + d);
  if (s.link[i]) s.offset[i + 1] = wrap(s.offset[i + 1] + d * s.link[i]);
}

export function create(seed) {
  const s = { seed, score: 0, t: 0, song: 0, released: 0, phase: 0, beat: -1, delay: 0 };
  record(s);
  return s;
}

function scratch(s, i, d) {
  s.focus = i;
  rotate(s, i, d);
  s.tween[i] -= d;
  if (s.link[i]) s.tween[i + 1] -= d * s.link[i];
  s.moves--;
  s.sound = 'tick';
  if (s.offset.every(n => !n)) {
    s.score += 100 * s.song + 25 * s.moves;
    if (++s.released === 4) s.star = true;
    s.delay = 1.55;
    s.drag = null;
    s.sound = 'combo';
  } else if (!s.moves) {
    s.over = true;
    s.stats = [['Records released', s.released]];
  }
}

export function input(s, e) {
  if (s.delay || s.over) return;
  if (e.type === 'key') {
    if (['1', '2', '3'].includes(e.key)) s.focus = Number(e.key) - 1;
    if (e.key === 'arrowleft' || e.key === 'arrowright') scratch(s, s.focus, e.key === 'arrowleft' ? -1 : 1);
  } else if (e.type === 'down' && !s.drag) {
    if (e.y >= 446 && e.y < 594) {
      const i = Math.floor(e.x / (400 / 3));
      if (i < 3) scratch(s, i, e.x - i * 400 / 3 < 66 ? -1 : 1);
      return;
    }
    const i = radii.findIndex(r => Math.abs(r - Math.hypot(e.x - 200, e.y - 234)) <= 24);
    if (i < 0) return;
    s.focus = i;
    s.drag = { id: e.id, a: angle(e.x, e.y), i };
  } else if (e.type === 'blur' || (s.drag && s.drag.id === e.id && ['up', 'cancel'].includes(e.type))) s.drag = null;
  else if (e.type === 'move' && s.drag?.id === e.id && s.drag) {
    const a = angle(e.x, e.y), delta = a - s.drag.a;
    const d = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(d) > step * .62) {
      s.drag.a += Math.sign(d) * step;
      scratch(s, s.drag.i, Math.sign(d));
    }
  }
}

function play(s) {
  const root = [98, 110, 123.47, 130.81][(s.song - 1) % 4];
  const chord = [1, 1.25, 1.5, 2, 1.875, 1.5, 1.25, 1.5][s.beat];
  const sounding = s.notes.map((row, i) => row.includes(wrap(s.beat - s.offset[i])));
  s.tone = [{ freq: s.beat % 2 ? 2200 : 155, slide: s.beat % 2 ? 1100 : 44, dur: .12, vol: .06 }];
  if (sounding[0]) s.tone.push({ freq: root, slide: root * .86, type: 'triangle', dur: .29, vol: .28 });
  if (sounding[1]) s.tone.push({ freq: root * chord * 4, dur: .35, vol: .12 });
  if (sounding[2]) s.tone.push({ freq: root * chord * 2, type: 'triangle', dur: .27, vol: .18 });
}

export function tick(s, dt) {
  if (s.over) return;
  s.tween = s.tween.map(v => v * Math.exp(-dt * 18));
  s.phase += dt * (3.7 + s.song * .15);
  if (s.phase >= 1 || s.beat < 0) {
    s.phase %= 1;
    s.beat = wrap(s.beat + 1);
    play(s);
  }
  if (s.delay > 0 && (s.delay = Math.max(0, s.delay - dt)) === 0) {
    if (s.song === 7) {
      s.over = s.won = true;
      s.stats = [['Records released', s.released]];
    } else record(s);
  }
}

export function bot(s) {
  if (s.delay || s.t < (s.next || .7)) return;
  s.next = s.t + .6;
  const i = s.offset.findIndex(Boolean);
  if (i >= 0) {
    input(s, { type: 'key', key: String(i + 1) });
    input(s, { type: 'key', key: s.offset[i] > 4 ? 'arrowright' : 'arrowleft' });
  }
}

export function draw(c, s, reduced) {
  sky(c, '#281333', '#140e2b');
  glow(c, 52, 170, 290, '#732663');
  glow(c, 375, 336, 175, '#353787');
  const pulse = reduced ? .3 : 1 - s.phase;
  for (let i = 0; i < 34; i++) {
    const h = (Math.sin(i * 2.4 + (reduced ? 0 : s.t * 3)) + 1.4) * 26;
    line(c, i * 12, 234 - h, i * 12, 234 + h, '#ff99cd55', 5);
  }
  text(c, 'SIDE  0' + s.song + ' / 07', 17, 25, 15, '#fff5fa', 'left');
  text(c, s.moves + ' MOVES', 382, 25, 15, s.moves <= 2 ? colors[0] : '#fff5fa', 'right');
  disc(c, 200, 239, 186, '#10081c', '#10081c', 2);
  disc(c, 200, 234, 185, '#131027', '#e2bfed', 3);
  for (let i = 0; i < 68; i++) disc(c, 200, 234, 28 + i * 2.2, null, '#69538155', .85);
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * step;
    line(c, ...position(a, 37), ...position(a, 181), '#8e78a854');
  }
  const playhead = (s.beat + s.phase) * step;
  if (!reduced) {
    c.beginPath(); c.moveTo(200, 234); c.arc(200, 234, 181, playhead - step * 2.8, playhead - step * 2);
    c.fillStyle = '#ffeffc24'; c.fill();
    line(c, 200, 234, ...position(playhead, 181), '#fce8ffb0');
  }
  for (let i = 0; i < 3; i++) {
    const r = radii[i], color = colors[i], ok = !s.offset[i];
    disc(c, 200, 234, r, null, color + (s.focus === i ? '40' : '1c'), 37);
    disc(c, 200, 234, r + 19, null, color + '95', 1);
    for (const n of s.notes[i]) {
      const p = position(n * step, r);
      disc(c, ...p, 17, '#120c20', ok ? color : '#fffcfe', 2.6);
    }
    for (const n of s.notes[i]) {
      const real = wrap(n + s.offset[i]);
      const [x, y] = position((real + (reduced ? 0 : s.tween[i])) * step, r);
      if (s.beat === real) glow(c, x, y, 19 + 20 * pulse, color);
      disc(c, x, y, 12, color);
      if (i === 0) disc(c, x, y, 4.5, '#391332');
      else if (i === 1) star(c, x, y, 8, '#11213b', 4);
      else box(c, x - 5, y - 5, 10, 10, 1, '#1f1635');
      disc(c, x - 5, y - 7, 2.2, '#ffffffc0');
    }
  }
  disc(c, 200, 234, 36, '#ff6d9b', '#ffbfd8', 2);
  c.save(); c.translate(200, 234); c.scale(1 + .18 * pulse, 1 + .18 * pulse);
  disc(c, -8, -5, 10, '#fff3e1'); disc(c, 8, -5, 10, '#fff3e1');
  path(c, [[-17, 0], [17, 0], [0, 17]], '#fff3e1'); c.restore();
  if (s.delay) {
    box(c, 84, 207, 232, 54, 25, '#fff2e8', '#1a1229', 3);
    text(c, 'RECORD RELEASED!', 200, 234, 18, '#241128');
  }
  for (let i = 0; i < 3; i++) {
    const x = 67 + i * 133, color = colors[i];
    box(c, x - 60, 447, 120, 136, 17, '#160f25', s.focus === i ? color : '#624265', 2);
    text(c, (i + 1) + '  ' + labels[i], x, 470, 15, color);
    for (const dir of [-1, 1]) {
      const mid = x + dir * 28;
      box(c, mid - 25, 488, 50, 52, 11, color);
      text(c, dir === 1 ? '+' : '−', mid, 512, 31, '#1c1024');
    }
    const link = s.link[i];
    text(c, link ? '→ ' + labels[i + 1] + ' ' + (link > 0 ? '+' : '') + link : 'SOLO', x, 561, 13, '#e5d1ee');
  }
}
