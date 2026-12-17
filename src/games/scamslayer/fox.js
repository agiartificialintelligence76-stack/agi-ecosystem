import { FeverMeter } from '../kit/fx.js';
import { bladeDown, bladeMove, bladeUp } from './engine.js';

export function summon(w) {
  w.fox = {
    x: w.W * 0.5, y: w.H * 0.71, side: 1, focus: 1, spirit: 0,
    route: [], queue: [], aim: null, tail: [],
    cursor: { show: false, x: w.W * 0.5, y: w.H * 0.45 }, think: 0,
    overdrive: new FeverMeter({ duration: 6.5, mult: 2, drain: 0.012 }),
    corners: 0, chains: 0, overdrives: 0,
    lastLeg: null, cornerArmed: false, bolts: [],
  };
}

const edible = (o) => o.role === 'scam' || o.role === 'power';
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

export function mark(w, id, x, y, end = false) {
  const f = w.fox;
  if (w.over || (f.aim !== null && id !== f.aim)) return;
  f.aim = id;
  const p = { x, y }, last = f.route.at(-1);
  const target = w.objs.filter((o) => !o.dead && edible(o) && dist(p, o) < o.r * 1.24)
    .sort((a, b) => dist(p, a) - dist(p, b))[0];
  // Pins follow the sticker during the dash. Empty waypoints can steer around a hazard.
  if (target && !f.route.some((q) => q.target === target)) {
    f.route.push({ x, y, target });
  } else if (!last || (!target && dist(last, p) > (end ? 12 : 60))) f.route.push(p);
}

export function dash(w) {
  const f = w.fox;
  if (!f.route.length || w.over) return;
  if (!f.queue.length) {
    f.start = w.stats.slain;
    f.lastLeg = null;
    f.cornerArmed = false;
  }
  f.queue.push(...f.route.slice(0, 50 - f.queue.length));
  f.aim = null; f.route.length = 0;
}

export function overdrive(w) {
  const f = w.fox;
  if (!f || w.over || !f.overdrive.ready) return false;
  if (!f.overdrive.trigger()) return false;
  f.overdrives++;
  f.spirit = Math.max(f.spirit, f.overdrive.duration);
  w.power.double = Math.max(w.power.double, f.overdrive.duration);
  w.events.push({ type: 'overdrive', x: f.x, y: f.y });
  return true;
}

export function hunt(w) {
  const f = w.fox;
  if (w.clock < f.think || f.queue.length) return;
  const targets = w.objs.filter((o) => edible(o) && !o.dead && o.y < w.H * 0.79 && o.x > 0 && o.x < w.W);
  if (!targets.length) return;
  if (f.overdrive.ready && targets.length >= 2) overdrive(w);
  if (!f.aim) f.wait = w.clock + 0.23;
  for (const t of targets) mark(w, 'fox', t.x, t.y);
  if (w.clock >= f.wait) { dash(w); f.think = w.clock + 0.18; }
}

export function stalk(w, dt) {
  const f = w.fox;
  f.spirit = Math.max(0, f.spirit - dt);
  if (f.overdrive.step(dt) === 'end') w.events.push({ type: 'overdrive-end' });
  f.focus = Math.max(0, Math.min(1, f.focus + dt * (f.aim !== null ? -0.68 : 0.54)));
  for (const p of f.tail) p.t -= dt;
  f.tail = f.tail.filter((p) => p.t > 0);
  for (const b of f.bolts) b.t -= dt;
  f.bolts = f.bolts.filter((b) => b.t > 0);
  if (!f.queue.length || w.hitstop || w.over) return;
  if (!w.blades.has('fox')) bladeDown(w, 'fox', f.x, f.y, w.clock * 1000);
  let budget = dt * Math.max(3600, w.W * 3.3);
  while (budget > 0 && f.queue.length && !w.over) {
    const pin = f.queue[0], p = pin.target && !pin.target.dead ? pin.target : pin;
    const x = Math.min(w.W, Math.max(0, p.x)), y = Math.min(w.H, Math.max(0, p.y));
    const dx = x - f.x, dy = y - f.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const ux = dx / d, uy = dy / d;
      if (f.lastLeg && f.lastLeg.x * ux + f.lastLeg.y * uy < 0.72) f.cornerArmed = true;
      f.curLeg = { x: ux, y: uy };
    }
    f.tail.push({ x: f.x, y: f.y, t: f.overdrive.active ? 0.24 : 0.16, hot: f.overdrive.active });
    if (Math.abs(dx) > 1) f.side = Math.sign(dx);
    const a = Math.min(1, budget / Math.max(d, 0.00001));
    f.x += dx * a; f.y += dy * a;
    const beforeSlain = w.stats.slain;
    bladeMove(w, 'fox', f.x, f.y, (w.clock + dt) * 1000);
    const cutNow = w.stats.slain - beforeSlain;
    if (cutNow > 0) {
      f.overdrive.charge(0.08 * cutNow, { auto: false });
      if (f.cornerArmed) {
        f.cornerArmed = false;
        f.corners++;
        const mult = w.power.double > 0 || f.overdrive.active ? 2 : 1;
        const pts = 35 * mult;
        w.score += pts;
        f.overdrive.charge(0.18, { auto: false });
        w.events.push({ type: 'corner', x: f.x, y: f.y, pts });
      }
    }
    budget -= d;
    if (a === 1) {
      if (f.curLeg) f.lastLeg = f.curLeg;
      f.queue.shift();
    }
  }
  if (!f.queue.length) {
    bladeUp(w, 'fox');
    f.lastLeg = null;
    f.cornerArmed = false;
    const dashSlain = w.stats.slain - f.start;
    if (!w.over && dashSlain >= 3) {
      f.spirit = Math.max(f.spirit, 4);
      w.power.double = Math.max(w.power.double, 4);
      w.festivals++;
      const wasReady = f.overdrive.ready;
      f.overdrive.charge(0.34 + 0.06 * Math.max(0, dashSlain - 3), { auto: false });
      w.events.push({ type: 'foxfire', count: dashSlain });
      if (wasReady && f.overdrive.ready) overdrive(w);
    }
  }
}
