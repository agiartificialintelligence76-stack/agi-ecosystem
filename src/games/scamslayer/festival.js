import { backdrop } from '../kit/backdrop.js';
import { AmbientMotes, drawGlow, drawVignette } from '../kit/fx.js';

const shrine = backdrop('/images/games/scenes/scamslayer.webp');
const petals = new AmbientMotes(24, { style: 'petals', colors: ['#ffb8d2', '#ff8fb8', '#ffe3ec', '#ffd88a'], seed: 419 });
const embers = new AmbientMotes(22, { style: 'embers', colors: ['#ffc933', '#ff7b3b', '#ff4da6', '#54ffeb'], seed: 917 });
let lastClock = 0;

export function nightMarket(c, w, reduced) {
  const { W, H, top } = w;
  const t = reduced ? 0 : w.t;
  const dt = Math.min(0.05, Math.max(0, (w.clock || 0) - lastClock));
  lastClock = w.clock || 0;
  const od = Boolean(w.fox?.overdrive?.active);
  const hot = w.power.double > 0 || od;
  const ink = '#170f35';
  const flame = od ? '#ffd857' : hot ? '#ffcb4b' : '#ff668b';

  petals.update(dt || 0.016, od ? 2.1 : hot ? 1.4 : 1);
  embers.update(dt || 0.016, od ? 2.4 : hot ? 1.5 : 1);

  c.save();
  if (shrine.draw(c, -16, -16, W + 32, H + 32, 0.5, 0.28)) {
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, od ? '#2b134244' : '#12082b52');
    shade.addColorStop(0.28, 'rgba(18, 9, 44, 0.06)');
    shade.addColorStop(0.76, od ? '#3b1c0a38' : hot ? '#06334a48' : '#190b3b4e');
    shade.addColorStop(1, '#0b0624b0');
    c.fillStyle = shade;
    c.fillRect(-16, -16, W + 32, H + 32);
    // Warm torii lantern pools & shrine ambiance
    drawGlow(c, W * 0.22, H * 0.36, Math.min(W, H) * 0.26, od ? '#ffc933' : '#ff6f59', od ? 0.32 : 0.22);
    drawGlow(c, W * 0.78, H * 0.36, Math.min(W, H) * 0.26, od ? '#ffc933' : '#ff6f59', od ? 0.32 : 0.22);
    drawGlow(c, W * 0.5, H * 0.22, Math.min(W, H) * 0.34, od ? '#ffae19' : '#6be8ff', od ? 0.28 : 0.14);
  } else {
    skyline(c, W, H, top, ink, flame, hot);
  }

  lanterns(c, t, W, H, flame, od);
  if (!reduced) {
    petals.draw(c, W, H, od ? 0.72 : 0.52);
    embers.draw(c, W, H, od ? 0.85 : 0.45);
  }
  drawVignette(c, W, H, od ? '#260b04' : '#0a0520', od ? 0.42 : 0.36);
  c.restore();
}

function skyline(c, W, H, top, ink, flame, hot) {
  const g = c.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#241852'); g.addColorStop(0.59, hot ? '#ad554a' : '#803663'); g.addColorStop(1, ink);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = Math.min(W * 0.23, (H - top) * 0.2), y = top + (H - top) * 0.35;
  c.fillStyle = hot ? '#ffcf68' : '#ff929e';
  c.beginPath(); c.arc(W * 0.55, y, r, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#733561', '#4e2953', '#2a1945'][i];
    c.beginPath(); c.moveTo(-20, H);
    for (let j = 0; j <= 44; j++) {
      c.lineTo((W * j) / 44, y + H * (0.09 * i + 0.09 * Math.cos(0.26 * j + i) + 0.04 * Math.sin(0.58 * j + 3 * i)));
    }
    c.lineTo(W, H); c.fill();
  }
  for (const side of [-1, 1]) {
    c.save(); c.translate(W * (0.5 + side * 0.39), y + H * (side > 0 ? 0.2 : 0.04));
    const size = Math.min(W / 610, H / 910);
    c.scale(size, size);
    c.fillStyle = ink; c.fillRect(-46, 0, 92, H / size); c.fillRect(-3, -99, 6, 120);
    for (let j = 0; j < 4; j++) {
      const a = 74 + j * 17;
      c.fillStyle = ink; c.beginPath(); c.moveTo(0, -54); c.quadraticCurveTo(a * 0.6, 0, a, -29);
      c.lineTo(a * 0.77, 0); c.lineTo(-a * 0.77, 0); c.lineTo(-a, -29); c.quadraticCurveTo(-a * 0.6, 0, 0, -54); c.fill();
      c.fillStyle = flame;
      for (let k = -2; k <= 2; k++) c.fillRect(k * 14 - 4, 6, 8, 16);
      c.translate(0, 65);
    }
    c.restore();
  }
}

function lanterns(c, t, W, H, flame, od) {
  for (let i = 0; i < 20; i++) {
    const x = W * ((i * 0.618 + 0.015 * Math.sin(t * 0.9 + i)) % 1);
    const h = H - ((i * 0.22 + t * (0.025 + (i % 3) * 0.006)) % 1) * H;
    const depth = 0.65 + (i % 3) * 0.22;
    drawGlow(c, x, h + 8, 22 * depth, od ? '#ffc933' : flame, 0.26 * depth);
    c.globalAlpha = 0.42 + (i % 3) * 0.16;
    c.fillStyle = flame;
    c.beginPath(); c.roundRect(x - 5 * depth, h, 10 * depth, 14 * depth, 3); c.fill();
    c.fillStyle = '#fff1b8';
    c.fillRect(x - 2 * depth, h + 4 * depth, 4 * depth, 7 * depth);
  }
  c.globalAlpha = 1;
}

export function seals(c, w) {
  c.save();
  for (const o of w.objs) {
    if (!o.arrow || o.dead) continue;
    c.save(); c.translate(o.x, o.y - o.r * 0.88); c.scale(o.arrow, 1);
    c.lineWidth = 5; c.strokeStyle = '#1a122f'; c.fillStyle = '#ffdf57';
    c.beginPath(); c.moveTo(-29, -8); c.lineTo(3, -8); c.lineTo(3, -19);
    c.lineTo(32, 0); c.lineTo(3, 19); c.lineTo(3, 8); c.lineTo(-29, 8);
    c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  const y = w.H - 52;
  c.fillStyle = '#160d32ee'; c.strokeStyle = '#ffbd55'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(w.W / 2 - 145, y - 21, 290, 42, 21); c.fill(); c.stroke();
  c.font = '900 19px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ffeeac'; c.fillText('FOLLOW ARROWS   ' + w.seals + '/3   ×2', w.W / 2, y);
  c.restore();
}
