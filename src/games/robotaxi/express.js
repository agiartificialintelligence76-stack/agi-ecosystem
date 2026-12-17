import { bayZ, bays, VIP_SWEET } from './dispatch.js';
import { MPU } from './config.js';
import { cast } from '../kit/cast.js';

export const crew = cast('robotaxi');

// The roof lamp matches the trip ticket. The outer lane tells you who's
// waiting at that stop even before you can read the pickup sign.
function meterPortrait(g, passenger, x, y, r, t) {
  if (!crew.image?.naturalHeight) return;
  const col = passenger === 2 ? pink : orange;
  g.save();
  g.translate(x, y);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = ink; g.fill(); g.strokeStyle = ink; g.lineWidth = 6; g.stroke();
  g.strokeStyle = col; g.lineWidth = 2; g.stroke();
  g.clip();
  g.rotate(.045 * Math.sin(t * 3));
  crew.draw(g, passenger, 0, r * .12, r * 2.15);
  g.restore();
}

const orange='#ffbd5e',mint='#58ffd2',ink='#120e2b',white='#fff9df',pink='#ff86bc';
function box(g,x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
function label(g,str,x,y,size,color,width=400){
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
  g.font="850 "+size+"px 'AK Mono', monospace";g.fillText(str,x,y,width);
}
function polygon(g,points,c){
  g.beginPath();for(const p of points)g.lineTo(p.x,p.y);g.closePath();g.fillStyle=c;g.fill();
}

// Express sweeps ahead on the elevated track. Smooth parallax is relative
// to the car's movement along the highway, not which lane was chosen.
export function viaduct(g,v,run,reduced){
  const w=v.w,h=v.horizon,unit=Math.min(w/480,h/310,1.7);
  const t=run.t;
  g.save();g.translate(w*.5,h*.76);g.scale(unit,unit);
  const span=w/unit, base=reduced?0:(run.dist*.65)%178;
  for(let i=-Math.ceil(span/356)-1;i<=Math.ceil(span/356);i++) {
    const x=i*178-base;
    polygon(g,[{x:x-23,y:4},{x:x+23,y:4},{x:x+7,y:26},{x:x+7,y:200},{x:x-7,y:200},{x:x-7,y:26}],ink);
    box(g,x-6,24,2,100,0,'#796b9e');
    box(g,x-30,9,60,4,0,'#514875');
  }
  box(g,-span,0,span*2,11,0,ink);
  box(g,-span,1,2*span,2,0,'#f59199');
  box(g,-span,-5,span*2,3,0,'#303257');
  const front=reduced?180:span*.6+720-((t*102+run.dist*.54+575)%(span*1.2+720));
  for(let i=0;i<5;i++){
    const x=front-i*136;
    if(x< -span*.5-142||x>span*.5+130)continue;
    box(g,x,-32,128,26,4,ink);
    box(g,x+2,-31,124,20,3,'#b8b1ef');
    box(g,x+4,-28,120,13,2,'#452567');
    box(g,x,-13,127,3,0,pink);
    box(g,x+30,-35,58,4,0,ink);
    for(let j=0;j<10;j++)box(g,x+7+j*11.7,-26,8,9,1,(j+i*5)%7?white:'#af90d6');
    for(const dx of [16,89])box(g,x+dx,-8,21,4,1,ink);
    if(i===0){
      polygon(g,[{x:x+115,y:-31},{x:x+130,y:-27},{x:x+149,y:-10},{x:x+147,y:-6},{x:x+115,y:-6}],white);
      polygon(g,[{x:x+120,y:-27},{x:x+128,y:-27},{x:x+141,y:-16},{x:x+120,y:-16}],ink);
      box(g,x+141,-12,9,4,2,orange);
    }
  }
  g.restore();
}
export function asphalt(g,run,project){
  const s=run.shift;
  const z=bayZ(run);
  if(z-run.z>215/MPU)return;
  g.save();
  for (const x of bays(s)){
    const color=s.drop?mint:x<0?orange:pink;
    const point=(dz,dx)=>({...project(run,z+dz/MPU,x+dx)});
    for(let m=28;m> -15;m-=2){
      if(z+m/MPU<run.z-420)break;
      const corners=[point(m,-490),point(m,490),point(m-2,490),point(m-2,-490)];
      if(!corners.every(p=>Number.isFinite(p.x)))continue;
      const sweet = !s.drop && m >= -VIP_SWEET.max && m <= -VIP_SWEET.min;
      polygon(g,corners,sweet ? '#ffc933c4' : m%6===0?color+'cb':color+'50');
      for(const i of [0,1]){
        const a=corners[i],b=corners[3-i];
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle=sweet ? '#fffaf0' : color;g.lineWidth=Math.max(1,a.s*(sweet ? 44 : 34));g.stroke();
      }
    }
    const p=point(26,0);
    if(p.s>.005 && p.s<.165){
      const r=Math.min(1.14,p.s*13);
      g.save();g.translate(p.x,p.y);g.scale(r,r);
      box(g,-3,-120,6,120,2,ink);
      box(g,-52,-127,104,50,7,ink);
      box(g,-49,-124,98,44,5,color);
      label(g,s.drop?'ARRIVAL':x<0?'LOCAL':'EXPRESS',0,-110,18,ink);
      label(g,s.drop?'STATION':x<0?'SHORT':'2× TIP',0,-91,13,ink);
      polygon(g,[{x:-14,y:-65},{x:14,y:-65},{x:0,y:-47}],color);
      if (!s.drop) meterPortrait(g, x < 0 ? 1 : 2, 0, -157, 34, 0);
      g.restore();
    }
  }
  g.restore();
}
export function dispatchPanel(g,run,h,reduce){
  const s=run.shift, w=h.view.w, d=Math.max(0,Math.ceil(s.stop-run.dist));
  const u=Math.min((w-12)/354,h.view.h<430?.8:1.25);
  const y=h.top+3;
  g.save();g.translate(w*.5,y);g.scale(u,u);
  box(g,-158,0,334,55,8,'#100c26f5');
  box(g,-158,1,326,2,1,s.drop?mint:orange);
  // Driver on standby, then the actual passenger until their stop.
  meterPortrait(g,s.drop ? s.fast ? 2 : 1 : 0,-147,27,29,reduce ? 0 : run.t);
  const accent=s.time<10?'#ff6067':orange;
  label(g,s.won?'ARRIVED':s.time.toFixed(1)+'s',-77,23,19,accent,66);
  label(g,'LAST TRAIN',-77,43,11,white,65);
  box(g,-38,8,1,39,0,'#7c7099');
  const next=s.drop?['FAR LEFT','MID LEFT','MID RIGHT','FAR RIGHT'][s.lane]:'EITHER CURB';
  label(g,(s.drop?'EXIT  ':'BRAKE  ')+next,54,20,17,s.drop?mint:white,173);
  label(g,s.drop?(s.fast?'EXPRESS':'LOCAL')+'  /  '+d+' m':d>0?'PICKUP   '+d+' m':'HOLD BRAKE',54,40,13,orange);
  if (s.dwell>0)box(g,-35,50,175*s.dwell/.32,3,1,mint);
  for(let i=0;i<3;i++) {
    const lit=i<s.deliveries;
    box(g,149,10+12*i,17,9,2,lit?mint:'#68577f');
    if(lit)box(g,153,12+12*i,8,4,1,ink);
  }
  g.restore();
  if(s.brake||s.drafting) {
    const x=h.player?.x??w*.5;
    const py=(h.player?.y??h.view.carY)-4;
    const a=reduce?1:1+.075*Math.sin(run.t*17);
    g.save();g.translate(x,py);g.scale(u*a,u*a);
    box(g,-54,16,108,20,6,ink);
    label(g,s.drafting?'DRAFTING':'BRAKING',0,26,13,s.drafting?mint:orange);
    box(g,-50,34,100*(s.drafting?run.boost:s.charge),3,1,s.drafting?mint:orange);
    g.restore();
  }
}
