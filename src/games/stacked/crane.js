import { BASE, SKYLINE, createSkylineMeter, topOf, heightOf, zoneIndex, speedAt, pointsFor, spawn } from './logic.js';

const PERIOD = 5;
export function rig(run) {
  run.skyline = run.skyline || createSkylineMeter();
  run.cantilevers = run.cantilevers || 0;
  run.crane = {
    anchor: heightOf(run), brake: false, swing: -Math.PI/2, fall: 0, predicted: 0,
    strain: 0, vx: 0, landing: true, sign: 1, cantileverBoost: 0,
  };
  suspend(run);
}

// Contact mechanics. At every unsupported joint the centre of mass of everything
// above that joint must stay inside its contact patch. Reinforced decks reset this.
export function support(run, p) {
  const start = run.crane.anchor;
  let a = p, w = 0, x = 0, z = 0, worst = 0, joint = 0, axis = 'x', sign = 0;
  for (let i = run.floors.length - 1; i >= start; --i) {
    const b = run.floors[i];
    const m = a.w*a.d;
    x += a.x*m; z += a.z*m; w += m;
    for (const key of ['x','z']) {
      const size = key === 'x' ? 'w' : 'd';
      const lo = Math.max(a[key] - a[size]/2,b[key] - b[size]/2);
      const hi = Math.min(a[key] + a[size]/2,b[key] + b[size]/2);
      const offset = (key === 'x' ? x : z)/w - (lo + hi)/2;
      const ratio = hi<=lo ? 3 : Math.abs(offset) / Math.max(.001, (hi - lo)/2);
      if (ratio > worst) { worst = ratio; joint = i; axis = key; sign = Math.sign(offset); }
    }
    a = b;
  }
  return { strain: worst, joint, axis, sign };
}

function suspend(run) {
  const c = run.crane, n = run.floors.length;
  const brace = n%PERIOD===0;
  const boost = run.skyline?.active ? Math.max(0.24, c.cantileverBoost || 0) : (c.cantileverBoost || 0);
  const span = Math.min(BASE, 2.65 - Math.min(.72, n*.016) + boost);
  run.moving.w = brace ? 3.5 : (n%3===1 ? span-.36 : span);
  run.moving.d = brace ? 3.5 : (n%3===2 ? span-.36 : span);
  c.swing = -Math.PI/2;
  c.sign = (n%4<2?1:-1);
  c.fall = 0;
  c.brake = false;
  c.brace = brace;
  c.height = 1.35;
  c.charge = 1;
  advance(run,0);
}

const DROP = .205;
export function release(run) {
  if (!run.moving || run.over || run.crane.fall || run.age < .1) return false;
  run.crane.fall = DROP;
  return true;
}

export function advance(run,dt) {
  if (run.over) return null;
  const c = run.crane, top = topOf(run), m = run.moving;
  run.age += dt;
  run.skyline?.step(dt);
  if (c.fall>0) {
    const s = Math.min(dt,c.fall);
    c.fall -= s;
    m[run.axis] += s*c.vx;
    c.height = 1.35 * (1-(1-c.fall/DROP)**2);
    if (!c.fall) return land(run);
    return null;
  }
  const focused = Boolean(run.skyline?.active);
  if (c.brake) c.charge = Math.max(0,c.charge-dt*(focused ? .46 : .86));
  const baseSpeed = speedAt(m.n)*.54 + Math.min(.61, m.n*.024);
  const speed = baseSpeed * (focused ? SKYLINE.focusSpeed : 1) * (c.brake && c.charge>0 ? .34 : 1);
  c.swing += dt*speed;
  run.offset = c.sign*2.46*Math.sin(c.swing);
  m[run.axis] = top[run.axis] + run.offset;
  c.vx = c.sign*1.3*speed*Math.cos(c.swing);
  c.predicted = run.offset + c.vx * DROP;
  const ghost = { ...m, [run.axis]: top[run.axis]+c.predicted };
  c.strain = support(run,ghost).strain;
  c.landing = c.strain<1;
  return null;
}

function land(run) {
  const c = run.crane, top = topOf(run), m = run.moving;
  const axis = run.axis;
  const delta = m[axis] - top[axis];
  const perfect = Math.abs(delta) < .18;
  if (perfect) m[axis] = top[axis];
  const supportAt = support(run,m);
  const kind = supportAt.strain>=1?'miss':perfect?'perfect':'cut';
  const streak = perfect?run.streak+1:0;
  let points = pointsFor(kind,streak) + (kind!=='miss'&&c.brace?4:0);
  let grew = 0, cantilever = false, spire = false, overdrive = false, skyline = false;
  if (kind === 'perfect' && run.skyline) {
    const ignited = run.skyline.charge(1 / SKYLINE.need + 1e-4, { auto: true });
    if (ignited || run.skyline.active) {
      skyline = true;
      overdrive = ignited;
      cantilever = true;
      spire = true;
      const capW = Math.max(BASE, m.w), capD = Math.max(BASE, m.d);
      const gw = Math.min(SKYLINE.cantilever, capW - m.w);
      const gd = Math.min(SKYLINE.cantilever, capD - m.d);
      m.w += gw;
      m.d += gd;
      grew = axis === 'x' ? gw : gd;
      c.cantileverBoost = Math.min(0.42, (c.cantileverBoost || 0) + 0.16);
      run.cantilevers = (run.cantilevers || 0) + 1;
      points *= SKYLINE.mult;
    }
  } else if (kind === 'cut') {
    c.cantileverBoost = Math.max(0, (c.cantileverBoost || 0) * 0.5);
    if (run.skyline && !run.skyline.active) run.skyline.value = 0;
  }
  const ev = { moving:m, placed:m, n:m.n, below:top, axis, delta, kind, streak, points, speed:run.speed, grew,
    cantilever, spire, overdrive, skyline,
    close:supportAt.strain>.78, timingMs: Math.round(1000*delta/(c.vx||1)), supportAt, zone:-1, milestone:streak!==0&&streak%5===0 };
  if (kind==='miss') {
    run.over=true; run.moving=null; run.streak=0;
    run.skyline?.reset();
  } else {
    run.streak = streak; run.bestStreak = Math.max(streak,run.bestStreak);
    if (perfect) run.perfects++; else run.cuts++;
    if (grew > 0) run.grows++;
    run.score += points;
    run.floors.push({...m, kind, spire});
    if (c.brace) { run.bridges++; ev.bridge=true; c.anchor=m.n; }
    if (zoneIndex(m.n)!==zoneIndex(m.n-1)) ev.zone=zoneIndex(m.n);
    spawn(run);
    suspend(run);
  }
  ev.height=heightOf(run); ev.score=run.score;
  return ev;
}
