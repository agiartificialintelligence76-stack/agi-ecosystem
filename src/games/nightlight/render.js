import { DX, DY } from './rules.js';

const TAU = Math.PI * 2;
const beam = ['#ffc843', '#26f6e2', '#ff729f'];

function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function ring(c, x, y, r, color, width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
}

function halo(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  disc(c, x, y, r, g);
}

function line(c, a, b, x, y, color, width) {
  c.beginPath();
  c.moveTo(a, b);
  c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function star(c, x, y, r, color) {
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + .12 * r, y, x + r * .76, y);
  c.quadraticCurveTo(x + .12 * r, y, x, y + r);
  c.quadraticCurveTo(x - .12 * r, y, x - .76 * r, y);
  c.quadraticCurveTo(x - .12 * r, y, x, y - r);
  c.fillStyle = color;
  c.fill();
}

function leaf(c, x, y, a, length, color, vein) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(length, length);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-.44, -.41, 0, -1);
  c.quadraticCurveTo(.45, -.31, 0, 0);
  c.fillStyle = color;
  c.fill();
  if (vein) line(c, 0, 0, 0, -.78, vein, .022);
  c.restore();
}

// All the glass, vines and brass are painted once per resize.
function glasshouse(c, w, h) {
  const s = Math.min(w, h);
  c.fillStyle = '#041822';
  c.fillRect(0, 0, w, h);
  halo(c, .46 * w, .25 * h, Math.max(w, h) * .85, '#116e76');
  const column = s * .235;
  for (let x = w / 2 % column - column; x < w + column; x += column) {
    c.beginPath();
    c.moveTo(x - column / 2, h);
    c.lineTo(x - column / 2, s * .39);
    c.quadraticCurveTo(x - column / 2, s * .15, x, 0);
    c.quadraticCurveTo(x + column / 2, s * .15, x + column / 2, s * .39);
    c.lineTo(x + column / 2, h);
    c.lineWidth = s * .009;
    c.strokeStyle = '#02162588';
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = '#86f6cb38';
    c.stroke();
    ring(c, x, s * .28, column * .33, '#90f2d328', 1.5);
    star(c, x, s * .28, column * .12, '#90f2d32b');
  }
  for (let i = 0; i < 100; i++) {
    const x = (i * .61803 % 1) * w, y = (i * .413 % 1) * h;
    star(c, x, y, (i % 5 + 1) * s / 700, '#a0ecd54a');
  }
  for (const side of [-1, 1]) {
    c.save();
    if (side < 0) { c.translate(w, 0); c.scale(-1, 1); }
    for (let j = 0; j < 5; j++) {
      const x = s * (.03 + .057 * j), end = h * (.33 - j * .062);
      line(c, x, 0, x, end, '#3d9482', 1.4);
      for (let y = .01 * s, i = 0; y < end; y += s * .025, i++) {
        leaf(c, x, y, i % 2 ? 2.4 : -2.4, s * .05, i % 3 ? '#094746' : '#10705d', '#51bba375');
      }
      star(c, x, end + .045 * s, s * .012, '#ffd992');
    }
    for (let j = 0; j < 17; j++) {
      const x = j / 30 * w;
      const height = h * (.72 - j / 26) * (.65 + .3 * Math.cos(j * 2));
      const a = .26 * Math.sin(j * 5.2);
      c.save();
      c.translate(x, h);
      c.rotate(a);
      line(c, 0, 0, 0, -height, '#118a73', 2);
      for (let i = 0; i < 15; i++) {
        const y = -height * (i / 15);
        leaf(c, 0, y, (i % 2 ? 1 : -1) * (1.2 - i / 20), s * (.16 - i * .006),
          ['#08363a', '#09504b', '#086456', '#062933'][j % 4], '#57fbd34a');
      }
      c.restore();
    }
    c.restore();
  }
}

