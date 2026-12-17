import { cast } from '../kit/cast.js';
import { drawGlow, rgba } from '../kit/fx.js';
import { voices, family, canTake, target } from './choir.js';

// Pixel mantles worn by the host. Each pattern is one wing, mirrored at the spine.
const capes = [
  ['      xx', '     x*x', '    x**x', '   x**x', '  x**x', ' x***xxxx', 'x*******x', 'xx***xxx', '  x*xx', '  xx'],
  ['  xx    x', ' x*x   x*x', ' x**x x**x', 'x*o**x*ox', 'x**o**ox', ' x****x', '  xo*x', '  x**x', ' x*xx*x', '  x  x'],
  ['   xxx', '  xo*ox', '  x**oxxx', '  x*ox**ox', ' xx***o*ox', 'xoo*o*xxx', 'x**o*xx', ' x**x*ox', '  xx*oox', '    xxx'],
];
const conductor = cast('lastmodel');
const ink = '#120c2d';

function sigil(c, id, x, y, px, color) {
  c.fillStyle = color;
  if (id === 0) { px(x - 1, y - 3, 3, 2); px(x - 2, y - 1, 4, 2); px(x, y + 1, 1, 2); }
  if (id === 1) { px(x - 1, y - 3, 2, 6); px(x - 3, y - 1, 6, 2); }
  if (id === 2) { px(x - 2, y - 2, 4, 4); px(x - 1, y - 3, 2, 6); px(x - 3, y - 1, 6, 2); c.fillStyle = ink; px(x - 1, y - 1, 2, 2); }
}

