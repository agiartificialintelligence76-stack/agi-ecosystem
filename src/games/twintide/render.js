import { OUT, speed, separation, linedUp } from './rules.js';
import { DEMO, REDUCED } from '../kit/env.js';
import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';
import {
  AmbientMotes, Callouts, Flash,
  drawGlow, drawSpeedLines, drawStarburst, drawVignette, rgba,
} from '../kit/fx.js';

const tide = cast('twintide');
const pond = backdrop('/images/games/scenes/twintide.webp');

const PI = Math.PI, TAU = PI * 2;
const ink = '#062d43', cream = '#fff6dc', sun = '#ffbd42';
const paths = new Map();
function shape(c, path, color, line, width = 1) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  const p = paths.get(path);
  if (color) { c.fillStyle = color; c.fill(p); }
  if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(p); }
}
function dot(c, x, y, r, color, h = r) {
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function ring(c, x, y, r, color, w, h = r, a = 0, b = TAU) {
  c.beginPath();
  c.ellipse(x, y, r, h, 0, a, b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function shine(c, x, y, size, color) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  shape(c, 'M0-1 Q.07-.1 .8 0 Q.07.1 0 1 Q-.07.1-.8 0 Q-.07-.1 0-1', color);
  c.restore();
}

function lotus(c, x, y, size, angle, flower) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  dot(c, 2, 6, 34, '#062e4466', 30);
  c.rotate(angle);
  shape(c, 'M5 2 L31-5 A32 30 0 1 0 29 11 Z', '#299782', '#0d4c57', 2);
  ring(c, 0, 0, 31, '#a6d57f', 2, 29, 2.7, 5.9);
  for (let i = 0; i < 7; i++) {
    c.rotate(TAU / 8);
    shape(c, 'M1 0 Q14-3 29 0 Q16 0 2 2', '#79c27b');
  }
  if (flower) {
    for (let i = 0; i < 16; i++) {
      if (i === 8) { c.scale(.7, .7); c.rotate(.38); }
      c.rotate(TAU / 8);
      shape(c, 'M0 0 Q-13-8 0-22 Q12-8 0 0', i < 8 ? '#ff8793' : '#ffe3cf', '#ffbac1', 1.2);
      shape(c, 'M0 0 Q-6-5 0-15 Q3-4 0 0', '#ff7797');
    }
    dot(c, 0, 0, 9, sun);
    dot(c, -1, -2, 5, cream);
  }
  c.restore();
}

// Cache the riverbed as a single plate. Ripples and loose petals drift above it.
function river(w, h, scale, ratio, title) {
  const bed = document.createElement('canvas');
  bed.width = Math.round(w * ratio);
  bed.height = Math.round(h * ratio);
  const c = bed.getContext('2d');
  c.scale(ratio, ratio);
  c.translate(w / 2, 0);
  c.scale(scale, scale);
  const half = w / scale / 2, high = h / scale;
  const g = c.createLinearGradient(0, 0, 0, high);
  g.addColorStop(0, '#07516b');
  g.addColorStop(.45, '#13998f');
  g.addColorStop(1, '#075875');
  c.fillStyle = g;
  c.fillRect(-half, 0, 2 * half, high);
  for (let i = -half; i < half + 60; i += 48) {
    for (let j = 0; j < high + 50; j += 30) {
      for (let k = 0; k < 3; k++) {
        ring(c, i + j % 60 * .8, j, 23 - k * 6, '#ade9cd12', 1.3, 18 - k * 5, PI, TAU);
      }
    }
  }
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    const edge = title ? half * .9 : 221;
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.moveTo(half + 60, -30);
      for (let y = -30; y <= high + 30; y += 6) {
        const wave = Math.sin(y * .013 + dir) * 21 + Math.sin(y * .023 + j * .1) * 12;
        c.lineTo(edge - 14 + wave + j * 23, y);
      }
      c.lineTo(half + 60, high + 30);
      c.fillStyle = ['#86dec533','#0b606a','#094f5c','#073d52'][j];
      c.fill();
      c.strokeStyle = '#9ce7c758';
      c.lineWidth = 2;
      c.stroke();
    }
    for (let x = 0; x < half - edge + 85; x += 135) {
      c.globalAlpha = x === 0 ? 1 : .52;
      for (let y = dir * 62 - (x % 2) * 102; y < high + 140; y += 224) {
        const z = x + edge + Math.sin(y) * (x === 0 ? 13 : 31);
        lotus(c, z + 37, y - 41, 1.13, x + y, false);
        lotus(c, z + 7, y + 10, 1.17 + Math.sin(y * .63) * .2, y, x === 0 || Math.cos(y) > .25);
        lotus(c, z + 51, y + 43, .83, y * 2, false);
        lotus(c, z - 12, y + 58, .45, x - y, false);
      }
    }
    c.restore();
  }
  return bed;
}

