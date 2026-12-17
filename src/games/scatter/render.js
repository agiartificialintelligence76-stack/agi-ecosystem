import { COLS, ROWS, SCATTER, WILD, GOLD } from './rules.js';
import { REDUCED } from '../kit/env.js';
import { Hitstop, Flash, drawSpeedLines } from '../kit/fx.js';
import court from './court.webp';

const CW = 100, CH = 122, W = COLS * CW, H = ROWS * CH;
const tau = Math.PI * 2;
const unit = x => Math.max(0, Math.min(x, 1));
const out = x => 1 - (1 - unit(x)) ** 3;
const center = i => [CW / 2 + i % COLS * CW, CH / 2 + Math.floor(i / COLS) * CH];
const fmt = number => number.toLocaleString('en-US');
const pulse = (t, period = 1) => .5 + .5 * Math.cos(tau * t / period);

function label(c, text, x, y, size, palette = ['#fffddb', '#ffdf45', '#ff811c'], width = W) {
  c.font = '950 ' + size + 'px "AK Display", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = size * .19;
  c.strokeStyle = '#160e23';
  c.strokeText(text, x, y + size * .09, width);
  c.strokeText(text, x, y, width);
  const fill = c.createLinearGradient(0, y - size * .4, 0, y + size * .4);
  palette.forEach((color, i) => fill.addColorStop(i / (palette.length - 1), color));
  c.fillStyle = fill;
  c.fillText(text, x, y, width);
}

function glow(c, x, y, r, color) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function sparks(c, x, y, progress, amount, reach) {
  if (REDUCED) return;
  c.save();
  c.globalAlpha = 1 - progress ** 2;
  for (let k = 0; k < amount; k++) {
    const a = k * 2.4 + x - y;
    const d = reach * (1 - (1 - progress) ** 2) * (.62 + .38 * Math.sin(k * 35.72));
    c.save();
    c.translate(x + Math.sin(a) * d, y + Math.cos(a) * d + reach * progress ** 2 * .5);
    c.rotate(a + progress * 6);
    c.fillStyle = ['#fff3bb', '#ffc525', '#ff622e', '#51ffff'][k % 4];
    c.fillRect(-2, -5, 5, 12);
    c.restore();
  }
  c.restore();
}

function banner(c, title, detail, p) {
  c.save();
  const factor = REDUCED ? 1 : out(p * 6) * out((1 - p) * 9);
  c.globalAlpha = factor;
  c.fillStyle = '#0f0627a6';
  c.fillRect(0, 0, W, H);
  c.translate(W / 2, H / 2);
  c.rotate(-.062);
  if (!REDUCED) c.scale(.84 + factor * .16, .84 + factor * .16);
  glow(c, 0, 0, 290, '#ff6b19b9');
  for (let i = 0; i < 26; i++) {
    c.save();
    c.rotate(i * tau / 26 + (REDUCED ? 0 : p * .32));
    c.fillStyle = '#ffe98227'; c.beginPath();
    c.moveTo(-2, 30); c.lineTo(18, 350); c.lineTo(-8, 330); c.fill();
    c.restore();
  }
  label(c, title, 0, -50, 59, ['#fff', '#fff7d6', '#ffc876'], 460);
  label(c, detail, 0, 48, 102, undefined, 464);
  sparks(c, 0, 0, p, 90, 390);
  c.restore();
}

// The four low ranks are suits in their own right. Aces have an extra
// gold keyline and an inscription to distinguish them from single spades.
const pips = [
  new Path2D('M0 -37 Q11 -17 29 0 Q11 17 0 37 Q-11 17 -29 0 Q-11 -17 0 -37Z'),
  new Path2D('M-5 -6 C-30 -42 30 -42 5 -6 C35 -24 45 31 15 22 Q7 20 3 12 Q3 25 13 32 L-13 32 Q-3 25 -3 12 Q-7 20 -15 22 C-45 31 -35 -24 -5 -6Z'),
  new Path2D('M0 32 C-6 21 -34 3 -34 -13 C-34 -34 -9 -36 0 -17 C9 -36 34 -34 34 -13 C34 3 6 21 0 32Z'),
  new Path2D('M0 -35 C8 -23 32 -7 32 6 C32 27 10 27 3 14 Q3 26 14 33 H-14 Q-3 26 -3 14 C-10 27 -32 27 -32 6 C-32 -7 -8 -23 0 -35Z'),
];
const inks = [
  ['#ff8830', '#e74708', '#9f1c0a'], ['#388dff', '#0b60c0', '#0c2e75'],
  ['#ff424b', '#dc062c', '#8b0823'], ['#353857', '#111329', '#060716'],
];