export function spiritLayer(c, sim, px, ring, reduced, sx = null, sy = null, S = 2) {
  const p = sim.player, f = sim.chorus, t = reduced ? 0 : sim.t;
  if (p.dead) return;
  const lock = f.cool ? null : target(sim, {});

  // Dramatic Requiem Nova golden cathedral shockwaves
  if (sx && sy) {
    for (const nr of f.novaRings || []) {
      const k = Math.min(1, nr.t / nr.life);
      const cx = sx(nr.x), cy = sy(nr.y);
      const rad = Math.max(4, nr.r * S);
      c.save();
      c.globalCompositeOperation = 'lighter';
      drawGlow(c, cx, cy, rad * 1.15, '#ffc933', (1 - k) * 0.42);
      c.strokeStyle = rgba('#ffc933', (1 - k) * 0.95);
      c.lineWidth = Math.max(2, (12 - k * 9) * S * 0.5);
      c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = rgba('#fffbe6', (1 - k) * 0.85);
      c.lineWidth = Math.max(1.5, (5 - k * 3.5) * S * 0.5);
      c.beginPath(); c.arc(cx, cy, rad * 0.88, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // Glowing spectral tether arcs linking your possessed choir jumps
    for (const arc of f.tethers || []) {
      const k = Math.max(0, arc.t / arc.max);
      const x0 = sx(arc.x), y0 = sy(arc.y - 10), x1 = sx(arc.tx), y1 = sy(arc.ty - 10);
      const mx = (x0 + x1) * 0.5 + (y1 - y0) * 0.18;
      const my = (y0 + y1) * 0.5 - (x1 - x0) * 0.18;
      const col = voices[arc.id]?.color || '#ffe15b';
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = rgba(col, k * 0.65);
      c.lineWidth = Math.max(2, 5 * k * S * 0.5);
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
      c.strokeStyle = rgba('#fffbe6', k * 0.85);
      c.lineWidth = Math.max(1, 2 * k * S * 0.5);
      c.stroke();
      c.restore();
    }

    // Luminous choir aura around conductor hero & target lock beacon
    if (f.host >= 0 || f.resonance?.active) {
      const auraCol = f.resonance?.active ? '#ffc933' : f.mask === 7 ? '#70fff1' : voices[f.host]?.color || '#ffe15b';
      drawGlow(c, sx(p.x), sy(p.y - 14), (f.resonance?.active ? 44 : 30) * S, auraCol, f.resonance?.active ? 0.52 : 0.3);
    }
    if (lock) {
      drawGlow(c, sx(lock.x), sy(lock.y), 20 * S, voices[family(lock)].color, 0.34);
    }
  }

  for (let i = 0; i < sim.en; i++) {
    const e = sim.E[i];
    if (!canTake(p, e)) continue;
    const id = family(e);
    if ((f.mask & (1 << id)) && e !== lock) continue;
    const y = e.y - e.r - 6 + Math.round(Math.cos(e.id + t * 5));
    c.fillStyle = ink; px(e.x - 3, y - 3, 6, 6);
    sigil(c, id, e.x, y, px, voices[id].color);
    if (e === lock) {
      const r = Math.ceil(e.r) + 4;
      for (const j of [-1, 1]) {
        c.fillStyle = voices[id].color;
        px(e.x + j * r, e.y - 3, 1, 6);
        px(e.x + j * r + (j < 0 ? 0 : -2), e.y - 3, 3, 1);
        px(e.x + j * r + (j < 0 ? 0 : -2), e.y + 2, 3, 1);
      }
    }
  }
  for (const a of [...f.trails, ...f.notes]) {
    const color = voices[a.id].color;
    if (a.tx != null) {
      const n = Math.ceil(Math.hypot(a.tx - a.x, a.ty - a.y) / 2);
      for (let j = 0; j < n; j++) {
        const mix = j / n;
        const x = a.x + (a.tx - a.x) * mix;
        const y = a.y + (a.ty - a.y) * mix + (reduced ? 0 : Math.round(Math.sin(j * 0.7 + t * 28) * 3));
        c.fillStyle = color; px(x - 1, y - 2, 3, 5);
        c.fillStyle = '#fffadb'; px(x, y, 2, 1);
      }
    } else if (a.id === 1) ring(a.x, a.y, 66 * (1 - a.t / 0.4), 2, color);
    else {
      for (let j = 0; j < 8; j++) {
        const x = a.x + Math.cos(j * 0.7854) * a.t * 150;
        const y = a.y + Math.sin(j * 0.7854) * a.t * 150;
        sigil(c, 2, x, y, px, color);
      }
    }
  }

  // Glowing spectral choir tether arcs linking orbiting voices around the conductor
  if (f.host >= 0 && conductor.image?.naturalHeight) {
    const pulse = f.cd > 0.54 ? 1 : 0;
    const pts = [];
    if (f.mask === 7 || f.resonance?.active) ring(p.x, p.y - 18, 25 + pulse, 1.5, f.resonance?.active ? '#ffc933' : voices[1].color);
    for (let i = 0; i < 3; i++) {
      if (!(f.mask & (1 << i))) continue;
      const a = t * 2.9 + (i * Math.PI * 2) / 3;
      const r = 23 + 3 * pulse;
      const x = Math.round(p.x + Math.cos(a) * r);
      const y = Math.round(p.y - 18 + Math.sin(a) * 0.78 * r);
      pts.push([x, y, voices[i].color]);
      c.fillStyle = ink; px(x - 4, y - 4, 8, 8);
      sigil(c, i, x, y, px, voices[i].color);
    }
    if (sx && sy && pts.length >= 2) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineWidth = Math.max(1.5, S * 0.9);
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0, col] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        c.strokeStyle = rgba(col, 0.7);
        c.beginPath(); c.moveTo(sx(x0), sy(y0)); c.lineTo(sx(x1), sy(y1)); c.stroke();
      }
      c.restore();
    }
  } else if (f.host >= 0) {
    const wave = reduced ? 0 : Math.round(Math.sin(t * 10) * 3);
    for (const j of [-1, 1]) {
      const id = f.mask === 7 ? (j < 0 ? 0 : 2) : f.host, rows = capes[id];
      for (let v = 0; v < rows.length; v++) {
        const row = rows[v];
        for (let u = 0; u < row.length; u++) {
          const k = row[u]; if (k === ' ') continue;
          c.fillStyle = k === 'x' ? ink : k === 'o' ? '#fffdd6' : voices[id].color;
          px(p.x + j * (3 + 2 * u) - (j < 0 ? 2 : 0), p.y - 23 + v * 2 + wave * (u / 9), 2, 2);
        }
      }
    }
    if (f.mask === 7) ring(p.x, p.y - 12, 23 + wave, 0.9, voices[1].color);
    c.fillStyle = ink; px(p.x - 7, p.y - 34, 14, 5);
    c.fillStyle = voices[f.host].color;
    for (let i = 0; i < 3; i++) px(p.x - 6 + 5 * i, p.y - 36 + (i === 1 ? -1 : 0), 2, 5);
    px(p.x - 6, p.y - 32, 12, 2);
  }
  c.fillStyle = ink; px(p.x - 10, p.y + 7, 20, 7);
  for (let i = 0; i < 3; i++) {
    const lit = f.mask & (1 << i);
    sigil(c, i, p.x + 6 * i - 6, p.y + 10, px, lit ? voices[i].color : '#634a90');
  }
  c.fillStyle = f.cool ? '#aa9bd6' : f.reflex > 0 ? '#ffc933' : '#80ffe5';
  px(p.x - 9, p.y + 15, Math.max(1, Math.round(18 * (1 - Math.min(1, f.cool / 3)))), 1);
}
