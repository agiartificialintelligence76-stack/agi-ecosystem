// A lantern draws a living swarm. Release it in the flower's cup to hide
// from the owls and let the fireflies find petals of their own.
import { roll, clamp, sky, glow, star, path, disc, line, box, text } from '../kit/ink.js';
export const info = {
  title: 'Firefly Choir', genre: 'Swarm garden', line: 'Lead fireflies to bloom sleeping gardens', tags: ['arcade','chill'],
  goal: 'Clear a garden with owls without a scare', hint: 'Hold to lead. Release at a flower.',
  steps: [['Lead the lights', 'Hold your lantern where you want the fireflies to gather. Three fireflies fit one flower.'],
    ['Go dark', 'Release to settle nearby lights and hide from owls. Scared fireflies return to the nest and can be gathered again.'],
    ['Beat sunrise', 'Light four gardens. Spare moonlight earns points. A garden begins when you light the lamp.']],
  keys: [['Arrows','Aim the lantern'],['Hold Space','Light the lamp']],
  touch: [['Hold or drag','Gather lights'],['Release','Let lights settle']],
  win:'i asked them for a lullaby and got four encores.', lose:'morning stole my night shift. again.',
  accent:'#f4e688',bg:'#081830',
};
const gold='#ffdf78', mint='#acffe9', milk='#fff9cd', ink='#111733';
function plant(s) {
  s.buds=[]; s.bugs=[]; s.lit=false; s.active=false; s.clean=true;
  s.x=200; s.y=480; s.time=25;
  const swap=roll(s)<.5;
  const layout=s.level===1?[[200,163],[80,335],[320,335]]:[[82,152],[308,177],[101,374],[312,396]];
  for(const [x,y] of layout) {
    s.buds.push({x:(swap?400-x:x)+roll(s)*22-11,y:y+roll(s)*36-18,n:0});
    for(let j=0;j<3;j++) s.bugs.push({x:176+48*roll(s),y:465+36*roll(s),vx:0,vy:0,a:roll(s)*6.28});
  }
  s.owls=Array.from({length:s.level-1}, (_,i)=>({x:0,y:[265,120,419][i],phase:roll(s)*6.28,i,sleep:0}));
}
export function create(seed) {
  const s={seed,score:0,t:0,level:1,bloomed:0,fears:0,keys:{}};
  plant(s); return s;
}
export function input(s,e) {
  if (s.over || s.wait) return;
  if (e.type==='blur' || e.type==='cancel') { s.keys={}; s.lit=false; s.id=null; return; }
  if (e.type==='key'||e.type==='release') {
    s.keys[e.key]=e.type==='key';
    if(e.key===' ') s.lit=e.type==='key';
  }
  if(e.type==='down') { s.id=e.id; s.lit=true; }
  if((e.type==='down'||e.type==='move') && s.lit && e.id===s.id) {
    s.x=clamp(e.x,21,379); s.y=clamp(e.y,70,530);
  }
  if(e.type==='up' && e.id===s.id) { s.lit=false; s.id=null; }
  if (s.lit && !s.active) { s.active=true; s.sound='power'; }
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function tick(s,dt) {
  if(s.over) return;
  if (s.wait) {
    if(s.t>=s.wait) { s.level++; s.wait=0; plant(s); }
    return;
  }
  const k=s.keys;
  s.x=clamp(s.x+dt*220*((k.arrowright?1:0)-(k.arrowleft?1:0)),21,379);
  s.y=clamp(s.y+dt*220*((k.arrowdown?1:0)-(k.arrowup?1:0)),70,530);
  for(const o of s.owls) o.x=200+169*Math.sin(o.phase+s.t*(1.21+.2*o.i));
  if (!s.active) return;
  s.time-=dt;
  for(const b of s.bugs) {
    if (b.home) continue;
    if (s.lit) {
      const a=b.a+s.t*3;
      const dx=s.x+Math.cos(a)*20-b.x, dy=s.y+Math.sin(a)*20-b.y;
      b.vx+=dt*(31*dx-9*b.vx); b.vy+=dt*(31*dy-9*b.vy);
      const scale=Math.max(1,Math.hypot(b.vx,b.vy)/335);
      b.vx/=scale; b.vy/=scale;
    } else {
      b.vx*=.77; b.vy*=.77;
      const f=s.buds.find(f=>f.n<3 && distance(f,b)<49);
      if(f) {
        b.home=true; f.n++; s.score+=25; s.sound='pop';
        if(f.n===3) { f.at=s.t; s.bloomed++; s.score+=110; s.sound='combo'; }
        continue;
      }
    }
    b.x=clamp(b.x+b.vx*dt,8,392); b.y=clamp(b.y+b.vy*dt,65,556);
    const owl=s.lit && s.owls.find(o=>o.sleep<=s.t && distance(o,b)<34);
    if (owl) {
      b.x=200; b.y=481; b.vx=b.vy=0; s.fears++; s.clean=false; s.sound='hurt';
      s.time-=1; owl.sleep=s.t+1.8;
    }
  }
  if(s.bugs.every(b=>b.home)) {
    if (s.clean && s.owls.length) s.star=true;
    s.score+=Math.floor(10*Math.max(s.time,0)); s.sound='clear'; s.lit=false; s.keys={};
    if(s.level<4) { s.wait=s.t+.95; return; }
    s.won=true;
  }
  if(s.time<=0 || s.won) {
    s.over=true; s.stats=[['Blooms',s.bloomed],['Scares',s.fears]];
  }
}
export function bot(s) {
  if(s.over || s.wait || s.t<(s.rest||.35)) return;
  const f=s.buds.find(f=>f.n<3); if(!f) return;
  input(s,{type:'down',x:f.x,y:f.y,id:1});
  if(s.bugs.filter(b=>!b.home && distance(f,b)<39).length>=3-f.n) {
    input(s,{type:'up',id:1}); s.rest=s.t+.38;
  }
}
function bloom(c,f,t) {
  const {x,y,n}=f, live=n===3;
  const color=live?gold:mint;
  c.save(); c.translate(x,y);
  if(live) glow(c,0,0,71,gold);
  for(let i=0;i<8;i++) {
    c.rotate(Math.PI/4);
    const r=live?49+2*Math.sin(t*3):34;
    path(c,[[0,0],[-11,-17],[-9,-r*.77],[0,-r],[9,-r*.77],[11,-17]],live?'#ffb593':'#315476',color,1.5);
    line(c,0,-15,0,-r+8,color,1.1);
  }
  disc(c,0,0,21,ink,color,2);
  for(let i=0;i<3;i++) disc(c,(i-1)*11,0,4,i<n?gold:ink,color,1);
  if(live) star(c,0,0,22,milk,6);
  c.restore();
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#121334','#136f74');
  for(let i=0;i<53;i++) disc(c,(73*i)%400,36+(i*97)%470,1+.6*Math.sin(t*2+i),'#abfff8bb');
  glow(c,326,79,70,'#ddd9ad'); disc(c,326,79,26,milk); disc(c,317,71,24,'#212143');
  for(let j=0;j<17;j++) {
    const x=j*28-12, y=366+(j*59)%105;
    path(c,[[x-48,532],[x-15,y+63],[x-33,y+70],[x,y],[x+32,y+70],[x+16,y+61],[x+48,532]],'#123952');
  }
  for(const f of s.buds) {
    c.beginPath(); c.moveTo(f.x,561); c.quadraticCurveTo(f.x+50,420,f.x,f.y);
    c.strokeStyle='#55baa0'; c.lineWidth=3; c.stroke();
    for(const d of [-1,1]) path(c,[[f.x+7,f.y+87],[f.x+22*d,f.y+62],[f.x+37*d,f.y+58],[f.x+28*d,f.y+79]],'#47af9b');
    bloom(c,f,t);
    if(s.lit && f.n<3) disc(c,f.x,f.y,49,null,'#fffbb287',1);
  }
  for(let i=0;i<35;i++) {
    const x=i*13, y=518+Math.sin(i*5)*27;
    path(c,[[x-22,600],[x+15,y],[x+8,y+56],[x+27,y+25],[x+26,600]],i%2?'#0b293e':'#103950');
  }
  for(const o of s.owls) {
    const {x,y}=o;
    disc(c,x,y,33,'#f2537530',o.sleep>s.t?mint:'#ff739b',1);
    const y2=y+Math.sin(t*10)*11;
    path(c,[[x,y+6],[x-35,y2-15],[x-27,y2+5],[x,y+17],[x+27,y2+5],[x+35,y2-15]],ink);
    disc(c,x,y,20,ink);
    for(const d of [-9,9]) {
      disc(c,x+d,y,8,'#f59bc4'); disc(c,x+d,y,o.sleep>s.t?7:4,ink);
    }
    path(c,[[x-4,y+5],[x+4,y+5],[x,y+12]],gold);
  }
  box(c,173,472,54,50,13,'#163446',mint,2); box(c,178,465,44,10,4,'#346057',gold,1);
  for(const b of s.bugs) if(!b.home) {
    const x=b.x+Math.sin(t*4+b.a)*3, y=b.y+Math.cos(t*4+b.a)*4;
    glow(c,x,y,16,gold);
    for(const d of [-4,4]) disc(c,x+d,y-4,3,'#d4fffc');
    disc(c,x,y,3.7,milk);
  }
  if(s.lit) glow(c,s.x,s.y,43,'#ffcf68');
  disc(c,s.x,s.y,22,null,s.lit?milk:mint,2); star(c,s.x,s.y,10,milk,4);
  box(c,12,10,376,42,17,ink);
  text(c,'GARDEN  '+s.level+'/4',28,31,15,mint,'left');
  box(c,158,27,154,8,4,'#303955'); box(c,158,27,154*clamp(s.time/25,0,1),8,4,gold);
  text(c,Math.max(0,Math.ceil(s.time))+'s',375,31,16,milk,'right');
  text(c,s.wait?'FULL BLOOM':!s.active?'Hold the light to wake the fireflies':s.lit?'RELEASE  •  SETTLE':'DARK  •  HIDDEN',200,571,16,milk);
}