function shade(c, colors, y = 55, tilt = 0) {
  const g = c.createLinearGradient(-tilt, -y, tilt, y);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function pip(c, id, ace) {
  const ink = inks[id], path = pips[id];
  c.save();
  if (ace) {
    c.translate(0, 8);
    c.scale(1.13, 1.13);
    c.lineWidth = 5;
    c.strokeStyle = shade(c, ['#834115', '#ffce45', '#9e4a10', '#f8cb65'], 34);
    c.stroke(path);
  }
  c.lineWidth = 1.6;
  c.strokeStyle = ink[2];
  c.stroke(path);
  c.fillStyle = shade(c, ink, 33, 9);
  c.fill(path);
  if (ace) label(c, 'ACE', 0, 4, 17, undefined, 47);
  c.restore();
}

// Rasterize each print once. The animated table only moves these small
// cached plates, including when a joker turns edge-on during a flip.
function printCard(card, sheet) {
  const face = document.createElement('canvas');
  face.width = CW * 3;
  face.height = CH * 3;
  const c = face.getContext('2d');
  c.setTransform(3, 0, 0, 3, face.width / 2, face.height / 2);
  c.lineJoin = 'round';
  const gold = card >= GOLD, id = card % GOLD;
  const special = id === WILD || id === SCATTER;
  const rect = (d, fill) => {
    c.beginPath();
    c.roundRect(-47 + d, -57 + d, 94 - d * 2, 114 - d * 2, 6 - d * .52);
    c.fillStyle = fill;
    c.fill();
  };
  c.translate(0, 2);
  rect(0, '#231609a0');
  c.translate(0, -3);
  rect(0, gold || special ? '#9c4301' : '#be9b6e');
  rect(1.3, gold || special ?
    shade(c, ['#fff2a9', '#ffac14', '#fff6bc', '#d97705', '#ffe995'], 41, 20) :
    shade(c, ['#fff', '#fffcf4', '#f6eddd', '#eee0d1']));
  if (gold || special) {
    rect(4, '#a04e15');
    rect(5.3, shade(c, id === WILD ? ['#311262', '#b33adb', '#2a0d50'] :
      id === SCATTER ? ['#6d1034', '#f02d0c', '#770514'] :
      ['#ffd146', '#fff1a2', '#ffa90b', '#fff29c'], 39, 29));
    if (special) {
      for (let i = 0; i < 16; i++) {
        c.rotate(tau / 16);
        c.fillStyle = '#ffffbc42';
        c.beginPath();
        c.moveTo(0, 0); c.lineTo(-2, 40); c.lineTo(4, 40); c.fill();
      }
    }
  }
  if (id < 4) pip(c, id, false);
  else {
    if (!special) {
      c.font = 'bold 32px Georgia, serif';
      c.textBaseline = 'top';
      c.fillStyle = ['#123779', '#b2062f', '#722408', '#121125'][id - 4];
      c.fillText('JQKA'[id - 4], -39, -51);
    }
    if (id === 7) pip(c, 3, true);
    else if (sheet.naturalWidth) {
      const index = id === SCATTER ? 4 : id === WILD ? 3 : id - 4;
      const size = id === WILD ? 81 : 90;
      c.drawImage(sheet, index * 256, 0, 256, 256, -size / 2, special ? -53 : -34, size, size);
    }
    if (special) label(c, id === WILD ? 'WILD' : 'SCATTER', 0, 36, id === WILD ? 23 : 17, undefined, 85);
  }
  return face;
}

function glint(c, x, y, r) {
  if (r <= 0) return;
  c.save();
  c.translate(x, y);
  c.fillStyle = '#ffffdb';
  c.beginPath();
  c.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(r * .09, -r * .09, r, 0);
    c.rotate(tau / 4);
  }
  c.fill();
  c.restore();
}

