// Silk-screened transport. The toothed rollers mark the two contact points.
import { W, H } from './rules.js';
import { TAU, roundRect } from '../kit/fx.js';

export function transport(ctx,L,deck,time,shift,matches) {
  const { bx,by,bw,bh,cell:s } = L;
  const gold = '#ffb73c';
  ctx.save();
  ctx.translate(bx, by);
  const axis = shift?.vertical;
  if (shift) {
    const x = axis ? shift.start % W * s : 0, y = axis ? 0 : Math.floor(shift.start/W) * s;
    const w = axis ? s : bw, h = axis ? bh : s;
    ctx.fillStyle = '#ffe4941e';
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle = '#ffde7c';
    ctx.lineWidth = 3;
    roundRect(ctx,x,y,w,h,6); ctx.stroke();
  }
  for (let j = 0; j < 4; j++) {
    ctx.save();
    ctx.translate(j===1||j===2 ? bw : 0,j>=2 ? bh : 0);
    ctx.rotate(Math.PI*j/2);
    const n = j%2 ? H : W;
    for (let a=0; a<n*3; a++) {
      const x = a*s/3;
      const lit = shift && ((j%2===0)===axis);
      ctx.fillStyle = lit || a%3===1 ? gold : '#433a35';
      ctx.beginPath();
      ctx.moveTo(x+1,-7); ctx.lineTo(x+s/3-4,-7); ctx.lineTo(x+s/3,-1); ctx.lineTo(x+5,-1); ctx.fill();
    }
    ctx.restore();
  }
  for (const i of deck.sockets) {
    ctx.save();
    ctx.translate((i%W+.5)*s, (Math.floor(i/W)+.5)*s);
    const glowing = matches?.some(g=>g.cells.includes(i));
    ctx.strokeStyle = glowing ? '#fffdf3' : gold;
    ctx.lineWidth = s*.042;
    if (glowing) { ctx.shadowColor = '#fff3ad'; ctx.shadowBlur = 10; }
    ctx.beginPath(); ctx.arc(0,0,.462*s,0,TAU); ctx.stroke();
    ctx.translate(-.33*s,-.33*s);
    ctx.rotate(shift ? time*6 : time);
    ctx.scale(s*.19,s*.19);
    ctx.beginPath(); ctx.arc(0,0,1,0,TAU);
    ctx.fillStyle = '#2f252b'; ctx.fill();
    ctx.lineWidth=.18; ctx.stroke();
    ctx.fillStyle = glowing ? '#fffdf3' : gold;
    for(let r=0;r<5;r++) {
      ctx.beginPath(); ctx.arc(.6,0,.205,0,TAU); ctx.fill();
      ctx.rotate(TAU/5);
    }
    ctx.fillRect(-.2,-.2,.4,.4);
    ctx.restore();
  }
  ctx.restore();
}

export function casing(ctx, L, time) {
  // Recessed speakers and spinning oxide reels on the sides of the cabinet.
  if (L.wide) return;
  ctx.save();
  const size = Math.min(118, L.bx/2-12);
  if (size>32) for(const side of [-1,1]) {
    ctx.save();
    ctx.translate(L.w/2+side*(L.bw/2+L.bx/2),L.by+L.bh*.48);
    ctx.scale(size,size);
    for(let j=0;j<2;j++) {
      ctx.save();
      ctx.translate(0,(j-.5)*2.1);
      ctx.rotate(time*(j?-.56:.48));
      for (const [r,c] of [[1,'#161319'],[.955,'#886749'],[.935,'#241d1e'],[.84,'#45322c'],[.66,'#141217'],[.48,'#d29a60'],[.45,'#ece1cf'],[.15,'#353031']]) {
        ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
      }
      for (let n=0;n<6;n++) {
        ctx.fillStyle = n===2?'#f2653b':'#483128';
        ctx.beginPath();ctx.arc(0,.305,.105,0,TAU);ctx.fill();
        ctx.rotate(TAU/6);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}
