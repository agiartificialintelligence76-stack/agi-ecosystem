// SCALING LAWS: the picture, a neon track in perspective drawn on one 2D canvas (no 3D library): a synthwave sky over
// a city of server towers, the road's stripes rushing past, gates of glass with their maths on them, saws, walls, holes,
// rival crowds, crystals, the benchmark staircase at the end, and her crowd of little parameters running in a sunflower.
import { Particles, FloatText, Shake, Hitstop, Flash, Callouts, AmbientMotes, drawGlow, drawStarburst, drawVignette, drawSpeedLines, roundRect, clamp, lerp, rgba, TAU } from '../kit/fx.js';
import { backdrop } from '../kit/backdrop.js';
import { armor, meter, runner } from './armor.js';
import { DEMO, REDUCED } from '../kit/env.js';
import { formation, unitAt, sawX, gateSide, opText, isGood, MULTS, TUNE, params } from './rules.js';

const INK = '#170a36', PAPER = '#fffaf0', MINT = '#3ff0c3', PINK = '#ff4da6', HONEY = '#ffc933', RED = '#ff5a5f', SKY = '#59c8ff';
const DISPLAY = "'AK Display', 'Arial Black', system-ui, sans-serif";
const city = backdrop('/images/games/scenes/scalinglaws.webp');
const MAXU = 280;

export function createRenderer(canvas) {
  return {
    canvas, ctx: canvas.getContext('2d'), L: null, parts: new Particles(900), floats: new FloatText(), shake: new Shake({ max: 14 }),
    hitstop: new Hitstop(), flashFx: new Flash(), callouts: new Callouts(),
    motes: new AmbientMotes(38, { style: 'embers', colors: [MINT, SKY, PINK, HONEY], seed: 2026 }),
    flash: 0, flashColor: PINK, ux: new Float32Array(MAXU), uz: new Float32Array(MAXU), uready: 0, towers: null, camZ: 0,
  };
}

export function layout(R, { w, h, dpr, top, bottom }) {
  const H = Math.max(200, h - top - bottom);
  const horizon = top + H * 0.26;
  const playerY = top + H * 0.81;
  const s0 = Math.min(w * 0.4, H * 0.55);
  const d0 = 3.4;
  R.L = { w, h, dpr, top, bottom, horizon, playerY, s0, d0, f: s0 * d0, camH: (playerY - horizon) / s0, cx: w / 2 };
  R.towers = null;
  return R.L;
}
// a point on the track (x across, z along, y up) on the screen; null behind the camera
export function project(R, x, z, y = 0) {
  const dz = z - R.camZ;
  if (dz < 0.25) return null;
  const s = R.L.f / dz;
  return { x: R.L.cx + x * s, y: R.L.horizon + (R.L.camH - y) * s, s };
}

