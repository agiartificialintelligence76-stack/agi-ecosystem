import { SCATTER, ROWS, COLS } from './rules.js';
import { REDUCED } from '../kit/env.js';
import symbols from './symbols.webp';

const W = COLS * 100, H = ROWS * 100;
const tau = Math.PI * 2;
const unit = x => Math.max(0, Math.min(x, 1));
const out = x => 1 - (1 - unit(x)) ** 3;
const center = i => [50 + i % COLS * 100, 50 + Math.floor(i / COLS) * 100];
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

function ring(c, x, y, radius, width, color) {
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

// A glass storm pearl. Its four-pointed glints and gold bezel are legible
// even when the entire board is less than 320 pixels across.
function pearl(c, value, t) {
  const fill = c.createRadialGradient(-10, -13, 2, 0, 0, 45);
  const colors = value >= 10 ? ['#fff9be','#ef3e79','#8c1458','#ffba41'] :
    ['#afffff','#14d5ff','#2431b3','#25ffff'];
  [0, .36, .76, 1].forEach((v,i) => fill.addColorStop(v, colors[i]));
  glow(c, 0, 0, 62, colors[1]);
  c.fillStyle = fill;
  c.beginPath(); c.arc(0, 0, 42, 0, tau); c.fill();
  ring(c, 0, 0, 43, 6, '#151027');
  ring(c, 0, 0, 43, 3.6, '#ffbd3c');
  ring(c, 0, 0, 40, 1.6, '#fffbd2');
  c.save();
  c.rotate(t * 1.7);
  for (let i = 0; i < 4; i++) {
    c.rotate(tau / 4);
    c.fillStyle = '#ffffdf';
    c.beginPath(); c.moveTo(-10, -42); c.lineTo(0, -45); c.lineTo(0,-50);
    c.lineTo(11,-42); c.lineTo(0,-40); c.lineTo(0,-35); c.fill();
  }
  c.restore();
  label(c, value + '×', 0, 3, value >= 10 ? 34 : 43, undefined, 75);
}

function bolt(c, x, y, t) {
  c.beginPath();
  const start = x > 300 ? 400 : 200;
  c.moveTo(start, -12);
  for (let k = 1; k < 13; k++) {
    const dx = Math.sin(k * 54 + Math.floor(t * 18) * 31) * 19;
    c.lineTo(start + (x - start) * k / 13 + dx, y * k / 13);
  }
  c.lineTo(x, y);
  for (const [width, color] of [[22,'#15b7ff55'],[9,'#40dfff'],[4,'#fff']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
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
  label(c, title, 0, -50, 59, ['#fff', '#fff7d6', '#ffc876'], 536);
  label(c, detail, 0, 48, 102, undefined, 540);
  sparks(c, 0, 0, p, 90, 390);
  c.restore();
}

export function createRenderer(canvas) {
  const c = canvas.getContext('2d');
  const sheet = new Image();
  sheet.src = symbols;
  let dirty = true;
  const resize = () => {
    const width = Math.ceil(Math.min(canvas.clientWidth * Math.min(devicePixelRatio, 2.5), 1800) / COLS) * COLS;
    if (!width || width === canvas.width) return;
    canvas.width = width;
    canvas.height = width * ROWS / COLS;
    c.setTransform(width / W, 0, 0, width / W, 0, 0);
    c.imageSmoothingQuality = 'high';
    dirty = true;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  sheet.onload = () => { dirty = true; };
  document.fonts.ready.then(() => { dirty = true; });

  function tile(id, x, y, scale, t, reel = false) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if (id < 0) pearl(c, -id, t);
    else if (sheet.complete && sheet.naturalWidth) {
      const size = id === SCATTER ? 93 : id < 4 ? 73 : 84;
      const scatter = id === SCATTER && !reel;
      if (scatter) glow(c, 0, 0, 66, '#ff8723bf');
      c.drawImage(sheet, id % 3 * 256, Math.floor(id / 3) * 256, 256, 256,
        -size / 2, -size / 2 - (scatter ? 5 : 0), size, size);
      if (scatter) label(c, 'SCATTER', 0, 32, 18, undefined, 92);
    }
    c.restore();
  }

  // Strip travel is continuous, even at the handoff between the old board,
  // fast filler symbols and the six independently braking reels.
  function reels({ old, step }, p, t) {
    for (let col = 0; col < COLS; col++) {
      const v = unit((p - col * .026) / (.54 + col * .066));
      const length = ROWS * 3 + col;
      const travel = v < .8 ? length * v / .8 : length + .116 * Math.sin((v - .8) * 5 * Math.PI);
      const offset = Math.floor(travel);
      for (let row = -1; row <= ROWS; row++) {
        const r = row - offset;
        const id = r >= 0 ? old[r * COLS + col] : r + length < ROWS ?
          step.board[(r + length) * COLS + col] : (col * 11 - r * 7) % 8;
        if (id == null) continue;
        const y = 50 + (row + travel - offset) * 100;
        tile(id, col * 100 + 50, y, 1, t, v > 0 && v < .8);
      }
    }
  }

  let last;
  return function paint(cue, p, t, result) {
    const { type, step } = cue;
    if (!dirty && type === 'idle' && last === cue) return;
    dirty = false;
    last = cue;
    if (REDUCED) t = 0;
    c.clearRect(0, 0, W, H);
    if (type === 'roll' && !REDUCED) { reels(cue, p, t); return; }
    const lighting = type === 'light' || type === 'burst';
    const strike = type === 'strike';
    const trigger = type === 'bonus';
    const focus = i => lighting ? step.removed.includes(i) : strike ? i === cue.i : trigger && step.board[i] === SCATTER;
    const draw = (id, i) => {
      let [x, y] = center(i);
      let scale = 1;
      const active = focus(i);
      c.save();
      if (type === 'roll' && REDUCED) c.globalAlpha = .55 + .45 * p;
      if (type === 'drop' && !REDUCED) {
        const v = unit(p * 1.22 - (i % COLS) * .037);
        const d = cue.distance[i];
        if (d) y += v < .79 ? -100 * d * (1 - (v / .79) ** 2) : -7 * Math.sin((v - .79) * Math.PI / .21);
      }
      if ((lighting || strike || trigger) && !active) c.globalAlpha = strike ? .76 : .48;
      if (active) {
        glow(c, x, y, 76, strike ? '#44feff' : '#ffbc1c');
        if (!REDUCED) scale += .09 + pulse(t, .43) * .075;
        if (type === 'light') {
          c.strokeStyle = '#fff4a6'; c.lineWidth = 3;
          c.beginPath(); c.roundRect(x - 46, y - 46, 92, 92, 14); c.stroke();
        }
        if (type === 'burst') {
          scale = REDUCED ? 1 : 1.15 * (1 - p * p);
          c.globalAlpha = 1 - p;
        }
        if (strike) {
          if (!REDUCED && p < .52) bolt(c, x, y, t);
          sparks(c, x, y, p, 36, 147);
        }
      }
      tile(id, x, y, scale, t);
      c.restore();
      if (active && type === 'burst') sparks(c, x, y, p, 12, 92);
    };
    step.board.forEach((id, i) => { if (!focus(i)) draw(id, i); });
    step.board.forEach((id, i) => { if (focus(i)) draw(id, i); });
    const count = points => fmt(REDUCED ? points : Math.round(points * out(p * 2.45)));
    if (trigger) banner(c, result.bonus ? 'ENCORE!' : 'SCATTER!', '+' + result.awarded + ' FREE SPINS', p);
    if (type === 'collect' && result.points >= 250) banner(c, result.points >= 1500 ? 'STORM WIN' : 'BIG WIN', count(result.points), p);
    if (type === 'finale') banner(c, 'BONUS TOTAL', count(result.bonusTotal), p);
  };
}