function koi(c, x, y, size, angle, red, time, steer = 0) {
  const patch = red ? '#fa4830' : '#103454';
  const base = red ? '#fff8db' : '#ffc040';
  const fin = red ? '#ffd5ac' : '#ff8937';
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  const sway = Math.sin(time);
  dot(c, 4, 42, 18, '#05374b80', 41);
  // The hit ring tracks the forehead spot. Cancel the extra width of the
  // bent tail on the side strokes to keep that spot planted as the koi turn.
  const stroke = REDUCED ? 0 : sway + steer;
  const turn = stroke < -.52 ? -1 : stroke > .52 ? 1 : 0;
  const pose = (red ? 0 : 3) + (turn < 0 ? 1 : turn > 0 ? 2 : 0);
  if (tide.draw(c, pose, turn * 6, 46, 115, 120)) {
    c.restore();
    return;
  }
  c.save();
  c.translate(sway * 3, 56);
  c.rotate(sway * .32);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.rotate(.12 * Math.cos(time * 1.3));
    shape(c, 'M-4 0 C0 27 24 21 24 54 C14 40 -6 44 -3 14 Z', fin, ink, 1.3);
    shape(c, 'M0 6 Q1 28 19 41 Q4 33 0 6', base);
    shape(c, 'M1 11 Q8 20 14 35 Q0 18 1 11', patch);
    c.restore();
  }
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(12, 19);
    c.rotate(sway * .22);
    shape(c, 'M0 0 Q19 3 18 27 Q2 24 -3 12 Z', base, ink, 1.5);
    shape(c, 'M0 0 Q12 4 14 20 Q5 10 1 14 Z', fin);
    shape(c, 'M0 3 L13 18 M1 7 L8 19', null, cream, 1);
    c.restore();
  }
  shape(c, 'M0-11 C-24-10 -18 33 -8 53 L-3 68 Q0 75 4 68 L9 52 C16 37 24-10 0-11', base, ink, 2);
  shape(c, 'M-13 14 Q-9 42 2 68 Q-2 38 -4 35 Q-12 30 -13 14', '#ffe8bb99');
  shape(c, 'M-10-2 Q-1-11 8 0 Q13 8 5 13 Q-5 17 -10 7 Z M-15 20 Q-8 15 1 23 Q15 19 14 31 L10 40 Q3 39 1 32 Q-9 36 -12 31 Z M-7 46 Q0 39 8 49 L4 61 Q-5 57 -7 46', patch);
  shape(c, 'M0 24 Q-5 33 1 52 Q6 27 0 24', base, '#fff4c5', .8);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    dot(c, 12, 6, 3.7, cream);
    dot(c, 12.5, 5, 2.9, ink);
    dot(c, 12, 4, 1, 'white');
    shape(c, 'M9-5 Q22-11 22-3', null, cream, 1.2);
    for (let j = 0; j < 4; j++) ring(c, 9 - j, 26 + j * 5, 2.6, '#fff4c6a8', 1, 3, .3, 2.6);
    c.restore();
  }
  c.restore();
}