function sky(R, S, time) {
  const { ctx, L } = R;
  const over = Boolean(S?.titan?.overdrive?.active);
  // Showcase the neon megastructure sky-bridge backdrop across the upper vista + atmospheric bleed
  if (city.draw(ctx, 0, 0, L.w, L.horizon + 26, .5, .42)) {
    const wash = ctx.createLinearGradient(0, L.horizon * 0.52, 0, L.horizon + 26);
    wash.addColorStop(0, 'rgba(13, 6, 38, 0)');
    wash.addColorStop(0.75, over ? 'rgba(255, 185, 58, 0.24)' : 'rgba(92, 42, 168, 0.28)');
    wash.addColorStop(1, over ? '#5a2e14' : '#351b6c');
    ctx.fillStyle = wash;
    ctx.fillRect(0, L.horizon * 0.52, L.w, L.horizon * 0.48 + 26);
    drawGlow(ctx, L.cx, L.horizon, L.w * 0.42, over ? HONEY : SKY, over ? 0.36 : 0.24);
    // Landing lights & sky-bridge traffic streams peeling off into the megastructure
    for (let i = 0; i < 6; i++) {
      const q = (i * .19 + (REDUCED ? .05 : time * .14)) % 1;
      const x = L.cx + (i % 2 ? 1 : -1) * L.w * .56 * q;
      const y = L.horizon * (.78 - q * (.34 + (i % 3) * .08));
      ctx.fillStyle = i % 2 ? '#fff9c9' : '#7ef9ff';
      ctx.beginPath(); ctx.ellipse(x, y, 3.2, 1.3, 0, 0, TAU); ctx.fill();
    }
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, L.horizon);
  g.addColorStop(0, '#030c28'); g.addColorStop(0.7, '#3655ba'); g.addColorStop(1, '#ee98bc');
  ctx.fillStyle = g; ctx.fillRect(0, 0, L.w, L.horizon + 1);
  for (let i = 1; i < 105; i++) {
    ctx.fillStyle = i % 5 ? '#e3faff88' : '#fff';
    ctx.fillRect((i * 69.7 % 101) * L.w / 101, (i * i % 107) * L.horizon / 107, i % 4 ? 1 : 2, 1.5);
  }
  // The orbital terminal. The inner and outer rings pass behind and in front.
  ctx.save();
  const sr = Math.min(L.horizon * 0.5, L.w * 0.18);
  ctx.translate(L.cx, L.horizon * 0.66); ctx.rotate(-0.22);
  ctx.scale(sr, sr);
  for (const front of [false, true]) {
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.ellipse(0, 0, 1.5 + i * 0.09, 0.21 + i * 0.025, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      ctx.strokeStyle = ['#ffd9b2', '#ff897c', '#ffc89dcc', '#ffefc8'][i % 4];
      ctx.lineWidth = i === 4 ? 0.062 : 0.018; ctx.stroke();
    }
    if (!front) {
      const pg = ctx.createRadialGradient(-0.4, -0.7, 0.01, 0, 0, 1);
      pg.addColorStop(0, '#fff5ca'); pg.addColorStop(.5, '#ff9861'); pg.addColorStop(.88, '#e44881'); pg.addColorStop(1, '#992f89');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    }
  }
  const a = REDUCED ? 0.4 : time * 0.35;
  ctx.fillStyle = '#efffff'; ctx.beginPath(); ctx.arc(1.93 * Math.cos(a), .36 * Math.sin(a), .086, 0, TAU); ctx.fill();
  ctx.restore();
  // her city's server towers on the horizon
  if (!R.towers) {
    const t = [];
    let x = -20, seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (x < L.w + 20) { const w = 14 + rnd() * 30, h = 10 + rnd() * L.horizon * 0.22; t.push({ x, w, h, lit: rnd() }); x += w + rnd() * 6; }
    R.towers = t;
  }
  for (const tw of R.towers) {
    ctx.fillStyle = '#1a0a3e'; ctx.fillRect(tw.x, L.horizon - tw.h, tw.w, tw.h);
    ctx.fillStyle = tw.lit > 0.5 ? rgba(MINT, 0.5) : rgba(PINK, 0.45);
    for (let y = L.horizon - tw.h + 4; y < L.horizon - 3; y += 6) if (((y + tw.x) | 0) % 3) ctx.fillRect(tw.x + 3, y, tw.w - 6, 1.5);
  }
}

