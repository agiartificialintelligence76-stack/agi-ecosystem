// A stroke is a tank of pollen. Gravity and braking are free.
// Smoothly carving around turns without hitting walls builds Nectar Momentum;
// releasing out of a turn unleashes a golden Petal Surge boost & Master Gardener Streak.
import { inPit } from './physics.js';
import { gradeOf } from '../kit/fx.js';

export const CAPACITY = 1.94;
export const SURGE_MAX = 3.0;

export function seedGarden(hole, start) {
  const blooms = [];
  const [sx, sz] = start, [cx, cz] = hole.cup;
  const [hx, hz] = hole.half;
  const dx = cx - sx, dz = cz - sz;
  const d = Math.max(1, Math.hypot(dx, dz));
  for (const side of [-1, 1]) {
    const t = side === -1 ? 0.32 : 0.68;
    const offset = side * Math.min(hx, hz, d) * 0.43;
    let best = null, cost = Infinity;
    for (let z = -hz + 1; z <= hz - 1; z += .5) {
      for (let x = -hx + 1; x <= hx - 1; x += .5) {
        if (inPit(hole, x, z, 1.1) >= 0 || hole.posts.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1.05)) continue;
        if (Math.hypot(cx - x, cz - z) < 2 || Math.hypot(sx - x, sz - z) < 2 || blooms.some(b => Math.hypot(b.x - x, b.z - z) < 3.5)) continue;
        const w = Math.hypot(x - sx - dx*t + offset*dz/d, z - sz - dz*t - offset*dx/d);
        if (w < cost) { cost = w; best = {x, z, side, open: true}; }
      }
    }
    if (best) blooms.push(best);
  }
  return {
    blooms, charge: 0, x: 0, z: 0,
    nectar: 0, surgeTimer: 0, surges: 0,
    carving: false, cleanCarveT: 0, wallHit: false,
    gardenerStreak: 0, bestStreak: 0, bonusPoints: 0,
    bloomWaves: [], petalTrail: [], trailClock: 0,
  };
}

export function target(g, hole, ball) {
  const b = g.blooms.find(f => f.open);
  const [x, z] = b ? [b.x, b.z] : hole.cup;
  return {x: x-ball.x, z: z-ball.z};
}

export function nectarRatio(g) {
  if (!g) return 0;
  return g.surgeTimer > 0 ? Math.min(1, g.surgeTimer / SURGE_MAX) : Math.min(1, g.nectar || 0);
}

export function onWallBump(g) {
  if (!g) return;
  g.wallHit = true;
  g.carving = false;
  g.cleanCarveT = 0;
  g.nectar = Math.max(0, (g.nectar || 0) * .35);
  g.gardenerStreak = 0;
}

export function gardenerRank(diff, bonusPoints = 0) {
  // Lower vs-par is better; bonus points from Master Gardener Streaks elevate rank.
  const score = Math.max(0, 2200 - diff * 480 + bonusPoints * 0.55);
  return gradeOf(score, [1200, 1900, 2700, 3600]);
}