function stone(c, x, y, width) {
  c.save();
  c.translate(x, y);
  c.scale(width / 86, 1);
  dot(c, 0, 7, 91, '#062e4377', 39);
  ring(c, 0, 0, 93, '#9ae5d3', 3, 40, .18, 3.45);
  ring(c, 0, 0, 98, '#d2f8d9', 1.5, 48, 1.7, 2.98);
  shape(c, 'M-85 10 L-77-15 -62-26 -35-25 -17-42 26-39 42-28 62-24 83-8 86 12 67 29 13 36 -56 31 Z', '#112c40', '#052439', 3);
  shape(c, 'M-76-10 L-60-24 -35-21 -8-39 23-36 43-24 60-22 79-6 60 11 16 17 -14 5 -32 15 -66 11 Z', '#305369');
  shape(c, 'M-36-16 L-15-39 24-37 40-24 10-27 -20-9 Z M-79 1 L-70-19 -56-24 -39-20 -62-12 Z', '#618587');
  shape(c, 'M12 16 L40-24 45 4 66 10 45 22 Z M-55 23 L-33 13 -14 7 -31 30 Z', '#223d56');
  shape(c, 'M-26 6 Q-8 24 16 21 L51 17 Q39 28 -2 32 L-42 29 -62 23 Z', '#082839');
  for (let i = 0; i < 11; i++) dot(c, 83 * Math.sin(i * 2), 24 + 12 * Math.abs(Math.cos(i * 2)), 2 + i % 4, '#d1fbee');
  c.restore();
}

function pearl(c, x, y, gold, pulse) {
  c.save();
  c.translate(x, y);
  const glow = gold ? '#ffc33c' : '#9bfff1';
  dot(c, 0, 0, 26, glow + '33');
  ring(c, 0, 0, 21 + pulse * 2, glow, 1.7);
  dot(c, 0, 1, 15, gold ? '#ca5a16' : '#297e92');
  dot(c, 0, 0, 13, gold ? '#ffaf18' : '#7edccc');
  dot(c, -1, -2, 11, gold ? '#ffe46a' : '#fff8d8');
  if (gold) shine(c, 0, 0, 11, '#ff7518');
  else dot(c, -4, -6, 5, 'white');
  shine(c, 13, -12, 9 + pulse * 4, cream);
  c.restore();
}

// A floating shrine. The roof and posts sit below the water, the paper
// lanterns and their broken reflections move downstream with the course.
function lantern(c, x, y, size, t) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  for (let j = 1; j < 7; j++) {
    dot(c, Math.sin(t * 3 + j) * 4, 26 + j * 6, 19 - j * 2, '#ff897778', 1.9);
  }
  for (let j = 3; j; j--) dot(c, 0, 0, j * 17, '#ff886124');
  if (tide.draw(c, 6, 0, 3, 80)) {
    c.restore();
    return;
  }
  shape(c, 'M-10-24H10V20H-10Z M-2 19H2V35H-2Z', '#461733');
  dot(c, 0, 0, 17, '#ff3866', 21);
  dot(c, 0, 0, 13, '#ff819a', 20);
  shape(c, 'M-14-12H14M-16-6H16M-16 0H16M-16 6H16M-14 12H14', null, '#8e2b5c6e', 2);
  shine(c, 0, 0, 14, '#fff5ab');
  c.restore();
}

function shrine(c, y, t) {
  c.save();
  c.translate(0, y);
  for (const s of [-1, 1]) {
    dot(c, s * 194, 124, 28, '#111e3dcc', 10);
    shape(c, s === 1 ? 'M180 126L176 0H195L205 126Z' : 'M-180 126L-176 0H-195L-205 126Z', '#d84836', '#441934', 4);
  }
  shape(c, 'M-230-22Q0 7 230-22L214 0Q0 25-214 0Z M-205 20H205V30H-205Z', '#e95e3c', '#451732', 4);
  shape(c, 'M-230-25Q0 4 230-25', null, '#ffbe62', 4);
  shape(c, 'M-14-4H14V36H-14Z', '#2d1637', '#ffbc6a', 3);
  shine(c, 0, 16, 11, '#ffc568');
  for (const s of [-1, 1]) lantern(c, s * 208, 57, .82, t);
  c.restore();
}

