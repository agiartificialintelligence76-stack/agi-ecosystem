import { cast } from '../kit/cast.js';
import { drawGlow, rgba } from '../kit/fx.js';

const kitsune = cast('scamslayer');

function drawNineTails(c, wave, od, active) {
  const count = od ? 9 : active ? 6 : 0;
  if (!count) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const ang = -1.25 + frac * 2.1 + Math.sin(wave * 1.4 + i * 0.9) * 0.16;
    const len = (od ? 82 : 58) + (i % 2) * 14;
    c.save();
    c.translate(-12, 8);
    c.rotate(ang);
    const g = c.createLinearGradient(0, 0, -len, 0);
    g.addColorStop(0, od ? 'rgba(255, 195, 51, 0.72)' : 'rgba(63, 240, 195, 0.56)');
    g.addColorStop(0.6, od ? 'rgba(255, 96, 48, 0.42)' : 'rgba(42, 184, 255, 0.34)');
    g.addColorStop(1, 'rgba(255, 240, 200, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 4);
    c.quadraticCurveTo(-len * 0.5, 18, -len, Math.sin(wave * 2 + i) * 9);
    c.quadraticCurveTo(-len * 0.48, -15, 0, -4);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
}

function drawBolts(c, bolts) {
  if (!bolts?.length) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const b of bolts) {
    const k = Math.max(0, b.t / b.max);
    const dx = b.bx - b.ax, dy = b.by - b.ay;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    const pts = [[b.ax, b.ay]];
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const jag = ((i % 2 ? 1 : -1) * (16 + (i * 7) % 14)) * k;
      pts.push([b.ax + dx * f + nx * jag, b.ay + dy * f + ny * jag]);
    }
    pts.push([b.bx, b.by]);
    c.globalAlpha = k;
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = '#ffae19';
    c.lineWidth = 14 * k;
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.stroke();
    c.strokeStyle = '#fffbe0';
    c.lineWidth = 5 * k;
    c.stroke();
    drawGlow(c, b.bx, b.by, 46 * k, '#ffc933', 0.65 * k);
  }
  c.restore();
}

// A landing holds the last stride until the last trail point dissipates.
function pounce(c, fox, wave, active, od) {
  const pose = (od || active) ? 3 : fox.queue.length || fox.tail.length ? 2 : fox.route.length ? 1 : 0;
  const size = [98, 110, 132, 122][pose];
  c.save();
  c.translate(-9, [0, 7, -2, -5][pose]);
  drawNineTails(c, wave, od, active);
  if (active || od) {
    drawGlow(c, 4, -4, od ? 88 : 66, od ? '#ffae19' : '#3ff0c3', od ? 0.55 : 0.36);
    for (let j = 0; j < (od ? 5 : 3); j++) {
      c.save();
      const spread = od ? -54 + 27 * j : -45 + 23 * j;
      c.translate(spread, -48 + 7 * Math.abs(j - (od ? 2 : 1)) + wave * (j % 2 ? 5 : -4));
      c.rotate(0.22 * (1 - j));
      c.beginPath();
      c.moveTo(-4, 0); c.quadraticCurveTo(-6, -4, 1, -15);
      c.quadraticCurveTo(10, 3, 0, 4); c.closePath();
      c.fillStyle = od ? '#ffd75e' : '#3bffd9'; c.fill();
      c.strokeStyle = od ? '#8a2b06' : '#15588c'; c.lineWidth = 1.5; c.stroke();
      c.restore();
    }
  }
  const shown = kitsune.draw(c, pose, 0, 0, size);
  c.restore();
  return shown;
}