function ground(R, S, time) {
  const { ctx, L } = R;
  const over = Boolean(S?.titan?.overdrive?.active);
  const fused = Boolean(S?.titan?.fused);
  const voidG = ctx.createLinearGradient(0, L.horizon, 0, L.h);
  voidG.addColorStop(0, over ? '#5e2c18' : '#4a248a');
  voidG.addColorStop(.32, '#101848');
  voidG.addColorStop(1, '#04081c');
  ctx.fillStyle = voidG; ctx.fillRect(0, L.horizon, L.w, L.h - L.horizon);
  // Subtle lower megastructure backdrop shimmer beneath the sky-bridge
  ctx.save();
  ctx.globalAlpha = 0.24;
  city.draw(ctx, 0, L.horizon, L.w, L.h - L.horizon, .5, .85);
  ctx.restore();
  // Passing sky-bridge pylons with glowing plasma beacons.
  for (let i = Math.ceil((R.camZ + 1) / 3); i * 3 < R.camZ + 44; i++) {
    for (const side of [-1, 1]) {
      const p = project(R, side * 1.38, i * 3);
      if (!p) continue;
      const u = p.s * 0.13;
      ctx.fillStyle = '#0d133b'; ctx.fillRect(p.x - u, p.y - u, 2 * u, L.h);
      ctx.fillStyle = over ? HONEY : (side > 0 ? SKY : PINK); ctx.fillRect(p.x - u, p.y - u, 2 * u, .6 * u);
      ctx.fillStyle = '#fff'; ctx.fillRect(p.x - u / 2, p.y - u, u, .2 * u);
    }
  }
  // the grid beside the road: lines to the vanishing point, and across, moving
  ctx.strokeStyle = rgba(over ? HONEY : PINK, over ? 0.3 : 0.22); ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = -14; k <= 14; k++) {
    if (Math.abs(k) < 2) continue;
    const a = project(R, k * 0.9, R.camZ + 0.6), b = project(R, k * 0.9, R.camZ + 90);
    if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  }
  for (let z = Math.ceil(R.camZ / 2) * 2; z < R.camZ + 70; z += 2) {
    const p = project(R, 0, z);
    if (p) { ctx.moveTo(0, p.y); ctx.lineTo(L.w, p.y); }
  }
  ctx.stroke();
  // the sky-bridge road deck with rich metallic sheen
  const n0 = project(R, -1, R.camZ + 0.6), n1 = project(R, 1, R.camZ + 0.6), f0 = project(R, -1, R.camZ + 120), f1 = project(R, 1, R.camZ + 120);
  const deckG = ctx.createLinearGradient(0, f0.y, 0, n0.y);
  deckG.addColorStop(0, over ? '#2f1c45' : '#1b265c');
  deckG.addColorStop(0.55, '#111d47');
  deckG.addColorStop(1, '#09112e');
  ctx.fillStyle = deckG;
  ctx.beginPath(); ctx.moveTo(n0.x, n0.y); ctx.lineTo(f0.x, f0.y); ctx.lineTo(f1.x, f1.y); ctx.lineTo(n1.x, n1.y); ctx.closePath(); ctx.fill();
  // stripes rushing past
  ctx.fillStyle = over ? 'rgba(255, 200, 70, 0.09)' : '#1b3269';
  for (let z = Math.floor(R.camZ / 3) * 3; z < R.camZ + 60; z += 3) {
    const a0 = project(R, -1, z), a1 = project(R, 1, z), b0 = project(R, -1, z + 1.5), b1 = project(R, 1, z + 1.5);
    if (!a0 || !b0) continue;
    ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(a1.x, a1.y); ctx.closePath(); ctx.fill();
  }
  // Kinetic glowing neon perspective lane energy conduits inlaid into the bridge
  const conduitCol = over ? HONEY : fused ? MINT : SKY;
  for (const cx of [-0.5, 0.5]) {
    const ca = project(R, cx, R.camZ + 0.6), cb = project(R, cx, R.camZ + 96);
    if (ca && cb) {
      ctx.strokeStyle = rgba(conduitCol, over ? 0.36 : 0.22);
      ctx.lineWidth = over ? 4 : 2.5;
      ctx.beginPath(); ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.stroke();
    }
    // Travelling light packets surging down each lane conduit
    const phase = REDUCED ? 0 : (time * (over ? 26 : 16)) % 4;
    for (let z = Math.floor(R.camZ / 4) * 4 + phase; z < R.camZ + 56; z += 4) {
      const a = project(R, cx, z), b = project(R, cx, z + 1.3);
      if (!a || !b) continue;
      ctx.strokeStyle = over ? '#fff4b8' : (cx < 0 ? '#ff7ac6' : '#7ef9ff');
      ctx.lineWidth = Math.max(1.5, a.s * (over ? 0.032 : 0.022));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Plasma wake trail under the fused Titan
  if (S?.phase === 'run' && fused) {
    const wa = project(R, S.x, S.z), wb = project(R, S.x, Math.max(R.camZ + 0.6, S.z - 2.6));
    if (wa && wb) {
      const wg = ctx.createLinearGradient(wa.x, wa.y, wb.x, wb.y);
      wg.addColorStop(0, rgba(over ? HONEY : MINT, 0.72));
      wg.addColorStop(1, rgba(over ? HONEY : MINT, 0));
      ctx.strokeStyle = wg;
      ctx.lineWidth = Math.max(8, wa.s * (over ? 0.28 : 0.18));
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(wa.x, wa.y); ctx.lineTo(wb.x, wb.y); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
  // the middle line and the neon rails
  ctx.strokeStyle = rgba(over ? HONEY : PAPER, over ? 0.55 : 0.35); ctx.lineWidth = 2;
  for (let z = Math.floor(R.camZ / 2) * 2; z < R.camZ + 50; z += 2) {
    const a = project(R, 0, z), b = project(R, 0, z + 0.9);
    if (a && b) { ctx.lineWidth = Math.max(1, a.s * 0.03); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (const side of [-1, 1]) {
    const a = project(R, side * 1.02, R.camZ + 0.6), b = project(R, side * 1.02, R.camZ + 120);
    ctx.strokeStyle = over ? HONEY : (side < 0 ? PINK : SKY); ctx.lineWidth = over ? 5 : 4;
    if (!REDUCED) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = over ? 18 : 11; }
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

function drawWaves(R, S) {
  const waves = S?.titan?.waves;
  if (!waves?.length) return;
  const { ctx } = R;
  for (const w of waves) {
    const q = clamp(w.age / w.maxAge, 0, 1);
    const alpha = (1 - q) * (1 - q * 0.4);
    const zFront = w.z + q * w.reach;
    const isSlam = w.kind === 'shockslam';
    const isRes = w.kind === 'resonance';
    const col = isSlam ? HONEY : isRes ? '#ffe658' : MINT;
    const p = project(R, w.x, zFront, 0.06);
    if (!p) continue;
    const rx = p.s * (isSlam ? 1.15 : isRes ? 0.92 : 0.68) * (0.45 + q * 0.75);
    const ry = rx * 0.28;
    ctx.save();
    drawGlow(ctx, p.x, p.y, rx * 1.1, col, alpha * (isSlam ? 0.55 : 0.35));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(2, p.s * (isSlam ? 0.075 : 0.045) * (1 - q * 0.5));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, TAU);
    ctx.stroke();
    if (isSlam || isRes) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, p.s * 0.025);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - ry * 0.4, rx * 0.76, ry * 0.68, 0, Math.PI, TAU);
      ctx.stroke();
      // Seismic wall sweep across full track width during Shockslam
      if (isSlam) {
        const a = project(R, -1.04, zFront, 0), b = project(R, 1.04, zFront, 0);
        const c = project(R, 1.04, zFront, 0.72 * (1 - q * 0.5)), d = project(R, -1.04, zFront, 0.72 * (1 - q * 0.5));
        if (a && c) {
          ctx.fillStyle = rgba(HONEY, alpha * 0.34);
          quad(ctx, a, b, c, d); ctx.fill();
          ctx.strokeStyle = '#fff5bd'; ctx.lineWidth = Math.max(2, a.s * 0.035); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}

function quad(ctx, a, b, c, d) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); }

function drawGates(R, it, selected) {
  const { ctx } = R;
  for (let side = 0; side < 2; side++) {
    const x0 = side ? 0.03 : -0.97, x1 = side ? 0.97 : -0.03;
    const op = it.ops[side];
    const good = isGood(op);
    const chosen = it.done && it.side === side;
    const fade = it.done ? (chosen ? 0.25 : 0.55) : 1;
    const a = project(R, x0, it.z, 0), b = project(R, x1, it.z, 0), c = project(R, x1, it.z, 0.78), d = project(R, x0, it.z, 0.78);
    if (!a || !c) continue;
    ctx.globalAlpha = fade;
    ctx.fillStyle = rgba(good ? (op.t === 'x' ? SKY : MINT) : RED, 0.42);
    quad(ctx, a, b, c, d); ctx.fill();
    ctx.lineWidth = Math.max(1.5, a.s * 0.025); ctx.strokeStyle = good ? (op.t === 'x' ? SKY : MINT) : RED; ctx.stroke();
    // the posts
    ctx.fillStyle = INK;
    for (const p of [a, b]) ctx.fillRect(p.x - a.s * 0.02, p.y - a.s * 0.82, a.s * 0.04, a.s * 0.82);
    if (side === selected) {
      ctx.lineWidth = Math.max(3, a.s * 0.045); ctx.strokeStyle = HONEY;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // its maths
    const size = Math.max(9, a.s * 0.34);
    ctx.font = `900 ${size}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tx = (a.x + b.x) / 2, ty = (a.y + d.y) / 2;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.16); ctx.strokeStyle = INK; ctx.strokeText(opText(op), tx, ty);
    ctx.fillStyle = PAPER; ctx.fillText(opText(op), tx, ty);
    ctx.globalAlpha = 1;
  }
}
function drawSaw(R, it, time) {
  const { ctx } = R;
  const x = sawX(it, time);
  const rail0 = project(R, -0.98, it.z, 0.05), rail1 = project(R, 0.98, it.z, 0.05);
  const p = project(R, x, it.z, TUNE.saw);
  if (!p || !rail0) return;
  ctx.strokeStyle = rgba(PAPER, 0.4); ctx.lineWidth = Math.max(1, p.s * 0.02);
  ctx.beginPath(); ctx.moveTo(rail0.x, rail0.y); ctx.lineTo(rail1.x, rail1.y); ctx.stroke();
  const r = TUNE.saw * p.s, spin = time * 14;
  ctx.fillStyle = '#c9c4dd'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) { const a = spin + (i / 24) * TAU, rr = i % 2 ? r : r * 0.8; ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
}
function drawWall(R, it) {
  const { ctx } = R;
  for (const [x0, x1] of [[-1, it.gap[0]], [it.gap[1], 1]]) {
    if (x1 - x0 < 0.01) continue;
    const a = project(R, x0, it.z, 0), b = project(R, x1, it.z, 0), c = project(R, x1, it.z, 0.42), d = project(R, x0, it.z, 0.42);
    if (!a) continue;
    ctx.globalAlpha = it.done ? 0.4 : 1;
    ctx.fillStyle = '#ff6b5e'; quad(ctx, a, b, c, d); ctx.fill();
    ctx.lineWidth = Math.max(1.5, a.s * 0.02); ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo((a.x + d.x) / 2, (a.y + d.y) / 2); ctx.lineTo((b.x + c.x) / 2, (b.y + c.y) / 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
function drawPit(R, it, time) {
  const { ctx } = R;
  const a = project(R, Math.max(-1, it.x[0]), it.z), b = project(R, Math.min(1, it.x[1]), it.z), c = project(R, Math.min(1, it.x[1]), it.z1), d = project(R, Math.max(-1, it.x[0]), it.z1);
  if (!a || !d) return;
  ctx.fillStyle = '#05020f'; quad(ctx, a, b, c, d); ctx.fill();
  ctx.strokeStyle = Math.floor(time * 6) % 2 ? PINK : SKY; ctx.lineWidth = Math.max(1.5, a.s * 0.02); ctx.stroke();
  const m = project(R, (it.x[0] + it.x[1]) / 2, (it.z + it.z1) / 2);
  if (m) { ctx.fillStyle = rgba(PINK, 0.8); ctx.font = `900 ${Math.max(8, m.s * 0.16)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('404', m.x, m.y); }
}
function drawGem(R, it, time) {
  if (it.done) return;
  const { ctx } = R;
  const p = project(R, it.x, it.z, 0.16 + Math.sin(time * 4 + it.id) * 0.04);
  if (!p) return;
  const r = 0.075 * p.s;
  ctx.fillStyle = HONEY; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.2);
  ctx.beginPath(); ctx.moveTo(p.x, p.y - r * 1.3); ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x, p.y + r * 1.3); ctx.lineTo(p.x - r, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
}
// a little parameter: a round body, a head, a dot of light
function unit(ctx, x, y, r, color, bob) {
  if (runner(ctx, x, y, r, color === RED, bob)) return;
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y - r * 0.9 - bob, r * 1.15, 0, TAU); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y - r * 0.9 - bob, r * 0.92, 0, TAU); ctx.fill();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 1.2 - bob, r * 0.26, 0, TAU); ctx.fill();
}
function drawRival(R, it, time) {
  const { ctx } = R;
  if (it.done) return;
  const f = formation(it.n);
  const m = Math.min(it.n, 160);
  const pts = [];
  for (let i = 0; i < m; i++) { const u = unitAt(i, f); const p = project(R, u.x, it.z + 0.4 + Math.abs(u.z)); if (p) pts.push([p, i]); }
  pts.sort((a, b) => a[0].y - b[0].y);
  for (const [p, i] of pts) unit(ctx, p.x, p.y, Math.max(1.6, p.s * 0.036), RED, Math.abs(Math.sin(time * 9 + i)) * p.s * 0.01);
  const top = project(R, 0, it.z + 0.4, 0.5);
  if (top) pill(ctx, top.x, top.y, params(it.n), RED, Math.max(11, top.s * 0.13));
}
function pill(ctx, x, y, text, fill, size) {
  ctx.font = `900 ${size}px ${DISPLAY}`;
  const w = ctx.measureText(text).width + size * 0.9, h = size * 1.45;
  ctx.fillStyle = INK; roundRect(ctx, x - w / 2, y - h / 2 + 3, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + size * 0.05);
}
function drawStairs(R, S, time) {
  const { ctx } = R;
  if (S.endless) return;
  for (let i = TUNE.steps - 1; i >= 0; i--) {
    const z = S.length + 1.2 + i * 0.9, y = (i + 1) * 0.16;
    const a = project(R, -1, z, y), b = project(R, 1, z, y), c = project(R, 1, z + 0.9, y), d = project(R, -1, z + 0.9, y);
    const fa = project(R, -1, z, y - 0.16), fb = project(R, 1, z, y - 0.16);
    if (!a || !fa) continue;
    const reached = S.step > i;
    const hue = ['#ff4da6', '#ff6b8a', '#ff8a5c', '#ffb347', '#ffc933', '#d9f05a', '#8ff06a', '#3ff0c3', '#59c8ff', '#9b7bff'][i];
    ctx.fillStyle = reached ? hue : rgba(hue, 0.55);
    quad(ctx, fa, fb, b, a); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = reached ? PAPER : '#2b1660'; quad(ctx, a, b, c, d); ctx.fill(); ctx.stroke();
    ctx.font = `900 ${Math.max(8, a.s * 0.13)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK; ctx.fillText(`×${MULTS[i]}`, (fa.x + fb.x) / 2, (fa.y + a.y) / 2);
    if (reached) for (let k = 0; k < Math.min(S.cost, 12); k++) {
      const p = project(R, -0.8 + (k / 11) * 1.6, z + 0.45, y);
      if (p) unit(ctx, p.x, p.y, Math.max(1.5, p.s * 0.03), MINT, 0);
    }
  }
  const banner = project(R, 0, S.length + 1.2 + TUNE.steps * 0.9 + 0.4, TUNE.steps * 0.16 + 0.55);
  if (banner) pill(ctx, banner.x, banner.y, 'BENCHMARK', HONEY, Math.max(10, banner.s * 0.16));
}

export function draw(R, S, dt, { time = 0, attract = false } = {}) {
  const { ctx, L } = R;
  if (!L) return;
  const f = formation(S.n);
  const finaleClimb = S.phase === 'finale' || S.phase === 'won' ? Math.min(S.step, TUNE.steps) * 0.9 : 0;
  const lead = S.z + finaleClimb;
  R.camZ = lead - L.d0;
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  ctx.save();
  R.shake.apply(ctx, L.w / 2, L.h / 2);
  sky(R, S, time);
  ground(R, S, time);
  drawStairs(R, S, time);
  drawWaves(R, S);
  const fork = S.fork;
  if (fork && S.phase === 'run' && fork.z < S.length && fork.z - S.z < 16) {
    for (const side of [-1, 1]) {
      const p = project(R, side * .5, fork.z), col = side < 0 ? SKY : HONEY;
      quad(ctx, project(R, side * .98, fork.z - .68), project(R, side * .02, fork.z - .68),
        project(R, side * .02, fork.z + .69), project(R, side * .98, fork.z + .69));
      ctx.fillStyle = rgba(col, .56); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      if (p.s > 36) pill(ctx, p.x, p.y, side < 0 ? 'GUARD' : '×3', col, Math.max(10, p.s * .16));
    }
  }
  // what's on the track, far to near
  const vis = S.items.filter((it) => it.z > R.camZ + 0.4 && it.z < R.camZ + 60).sort((a, b) => b.z - a.z);
  if (S.titan && S.titan.next < S.length && S.titan.next < S.z + 24) {
    vis.push({ kind: 'sentry', z: S.titan.next });
    vis.sort((a,b) => b.z - a.z);
  }
  const guide = !attract && !DEMO && S.phase === 'run' && !S.over;
  let next = null;
  if (guide) {
    for (const it of vis) {
      if (it.kind === 'gates' && !it.done && it.z - S.z < 10) next = it;
    }
  }
  // The lead units can get close to a rail while the middle is still clear.
  if (guide && Math.abs(S.x) + f.r > TUNE.edge - 0.06) {
    const side = Math.sign(S.x);
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const z = S.z + 0.55 + i * 0.52;
      const p = project(R, side * 0.93, z);
      const d = p.s * 0.064;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - d); ctx.lineTo(p.x - side * d, p.y); ctx.lineTo(p.x, p.y + d);
      ctx.strokeStyle = INK; ctx.lineWidth = d * 0.85; ctx.stroke();
      ctx.strokeStyle = HONEY; ctx.lineWidth = d * 0.46; ctx.stroke();
    }
  }
  let drewCrowd = false;
  const crowd = () => {
    drewCrowd = true;
    if (S.phase === 'run' && S.titan?.fused) {
      armor(ctx, project(R, S.x, lead), time, false, REDUCED, S.titan, S.titan.next - S.z);
      return;
    }
    if (fork?.hits && S.phase === 'run') {
      const p = project(R, S.x, lead), r = p.s * (f.r + .13);
      ctx.fillStyle = fork.guard ? '#3ab9ff39' : '#ffcc3333';
      ctx.strokeStyle = fork.guard ? SKY : HONEY; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * .68, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + (REDUCED ? 0 : time * 3);
        ctx.beginPath(); ctx.arc(p.x + r * Math.cos(a), p.y + r * .68 * Math.sin(a), 3, 0, TAU); ctx.fill();
      }
    }
    const m = Math.min(S.n, MAXU);
    const k = 1 - Math.exp(-dt * 10);
    if (R.uready < m) { for (let i = R.uready; i < m; i++) { const u = unitAt(i, f); R.ux[i] = u.x; R.uz[i] = u.z + 0.6; } R.uready = m; }
    R.uready = Math.min(R.uready, Math.max(m, 0));
    const pts = [];
    const climbY = S.phase === 'finale' || S.phase === 'won' ? Math.min(S.step, TUNE.steps) * 0.16 : 0;
    for (let i = 0; i < m; i++) {
      const u = unitAt(i, f);
      R.ux[i] += (u.x - R.ux[i]) * k; R.uz[i] += (u.z - R.uz[i]) * k;
      const p = project(R, S.x + R.ux[i], lead + R.uz[i], climbY);
      if (p) pts.push([p, i]);
    }
    pts.sort((a, b) => a[0].y - b[0].y);
    const boost = S.n > MAXU ? Math.min(1.6, 1 + Math.log10(S.n / MAXU) * 0.6) : 1;
    for (const [p, i] of pts) unit(ctx, p.x, p.y, Math.max(1.6, p.s * 0.036 * boost), i % 9 === 0 ? HONEY : MINT, S.over ? 0 : Math.abs(Math.sin(time * 14 + i * 1.7)) * p.s * 0.022);
    const head = project(R, S.x, lead - f.r * f.depth * 0.62 - 0.1, 0.48 + climbY);
    if (head) pill(ctx, head.x, head.y - 8, params(S.n), S.n >= 100 ? HONEY : MINT, clamp(head.s * 0.12, 14, 30));
  };
  for (const it of vis) {
    if (!drewCrowd && it.z < lead - 0.2) crowd();
    switch (it.kind) {
      case 'sentry': armor(ctx, project(R, 0, it.z), time, true, REDUCED, S.titan, it.z - S.z); break;
      case 'gates': drawGates(R, it, it === next ? gateSide(S.x) : -1); break;
      case 'saw': drawSaw(R, it, time); break;
      case 'wall': drawWall(R, it); break;
      case 'pit': drawPit(R, it, time); break;
      case 'gem': drawGem(R, it, time); break;
      case 'rival': drawRival(R, it, time); break;
      default: break;
    }
  }
  if (!drewCrowd) crowd();
  R.parts.draw(ctx);
  if (!REDUCED) R.motes.draw(ctx, L.w, L.h, S.titan?.overdrive?.active ? 0.72 : 0.46);
  R.floats.draw(ctx);
  // Anime speed-lines on Perfect Counters, Resonance, Titan fused sprint & Overdrive
  if (!REDUCED && !attract && S.phase === 'run' && S.titan) {
    const over = S.titan.overdrive?.active;
    const counterBurst = S.titan.hit > 0.16 && S.titan.perfect;
    const intensity = over ? 0.65 : counterBurst ? (S.titan.resonance ? 0.75 : 0.48) : S.titan.fused ? 0.18 : 0;
    if (intensity > 0) {
      drawSpeedLines(ctx, L.w, L.h, time * (over ? 2.2 : 1.4), over || S.titan.resonance ? '#ffe658' : '#7ef9ff', intensity);
    }
  }
  drawVignette(ctx, L.w, L.h, S.titan?.overdrive?.active ? '#2b1604' : '#08031c', S.titan?.overdrive?.active ? 0.42 : 0.34);
  R.callouts.draw(ctx, L.w, L.h);
  if (S.titan && !attract && S.phase === 'run') meter(ctx, L, S, pill);
  if (fork && S.phase === 'run' && !DEMO) {
    const label = !fork.hits ? '◀ GUARD     ×3 CRYSTALS ▶' : fork.guard ? 'GUARD' : '×3 CRYSTALS';
    pill(ctx, L.cx, L.top + 17, label, fork.guard ? SKY : HONEY, 13);
  }
  ctx.restore();
  if (attract) { ctx.fillStyle = 'rgba(15, 8, 38, .42)'; ctx.fillRect(0, 0, L.w, L.h); }
  if (!REDUCED) R.flashFx.draw(ctx, L.w, L.h);
  if (R.flash > 0 && !REDUCED) { ctx.globalAlpha = Math.min(0.45, R.flash); ctx.fillStyle = R.flashColor; ctx.fillRect(0, 0, L.w, L.h); ctx.globalAlpha = 1; }
}

// ---------- effects ----------
const FONT = `900 1em ${DISPLAY}`;
export const fx = {
  fork(R, S, e) {
    const p = project(R, S.x, S.z);
    R.parts.burst({ x: p.x, y: p.y, count: 30, speed: [85, 220], life: [.35, .68], size: [2, 6], colors: [e.guard ? SKY : HONEY, PAPER], shape: 'star' });
  },
  gate(R, S, e) {
    const p = project(R, e.side ? 0.5 : -0.5, e.z, 0.4) || { x: R.L.cx, y: R.L.playerY - 80, s: 100 };
    const good = e.after >= e.before;
    R.floats.add({ x: p.x, y: R.L.playerY - R.L.s0 * 0.9, text: `${opText(e.op)}  ${params(e.after)}`, color: good ? MINT : RED, size: 30, life: 1, rise: 60, font: FONT });
    R.parts.burst({ x: p.x, y: R.L.playerY - R.L.s0 * 0.4, count: good ? 26 : 14, speed: [100, 360], life: [0.4, 0.9], size: [3, 8], colors: good ? [MINT, SKY, PAPER] : [RED, PINK], shape: good ? 'star' : 'square', spin: 8, drag: 2 });
    if (!good) { R.shake.kick(0.3); R.flash = 0.2; R.flashColor = RED; } else if (e.op.t === 'x') R.shake.kick(0.12);
  },
  lost(R, S, e) {
    const p = project(R, S.x, S.z, 0.1);
    if (!p) return;
    R.parts.burst({ x: p.x + (Math.random() - 0.5) * p.s * 0.6, y: p.y - 6, count: Math.min(10, 2 + e.k), speed: [60, 220], life: [0.3, 0.7], size: [2, 5], colors: [MINT, PAPER], gravity: 600, shape: 'square', spin: 6 });
  },
  clash(R, S) {
    const p = project(R, S.x, S.z + 0.9, 0.12);
    if (p) R.parts.burst({ x: p.x + (Math.random() - 0.5) * p.s * 0.5, y: p.y, count: 3, speed: [80, 260], life: [0.15, 0.35], size: [2, 5], colors: [HONEY, PAPER, RED], shape: 'spark' });
  },
  gem(R, S, e) {
    const p = project(R, e.x, e.z, 0.16);
    if (p) { R.parts.burst({ x: p.x, y: p.y, count: 8, speed: [60, 180], life: [0.3, 0.6], size: [2, 5], colors: [HONEY, PAPER], shape: 'star' }); R.floats.add({ x: p.x, y: p.y - 10, text: `+${e.v}`, color: HONEY, size: 16, life: 0.7, rise: 30, font: FONT }); }
  },
  smash(R, S, e = {}) {
    const p = project(R, S.x, S.z + 0.4, 0.25) || { x: R.L.cx, y: R.L.playerY - 70, s: 120 };
    const isRes = Boolean(e.resonance);
    const isPerf = Boolean(e.perfect);
    // Shockwave dust plumes + directional sparks
    R.parts.burst({ x: p.x, y: p.y + 18, count: isRes ? 44 : isPerf ? 30 : 18, speed: [110, isRes ? 460 : 340], life: [0.38, 0.92], size: [6, isRes ? 18 : 13], colors: isRes ? [HONEY, '#fff7cc', MINT] : [MINT, PAPER, SKY], shape: 'ring', drag: 3.5 });
    R.parts.burst({ x: p.x, y: p.y, count: isRes ? 36 : 22, speed: [160, 520], life: [0.3, 0.72], size: [3, 8], colors: isRes ? [HONEY, '#fff', PINK] : [MINT, HONEY, PAPER], shape: 'star', spin: 10 });
    if (isRes) {
      R.hitstop.hit(0.085);
      R.shake.kick(0.55);
      R.flashFx.trigger(HONEY, 0.34, 0.26);
      R.callouts.show('PERFECT RESONANCE!', { sub: '+40% CROWD · OVERDRIVE SURGE', color: HONEY, size: 34, life: 1.15 });
    } else if (isPerf) {
      R.hitstop.hit(0.055);
      R.shake.kick(0.36);
      R.flashFx.trigger(MINT, 0.24, 0.2);
      R.callouts.show('COUNTER!', { sub: '+25% CROWD · FULL CELL', color: MINT, size: 30, life: 0.95 });
    } else {
      R.shake.kick(0.24);
      R.floats.add({ x: p.x, y: p.y - 30, text: 'SENTRY SMASH!', color: MINT, size: 26, life: 0.9, rise: 44, font: FONT });
    }
  },
  shockslam(R, S, e = {}) {
    const p = project(R, S.x, S.z + 0.5, 0.15) || { x: R.L.cx, y: R.L.playerY - 40, s: 130 };
    R.hitstop.hit(0.11);
    R.shake.kick(0.75);
    R.flashFx.trigger(HONEY, 0.44, 0.32);
    // Massive seismic dust plumes + golden starburst shockwave
    R.parts.burst({ x: p.x, y: p.y, count: 56, speed: [140, 580], life: [0.45, 1.05], size: [8, 22], colors: [HONEY, '#fff7cc', MINT, PINK], shape: 'ring', drag: 3 });
    R.parts.burst({ x: p.x, y: p.y - 12, count: 48, speed: [180, 620], life: [0.35, 0.9], size: [4, 10], colors: [HONEY, PAPER, SKY], shape: 'star', spin: 12 });
    const sub = e.cleared ? `${e.cleared} OBSTACLE${e.cleared > 1 ? 'S' : ''} SHATTERED · 2× SCORE` : 'SEISMIC WAVE · 2× SCORE';
    R.callouts.show('TITAN SHOCKSLAM!', { sub, color: HONEY, size: 38, life: 1.35 });
  },
  overdriveReady(R) {
    R.callouts.show('TITAN OVERDRIVE READY', { sub: 'PRESS [E] OR TAP METER FOR SHOCKSLAM', color: HONEY, size: 24, life: 1.15 });
  },
  beat(R) { R.floats.add({ x: R.L.cx, y: R.L.playerY - R.L.s0 * 1.1, text: 'RIVAL DOWN', color: HONEY, size: 30, life: 1.1, rise: 40, font: FONT }); R.shake.kick(0.2); },
  step(R, S, e) {
    R.floats.add({ x: R.L.cx, y: R.L.playerY - R.L.s0 * 1.2, text: `×${e.mult}`, color: HONEY, size: 30 + e.step * 2, life: 0.7, rise: 40, font: FONT });
    R.parts.burst({ x: R.L.cx, y: R.L.playerY - R.L.s0 * 0.6, count: 10, speed: [80, 240], life: [0.3, 0.6], size: [3, 7], colors: [HONEY, MINT, PAPER], shape: 'star' });
  },
  won(R) {
    for (let i = 0; i < 5; i++) R.parts.burst({ x: R.L.w * (0.1 + i * 0.2), y: R.L.horizon + 20, count: 22, speed: [160, 480], life: [0.8, 1.6], size: [5, 10], colors: [HONEY, PINK, MINT, SKY, PAPER], gravity: 420, shape: 'square', spin: 10, angle: [-Math.PI * 0.95, -Math.PI * 0.05] });
  },
  lose(R) { R.shake.kick(0.6); R.flash = 0.35; R.flashColor = RED; },
  update(R, dt, boost = 1) {
    R.parts.update(dt); R.floats.update(dt); R.shake.update(dt);
    R.flashFx.update(dt); R.callouts.update(dt);
    R.motes.update(dt, boost);
    R.flash = Math.max(0, R.flash - dt * 2);
  },
  reset(R) { R.parts.clear(); R.floats.clear(); R.callouts.clear(); R.hitstop.clear(); R.flash = 0; R.uready = 0; },
};
