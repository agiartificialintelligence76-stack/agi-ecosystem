import { FeverMeter } from '../kit/fx.js';
import { W, H } from './physics.js';
import { len } from './dmath.js';

export function siege(match) {
  match.ice = [0, 1].map((side) => ({
    side, catch: false, held: null, cooldown: 0, wind: 0, offset: 0, latV: 0, shattered: 0, curves: 0,
    blocks: [0, 1, 2].map((i) => ({ i, x: W / 2 + (i - 1) * 97, y: side ? 41 : H - 41, hp: 1 })),
  }));
  match.plasma = new FeverMeter({ duration: 7.0, mult: 2, drain: 0.015 });
  match.plasmaVolleys = 0;
  match.plasmaWalls = 0;
  match.plasmaCount = 0;
  match.plasmaSide = -1;
}

export function restore(match, side) {
  const fort = match.ice[side];
  for (const b of fort.blocks) b.hp = 1;
}

export function chargePlasma(match, amount, side = 0, x = W / 2, y = H / 2) {
  if (!match.plasma) return false;
  const triggered = match.plasma.charge(amount, { auto: true });
  if (triggered) {
    match.plasmaCount++;
    match.plasmaSide = side;
    for (const p of match.pucks) {
      p.plasma = true;
      p.hot = true;
      const sp = len(p.vx, p.vy);
      if (sp > 80 && sp < match.puckMax) {
        const boost = Math.min(match.puckMax / sp, 1.18);
        p.vx *= boost; p.vy *= boost;
      }
    }
    match.ev.push({ type: 'plasma', side, x, y });
  }
  return triggered;
}

// A draw from the catch point steers the launch. Preview uses the same slope.
export function fireLine(match, fort) {
  const side = fort.side;
  const m = match.mallets[side], dx = m.x - fort.offset;
  const aim = Math.max(-1, Math.min(1, dx / 125));
  const target = match.ice[1 - side].blocks[1];
  const dir = side ? 1 : -1;
  const y = m.y + dir * (m.r + 30);
  const vx = target.x + aim * 226 - m.x;
  const vy = target.y - y;
  const scale = (1350 + Math.min(1, fort.wind) * 1050) / Math.max(1, len(vx, vy));
  return { x: m.x, y, vx: vx * scale, vy: vy * scale, tx: m.x + vx, ty: target.y };
}

export function tether(match, dt) {
  for (const f of match.ice) {
    const m = match.mallets[f.side];
    f.cooldown = Math.max(0, f.cooldown - dt);
    if (!match.pucks.includes(f.held)) f.held = null;
    if (!f.held && f.catch && !f.cooldown) {
      for (const p of match.pucks) {
        if (p.lost || p.ghost > 0 || len(p.x - m.x, p.y - m.y) > m.r + 78) continue;
        if ((p.y - H / 2) * (m.y - H / 2) < 0) continue;
        f.held = p; p.hot = false; p.spin = 0; f.wind = 0; f.offset = m.x; f.latV = 0;
        match.ev.push({ type: 'freeze', side: f.side, x: p.x, y: p.y });
        break;
      }
    }
    if (!f.held) continue;
    f.wind += dt;
    const decay = Math.exp(-4.5 * dt);
    f.latV = Math.abs(m.vx) > Math.abs(f.latV) ? m.vx : f.latV * decay;
    const p = f.held, ray = fireLine(match, f);
    p.x = ray.x; p.y = ray.y; p.vx = 0; p.vy = 0;
    p.ghost = dt * 2;
    if (!f.catch || f.wind >= 1.35) {
      f.cooldown = 3.2;
      p.striker = match.last = f.side;
      p.banked = false;
      p.ghost = 0;
      p.vx = ray.vx; p.vy = ray.vy;
      p.hot = f.wind >= 0.68 || Boolean(match.plasma?.active);
      p.plasma = Boolean(match.plasma?.active);
      // Lateral paddle velocity on release imparts visible Magnus Curve Spin
      const lat = Math.abs(m.vx) > Math.abs(f.latV) ? m.vx : f.latV;
      const rawSpin = (lat / 620) * (f.side === 0 ? 1 : -1);
      const spin = Math.max(-2.4, Math.min(2.4, rawSpin));
      if (Math.abs(spin) >= 0.25) {
        p.spin = spin;
        f.curves++;
        chargePlasma(match, 0.22, f.side, p.x, p.y);
        match.ev.push({ type: 'curve', side: f.side, spin, x: p.x, y: p.y, puck: p.id });
      } else {
        p.spin = 0;
      }
      f.held = null;
      match.ev.push({ type: 'hit', side: f.side, puck: p.id, speed: len(p.vx, p.vy), x: p.x, y: p.y });
    }
  }
}

// A regular shot chips an ice face and rebounds. Charged shots bore through.
// Plasma Overdrive blasts through 2x ice damage (shattering the hit block + nearest standing neighbor).
// Breaking the last block scores the point and forces a fresh serve.
export function breakIce(match, p) {
  if (p.ghost > 0 || p.lost || !p.vy) return -1;
  const side = p.vy < 0 ? 1 : 0, f = match.ice[side];
  if (Math.abs(p.y - f.blocks[0].y) > 53) return -1;
  for (const b of f.blocks) {
    if (!b.hp || Math.abs(p.x - b.x) > 62) continue;
    const isPlasma = Boolean(p.plasma || match.plasma?.active);
    const wasHot = Boolean(p.hot);
    b.hp = 0;
    p.chipPoint = 1 - side;
    f.shattered++;
    match.plasmaWalls = (match.plasmaWalls || 0) + 1;
    match.ev.push({ type: 'shatter', side: 1 - side, x: b.x, y: b.y, vx: p.vx, vy: p.vy, hot: wasHot, plasma: isPlasma });
    if (isPlasma) {
      // 2x ice damage: plasma shockwave shatters the nearest adjacent standing block too!
      const neighbor = f.blocks
        .filter((other) => other.hp > 0)
        .sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
      if (neighbor) {
        neighbor.hp = 0;
        f.shattered++;
        match.ev.push({ type: 'shatter', side: 1 - side, x: neighbor.x, y: neighbor.y, vx: p.vx, vy: p.vy, hot: true, plasma: true, cleave: true });
      }
    } else {
      chargePlasma(match, 0.52, 1 - side, b.x, b.y);
    }
    if (!wasHot && !isPlasma) {
      p.vy = -Math.sign(p.vy) * Math.max(720, Math.abs(p.vy) * 0.9);
      p.y = b.y + (side ? 54 : -54);
    }
    p.hot = Boolean(p.plasma || match.plasma?.active);
    if (f.blocks.every((blk) => !blk.hp)) return 1 - side;
    break;
  }
  return -1;
}
