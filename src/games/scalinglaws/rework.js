// A hand of stardust. Ignition area grows quadratically, so spend
// your energy sparingly and let the planets do the multiplying.
import { roll, clamp, sky, glow, disc, box, path, line, text, star } from '../kit/ink.js';

export const info={
  title:'Critical Mass',genre:'Chain reaction',line:'Time a pulse to ignite an entire galaxy',tags:['arcade','puzzle'],
  goal:'Light ten worlds with a single pulse',hint:'Tap for a spark. Hold for a larger pulse.',
  steps:[
    ['Plant a spark','Tap anywhere near a turquoise world. Hold longer to expand the spark. The cost rises with its area.'],
    ['Watch the orbits','Each world emits its own pulse. Gold suns reach farthest. Red voids drain one fuel cell if hit.'],
    ['Scale up','Reach the target in each of seven systems before running out of fuel. Leftover cells score extra.'],
  ],
  keys:[['Arrows','Move spark'],['Hold Space','Charge'],['Release Space','Ignite']],
  touch:[['Hold and drag','Position and expand spark'],['Release','Ignite']],
  win:'a pocket full of stars and only one tiny hole in spacetime.', lose:'the universe would like a new battery.',
  accent:'#8effd9',bg:'#140c31',
};
const dark='#120d2d',mint='#72ffde',red='#ff577c',gold='#ffdb73',cream='#f3edff';
const X=200,Y=290;
const point=(body)=>[X+Math.cos(body.a)*body.r,Y+Math.sin(body.a)*body.r*1.14];
const dist=(body,x,y)=>{const [bx,by]=point(body);return Math.hypot(bx-x,by-y);};
function system(s){
  s.bodies=[];s.fuel=7;s.lit=0;s.target=10+s.level;s.rest=0;s.waves=[];s.bursts=[];s.chain=0;
  [57,107,162].forEach((r,i)=>{
    const n=5+i*4,offset=roll(s)*6.28;
    const sun=Math.floor(roll(s)*n);
    for(let j=0;j<n;j++){
      const hole=s.level>1&&j===(sun+2)%n||s.level>=5&&i===2&&j===(sun+7)%n;
      const radius=j===sun?89:37+roll(s)*15;
      const speed=(i%2?-1:1)*(.67-.15*i)*(.8+.055*s.level);
      s.bodies.push({r,a:offset+(j+.2*roll(s))*Math.PI*2/n,speed,lit:false,sun:j===sun,hole,radius});
    }
  });
  s.charge=null;s.x=200;s.y=290;s.keys={};s.done=false;s.combo=0;
}
export function create(seed){
  const s={seed,t:0,score:0,level:1,best:0,voids:0};system(s);return s;
}
function cost(radius){return 1+Math.floor(Math.max(0,radius*radius-40*40)/3000);}
function expand(s,x,y,radius){
  s.waves.push({x,y,radius,r:0});
}
function start(s,x,y,id){
  if(s.rest>0||s.waves.length||s.charge||s.fuel<1||s.done)return;
  s.x=clamp(x,0,400);s.y=clamp(y,68,505);
  s.charge={id,r:39};s.sound='tick';s.pitch=1;
}
function release(s){
  s.fuel-=cost(s.charge.r);s.chain=0;
  expand(s,s.x,s.y,s.charge.r);s.charge=null;s.sound='power';s.pitch=.82;
}
export function input(s,e){
  if(s.over)return;
  if(e.type==='blur'){s.keys={};s.charge=null;}
  if(e.type==='down'){s.cursor=false;start(s,e.x,e.y,e.id);}
  if(e.type==='key'){
    s.cursor=true;s.keys[e.key]=true;
    if(e.key===' ')start(s,s.x,s.y,'keyboard');
  }
  if(e.type==='release'){
    delete s.keys[e.key];
    if(e.key===' '&&s.charge?.id==='keyboard')release(s);
  }
  if(s.charge&&s.charge.id===e.id){
    if(e.type==='move'||e.type==='up'){
      s.x=clamp(e.x,0,400);s.y=clamp(e.y,68,505);
      if(e.type==='up')release(s);
    }
    if(e.type==='cancel')s.charge=null;
  }
}
function ignite(s,b){
  b.lit=true;
  const [x,y]=point(b);
  s.bursts.push({x,y,t:0,col:b.hole?red:b.sun?gold:mint});
  if(b.hole){s.fuel=Math.max(0,s.fuel-1);s.voids++;s.sound='hurt';return;}
  s.lit++;s.chain++;s.score+=s.chain*20+(b.sun?100:0);
  s.best=Math.max(s.best,s.chain);
  if(s.best>=10)s.star=true;
  s.sound=b.sun?'coin':'pop';s.pitch=.73+Math.min(1.4,s.chain*.08);
  expand(s,x,y,b.radius);
}
export function tick(s,dt){
  if(s.over)return;
  if(s.rest>0){
    if((s.rest-=dt)<=0){
      if(s.lit<s.target||s.level===7){
        s.over=true;s.won=s.lit>=s.target;s.stats=[['Best cascade',s.best],['Voids touched',s.voids]];
      }else {s.level++;system(s);}
    }
    return;
  }
  s.x=clamp(s.x+dt*220*(Number(!!s.keys.arrowright)-Number(!!s.keys.arrowleft)),0,400);
  s.y=clamp(s.y+dt*220*(Number(!!s.keys.arrowdown)-Number(!!s.keys.arrowup)),68,505);
  if(s.charge){
    const r=Math.min(132,s.charge.r+dt*69);
    if(cost(r)<=s.fuel){
      if(cost(r)!==cost(s.charge.r))s.sound='tick';
      s.charge.r=r;
    }
  }
  for(const b of s.bodies)b.a+=dt*b.speed;
  s.bursts=s.bursts.filter(f=>(f.t+=dt)<.52);
  const active=s.waves;
  s.waves=[];
  for(const w of active){
    w.r=Math.min(w.r+dt*244,w.radius);
    for(const b of s.bodies){
      if(!b.lit&&dist(b,w.x,w.y)<w.r+11)ignite(s,b);
    }
    if(w.r<w.radius)s.waves.push(w);
  }
  if(active.length&&!s.waves.length&&(s.lit>=s.target||s.fuel<=0)){
    s.rest=1.3;s.done=true;
    if(s.lit>=s.target){s.score+=s.fuel*125;s.sound='clear';}
    else s.sound='lose';
  }
}
export function bot(s){
  if(s.rest>0||s.waves.length||(s.wait=(s.wait??.78)-1/60)>0)return;
  if(!s.charge){
    const body=s.bodies.find(b=>!b.lit&&b.sun)||s.bodies.find(b=>!b.lit&&!b.hole);
    if(!body)return;
    const [x,y]=point(body);
    input(s,{type:'down',x,y,id:1});s.wait=.31;
  }else {
    input(s,{type:'up',x:s.x,y:s.y,id:1});s.wait=.68;
  }
}
function orbit(c,r){
  c.save();c.translate(X,Y);c.scale(1,1.14);
  disc(c,0,0,r,null,'#b59aff50',1.4);c.restore();
}
function bodyArt(c,b,t){
  const [x,y]=point(b),col=b.hole?red:b.sun?gold:mint;
  if(b.lit){star(c,x,y,3,col,4);return;}
  c.save();c.translate(x,y);
  glow(c,0,0,b.sun?45:28,col);
  if(b.hole){
    disc(c,0,0,14,'#11061c',red,2.5);
    for(const d of [-1,1])line(c,-5,5*d,5,-5*d,red,2.5);
  }else if(b.sun){
    star(c,0,0,22,gold,9,t*.67);disc(c,0,0,13,'#ff8f35',gold,2);
    disc(c,-4,-5,5,cream);
  }else{
    disc(c,0,0,12,'#118597',mint,1.7);
    disc(c,-2,-2,9,mint);
    disc(c,-5,-5,4,cream);
    c.rotate(-.43);c.scale(1,.19);disc(c,0,0,17,null,mint,4);
  }
  c.restore();
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  sky(c,'#0b0b27','#35154b');
  glow(c,X,Y,230,'#602a9e');
  for(let i=0;i<130;i++)star(c,(i*117)%400,(i*243)%599,1.4+Math.sin(i*79+t),'#c6a1f9',4);
  for(const r of [57,107,162])orbit(c,r);
  disc(c,X,Y,31,dark,'#c8a8ff',2);
  text(c,'×'+s.chain,X,Y,19,cream);
  for(const w of s.waves){
    disc(c,w.x,w.y,w.r,'#85fdfa2b',mint,2);
    disc(c,w.x,w.y,w.r*.82,null,'#ffffff70',1);
  }
  for(const b of s.bodies)bodyArt(c,b,t);
  for(const b of s.bursts){
    if(b.col===red)text(c,'−1',b.x,b.y-12-47*b.t,18,red);
    else if(!reduced)for(let j=0;j<7;j++){
      star(c,b.x+Math.sin(j*.899)*b.t*105,b.y+Math.cos(j*.899)*b.t*105,7-b.t*13,b.col,4);
    }
  }
  if(s.charge||s.cursor){
    const r=s.charge?.r??39;
    disc(c,s.x,s.y,r,'#affff124',cream,2);
    for(const b of s.bodies)if(!b.lit&&dist(b,s.x,s.y)<r+11){
      const [x,y]=point(b);disc(c,x,y,23,null,b.hole?red:cream,2);
    }
    star(c,s.x,s.y,15,cream,4,t);
  }
  box(c,0,0,400,60,0,dark);
  text(c,'SYSTEM  0'+s.level,19,29,16,cream,'left');
  text(c,s.lit+' / '+s.target+'  LIT',384,30,18,mint,'right');
  box(c,0,520,400,80,0,dark);
  const spend=s.charge?cost(s.charge.r):0;
  for(let i=0;i<7;i++)box(c,18+i*53,535,46,14,6,i>=s.fuel?'#412555':i>=s.fuel-spend?gold:mint);
  text(c,s.done?(s.lit>=s.target?'System aglow!':'Out of fuel'):s.charge?'Release   •   '+spend+' fuel':
    s.waves.length?'Chain  ×'+s.chain:'Gold spreads light. Red drains fuel.',200,573,16,cream);
}
