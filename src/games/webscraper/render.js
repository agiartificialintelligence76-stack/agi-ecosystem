// WEB SCRAPER: the picture. A little city seen from above at a slant (its streets and blocks drawn once into a map, its
// things drawn every frame as small extruded stickers), the portals as glowing swirls in the ground, things tipping in
// and spinning down as they fall, names and sizes over the portals, arrows at the screen's edge pointing at rivals.
import { Particles, FloatText, Shake, Hitstop, Flash, Callouts, AmbientMotes, drawGlow, drawVignette, drawSpeedLines, roundRect, clamp, rgba, shade, TAU } from '../kit/fx.js';
import { backdrop } from '../kit/backdrop.js';
import { cast } from '../kit/cast.js';
import { network } from './spindle.js';
import { DEMO, REDUCED } from '../kit/env.js';
import { TYPES, canSwallow } from './rules.js';

const weaver = cast('webscraper');
const conservatory = backdrop('/images/games/scenes/webscraper.webp');
const INK = '#170a36', PAPER = '#fffaf0', GOLD = '#ffd24a', MINT = '#3ff0c3', ROSE = '#ff68b3';
const DISPLAY = "'AK Display', 'Arial Black', system-ui, sans-serif";
const PX = 14;   // the map's pixels per metre

export function createRenderer(canvas) {
  return {
    canvas, ctx: canvas.getContext('2d'), L: null, map: null, mapFor: null,
    cam: { x: 38, y: 38, view: 16 },
    parts: new Particles(800), floats: new FloatText(), shake: new Shake({ max: 12 }),
    hitstop: new Hitstop(), flashFx: new Flash(), callouts: new Callouts(),
    motes: new AmbientMotes(44, { style: 'dust', colors: ['#7ef9d6', '#ffd966', '#d8a6ff', '#fff8d6'], seed: 4040 }),
    flash: 0,
  };
}
export function layout(R, { w, h, dpr, top }) { R.L = { w, h, dpr, top }; return R.L; }

// the conservatory floor & stained-glass blocks, drawn once per city with luminous translucency
function mapOf(R, city) {
  if (R.mapFor === city && R.map) return R.map;
  const c = document.createElement('canvas');
  c.width = c.height = city.size * PX;
  const g = c.getContext('2d');
  g.scale(PX, PX);
  // Translucent midnight glasshouse walkway so the moonlit Victorian conservatory backdrop shines through
  g.fillStyle = 'rgba(8, 16, 36, 0.56)'; g.fillRect(0, 0, city.size, city.size);
  // gilded conservatory walkway filigree
  g.strokeStyle = 'rgba(255, 232, 160, 0.34)'; g.lineWidth = 0.12; g.setLineDash([0.85, 0.75]);
  for (let k = 0; k <= city.size; k += city.block) {
    g.beginPath(); g.moveTo(0, k + city.road / 2); g.lineTo(city.size, k + city.road / 2); g.moveTo(k + city.road / 2, 0); g.lineTo(k + city.road / 2, city.size); g.stroke();
  }
  g.setLineDash([]);
  const fill = {
    park: 'rgba(18, 74, 68, 0.74)',
    houses: 'rgba(28, 52, 108, 0.74)',
    downtown: 'rgba(48, 34, 102, 0.76)',
    plaza: 'rgba(84, 38, 90, 0.74)',
  };
  for (const b of city.blocks) {
    const neon = { park: '#4ef5b8', houses: '#57ccff', downtown: '#b89eff', plaza: '#ff7ec0' }[b.kind];
    g.shadowColor = neon; g.shadowBlur = 16;
    g.fillStyle = rgba(neon, 0.85); roundRect(g, b.x - 0.34, b.y - 0.34, b.w + 0.68, b.h + 0.68, 0.8); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(16, 20, 48, 0.86)'; roundRect(g, b.x - .2, b.y - .2, b.w + .4, b.h + .4, .7); g.fill();
    g.fillStyle = fill[b.kind] || 'rgba(56, 94, 88, 0.75)'; roundRect(g, b.x, b.y, b.w, b.h, 0.6); g.fill();
    // Victorian gilded conservatory border trim
    g.strokeStyle = 'rgba(255, 224, 130, 0.45)'; g.lineWidth = 0.08;
    roundRect(g, b.x + 0.06, b.y + 0.06, b.w - 0.12, b.h - 0.12, 0.54); g.stroke();
    // Stained-glass mullion pane grid
    g.fillStyle = 'rgba(232, 255, 255, 0.18)';
    for (let i = 0; i < 8; i++) {
      g.fillRect(b.x + .5, b.y + i + 1, 8, .06);
      g.fillRect(b.x + i + 1, b.y + .5, .06, 8);
    }
    if (b.kind === 'park') { g.fillStyle = 'rgba(180,255,220,.22)'; for (let i = 0; i < 14; i++) g.fillRect(b.x + ((i * 3.7) % b.w), b.y + ((i * 5.3) % b.h), 0.14, 0.14); }
    if (b.kind === 'plaza') { g.strokeStyle = 'rgba(255, 232, 160, 0.16)'; g.lineWidth = 0.06; for (let x = b.x + 1; x < b.x + b.w; x += 1) { g.beginPath(); g.moveTo(x, b.y); g.lineTo(x, b.y + b.h); g.stroke(); } }
    if (b.kind === 'downtown') { g.fillStyle = 'rgba(23,10,54,.12)'; g.fillRect(b.x + 0.6, b.y + 0.6, b.w - 1.2, b.h - 1.2); }
  }
  // gilded crossings
  g.fillStyle = 'rgba(255, 244, 210, 0.48)';
  for (let y = 0; y < city.size; y += city.block) for (let x = 0; x < city.size; x += city.block) for (let i = 0; i < 4; i++) g.fillRect(x + city.road + 0.2 + i * 0.5, y + 0.4, 0.25, city.road - 0.8);
  R.map = c; R.mapFor = city;
  return c;
}

