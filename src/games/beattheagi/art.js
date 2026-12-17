// BEAT THE AGI (2026-11-08): its pictures, drawn once per size into small canvases (the frame draws them with one
// drawImage each). "Sticker board game night": a chunky honey board with an ink outline and a hard shadow, round holes
// onto a deep violet stage, your pink stones embossed with a heart, AGI-1's mint stones embossed with a circuit, all
// flat and glossy with an ink rim. Her portrait is her 2D art in a round sticker.
import { roundRect } from '../kit/fx.js';
import { PAD, SHADOW, FEET } from './layout.js';

export const INK = '#170a36';
export const C = {
  ink: INK, paper: '#fffaf0', honey: '#ffc933', honeyDeep: '#dd9f12', honeyLight: '#ffe48f',
  stage: '#1a0d33', stageDeep: '#12082a', stageLight: '#2a1752',
  pink: '#ff4da6', pinkDeep: '#cf2f80', pinkLight: '#ffa3d2',
  mint: '#3ff0c3', mintDeep: '#14b087', mintLight: '#b4fff0',
  lav: '#e4d9ff', lav2: '#cdb8ff', violet: '#6b3bff', red: '#ff5a5f', sky: '#7fd6ff',
};

function canvasOf(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

// a heart centred on (x, y), `s` wide
export function heartPath(ctx, x, y, s) {
  const k = s / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + k * 0.92);
  ctx.bezierCurveTo(x - k * 1.25, y + k * 0.05, x - k * 1.02, y - k * 1.05, x, y - k * 0.42);
  ctx.bezierCurveTo(x + k * 1.02, y - k * 1.05, x + k * 1.25, y + k * 0.05, x, y + k * 0.92);
  ctx.closePath();
}

// the circuit on AGI-1's stones: a chip with six traces ending in pads
function circuitPath(ctx, x, y, s, padR) {
  const h = s * 0.2;
  ctx.beginPath();
  roundRect(ctx, x - h, y - h, h * 2, h * 2, h * 0.35);
  const traces = [
    [[-h, -h * 0.45], [-s * 0.34, -h * 0.45], [-s * 0.42, -s * 0.24]],
    [[-h, h * 0.45], [-s * 0.4, h * 0.45]],
    [[h, -h * 0.45], [s * 0.4, -h * 0.45]],
    [[h, h * 0.45], [s * 0.34, h * 0.45], [s * 0.42, s * 0.24]],
    [[-h * 0.2, -h], [-h * 0.2, -s * 0.42]],
    [[h * 0.3, h], [h * 0.3, s * 0.3], [s * 0.12, s * 0.42]],
  ];
  return { traces, h, padR };
}
function drawCircuit(ctx, x, y, s, color, lw) {
  const { traces, h } = circuitPath(ctx, x, y, s, s * 0.06);
  ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the chip (drawn by circuitPath into the current path)
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, h * 0.32, 0, Math.PI * 2); ctx.fill();
  for (const t of traces) {
    ctx.beginPath();
    t.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py)));
    ctx.stroke();
    const [ex, ey] = t[t.length - 1];
    ctx.beginPath(); ctx.arc(x + ex, y + ey, s * 0.055, 0, Math.PI * 2); ctx.fill();
  }
}

