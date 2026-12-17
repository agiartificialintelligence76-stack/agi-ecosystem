import { FeverMeter } from '../kit/fx.js';
import { addPoints } from './rules.js';
import { makeBall } from './physics.js';
import { MID, SOCKET } from './table.js';

export const BUGS = [
  { name: 'ORPHAN', hp: 3, tone: '#ff8735', accent: '#ffea82' },
  { name: 'DEADLOCK', hp: 5, tone: '#32f8cc', accent: '#eeff9b' },
  { name: 'OVERFLOW', hp: 7, tone: '#ff4986', accent: '#ffea9b' },
];

export function invade(S) {
  S.swarm = {
    stage: 0, hp: BUGS[0].hp, x: MID, y: 595, clock: 0, blink: 0, wait: 0,
    slots: [], salvo: 0, next: 2.2, parries: 0, hits: 0, pulse: 0, bridge: 0, perfect: false,
    surge: new FeverMeter({ duration: 9.0, mult: 2, drain: 0.01 }),
    parryChain: 0, bumperChain: 0, railChain: 0, railTimer: 0,
    surges: 0, staggers: 0, stagger: 0, phantomBalls: 0, waves: [],
  };
}

function signal(S, type, x, y, extra = null) {
  S.ev.push(extra ? { type, t: S.t, x, y, ...extra } : { type, t: S.t, x, y });
}

export function triggerSurge(S) {
  const g = S.swarm;
  if (!g || S.R.tilted || g.perfect || !g.surge.ready) return false;
  if (!g.surge.trigger()) return false;
  g.surges++;
  g.stagger = 2.6;
  g.staggers++;
  g.slots.length = 0;
  g.waves.push({ x: g.x, y: g.y, t: 0, life: 0.65, color: '#ffc933', max: 210 });
  // Activate 2x Score Overdrive + Multiball ball-save safety net
  S.R.overclock = Math.max(S.R.overclock, 9.0);
  S.R.heat = 100;
  S.R.ballSave = Math.max(S.R.ballSave, 8.0);
  // Launch a Phantom Bonus Ball from the CPU Socket (up to 3 live balls)
  const liveCount = S.balls.filter((b) => b.mode === 'play' || b.mode === 'ramp' || b.mode === 'socket').length;
  if (liveCount < 3) {
    const b = makeBall(SOCKET.x, SOCKET.y, -480, -890);
    b.id = ++S.stats.balls;
    b.mode = 'play';
    b.live = true;
    b.phantom = true;
    b.bolt = 4.0;
    if (S.T?.socket) b.inSpot.add(S.T.socket.id);
    S.balls.push(b);
    S.R.multiball = true;
    g.phantomBalls++;
  } else {
    for (const b of S.balls) if (b.live) b.bolt = Math.max(b.bolt || 0, 4.0);
  }
  addPoints(S.R, 75000, 'surge', [SOCKET.x, SOCKET.y]);
  signal(S, 'overclockSurge', SOCKET.x, SOCKET.y, { surges: g.surges, balls: S.balls.length });
  return true;
}

export function chargeSwarm(S, kind, x = MID, y = 595) {
  const g = S.swarm;
  if (!g || g.perfect || S.R.tilted) return false;
  let amt = 0;
  if (kind === 'pop') {
    g.bumperChain++;
    amt = 0.14;
  } else if (kind === 'ramp' || kind === 'orbit' || kind === 'lane' || kind === 'target') {
    g.railChain = g.railTimer > 0 ? g.railChain + 1 : 1;
    g.railTimer = 4.5;
    amt = kind === 'ramp' || kind === 'orbit' ? 0.28 : 0.16;
    if (g.railChain >= 2) {
      const bonus = 15000 * Math.min(5, g.railChain);
      addPoints(S.R, bonus, 'railChain', [x, y]);
      signal(S, 'railChain', x, y, { chain: g.railChain, pts: bonus });
    }
  } else if (kind === 'parry') {
    g.parryChain++;
    amt = 0.35;
  }
  if (amt > 0) {
    g.surge.charge(amt, { auto: false });
    if (g.surge.ready) return triggerSurge(S);
  }
  return false;
}

function impact(S, power, parry) {
  const g = S.swarm;
  if (g.wait > 0 || !g.hp) return;
  const dmg = g.surge.active ? Math.max(2, power) : power;
  g.hp = Math.max(0, g.hp - dmg);
  g.blink = 0.18;
  g.waves.push({ x: g.x, y: g.y, t: 0, life: g.hp ? 0.38 : 0.72, color: g.surge.active ? '#ffc933' : parry ? '#3ff0c3' : BUGS[g.stage].tone, max: g.hp ? 135 : 230 });
  addPoints(S.R, g.hp ? (parry ? 45000 : 25000) : 150000 * (1 + g.stage), 'bug', [g.x, g.y]);
  if (parry) g.parries++;
  else g.hits++;
  signal(S, g.hp ? 'wound' : 'clear', g.x, g.y, { dmg, surge: g.surge.active });
  if (!g.hp) {
    g.wait = 1.12;
    g.slots.length = 0;
    if (g.stage === BUGS.length - 1) g.perfect = true;
  }
}

