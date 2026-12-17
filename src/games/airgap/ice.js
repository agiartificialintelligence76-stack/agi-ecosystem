import { fireLine } from './siege.js';
import { drawGlow, rgba } from '../kit/fx.js';

const TAU = Math.PI * 2;
const face = (c, color, points) => {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath(); c.fill();
};

export function fortress(c, M, reduced) {
  const t = reduced ? 0 : M.t;
  const plasmaOn = Boolean(M.plasma?.active);
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const f of M.ice) {
    const body = f.side ? '#ff65af' : '#26f9d2';
    const edge = f.side ? '#9d3268' : '#078fa9';
    const hi = f.side ? '#ffc4e5' : '#b8fff6';
    for (const b of f.blocks) {
      c.save(); c.translate(b.x, b.y);
      if (!f.side) c.scale(1, -1);
      if (!b.hp) {
        c.strokeStyle = rgba(edge, 0.55); c.lineWidth = 3.5; c.setLineDash([8, 8]);
        c.strokeRect(-41, -28, 82, 56);
        c.setLineDash([]);
        c.restore(); continue;
      }
      // Subtle translucent crystal halo on the rink
      drawGlow(c, 0, 2, 62, body, plasmaOn ? 0.34 : 0.22);
      c.fillStyle = 'rgba(18, 10, 44, 0.84)';
      c.beginPath(); c.roundRect(-47, -34, 94, 74, 11); c.fill();
      c.shadowColor = body; c.shadowBlur = reduced ? 0 : 18;
      face(c, body, [-42, -14, -27, -31, 31, -31, 43, -18, 43, 21, 26, 33, -30, 33, -42, 20]);
      c.shadowBlur = 0;
      face(c, edge, [-42, -14, -15, 0, -29, 32, -42, 20]);
      face(c, hi, [-42, -14, -27, -31, 31, -31, 13, -12, -15, 0]);
      face(c, edge, [13, -12, 43, -18, 43, 21, 26, 33]);
      face(c, hi, [-29, 32, -15, 0, 26, 33]);
      // Inner diamond crystal refraction prism
      face(c, '#ffffff', [-14, -2, -2, -19, 12, -2, -2, 19]);
      face(c, edge, [-8, -2, -2, -11, 5, -2, -2, 9]);
      // Crisp frosted crystal rim highlight
      c.strokeStyle = '#ffffffcc'; c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-42, -14); c.lineTo(-27, -31); c.lineTo(31, -31); c.lineTo(43, -18);
      c.stroke();
      const glow = Math.sin(t * 3.4 - b.x * 0.04);
      if (glow > 0.48) {
        c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-30, -17); c.lineTo(-11, -17);
        c.moveTo(-21, -26); c.lineTo(-21, -8);
        c.stroke();
      }
      c.restore();
    }
    const m = M.mallets[f.side];
    c.lineWidth = 5; c.strokeStyle = f.cooldown > 0 ? '#ffbe3d' : plasmaOn ? '#ffc933' : body;
    c.beginPath(); c.arc(m.x, m.y, m.r + 9, -Math.PI / 2, TAU * (1 - f.cooldown / 3.2) - Math.PI / 2); c.stroke();
    if (f.held) {
      const ray = fireLine(M, f);
      const lat = Math.abs(m.vx) > Math.abs(f.latV || 0) ? m.vx : (f.latV || 0);
      const curveHint = Math.max(-1, Math.min(1, lat / 540));
      c.save();
      c.lineWidth = 5.5; c.setLineDash([11, 15]); c.lineDashOffset = -90 * t;
      c.strokeStyle = plasmaOn || f.wind >= 0.68 ? '#ffde4a' : Math.abs(curveHint) > 0.25 ? '#c88cff' : '#ffffea';
      c.beginPath();
      c.moveTo(ray.x, ray.y);
      // Curved quadratic preview showing Magnus bend when sliding laterally!
      const mx = (ray.x + ray.tx) * 0.5 + curveHint * 130;
      const my = (ray.y + ray.ty) * 0.5;
      c.quadraticCurveTo(mx, my, ray.tx + curveHint * 85, ray.ty);
      c.stroke();
      c.setLineDash([]);
      c.lineWidth = 9;
      c.beginPath(); c.arc(ray.x, ray.y, 36, -Math.PI / 2, TAU * Math.min(1, f.wind / 0.68) - Math.PI / 2); c.stroke();
      c.restore();
    } else if (f.catch && !f.cooldown) {
      c.strokeStyle = hi; c.lineWidth = 3;
      c.setLineDash([6, 13]); c.lineDashOffset = -55 * t;
      c.beginPath(); c.arc(m.x, m.y, m.r + 71, 0, TAU); c.stroke();
      c.setLineDash([]);
    }
  }
  for (const p of M.pucks) {
    if (Math.abs(p.spin || 0) >= 0.2 && !reduced) {
      // Spinning violet/cyan Magnus aura ring
      c.save();
      c.translate(p.x, p.y);
      c.rotate(t * 14 * Math.sign(p.spin));
      c.strokeStyle = '#c47bff'; c.lineWidth = 4; c.setLineDash([12, 10]);
      c.beginPath(); c.arc(0, 0, p.r + 11, 0, TAU); c.stroke();
      c.strokeStyle = '#54f6ff'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, 0, p.r + 16, 0, Math.PI * 1.15); c.stroke();
      c.setLineDash([]);
      c.restore();
    }
    if (!p.hot && !p.plasma) continue;
    const isPlasma = Boolean(p.plasma || plasmaOn);
    drawGlow(c, p.x, p.y, isPlasma ? 86 : 58, isPlasma ? '#ffc933' : '#ff7846', isPlasma ? 0.55 : 0.34);
    c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.vy, p.vx)); c.globalAlpha = isPlasma ? 0.92 : 0.82;
    face(c, isPlasma ? '#ff8b1f' : '#ff7846', [-128, 6, -50, -21, -9, -34, 24, 0, -9, 34, -48, 24, -104, 30, -82, 12]);
    face(c, isPlasma ? '#fff5ad' : '#ffffa2', [-88, -1, -14, -22, 6, 0, -14, 22]);
    c.restore();
  }
  c.restore();
}
