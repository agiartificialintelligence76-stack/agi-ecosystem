import { CAPACITY, nectarRatio, target } from './bloom.js';
import { cast } from '../kit/cast.js';
import { drawGlow, drawStarburst, rgba } from '../kit/fx.js';
const sprites = cast('gradient');
const TAU = Math.PI * 2;
const pollen = ['#ffcd24','#ff578b'];
const petalCols = ['#ffe375', '#ff9ec6', '#9bffd4', '#fff7d6'];

function flower(c, r, side, t) {
  c.save();
  // The left and right pollen gauges use exactly the same blooms as the green.
  c.rotate(.105 * Math.sin(t * 2 + side));
  if (sprites.draw(c, side < 0 ? 1 : 2, 0, 0, r * 2.38)) { c.restore(); return; }
  c.scale(r / 24, r / 24);
  c.lineJoin = 'round';
  c.rotate(t * side * .28);
  const n = side < 0 ? 9 : 6;
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n);
    c.beginPath();
    c.moveTo(0, 3);
    c.bezierCurveTo(-16,-12,-5,-26,0,-23);
    c.bezierCurveTo(7,-25,13,-9,0,3);
    c.fillStyle = pollen[side < 0 ? 0 : 1];
    c.strokeStyle = '#281642'; c.lineWidth = 3.5;
    c.stroke(); c.fill();
    c.beginPath(); c.ellipse(-2,-18,1.8,3.3,.4,0,TAU);
    c.fillStyle = '#fff9c6'; c.fill();
  }
  c.fillStyle = '#31104c'; c.beginPath(); c.arc(0,0,10,0,TAU); c.fill();
  c.fillStyle = '#fffad6';
  for (const u of [-1,1]) { c.beginPath(); c.ellipse(3.6*u,-1,1.65,3.2,0,0,TAU); c.fill(); }
  c.restore();
}

