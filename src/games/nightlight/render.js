import { DX, DY } from './rules.js';
import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';
import { Particles, Hitstop, Flash, Callouts, AmbientMotes, drawGlow, drawStarburst, drawVignette, clamp, ease } from '../kit/fx.js';

const garden = cast('nightlight');
const willow = backdrop('/images/games/scenes/nightlight.webp');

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

function flower(c, x, y, r, open, t, bloom = 1) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  halo(c, 0, 0, 1.75, open ? '#ff53b9cc' : '#ee61ad48');
  if (garden.draw(c, !open ? 3 : bloom < .78 ? 4 : 5, 0, 0, open ? 2.16 : 1.73)) {
    if (open) star(c, 0, -.08, .2 + .08 * Math.cos(t * 3), '#fffece');
    c.restore();
    return;
  }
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

// Match the fairy's face and lantern across both strokes of the wings.
function firefly(c, x, y, d, t, win) {
  const up = !win && Math.sin(t * 15) < 0;
  const size = up ? d * .82 : d;
  return garden.draw(c, win ? 2 : up ? 1 : 0, x, y + .026 * d * Math.sin(t*4), size);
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
  if (garden.image?.naturalHeight) {
    flower(c, x, y + .78 * r, r * .6, true, t);
    firefly(c, x, y - .19 * r, 2.25 * r, t, false);
  } else flower(c, x, y, r, true, t);
}

// The floor is a brass-framed rose window painted into the cached layer.
function frame(c, n, size, level) {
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
    const palette = [['#212050','#25396a','#7763b7'], ['#114049','#0c3141','#21ab97'], ['#522349','#2f214c','#db69ac']][Math.floor(level/3)%3];
    c.fillStyle = palette[(i % n + Math.floor(i / n)) % 2];
    c.fill();
    c.strokeStyle = '#48a29442';
    c.lineWidth = 1;
    c.stroke();
    c.save();
    c.translate(x + unit/2, y + unit/2);
    c.scale(unit,unit);
    for (let j=0;j<4;j++) {
      c.rotate(TAU/4);
      c.beginPath();
      c.moveTo(0,-.435);
      c.bezierCurveTo(.12,-.19,.19,-.12,.435,0);
      c.lineTo(.435,-.29);
      c.quadraticCurveTo(.435,-.435,.29,-.435);
      c.closePath();
      c.fillStyle = palette[2] + '2c';
      c.fill();
      c.strokeStyle = '#c5c4fb38';
      c.lineWidth = .008;
      c.stroke();
      leaf(c,.18,-.18,TAU/8,.2,palette[2]+'4b');
      disc(c,.366,-.366,.018,'#ffcf8890');
    }
    ring(c,0,0,.293,palette[2]+'58',.01);
    star(c,0,0,.065,'#e5d4f579');
    c.restore();
    if (x && y) disc(c, x, y, unit * .02, '#e4c17e');
  }
  c.restore();
  c.beginPath();
  c.roundRect(1, 1, size - 2, size - 2, unit * .16);
  c.lineWidth = 2;
  c.strokeStyle = '#dbb979';
  c.stroke();
}

function moth(c, x, y, r, pair, lit, t) {
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  const wing = pair ? '#ffbe43' : '#bd8dff';
  if (lit) halo(c,0,0,1.75,wing+'aa');
  ring(c,0,0,.91,wing+'98',.03);
  for (const side of [-1,1]) {
    c.save();
    const wave = .8 + .18 * Math.cos(t*(lit ? 11 : 4));
    c.scale(side*wave,1);
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(1,-1.26,1.35,-.19,.6,.05);
    c.bezierCurveTo(1,.36,.46,.96,0,.2);
    c.fillStyle = wing;
    c.fill();
    c.strokeStyle = '#ffedd4';
    c.lineWidth = .05;
    c.stroke();
    disc(c,.61,-.24,.17,'#3a2154');
    disc(c,.59,-.26,.08,'#ffe79d');
    line(c,0,-.2,.25,-.49,'#fff6ac',.04);
    c.restore();
  }
  line(c,0,-.18,0,.32,'#281835',.19);
  disc(c,0,-.19,.12,'#fffacd');
  for (let j=0;j<=pair;j++) disc(c,(j-pair/2)*.31,.7,.103,'#fff6d9');
  c.restore();
}

