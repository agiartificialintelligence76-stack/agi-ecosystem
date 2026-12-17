// Combine your entire model into a single runner. Gates only train a dispersed crowd.
// Spend charge slowly at the front, risk a late parry to refill the cell, or hit the tight
// peak window for Perfect Resonance to charge Titan Overdrive and unleash Titan Shockslam.
import { FeverMeter } from '../kit/fx.js';

export const RESONANCE_WINDOW = 0.16;
export const SHOCKSLAM_REACH = 18;

export function core() {
  return {
    fused: false,
    charge: 1,
    age: 0,
    hit: 0,
    next: 7,
    broken: 0,
    text: '',
    perfect: false,
    resonance: false,
    resonances: 0,
    shockslams: 0,
    bonusScore: 0,
    overdrive: new FeverMeter({ duration: 6.5, mult: 2, drain: 0.01 }),
    waves: [],
  };
}

export function shift(S) {
  const t = S.titan;
  if (!t || S.over || !['run', 'fight'].includes(S.phase) || (!t.fused && t.charge < .28)) return;
  t.fused = !t.fused;
  t.age = 0;
  S.events.push({ type: 'shift', on: t.fused });
}

export function shockslam(S) {
  const t = S.titan;
  if (!t || S.over || !['run', 'fight'].includes(S.phase) || !t.overdrive?.ready) return false;
  t.overdrive.trigger();
  t.shockslams++;
  t.charge = 1;
  t.hit = 0.85;
  t.perfect = true;
  t.resonance = true;
  let cleared = 0;
  if (S.phase === 'fight' && S.fight) {
    S.fight.it.done = true;
    S.phase = 'run';
    S.fight = null;
    S.stats.rivals++;
    cleared++;
  }
  for (const it of S.items) {
    if (it.done) continue;
    if (!['saw', 'wall', 'pit', 'rival'].includes(it.kind)) continue;
    const endZ = it.z1 ?? it.z;
    if (endZ >= S.z - 0.5 && it.z <= S.z + SHOCKSLAM_REACH) {
      it.done = true;
      if (it.kind === 'rival') S.stats.rivals++;
      cleared++;
    }
  }
  const surge = Math.max(3, Math.ceil(S.n * 0.12));
  S.n = Math.min(99999, S.n + surge);
  const gemBonus = 10 + cleared * 6;
  S.gems += gemBonus;
  t.bonusScore += 300 + cleared * 160;
  t.text = cleared ? `SHOCKSLAM  ×${cleared} SHATTER` : 'TITAN SHOCKSLAM!';
  t.waves.push({ z: S.z, x: S.x, age: 0, maxAge: 1.05, kind: 'shockslam', reach: SHOCKSLAM_REACH });
  S.events.push({ type: 'shockslam', cleared, surge, gemBonus, x: S.x, z: S.z });
  return true;
}

export function capacitor(S, dt) {
  const t = S.titan;
  t.age += dt;
  t.hit = Math.max(0, t.hit - dt);
  if (t.overdrive) {
    t.overdrive.step(dt);
  }
  for (let i = t.waves.length - 1; i >= 0; i--) {
    t.waves[i].age += dt;
    if (t.waves[i].age >= t.waves[i].maxAge) t.waves.splice(i, 1);
  }
  const drainRate = t.overdrive?.active ? -.34 : -.52;
  const fillRate = t.overdrive?.active ? .48 : .34;
  t.charge = Math.max(0, Math.min(1, t.charge + dt * (t.fused ? drainRate : fillRate)));
  if (t.fused && !t.charge) shift(S);
}

export function sentry(S) {
  const t = S.titan;
  if (S.z < t.next || t.next >= S.length) return;
  t.next += 24 + (S.level + t.next * 7) % 5;
  t.hit = .65;
  t.perfect = t.fused && t.age <= .36;
  t.resonance = t.fused && t.age <= RESONANCE_WINDOW;
  if (t.fused) {
    t.broken++;
    const baseGems = t.perfect ? 15 : 4;
    const baseSurge = t.perfect ? Math.ceil(.25 * S.n) : 3;
    let extraSurge = 0;
    let extraGems = 0;
    if (t.resonance) {
      t.resonances++;
      extraSurge = Math.max(2, Math.ceil(.15 * S.n));
      extraGems = 10;
      t.bonusScore += 220 * (t.overdrive?.active ? t.overdrive.mult : 1);
      t.waves.push({ z: S.z, x: S.x, age: 0, maxAge: 0.72, kind: 'resonance', reach: 9 });
    } else if (t.overdrive?.active) {
      t.bonusScore += 200;
    }
    const mult = t.overdrive?.active ? t.overdrive.mult : 1;
    S.gems += (baseGems + extraGems) * mult;
    S.n = Math.min(99999, S.n + baseSurge + extraSurge);
    if (t.perfect) t.charge = 1;
    const chargeAmt = t.resonance ? 0.72 : t.perfect ? 0.45 : 0.25;
    const wasReady = t.overdrive?.ready;
    if (t.overdrive) t.overdrive.charge(chargeAmt, { auto: false });
    const newlyReady = !wasReady && Boolean(t.overdrive?.ready);
    t.text = t.resonance ? 'RESONANCE  +40%' : t.perfect ? 'COUNTER  +25%' : 'SMASH  +3B';
    t.waves.push({ z: S.z, x: S.x, age: 0, maxAge: 0.55, kind: t.perfect ? 'counter' : 'smash', reach: 5 });
    S.events.push({ type: 'smash', perfect: t.perfect, resonance: t.resonance, bonus: extraSurge });
    if (t.resonance) S.events.push({ type: 'resonance', bonus: extraSurge, x: S.x, z: S.z });
    if (newlyReady) S.events.push({ type: 'overdrive-ready' });
    else if (wasReady && t.overdrive?.ready) shockslam(S);
  } else {
    const k = Math.ceil(S.n * .38);
    S.n -= k; S.stats.lost += k;
    t.text = 'CRUSH  -' + k + 'B';
    S.events.push({ type: 'lost', k, cause: 'wall', x: S.x, z: S.z });
  }
}

export function pilot(S) {
  const t = S.titan;
  if (t.overdrive?.ready) {
    const hasHaz = S.phase === 'fight' || S.items.some(it => ['rival', 'wall', 'pit', 'saw'].includes(it.kind) && !it.done && it.z > S.z && it.z - S.z < 15);
    if (hasHaz) shockslam(S);
  }
  const danger = S.phase === 'fight' || (t.next < S.length && t.next - S.z < (t.next === 7 ? 4.9 : 0.92)) ||
    S.items.some(it => ['rival', 'wall', 'pit', 'saw'].includes(it.kind) && !it.done && it.z - S.z < 2 && (it.z1 ?? it.z) > S.z - .55);
  if (danger !== t.fused) shift(S);
}
