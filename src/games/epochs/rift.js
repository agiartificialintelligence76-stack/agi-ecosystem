import { partner } from './engine.js';

const tau = 2 * Math.PI;
export function paradoxArt(g, geo, L, W, t) {
  const { x0, y0, s } = geo;
  const point = p => ({ x: p % L.w + .5, y: Math.floor(p/L.w) + .49 });
  const [a,b] = L.def.rift.map(point);
  const ready = partner(L,W) >= 0;
  g.save(); g.translate(x0, y0); g.scale(s,s);
  if (!W.linked) {
    // Luminous cyan-and-gold chronometer tether arc connecting the two temporal portals
    g.save();
    if (ready) {
      g.shadowColor = '#ffc933';
      g.shadowBlur = s * 0.25;
      g.strokeStyle = 'rgba(115, 255, 233, 0.45)';
      g.lineWidth = .11;
      g.beginPath(); g.moveTo(a.x,a.y);
      g.quadraticCurveTo((a.x+b.x)*.5,Math.min(a.y,b.y)-.85,b.x,b.y);
      g.stroke();
    }
    g.setLineDash([.09,.1]); g.lineDashOffset = -t*(ready ? .7 : .32);
    g.strokeStyle = ready ? '#fff3a8' : '#ffe49588'; g.lineWidth = ready ? .052 : .04;
    g.beginPath(); g.moveTo(a.x,a.y);
    g.quadraticCurveTo((a.x+b.x)*.5,Math.min(a.y,b.y)-.85,b.x,b.y);
    g.stroke(); g.restore();
    const {x,y} = point(L.exit);
    g.save(); g.translate(x,y);
    g.fillStyle = '#1c1c39'; g.strokeStyle = '#ffeeaa'; g.lineWidth = .055;
    g.beginPath(); g.arc(0,-.08,.118,Math.PI,0); g.lineTo(.118,.08); g.stroke();
    g.beginPath(); g.roundRect(-.196,-.056,.392,.256,.04); g.fill(); g.stroke(); g.restore();
  }
  for (const [key,p] of L.def.rift.entries()) {
    const {x,y} = point(p), occupied = W.bp.includes(p) || W.boxes.includes(p);
    const ink = W.linked ? '#73ffe9' : key ? '#56f5e0' : '#ffd257';
    const rim = W.linked ? '#fff3b0' : key ? '#ffe48f' : '#73ffe9';
    g.save(); g.translate(x,y);
    // Radiant temporal portal bloom
    const light = g.createRadialGradient(0,0,.14,0,0,.95);
    light.addColorStop(0, ink + (ready ? 'bb' : '52'));
    light.addColorStop(0.55, rim + (ready ? '44' : '1a'));
    light.addColorStop(1, ink + '00');
    g.fillStyle = light; g.fillRect(-.95,-.95,1.9,1.9);
    // Outer rotating gilded chronometer portal ring
    g.save();
    g.rotate(t * (key ? 1.15 : -1.15));
    g.strokeStyle = ink;
    g.beginPath(); g.arc(0,0,.465,0,tau); g.lineWidth = ready ? .068 : .046; g.stroke();
    // Counter-rotating inner cyan-gold filigree ring
    g.rotate(-t * (key ? 2.1 : -2.1));
    g.strokeStyle = rim;
    g.setLineDash([.12, .1]);
    g.beginPath(); g.arc(0,0,.355,0,tau); g.lineWidth = .03; g.stroke();
    g.setLineDash([]);
    for (let k=0;k<8;k++) {
      g.rotate(tau/8);
      g.fillStyle = k % 2 ? '#fff4b3' : ink;
      g.fillRect(-.022,-.54,.044,.09);
    }
    g.restore();
    if (!occupied && !W.linked) {
      g.save();
      g.rotate(t * (key ? -1.4 : 1.4));
      g.beginPath();
      for (let d = 0; d < 48; d++) {
        const r = .072 + .0058*d;
        g.lineTo(r*Math.cos(.185*d),r*Math.sin(.185*d));
      }
      g.lineWidth = .052; g.strokeStyle = '#fff5cc'; g.stroke();
      g.restore();
    }
    g.restore();
  }
  g.restore();
}