// A split-second dual flip steers a falling ball up the centre.
// Single flips return the matching beam as it crosses the copper traces.
export function pulse(S, g, live) {
  if (g.pulse > 0 || !(S.input.pulse || (S.input.left && S.input.right))) return;
  const ball = live.find((b) => b.live && b.x > 112 && b.x < 466 && b.y > g.y + 65 && b.y < 1060);
  if (!ball) return;
  const dx = g.x - ball.x, dy = g.y - ball.y, len = Math.hypot(dx, dy);
  ball.vx = (dx * 1790) / len;
  ball.vy = (dy * 1790) / len;
  ball.bolt = 0.42;
  g.pulse = g.surge.active ? 2.4 : 4;
  signal(S, 'surge', ball.x, ball.y);
}

export function attack(S, dt, live) {
  const g = S.swarm;
  for (let i = g.waves.length - 1; i >= 0; i--) {
    g.waves[i].t += dt;
    if (g.waves[i].t >= g.waves[i].life) g.waves.splice(i, 1);
  }
  if (g.surge.step(dt) === 'end') {
    for (const b of S.balls) b.phantom = false;
    signal(S, 'surgeEnd', MID, 595);
  }
  if (g.railTimer > 0) {
    g.railTimer = Math.max(0, g.railTimer - dt);
    if (g.railTimer === 0) g.railChain = 0;
  }
  if (g.stagger > 0) g.stagger = Math.max(0, g.stagger - dt);
  if (g.wait > 0) {
    g.wait = Math.max(0, g.wait - dt);
    if (g.wait === 0 && !g.perfect) {
      g.hp = BUGS[++g.stage].hp;
      g.next = 1.2; g.pulse = 0; g.stagger = 0;
    }
    return;
  }
  if (g.perfect || S.R.tilted || S.phase === 'bonus') return;
  const moveRate = g.stagger > 0 ? 0.35 : 1;
  g.clock += dt * moveRate;
  g.blink = Math.max(0, g.blink - dt);
  g.pulse = Math.max(0, g.pulse - dt);
  const phase = g.clock * (1.16 + 0.22 * g.stage);
  g.x = MID + (79 + 13 * g.stage) * Math.sin(phase);
  g.y = 595 + (22 + 15 * g.stage) * Math.cos(phase * 1.72);
  if (S.phase !== 'play') { g.slots.length = 0; return; }
  pulse(S, g, live);
  for (const b of live) {
    if (!b.live) continue;
    b.bolt = Math.max(0, (b.bolt || 0) - dt);
    if (g.blink > 0) continue;
    const dx = b.x - g.x, dy = b.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d > 56) continue;
    const nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 1;
    b.x = g.x + nx * 57; b.y = g.y + ny * 57;
    const v = Math.max(710, Math.min(1240, Math.hypot(b.vx, b.vy) * 0.95));
    b.vx = nx * v; b.vy = ny * v;
    impact(S, b.bolt > 0 || b.phantom ? 2 : 1, false);
    b.bolt = 0;
    if (g.wait) return;
  }
  if (g.stagger <= 0) {
    g.next -= dt;
    if (g.next <= 0) {
      const side = (++g.salvo + (S.seed >>> 0)) % 2 ? 1 : -1;
      g.slots.push({ x: g.x, y: g.y, side, back: false });
      if (g.stage === 2 && g.salvo % 3 === 0) g.slots.push({ x: g.x, y: g.y, side: -side, back: false });
      g.next = g.stage === 1 && g.salvo % 2 ? 0.78 : 2.75 - g.stage * 0.31;
    }
  }
  for (let i = g.slots.length - 1; i >= 0; i--) {
    const shot = g.slots[i];
    if (shot.back) {
      shot.y -= dt * 925;
      shot.x += (g.x - shot.x) * Math.min(1, dt * 12);
      if (shot.y < g.y + 38) {
        g.slots.splice(i, 1);
        impact(S, 1, true);
        if (g.wait) return;
      }
      continue;
    }
    const ax = MID + shot.side * 78;
    shot.x += (ax - shot.x) * Math.min(1, dt * 6);
    shot.y += dt * (258 + g.stage * 54);
    const key = shot.side < 0 ? 'left' : 'right';
    if (shot.y >= 866 && shot.y < 992 && S.input[key] && !S.prev[key]) {
      shot.back = true;
      signal(S, 'parry', shot.x, shot.y, { chain: g.parryChain + 1 });
      chargeSwarm(S, 'parry', shot.x, shot.y);
    } else if (shot.y >= 992) {
      g.slots.splice(i, 1);
      g.parryChain = 0;
      g.pulse = Math.min(4, g.pulse + 0.8);
      signal(S, 'short', shot.x, shot.y);
    }
  }
}
