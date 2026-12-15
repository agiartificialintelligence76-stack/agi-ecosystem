import { fireLine } from './siege.js';

const TAU = Math.PI*2;
const face=(c, color, points)=>{
  c.fillStyle=color;
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
};
export function fortress(c,M,reduced) {
  const t = reduced ? 0 : M.t;
  c.save();
  c.lineCap='round'; c.lineJoin='round';
  for (const f of M.ice) {
    const body=f.side?'#ff65af':'#26f9d2', edge=f.side?'#9d3268':'#078fa9', hi=f.side?'#ffb1da':'#98fff0';
    for(const b of f.blocks) {
      c.save(); c.translate(b.x,b.y);
      if (!f.side) c.scale(1,-1);
      if (!b.hp) {
        c.strokeStyle=edge; c.lineWidth=4; c.setLineDash([9,8]); c.strokeRect(-41,-29,82,58);
        c.restore(); continue;
      }
      c.fillStyle='#1d0e48'; c.beginPath(); c.roundRect(-47,-34,94,75,10); c.fill();
      c.shadowColor=body; c.shadowBlur=reduced?0:14;
      face(c,body,[-42,-14,-27,-31,31,-31,43,-18,43,21,26,33,-30,33,-42,20]);
      c.shadowBlur=0;
      face(c,edge,[-42,-14,-15,0,-29,32,-42,20]);
      face(c,hi,[-42,-14,-27,-31,31,-31,13,-12,-15,0]);
      face(c,edge,[13,-12,43,-18,43,21,26,33]);
      face(c,hi,[-29,32,-15,0,26,33]);
      face(c,'#fff9fb',[-14,-2,-2,-19,12,-2,-2,19]);
      face(c,edge,[-8,-2,-2,-12,5,-2,-2,10]);
      const glow=Math.sin(t*3-b.x);
      if(glow>.55) {
        c.strokeStyle='#fff'; c.lineWidth=3;
        c.beginPath(); c.moveTo(-30,-17); c.lineTo(-11,-17); c.moveTo(-21,-26); c.lineTo(-21,-8); c.stroke();
      }
      c.restore();
    }
    const m=M.mallets[f.side];
    c.lineWidth=5; c.strokeStyle=f.cooldown>0?'#ffbe3d':body;
    c.beginPath(); c.arc(m.x,m.y,m.r+9,-Math.PI/2,TAU*(1-f.cooldown/3.2)-Math.PI/2); c.stroke();
    if(f.held) {
      const ray=fireLine(M,f);
      c.save(); c.lineWidth=5; c.setLineDash([10,16]); c.lineDashOffset=-85*t;
      c.strokeStyle=f.wind>=.68?'#ffde4a':'#ffffea';
      c.beginPath(); c.moveTo(ray.x,ray.y); c.lineTo(ray.tx,ray.ty); c.stroke();
      c.setLineDash([]);
      c.lineWidth=9;
      c.beginPath(); c.arc(ray.x,ray.y,35,-Math.PI/2,TAU*Math.min(1,f.wind/.68)-Math.PI/2); c.stroke();
      c.restore();
    } else if (f.catch && !f.cooldown) {
      c.strokeStyle=hi; c.lineWidth=3;
      c.setLineDash([6,13]); c.lineDashOffset=-55*t;
      c.beginPath(); c.arc(m.x,m.y,m.r+71,0,TAU); c.stroke();
      c.setLineDash([]);
    }
  }
  for(const p of M.pucks) {
    if (!p.hot) continue;
    c.save(); c.translate(p.x,p.y); c.rotate(Math.atan2(p.vy,p.vx)); c.globalAlpha=.8;
    face(c,'#ff7846',[-110,5,-45,-17,-9,-31,20,0,-9,31,-43,21,-89,27,-71,10]);
    face(c,'#ffffa2',[-79,-1,-12,-21,0,21]);
    c.restore();
  }
  c.restore();
}