function flower(c, x, y, r, open, t) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  halo(c, 0, 0, 1.75, open ? '#ff53b9cc' : '#ee61ad48');
  if (open) {
    for (let i = 0; i < 7; i++) leaf(c, 0, 0, i * TAU / 7 + .44, 1.09, '#169a83', '#70ffd4');
  } else {
    leaf(c, 0, .64, -1.17, 1, '#0d997a', '#6ef6bb');
    leaf(c, 0, .64, 1.17, 1, '#15bb8c', '#7eefb5');
    line(c, 0, .38, 0, .77, '#54c790', .108);
  }
  // Pink silk petals, each with a central translucent crease.
  const layers = open ? [7, 7] : [3];
  layers.forEach((count, k) => {
    for (let i = 0; i < count; i++) {
      c.save();
      if (open) c.rotate(i * TAU / 7 + k * .4488 + .06 * Math.sin(t * .8));
      else {
        c.translate(0, .46);
        c.rotate((i === 2 ? 0 : i ? 1 : -1) * .32);
      }
      const length = open ? (k ? .7 : 1) : (i === 2 ? 1.25 : 1.06);
      c.scale(open ? length : .89, length);
      const g = c.createLinearGradient(0, 0, 0, -1);
      g.addColorStop(0, open ? '#ffad45' : '#842774');
      g.addColorStop(.48, open ? (k ? '#ff7092' : '#ed3388') : '#e4438c');
      g.addColorStop(1, open ? '#ffecf4' : '#ffb6ce');
      c.beginPath();
      c.moveTo(0, .08);
      c.bezierCurveTo(-.48, -.26, -.35, -.73, 0, -1);
      c.bezierCurveTo(.35, -.73, .48, -.26, 0, .08);
      c.fillStyle = g;
      c.fill();
      c.lineWidth = .02;
      c.strokeStyle = '#ffd6e6';
      c.stroke();
      leaf(c, 0, -.02, 0, .87, '#ffe9e942');
      c.restore();
    }
  });
  if (open) {
    disc(c, 0, 0, .28, '#ffc43a');
    for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14, b = i % 2 ? .4 : .32;
      line(c, 0, 0, Math.cos(a) * b, Math.sin(a) * b, '#ffdd69', .025);
      disc(c, Math.cos(a) * b, Math.sin(a) * b, .042, '#fff7bb');
    }
    disc(c, 0, 0, .17, '#fffdce');
    star(c, 0, 0, .37, '#ffffff');
  }
  c.restore();
}

function hero(c, w, h, t) {
  const tall = w < h * .94;
  const r = tall ? Math.min(w * .29, h * .145) : Math.min(w * .187, h * .324);
  const x = w * (tall ? .5 : .735), y = h * (tall ? .225 : .49);
  halo(c, x, y, r * 1.8, '#53efc999');
  ring(c, x, y, r * 1.14, '#f1cb8188', 1.5);
  ring(c, x, y, r * 1.19, '#f1cb8155', 1);
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16 + t * .076;
    star(c, x + 1.17 * r * Math.cos(a), y + 1.17 * r * Math.sin(a), r * (i % 4 ? .045 : .13), '#ffe5ac');
  }
  for (const k of [-1, 1]) {
    leaf(c, x, y + r * 1.4, k * 1, r * 1.54, '#117963', '#79fed0');
    leaf(c, x, y + r * 1.4, k * .76, r * 1.52, '#19a283', '#79fed0');
  }
  flower(c, x, y, r, true, t);
}

function frame(c, n, size) {
  const unit = size / n;
  c.fillStyle = '#032332';
  c.beginPath();
  c.roundRect(0, 0, size, size, unit * .16);
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < n * n; i++) {
    const x = i % n * unit, y = Math.floor(i / n) * unit;
    c.beginPath();
    c.roundRect(x + 2, y + 2, unit - 4, unit - 4, unit * .12);
    c.fillStyle = (i % n + Math.floor(i / n)) % 2 ? '#0a414a' : '#0a3542';
    c.fill();
    c.strokeStyle = '#48a29442';
    c.lineWidth = 1;
    c.stroke();
    star(c, x + unit / 2, y + unit / 2, unit * .055, '#65ceb66b');
    if (x && y) disc(c, x, y, unit * .02, '#e4c17e');
  }
  c.restore();
  c.beginPath();
  c.roundRect(1, 1, size - 2, size - 2, unit * .16);
  c.lineWidth = 2;
  c.strokeStyle = '#dbb979';
  c.stroke();
}

function mirror(c, x, y, r, angle, selected) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r);
  ring(c, 0, 0, 1, selected ? '#ffed98' : '#54998e', selected ? .09 : .038);
  for (const k of [-1, 1]) {
    disc(c, k, 0, .17, '#9a532b');
    disc(c, k, -.03, .15, '#ffbf5d');
    disc(c, k, -.06, .08, '#fff5a4');
  }
  line(c, -.86, .065, .86, .065, '#031520', .4);
  line(c, -.86, 0, .86, 0, '#209cb8', .34);
  line(c, -.86, 0, .86, 0, '#a0fdff', .24);
  line(c, -.85, -.06, .85, -.06, '#ffffff', .09);
  line(c, -.51, .09, -.29, -.09, '#00c6e6', .06);
  line(c, -.34, .09, -.12, -.09, '#00c6e6', .04);
  c.restore();
}

function lantern(c, x, y, r, dir) {
  c.save();
  c.translate(x, y);
  c.rotate(dir * Math.PI / 2);
  c.scale(r, r);
  halo(c, 0, 0, 1.65, '#ffac23');
  ring(c, 0, 0, .77, '#ffdf7d', .05);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    star(c, Math.cos(a) * .82, Math.sin(a) * .82, .2, '#ffdd74');
  }
  disc(c, 0, 0, .6, '#ffbe48');
  disc(c, 0, 0, .49, '#ffffbf');
  line(c, -.1, -.22, .17, 0, '#a35224', .14);
  line(c, -.1, .22, .17, 0, '#a35224', .14);
  c.restore();
}

