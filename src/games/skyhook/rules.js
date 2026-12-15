// SKYHOOK simulation. A tangent from the current orbit is a ray. Its
// intersections with the next orbit and the parcel tell us everything,
// including the exact release windows to paint on the player's orbit.
export const R = 92, GOLD = 23, DAILY = 12, HZ = 120;
const TAU = Math.PI * 2;
const wrap = a => a - Math.floor(a / TAU) * TAU;
const between = (lo, n, hi) => Math.max(lo, Math.min(n, hi));

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x505354) >>> 0 };
}

// Addressable by stop number. Retrying a miss never changes a daily route.
export function stop(seed, id) {
  let v = (seed ^ Math.imul(id + 1, 0x9e3779b9)) >>> 0;
  const next = () => {
    v ^= v << 13;
    v ^= v >>> 17;
    v ^= v << 5;
    return (v >>> 0) / 4294967296;
  };
  return {
    id, x: id * 290 + Math.round(next() * 34) - 17,
    y: Math.round((next() - .5) * (id < 2 ? 50 : 146)),
    kind: (id + seed) % 5,
    radius: 44 + Math.round(next() * 15),
    spin: next() < .5 ? -1 : 1,
    offset: id < 2 ? 0 : Math.round((next() - .5) * 85),
    phase: next() * TAU,
  };
}

// For a point at polar angle heading, the outward normal of the orbit
// projected on that point has length R +/- radius at the two limits.
function windowOf(anchor, point, radius) {
  const dx = point.x - anchor.x, dy = point.y - anchor.y;
  const d = Math.hypot(dx, dy), heading = Math.atan2(dy, dx);
  const edge = margin => heading - anchor.spin * Math.acos((R + margin) / d);
  return { from: edge(-radius), center: edge(0), to: edge(radius) };
}

function route(s) {
  s.anchor = stop(s.seed, s.delivered);
  s.goal = stop(s.seed, s.delivered + 1);
  s.arc = windowOf(s.anchor, s.goal, R);
  s.parcel = {
    x: s.goal.x + s.goal.offset * Math.cos(s.arc.center),
    y: s.goal.y + s.goal.offset * Math.sin(s.arc.center),
  };
  s.gold = windowOf(s.anchor, s.parcel, GOLD);
}

function park(s, angle) {
  s.phase = 'ready';
  s.elapsed = 0;
  s.turn = 0;
  s.angle = angle;
  s.flight = null;
}

export function createRun({ seed = 7, mode = 'run', day = '' } = {}) {
  const s = { seed: seed >>> 0, day, mode, delivered: 0, stamps: 3, score: 0,
    relays: 0, relayChain: 0, perfect: 0, chain: 0, bestChain: 0, over: false, won: false, time: 0 };
  route(s);
  park(s, s.arc.center - s.anchor.spin * 1.55);
  return s;
}

export function aim(s, angle = s.angle) {
  const nx = Math.cos(angle), ny = Math.sin(angle);
  const x = s.anchor.x + R * nx, y = s.anchor.y + R * ny;
  const vx = -ny * s.anchor.spin, vy = nx * s.anchor.spin;
  const dx = s.goal.x - x, dy = s.goal.y - y;
  const along = dx * vx + dy * vy;
  const across = dx * nx + dy * ny;
  const hit = along > 0 && Math.abs(across) <= R + 1e-8;
  const perfect = hit && Math.abs((s.parcel.x - x) * nx + (s.parcel.y - y) * ny) <= GOLD + 1e-8;
  // Stop the flight on the near side of the ring, even at high speed.
  const length = hit ? along - Math.sqrt(Math.max(0, R * R - across * across)) : 375;
  return { x, y, vx, vy, length, hit, perfect };
}

export function hold(s) {
  if (s.phase !== 'ready') return false;
  s.phase = 'swing';
  s.elapsed = 0;
  return true;
}

// A cancelled touch or a pause should never cost a stamp.
export function cancel(s) {
  if (s.phase === 'swing') s.phase = 'ready';
}