function moonrise(c,w,h,level) {
  const s = Math.min(w,h);
  const sky = c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#151036dc');
  sky.addColorStop(.39, ['#7149be88','#02758f78','#ad496d88'][Math.floor(level/3)%3]);
  sky.addColorStop(1,'#110f3808');
  c.fillStyle = sky;
  c.fillRect(0,0,w,h);
  const mx = w * (w>h ? .21 : .70), my = s*.265;
  halo(c,mx,my,s*.51,'#fee19759');
  disc(c,mx,my,s*.144,'#ffdc97');
  disc(c,mx+s*.042,my-s*.024,s*.125,'#5b4376');
  for (let k=0;k<44;k++) {
    const x = k * 137.5 % w;
    const y = Math.pow(k*17%47/47,2)*s*.43;
    line(c,x,0,x,y,'#d6b6885f',.7);
    star(c,x,y,3+k%7,'#fff1ba');
  }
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
  const angles = [], blooms = [], wasLit = [];
  const pollen = [], bursts = [];
  const parts = new Particles(420);
  const hitstop = new Hitstop();
  const flash = new Flash();
  const callouts = new Callouts();
  const fireflies = new AmbientMotes(36, { style: 'dust', colors: ['#feff9e', '#ffc933', '#3ff0c3', '#ffb3d9'], seed: 6411 });
  willow.ready.then(ok => { if (ok) last = null; });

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
    if (run.firefly) return x+y*run.board.n;
    return run.board.mirrors.indexOf(x + y * run.board.n);
  }
  function triggerFullMoon(run) {
    if (!run || !size) return;
    const n = run.board.n, unit = size / n;
    const X = i => left + (i % n + 0.5) * unit;
    const Y = i => top + (Math.floor(i / n) + 0.5) * unit;
    hitstop.hit(0.055);
    flash.trigger('#ffc933', 0.36, 0.28);
    const endCell = run.board.end != null ? run.board.end : run.board.buds[0];
    const ex = X(endCell), ey = Y(endCell);
    bursts.push({ x: ex, y: ey, r0: unit * 0.4, r1: size * 0.58, rays: 14, color: '#ffc933', rot: 0.2, t: 0, dur: 0.65 });
    // Cascading golden petal fireworks across every blooming moonflower
    for (const cell of run.board.buds) {
      const bx = X(cell), by = Y(cell);
      parts.burst({ x: bx, y: by, count: 10, speed: [55, 190], life: [0.5, 1.1], size: [3.5, 7], colors: ['#ffc933', '#ff729f', '#3ff0c3', '#fffaf0'], gravity: 110, drag: 1.8, shape: 'star', spin: 7 });
      pollen.push({ x: bx - left, y: by - top, r0: unit * 0.2, r1: unit * 1.4, color: '#ffc933', t: 0, dur: 0.55 });
    }
    const mult = run.moonMult > 1 ? `MOONBEAM ×${run.moonMult.toFixed(2).replace(/\.00$/, '')}` : 'UNBROKEN FLOW';
    const sub = run.pulseEarned ? `${mult} · +1 FIREFLY PULSE` : mult;
    callouts.show(run.moonStreak >= 2 ? `FULL MOON ×${run.moonStreak}!` : 'FULL MOON BLOOM!', { color: '#ffc933', sub, size: 30, yRatio: 0.22 });
  }
  function clearFx() {
    pollen.length = 0; bursts.length = 0; parts.clear(); hitstop.clear(); flash.clear(); callouts.clear();
  }
  function draw(run, focus, t, dt, reduced) {
    if (!w || !h) return;
    const rawDt = Math.min(0.05, dt || 0);
    const frozen = hitstop.step(rawDt);
    const fdt = frozen ? rawDt * 0.15 : rawDt;
    if (reduced) t = 0;
    fireflies.update(fdt, (run?.moonStreak || 0) >= 2 ? 1.7 : 1);
    parts.update(fdt);
    flash.update(rawDt);
    callouts.update(rawDt);
    for (let i = pollen.length - 1; i >= 0; i--) { pollen[i].t += fdt; if (pollen[i].t >= pollen[i].dur) pollen.splice(i, 1); }
    for (let i = bursts.length - 1; i >= 0; i--) { bursts[i].t += fdt; if (bursts[i].t >= bursts[i].dur) bursts.splice(i, 1); }
    const n = run?.board.n;
    if (last !== (run?.board || 'hero')) {
      last = run?.board || 'hero';
      const layer = bg.getContext('2d');
      layer.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (willow.draw(layer, 0, 0, w, h)) {
        layer.fillStyle = run ? 'rgba(6, 14, 30, 0.34)' : 'rgba(6, 14, 30, 0.24)';
        layer.fillRect(0, 0, w, h);
        drawVignette(layer, w, h, '#040a1a', 0.48);
      } else {
        glasshouse(layer, w, h);
        if (run) moonrise(layer, w, h, run.level);
      }
      if (run) {
        layer.save();
        layer.translate(left, top);
        frame(layer, n, size, run.level);
        layer.restore();
      }
      angles.length = blooms.length = wasLit.length = 0;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(bg, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = 'round';
    fireflies.draw(c, w, h, 0.72);
    for (let i = 0; i < 18; i++) {
      const x = (i * .237 % 1) * w + Math.cos(t * .6 + i) * 19;
      const y = (i * .826 % 1) * h + Math.sin(t * .7 + i) * 18;
      if (run && x > left && x < left + size && y > top && y < top + size) continue;
      halo(c, x, y, 12, '#faff8070');
      disc(c, x, y, 1.6 + Math.cos(t + i), '#feff9e');
    }
    if (!run) return hero(c, w, h, t);
    c.save();
    c.translate(left, top);
    const unit = size / n, r = unit * .4;
    const X = i => (i % n + .5) * unit;
    const Y = i => (Math.floor(i / n) + .5) * unit;
    const { start, dir, prism, mirrors, buds } = run.board;
    if (run.firefly) {
      for(let i=0;i<n*n;i++) {
        if (run.board.order.includes(i)) continue;
        for (let j=0;j<5;j++) leaf(c,X(i),Y(i),i+j*1.28,r*(j%2?.86:1.1),j%2?'#144053':'#195469','#4e9783');
        disc(c,X(i),Y(i),r*.11,'#63997e');
      }
      const x=X(run.board.end),y=Y(run.board.end);
      halo(c,x,y,1.9*r,run.fullMoon ? '#ffc933' : '#8dc6ff');
      disc(c,x,y,r*.78,'#fff7cd');
      disc(c,x+r*.27,y-r*.16,r*.65,'#182b53');
      star(c,x+r*.34,y,r*.32,'#f5faf9');
    }
    // Radiant braided golden-silk firefly ribbon (or classic prism beams)
    for (let si = 0; si < run.light.segments.length; si++) {
      const { from, to, d, color } = run.light.segments[si];
      const x = X(from), y = Y(from), u = unit * (to < 0 ? .45 : 1);
      const a = x + DX[d] * u, b = y + DY[d] * u;
      if (run.firefly) {
        const nx = -DY[d], ny = DX[d];
        const amp = unit * 0.085;
        c.save();
        c.globalCompositeOperation = 'lighter';
        // Soft golden silk aura
        line(c, x, y, a, b, run.unbroken ? 'rgba(255, 201, 51, 0.34)' : 'rgba(63, 240, 195, 0.28)', unit * 0.26);
        // Two braided golden-silk ribbon strands weaving gently along the path
        for (const strand of [-1, 1]) {
          c.strokeStyle = strand > 0 ? '#ffc933' : '#ffe896';
          c.lineWidth = unit * 0.055;
          c.beginPath();
          for (let s = 0; s <= 10; s++) {
            const f = s / 10;
            const wave = Math.sin(f * Math.PI * 2 + si * 1.4 - t * 4.5) * amp * strand * Math.sin(f * Math.PI);
            const px = x + (a - x) * f + nx * wave, py = y + (b - y) * f + ny * wave;
            if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
          c.stroke();
        }
        // Pure starlight silk core
        line(c, x, y, a, b, '#fffef0', unit * 0.025);
        // Trailing firefly sparkles dancing along the golden ribbon
        for (let sp = 0; sp < 2; sp++) {
          const p = (t * 1.5 + si * 0.23 + sp * 0.5) % 1;
          const sw = Math.sin(p * Math.PI * 2 - t * 5) * amp * 0.9;
          star(c, x + (a - x) * p + nx * sw, y + (b - y) * p + ny * sw, unit * 0.085, sp ? '#fffaf0' : '#ffe680');
        }
        c.restore();
      } else {
        line(c, x, y, a, b, beam[color] + '24', unit * .23);
        line(c, x, y, a, b, beam[color] + '66', unit * .115);
        line(c, x, y, a, b, beam[color], unit * .061);
        line(c, x, y, a, b, '#fffee3', unit * .022);
        const p = (t * 1.7) % 1;
        star(c, x + (a - x) * p, y + (b - y) * p, unit * .079, '#ffffff');
      }
    }
    // Firefly Hint Pulse golden beacon ring
    if (run.firefly && run.pulseCell >= 0) {
      const px = X(run.pulseCell), py = Y(run.pulseCell);
      const pr = r * (0.85 + 0.22 * Math.sin(t * 7));
      drawGlow(c, px, py, r * 1.9, '#ffc933', 0.45);
      ring(c, px, py, pr, '#ffc933', unit * 0.06);
      ring(c, px, py, pr * 1.25, '#fffaf0', unit * 0.025);
    }
    for (const [pair,[a,b]] of run.board.gates.entries()) {
      const active = run.light.segments.find(s => s.jump === a || s.jump === b);
      const x = X(a), y = Y(a), u = X(b), v = Y(b);
      c.save();
      c.setLineDash([unit*.025,unit*.09]);
      const glow = pair ? '#ffca63' : '#d2a7ff';
      line(c,x,y,u,v,glow+(active?'dd':'58'),unit*.027);
      c.restore();
      if (active) {
        const p = active.jump === b ? (t*1.4)%1 : 1-(t*1.4)%1;
        star(c,x+p*(u-x),y+p*(v-y),unit*.12,'#fff3df');
      }
      moth(c,x,y,r,pair,active,t);
      moth(c,u,v,r,pair,active,t);
    }
    lantern(c, X(start), Y(start), r, dir);
    if (prism >= 0) gem(c, X(prism), Y(prism), r);
    const eStep = reduced ? 1 : 1 - Math.exp(-fdt * 22);
    mirrors.forEach((cell, i) => {
      const a = (run.mask & (1 << i) ? 1 : -1) * TAU / 8;
      angles[i] = a + ((angles[i] ?? a) - a) * (1 - eStep);
      mirror(c, X(cell), Y(cell), r * .93, angles[i], !run.light.solved && i === focus);
    });
    buds.forEach((cell, i) => {
      const on = run.light.lit.includes(cell);
      // Detect fresh moonflower connection -> burst bioluminescent pollen rings!
      if (on && !wasLit[i]) {
        const bx = X(cell), by = Y(cell);
        pollen.push({ x: bx, y: by, r0: r * 0.35, r1: r * 2.15, color: '#ff8fd0', t: 0, dur: 0.52 });
        pollen.push({ x: bx, y: by, r0: r * 0.2, r1: r * 1.55, color: '#3ff0c3', t: 0, dur: 0.4 });
        parts.burst({ x: left + bx, y: top + by, count: 9, speed: [30, 110], life: [0.35, 0.75], size: [2.5, 5], colors: ['#ffc933', '#ff8fd0', '#3ff0c3', '#fffaf0'], gravity: -20, drag: 2.2, shape: 'star', spin: 6 });
      }
      wasLit[i] = on;
      const want = on ? 1 : 0;
      blooms[i] = want + ((blooms[i] ?? want) - want) * (1 - eStep * .76);
      const p = reduced ? 1 : blooms[i];
      const x = X(cell), y = Y(cell);
      flower(c, x, y, r * (on ? .6 + .48 * p : 1), on, t, p);
      if (on && !reduced) {
        for (let k = 0; k < 7; k++) {
          const a = k * TAU / 7 + t * .53, d = r * (1.07 + .5 * p);
          star(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.3 - .19 * p), '#fff4ba');
        }
      }
    });
    // Bioluminescent pollen rings expanding from freshly bloomed moonflowers
    for (const pr of pollen) {
      const k = clamp(pr.t / pr.dur, 0, 1);
      const rad = pr.r0 + (pr.r1 - pr.r0) * ease.outCubic(k);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (1 - k) * 0.85;
      ring(c, pr.x, pr.y, rad, pr.color, Math.max(1.5, unit * 0.07 * (1 - k * 0.6)));
      c.restore();
    }
    if (run.firefly) {
      const i=run.thread.at(-1), x=X(i), y=Y(i)-r*.31;
      const win = run.earned || run.thread.length === run.board.order.length - 1;
      halo(c, x, y + r*.45, r*1.45, win ? '#ffe871' : '#a6ffcc');
      if (!(firefly(c, x, y, r * 2.34, t, win) || run.earned)) {
        const beat=.5+.22*Math.sin(15*t);
        for (const side of [-1,1]) {
          leaf(c,x,y,beat*side,r*.8,'#b0ffffc0','#ffffff');
          line(c,x,y-.16*r,x+side*.18*r,y-.43*r,'#031c31',r*.05);
        }
        halo(c,x,y,r*.98,'#eeff55');
        disc(c,x,y,r*.32,'#0c293f');
        disc(c,x,y+.11*r,r*.21,'#efff72');
        disc(c,x,y+.11*r,r*.11,'#fff');
      }
    }
    c.restore();
    // Screen-space Full Moon starbursts, petal fireworks, Flash & Callouts
    for (const b of bursts) {
      const k = clamp(b.t / b.dur, 0, 1), e = ease.outQuart(k);
      const rad = b.r0 + (b.r1 - b.r0) * e;
      c.save();
      c.globalAlpha = (1 - k) * 0.82;
      drawGlow(c, b.x, b.y, rad * 1.4, b.color, (1 - k) * 0.55);
      drawStarburst(c, b.x, b.y, rad, b.rays || 14, b.color, '#170a36', b.rot + k * 0.8);
      c.restore();
    }
    parts.draw(c);
    flash.draw(c, w, h);
    callouts.draw(c, w, h);
  }
  return { layout, pick, draw, triggerFullMoon, clearFx };
}
