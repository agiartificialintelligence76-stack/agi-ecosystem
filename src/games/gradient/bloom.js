// A stroke is a tank of pollen. Gravity and braking are free.
import { inPit } from './physics.js';

export const CAPACITY = 1.94;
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
  return { blooms, charge: 0, x: 0, z: 0 };
}

export function target(g, hole, ball) {
  const b = g.blooms.find(f => f.open);
  const [x, z] = b ? [b.x, b.z] : hole.cup;
  return {x: x-ball.x, z: z-ball.z};
}

// Normalize intended velocity, then pull against the current roll.
// Cutting power coasts. Hold still near the pin to settle.
export function tilt(g, ball, hole, dx, dz, dt) {
  const d = Math.hypot(dx, dz);
  let spend = false;
  g.x = dx / Math.max(1, d);
  g.z = dz / Math.max(1, d);
  if (d > .03) {
    if (g.charge <= 0) { spend = true; g.charge = CAPACITY; }
    g.charge = Math.max(0, g.charge - dt * Math.min(1, d));
    ball.moving = true;
    ball.done = null;
    ball.restT = 0;
    ball.t = 0;
    const grip = Math.min(1, dt*3.6);
    ball.vx += (g.x*9 - ball.vx) * grip;
    ball.vz += (g.z*9 - ball.vz) * grip;
  } else {
    ball.vx *= 1 - dt*1.85;
    ball.vz *= 1 - dt*1.85;
  }
  const petal = g.blooms.find(b => b.open && Math.hypot(ball.x-b.x, ball.z-b.z) < 1.02);
  if (petal) {
    petal.open = false;
    g.charge = Math.min(CAPACITY, g.charge + .45);
  }
  ball.sealed = g.blooms.some(b => b.open);
  if (!ball.sealed && Math.hypot(ball.x - hole.cup[0], ball.z - hole.cup[1]) < 1.25 && d < .45) {
    ball.vx += ((hole.cup[0]-ball.x)*4 - ball.vx) * dt*8;
    ball.vz += ((hole.cup[1]-ball.z)*4 - ball.vz) * dt*8;
  }
  return { spend, petal };
}