import { arc, bloom, phase, margin, eclipseRatio } from './duet.js';
export function createRenderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  let w, h, ratio, bed, wasTitle, scale, t = 0, tilt = 0, lastX = 0;
  const waves = [];
  const petals = new AmbientMotes(30, { style: 'petals', colors: ['#ffc4d6', '#ffe3ef', '#ff99b8', '#fff5de'], seed: 777 });
  const flash = new Flash();
  const callouts = new Callouts();
  function gate(row, y, caught) {
    if (!row.gold) {
      if (row.target === OUT) stone(c, 0, y, 86);
      else for (const side of [-1, 1]) stone(c, side * 169, y, 64);
    }
    if (!caught) {
      for (const side of [-1, 1]) pearl(c, side * row.target, y, row.gold, Math.sin(t * 4));
    }
  }
  return {
    reset() { waves.length = 0; tilt = 0; lastX = 0; flash.clear(); callouts.clear(); },
    event(e, run) {
      if (!run.duet) waves.push({ ...e, x: separation(run) });
      if (e.eclipseTriggered) {
        flash.trigger('#ffc933', .42, .28);
        callouts.show('ECLIPSE HARMONY!', {
          color: '#ffc933',
          sub: e.cleared > 0 ? `×2 WALTZ · ${e.cleared} EDDY CLEARED` : '×2 WALTZ · GOLDEN LOTUS',
          life: 1.35, size: 30, yRatio: .2,
        });
      } else if (e.cleared > 0 && e.caught) {
        flash.trigger('#ffde75', .26, .18);
        callouts.show('LOTUS WAVE!', { color: '#ffde75', sub: `+${e.cleared * 120} HARMONY`, life: .95, size: 26, yRatio: .21 });
      } else if (e.caught && e.eclipse && e.perfect) {
        flash.trigger('#fff0a8', .2, .14);
      }
    },
    draw(run, title, dt) {
      if (!REDUCED) t += dt;
      const eclipseOn = Boolean(run?.eclipsePairs > 0);
      petals.update(dt, eclipseOn ? 1.9 : 1);
      flash.update(dt);
      callouts.update(dt);
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (w !== canvas.clientWidth || h !== canvas.clientHeight || wasTitle !== title || ratio !== dpr) {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        if (!w || !h) return;
        wasTitle = title;
        ratio = dpr;
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        scale = Math.min(w / 468, h / 576);
        bed = river(w, h, scale, ratio, title);
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.drawImage(bed, 0, 0, w, h);
      // Render the brand-new moonlit celestial lotus pond backdrop beneath animated water ripples.
      c.save();
      c.globalAlpha = title ? .74 : run?.duet ? (eclipseOn ? .78 : .68) : .38;
      pond.draw(c, 0, 0, w, h, .5, .5);
      c.restore();
      if (!title) {
        const gradient = c.createLinearGradient(0, 0, 0, h);
        gradient.addColorStop(0, ['#281344a6', '#8e244888', '#151c52a0', '#521b4292'][Math.floor(run.gates / 10) % 4]);
        gradient.addColorStop(.55, eclipseOn ? '#2d245848' : '#10346b55');
        gradient.addColorStop(1, '#140e43b8');
        c.fillStyle = gradient;
        c.fillRect(0, 0, w, h);
      }
      // Subtle animated water shimmer ripples across the pond surface
      if (!REDUCED) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
          const rx = ((i * .193 + .11) % 1) * w;
          const ry = ((i * .271 + .17) % 1) * h;
          const rp = ((t * .42 + i * .37) % 1);
          c.globalAlpha = (1 - rp) * (eclipseOn ? .24 : .15);
          ring(c, rx, ry, 10 + rp * 48, eclipseOn ? '#ffe088' : '#a8f2e8', 1.2, (10 + rp * 48) * .72);
        }
        c.restore();
      }
      c.lineCap = c.lineJoin = 'round';
      c.save();
      c.translate(w / 2, 0);
      c.scale(scale, scale);
      const high = h / scale;
      const flow = title ? 0 : run.tick;
      if (!title) {
        const period = Math.max(high * 1.4, 980);
        c.globalAlpha = .71;
        shrine(c, (flow * .78 + high * .16 + 160) % period - 160, t);
        c.globalAlpha = 1;
        for (let i = -2; i < 5; i++) {
          const y = (flow * .38 + i * 255 + 1020) % 1785 - 90;
          for (const s of [-1,1]) lantern(c, s * 221, y + 46 * s, .64, t);
        }
      }
      for (let i = 0; i < 64; i++) {
        const x = (i * 141.5 % 430) - 215 + Math.sin(t + i) * 4;
        const y = ((i * 287 + flow * .83) % (high + 110)) - 55;
        if (i % 8 === 0) shine(c, x, y, 5 + 3 * Math.sin(i + t * 3), '#effcde');
        else if (i % 11 === 0) dot(c, x, y, 5, '#ffa1a7', 2);
        else ring(c, x, y, i % 4 + 1.5, '#cdf6d877', 1);
      }
      c.restore();
      if (title) {
        const portrait = w <= h * 1.06;
        const size = portrait ? Math.min(w * .36, h * .153) : Math.min(w * .204, h * .36);
        c.save();
        c.translate(portrait ? w / 2 : w * .74, portrait ? h * .22 : h * .50);
        c.scale(size / 100, size / 100);
        dot(c, 0, 0, 99, '#ff7943');
        dot(c, 0, 0, 89, '#ff9151');
        for (let i = 0; i < 9; i++) {
          const y = i * 9 + 4;
          dot(c, 0, y, Math.sqrt(93 ** 2 - y ** 2), '#ffbc60', 2 + i / 4);
        }
        ring(c, 0, 0, 104, '#ffe791', 1);
        ring(c, 0, 0, 110, '#ffce72', 2, 110, 3, 5.2);
        c.rotate(-.45 + Math.sin(t * .6) * .09);
        for (let side = 0; side <= 1; side++) {
          c.rotate(PI);
          ring(c, 0, 0, 86, '#fff4c4', 2, 86, .48, 1.45);
          if (tide.image?.naturalHeight) {
            koi(c, 43, -55, 1.16, .04, !side, t * 3 + side * PI);
          } else koi(c, 47, -58, 1.26, -.24, !side, t * 3 + side * PI);
          for (let i = 0; i < 6; i++) dot(c, 5 + i * 5, -53 - i * 7, 1 + i % 3, cream);
          shine(c, -94, 35, 11 + Math.sin(t * 3) * 2, cream);
        }
        c.restore();
        petals.draw(c, w, h, .72);
        drawVignette(c, w, h, '#061529', .34);
        return;
      }
      c.save();
      if (run.duet) {
        if (eclipseOn && !REDUCED) drawSpeedLines(c, w, h, t, '#ffd866', .38);
        waltz(c,run,w,h,t);
        c.restore();
        petals.draw(c, w, h, eclipseOn ? .86 : .62);
        drawVignette(c, w, h, '#061529', eclipseOn ? .24 : .34);
        flash.draw(c, w, h);
        callouts.draw(c, w, h);
        return;
      }
      c.translate(w / 2, h * .695);
      c.scale(scale, scale);
      const x = separation(run), pace = speed(run);
      for (const side of [-1, 1]) {
        ring(c, side * x, 22, 25, '#abf8d5aa', 2, 31, PI, TAU);
        for (let i = 1; i < 5; i++) {
          const off = (i * 23 + flow * 1.3) % 90;
          ring(c, side * x, 65 + off, 12 + off * .21, '#b0f5db77', 1.8, 26, .42, 2.72);
        }
      }
      // The next pair will land here. Show the timing line even on still
      // water, so the halfway point of a switch is visible on a small phone.
      const next = run.rows[0];
      if (next && !DEMO && !run.over) {
        const aligned = linedUp(next, x);
        const color = next.gold ? '#ffd457' : '#baffec';
        c.save();
        c.setLineDash(aligned ? [] : [5, 6]);
        for (const side of [-1, 1]) {
          const tx = next.target * side;
          ring(c, tx, 0, 25, '#042837a8', 5);
          ring(c, tx, 0, 25, aligned ? color : color + 'bc', aligned ? 3.5 : 2);
        }
        c.restore();
      }
      for (const charm of run.charms) {
        const y = (run.tick - charm.tick) * pace;
        if (y < -high * .695 - 60) continue;
        for (const s of [-1, 1]) {
          lantern(c, s * charm.target, y, 1.15, t);
          ring(c, s * charm.target, y, 31, '#ffedc0', 2);
        }
      }
      for (const row of run.rows) {
        const y = (run.tick - row.tick) * pace;
        if (y < -high * .695 - 64) break;
        gate(row, y, false);
      }
      while (waves.length && (run.tick - waves[0].row.tick) * pace > high * .31 + 80) waves.shift();
      for (const e of waves) gate(e.row, (run.tick - e.row.tick) * pace, e.caught);
      // Let the tails trail the noses on a switch, without moving the collision point.
      if (!REDUCED && lastX && dt > 0) {
        const lean = Math.max(-.42, Math.min(.42, (x - lastX) / (800 * dt)));
        tilt += (lean - tilt) * (1 - Math.exp(-16 * dt));
      }
      lastX = x;
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * x, 0);
        if (run.ward) {
          ring(c, 0, 51, 33, '#ff79a7', 7, 65);
          ring(c, 0, 51, 33, '#ffef99', 2.5, 65);
          const age = run.tick - run.lit;
          if (!REDUCED && age < 60) ring(c, 0, 0, 26 + age, '#ffe687', 3 * (1 - age / 60));
        }
        for (let j = 0; j < 23; j++) {
          c.globalAlpha = (23 - j) / 33;
          dot(c, Math.sin(t*5 - j*.4) * (8 + j) + s*tilt*55, 85 + 5*j, 14 - j*.55, s === 1 ? '#72eaff' : '#ff9684', 10);
        }
        c.restore();
      }
      for (const side of [-1, 1]) koi(c, side * x, 0, 1.14, side * tilt, side === -1, t * 8 * side);
      for (const e of waves) {
        const age = (run.tick - e.row.tick) / 71;
        if (age > 1 || (e.row.gold && !e.caught)) continue;
        c.globalAlpha = 1 - age ** 2;
        const color = e.hit ? '#ffa090' : e.row.gold ? '#ffdf61' : cream;
        if (!REDUCED) {
          for (const side of [-1, 1]) {
            const r = 24 + age * 50;
            ring(c, side * e.x, 0, r, color, 2 - age);
            for (let i = 0; i < 8; i++) shine(c, side * e.x + r * Math.cos(i * .785), r * Math.sin(i * .785), 7 - age * 6, color);
          }
        }
        c.font = '900 24px Anybody, sans-serif';
        c.textAlign = 'center';
        const text = e.saved ? 'SHIELDED' : e.hit ? '−1 ♥' : e.heal ? '+1 ♥' : '+' + e.points;
        const offset = -43 - (REDUCED ? 0 : age * 47);
        c.lineWidth = 5;
        c.strokeStyle = ink;
        c.strokeText(text, 0, offset);
        c.fillStyle = color;
        c.fillText(text, 0, offset);
      }
      c.restore();
      petals.draw(c, w, h, .55);
      drawVignette(c, w, h, '#061529', .3);
      flash.draw(c, w, h);
      callouts.draw(c, w, h);
    },
  };
}

