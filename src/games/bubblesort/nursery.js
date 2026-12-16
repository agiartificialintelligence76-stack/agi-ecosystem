import { DEADLINE_Y, LAUNCHER, isColor } from './grid.js';
import { trace } from './path.js';

// Divide the reef into depth bands. The deepest hatchlings need bank shots
// or a shot that drops the cluster from underneath their shells.
export function hatch(g) {
  const cells = [];
  g.board.each((x,r,c) => { if (isColor(x.k)) cells.push({ id:x.id,r,c }); });
  cells.sort((a,b) => b.r-a.r || b.c-a.c);
  const count = Math.min(cells.length,3 + Math.min(4,(g.def?.bank || 1)-1));
  const eggs = [];
  for (let i=0;i<count;i++) {
    const edge = Math.floor(i*cells.length/count);
    const size = Math.floor((i+1)*cells.length/count)-edge;
    const k = ((Math.imul(g.seed+i+g.rows,2654435761)>>>0) % size);
    eggs.push(cells[edge+k].id);
  }
  g.nest = { eggs, total: count, x: g.nest?.x ?? 11 };
  return g;
}

export function relay(g) {
  return { x:g.nest.x, y:Math.min(DEADLINE_Y-.22, Math.max(DEADLINE_Y-4.6,g.board.y(g.board.lowest())+2.53)) };
}

export function jet(g,angle) {
  const from = relay(g), path = trace(g.board,angle,from);
  path.length += Math.hypot(from.x-LAUNCHER.x,from.y-LAUNCHER.y);
  path.points.unshift(LAUNCHER);
  return path;
}

export function swim(g,x) {
  if (!g.nest || !Number.isFinite(x)) return;
  g.nest.x = Math.min(19.6, Math.max(2.4,x));
}

import { cast } from '../kit/cast.js';
const family = cast('bubblesort');

export function hatchling(g,x,y,s,t) {
  g.save(); g.translate(x,y); g.scale(s,s);
  g.lineWidth=.106; g.strokeStyle='#ffc940';
  g.beginPath(); g.arc(0,0,.945,0,Math.PI*2); g.stroke();
  g.fillStyle='#fff3b8'; g.strokeStyle='#371950'; g.lineWidth=.068;
  g.translate(0,.07*Math.cos(t*4+x));
  if (family.draw(g, 3, 0, 0, 1.43)) {
    g.restore();
    return;
  }
  g.beginPath(); g.arc(0,0,.53,Math.PI,0);
  for (let i=0;i<3;i++) g.quadraticCurveTo(.36-i*.353,.79,.53-(i+1)*.353,0);
  g.fill(); g.stroke();
  g.fillStyle='#211a4c';
  for (const u of [-1,1]) {
    g.beginPath(); g.ellipse(u*.225,-.027,.074,.121,0,0,Math.PI*2); g.fill();
  }
  g.restore();
}

// The relay is the shot's turning point. Keep the brass sight fixed
// there while the squid dives under it as the bubble passes through.
export function squid(g,L,st,t,flying) {
  const p = relay(st.game), s=L.s;
  g.save(); g.translate(L.ux(p.x),L.uy(p.y)); g.scale(s,s);
  g.lineCap='round';
  g.strokeStyle='#fff3af62'; g.lineWidth=.072; g.setLineDash([.24,.29]);
  g.beginPath(); g.moveTo(1.1-p.x,1.03); g.lineTo(20.9-p.x,1.03); g.stroke(); g.setLineDash([]);
  const ink='#26133e', rose='#fa5673';
  const shooting = flying && flying.y <= p.y + .5;
  const kick = shooting && t ? Math.max(0, 1 - Math.abs(flying.y - p.y) / 5) : 0;
  const frame = shooting ? 2 : st.guide && !st.cancel ? 1 : 0;
  if (family.draw(g, frame, 0, .63 + .22 * kick + .07 * Math.sin(t * 5), 3.96 + .26 * kick, 3.85 - kick * .42)) {
    g.rotate(-st.aim);
    g.translate(-kick * .17, 0);
    g.fillStyle = '#ffcd40';
    g.strokeStyle = ink;
    g.lineJoin = 'round';
    g.lineWidth = .14;
    g.beginPath();
    g.moveTo(2.29, 0); g.lineTo(1.55, -.53);
    g.lineTo(1.72, 0); g.lineTo(1.55, .53); g.closePath();
    g.fill(); g.stroke();
    g.restore();
    return;
  }
  for (const sign of [-1,1]) {
    for (let k=0;k<3;k++) {
      const ex=sign*(1.23+.39*k), ey=1.89-.47*k+.21*Math.cos(t*5+k);
      g.beginPath(); g.moveTo(sign*.68,.82);
      g.bezierCurveTo(sign*1.36,.79,ex,.74+ey,ex,ey);
      g.strokeStyle=ink; g.lineWidth=.54; g.stroke();
      g.strokeStyle=k%2 ? '#ff9479' : rose; g.lineWidth=.32; g.stroke();
    }
  }
  g.beginPath(); g.ellipse(0,.41,1.48,1.27,0,0,Math.PI*2);
  g.fillStyle=rose; g.fill(); g.strokeStyle=ink; g.lineWidth=.18; g.stroke();
  g.beginPath(); g.arc(0,1,.31,0,Math.PI); g.lineWidth=.11; g.stroke();
  for (const x of [-.86,.86]) {
    g.beginPath(); g.arc(x,.04,.483,0,Math.PI*2); g.fillStyle='#fff1d8'; g.fill(); g.stroke();
    g.beginPath(); g.arc(x+.153*Math.cos(st.aim),.08-.153*Math.sin(st.aim),.203,0,Math.PI*2);
    g.fillStyle=ink; g.fill();
    g.beginPath(); g.arc(x,.74,.177,0,Math.PI*2); g.fillStyle='#ffb797'; g.fill();
  }
  g.rotate(-st.aim);
  g.fillStyle=ink; g.beginPath(); g.roundRect(.38,-.47,1.47,.94,.22); g.fill();
  g.fillStyle='#ffd159'; g.fillRect(.57,-.312,1.12,.624);
  g.fillStyle='#fff5b9'; g.fillRect(1.16,-.32,.24,.64);
  g.restore();
}
