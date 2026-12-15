// A cut-paper alpine lake. Paint the scenery once per resize, then move
// only the crane and a handful of highlights on top of the cached sheet.
const TAU = 2 * Math.PI;
export const mix = (a, b, t) => a + (b - a) * t;

export function poly(c, fill, ...pts) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

export function glow(c, x, y, radius, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function glint(c, x, y, r, color = '#fff4bc') {
  const d = r * 0.18;
  poly(c, color, x, y - r, x + d, y - d, x + r * 0.72, y, x + d, y + d,
    x, y + r, x - d, y + d, x - r * 0.72, y, x - d, y - d);
}

function pine(c, x, y, h, ink) {
  const r = h * 0.19;
  c.beginPath();
  c.moveTo(x, y - h);
  for (let i = 1; i <= 5; i++) {
    const v = y - h + i * h * 0.183;
    c.lineTo(x + r * i / 5, v);
    c.lineTo(x + r * i / 11, v - h * 0.035);
  }
  c.lineTo(x + h * 0.038, y + 1);
  c.lineTo(x - h * 0.038, y + 1);
  for (let i = 5; i > 0; --i) {
    const v = y - h + i * h * 0.183;
    c.lineTo(x - r * i / 11, v - h * 0.035);
    c.lineTo(x - r * i / 5, v);
  }
  c.fillStyle = ink;
  c.fill();
}

export function landscape(c, w, h, title, mobile) {
  let seed = 63;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const u = Math.min(w, h), horizon = h * 0.805;
  const focus = title && !mobile ? 0.735 : 0.5;
  const gradient = c.createLinearGradient(0, 0, 0, horizon);
  for (const [p, color] of [[0, '#090f32'], [.34, '#172c63'], [.60, '#42569d'],
    [.76, '#a276b0'], [.91, '#ff9992'], [1, '#ffe6b1']]) gradient.addColorStop(p, color);
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  glow(c, focus * w, horizon, u * .64, '#ffd298ac');
  glow(c, w * .89, h * .17, u * .57, '#265bd64a');

  for (let i = 0; i < Math.min(w * h / 2100, 1100); i++) {
    const x = rand() * w, y = rand() * h * .7;
    c.globalAlpha = rand() * .6 + .2;
    if (i % 12 === 0) glint(c, x, y, 1.6 + rand() * 5);
    else {
      c.fillStyle = '#fff6e7';
      const r = .55 + rand() * 1.45;
      c.fillRect(x, y, r, r);
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const x = w * [.14, .46, .87, .96][i], y = h * [.23, .13, .32, .09][i];
    const len = u * (rand() * .13 + .09);
    poly(c, '#ffecd98c', x, y, x + len, y - len * .36, x + 1, y + 1);
    glint(c, x, y, 3.3);
  }

  // Thin strips of cloud and distant, snow-lit ridges.
  for (let i = 0; i < 35; i++) {
    const x = rand() * w, y = h * (.51 + rand() * .26), r = (.02 + rand() * .16) * u;
    poly(c, '#ffdec52b', x - r, y, x, y - r * .05, x + r * .65, y - r * .03, x + r, y);
  }
  for (let layer = 0; layer < 2; layer++) {
    const dx = Math.max(u * .11, w / 18);
    for (let x = -dx; x < w + dx; x += dx * .72) {
      const r = dx * (1.3 + rand());
      const y = horizon - h * (.03 + rand() * .115 + Math.abs(x / w - focus) * .18 - layer * .03);
      const ink = layer ? '#3d437e' : '#8665a2';
      poly(c, ink, x - r, horizon, x - .37 * r, mix(horizon, y, .64), x, y, x + r, horizon);
      poly(c, layer ? '#2b3464' : '#735e98', x, y, x + r, horizon, x - r * .3, horizon, x + .03 * r, mix(y, horizon, .29));
      poly(c, layer ? '#c092bd' : '#f8bfbc', x, y, x + .23 * r, mix(y, horizon, .23),
        x + .025 * r, mix(y, horizon, .14), x - .14 * r, mix(y, horizon, .31),
        x - .12 * r, mix(y, horizon, .19), x - .36 * r, mix(y, horizon, .37));
    }
  }
  const water = c.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, '#ffc499');
  water.addColorStop(.2, '#ba85b1');
  water.addColorStop(.65, '#46569a');
  water.addColorStop(1, '#1f3369');
  c.fillStyle = water;
  c.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < 200; i++) {
    const t = rand(), x = i % 3 ? rand() * w : focus * w + (rand() - .5) * u * (.15 + t * .38);
    const y = mix(horizon, h, t), r = rand() * u * .07;
    poly(c, i % 3 ? '#42397a48' : '#ffe5b594', x - r, y, x + r, y, x, y + 1 + t * 2);
  }
  for (const side of [-1, 1]) {
    const edge = side === -1 ? 0 : w;
    for (let i = 0; i < 3; i++) {
      const ink = ['#242c59', '#141e45', '#0b1232'][i];
      const width = (side === -1 ? focus : 1 - focus) * w * [.8, .69, .61][i];
      const end = horizon + h * [.035, .11, .22][i];
      const slope = t => end - h * (.26 - .032 * i) * (1 - t) ** 1.65;
      for (let j = 0; j < 90; j++) {
        const t = j / 90, a = edge - side * width * t;
        const b = edge - side * width * (t + 1 / 90);
        poly(c, ink, a + side, slope(t), b, slope(t + 1 / 90), b, end, a + side, end);
        pine(c, a, slope(t) + 1, (1.12 - t) * u * (.025 + rand() * [.065, .13, .26][i]), ink);
      }
    }
  }

  // A little printed texture, identical on every device.
  const grain = document.createElement('canvas');
  grain.width = grain.height = 160;
  const g = grain.getContext('2d'), pix = g.createImageData(160, 160);
  for (let i = 0; i < pix.data.length; i += 4) {
    pix.data[i] = pix.data[i + 1] = pix.data[i + 2] = rand() < .5 ? 255 : 0;
    pix.data[i + 3] = rand() * 11;
  }
  g.putImageData(pix, 0, 0);
  c.fillStyle = c.createPattern(grain, 'repeat');
  c.fillRect(0, 0, w, h);
  if (title) {
    const shade = mobile ? c.createLinearGradient(0, h * .28, 0, h) : c.createLinearGradient(0, 0, w * .64, 0);
    shade.addColorStop(0, mobile ? '#070e2b00' : '#080f32ca');
    shade.addColorStop(.7, mobile ? '#070e2bba' : '#080f325c');
    shade.addColorStop(1, mobile ? '#070e2bdf' : '#080f3200');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
}

// The messenger crane. Its wings hinge along the two body folds.
export function crane(c, cx, cy, size, t, star) {
  c.save();
  c.translate(cx, cy);
  c.scale(size / 500, size / 500);
  glow(c, 0, 0, 260, '#89c4ff33');
  c.lineWidth = 1;
  c.strokeStyle = '#ffdcae73';
  for (const r of [174, 180, 225]) {
    c.beginPath();
    c.arc(0, 0, r, -.93 * Math.PI, .87 * Math.PI);
    c.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60;
    const r = i % 5 === 0 ? 172 : 177;
    c.beginPath();
    c.moveTo(180 * Math.cos(a), 180 * Math.sin(a));
    c.lineTo(r * Math.cos(a), r * Math.sin(a));
    c.stroke();
  }
  for (const [x, y, r] of [[-124, -130, 16], [226, 0, 14], [99, 151, 10], [141, -174, 10], [-180, 1, 7]]) {
    glint(c, x, y, r + 2 * Math.sin(x + t * 2));
  }
  c.translate(0, Math.sin(t * 1.5) * 6);
  const flap = 14 * Math.sin(t * 1.5 + 1);
  // Tail, far wing, neck and beak.
  poly(c, '#ffb475', -26, 68, 249, -91, 93, 62);
  poly(c, '#df6568', 249, -91, 51, 64, -24, 66);
  poly(c, '#f29785', -51, 41, -72, -156 - flap, 86, 40);
  poly(c, '#ffc992', -72, -156 - flap, -12, 41, 52, 48);
  poly(c, '#fff3d9', -69, 72, -165, -71, -135, -66, 15, 42);
  poly(c, '#f3a87f', -165, -71, -58, 71, -15, 62);
  poly(c, '#ffc67e', -165, -71, -135, -66, -217, -29);
  poly(c, '#ff805e', -165, -71, -181, -45, -217, -29);
  poly(c, '#fff7db', -99, 9, -10, 20, 133, -6, 40, 94, -51, 77);
  poly(c, '#ffbf84', -99, 9, -17, 55, 40, 94, -50, 77);
  poly(c, '#f7796a', -48, 77, -17, 55, 40, 94);
  // Near wing.
  poly(c, '#fff4dc', -64, 13, 103, -214 + flap, 83, 12, -19, 56);
  poly(c, '#ffda94', 103, -214 + flap, 34, 6, -19, 56);
  poly(c, '#ff906a', 103, -214 + flap, 83, 12, 34, 6);
  poly(c, '#df5b63', 34, 6, 83, 12, -19, 56);
  poly(c, '#ffda9e', -19, 56, 134, -6, 40, 94);
  poly(c, '#ffb17b', 134, -6, 40, 94, 47, 59);
  poly(c, '#fffcef', -64, 13, -19, 56, -98, 9);

  const swing = Math.sin(t * 1.8) * 6;
  c.beginPath();
  c.moveTo(-215, -29);
  c.quadraticCurveTo(-216, 30, -205 + swing, 74);
  c.strokeStyle = '#fff1b1';
  c.lineWidth = 1.6;
  c.stroke();
  glow(c, -205 + swing, 89, 78, '#ffd74e89');
  star(c, -205 + swing, 89, 31, 0, .1);
  c.restore();
}
