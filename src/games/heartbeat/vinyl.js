import { project, depthOf, laneX } from './layout.js';
import { LANE_COLORS } from './sprites.js';
import { REDUCED } from '../kit/env.js';
import { drawGlow } from '../kit/fx.js';
const ink='#160c30', gold='#ffd348', white='#fff4da';
function disc(c,x,y,r,fill,line=0,edge=ink) {
  c.beginPath();c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill;c.fill();
  if(line){ c.strokeStyle=edge;c.lineWidth=line;c.stroke(); }
}
function record(c,color,spin) {
  c.save();if(!REDUCED)c.rotate(spin);
  disc(c,0,0,30,ink,2,color);
  for(let i=0;i<4;i++){
    c.strokeStyle=i%2?'#72559b':'#413463';c.lineWidth=1.4;
    c.beginPath();c.arc(0,0,16+i*3,0,Math.PI*2);c.stroke();
  }
  for(let i=0;i<2;i++){
    c.rotate(Math.PI);
    for(let j=0;j<3;j++) {
      c.beginPath();c.arc(0,0,20+j*3,-.52+j*.03,.23);
      c.lineWidth=1.5;c.strokeStyle='#fff4dacc';c.stroke();
    }
  }
  disc(c,0,0,13,color);disc(c,0,0,4,ink);disc(c,0,0,1.8,white);
  c.restore();
}
export function decks(c,L,v) {
  const star = v.starlight || 0;
  for(let l=0;l<4;l++) {
    const x=laneX(L,l,1), on=v.down[l]||v.holding[l], color=LANE_COLORS[l];
    const k=Math.min(L.note/56,L.laneW/85);
    if (on || v.flash[l] > 0.1 || star > 0.2) {
      drawGlow(c, x, L.hitY - 2, 46 * k, on || star > 0.35 ? gold : color, (on ? 0.42 : 0.18 + v.flash[l] * 0.28 + star * 0.14));
    }
    c.save();c.translate(x,L.hitY-2);
    c.scale(k,k);
    disc(c,0,3,37,ink,2);disc(c,0,0,36,on?gold:star>0.35?gold:color,3);
    record(c,color,v.beat*2+l);
    c.rotate(on?.5:0);
    c.beginPath();c.moveTo(29,-26);c.lineTo(28,6);c.lineTo(19,14);
    c.lineWidth=6;c.strokeStyle=ink;c.stroke();c.lineWidth=3;c.strokeStyle=white;c.stroke();
    disc(c,29,-26,5,white,2);
    c.restore();
  }
}
export function vinyl(c,x,y,size,v,n,alpha){
  c.save();c.translate(x,y);c.globalAlpha=alpha;
  const k=size/66;c.scale(k,k);
  disc(c,0,0,34,n.link?'#7dfff2':gold,3);
  record(c,n.link?'#7dfff2':gold,-v.beat*3);
  if (n.cross){
    c.scale(Math.sign(n.to-n.lane),1);
    c.beginPath();c.moveTo(18,-9);c.lineTo(32,0);c.lineTo(18,9);
    c.lineWidth=6;c.strokeStyle=ink;c.stroke();c.lineWidth=3;c.strokeStyle=white;c.stroke();
  }
  c.restore();
}
export function bridge(c,L,n,v){
  const a=n.link;
  const d0=Math.max(0,depthOf(a.t,v.songT,v.approach)),d1=depthOf(n.t,v.songT,v.approach);
  if(d1<0 || d0>=1)return;
  const p=project(L,d0), q=project(L,Math.min(d1,1));
  const x=laneX(L,a.lane,p.k), y=laneX(L,n.lane,q.k);
  c.save();c.beginPath();c.moveTo(x,p.y);
  const h=(p.y+q.y)/2;
  c.bezierCurveTo(x,h,y,h,y,q.y);
  c.lineWidth=L.note*p.k*.4;c.strokeStyle=ink;c.stroke();
  c.lineWidth*=.77;c.strokeStyle=a.head==='miss'?'#826b8f':v.down[a.lane]?'#57ffee':gold;c.stroke();
  c.setLineDash([3,6]); c.lineWidth*=.35;c.strokeStyle=white;c.stroke();
  c.restore();
}