// ---------- things ----------
function box(ctx, x, y, w, d, h, color, s, { windows = false, cab = false } = {}) {
  const hh = h * s * (windows ? .67 : .42);
  const X = x - w / 2, Y = y - d / 2;
  ctx.fillStyle = 'rgba(23, 10, 54, .25)'; roundRect(ctx, X + 0.12 * s, Y + 0.18 * s, w, d, Math.min(w, d) * 0.15); ctx.fill();
  // its front face, then its roof (lifted toward the top of the screen)
  ctx.fillStyle = windows ? '#232246' : shade(color, -0.32);
  ctx.beginPath(); ctx.moveTo(X, Y + d); ctx.lineTo(X + w, Y + d); ctx.lineTo(X + w, Y + d - hh); ctx.lineTo(X, Y + d - hh); ctx.closePath(); ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.05); ctx.strokeStyle = INK; ctx.stroke();
  if (windows && hh > 6) {
    ctx.fillStyle = '#ffe198';
    const rows = Math.max(1, Math.floor(hh / (s * 0.5))), cols = Math.max(1, Math.floor(w / (s * 0.6)));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) ctx.fillRect(X + (c + 0.3) * (w / cols), Y + d - hh + (r + 0.3) * (hh / rows), (w / cols) * 0.4, (hh / rows) * 0.4);
  }
  ctx.fillStyle = color; roundRect(ctx, X, Y - hh, w, d, Math.min(w, d) * 0.12); ctx.fill(); ctx.stroke();
  if (windows) {
    ctx.fillStyle = '#312b61'; ctx.fillRect(x - w * .34, Y - hh + d * .16, w * .42, d * .25);
    ctx.fillStyle = '#fffbd5'; ctx.fillRect(x - w * .34, Y - hh + d * .16, w * .42, d * .06);
    ctx.fillStyle = '#22234c'; ctx.fillRect(x + w * .12, Y - hh + d * .28, .08 * s, -.6 * s);
    ctx.fillStyle = '#ff5d8b'; ctx.beginPath(); ctx.arc(x + w * .12, Y - hh + d * .28 - .6 * s, .1 * s, 0, TAU); ctx.fill();
  }
  if (cab) { ctx.fillStyle = 'rgba(23, 10, 54, .55)'; roundRect(ctx, X + w * 0.28, Y - hh + d * 0.18, w * 0.4, d * 0.64, Math.min(w, d) * 0.15); ctx.fill(); }
}
function thing(ctx, it, sx, sy, s, t) {
  const T = TYPES[it.type];
  const r = T.r * s;
  if (T.rect) {
    let [w, d] = T.rect;
    if (Math.abs(Math.sin(it.a)) > 0.7) [w, d] = [d, w];
    const big = it.type === 'house' || it.type === 'shop' || it.type === 'office' || it.type === 'tower' || it.type === 'servers';
    box(ctx, sx, sy, w * s, d * s, T.h, T.color, s, { windows: big, cab: it.type === 'car' || it.type === 'van' || it.type === 'bus' || it.type === 'truck' });
    if (it.type === 'billboard') { ctx.fillStyle = PAPER; ctx.font = `900 ${Math.max(6, s * 0.36)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AGI', sx, sy - T.h * s * 0.42); }
    return;
  }
  ctx.fillStyle = 'rgba(23, 10, 54, .25)'; ctx.beginPath(); ctx.ellipse(sx + r * 0.15, sy + r * 0.25, r, r * 0.6, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.045); ctx.strokeStyle = INK;
  switch (it.type) {
    case 'tree': case 'bush': {
      if (it.type === 'tree') { ctx.fillStyle = '#7a4a2a'; ctx.fillRect(sx - r * 0.12, sy - r * 0.9, r * 0.24, r * 0.9); }
      const lift = it.type === 'tree' ? r * 0.9 : r * 0.2;
      ctx.fillStyle = T.color; ctx.beginPath(); ctx.arc(sx, sy - lift, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - lift - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
      break;
    }
    case 'lamp': case 'sign':
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, s * 0.07); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - T.h * s * 0.6); ctx.stroke();
      ctx.fillStyle = T.color; ctx.beginPath(); ctx.arc(sx, sy - T.h * s * 0.6, r * 0.9, 0, TAU); ctx.fill(); ctx.lineWidth = Math.max(1, s * 0.04); ctx.stroke();
      break;
    case 'cone':
      ctx.fillStyle = T.color; ctx.beginPath(); ctx.moveTo(sx, sy - r * 2); ctx.lineTo(sx + r, sy); ctx.lineTo(sx - r, sy); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAPER; ctx.fillRect(sx - r * 0.5, sy - r * 0.9, r, r * 0.3);
      break;
    case 'fountain':
      ctx.fillStyle = '#d8d0ec'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = T.color; ctx.beginPath(); ctx.arc(sx, sy, r * 0.75, 0, TAU); ctx.fill();
      ctx.strokeStyle = PAPER; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.arc(sx, sy, r * (0.3 + ((t * 0.6) % 0.4)), 0, TAU); ctx.stroke();
      break;
    case 'statue':
      box(ctx, sx, sy, r * 1.1, r * 1.1, 0.8, '#d8d0ec', s);
      if (weaver.image?.naturalWidth) {
        // A framed bronze crest on a pedestal is scenery. Reserve the full
        // golden spider for a charged runner.
        box(ctx, sx, sy - r * .25, r * .6, r * .55, 1.6, '#9474ab', s);
        const cy = sy - r * .4 - s * .83;
        ctx.beginPath(); ctx.arc(sx, cy, r * .56, 0, TAU);
        ctx.fillStyle = '#301936'; ctx.fill();
        ctx.strokeStyle = '#efa13c'; ctx.lineWidth = r * .11; ctx.stroke();
        weaver.draw(ctx, 3, sx, cy, r * .94);
        break;
      }
      ctx.fillStyle = T.color; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.ellipse(sx, sy - r * 1.3, r * 0.32, r * 0.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy - r * 2.1, r * 0.28, 0, TAU); ctx.fill(); ctx.stroke();
      break;
    default:
      ctx.fillStyle = T.color; roundRect(ctx, sx - r * 0.8, sy - r * 1.4, r * 1.6, r * 1.5, r * 0.35); ctx.fill(); ctx.stroke();
  }
}

function portal(ctx, x, y, r, color, t, you) {
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  g.addColorStop(0, '#000000'); g.addColorStop(0.75, '#120828'); g.addColorStop(1, '#2a1660');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // a slow swirl inside
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.strokeStyle = rgba(color === 'rainbow' ? '#ff4da6' : color, 0.35); ctx.lineWidth = Math.max(1.5, r * 0.06);
  for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let a = 0; a < 5.5; a += 0.25) { const rr = r * (0.15 + a / 7); const aa = a + t * (you ? 2.4 : 2) + (k * TAU) / 3; ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = Math.max(2.5, r * 0.09);
  ctx.strokeStyle = color === 'rainbow' ? `hsl(${(t * 120) % 360} 95% 62%)` : color;
  if (!REDUCED) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = Math.min(24, r * 0.6); }
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r + ctx.lineWidth, 0, TAU); ctx.stroke();
}
function tag(ctx, x, y, text, fill, size) {
  ctx.font = `900 ${size}px ${DISPLAY}`;
  const w = ctx.measureText(text).width + size * 0.9, h = size * 1.5;
  ctx.fillStyle = INK; roundRect(ctx, x - w / 2, y - h / 2 + 2.5, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1);
}

// A shape as well as a color so the signal never depends on the portal skin.
function sizeBadge(ctx, me, rival, x, y) {
  const threat = canSwallow(rival, me);
  if (!threat && !canSwallow(me, rival)) return;
  ctx.fillStyle = threat ? '#ff7386' : '#77ffcd';
  ctx.lineWidth = 2; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `900 14px ${DISPLAY}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(threat ? '!' : '+', x, y + 1);
}
export function draw(R, S, dt, { time = 0, rim = '#3ff0c3', attract = false } = {}) {
  const { ctx, L } = R;
  if (!L) return;
  const me = S.me;
  // the camera follows her portal and zooms out as it grows
  const playH0 = L.h - L.top;
  const view = clamp(15 + me.r * 5.5, 15, S.size * 0.7);
  R.cam.view += (view - R.cam.view) * (1 - Math.exp(-dt * 2.5));
  if (me.dead <= 0) { R.cam.x += (me.x - R.cam.x) * (1 - Math.exp(-dt * 6)); R.cam.y += (me.y - R.cam.y) * (1 - Math.exp(-dt * 6)); }
  const playH = L.h - L.top;
  const s = Math.min(L.w, playH) / R.cam.view;
  // (the camera stays over the city: no void past its edge, unless the city is smaller than the screen)
  const hw = L.w / 2 / s, hh = playH / 2 / s;
  R.cam.x = S.size > hw * 2 ? clamp(R.cam.x, hw, S.size - hw) : S.size / 2;
  R.cam.y = S.size > hh * 2 ? clamp(R.cam.y, hh, S.size - hh) : S.size / 2;
  const ox = L.w / 2 - R.cam.x * s, oy = L.top + playH / 2 - R.cam.y * s;
  const toS = (x, y) => ({ x: ox + x * s, y: oy + y * s });
  const over = Boolean(S.silk?.overdrive?.active);
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  ctx.fillStyle = '#0c132a'; ctx.fillRect(0, 0, L.w, L.h);
  // Showcase the moonlit Victorian glass conservatory backdrop behind the translucent stained-glass floor
  if (conservatory.draw(ctx, 0, 0, L.w, L.h, 0.5, 0.5)) {
    drawGlow(ctx, L.w * 0.5, L.h * 0.28, Math.max(L.w, L.h) * 0.5, over ? GOLD : '#6cf7d6', over ? 0.26 : 0.16);
  }
  ctx.save();
  R.shake.apply(ctx, L.w / 2, L.h / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapOf(R, S.city), ox, oy, S.size * s, S.size * s);
  ctx.lineWidth = 4; ctx.strokeStyle = over ? GOLD : '#3e2d6b'; ctx.strokeRect(ox, oy, S.size * s, S.size * s);
  // portals in the ground
  const live = S.holes.filter((h) => h.dead <= 0);
  for (const h of live) { const p = toS(h.x, h.y); portal(ctx, p.x, p.y, h.r * s, h.you ? rim : h.color, time, h.you); }
  // things falling in, inside their portal
  for (const f of S.falling) {
    const k = clamp(f.t / 0.5, 0, 1), h = f.h;
    const p = toS(f.x + (h.x - f.x) * k * 0.8, f.y + (h.y - f.y) * k * 0.8);
    const hp = toS(h.x, h.y);
    ctx.save(); ctx.beginPath(); ctx.arc(hp.x, hp.y, h.r * s, 0, TAU); ctx.clip();
    ctx.translate(p.x, p.y + k * h.r * s * 0.3); ctx.rotate(k * 2.5); ctx.scale(1 - k * 0.85, 1 - k * 0.85);
    ctx.globalAlpha = 1 - k * 0.6;
    thing(ctx, f.it, 0, 0, s, time);
    ctx.restore();
  }
  // the city's things on screen, back to front
  const half = R.cam.view * 0.5 * Math.max(L.w, playH) / Math.min(L.w, playH) + 4;
  const vis = [];
  for (const it of S.items) if (!it.gone && Math.abs(it.x - R.cam.x) < half && Math.abs(it.y - R.cam.y) < half) vis.push(it);
  vis.sort((a, b) => a.y - b.y);
  for (const it of vis) {
    const p = toS(it.x, it.y);
    // Lower a monument's contrast when the player crosses its footprint.
    const near = S.silk && it.type === 'statue' && Math.hypot(it.x - me.x, it.y - me.y) < 3.5;
    if (near) ctx.globalAlpha = .35;
    thing(ctx, it, p.x, p.y, s, time);
    if (near) ctx.globalAlpha = 1;
  }
  if (!REDUCED) {
    // Soft moonlit conservatory glasshouse shafts & mist droplets
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const bx = L.w * (0.18 + i * 0.32) + Math.sin(time * 0.35 + i) * 28;
      const beam = ctx.createLinearGradient(bx, 0, bx + 90, L.h);
      beam.addColorStop(0, over ? 'rgba(255, 226, 120, 0.085)' : 'rgba(138, 245, 232, 0.065)');
      beam.addColorStop(1, 'rgba(138, 245, 232, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx - 42, 0); ctx.lineTo(bx + 42, 0);
      ctx.lineTo(bx + 140, L.h); ctx.lineTo(bx + 20, L.h);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.beginPath(); ctx.strokeStyle = 'rgba(207, 252, 255, 0.16)'; ctx.lineWidth = 1;
    for (let i = 0; i < 45; i++) {
      const y = (i * 173.2 + time * 420) % L.h, x = (i * 71.7 + L.w - y / 5) % L.w;
      ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9);
    }
    ctx.stroke();
  }
  if (!me.dead && S.magnet > 0) {
    const p = toS(me.x, me.y), r = (me.r + 2.4) * s;
    ctx.fillStyle = '#ffde4433'; ctx.strokeStyle = '#ffe270'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + (REDUCED ? 0 : time * 2);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * .83, a, a + .4); ctx.stroke();
    }
  }
  // Point at the nearest available courier when the route leaves the screen.
  let nearest = null, near = Infinity;
  for (const d of S.drones) {
    if (d.cool) continue;
    const distance = Math.hypot(d.x - me.x, d.y - me.y);
    if (distance < near) { nearest = d; near = distance; }
    const { x, y } = toS(d.x, d.y);
    if (x < -25 || x > L.w + 25 || y < -25 || y > L.h + 40) continue;
    ctx.save(); ctx.translate(x, y);
    const k = clamp(s / 17, .75, 1.5); ctx.scale(k, k);
    ctx.fillStyle = '#ffcf3466'; ctx.strokeStyle = '#ffdf66'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.translate(0, -16 + (REDUCED ? 0 : 2 * Math.sin(time * 6)));
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.fillStyle = '#ffd340';
    for (const side of [-1, 1]) {
      ctx.fillRect(side * 13 - 2, -5, 4, 9);
      ctx.fillStyle = PAPER; roundRect(ctx, side * 13 - 8, -9, 16, 4, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd340';
    }
    roundRect(ctx, -12, -8, 24, 16, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; roundRect(ctx, -8, -4, 16, 7, 3); ctx.fill();
    ctx.fillStyle = PAPER; ctx.fillRect(-5, -3, 3, 4); ctx.fillRect(2, -3, 3, 4);
    ctx.restore();
    if (!DEMO && S.catches === 0) tag(ctx, x, y - 43, 'CATCH', '#ffd340', 10);
  }
  if (nearest && !S.silk && !DEMO && !attract && !me.dead && !S.magnet) {
    const q = toS(nearest.x, nearest.y);
    if (q.x < 0 || q.x > L.w || q.y < L.top || q.y > L.h) {
      const p = toS(me.x, me.y), r = Math.max(35, me.r * s + 25);
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
      ctx.fillStyle = '#ffd340'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r + 8, 0); ctx.lineTo(r - 7, -8); ctx.lineTo(r - 4, 0); ctx.lineTo(r - 7, 8); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  if(S.silk) network(ctx,S,toS,s,time,REDUCED,!DEMO&&!attract,L,weaver);
  // names and sizes
  for (const h of live) {
    const p = toS(h.x, h.y);
    if(S.silk&&h.you) continue;
    tag(ctx, p.x, p.y - h.r * s - 14, h.you ? (S.magnet > 0 ? 'MAGNET ' + Math.ceil(S.magnet) + 's' : 'YOU') : h.name, h.you ? (rim === 'rainbow' ? '#ff4da6' : rim) : h.color, clamp(h.r * s * 0.2, 11, 18));
  }
  if (!attract && !DEMO) for (const h of live) {
    if (h.you) continue;
    const p = toS(h.x, h.y);
    if (p.x > 0 && p.x < L.w && p.y > L.top && p.y < L.h) {
      sizeBadge(ctx, me, h, clamp(p.x, 11, L.w - 11), clamp(p.y, L.top + 12, L.h - 11));
    }
  }
  R.parts.draw(ctx);
  if (!REDUCED) R.motes.draw(ctx, L.w, L.h, over ? 0.72 : 0.52);
  R.floats.draw(ctx);
  if (over && !attract) drawSpeedLines(ctx, L.w, L.h, time * 1.8, GOLD, 0.56);
  drawVignette(ctx, L.w, L.h, over ? '#2b1b04' : '#050b1e', over ? 0.44 : 0.36);
  R.callouts.draw(ctx, L.w, L.h);
  ctx.restore();
  // rivals off the screen: arrows at the edge
  if (!attract) for (const h of live) {
    if (h.you) continue;
    const p = toS(h.x, h.y);
    if (p.x > 0 && p.x < L.w && p.y > L.top && p.y < L.h) continue;
    const cx = L.w / 2, cy = L.top + playH / 2, a = Math.atan2(p.y - cy, p.x - cx);
    // Intersect the bearing with the viewport instead of clamping the two
    // coordinates independently, which bunched diagonal arrows in corners.
    const dx = Math.cos(a), dy = Math.sin(a);
    const length = Math.min((L.w / 2 - 22) / Math.abs(dx), (playH / 2 - 22) / Math.abs(dy));
    const ex = cx + dx * length, ey = cy + dy * length;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
    ctx.fillStyle = h.color; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (!DEMO) sizeBadge(ctx, me, h, ex - dx * 18, ey - dy * 18);
    else {
      ctx.fillStyle = PAPER; ctx.font = `800 10px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (canSwallow(h, me)) ctx.fillText('!', ex, ey + 18);
    }
  }
  // swallowed: the screen dims until she's back
  if (me.dead > 0 && !attract) {
    ctx.fillStyle = 'rgba(15, 8, 38, .55)'; ctx.fillRect(0, 0, L.w, L.h);
    tag(ctx, L.w / 2, L.top + playH / 2, `BACK IN ${Math.ceil(me.dead)}`, '#ff4da6', 20);
  }
  if (attract) { ctx.fillStyle = 'rgba(15, 8, 38, .4)'; ctx.fillRect(0, 0, L.w, L.h); }
  if (!REDUCED) R.flashFx.draw(ctx, L.w, L.h);
  if (R.flash > 0 && !REDUCED) { ctx.globalAlpha = Math.min(0.4, R.flash); ctx.fillStyle = '#ff4da6'; ctx.fillRect(0, 0, L.w, L.h); ctx.globalAlpha = 1; }
  R.toS = toS; R.scale = s;
}

// ---------- effects ----------
const FONT = `900 1em ${DISPLAY}`;
export const fx = {
  silk(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    const cols = e.grand ? [GOLD, '#fff8cc', MINT, ROSE] : [MINT, '#d8a6ff', PAPER];
    R.parts.burst({ x: p.x, y: p.y, count: e.grand ? 44 : 20, speed: [80, e.grand ? 420 : 240], life: [0.35, 0.95], size: [3, e.grand ? 9 : 6], colors: cols, shape: 'star', spin: 8, drag: 2.5 });
    if (e.grand) {
      R.hitstop.hit(0.065);
      R.shake.kick(0.36);
      R.flashFx.trigger(GOLD, 0.26, 0.22);
      const title = e.chain > 1 ? `GRAND TAPESTRY ×${e.chain}!` : 'GRAND TAPESTRY!';
      const bits = [];
      if (e.n >= 2) bits.push(`${e.n} CELLS CAPTURED`);
      if (e.stunned) bits.push(`RIVAL ENSNARED`);
      if (e.count >= 10) bits.push(`${e.count} OBJECTS SWEPT`);
      if (e.odMult > 1) bits.push('2× GOLDEN SILK');
      R.callouts.show(title, { sub: bits.join(' · ') || 'SILK CHAIN SURGE', color: GOLD, size: 32, life: 1.15 });
    } else if (e.n) {
      R.shake.kick(0.2);
      R.floats.add({ x: p.x, y: p.y - 24, text: `+${1000 * Math.max(1, e.chain) * (e.odMult || 1)}`, color: GOLD, size: 24, life: 0.95, rise: 46, font: FONT });
    }
  },
  overdrive(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    R.hitstop.hit(0.095);
    R.shake.kick(0.55);
    R.flashFx.trigger(GOLD, 0.4, 0.3);
    R.parts.burst({ x: p.x, y: p.y, count: 58, speed: [120, 520], life: [0.45, 1.1], size: [4, 11], colors: [GOLD, '#fff8cc', MINT, PAPER], shape: 'star', spin: 10, drag: 2 });
    R.callouts.show('GOLDEN SILK OVERDRIVE!', { sub: 'SHIELD AURA · HYPER WEAVE · 2× SCORE', color: GOLD, size: 36, life: 1.4 });
  },
  shield(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    R.hitstop.hit(0.055);
    R.shake.kick(0.32);
    R.flashFx.trigger(MINT, 0.25, 0.18);
    R.parts.burst({ x: p.x, y: p.y, count: 32, speed: [100, 360], life: [0.3, 0.75], size: [3, 8], colors: [GOLD, MINT, PAPER], shape: 'star' });
    R.callouts.show('SILK SHIELD DEFLECT!', { sub: `${e.who} WEBBED · +300`, color: MINT, size: 26, life: 1.0 });
  },
  courier(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    R.parts.burst({ x: p.x, y: p.y, count: 30, speed: [40, 200], life: [.25, .55], size: [2, 6], colors: ['#ffce47', PAPER], shape: 'star' });
    R.floats.add({ x: p.x, y: p.y - 35, text: 'MAGNET!', color: '#ffde60', size: 23, life: 1, rise: 48, font: FONT });
  },
  eat(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    R.parts.burst({ x: p.x, y: p.y, count: e.r > 1 ? 18 : 5, speed: [40, e.r > 1 ? 260 : 120], life: [0.25, 0.6], size: [2, e.r > 1 ? 8 : 4], colors: [TYPES[e.thing].color, PAPER], drag: 3, shape: 'square', spin: 6 });
    if (e.value >= 20) R.floats.add({ x: p.x, y: p.y - 10, text: `+${e.value}`, color: '#3ff0c3', size: Math.min(30, 14 + e.value / 12), life: 0.9, rise: 40, font: FONT });
    if (e.r >= 1.6) R.shake.kick(0.18);
  },
  swallow(R, e) {
    if (!R.toS) return;
    const p = R.toS(e.x, e.y);
    R.parts.burst({ x: p.x, y: p.y, count: 40, speed: [120, 420], life: [0.5, 1.1], size: [4, 10], colors: ['#ff4da6', '#ffc933', '#3ff0c3', PAPER], shape: 'star', spin: 8, drag: 2 });
    R.floats.add({ x: p.x, y: p.y - 20, text: e.you ? `SCRAPED ${e.victim}!` : `${e.who} ATE ${e.victimYou ? 'YOU' : e.victim}`, color: e.you ? '#3ff0c3' : '#ff5a5f', size: 26, life: 1.4, rise: 50, font: FONT });
    R.shake.kick(e.you || e.victimYou ? 0.5 : 0.15);
    if (e.victimYou) R.flash = 0.4;
  },
  update(R, dt, boost = 1) {
    R.parts.update(dt); R.floats.update(dt); R.shake.update(dt);
    R.flashFx.update(dt); R.callouts.update(dt);
    R.motes.update(dt, boost);
    R.flash = Math.max(0, R.flash - dt * 2);
  },
  reset(R) { R.parts.clear(); R.floats.clear(); R.callouts.clear(); R.hitstop.clear(); R.flash = 0; },
};