function gem(c, x, y, r) {
  halo(c, x, y, r * 1.5, '#be86ff');
  c.save();
  c.translate(x, y);
  c.rotate(TAU / 8);
  c.scale(r * .72, r * .72);
  for (const color of ['#7f5cdb', '#62f4f9', '#c8abff', '#ff83d0']) {
    c.beginPath();
    c.moveTo(-1, -1);
    c.lineTo(1, -1);
    c.lineTo(0, 0);
    c.fillStyle = color;
    c.fill();
    c.rotate(TAU / 4);
  }
  c.strokeStyle = '#fff';
  c.lineWidth = .08;
  c.strokeRect(-1, -1, 2, 2);
  c.restore();
  star(c, x, y, r * .6, '#fff');
}

export function createRenderer(canvas, box) {
  const c = canvas.getContext('2d', { alpha: false });
  const bg = document.createElement('canvas');
  let w, h, left, top, size, dpr, last;
  const angles = [], blooms = [];
  function layout() {
    const outer = canvas.getBoundingClientRect(), inner = box.getBoundingClientRect();
    w = outer.width;
    h = outer.height;
    size = inner.width;
    left = inner.left - outer.left;
    top = inner.top - outer.top;
    dpr = Math.min(window.devicePixelRatio, 2);
    bg.width = canvas.width = Math.round(w * dpr);
    bg.height = canvas.height = Math.round(h * dpr);
    last = null;
  }
  function pick(run, event) {
    const rect = box.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / rect.width * run.board.n);
    const y = Math.floor((event.clientY - rect.top) / rect.height * run.board.n);
    if (x < 0 || y < 0 || x >= run.board.n || y >= run.board.n) return -1;
    return run.board.mirrors.indexOf(x + y * run.board.n);
  }
  function draw(run, focus, t, dt, reduced) {
    if (!w || !h) return;
    if (reduced) t = 0;
    const n = run?.board.n;
    if (last !== (run?.board || 'hero')) {
      last = run?.board || 'hero';
      const layer = bg.getContext('2d');
      layer.setTransform(dpr, 0, 0, dpr, 0, 0);
      glasshouse(layer, w, h);
      if (run) {
        layer.translate(left, top);
        frame(layer, n, size);
      }
      angles.length = blooms.length = 0;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(bg, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const x = (i * .237 % 1) * w + Math.cos(t * .6 + i) * 19;
      const y = (i * .826 % 1) * h + Math.sin(t * .7 + i) * 18;
      if (run && x > left && x < left + size && y > top && y < top + size) continue;
      halo(c, x, y, 11, '#faff8070');
      disc(c, x, y, 1.6 + Math.cos(t + i), '#feff9e');
    }
    if (!run) return hero(c, w, h, t);
    c.translate(left, top);
    const unit = size / n, r = unit * .4;
    const X = i => (i % n + .5) * unit;
    const Y = i => (Math.floor(i / n) + .5) * unit;
    const { start, dir, prism, mirrors, buds } = run.board;
    for (const { from, to, d, color } of run.light.segments) {
      const x = X(from), y = Y(from), u = unit * (to < 0 ? .45 : 1);
      const a = x + DX[d] * u, b = y + DY[d] * u;
      line(c, x, y, a, b, beam[color] + '24', unit * .23);
      line(c, x, y, a, b, beam[color] + '66', unit * .115);
      line(c, x, y, a, b, beam[color], unit * .061);
      line(c, x, y, a, b, '#fffee3', unit * .022);
      const p = (t * 1.7) % 1;
      star(c, x + (a - x) * p, y + (b - y) * p, unit * .079, '#ffffff');
    }
    lantern(c, X(start), Y(start), r, dir);
    if (prism >= 0) gem(c, X(prism), Y(prism), r);
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 22);
    mirrors.forEach((cell, i) => {
      const a = (run.mask & (1 << i) ? 1 : -1) * TAU / 8;
      angles[i] = a + ((angles[i] ?? a) - a) * (1 - ease);
      mirror(c, X(cell), Y(cell), r * .93, angles[i], !run.light.solved && i === focus);
    });
    buds.forEach((cell, i) => {
      const on = run.light.lit.includes(cell);
      const want = on ? 1 : 0;
      blooms[i] = want + ((blooms[i] ?? want) - want) * (1 - ease * .76);
      const p = reduced ? 1 : blooms[i];
      const x = X(cell), y = Y(cell);
      flower(c, x, y, r * (on ? .6 + .48 * p : 1), on, t);
      if (on && !reduced) {
        for (let k = 0; k < 7; k++) {
          const a = k * TAU / 7 + t * .53, d = r * (1.07 + .5 * p);
          star(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.3 - .19 * p), '#fff4ba');
        }
      }
    });
  }
  return { layout, pick, draw };
}