function waltz(c,s,w,h,t) {
  const scale = Math.min(w,h)/468, f = phase(s), a = bloom(s);
  const locked = Math.abs(arc(s.angle - a)) < margin(s);
  const eclipse = s.eclipsePairs > 0;
  const charge = eclipseRatio(s);
  c.translate(w / 2,h / 2);
  c.scale(scale,scale);
  dot(c,0,0,204,eclipse?'#19164258':'#06193954');
  if (eclipse) {
    drawGlow(c, 0, 0, 224, '#ffc933', .26 + .06 * Math.sin(t * 6));
  }
  for (let i=0; i<24; i++) {
    const u = i*TAU/24;
    dot(c,Math.cos(u)*207,Math.sin(u)*207,i%3 ? 1.4 : 3,eclipse?'#ffe894b8':'#fff5c478');
  }
  // Eclipse Harmony progress ring around the outer lotus basin
  if (charge > .01) {
    ring(c, 0, 0, 200, eclipse ? '#ffc933cc' : '#89f7e899', eclipse ? 4.2 : 2.6, 200, -PI / 2, -PI / 2 + TAU * charge);
  }
  ring(c,0,0,135,eclipse?'#ffe799c0':'#b7f5e8a1',1.8);
  ring(c,0,0,135+65*f,locked?'#fff2a3bb':'#b1efe967',2);
  // Luminous concentric pond ripple rings on every turn or swap
  if (!REDUCED && s.turnRipples?.length) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const rp of s.turnRipples) {
      const age = (s.tick - rp.tick) / 72;
      if (age < 0 || age >= 1) continue;
      const alpha = (1 - age) * (rp.swap ? .72 : .42);
      for (const side of [0, PI]) {
        const rx = Math.cos(rp.angle + side) * 135;
        const ry = Math.sin(rp.angle + side) * 135;
        c.globalAlpha = alpha;
        ring(c, rx, ry, 14 + age * (rp.swap ? 58 : 38), rp.swap ? '#ffe588' : '#b7f5e8', rp.swap ? 2.4 : 1.5);
        ring(c, rx, ry, 7 + age * (rp.swap ? 34 : 22), '#fff8e0', 1);
      }
    }
    c.restore();
  }
  // Golden Lotus Shockwave expanding across the pond when Eclipse triggers / clears eddies
  const waveAge = (s.tick - (s.eclipseWaveAt ?? -999)) / 92;
  if (!REDUCED && waveAge >= 0 && waveAge < 1) {
    const wr = 34 + waveAge * 196;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = (1 - waveAge) * .9;
    drawGlow(c, 0, 0, wr * 1.15, '#ffc933', .42 * (1 - waveAge));
    ring(c, 0, 0, wr, '#ffd659', 5 * (1 - waveAge) + 1.5);
    ring(c, 0, 0, wr * .86, '#fff8d4', 2.4 * (1 - waveAge) + .8);
    drawStarburst(c, 0, 0, 28 + waveAge * 84, 12, rgba('#ffc933', .42 * (1 - waveAge)), null, waveAge * 1.4);
    for (let k = 0; k < 12; k++) {
      const ang = k * TAU / 12 + waveAge * .9;
      c.save();
      c.rotate(ang);
      c.translate(wr, 0);
      dot(c, 0, 0, 12 * (1 - waveAge * .5), '#ffe78f', 5.5 * (1 - waveAge * .4));
      c.restore();
    }
    c.restore();
  }
  // Swirling dark shadow eddies along the pond perimeter (cleared by Golden Lotus Waves!)
  if (s.eddies?.length) {
    for (const eddy of s.eddies) {
      const ex = Math.cos(eddy.angle) * eddy.r, ey = Math.sin(eddy.angle) * eddy.r;
      c.save();
      c.translate(ex, ey);
      c.rotate(t * 3.2 * Math.sign(eddy.speed || 1));
      dot(c, 0, 0, 19, '#120b34c8');
      ring(c, 0, 0, 17, '#8d66ffaa', 2.2, 17, 0, PI * 1.35);
      ring(c, 0, 0, 11, '#c8a8ffbb', 1.6, 11, PI * .5, PI * 1.8);
      dot(c, 0, 0, 5, '#07041c');
      c.restore();
    }
  }
  ring(c,0,0,45,'#d6e0eb3d',1.5);
  ring(c,0,0,45,eclipse?'#ffc933':'#ffefad',eclipse?4:3,45,-PI/2,TAU*(1-f)-PI/2);
  if (eclipse) {
    drawGlow(c, 0, 0, 68, '#ffc933', .55);
    ring(c, 0, 0, 38, '#ffe278', 3.4);
  }
  dot(c,0,0,35,eclipse?'#ffdc6b':'#fff4be');
  dot(c,8,-5,29,eclipse?'#1a1444':'#283960');
  if (s.ward) lantern(c,0,0,.72,t);
  else shine(c,10,0,eclipse?16:12,eclipse?'#fff6b8':'#ffcd80');
  for (let i=0; i<2; i++) {
    const b = a+i*PI, k = s.angle+i*PI, col = i?'#c6f8ff':'#ff7746';
    const wakeCol = i ? '#c6f8ff' : '#ffc933';
    const x = Math.cos(k)*135, y = Math.sin(k)*135;
    // Glowing gold-sun & silver-moon koi ribbon wakes
    if (s.trail.length > 1) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let j = s.trail.length - 1; j > 0; j--) {
        const a0 = s.trail[j] + i * PI, a1 = s.trail[j - 1] + i * PI;
        const frac = 1 - j / s.trail.length;
        c.strokeStyle = rgba(eclipse ? '#ffe07a' : wakeCol, frac * (eclipse ? .62 : .42));
        c.lineWidth = Math.max(1.5, frac * (eclipse ? 16 : 12));
        c.beginPath();
        c.moveTo(135 * Math.cos(a0), 135 * Math.sin(a0));
        c.lineTo(135 * Math.cos(a1), 135 * Math.sin(a1));
        c.stroke();
        c.strokeStyle = rgba('#fffaf0', frac * .34);
        c.lineWidth = Math.max(.8, frac * 4.2);
        c.stroke();
      }
      c.restore();
    }
    c.globalAlpha = 1;
    ring(c,0,0,135,col,10,135,b-margin(s),b+margin(s));
    ring(c,0,0,135,'#ffffe9',12,135,b-.042,b+.042);
    c.save();
    c.rotate(b);
    c.translate(135+65*f,0);
    dot(c,0,0,23,'#101c49cc');
    for (let j=0;j<8;j++) {
      c.rotate(PI/4);
      dot(c,0,15,5,col,8);
    }
    dot(c,0,0,15,col);
    if (s.row.gold) pearl(c,0,0,true,t);
    else if (i) dot(c,4,-3,11,'#22538c');
    else dot(c,0,0,9,'#ffda67');
    if (locked) ring(c,0,0,25,'#fffec8',2.4);
    c.restore();
    const steer = Math.max(-1.15, Math.min(1.15, arc(s.aim - s.angle)*2));
    if (eclipse) drawGlow(c, x, y, 36, wakeCol, .35);
    koi(c,x,y,1.07,k+PI*.5,!i,t*4+i*PI,steer);
    ring(c,x,y,21,locked?'#ffeb8a':'#fffdedab',2);
  }
  if (s.splash && s.tick-s.splash.row.tick < 77) {
    const e=s.splash, age=(s.tick-e.row.tick)/77;
    c.globalAlpha=Math.min(1,(1-age)*3);
    for (const d of [-1,1]) {
      const x=Math.cos(e.row.angle)*135*d, y=Math.sin(e.row.angle)*135*d;
      if (!REDUCED) {
        ring(c,x,y,25+age*54,e.eclipse?'#ffd866':e.caught?'#ffefbc':'#ff786c',e.eclipse?3:2);
        for (let j=0;j<10;j++) dot(c,x+Math.cos(j*3.77)*age*64,y+Math.sin(j*3.77)*age*64,3,e.eclipse?'#ffe07a':'#ffa7ba',5);
      }
    }
    c.font='bold 18px system-ui';
    c.textAlign='center';
    c.lineWidth=5; c.strokeStyle='#151842'; c.fillStyle=e.eclipse?'#ffe07a':cream;
    const line=e.hit?'−1 heart':e.saved?'Saved!':(e.eclipse?'×2 ':'')+(e.perfect?'Perfect ':'')+'+'+e.points;
    c.strokeText(line,0,72); c.fillText(line,0,72);
  }
}