export function release(s) {
  if (s.phase !== 'swing') return false;
  s.flight = aim(s);
  s.phase = 'flight';
  s.elapsed = 0;
  // Give every successful launch a fair second beat, even on close orbits.
  s.duration = s.flight.hit ? 102 : Math.ceil(s.flight.length / 550 * HZ);
  return true;
}

export const relayCenter = s => [.55, .43, .69][s.delivered % 3];
export const atRelay = s => s.phase === 'flight' && s.flight.hit &&
  Math.abs(s.elapsed / s.duration - relayCenter(s)) <= .16;

export function boost(s) {
  if (s.phase !== 'flight' || !s.flight.hit || s.flight.boost != null) return null;
  s.flight.boost = atRelay(s);
  return s.flight.boost;
}

export function position(s) {
  if (!s.flight) return aim(s);
  const { x, y, vx, vy, length } = s.flight;
  const d = length * Math.min(1, s.elapsed / s.duration);
  return { x: x + vx * d, y: y + vy * d, vx, vy };
}

function arrive(s) {
  const { hit, perfect } = s.flight;
  // Follow the orbit's spin and take the shortest turn across the angle seam.
  const delta = wrap((s.angle - s.arc.center) * s.anchor.spin + Math.PI) - Math.PI;
  const miss = hit ? null : delta < 0 ? 'early' : 'late';
  const end = position(s);
  const fast = s.turn < TAU;
  const relay = !!s.flight.boost;
  if (relay) s.relays++;
  s.relayChain = relay ? s.relayChain + 1 : 0;
  const bonus = relay ? 100 + Math.min(4,s.relayChain - 1) * 25 : 0;
  const points = hit ? bonus + 100 + (perfect ? 100 : 0) + (fast ? 25 : 0) + Math.min(s.chain, 5) * 20 : 0;
  const refund = perfect && s.chain % 3 === 2 && s.stamps < 3;
  s.score += points;
  s.chain = perfect ? s.chain + 1 : 0;
  s.bestChain = Math.max(s.bestChain, s.chain);
  if (perfect) s.perfect++;
  if (hit) s.delivered++;
  if (refund) s.stamps++;
  if (!hit) s.stamps--;
  s.won = s.mode === 'daily' && s.delivered === DAILY;
  s.over = s.won || s.stamps === 0;
  s.phase = s.over ? 'end' : 'dock';
  s.elapsed = 0;
  s.flight = null;
  if (hit) {
    route(s);
    s.angle = Math.atan2(end.y - s.anchor.y, end.x - s.anchor.x);
  } else s.angle = s.arc.center - s.anchor.spin * 1.55;
  s.turn = 0;
  return { hit, perfect, points, relay, bonus, refund, fast, miss, x: end.x, y: end.y };
}

export const DOCK = 52;
export function tick(s) {
  if (s.over) return null;
  s.time++;
  s.elapsed++;
  if (s.phase === 'swing') {
    const distance = Math.abs(wrap(s.angle - s.arc.center + Math.PI) - Math.PI);
    const level = Math.min(1, s.delivered / 24);
    // Ease through the catch window, then zip around the back.
    const speed = 1.18 + 1.65 * level + 2.45 * between(0, (distance - .36) / .5, 1);
    s.angle = wrap(s.angle + s.anchor.spin * speed / HZ);
    s.turn += speed / HZ;
  } else if (s.phase === 'flight' && s.elapsed >= s.duration) {
    return arrive(s);
  } else if (s.phase === 'dock' && s.elapsed >= DOCK) {
    park(s, s.angle);
  }
  return null;
}

// The preview courier uses the same actions as a human.
export function pilot(s) {
  if (s.phase === 'ready' && s.elapsed >= 8) hold(s);
  if (s.phase === 'swing' && aim(s).perfect && s.turn > .3) release(s);
  if (s.phase === 'flight' && s.elapsed === Math.round(s.duration * relayCenter(s))) boost(s);
  return tick(s);
}
