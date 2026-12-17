// Silk-screened transport. The toothed rollers mark the two contact points.
import { W, H } from './rules.js';
import { TAU, roundRect, drawGlow } from '../kit/fx.js';

export function transport(ctx, L, deck, time, shift, matches, hot = false) {
  const { bx, by, bw, bh, cell: s } = L;
  const gold = hot ? '#3ff0c3' : '#ffb73c';
  ctx.save();
  ctx.translate(bx, by);
  const axis = shift?.vertical;
  if (shift) {
    const x = axis ? shift.start % W * s : 0, y = axis ? 0 : Math.floor(shift.start / W) * s;
    const w = axis ? s : bw, h = axis ? bh : s;
    ctx.fillStyle = hot ? 'rgba(63, 240, 195, 0.16)' : '#ffe4941e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = hot ? '#3ff0c3' : '#ffde7c';
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 6); ctx.stroke();
  }
  for (let j = 0; j < 4; j++) {
    ctx.save();
    ctx.translate(j === 1 || j === 2 ? bw : 0, j >= 2 ? bh : 0);
    ctx.rotate(Math.PI * j / 2);
    const n = j % 2 ? H : W;
    for (let a = 0; a < n * 3; a++) {
      const x = a * s / 3;
      const lit = shift && ((j % 2 === 0) === axis);
      ctx.fillStyle = lit || a % 3 === 1 ? gold : '#433a35';
      ctx.beginPath();
      ctx.moveTo(x + 1, -7); ctx.lineTo(x + s / 3 - 4, -7); ctx.lineTo(x + s / 3, -1); ctx.lineTo(x + 5, -1); ctx.fill();
    }
    ctx.restore();
  }
  for (const i of deck.sockets) {
    ctx.save();
    ctx.translate((i % W + .5) * s, (Math.floor(i / W) + .5) * s);
    const glowing = matches?.some(g => g.cells.includes(i));
    if (glowing) drawGlow(ctx, 0, 0, s * 0.72, '#ffc933', 0.45);
    ctx.strokeStyle = glowing ? '#fffdf3' : gold;
    ctx.lineWidth = s * .045;
    if (glowing) { ctx.shadowColor = '#fff3ad'; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.arc(0, 0, .462 * s, 0, TAU); ctx.stroke();
    ctx.translate(-.33 * s, -.33 * s);
    ctx.rotate(shift ? time * 6 : time * (hot ? 2.4 : 1));
    ctx.scale(s * .19, s * .19);
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU);
    ctx.fillStyle = '#2f252b'; ctx.fill();
    ctx.lineWidth = .18; ctx.stroke();
    ctx.fillStyle = glowing ? '#fffdf3' : gold;
    for (let r = 0; r < 5; r++) {
      ctx.beginPath(); ctx.arc(.6, 0, .205, 0, TAU); ctx.fill();
      ctx.rotate(TAU / 5);
    }
    ctx.fillRect(-.2, -.2, .4, .4);
    ctx.restore();
  }
  ctx.restore();
}

export function casing(ctx, L, time, hot = false) {
  // Spinning luminescent magnetic tape spools beside the board
  const marginL = L.bx - 16;
  const marginR = L.w - (L.bx + L.bw) - 16;
  const sideSpace = L.wide ? marginR : Math.min(marginL, marginR);
  const size = Math.min(68, sideSpace * 0.44);
  if (size < 22) return;
  const sides = L.wide ? [1] : [-1, 1];
  const speed = hot ? 2.2 : 0.75;
  ctx.save();
  for (const side of sides) {
    const cx = side < 0 ? L.bx - size - 16 : L.bx + L.bw + size + 16;
    const cy = L.by + L.bh * 0.5;
    for (let j = 0; j < 2; j++) {
      const sy = cy + (j - 0.5) * Math.min(L.bh * 0.54, size * 2.35);
      // Luminescent cyan/gold halo behind each spinning spool
      drawGlow(ctx, cx, sy, size * 1.45, hot ? '#ffc933' : (j === 0 ? '#59c8ff' : '#ffb73c'), hot ? 0.34 : 0.22);
      ctx.save();
      ctx.translate(cx, sy);
      ctx.scale(size, size);
      ctx.rotate(time * speed * (j ? -1.1 : 0.95) * side);
      for (const [r, c] of [[1, '#120d1d'], [0.95, hot ? '#ffc933' : '#59c8ff'], [0.9, '#1f162c'], [0.78, '#3d2a42'], [0.62, '#140f20'], [0.46, '#d99e52'], [0.41, '#fff2d6'], [0.16, '#231a30']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      }
      for (let n = 0; n < 6; n++) {
        ctx.fillStyle = n % 2 === 0 ? (hot ? '#ffc933' : '#3ff0c3') : '#32203b';
        ctx.beginPath(); ctx.arc(0, 0.3, 0.095, 0, TAU); ctx.fill();
        ctx.rotate(TAU / 6);
      }
      ctx.restore();
    }
    // Glowing magnetic tape ribbon threading between the two spools
    ctx.save();
    ctx.strokeStyle = hot ? 'rgba(255, 201, 51, 0.55)' : 'rgba(89, 200, 255, 0.4)';
    ctx.lineWidth = 2.5;
    const dy = Math.min(L.bh * 0.27, size * 1.175);
    ctx.beginPath();
    ctx.moveTo(cx - side * size * 0.72, cy - dy);
    ctx.lineTo(cx - side * size * 0.72, cy + dy);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
