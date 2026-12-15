// Two tidal currents. A single sluice moves everything inside its band.
import {sky, text, box, disc, line, path, star, glow, roll, clamp} from '../kit/ink.js';

export const info = {
  title:'Pearl Divers', genre:'Fluid puzzle', line:'Bend two tides to sort rising pearls', tags:['arcade','puzzle'],
  goal:'Match 10 pearls in a row', hint:'Tap a column in either band to pull its tide',
  steps:[
    ['Bend the tide','Tap one of three columns in the deep or shallow band. Its tide pulls every pearl in that band sideways.'],
    ['Match the reef','Guide pearls to the matching shapes on top. Striped pearls swim faster. Line them up deep down before they enter the shallows.'],
    ['Call the jellyfish','Use two slow tides to untangle a rush. Help 24 pearls reach the reef before four misses.'],
  ],
  touch:[['Tap a band','Choose its current'],['Tap jelly','Slow time']],
  keys:[['1 / 2 / 3','Upper current'],['Z / X / C','Lower current'],['Space','Slow time']],
  win:'all that sorting and the ocean is still salty.',lose:'somebody wave them back.',
  bg:'#05182c',accent:'#9afff4',
};
const cols=['#ffbbcb','#ffe08a','#76fff1'];
const center=i=>68+i*132;
function spawn(s,y,kind,lane) {
  const stripe=s.made>=6 && roll(s)<.32;
  const x=center(lane??Math.floor(roll(s)*3));
  const target=kind??Math.floor(roll(s)*3);
  let speed=(stripe?102:68)+s.made*1.35;
  // A fast pearl can put pressure on a slow one, but never force two
  // different finishes at the same instant. Leave time to switch lanes.
  const prev=s.people.at(-1);
  if(prev) {
    const travel=(prev.y-99)/prev.speed;
    const interval=.6+.31*Math.abs(prev.kind-target);
    speed=Math.min(speed,(y-99)/(travel+interval));
  }
  s.people.push({x,y,kind:target,stripe,speed,id:s.made++});
}
export function create(seed) {
  const s={seed,t:0,score:0,hp:4,streak:0,best:0,saved:0,made:0,slow:0,ink:2,
    people:[],splash:[],delay:1.6,running:false,tides:[-1,-1],water:0};
  const start=roll(s)>.5 ? 0:2;
  spawn(s,226,1,start); spawn(s,373,start,1); spawn(s,510,2-start,2-start);
  return s;
}
export function input(s,e) {
  if(s.over) return;
  let band,channel;
  if(e.type==='key' && /^[123zxc]$/.test(e.key)) {
    const n='123zxc'.indexOf(e.key);
    band=Math.floor(n/3);channel=n%3;
  } else if(e.type==='down' && e.y<523) {
    band=e.y<311 ? 0:1;
    channel=clamp(Math.floor(e.x*3/400),0,2);
  } else if(e.type==='key' && e.key===' ' || e.type==='down' && e.y>=523) {
    if(s.slow<=0 && s.ink>0 && s.running) {
      s.ink--; s.slow=3.8; s.sound='power';
    }
    return;
  } else return;
  s.tides[band]=channel;
  s.running=true;
  s.sound='drop'; s.pitch=1+channel*.2;
}
export function tick(s,dt) {
  if(!s.running||s.over) return;
  s.splash=s.splash.filter(b=>(b.lifetime-=dt)>0);
  s.slow=Math.max(0,s.slow-dt);
  const d=dt*(s.slow>0?.28:1);
  s.water+=d;
  s.delay-=d;
  if(s.delay<=0) {
    spawn(s,510);
    s.delay=Math.max(.88,1.68-s.made*.032);
  }
  for(const p of s.people) {
    const lane=s.tides[+(p.y>=311)];
    if(lane>=0) {
      const speed=p.y<311?188:228;
      p.x+=clamp((center(lane)-p.x)*5,-speed,speed)*dt;
    }
    p.y-=p.speed*d;
    if (p.y<=99) {
      const ok=Math.abs(center(p.kind)-p.x)<66;
      s.splash.push({x:p.x,y:p.y,ok,lifetime:.55});
      if(ok) {
        s.saved++;
        s.streak++;
        s.best=Math.max(s.best,s.streak);
        if(s.streak>=10) s.star=true;
        s.score+=50+Math.min(12,s.streak)*10+(p.stripe?50:0);
        s.sound='coin';s.pitch=1+s.streak*.022;
      } else {
        s.streak=0;s.hp--;s.sound='hurt';
      }
      if(!s.hp || s.saved>=24) {
        s.over=true;s.won=s.saved>=24;
        s.stats=[['Saved',s.saved],['Best streak',s.best]];
        return;
      }
    }
  }
  s.people=s.people.filter(p=>p.y>99);
}
export function bot(s) {
  for(let i=0;i<2;i++) {
    const p=s.people.filter(p=>+(p.y>=311)===i).sort((a,b)=>(a.y-99)/a.speed-(b.y-99)/b.speed)[0];
    if(p && p.kind!==s.tides[i]) input(s,{type:'key',key:'123zxc'[p.kind+3*i]});
  }
  if (s.people.some(p=>p.y<180 && Math.abs(center(p.kind)-p.x)>90)) input(s,{type:'key',key:' '});
}
function glyph(c,x,y,k,col) {
  if(k===0) path(c,[[x,y-14],[x+14,y],[x,y+14],[x-14,y]],col);
  if(k===1) star(c,x,y,16,col);
  if(k===2) disc(c,x,y,9,null,col,6);
}
function jelly(c,x,y,t) {
  for(let j=-2;j<=2;j++) {
    const a=x+j*7;
    path(c,[[a,y+3],[a+Math.sin(t*5+j)*4,y+12],[a-1,y+21]],null,'#c8b4ff',4);
  }
  disc(c,x,y,21,'#d1bbff','#fbe9ff',2);
  box(c,x-23,y,46,10,5,'#b292ee');
  for(const j of [-1,1]) disc(c,x+j*7,y-5,3,'#241840');
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#297da0','#03142e');
  const water=reduced?0:s.water;
  for(let i=0;i<5;i++) {
    const x=i*108-20+18*Math.sin(water+i);
    path(c,[[x,50],[x+36,50],[x-75,510],[x-165,510]],'#abfff30e');
  }
  for(let i=0;i<56;i++) {
    const y=525-((i*181+t*(10+i%8))%459);
    disc(c,(i*119)%400+Math.sin(t+i)*5,y,1+i%5,'#94e9ff0a','#ffffff35');
  }
  for(let i=0;i<20;i++) {
    const x=i*23;
    path(c,[[x-22,532],[x+Math.sin(t+i)*15,459+i%3*17],[x+10,542]],i%2?'#164858':'#2b6c68');
  }
  for(let row=0;row<=1;row++) {
    const y=102+row*208;
    for(let col=0;col<3;col++) {
      const x=center(col),selected=s.tides[row]===col;
      box(c,x-64,y,128,201,16,selected?'#83ffe124':'#003c571d',selected?'#b3ffe8':'#c1f9ff39',selected?3:1);
      for(let j=0;j<3;j++) {
        const k=y+170-((water*52+j*46)%146),h=selected?15:9;
        path(c,[[x-h,k+8],[x,k],[x+h,k+8]],null,selected?'#d6fff8aa':'#b7fff138',selected?4:2);
      }
    }
  }
  box(c,0,0,400,49,0,'#081e38');
  text(c,'REEF  '+s.saved+' / 24',20,26,17,'#ecfcff','left');
  text(c,s.streak+'×',205,26,20,'#f6ecb2');
  for(let i=0;i<4;i++) star(c,286+i*26,25,11,i<s.hp?'#ff9fba':'#614467');
  for(let i=0;i<3;i++) {
    const x=center(i);
    box(c,x-64,53,128,43,16,cols[i],'#0c2541',3);
    glyph(c,x,74,i,'#073448');
    for(const j of [-1,1]) {
      line(c,x+j*37,70,x+j*42,76,'#145168',4);
      line(c,x+j*42,76,x+j*47,70,'#145168',4);
    }
  }
  // Separate close neighbors in the artwork without shifting their crossing points.
  s.people.forEach((p,i)=>{
    const q=s.people.findIndex((b,j)=>j!==i && Math.hypot(b.y-p.y,b.x-p.x)<43);
    const x=p.x+(q>=0?(q>i?14:-14):0), y=p.y;
    const col=cols[p.kind];
    if(p.stripe) for(let a=-1;a<2;a++) line(c,x+a*10,y+25,x+a*10,y+44-Math.abs(a)*7,col,4);
    glow(c,x,y,42,col);
    disc(c,x,y,24,'#0c455e',col,3);
    glyph(c,x,y+1,p.kind,col);
    line(c,x-14,y-10,x-9,y-15,'#fff',4);
    if(!s.running&&p.id===0) {
      box(c,145,178,110,56,20,'#fbefb4');
      text(c,'Tap here',200,207,18,'#143750');
    }
  });
  for(const b of s.splash) {
    c.globalAlpha=b.lifetime/.55;
    disc(c,b.x,b.y,reduced?24:13+(1-b.lifetime)*43,null,b.ok?'#b4ffef':'#ff7f9c',5);
  }
  c.globalAlpha=1;
  box(c,51,529,298,59,22,s.slow?'#256e83':'#1b2249','#b1beff',2);
  jelly(c,98,558,t);
  text(c,s.slow?'Slow tide  '+s.slow.toFixed(1)+'s':'Slow tide  × '+s.ink,227,558,19,'#eddbff');
}