const ink = '#231333', white = '#fff9dc';
export function drawFox(c, w, reduced) {
  const f = w.fox;
  const od = Boolean(f.overdrive?.active);
  const ready = Boolean(f.overdrive?.ready);
  const active = f.spirit > 0 || od;
  const fur = od ? '#ffc933' : active ? '#18f7cb' : '#ff7d19';
  const dark = od ? '#a82c10' : active ? '#0474a7' : '#c83838';
  const x = Math.max(66, Math.min(w.W - 66, f.x)), y = Math.max(w.top + 55, Math.min(w.H - 54, f.y));
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';

  drawBolts(c, f.bolts);

  function path(fill, d, stroke = ink, weight = 3.8) {
    const p = new Path2D(d);
    c.fillStyle = fill; c.fill(p);
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(p); }
  }
  function ring(rx, ry, r, color, size = 4, frac = 1) {
    c.beginPath(); c.arc(rx, ry, r, -1.571, 6.283 * frac - 1.571); c.strokeStyle = color; c.lineWidth = size; c.stroke();
  }

  if (f.cursor.show) { ring(f.cursor.x, f.cursor.y, 28, ink, 9); ring(f.cursor.x, f.cursor.y, 28, '#fff'); }
  // Ink-fire path line
  const plan = [...f.queue, ...f.route];
  if (plan.length) {
    c.beginPath(); c.moveTo(f.x, f.y);
    for (const pin of plan) {
      const p = pin.target && !pin.target.dead ? pin.target : pin;
      c.lineTo(p.x, p.y);
    }
    c.strokeStyle = rgba(od ? '#ff8b1f' : '#ffc933', 0.35); c.lineWidth = 18; c.stroke();
    c.strokeStyle = ink; c.lineWidth = 10; c.stroke();
    c.strokeStyle = od ? '#fff099' : '#ffe357';
    c.lineWidth = 5; c.setLineDash([12, 8]); c.stroke(); c.setLineDash([]);
  }
  // Ornate talisman lock-on reticles
  for (const p of f.route) {
    if (!p.target) continue;
    const tx = p.target.x, ty = p.target.y, tr = p.target.r + 9;
    drawGlow(c, tx, ty, tr * 1.4, od ? '#ffae19' : '#ffe357', 0.28);
    ring(tx, ty, tr, ink, 8);
    ring(tx, ty, tr, od ? '#ffae19' : '#fff56e', 4);
  }
  if (!reduced) {
    for (const p of f.tail) {
      c.save(); c.translate(p.x, p.y);
      const a = Math.max(0, p.t / (p.hot ? 0.24 : 0.16));
      c.scale(a, a);
      c.globalAlpha = a * 0.9;
      path(p.hot ? '#ffc933' : fur, 'M-28 0 L-6 -5 L0 -20 L6 -5 L28 0 L5 5 L0 20 L-5 5Z', null);
      c.restore();
    }
  }
  const wave = reduced ? 0 : Math.sin(w.clock * 6);
  c.translate(x, y + wave * 3);
  if (ready && !od) {
    drawGlow(c, 0, 0, 74 + Math.sin(w.clock * 9) * 8, '#ffc933', 0.42);
  }
  c.scale(f.side, 1);
  if (pounce(c, f, wave, active, od)) {
    const left = od ? f.overdrive.ratio : active ? Math.min(1, f.spirit / 4) : f.focus;
    for (const [color, width, end] of [[ink, 9, 1], [od ? '#ffb82e' : active ? '#5fffdf' : '#ffde45', 4.5, left]]) {
      c.beginPath(); c.moveTo(-36, 48); c.lineTo(-36 + end * 72, 48);
      c.lineWidth = width; c.strokeStyle = color; c.stroke();
    }
    c.restore();
    return;
  }
  const count = od ? 9 : active ? 7 : 3;
  for (let i = 0; i < count; i++) {
    c.save(); c.translate(-15, 14); c.rotate(-0.45 + 1.35 * i / (count - 1) + wave * 0.12);
    path(fur, 'M0 3 Q-30 25 -49 4 Q-56 -4 -62 -4 Q-36 -24 0 -5Z');
    path(white, 'M-57 -5 Q-52 -5 -46 3 L-33 9 L-37 2 L-30 1 L-36 -3 L-30 -9 Q-46 -12 -57 -5Z', null);
    c.restore();
  }
  path(dark, 'M-20 -9 Q-38 9 -23 24 L-25 33 L-10 33 L-9 25 L8 26 L7 33 L22 33 L22 -9Z');
  path('#ff3665', 'M15 2 Q-12 13 -44 -7 L-54 1 L-52 -14 Q-17 -3 13 -14 Z');
  path(fur, 'M-28 -11 Q-37 -43 -30 -45 L-8 -30 Q0 -33 13 -31 L31 -45 Q38 -40 31 -13 L37 -4 Q27 15 8 17 Q-22 16 -32 0Z');
  path(white, 'M-29 -3 Q-15 -9 6 7 Q22 -9 34 -4 Q24 13 8 15 Q-15 14 -29 -3Z', null);
  path(dark, 'M-28 -38 L-26 -22 L-16 -28Z M29 -38 L28 -22 L20 -28Z', null);
  path(ink, 'M-18 -14 L-4 -9 Q-6 1 -18 -14 M29 -14 L16 -9 Q19 1 29 -14 M2 1 L11 1 Q7 10 2 1', ink, 2);
  path(white, 'M5 -29 L10 -21 L5 -14 L0 -21Z', null);
  path('#ffcf41', 'M-2 16 L6 11 L14 16 L6 24Z', ink, 2);
  ring(0, 2, 48, ink, 7, 0.48);
  ring(0, 2, 48, od ? '#ffc933' : active ? '#5fffdf' : '#ffde45', 4, 0.48 * (od ? f.overdrive.ratio : active ? Math.min(1, f.spirit / 4) : f.focus));
  c.restore();
}
