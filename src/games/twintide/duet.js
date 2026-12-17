import { DAILY } from './rules.js';
import { gradeOf } from '../kit/fx.js';

export const arc = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ECLIPSE_PAIRS = 5;

function spawnEddy(s) {
  if (s.gates < 2 || s.row.gold || s.eddies.length >= 3) return;
  const off = ((s.rng >>> 8) % 5 + 2) * (Math.PI / 6) * ((s.rng & 512) ? 1 : -1);
  s.eddies.push({
    angle: arc(s.target + off),
    speed: ((s.rng & 1024) ? 1 : -1) * (.0045 + (s.gates % 4) * .001),
    r: 135,
  });
}

function cue(s) {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0;
  const n = s.gates + 1;
  const swing = n <= 2 ? -1.18 : ((s.rng % 11) + 2) * Math.PI / 7;
  const duration = Math.max(94, 209 - 3 * n) + (n === 1 ? 72 : 0);
  const drift = n % 3 === 0 ? (s.rng & 256 ? .88 : -.88) : 0;
  s.row = { tick: s.tick + duration, duration, angle: s.target + swing, drift, gold: n % 4 === 0 };
  s.target = s.row.angle;
  spawnEddy(s);
}

export function duet({ mode = 'endless', seed = 1, day = '' } = {}) {
  const s = {
    duet:true, mode, seed, day, rng:seed, angle:0, aim:0, target:0, tick:0,
    gates:0, pairs:0, streak:0, hearts:3, best:0, score:0, suns:0, lanterns:0,
    lit:-100, ward:false, won:false, over:false, trail:[], splash:null,
    eclipseCharge:0, eclipsePairs:0, eclipses:0, eclipseWaveAt:-999,
    clearedEddies:0, eddies:[], turnRipples:[], swapped:false,
  };
  cue(s);
  return s;
}

export const phase = s => (s.row.tick - s.tick) / s.row.duration;
export const bloom = s => s.target - phase(s) * s.row.drift;
export const margin = s => s.row.gold ? .43 : .36;
export const eclipseRatio = s => (s.eclipsePairs > 0 ? Math.min(1, s.eclipsePairs / ECLIPSE_PAIRS) : Math.min(1, s.eclipseCharge || 0));
export function waltzRank(s) {
  const tiers = s.mode === 'daily' ? [4500, 9000, 14500, 21000] : [2500, 6000, 11000, 18000];
  return gradeOf(s.score || 0, tiers);
}
export function swapKoi(s) {
  s.aim += Math.PI;
  s.swapped = true;
  if (s.turnRipples) {
    s.turnRipples.push({ angle: s.angle, tick: s.tick, swap: true });
    if (s.turnRipples.length > 10) s.turnRipples.shift();
  }
}

export function swim(s, dir = 0, auto = false) {
  if (s.over) return null;
  s.tick++;
  if (auto) s.aim = bloom(s) + Math.sin(phase(s)*Math.PI)*.28;
  else if (dir) s.aim = s.angle + dir * .044;
  const diff = arc(s.aim - s.angle);
  const stepAng = Math.sign(diff) * Math.min(.058, Math.abs(diff));
  s.angle += stepAng;
  if (Math.abs(stepAng) > .042 && s.tick % 10 === 0) {
    s.turnRipples.push({ angle: s.angle, tick: s.tick, swap: false });
    if (s.turnRipples.length > 10) s.turnRipples.shift();
  }
  for (const eddy of s.eddies) eddy.angle = arc(eddy.angle + eddy.speed);
  if (s.tick % 2 === 0) {
    s.trail.unshift(s.angle);
    if (s.trail.length > 28) s.trail.pop();
  }
  if (s.tick !== s.row.tick) return null;
  const { row } = s;
  const error = Math.abs(arc(s.angle - s.target));
  const caught = error <= margin(s), perfect = error < .122;
  const saved = !caught && s.ward, hit = !caught && !saved;
  const heal = caught && row.gold && s.hearts < 3;
  const wasEclipse = s.eclipsePairs > 0;
  let eclipseTriggered = false, cleared = 0;
  const basePoints = caught ? (perfect ? 200 : 100) + 25 * Math.min(8,s.streak) + (row.gold ? 150 : 0) : 0;
  s.gates++;
  if (caught) {
    s.pairs++;
    s.streak++;
    s.best = Math.max(s.streak,s.best);
    if (row.gold) s.suns++;
    if (heal) s.hearts++;
    if (perfect && !s.ward) { s.ward = true; s.lanterns++; s.lit = s.tick; }
    if (wasEclipse) {
      s.eclipsePairs = Math.max(0, s.eclipsePairs - 1);
      if (perfect || row.gold) s.eclipsePairs = Math.min(ECLIPSE_PAIRS, s.eclipsePairs + 1);
      if (s.eddies.length) {
        cleared = s.eddies.length;
        s.clearedEddies += cleared;
        s.eddies.length = 0;
        s.eclipseWaveAt = s.tick;
      }
    } else {
      const gain = (perfect ? .32 : .24) + (row.gold ? .12 : 0) + (s.swapped ? .08 : 0);
      s.eclipseCharge = Math.min(1, s.eclipseCharge + gain);
      if (s.eclipseCharge >= 1) {
        s.eclipseCharge = 0;
        s.eclipsePairs = ECLIPSE_PAIRS;
        s.eclipses++;
        s.eclipseWaveAt = s.tick;
        eclipseTriggered = true;
        cleared = s.eddies.length;
        s.clearedEddies += cleared;
        s.eddies.length = 0;
      }
    }
    s.swapped = false;
  } else {
    if (hit) s.hearts--;
    s.ward = false;
    s.streak = 0;
    s.eclipseCharge = 0;
    s.eclipsePairs = 0;
    s.swapped = false;
  }
  const eclipseActive = wasEclipse || eclipseTriggered;
  const mult = eclipseActive ? 2 : 1;
  const clearBonus = cleared * 120;
  const points = caught ? basePoints * mult + clearBonus : 0;
  if (caught) s.score += points;
  s.won = s.mode === 'daily' && s.gates === DAILY && s.hearts > 0;
  s.over = s.won || s.hearts === 0;
  s.splash = { row, caught, saved, hit, heal, perfect, points, mult, eclipse: eclipseActive, eclipseTriggered, cleared };
  if (!s.over) cue(s);
  return s.splash;
}