// One stone (who: 1 pink, 2 mint) of radius r (CSS px) at pixel ratio dpr → a canvas 2r + 2 wide (drawn centred)
// Rendered as a gleaming faceted jewel medallion with brushed gold specular light ring.
export function makeStone(who, r, dpr) {
  const size = Math.ceil((r * 2 + 4) * dpr);
  const cv = canvasOf(size, size);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const x = r + 2, y = r + 2;
  const [base, deep, light, bright] = who === 1
    ? [C.pink, '#9e195f', C.pinkLight, '#ffd8ec']
    : [C.mint, '#0c7c63', C.mintLight, '#dcfff8'];
  const rim = Math.max(1.5, r * 0.08);
  // Deep ink outer bezel
  g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  // Metallic specular outer ring (gilded champagne gold for pink, astral platinum-gold for mint)
  const rimGrad = g.createLinearGradient(x - r, y - r, x + r, y + r);
  if (who === 1) {
    rimGrad.addColorStop(0, '#fff6c8'); rimGrad.addColorStop(0.35, '#ffc933');
    rimGrad.addColorStop(0.7, '#b87414'); rimGrad.addColorStop(1, '#ffe492');
  } else {
    rimGrad.addColorStop(0, '#ffffff'); rimGrad.addColorStop(0.35, '#8cfde4');
    rimGrad.addColorStop(0.7, '#228779'); rimGrad.addColorStop(1, '#e6fffa');
  }
  g.fillStyle = rimGrad;
  g.beginPath(); g.arc(x, y, r - rim * 0.55, 0, Math.PI * 2); g.fill();

  // Inner jewel body with rich crystalline radial gradient
  const gemR = r - rim * 1.45;
  const gem = g.createRadialGradient(x - gemR * 0.3, y - gemR * 0.34, gemR * 0.08, x, y, gemR);
  gem.addColorStop(0, bright);
  gem.addColorStop(0.28, base);
  gem.addColorStop(0.78, deep);
  gem.addColorStop(1, '#120726');
  g.fillStyle = gem;
  g.beginPath(); g.arc(x, y, gemR, 0, Math.PI * 2); g.fill();

  // Faceted jewel planes clipped to the gem face
  g.save();
  g.beginPath(); g.arc(x, y, gemR, 0, Math.PI * 2); g.clip();
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 - Math.PI / 8;
    const a1 = ((i + 1) / 8) * Math.PI * 2 - Math.PI / 8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a0) * gemR * 1.1, y + Math.sin(a0) * gemR * 1.1);
    g.lineTo(x + Math.cos(a1) * gemR * 1.1, y + Math.sin(a1) * gemR * 1.1);
    g.closePath();
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(12,4,32,0.12)';
    g.fill();
  }
  // Inner octagonal jewel crown highlight
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = Math.max(1, r * 0.045);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
    const px = x + Math.cos(a) * gemR * 0.72, py = y + Math.sin(a) * gemR * 0.72;
    g[i ? 'lineTo' : 'moveTo'](px, py);
  }
  g.closePath(); g.stroke();

  // Specular light ring
  g.strokeStyle = who === 1 ? 'rgba(255, 240, 175, 0.7)' : 'rgba(215, 255, 246, 0.72)';
  g.lineWidth = Math.max(1.1, r * 0.05);
  g.beginPath(); g.arc(x, y, gemR * 0.86, 0, Math.PI * 2); g.stroke();
  g.restore();

  // Emblem, embossed with bright specular finish
  const ex = x - r * 0.02, ey = y - r * 0.02;
  if (who === 1) {
    g.fillStyle = 'rgba(23,10,54,0.55)'; heartPath(g, ex + r * 0.03, ey + r * 0.055, r * 0.7); g.fill();
    g.fillStyle = bright; heartPath(g, ex, ey, r * 0.7); g.fill();
  } else {
    g.save(); g.translate(r * 0.03, r * 0.05); drawCircuit(g, ex, ey, r * 0.98, 'rgba(12,24,42,0.6)', Math.max(1, r * 0.072)); g.restore();
    drawCircuit(g, ex, ey, r * 0.98, bright, Math.max(1, r * 0.072));
  }

  // Sharp glass specular crescent & diamond sparkle
  g.save();
  g.beginPath(); g.arc(x, y, gemR, 0, Math.PI * 2); g.clip();
  g.globalAlpha = 0.56; g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(x - r * 0.34, y - r * 0.45, r * 0.34, r * 0.14, -0.62, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.92;
  g.beginPath(); g.arc(x - r * 0.56, y - r * 0.12, r * 0.068, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.35;
  g.beginPath(); g.ellipse(x + r * 0.34, y + r * 0.44, r * 0.24, r * 0.08, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
  return { canvas: cv, size: size / dpr, half: (size / dpr) / 2 };
}

// The board behind the stones: its hard shadow, its feet, and the deep violet stage seen through the holes.
// → { canvas, x, y (where its top left goes, relative to the board's), w, h }
export function makeBack(L, dpr) {
  const Cc = L.C, b = L.board;
  const ox = Cc * 0.6, oy = Cc * 0.1;
  const w = b.w + SHADOW * Cc + ox * 2, h = b.h + SHADOW * Cc + FEET * Cc + oy * 2 + Cc * 0.1;
  const cv = canvasOf(w * dpr, h * dpr);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const x = ox, y = oy, rad = Cc * 0.34, lw = Math.max(2.2, Cc * 0.058);
  // the stand: a flared foot under each end of the board (its shadow first, then the board's, then the feet)
  const feet = [x + PAD * Cc + Cc * 0.5, x + b.w - PAD * Cc - Cc * 0.5];
  const footPath = (cx, dx, dy) => {
    const top = y + b.h - Cc * 0.25 + dy, bot = y + b.h + FEET * Cc + dy, tw = Cc * 0.42, bw = Cc * 0.72;
    g.beginPath();
    g.moveTo(cx - tw + dx, top);
    g.lineTo(cx + tw + dx, top);
    g.lineTo(cx + bw + dx, bot - Cc * 0.1);
    g.quadraticCurveTo(cx + bw + dx, bot, cx + bw - Cc * 0.1 + dx, bot);
    g.lineTo(cx - bw + Cc * 0.1 + dx, bot);
    g.quadraticCurveTo(cx - bw + dx, bot, cx - bw + dx, bot - Cc * 0.1);
    g.closePath();
  };
  g.fillStyle = INK;
  for (const fx of feet) { footPath(fx, SHADOW * Cc, SHADOW * Cc * 0.6); g.fill(); }
  roundRect(g, x + SHADOW * Cc, y + SHADOW * Cc, b.w, b.h, rad); g.fill();
  for (const fx of feet) {
    footPath(fx, 0, 0);
    const fg = g.createLinearGradient(fx, y + b.h - Cc * 0.25, fx, y + b.h + FEET * Cc);
    fg.addColorStop(0, '#ffe394'); fg.addColorStop(0.45, '#c48d2b'); fg.addColorStop(1, '#5c3c11');
    g.fillStyle = fg; g.fill();
    g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
  }
  // Translucent obsidian glass chamber behind the holes so the observatory glows subtly through
  const grd = g.createLinearGradient(0, y, 0, y + b.h);
  grd.addColorStop(0, 'rgba(24, 15, 50, 0.72)'); grd.addColorStop(0.55, 'rgba(13, 8, 32, 0.78)'); grd.addColorStop(1, 'rgba(9, 5, 22, 0.84)');
  g.fillStyle = grd;
  roundRect(g, x + lw, y + lw, b.w - 2 * lw, b.h - 2 * lw, rad * 0.8); g.fill();
  return { canvas: cv, dx: -ox, dy: -oy, w, h };
}

// The board's face: sculpted translucent obsidian-and-gold luxury strategy frame with gilded filigree bezels.
export function makeFace(L, dpr) {
  const Cc = L.C, b = L.board;
  const ox = 4, oy = 4;
  const w = b.w + ox * 2, h = b.h + oy * 2;
  const cv = canvasOf(w * dpr, h * dpr);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const x = ox, y = oy, rad = Cc * 0.34, lw = Math.max(2.2, Cc * 0.058);
  const hole = L.hole;
  const cx = (c) => x + PAD * Cc + (c + 0.5) * Cc, cy = (r) => y + PAD * Cc + (5 - r + 0.5) * Cc;
  const facePath = () => {
    g.beginPath();
    roundRect(g, x, y, b.w, b.h, rad);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { g.moveTo(cx(c) + hole, cy(r)); g.arc(cx(c), cy(r), hole, 0, Math.PI * 2); }
  };
  facePath();
  // Sculpted translucent obsidian lacquer face
  const obsidian = g.createLinearGradient(x, y, x + b.w, y + b.h);
  obsidian.addColorStop(0, 'rgba(34, 24, 66, 0.88)');
  obsidian.addColorStop(0.32, 'rgba(20, 14, 42, 0.91)');
  obsidian.addColorStop(0.68, 'rgba(26, 17, 52, 0.90)');
  obsidian.addColorStop(1, 'rgba(14, 9, 32, 0.94)');
  g.fillStyle = obsidian; g.fill('evenodd');
  g.save();
  facePath(); g.clip('evenodd');
  // Subtle diagonal gold specular reflection across the obsidian glass
  const sheen = g.createLinearGradient(x, y, x + b.w * 0.8, y + b.h * 0.7);
  sheen.addColorStop(0, 'rgba(255, 232, 158, 0.22)');
  sheen.addColorStop(0.24, 'rgba(255, 212, 92, 0.05)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(0.82, 'rgba(255, 201, 51, 0.06)');
  sheen.addColorStop(1, 'rgba(255, 232, 158, 0.16)');
  g.fillStyle = sheen; g.fillRect(x, y, b.w, b.h);
  // Gilded brass compass-studs between the sockets
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    const px = cx(c) + Cc * 0.5, py = cy(r) - Cc * 0.5;
    g.fillStyle = '#754d12';
    g.beginPath(); g.arc(px, py, Cc * 0.062, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe599';
    g.beginPath(); g.arc(px - Cc * 0.01, py - Cc * 0.014, Cc * 0.044, 0, Math.PI * 2); g.fill();
  }
  // Recessed gilded bevel rings around every socket
  g.strokeStyle = 'rgba(216, 163, 58, 0.55)'; g.lineWidth = Cc * 0.048;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    g.beginPath(); g.arc(cx(c), cy(r), hole + Cc * 0.052, 0, 2 * Math.PI); g.stroke();
  }
  // Top champagne-gold edge highlight and deep obsidian base shadow
  const sh = g.createLinearGradient(0, y, 0, y + b.h);
  sh.addColorStop(0, 'rgba(255, 238, 178, 0.42)'); sh.addColorStop(0.08, 'rgba(255, 224, 130, 0)');
  sh.addColorStop(0.9, 'rgba(10, 4, 24, 0)'); sh.addColorStop(1, 'rgba(8, 3, 18, 0.48)');
  g.fillStyle = sh; g.fillRect(x, y, b.w, b.h);
  // Specular catch-light on lower right of each socket bezel
  g.strokeStyle = '#ffebaa'; g.lineWidth = Math.max(1.2, Cc * 0.036); g.lineCap = 'round';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    g.beginPath(); g.arc(cx(c), cy(r), hole + Cc * 0.05, 0.08 * Math.PI, 0.44 * Math.PI); g.stroke();
  }
  g.restore();
  // Inside each hole: recessed bezel shadow
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    g.save();
    g.beginPath(); g.arc(cx(c), cy(r), hole, 0, Math.PI * 2); g.clip();
    g.beginPath();
    g.arc(cx(c), cy(r), hole + 1, 0, Math.PI * 2);
    g.arc(cx(c) + Cc * 0.02, cy(r) + Cc * 0.11, hole, 0, Math.PI * 2, true);
    g.fillStyle = 'rgba(6, 2, 18, 0.56)'; g.fill();
    g.restore();
  }
  // Sculpted antique-gold metallic outer frame & inner socket rims
  const goldTrim = g.createLinearGradient(x, y, x + b.w, y + b.h);
  goldTrim.addColorStop(0, '#fff4bf'); goldTrim.addColorStop(0.28, '#eab342');
  goldTrim.addColorStop(0.55, '#ffe594'); goldTrim.addColorStop(0.84, '#b87c1e');
  goldTrim.addColorStop(1, '#ffe494');
  g.lineWidth = lw * 1.45; g.strokeStyle = INK; g.lineJoin = 'round';
  g.beginPath(); roundRect(g, x, y, b.w, b.h, rad); g.stroke();
  g.lineWidth = lw * 0.92; g.strokeStyle = goldTrim;
  g.beginPath(); roundRect(g, x, y, b.w, b.h, rad); g.stroke();
  g.lineWidth = lw * 0.65; g.strokeStyle = '#d69e38';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { g.beginPath(); g.arc(cx(c), cy(r), hole, 0, Math.PI * 2); g.stroke(); }
  return { canvas: cv, dx: -ox, dy: -oy, w, h };
}

// Her portrait: a square crop of her 2D art (head and shoulders), as a circle of diameter d → a canvas
export const PORTRAIT_CROP = { sx: 132, sy: 128, s: 312 };
export function makePortrait(img, d, dpr) {
  const size = Math.ceil(d * dpr);
  const cv = canvasOf(size, size);
  const g = cv.getContext('2d');
  g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#2b1657'; g.fillRect(0, 0, size, size);
  const bg = g.createRadialGradient(size * 0.5, size * 0.42, size * 0.1, size * 0.5, size * 0.5, size * 0.6);
  bg.addColorStop(0, '#4a2a8a'); bg.addColorStop(1, '#22104a');
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  if (img && img.naturalWidth) {
    const { sx, sy, s } = PORTRAIT_CROP;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, s, s, 0, 0, size, size);
  }
  return cv;
}
