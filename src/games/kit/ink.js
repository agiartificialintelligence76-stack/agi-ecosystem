// Small drawing primitives in logical playfield coordinates. No canvas or DOM
// in module scope, so a rules file can share the seeded helpers with its bot.
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export function roll(s) {
  s.seed = (s.seed + 0x6d2b79f5) >>> 0;
  let n = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
export const pick = (s, items) => items[Math.floor(roll(s) * items.length)];

function paint(c, fill, stroke, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke && width > 0) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
export function box(c, x, y, w, h, r, fill, stroke = null, width = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, r));
  paint(c, fill, stroke, width);
}
export function disc(c, x, y, r, fill, stroke = null, width = 1) {
  c.beginPath();
  c.arc(x, y, Math.max(r, 0), 0, 2 * Math.PI);
  paint(c, fill, stroke, width);
}
export function path(c, pts, fill, stroke = null, width = 1) {
  if (!pts.length) return;
  c.beginPath();
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  if (fill) c.closePath();
  paint(c, fill, stroke, width);
}
export function line(c, x1, y1, x2, y2, color, width = 2) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineCap = 'round';
  paint(c, null, color, width);
}
export function text(c, str, x, y, size, color, align = 'center', weight = 800, maxWidth = 395) {
  c.font = weight + ' ' + size + 'px "AK Sans", sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(str, x, y, maxWidth);
}
export function sky(c, top, bottom) {
  const g = c.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 400, 600);
}
export function star(c, x, y, r, color, points = 5, angle = 0) {
  c.beginPath();
  for (let i = 0; i < 2 * points; i++) {
    const a = angle - Math.PI / 2 + Math.PI * i / points;
    const arm = i % 2 ? r * .45 : r;
    c.lineTo(x + Math.cos(a) * arm, y + Math.sin(a) * arm);
  }
  c.closePath();
  paint(c, color);
}
export function glow(c, x, y, r, color) {
  if (r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  disc(c, x, y, r, g);
}