// Crackling electric lightning bolt connecting winning card centers.
function lightningArc(c, x0, y0, x1, y1, t, seed = 0) {
  if (REDUCED) return;
  const steps = 6;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const trace = (jitter) => {
    c.beginPath();
    c.moveTo(x0, y0);
    for (let s = 1; s < steps; s++) {
      const f = s / steps;
      const w = Math.sin(f * Math.PI) * jitter * Math.sin(t * 28 + s * 4.7 + seed * 1.9);
      c.lineTo(x0 + dx * f + nx * w, y0 + dy * f + ny * w);
    }
    c.lineTo(x1, y1);
    c.stroke();
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(72, 238, 255, 0.55)'; c.lineWidth = 7; trace(14);
  c.strokeStyle = 'rgba(255, 224, 92, 0.92)'; c.lineWidth = 3.2; trace(12);
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; trace(9);
  c.restore();
}

// Diagonal metallic gold-foil shimmer sweep across Gold cards.
function goldShimmer(c, x, y, sx, sy, t, i) {
  if (REDUCED || sx < .2) return;
  const phase = ((t * .78 + i * .13) % 2.2) / 2.2;
  if (phase > .48) return;
  const sweep = -72 + (phase / .48) * 144;
  c.save();
  c.beginPath();
  c.roundRect(x - 44 * sx, y - 54 * sy, 88 * sx, 108 * sy, 5);
  c.clip();
  c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(x + sweep - 24, y - 48, x + sweep + 24, y + 48);
  g.addColorStop(0, 'rgba(255, 250, 210, 0)');
  g.addColorStop(.5, 'rgba(255, 252, 220, 0.48)');
  g.addColorStop(1, 'rgba(255, 250, 210, 0)');
  c.fillStyle = g;
  c.fillRect(x - 48 * sx, y - 58 * sy, 96 * sx, 116 * sy);
  c.restore();
}

// Radiant golden Raijin Storm Crown column halo.
function stormHalo(c, col, t, active) {
  if (col < 1 || col >= COLS - 1) return;
  const x = col * CW;
  const beat = REDUCED ? .75 : .6 + .4 * pulse(t, .72);
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(x, 0, x + CW, 0);
  g.addColorStop(0, 'rgba(255, 200, 48, 0)');
  g.addColorStop(.5, active ? `rgba(255, 222, 86, ${.36 * beat})` : `rgba(255, 206, 62, ${.24 * beat})`);
  g.addColorStop(1, 'rgba(255, 200, 48, 0)');
  c.fillStyle = g;
  c.fillRect(x, 0, CW, H);
  c.strokeStyle = active ? `rgba(110, 245, 255, ${.85 * beat})` : `rgba(255, 216, 78, ${.78 * beat})`;
  c.lineWidth = active ? 3.5 : 2.5;
  c.strokeRect(x + 2, 2, CW - 4, H - 4);
  if (!REDUCED) {
    lightningArc(c, x + 6, 8, x + 6, H - 8, t * .7, col + 1);
    lightningArc(c, x + CW - 6, 8, x + CW - 6, H - 8, t * .7, col + 7);
  }
  c.restore();
  c.save();
  c.fillStyle = 'rgba(22, 9, 38, 0.86)';
  c.beginPath(); c.roundRect(x + 10, 4, CW - 20, 20, 10); c.fill();
  c.strokeStyle = '#ffdf5a'; c.lineWidth = 1.6; c.stroke();
  label(c, active ? 'STORM GOLD' : 'STORM READY', x + CW / 2, 14.5, 10.5, ['#fff', '#ffe36e', '#ff9b24'], CW - 24);
  c.restore();
}

// Shrine Seal talisman ring drawn over a tactically held card.
function sealRing(c, x, y, t) {
  const beat = REDUCED ? 1 : .86 + .14 * pulse(t, .9);
  c.save();
  c.strokeStyle = '#42ffde';
  c.lineWidth = 3.2;
  c.shadowColor = '#3ff0c3';
  c.shadowBlur = 12 * beat;
  c.beginPath();
  c.roundRect(x - 48, y - 58, 96, 116, 8);
  c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = '#0d2b30ee';
  c.beginPath();
  c.roundRect(x - 30, y - 55, 60, 17, 8);
  c.fill();
  c.strokeStyle = '#68ffe4';
  c.lineWidth = 1.5;
  c.stroke();
  label(c, 'SEALED', x, y - 46, 10.5, ['#e8fffb', '#63ffe0', '#20d9b8'], 54);
  c.restore();
}

export function createRenderer(canvas) {
  const c = canvas.getContext('2d');
  const sheet = new Image(), faces = new Map();
  const hitstop = new Hitstop();
  const flash = new Flash();
  let dirty = true, last, lastT = 0, frozenP = 0;
  function refresh() {
    faces.clear();
    dirty = true;
  }
  const resize = () => {
    const width = Math.ceil(Math.min(canvas.clientWidth * Math.min(devicePixelRatio, 2.5), 1600));
    if (!width) return;
    canvas.width = width;
    canvas.height = Math.round(width * H / W);
    c.setTransform(width / W, 0, 0, canvas.height / H, 0, 0);
    c.imageSmoothingQuality = 'high';
    dirty = true;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  sheet.onload = refresh;
  sheet.src = court;
  document.fonts.ready.then(refresh);

  function tile(id, x, y, sx = 1, sy = sx, t = 0, idx = 0) {
    if (!faces.has(id)) faces.set(id, printCard(id, sheet));
    c.drawImage(faces.get(id), x - CW * sx / 2, y - CH * sy / 2, CW * sx, CH * sy);
    if (id >= GOLD) goldShimmer(c, x, y, sx, sy, t, idx);
  }

  // Clear the old hand, then fan the new one down from the dealer's edge.
  // A tactically sealed card stays pinned inside its shrine talisman ring.
  function deal({ old, step, sealedIndex = -1 }, p, t) {
    for (let i = 0; i < old.length; i++) {
      const [x, y] = center(i), col = i % COLS;
      if (i === sealedIndex) {
        tile(step.board[i], x, y, 1, 1, t, i);
        sealRing(c, x, y, t);
        continue;
      }
      const leave = unit((p - col * .018) / .28);
      if (leave < 1) tile(old[i], x, y + H * leave ** 2, 1, 1, t, i);
      const v = unit((p - col * .075 - .25) / .36);
      if (v <= 0) continue;
      const bounce = 8 * Math.sin(Math.PI * unit((p - col * .075 - .61) / .09));
      tile(step.board[i], x, y - (1 - v ** 2) * H - bounce, 1, 1, t, i);
    }
  }

  return function paint(cue, p, t, result, ui = null) {
    const dt = Math.max(0, Math.min(.1, t - lastT));
    lastT = t;
    if (cue !== last) {
      if (cue.type === 'flip') {
        hitstop.hit(.055);
        flash.trigger('#ffdf45', .44, .22);
      } else if (cue.type === 'strike' && cue.step.mult >= 5) {
        hitstop.hit(.045);
        flash.trigger('#64efff', .28, .16);
      } else if (cue.type === 'roll' && cue.stormColumn >= 1) {
        flash.trigger('#ffce26', .36, .24);
      } else if (cue.type === 'bonus') {
        flash.trigger('#ff811c', .38, .26);
      }
    }
    const frozen = hitstop.step(dt);
    if (!frozen || cue !== last) frozenP = p;
    const drawP = frozen ? frozenP : p;
    flash.update(dt);

    const { type, step } = cue;
    if (!dirty && type === 'idle' && last === cue && REDUCED) return;
    dirty = false;
    last = cue;
    if (REDUCED) t = 0;
    c.clearRect(0, 0, W, H);
    const activeStormCol = type === 'idle' ? (ui?.stormColumn ?? -1) : (result?.stormColumn ?? -1);
    if (activeStormCol >= 1 && !REDUCED) {
      drawSpeedLines(c, W, H, t * 1.4, '#ffdf45', type === 'idle' ? .18 : .42);
    }
    if (type === 'roll' && !REDUCED) {
      deal(cue, drawP, t);
      if (activeStormCol >= 1) stormHalo(c, activeStormCol, t, true);
      flash.draw(c, W, H);
      return;
    }
    const highlight = type === 'light' || type === 'strike';
    const clearing = type === 'burst' || type === 'flip';
    const trigger = type === 'bonus';
    const focus = i => type === 'light' ? cue.win.indices.includes(i) :
      trigger ? step.board[i] === SCATTER :
      (highlight || clearing) && (step.removed.includes(i) || step.flipped.includes(i));

    function draw(id, i) {
      let [x, y] = center(i);
      const active = focus(i);
      c.save();
      if (type === 'roll' && REDUCED) c.globalAlpha = .55 + .45 * drawP;
      if (type === 'drop' && !REDUCED) {
        const v = unit(drawP * 1.69 - (i % COLS) * .04);
        const d = cue.distance[i];
        if (d) y -= v < .81 ? CH * d * (1 - (v / .81) ** 2) : 6 * Math.sin((v - .81) * Math.PI / .19);
      }
      if (active && clearing) {
        if (step.flipped.includes(i)) {
          const turn = REDUCED ? 1 : Math.cos(unit(drawP * 1.28) * Math.PI);
          glow(c, x, y, 108, '#ffcf24');
          tile(drawP > .39 ? WILD : id, x, y, Math.abs(turn), 1, t, i);
        } else {
          const v = unit(drawP * (type === 'flip' ? 1.65 : 1));
          c.globalAlpha = 1 - v;
          tile(id, x, y, REDUCED ? 1 : 1 - v * v, REDUCED ? 1 : 1 - v * v, t, i);
        }
        sparks(c, x, y, drawP, 15, 80);
      } else if (active) {
        const size = REDUCED ? 1 : 1.01 + .03 * pulse(t, .46);
        c.shadowBlur = 15;
        c.shadowColor = '#ffcc23';
        c.fillStyle = '#ffe526';
        c.beginPath();
        c.roundRect(x - 50, y - 60, 100, 120, 7);
        c.fill();
        c.shadowBlur = 0;
        tile(id, x, y, size, size, t, i);
        if (!REDUCED) glint(c, x + 37, y - 46, 17 * pulse(t + i * .17, .48));
      } else {
        if (highlight || trigger) c.globalAlpha = .47;
        tile(id, x, y, 1, 1, t, i);
      }
      c.restore();
    }

    step.board.forEach((id, i) => { if (!focus(i)) draw(id, i); });
    if (activeStormCol >= 1) stormHalo(c, activeStormCol, t, type !== 'idle');
    step.board.forEach((id, i) => { if (focus(i)) draw(id, i); });

    // Electric lightning arcs crackling between winning card positions!
    if (highlight && !REDUCED) {
      const wins = type === 'light' ? [cue.win] : step.wins;
      for (const w of wins) {
        const byCol = [];
        for (let col = 0; col < w.count; col++) {
          const colIdx = w.indices.filter(idx => idx % COLS === col);
          if (colIdx.length) byCol.push(colIdx);
        }
        for (let col = 0; col < byCol.length - 1; col++) {
          for (const aIdx of byCol[col]) {
            const [ax, ay] = center(aIdx);
            const [bx, by] = center(byCol[col + 1][0]);
            lightningArc(c, ax, ay, bx, by, t, aIdx + col);
          }
        }
      }
    }

    // Show Tactical Seal ring in idle (or hovered sealable slot)
    if (type === 'idle' && ui) {
      if (ui.sealedIndex >= 0) {
        const [sx, sy] = center(ui.sealedIndex);
        sealRing(c, sx, sy, t);
      } else if (ui.canSeal && ui.hoverIndex >= 0) {
        const [hx, hy] = center(ui.hoverIndex);
        c.save();
        c.strokeStyle = 'rgba(99, 255, 224, 0.72)';
        c.setLineDash([6, 4]);
        c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(hx - 47, hy - 57, 94, 114, 7); c.stroke();
        c.restore();
      }
    }

    const count = points => fmt(REDUCED ? points : Math.round(points * out(drawP * 2.45)));
    if (type === 'strike') {
      c.save();
      c.translate(W / 2, H / 2 - (REDUCED ? 0 : drawP * 16));
      const scale = REDUCED ? 1 : .78 + out(drawP * 5) * .22 + Math.sin(unit(drawP * 4) * Math.PI) * .13;
      c.scale(scale, scale);
      label(c, '+' + fmt(step.points), 0, 0, 62, undefined, 300);
      c.restore();
    }
    if (trigger) banner(c, result.bonus ? 'ENCORE!' : 'SCATTER!', '+' + result.awarded + ' FREE SPINS', drawP);
    if (type === 'collect' && result.points >= 250) banner(c, result.points >= 1500 ? 'STORM WIN' : 'BIG WIN', count(result.points), drawP);
    if (type === 'finale') banner(c, 'BONUS TOTAL', count(result.bonusTotal), drawP);
    flash.draw(c, W, H);
  };
}
