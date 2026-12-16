import sheet from './courier.webp';
import { clamp, INK, line, oval, PAPER, poly, RED, shine, stamp } from './paint.js';

// Each 512 × 352 frame is registered to the rider’s hip and the paw on
// the wing. Keep the saddle steady as the forelegs reach forward.
const W = 512, H = 352;
const paws = [
  [322, 317], [330, 307], [351, 265], // compress, push off, spring
  [323, 323], [323, 325], [331, 327], // sail, gust, blink
  [353, 305], [372, 341], [389, 342], // reach, tip forward, pounce
];

// The two folded wings lift independently, with register marks following
// the paper's trailing edge. The leading paw owns (0,0) in flight.
function plane(c, t, wing, front, rush) {
  c.save();
  c.translate(-24, -1);
  c.scale(.5 + .5 * wing, wing);
  const width = 2.6;
  const edge = rush ? '#6c3528' : INK;
  const blue = rush ? '#db6728' : '#2961a1';
  if (!front) {
    c.scale(1, 1 - Math.sin(t * 7) * .08);
    poly(c, rush ? '#ffdda4' : '#c2d5e3', [-105,-34, 132,-5, -77,14], edge, width);
    poly(c, '#fff8e6', [-102,-32, 116,-6, -84,-4]);
    poly(c, '#9e796236', [-87,-5, 114,-5, -77,12]);
    poly(c, RED, [-102,-32, -92,-31, -75,-5, -86,-4]);
    poly(c, blue, [-79,-29, -69,-28, -52,-6, -62,-6]);
    oval(c, '#55447170', -17, -2, 74, 6);
  } else {
    poly(c, rush ? '#ffac48' : '#d29a7b', [-95,2, 132,-5, -48,32], edge, width);
    poly(c, '#703d3955', [-73,11, 121,-4, -53,24]);
    c.scale(1, 1 + Math.sin(t * 7) * .09);
    poly(c, rush ? '#ffe28a' : PAPER, [-62,0, 135,-5, -114,26], edge, width);
    poly(c, '#f5c897', [-105,24, 116,-3, -64,12]);
    poly(c, RED, [-62,1, -49,1, -89,21, -106,24]);
    poly(c, blue, [-36,1, -24,0, -55,17, -71,19]);
    poly(c, RED, [-12,0, 0,0, -25,14, -40,16]);
    line(c, '#fff', 1.4, -60,2, 104,-3);
  }
  c.restore();
}

function pose(s, elapsed, t) {
  if (elapsed < .065) return 0;
  if (s.diving) {
    if (s.vy < 590) return 6;
    return s.vy < 730 ? 7 : 8;
  }
  if (s.vy < -620) return 1;
  if (s.vy < -215) return 2;
  if (s.glide < .58) return 6;
  // A gust ripples through her hair, followed by a two-frame blink.
  const beat = Math.floor(t * 12) % 36;
  if (beat === 24 || beat === 25) return 5;
  return Math.floor(beat / 3) % 2 ? 4 : 3;
}

export function courier(load) {
  const atlas = load(sheet);
  const cells = [];
  let landing = 0, hurt = -1;
  function event(e, s) {
    if (e.type === 'delivery' || e.type === 'bounce') landing = s.time;
    if (e.type === 'hurt') hurt = s.time;
  }
  function draw(c, s, t, scale) {
    const i = pose(s, s.time - landing, t);
    const [ax, ay] = paws[i];
    // Copy a frame once at native resolution. Drawing sub-rectangles of
    // the full atlas at phone scale can lose fine lines to mipmapping.
    const cel = cells[i] ??= stamp(W, H, 1, ink => {
      ink.drawImage(atlas, i % 3 * W, Math.floor(i / 3) * H, W, H, 0, 0, W, H);
    });
    const glide = clamp(s.glide);
    c.save();
    c.scale(scale, scale);
    c.rotate(clamp(s.vy / 16200, -.04, .05));
    if (glide > .02) plane(c, t, glide, false, s.fever > 0);
    c.save();
    const k = .46;
    c.scale(k * (1 + .065 * s.squash), k * (1 - .14 * s.squash));
    if (s.time - hurt < .17 && t > 0) c.rotate(-.22 * (1 - (s.time - hurt) / .17));
    if (s.invincible > 0 && Math.sin(t * 28) > .22) c.globalAlpha = .64;
    c.drawImage(cel, -ax, -ay);
    // A glint travels over the brass lens as the pilot levels off.
    if (t && i >= 3 && i <= 5) {
      const glint = (t - landing - .55) / .2;
      if (glint > 0 && glint < 1) {
        const lens = i === 3 ? 401 : 409;
        shine(c,lens-ax+18*glint-9,128-ay-3*(i-3),18*Math.sin(Math.PI*glint));
      }
    }
    c.restore();
    if (glide > .02) plane(c, t, glide, true, s.fever > 0);
    c.restore();
  }
  return { draw, event, reset() { landing = 0; hurt = -1; } };
}
