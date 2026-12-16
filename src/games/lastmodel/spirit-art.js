import { cast } from '../kit/cast.js';
import { voices, family, canTake, target } from './choir.js';

// Pixel mantles worn by the host. Each pattern is one wing, mirrored at the spine.
const capes = [
  ['      xx','     x*x','    x**x','   x**x','  x**x',' x***xxxx','x*******x','xx***xxx','  x*xx','  xx'],
  ['  xx    x',' x*x   x*x',' x**x x**x','x*o**x*ox','x**o**ox',' x****x','  xo*x','  x**x',' x*xx*x','  x  x'],
  ['   xxx','  xo*ox','  x**oxxx','  x*ox**ox',' xx***o*ox','xoo*o*xxx','x**o*xx',' x**x*ox','  xx*oox','    xxx'],
];
const conductor = cast('lastmodel');
const ink='#120c2d';
function sigil(c,id,x,y,px,color){
  c.fillStyle=color;
  if(id===0){px(x-1,y-3,3,2);px(x-2,y-1,4,2);px(x,y+1,1,2);}
  if(id===1){px(x-1,y-3,2,6);px(x-3,y-1,6,2);}
  if(id===2){px(x-2,y-2,4,4);px(x-1,y-3,2,6);px(x-3,y-1,6,2); c.fillStyle=ink;px(x-1,y-1,2,2);}
}
export function spiritLayer(c,sim,px,ring,reduced){
  const p=sim.player, f=sim.chorus, t=reduced?0:sim.t;
  if(p.dead)return;
  const lock=f.cool?null:target(sim,{});
  for(let i=0;i<sim.en;i++) {
    const e=sim.E[i];
    if(!canTake(p,e))continue;
    const id=family(e);
    if((f.mask&(1<<id)) && e!==lock) continue;
    const y=e.y-e.r-6+Math.round(Math.cos(e.id+t*5));
    c.fillStyle=ink;px(e.x-3,y-3,6,6);
    sigil(c,id,e.x,y,px,voices[id].color);
    if(e===lock){
      const r=Math.ceil(e.r)+4;
      for(const j of [-1,1]) {
        c.fillStyle=voices[id].color;
        px(e.x+j*r,e.y-3,1,6);
        px(e.x+j*r+(j<0?0:-2),e.y-3,3,1);px(e.x+j*r+(j<0?0:-2),e.y+2,3,1);
      }
    }
  }
  for (const a of [...f.trails,...f.notes]){
    const color=voices[a.id].color;
    if(a.tx!=null){
      const n=Math.ceil(Math.hypot(a.tx-a.x,a.ty-a.y)/2);
      for(let j=0;j<n;j++){
        const mix=j/n;
        const x=a.x+(a.tx-a.x)*mix, y=a.y+(a.ty-a.y)*mix+(reduced?0:Math.round(Math.sin(j*.7+t*28)*3));
        c.fillStyle=color;px(x-1,y-2,3,5);
        c.fillStyle='#fffadb';px(x,y,2,1);
      }
    }else if(a.id===1) ring(a.x,a.y,66*(1-a.t/.4),2,color);
    else {
      for(let j=0;j<8;j++){
        const x=a.x+Math.cos(j*.7854)*a.t*150;
        const y=a.y+Math.sin(j*.7854)*a.t*150;
        sigil(c,2,x,y,px,color);
      }
    }
  }
  if (f.host >= 0 && conductor.image?.naturalHeight) {
    // The stolen voices orbit the coat and sing in time with its attack.
    const pulse = f.cd > .54 ? 1 : 0;
    if (f.mask === 7) ring(p.x, p.y - 16, 22 + pulse, 1, voices[1].color);
    for (let i = 0; i < 3; i++) {
      if (!(f.mask & (1 << i))) continue;
      const a = t * 2.7 + i * Math.PI * 2 / 3;
      const r = 20 + 3 * pulse;
      const x = Math.round(p.x + Math.cos(a) * r);
      const y = Math.round(p.y - 16 + Math.sin(a) * .78 * r);
      c.fillStyle = ink; px(x - 4, y - 4, 8, 8);
      sigil(c, i, x, y, px, voices[i].color);
    }
  } else if(f.host>=0){
    const wave=reduced?0:Math.round(Math.sin(t*10)*3);
    for(const j of [-1,1]){
      const id=f.mask===7?(j<0?0:2):f.host, rows=capes[id];
      for(let v=0;v<rows.length;v++){
        const row=rows[v];
        for(let u=0;u<row.length;u++){
          const k=row[u];if(k===' ')continue;
          c.fillStyle=k==='x'?ink:k==='o'?'#fffdd6':voices[id].color;
          px(p.x+j*(3+2*u)-(j<0?2:0),p.y-23+v*2+wave*(u/9),2,2);
        }
      }
    }
    if(f.mask===7) ring(p.x,p.y-12,23+wave,.9,voices[1].color);
    c.fillStyle=ink;px(p.x-7,p.y-34,14,5);
    c.fillStyle=voices[f.host].color;
    for(let i=0;i<3;i++) px(p.x-6+5*i,p.y-36+(i===1?-1:0),2,5);
    px(p.x-6,p.y-32,12,2);
  }
  c.fillStyle=ink;px(p.x-10,p.y+7,20,7);
  for(let i=0;i<3;i++){
    const lit=f.mask&(1<<i);
    sigil(c,i,p.x+6*i-6,p.y+10,px,lit?voices[i].color:'#634a90');
  }
  c.fillStyle=f.cool?'#aa9bd6':'#80ffe5';
  px(p.x-9,p.y+15,Math.max(1,Math.round(18*(1-f.cool/3))),1);
}