// Normalize intended velocity, then pull against the current roll.
// Cutting power coasts. Smoothly carving turns without wall contact builds Nectar Momentum.
export function tilt(g, ball, hole, dx, dz, dt) {
  const d = Math.hypot(dx, dz);
  let spend = false, surgeTriggered = false, surgeBonus = 0;
  const wasCarving = g.carving;
  g.x = dx / Math.max(1, d);
  g.z = dz / Math.max(1, d);

  if (g.surgeTimer > 0) g.surgeTimer = Math.max(0, g.surgeTimer - dt);
  for (let i = g.bloomWaves.length - 1; i >= 0; i--) {
    g.bloomWaves[i].age += dt;
    if (g.bloomWaves[i].age > 1.2) g.bloomWaves.splice(i, 1);
  }

  const speed = Math.hypot(ball.vx, ball.vz);
  const surging = g.surgeTimer > 0;
  if (d > .03) {
    if (g.charge <= 0) { spend = true; g.charge = CAPACITY; }
    const drainRate = surging ? .55 : 1;
    g.charge = Math.max(0, g.charge - dt * Math.min(1, d) * drainRate);
    ball.moving = true;
    ball.done = null;
    ball.restT = 0;
    ball.t = 0;
    const grip = Math.min(1, dt * (surging ? 4.4 : 3.6));
    const topSpeed = surging ? 10.6 : 9;
    // Detect smooth apex carving: steering across the current roll direction cleanly
    if (speed > 1.1) {
      const cross = Math.abs((ball.vx / speed) * g.z - (ball.vz / speed) * g.x);
      if (cross > .16) {
        g.carving = true;
        g.wallHit = false;
        g.cleanCarveT += dt;
        if (!surging) g.nectar = Math.min(1, g.nectar + dt * (.34 + cross * .56));
      } else {
        g.carving = false;
        if (!surging && !g.wallHit && speed > 2.4) g.nectar = Math.min(1, g.nectar + dt * .12);
      }
    }
    ball.vx += (g.x * topSpeed - ball.vx) * grip;
    ball.vz += (g.z * topSpeed - ball.vz) * grip;
  } else {
    g.carving = false;
    // Controlled apex braking/coasting out of a carved turn triggers Petal Surge!
    if (!surging && g.nectar >= .45 && (wasCarving || speed > 1.5)) {
      surgeTriggered = true;
    } else if (!surging && !g.wallHit && speed > 1.8) {
      g.nectar = Math.min(1, g.nectar + dt * .28);
    }
    ball.vx *= 1 - dt * (surging ? 1.35 : 1.85);
    ball.vz *= 1 - dt * (surging ? 1.35 : 1.85);
  }

  // Full Nectar Momentum also triggers Petal Surge immediately for fluid overdrive flow
  if (!surging && g.nectar >= 1) surgeTriggered = true;
  if (surgeTriggered) {
    const level = Math.max(.45, g.nectar);
    g.surgeTimer = Math.min(SURGE_MAX, 1.5 + level * 1.5);
    g.nectar = 0;
    g.cleanCarveT = 0;
    g.surges++;
    g.gardenerStreak++;
    g.bestStreak = Math.max(g.bestStreak, g.gardenerStreak);
    surgeBonus = Math.round((150 + g.gardenerStreak * 50) * (level >= .98 ? 1.5 : 1));
    g.bonusPoints += surgeBonus;
    g.charge = Math.min(CAPACITY, g.charge + .38);
    // Gentle forward/target speed-control impulse on release out of a turn
    if (speed > .4) {
      const boost = 1 + .16 * level;
      ball.vx *= boost;
      ball.vz *= boost;
    }
  }

  const petal = g.blooms.find(b => b.open && Math.hypot(ball.x-b.x, ball.z-b.z) < 1.02);
  if (petal) {
    petal.open = false;
    g.charge = Math.min(CAPACITY, g.charge + .55);
    if (!g.wallHit) {
      g.gardenerStreak++;
      g.bestStreak = Math.max(g.bestStreak, g.gardenerStreak);
    }
    g.bonusPoints += 200 + g.gardenerStreak * 50;
    if (g.surgeTimer <= 0) g.nectar = Math.min(1, g.nectar + .38);
    else g.surgeTimer = Math.min(SURGE_MAX, g.surgeTimer + .85);
    g.bloomWaves.push({ x: petal.x, z: petal.z, side: petal.side, age: 0 });
  }

  // Sample dynamic flower-petal ribbon trail points cleanly
  g.trailClock += dt;
  if (speed > .45 && g.trailClock >= .028) {
    g.trailClock = 0;
    g.petalTrail.push({ x: ball.x, z: ball.z, surge: g.surgeTimer > 0 || g.nectar > .6, speed });
    if (g.petalTrail.length > 34) g.petalTrail.shift();
  }

  ball.sealed = g.blooms.some(b => b.open);
  if (!ball.sealed && Math.hypot(ball.x - hole.cup[0], ball.z - hole.cup[1]) < 1.25 && d < .45) {
    ball.vx += ((hole.cup[0]-ball.x)*4 - ball.vx) * dt*8;
    ball.vz += ((hole.cup[1]-ball.z)*4 - ball.vz) * dt*8;
  }
  return { spend, petal, surgeTriggered, surgeBonus, surging: g.surgeTimer > 0 };
}
