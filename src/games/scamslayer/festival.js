import { backdrop } from '../kit/backdrop.js';
const shrine = backdrop('/images/scamslayer/shrine.webp');

export function nightMarket(c, w, reduced) {
  const { W, H, top } = w, t = reduced ? 0 : w.t;
  const hot = w.power.double > 0;
  const ink = '#170f35', flame = hot ? '#ffcb4b' : '#ff668b';
  c.save();
  if (w.fox && shrine.draw(c, -12, -12, W + 24, H + 24, .55, 0)) {
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, '#190f3b66');
    shade.addColorStop(.25, '#190f3b14');
    shade.addColorStop(.75, hot ? '#05334a61' : '#1a0c3d66');
    shade.addColorStop(1, '#0c092fbd');
    c.fillStyle = shade; c.fillRect(-12, -12, W + 24, H + 24);
  } else {
    skyline(c, W, H, top, ink, flame, hot);
  }
  lanterns(c, t, W, H, flame);
  c.restore();
}

function skyline(c, W, H, top, ink, flame, hot) {
  const g = c.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#241852'); g.addColorStop(.59, hot ? '#ad554a' : '#803663'); g.addColorStop(1, ink);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = Math.min(W * .23, (H - top) * .2), y = top + (H - top) * .35;
  c.fillStyle = hot ? '#ffcf68' : '#ff929e';
  c.beginPath(); c.arc(W * .55, y, r, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#733561', '#4e2953', '#2a1945'][i];
    c.beginPath(); c.moveTo(-20, H);
    for (let j = 0; j <= 44; j++) {
      c.lineTo(W * j / 44, y + H * (.09 * i + .09 * Math.cos(.26 * j + i) + .04 * Math.sin(.58 * j + 3 * i)));
    }
    c.lineTo(W, H); c.fill();
  }
  // Tiered silhouettes of temple roofs, bronze finials and glowing paper windows.
  for (const side of [-1, 1]) {
    c.save(); c.translate(W * (.5 + side * .39), y + H * (side > 0 ? .2 : .04));
    const size = Math.min(W / 610, H / 910);
    c.scale(size, size);
    c.fillStyle = ink; c.fillRect(-46, 0, 92, H / size); c.fillRect(-3, -99, 6, 120);
    for (let j = 0; j < 4; j++) {
      const a = 74 + j * 17;
      c.fillStyle = ink; c.beginPath(); c.moveTo(0, -54); c.quadraticCurveTo(a * .6, 0, a, -29);
      c.lineTo(a * .77, 0); c.lineTo(-a * .77, 0); c.lineTo(-a, -29); c.quadraticCurveTo(-a * .6, 0, 0, -54); c.fill();
      c.fillStyle = flame;
      for (let k = -2; k <= 2; k++) c.fillRect(k * 14 - 4, 6, 8, 16);
      c.translate(0, 65);
    }
    c.restore();
  }
}

function lanterns(c, t, W, H, flame) {
  for (let i = 0; i < 28; i++) {
    const x = W * ((i * .618 + 0.012 * Math.sin(t + i)) % 1);
    const h = H - ((i * .22 + t * (.027 + (i % 3) * .006)) % 1) * H;
    c.globalAlpha = .35 + (i % 3) * .18; c.fillStyle = flame;
    c.beginPath(); c.roundRect(x - 6, h, 12, 16, 4); c.fill();
    c.fillStyle = '#ffdf85'; c.fillRect(x - 2, h + 5, 4, 9);
  }
}

export function seals(c, w) {
  c.save();
  for (const o of w.objs) {
    if (!o.arrow || o.dead) continue;
    c.save(); c.translate(o.x, o.y - o.r * .88); c.scale(o.arrow, 1);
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
