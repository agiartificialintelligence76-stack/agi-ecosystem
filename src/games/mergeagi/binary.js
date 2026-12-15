// Two independently aimed cores in a single drop. When the sight lines overlap,
// leave enough vertical room to avoid a spawn impulse. Equal cores can collide
// in flight. A double ignition winds the chamber inward, freeing stuck matches.
import { RADII } from './tiers.js';
import { JAR, TICK } from './physics.js';

export function binary(g) {
  g.binary = { pin: null, pair: [], until: 0, ignitions: 0, pulse: -9, streak: 0 };
  return g;
}
export function pin(g, x) {
  if (g.over || g.cooldown > 0 || !g.binary || g.binary.pin) return false;
  const r = RADII[g.current];
  g.binary.pin = { tier:g.current, x:Math.max(r, Math.min(JAR.W-r,x)) };
  [g.current,g.next] = [g.next,g.current];
  return true;
}
export function unpin(g) {
  if (!g.binary?.pin) return false;
  g.binary.pin = null;
  [g.current,g.next] = [g.next,g.current];
  return true;
}
export function release(g, orb) {
  const b = g.binary, p = b.pin, r = RADII[p.tier];
  const d = Math.abs(orb.x - p.x);
  const rise = Math.sqrt(Math.max(0, (r + orb.R + 3) ** 2 - d ** 2));
  const buddy = g.world.add(p.tier, p.x, Math.min(-112 + r, orb.y - rise), {exempt:1.3, vy:40});
  b.pin = null;
  if (b.pair.length && b.until > g.time) b.streak = 0;
  b.pair = [buddy.id,orb.id];
  b.until = g.time + 1.85;
  g.drops++;
}
export function ignite(g,e) {
  const b = g.binary;
  if (!b || !b.pair.length) return;
  if (g.time>b.until) { b.streak=0; b.pair.length=0; return; }
  b.pair = b.pair.filter(id => !e.from.some(p=>p.id===id));
  if (b.pair.length) return;
  b.ignitions++; b.streak++; b.pulse=g.time;
  g.charge=4;
  // Aim for two different sites. Fusing with each other still charges the tide.
  const bonus=15*Math.min(8,b.streak);
  g.score+=bonus;
  g.events.push({type:'binary',bonus});
  g.world.wakeAll();
  for(const o of g.world.orbs) {
    o.px-=TICK*(200-o.x)*1.8;
    o.py+=TICK*(o.y>128 ? 220 : 35);
  }
}
