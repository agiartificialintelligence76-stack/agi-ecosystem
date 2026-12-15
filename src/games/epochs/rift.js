import { partner } from './engine.js';

const tau = 2 * Math.PI;
export function paradoxArt(g, geo, L, W, t) {
  const { x0, y0, s } = geo;
  const point = p => ({ x: p % L.w + .5, y: Math.floor(p/L.w) + .49 });
  const [a,b] = L.def.rift.map(point);
  const ready = partner(L,W) >= 0;
  g.save(); g.translate(x0, y0); g.scale(s,s);
  if (!W.linked) {
    g.save(); g.setLineDash([.07,.11]); g.lineDashOffset = -t*.32;
    g.strokeStyle = ready ? '#ffeb99' : '#ffe4956e'; g.lineWidth = .043;
    g.beginPath(); g.moveTo(a.x,a.y);
    g.quadraticCurveTo((a.x+b.x)*.5,Math.min(a.y,b.y)-.8,b.x,b.y);
    g.stroke(); g.restore();
    const {x,y} = point(L.exit);
    g.save(); g.translate(x,y);
    g.fillStyle = '#1c1c39'; g.strokeStyle = '#ffeeaa'; g.lineWidth = .055;
    g.beginPath(); g.arc(0,-.08,.118,Math.PI,0); g.lineTo(.118,.08); g.stroke();
    g.beginPath(); g.roundRect(-.196,-.056,.392,.256,.04); g.fill(); g.stroke(); g.restore();
  }
  for (const [key,p] of L.def.rift.entries()) {
    const {x,y} = point(p), occupied = W.bp.includes(p) || W.boxes.includes(p);
    const ink = W.linked ? '#73ffe9' : key ? '#ff81c7' : '#ffce57';
    g.save(); g.translate(x,y);
    const light = g.createRadialGradient(0,0,.22,0,0,.87);
    light.addColorStop(0,ink+(ready?'91':'36')); light.addColorStop(1,ink+'00');
    g.fillStyle = light; g.fillRect(-.88,-.88,1.76,1.76);
    g.rotate(t * (key ? 1 : -1));
    g.strokeStyle = ink;
    g.beginPath(); g.arc(0,0,.464,0,tau); g.lineWidth = ready ? .064 : .044; g.stroke();
    for (let k=0;k<8;k++) {
      g.rotate(tau/8);
      g.fillStyle = k % 2 ? '#fff4b3' : ink;
      g.fillRect(-.02,-.536,.04,.085);
    }
    if (!occupied && !W.linked) {
      g.beginPath();
      for (let d = 0; d < 48; d++) {
        const r = .078 + .0062*d;
        g.lineTo(r*Math.cos(.185*d),r*Math.sin(.185*d));
      }
      g.lineWidth = .06; g.strokeStyle = '#ffc'; g.stroke();
    }
    g.restore();
  }
  g.restore();
}