export function drawGarden(c, view, g, hole, ball, b, project, t, hint) {
  const w = view.w, h = view.h;
  const aim = target(g, hole, ball);
  const next = project(ball.x+aim.x,ball.z+aim.z,.4);
  const angle = Math.atan2(next.y - b.y, next.x - b.x);
  const open = g.blooms.filter(f => f.open);
  const surging = (g.surgeTimer || 0) > 0;
  const nectar = nectarRatio(g);
  const r = Math.min(28,w*.053);
  c.save();
  c.lineCap = 'round';
  c.font = "900 14px 'AK Mono', monospace"; c.textAlign = 'center';

  // Dynamic trailing flower-petal ribbon behind the rolling marble
  if (g.petalTrail?.length > 2) {
    const pts = [];
    for (const tp of g.petalTrail) {
      const sp = project(tp.x, tp.z, .08);
      if (!sp.behind) pts.push({ x: sp.x, y: sp.y, surge: tp.surge });
    }
    if (pts.length > 2) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], cur = pts[i];
        const frac = i / pts.length;
        const col = cur.surge || surging ? '#ffd954' : '#ff98c4';
        c.strokeStyle = rgba(col, frac * (surging ? .68 : .42));
        c.lineWidth = Math.max(1.5, frac * (surging ? 13 : 8));
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(cur.x, cur.y); c.stroke();
        if (i % 4 === 0) {
          c.save();
          c.translate(cur.x + Math.sin(t * 5 + i) * 7, cur.y + Math.cos(t * 4 + i) * 6);
          c.rotate(t * 3 + i);
          c.fillStyle = rgba(petalCols[i % petalCols.length], frac * .85);
          c.beginPath(); c.ellipse(0, 0, 5.5 * frac + 1.5, 2.8 * frac + .8, 0, 0, TAU); c.fill();
          c.restore();
        }
      }
      c.restore();
    }
  }

  // Vibrant radial bloom burst rings when pollinating flowers
  if (g.bloomWaves?.length) {
    for (const bw of g.bloomWaves) {
      const p = project(bw.x, bw.z, .12);
      if (p.behind) continue;
      const frac = Math.min(1, bw.age / 1.2);
      const col = bw.side < 0 ? '#ffc933' : '#ff69a8';
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, 1 - frac);
      drawGlow(c, p.x, p.y, 40 + frac * 72, col, .55 * (1 - frac));
      c.strokeStyle = col;
      c.lineWidth = 4.5 * (1 - frac) + 1;
      c.beginPath(); c.ellipse(p.x, p.y, 18 + frac * 86, (18 + frac * 86) * .62, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#fff9d6';
      c.lineWidth = 2.2 * (1 - frac) + .6;
      c.beginPath(); c.ellipse(p.x, p.y, 10 + frac * 54, (10 + frac * 54) * .62, 0, 0, TAU); c.stroke();
      for (let k = 0; k < 8; k++) {
        const ang = k * TAU / 8 + frac * 1.4;
        const px = p.x + Math.cos(ang) * (20 + frac * 76);
        const py = p.y + Math.sin(ang) * (20 + frac * 76) * .62;
        c.fillStyle = petalCols[k % petalCols.length];
        c.beginPath(); c.ellipse(px, py, 5 * (1 - frac * .4), 2.8 * (1 - frac * .4), ang, 0, TAU); c.fill();
      }
      c.restore();
    }
  }

  for (const f of g.blooms) {
    const p = project(f.x,f.z);
    if (!f.open || p.x < -r || p.x > w+r || p.y > h+r || p.y < -r) continue;
    const q = project(f.x+1,f.z);
    const s = Math.max(.62,Math.min(1.38,Math.abs(q.x-p.x)/31));
    c.save();
    c.translate(p.x,p.y);
    c.scale(s,s);
    drawGlow(c, 0, -24, 46, f.side < 0 ? '#ffc933' : '#ff6aa8', .28);
    c.fillStyle = '#18093d88'; c.beginPath(); c.ellipse(0,0,26,14,0,0,TAU); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#b2ff81'; c.stroke();
    const top = -30 - Math.sin(t * 3 + f.side)*4;
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(0,0); c.lineTo(0,top); c.stroke();
    for (const u of [-1,1]) {
      c.fillStyle = '#baff89'; c.beginPath(); c.ellipse(10*u,-7,11,6,-u*.49,0,TAU); c.fill();
    }
    c.translate(0,top); flower(c,25,f.side,t);
    for (let i=0; i<8; i++) {
      const a = t*1.5+i*TAU/8;
      c.fillStyle='#fff9bd'; c.beginPath(); c.arc(34*Math.cos(a),25*Math.sin(a),1.8,0,TAU); c.fill();
    }
    c.restore();
  }
  if (open.length) {
    const p = project(...hole.cup);
    c.fillStyle = '#372147'; c.strokeStyle = '#fff5c8'; c.lineWidth = 2;
    c.beginPath(); c.arc(p.x,p.y-10,6,Math.PI,TAU); c.stroke();
    c.fillRect(p.x-10,p.y-9,20,15); c.strokeRect(p.x-10,p.y-9,20,15);
    c.fillStyle = '#fff5c8'; c.fillRect(p.x-1.5,p.y-5,3,7);
  }
  c.save(); c.translate(b.x,b.y);
  const ring = Math.max(Math.min(24,w*.049), b.radius * 1.92 + 3);
  if (surging) {
    drawGlow(c, 0, 0, ring * 2.2, '#ffc933', .48);
    drawStarburst(c, 0, 0, ring + 10, 8, rgba('#ffe26a', .28), null, t * 3.2);
  }
  c.strokeStyle='#180f3b'; c.lineWidth=5;
  c.beginPath(); c.arc(0,0,ring,0,TAU); c.stroke();
  c.strokeStyle = surging ? '#7dffcf' : '#ffda39'; c.lineWidth = 3;
  c.beginPath(); c.arc(0,0,ring,-Math.PI/2,-Math.PI/2 + TAU*(hint?1:g.charge/CAPACITY)); c.stroke();
  // Outer Nectar Momentum / Petal Surge arc
  if (nectar > .04) {
    c.strokeStyle = surging ? '#ffc933' : '#ff79b8';
    c.lineWidth = surging ? 3.2 : 2.2;
    c.beginPath(); c.arc(0, 0, ring + 6.5, -Math.PI / 2, -Math.PI / 2 + TAU * nectar); c.stroke();
  }
  c.rotate(angle);
  c.translate(ring+16+2*Math.sin(t*5),0);
  c.strokeStyle = '#201446'; c.fillStyle = open.length?'#ffedb1':'#6efcca';
  c.beginPath(); c.moveTo(-4,-9); c.lineTo(9,0); c.lineTo(-4,9); c.closePath(); c.stroke(); c.fill();
  c.restore();
  if (Math.hypot(g.x,g.z)>.04) {
    c.strokeStyle=surging?'#7dffcf':'#fff7af'; c.lineWidth=surging?3:2; c.setLineDash([4,7]); c.lineDashOffset=-34*t;
    c.beginPath(); c.moveTo(b.x,b.y); c.lineTo(b.x+g.x*96,b.y+g.z*96); c.stroke(); c.setLineDash([]);
  }
  const text = hint ? 'HOLD TO STEER' : surging ? 'PETAL SURGE!' : open.length ? 'POLLINATE' : 'COAST TO PIN';
  c.translate(w/2,h-Math.max(45,h*.066));
  c.fillStyle = surging ? '#3b1e58f2' : '#23193fee'; c.beginPath(); c.roundRect(-126,-21,252,42,22); c.fill();
  if (surging) { c.strokeStyle = '#ffc933'; c.lineWidth = 2; c.stroke(); }
  c.fillStyle = surging ? '#ffe87a' : '#fffadf'; c.fillText(text,0,5,134);
  for (const [i,f] of g.blooms.entries()) {
    c.save(); c.translate(84+i*29,0); c.globalAlpha=f.open?.46:1;
    flower(c,16,f.side,t); c.restore();
  }
  c.save();
  c.translate(-102,-4+2*Math.sin(t*5));
  c.rotate(t ? .28*g.x : 0);
  sprites.draw(c,0,0,0,59);
  c.restore();
  c.restore();
}
