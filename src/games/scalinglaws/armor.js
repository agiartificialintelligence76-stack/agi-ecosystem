// Broad ink edges keep the moving panels readable as silhouettes in the distance.
// Towering golden-plasma fusion aura, peak resonance counter reticle, and crisp tactical HUD.
import { cast } from '../kit/cast.js';
import { drawGlow, drawStarburst, rgba, TAU } from '../kit/fx.js';
const relay = cast('scalinglaws');

export function runner(ctx, x, y, r, foe, bob) {
  const size = r * 3.5;
  return relay.draw(ctx, foe ? 7 : 6, x, y - size * .44 - bob, size);
}

// The incoming sentry plants its feet and punches when the parry window
// opens. Only the friendly suit is seen from behind while moving.
function suit(ctx, foe, t, gap, reduced, time) {
  let frame = 2;
  if (foe) frame = gap < 2.2 ? 5 : 4;
  else if (t.hit > .36 || t.age < .18 || gap < 2.2) frame = 3;
  else if (!reduced && Math.floor(time * 11) % 2) frame = 1;
  if (frame === 1 && Math.floor(time * 5.5) % 2) ctx.scale(-1, 1);
  const side = frame === 5 ? 116 : 108;
  const shown = relay.draw(ctx, frame, 0, -49, side);
  if (shown && !foe && !reduced && t.age < .32) {
    const over = t.overdrive?.active;
    ctx.globalAlpha = 1 - t.age / .32;
    ctx.beginPath();
    ctx.ellipse(0, 0, t.age * 224, t.age * 46, 0, 0, TAU);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = over ? '#ffd859' : '#c1fffa';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  return shown;
}

const ink = '#201639';
export function armor(ctx, p, time, foe, reduced, t, gap) {
  if (!p) return;
  ctx.save();
  const over = Boolean(!foe && t?.overdrive?.active);
  const res = Boolean(!foe && t?.hit > .18 && t?.resonance);
  const k = p.s * (foe ? .0145 : over ? .0102 : .0094);
  ctx.translate(p.x, p.y); ctx.scale(k, k);
  ctx.lineJoin = 'round';

  // Towering Titan fusion plasma aura & rising energy rings behind the friendly giant
  if (!foe) {
    const auraCol = over || res ? '#ffd24a' : '#3ff0c3';
    const auraSub = over || res ? '#ff7b38' : '#7a5cff';
    const pulse = reduced ? 1 : 0.92 + Math.sin(time * (over ? 15 : 8)) * 0.1;
    drawGlow(ctx, 0, -52, (over ? 118 : 88) * pulse, auraCol, over ? 0.56 : 0.34);
    drawGlow(ctx, 0, -42, (over ? 82 : 60) * pulse, auraSub, over ? 0.38 : 0.24);
    if (!reduced) {
      for (let i = 0; i < (over ? 3 : 2); i++) {
        const q = (time * (over ? 2.4 : 1.5) + i / (over ? 3 : 2)) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - q) * (over ? 0.8 : 0.45);
        ctx.strokeStyle = i % 2 === 0 ? auraCol : '#ffffff';
        ctx.lineWidth = over ? 3.2 : 2;
        ctx.beginPath();
        ctx.ellipse(0, -10 - q * 88, 42 + q * (over ? 46 : 24), 10 + q * 8, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (over || res) {
        ctx.save();
        ctx.globalAlpha = res ? 0.52 : 0.24;
        drawStarburst(ctx, 0, -56, over ? 96 : 112, 12, res ? '#fff8cc' : '#ffd24a', null, time * 2.2);
        ctx.restore();
      }
    }
  } else if (gap > 0 && gap < 3.2) {
    // Incoming sentry threat reticle: turns blazing gold in the tight Perfect Resonance peak window
    const inRes = gap <= 1.05;
    const inCounter = gap <= 2.25;
    const col = inRes ? '#ffe658' : inCounter ? '#3ff0c3' : '#ff5a5f';
    drawGlow(ctx, 0, -48, inRes ? 94 : 68, col, inRes ? 0.52 : 0.26);
    if (!reduced) {
      const r = 46 + (gap / 3.2) * 56;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = inRes ? 4.2 : 2.6;
      ctx.globalAlpha = inRes ? 0.95 : 0.65;
      ctx.beginPath();
      ctx.arc(0, -48, r, 0, TAU);
      ctx.stroke();
      if (inRes) {
        ctx.save();
        ctx.globalAlpha = 0.46;
        drawStarburst(ctx, 0, -48, 72, 8, '#fff4a8', null, time * 5);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  const edge = foe ? '#ffed91' : over ? '#fff6bd' : '#d9ffff';
  const plate = foe ? '#e4374a' : over ? '#ffb838' : '#835afb';
  const shade = foe ? '#981938' : over ? '#b8531b' : '#493bb1';
  const glow = foe ? '#ffa637' : over ? '#fff9d6' : '#28fff1';
  function panel(color, points, line = 2.2) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    if (line) { ctx.lineWidth = line; ctx.strokeStyle = ink; ctx.stroke(); }
  }
  const stride = reduced ? 0 : Math.sin(time * (foe ? 6 : over ? 20 : 16));
  ctx.fillStyle = over ? '#ffd24a55' : '#16052b88'; ctx.beginPath(); ctx.ellipse(0, 1, over ? 58 : 48, 8, 0, 0, TAU); ctx.fill();
  ctx.translate(0, -3 - Math.abs(stride) * 3);
  if (suit(ctx, foe, t, gap, reduced, time)) {
    ctx.restore();
    return;
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    const step = Math.max(stride * side, 0);
    ctx.save(); ctx.translate(2, -9 * step); ctx.rotate(.25 * step);
    panel(ink, [6, -39, 21, -37, 28, -16, 15, -14]);
    panel(plate, [14, -21, 30, -26, 36, -5, 27, -1, 13, -6]);
    panel(edge, [14, -16, 32, -20, 30, -23, 14, -19], 0);
    panel(shade, [13, -6, 34, -8, 39, 0, 12, 0]);
    panel(glow, [18, -6, 27, -6, 25, -3, 18, -3], 0);
    ctx.restore();
    panel(ink, [20, -58, 36, -54, 42, -35, 27, -33]);
    panel(shade, [20, -48, 50, -44, 57, -19, 37, -13, 24, -23]);
    panel(plate, [21, -47, 46, -52, 52, -31, 32, -24, 23, -29]);
    panel(edge, [26, -45, 43, -49, 48, -43, 27, -39], 0);
    for (let i = 0; i < 3; i++) panel(ink, [32 + i * 7, -24, 37 + i * 7, -27, 39 + i * 7, -19, 35 + i * 7, -16], 1);
    panel(plate, [11, -58, 19, -72, 46, -69, 56, -48, 36, -43]);
    panel(edge, [20, -69, 44, -67, 49, -58, 16, -63], 0);
    panel(shade, [36, -53, 49, -57, 53, -49, 36, -45], 0);
    if (!foe) {
      const tail = reduced ? 16 : 22 + stride * side * 8;
      panel(glow, [30, -42, 36, -38, 61, -23 + tail, 50, -26 + tail, 57, -18 + tail, 37, -19], 0);
      panel('#fff', [33, -40, 39, -32, 53, -30 + tail, 42, -25], 0);
    }
    ctx.restore();
  }
  panel(shade, [-23, -56, 23, -56, 14, -27, 0, -23, -15, -27]);
  panel(edge, [-27, -63, 27, -63, 21, -48, 0, -36, -22, -49]);
  panel(ink, [-24, -62, 24, -62, 18, -51, 0, -41, -18, -51]);
  panel(glow, [-13, -55, 0, -50, 13, -55, 0, -44], 0);
  panel(plate, [-17, -80, -10, -88, 12, -88, 18, -79, 15, -62, 0, -55, -16, -63]);
  panel(edge, [-14, -79, -9, -86, 10, -86, 12, -82], 0);
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s, 1);
    panel(foe ? glow : edge, [9, -72, 27, -94, 21, -70, 12, -65], 1.7);
    ctx.restore();
  }
  panel(ink, [-15, -76, 0, -71, 15, -76, 13, -65, 0, -60, -13, -65]);
  panel(glow, [-12, -73, 0, -68, 12, -73, 10, -67, 0, -65, -10, -67], 0);
  ctx.restore();
}

export function meter(ctx, L, S, pill) {
  const t = S.titan, d = t.next - S.z, near = t.next < S.length && d < 10;
  const over = t.overdrive?.active;
  const ready = t.overdrive?.ready;
  const text = t.hit ? t.text :
    over ? 'OVERDRIVE ×2' :
      ready && !near ? 'SHOCKSLAM READY [E]' :
        t.fused ? (near ? 'BRACED' : 'TAP TO SPLIT') :
          near ? (d < 1.1 ? 'RESONANCE NOW!' : d < 2.3 ? 'COUNTER!' : 'TAP TO FUSE') :
            t.charge < .28 ? 'CHARGING' : 'SWARM  /  ' + t.broken + ' K.O.';
  const col = over ? '#ffd24a' : ready && !near ? '#ffe658' :
    near && !t.fused ? (d < 1.1 ? '#ffe658' : '#ff7559') :
      t.fused ? '#3dfff4' : '#ffe658';
  const x = L.cx, y = L.top + 20;
  if (over || ready || (t.hit && t.resonance)) {
    drawGlow(ctx, x, y, 74, over || ready ? '#ffd24a' : '#3ff0c3', 0.34);
  }
  pill(ctx, x, y, text, col, 14);
  if (t.hit && t.perfect) relay.draw(ctx, 0, x - 112, y + 6, 48);
  ctx.save(); ctx.translate(x, y + 19); ctx.transform(1, 0, -.4, 1, 0, 0);
  ctx.fillStyle = ink; ctx.fillRect(-64, -2, 128, 11);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i < t.charge * 10 ? col : rgba('#473c64', 0.9);
    ctx.fillRect(-61 + i * 12.4, 0, 10, 7);
  }
  ctx.restore();
}
