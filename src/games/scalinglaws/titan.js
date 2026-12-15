// Combine your entire model into a single runner. Gates only train a dispersed crowd.
// Spend charge slowly at the front, or risk a very late parry to refill the cell.
export function core() {
  return { fused: false, charge: 1, age: 0, hit: 0, next: 7, broken: 0, text: '', perfect: false };
}
export function shift(S) {
  const t = S.titan;
  if (!t || S.over || !['run', 'fight'].includes(S.phase) || (!t.fused && t.charge < .28)) return;
  t.fused = !t.fused;
  t.age = 0;
  S.events.push({type: 'shift', on: t.fused});
}
export function capacitor(S, dt) {
  const t = S.titan;
  t.age += dt;
  t.hit = Math.max(0, t.hit - dt);
  t.charge = Math.max(0, Math.min(1, t.charge + dt * (t.fused ? -.52 : .34)));
  if (t.fused && !t.charge) shift(S);
}
export function sentry(S) {
  const t = S.titan;
  if (S.z < t.next || t.next >= S.length) return;
  t.next += 24 + (S.level + t.next * 7) % 5;
  t.hit = .65;
  t.perfect = t.fused && t.age <= .36;
  if (t.fused) {
    t.broken++;
    S.gems += t.perfect ? 15 : 4;
    S.n = Math.min(99999, S.n + (t.perfect ? Math.ceil(.25 * S.n) : 3));
    if (t.perfect) t.charge = 1;
    t.text = t.perfect ? 'COUNTER  +25%' : 'SMASH  +3B';
    S.events.push({type: 'smash'});
  } else {
    const k = Math.ceil(S.n * .38);
    S.n -= k; S.stats.lost += k;
    t.text = 'CRUSH  -' + k + 'B';
    S.events.push({type: 'lost', k, cause: 'wall', x: S.x, z: S.z});
  }
}
export function pilot(S) {
  const t = S.titan;
  const danger = S.phase === 'fight' || (t.next < S.length && t.next - S.z < (t.next === 7 ? 4.9 : 2)) ||
    S.items.some(it => ['rival','wall','pit','saw'].includes(it.kind) && !it.done && it.z - S.z < 2 && (it.z1 ?? it.z) > S.z - .55);
  if (danger !== t.fused) shift(S);
}
