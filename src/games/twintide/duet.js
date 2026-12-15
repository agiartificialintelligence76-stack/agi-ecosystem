import { DAILY } from './rules.js';

export const arc = a => Math.atan2(Math.sin(a), Math.cos(a));

function cue(s) {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0;
  const n = s.gates + 1;
  const swing = n <= 2 ? -1.18 : ((s.rng % 11) + 2) * Math.PI / 7;
  const duration = Math.max(94, 209 - 3 * n) + (n === 1 ? 72 : 0);
  const drift = n % 3 === 0 ? (s.rng & 256 ? .88 : -.88) : 0;
  s.row = { tick: s.tick + duration, duration, angle: s.target + swing, drift, gold: n % 4 === 0 };
  s.target = s.row.angle;
}

export function duet({ mode = 'endless', seed = 1, day = '' } = {}) {
  const s = { duet:true, mode, seed, day, rng:seed, angle:0, aim:0, target:0, tick:0,
    gates:0, pairs:0, streak:0, hearts:3, best:0, score:0, suns:0, lanterns:0,
    lit:-100, ward:false, won:false, over:false, trail:[], splash:null };
  cue(s);
  return s;
}

export const phase = s => (s.row.tick - s.tick) / s.row.duration;
export const bloom = s => s.target - phase(s) * s.row.drift;
export const margin = s => s.row.gold ? .43 : .36;

export function swim(s, dir = 0, auto = false) {
  if (s.over) return null;
  s.tick++;
  if (auto) s.aim = bloom(s) + Math.sin(phase(s)*Math.PI)*.28;
  else if (dir) s.aim = s.angle + dir * .044;
  const diff = arc(s.aim - s.angle);
  s.angle += Math.sign(diff) * Math.min(.058, Math.abs(diff));
  if (s.tick % 2 === 0) {
    s.trail.unshift(s.angle);
    if (s.trail.length > 26) s.trail.pop();
  }
  if (s.tick !== s.row.tick) return null;
  const { row } = s;
  const error = Math.abs(arc(s.angle - s.target));
  const caught = error <= margin(s), perfect = error < .122;
  const saved = !caught && s.ward, hit = !caught && !saved;
  const heal = caught && row.gold && s.hearts < 3;
  const points = caught ? (perfect ? 200 : 100) + 25 * Math.min(8,s.streak) + (row.gold ? 150 : 0) : 0;
  s.gates++;
  if (caught) {
    s.pairs++;
    s.streak++;
    s.best = Math.max(s.streak,s.best);
    s.score += points;
    if (row.gold) s.suns++;
    if (heal) s.hearts++;
    if (perfect && !s.ward) { s.ward = true; s.lanterns++; s.lit = s.tick; }
  } else {
    if (hit) s.hearts--;
    s.ward = false;
    s.streak = 0;
  }
  s.won = s.mode === 'daily' && s.gates === DAILY && s.hearts > 0;
  s.over = s.won || s.hearts === 0;
  s.splash = { row, caught, saved, hit, heal, perfect, points };
  if (!s.over) cue(s);
  return s.splash;
}
