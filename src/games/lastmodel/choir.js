// Possess one of three families of hostile bodies. Attune to all three
// before the last possession expires and the three voices perform together.
// Chaining possession leaps triggers Phantom Reflex (cooldown refund + Choir Harmony 1x..4x),
// and full Choir Resonance unleashes Requiem Nova!
import { FeverMeter } from '../kit/fx.js';

export const voices = [
  { name: 'Arc', color: '#ffe15b' },
  { name: 'Frost', color: '#70fff1' },
  { name: 'Bloom', color: '#ff71b3' },
];
export const family = (e) => e.kind % 3;

export function chorus() {
  return {
    host: -1, cool: 0, left: 0, cd: 0, mask: 0, links: 0, choirs: 0,
    notes: [], trails: [], request: null, delay: 0.7,
    harmony: 1, reflex: 0, reflexes: 0,
    resonance: new FeverMeter({ duration: 6.0, mult: 2, drain: 0.01 }),
    novas: 0, novaRings: [], tethers: [],
  };
}

export function canTake(P, e) {
  if (e.dead || e.boss || e.kind >= 6 || e.hidden || e.elite) return false;
  const d = Math.hypot(e.x - P.x, e.y - P.y);
  return d <= 156;
}

export function seize(sim, point = null) {
  const s = sim.chorus;
  if (!s || sim.choosing || sim.winPause || sim.player.dead || s.cool > 0) return;
  s.request = point || {};
}

export function target(sim, point) {
  const s = sim.chorus, p = sim.player;
  let best = null, metric = Infinity;
  for (let i = 0; i < sim.en; i++) {
    const e = sim.E[i];
    if (!canTake(p, e)) continue;
    const metricHere = point.x != null
      ? Math.hypot(point.x - e.x, point.y - e.y)
      : Math.hypot(e.x - p.x, e.y - p.y) + (s.mask & (1 << family(e)) ? 180 : 0);
    if (metricHere < metric) { best = e; metric = metricHere; }
  }
  return best;
}

export function requiemNova(sim, hurt, onSpecial = null) {
  const f = sim.chorus, p = sim.player;
  if (!f || !f.resonance.ready) return false;
  if (!f.resonance.trigger()) return false;
  f.novas++;
  const maxR = 220;
  f.novaRings.push({ x: p.x, y: p.y - 6, r: 12, maxR, t: 0, life: 0.75 });
  const styleBonus = 500 * f.harmony;
  sim.bonus = (sim.bonus || 0) + styleBonus;
  let hitCount = 0;
  const dmg = (28 + 5 * p.level) * f.harmony;
  for (let i = 0; i < sim.en; i++) {
    const e = sim.E[i];
    if (e.dead || e.hidden) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d <= maxR) {
      if (!e.boss) e.stun = Math.max(e.stun, 1.8);
      hurt(e, dmg, -1, dx / d, dy / d, 210);
      hitCount++;
    }
  }
  onSpecial?.('requiem', p.x, p.y, f.harmony, hitCount);
  return true;
}

export function conduct(sim, dt, hurt, kill, report, onSpecial = null) {
  const f = sim.chorus, p = sim.player;
  f.trails = f.trails.filter((a) => (a.t -= dt) > 0);
  f.notes = f.notes.filter((a) => (a.t -= dt) > 0);
  f.tethers = f.tethers.filter((a) => (a.t -= dt) > 0);
  for (let i = f.novaRings.length - 1; i >= 0; i--) {
    const nr = f.novaRings[i];
    nr.t += dt;
    nr.r = nr.maxR * Math.min(1, nr.t / nr.life);
    if (nr.t >= nr.life) f.novaRings.splice(i, 1);
  }
  f.cool = Math.max(0, f.cool - dt);
  f.left = Math.max(0, f.left - dt);
  f.reflex = Math.max(0, f.reflex - dt);
  f.resonance.step(dt);
  if (!f.left) {
    f.mask = 0; f.host = -1; f.harmony = 1;
  }
  if (sim.auto && (f.delay -= dt) <= 0) {
    f.request = {}; f.delay = 1.84;
  }
  if (f.request && !f.cool) {
    const body = target(sim, f.request);
    if (body) {
      const voice = family(body);
      const fromX = p.x, fromY = p.y;
      const trail = { x: fromX, y: fromY, tx: body.x, ty: body.y, id: voice, t: 0.36 };
      f.trails.push(trail);
      f.tethers.push({ x: fromX, y: fromY, tx: body.x, ty: body.y, id: voice, t: 1.0, max: 1.0 });
      if (f.mask === 7) f.mask = 0;
      f.mask |= 1 << voice;
      f.host = voice;
      f.links++;
      // Phantom Reflex chain-leap: cooldown refund + Choir Harmony escalation (1x -> 4x)
      const isReflex = f.reflex > 0;
      if (isReflex) {
        f.reflexes++;
        f.harmony = Math.min(4, f.harmony + 1);
        f.cool = 0.92;
        const style = 120 * f.harmony;
        sim.bonus = (sim.bonus || 0) + style;
        f.resonance.charge(0.28 + 0.05 * f.harmony, { auto: false });
        onSpecial?.('reflex', body.x, body.y, f.harmony, style);
      } else {
        f.harmony = 1;
        f.cool = 1.72;
        f.resonance.charge(0.22, { auto: false });
      }
      f.reflex = 3.6;
      f.left = 6;
      f.cd = 0;
      p.x = body.x; p.y = body.y;
      p.iframes = Math.max(p.iframes, 0.66);
      kill(body, -1);
      if (f.mask === 7) {
        f.choirs++;
        p.hp = Math.min(p.maxHp, p.hp + 8);
        f.cool = isReflex ? 1.85 : 3;
        f.resonance.charge(0.52, { auto: false });
      }
      report(voice, f.mask);
      // A transfer cuts through the bots between the two bodies.
      const vx = p.x - trail.x, vy = p.y - trail.y, len2 = vx * vx + vy * vy || 1;
      const leapDmg = (15 + 2 * p.level) * (1 + (f.harmony - 1) * 0.25);
      for (let i = 0; i < sim.en; i++) {
        const e = sim.E[i];
        if (e.dead || e.hidden) continue;
        const a = Math.max(0, Math.min(1, ((e.x - trail.x) * vx + (e.y - trail.y) * vy) / len2));
        if (Math.hypot(e.x - trail.x - a * vx, e.y - trail.y - a * vy) < 16 + e.r) {
          const wasDead = e.dead;
          hurt(e, leapDmg, -1);
          if (!wasDead && e.dead) f.reflex = Math.max(f.reflex, 3.6);
        }
      }
      if (f.resonance.ready) requiemNova(sim, hurt, onSpecial);
    }
  }
  f.request = null;
  if (f.host < 0 || (f.cd -= dt) > 0) return;
  f.cd = 0.7;
  const chord = f.mask === 7;
  const hMul = 1 + (f.harmony - 1) * 0.25;
  // Arc jumps between nearest neighbours, Frost repels the crowd, Bloom
  // harvests chips and converts their energy into health.
  if (chord || f.host === 0) {
    let src = p;
    const seen = [];
    for (let j = 0; j < 4; j++) {
      let closest = null, d = 110;
      for (let i = 0; i < sim.en; i++) {
        const e = sim.E[i];
        if (e.dead || e.hidden || seen.includes(e)) continue;
        const r = Math.hypot(e.x - src.x, e.y - src.y);
        if (r < d) { closest = e; d = r; }
      }
      if (!closest) break;
      f.notes.push({ id: 0, x: src.x, y: src.y, tx: closest.x, ty: closest.y, t: 0.23 });
      const wasDead = closest.dead;
      hurt(closest, (5 + p.level * 0.65) * hMul, -1);
      if (!wasDead && closest.dead) { f.reflex = Math.max(f.reflex, 3.4); f.resonance.charge(0.05, { auto: false }); }
      seen.push(closest); src = closest;
    }
  }
  if (chord || f.host === 1) {
    f.notes.push({ id: 1, x: p.x, y: p.y, t: 0.4 });
    for (let i = 0; i < sim.en; i++) {
      const e = sim.E[i];
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (!e.dead && !e.hidden && d < 66) {
        if (!e.boss) e.stun = Math.max(e.stun, 0.46);
        const wasDead = e.dead;
        hurt(e, (4 + p.level * 0.5) * hMul, -1, dx / d, dy / d, 148);
        if (!wasDead && e.dead) { f.reflex = Math.max(f.reflex, 3.4); f.resonance.charge(0.05, { auto: false }); }
      }
    }
  }
  if (chord || f.host === 2) {
    let pulled = 0;
    for (let i = 0; i < sim.gn; i++) {
      const g = sim.G[i];
      if (!g.pulled && Math.hypot(g.x - p.x, g.y - p.y) < 84) { g.pulled = true; pulled++; }
    }
    f.notes.push({ id: 2, x: p.x, y: p.y, t: 0.52 });
    if (pulled) p.hp = Math.min(p.maxHp, p.hp + 1);
  }
  if (f.resonance.ready) requiemNova(sim, hurt, onSpecial);
}
