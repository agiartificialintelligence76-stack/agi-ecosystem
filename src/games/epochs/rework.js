// Perch on one era while sliding its neighbors along a shared timeline.
// Once a leap starts, the timeline locks until the courier lands.
import {sky,box,text,disc,line,path,star,glow,roll,clamp} from '../kit/ink.js';

export const info = {
  title:'Borrowed Time', genre:'Time travel', line:'Scrub time to land on drifting islands', tags:['arcade','puzzle'],
  goal:'Land 3 jumps dead centre', hint:'Slide time, then leap when the beam is mint',
  steps:[
    ['Move time', 'Slide across the sky or hold an arrow to move every island through time. The courier stays on the current island.'],
    ['Make the leap', 'Line up the island above with the courier. Jump when the beam turns mint. The timeline holds still when you let go.'],
    ['Save sand', 'Time in either direction costs sand. Gold centre landings refill it. Cross all 15 islands before your third fall.'],
  ],
  keys:[['← →','Scrub time'],['Space','Jump']],touch:[['Slide','Move time'],['Tap Leap','Jump']],
  win:'we are officially early for the end of time.',lose:'i put a trampoline down there. last century.',
  bg:'#191933',accent:'#ffe89c',
};
const eras=['Sunken forest','Brass city','Last sunrise'];
const stage=s=>Math.min(2,Math.floor(s.index/5));
const x=(s,i)=>200+s.islands[i].a*Math.sin(s.clock*s.islands[i].f+s.islands[i].p);
const width=i=>Math.max(29,53-i*1.65);
const gap=s=>x(s,s.index+1)-(s.flight?s.flight.x:x(s,s.index));
export function create(seed) {
  const s={seed,t:0,score:0,sand:26,hp:3,clock:0,index:0,perfect:0,keys:{},islands:[],scroll:0};
  for(let i=0;i<=15;i++) {
    // A new island crosses the whole middle of the screen. Every adjacent pair
    // uses a different frequency, so no generated pair can be phase locked.
    s.islands.push({a:i===0?0:83+roll(s)*49, f:1+(i%2)*.7, p:i===1?-1.14:(i%2?0:Math.PI)+roll(s)*1.4-.7});
  }
  return s;
}
function scrub(s,delta) {
  if(s.flight || s.scroll>0 || s.over) return;
  const before=gap(s);
  s.clock+=delta;
  s.sand=Math.max(0,s.sand-Math.abs(delta));
  const r=width(s.index+1);
  if(Math.abs(before)>r && Math.abs(gap(s))<=r) s.sound='tick';
  if(!s.sand) finish(s,false);
}
function finish(s,won) {
  s.over=true;s.won=won;
  if(won) s.score+=Math.round(s.sand*20);
  s.stats=[['Islands',s.index],['Centres',s.perfect]];
}
export function input(s,e) {
  if (s.over) return;
  if (e.type==='blur'||e.type==='cancel') { s.keys={}; s.drag=null; return; }
  if (e.type==='release') delete s.keys[e.key];
  if(e.type==='down' && e.y>=506 && e.x>=124 && e.x<=276 ||
      e.type==='key' && (e.key===' ' || e.key==='enter')) {
    if(!s.flight && !s.scroll) {
      s.flight={x:x(s,s.index),age:0}; s.sound='whoosh';
    }
    return;
  }
  if(e.type==='key' && ['arrowleft','arrowright'].includes(e.key)) s.keys[e.key]=true;
  if(e.type==='down' && e.y>=506) s.drag={id:e.id,dir:e.x<124?-1:1};
  else if(e.type==='down') s.drag={id:e.id,x:e.x};
  if(s.drag && s.drag.id===e.id) {
    if(e.type==='move' && !s.drag.dir) { scrub(s,(e.x-s.drag.x)/91); s.drag.x=e.x; }
    if(e.type==='up') s.drag=null;
  }
}
export function tick(s,dt) {
  if(s.over) return;
  s.scroll=Math.max(0,s.scroll-dt*3);
  const direction=s.drag?.dir || Number(!!s.keys.arrowright)-Number(!!s.keys.arrowleft);
  if(direction) scrub(s,direction*dt*1.42);
  if (!s.flight || (s.flight.age+=dt)<.36) return;
  const d=Math.abs(gap(s));
  s.flight=null;
  if(d>width(s.index+1)) {
    s.hp--; s.sound='hurt'; s.toast='Outside the beam';
    if(!s.hp) finish(s,false);
    return;
  }
  s.index++; s.scroll=1; s.score+=100+s.index*10;
  if (d<12) {
    s.perfect++;s.score+=130; s.sand=Math.min(26,s.sand+1.4);
    s.sound='coin';s.reward=s.t;
    if(s.perfect>=3) s.star=true;
  } else s.sound='bounce';
  if(s.index===15) finish(s,true);
}
export function bot(s) {
  if(s.flight || s.scroll || s.t<.17) return;
  if(Math.abs(gap(s))<8) {
    input(s,{type:'up',id:0});
    input(s,{type:'key',key:' '});
    return;
  }
  if(!s.drag) {
    let dir=1;
    for(let i=1;i<=160;i++) {
      const k=i*.035;
      if(Math.abs(gap({...s,clock:s.clock+k}))<9) break;
      if(Math.abs(gap({...s,clock:s.clock-k}))<9) { dir=-1; break; }
    }
    input(s,{type:'down',x:200+dir*130,y:550,id:0});
  }
}
function island(c,X,Y,r,i,current,era) {
  const cap=['#a9eeaa','#ffcc85','#c1f9ff'][era];
  c.save(); c.translate(X,Y);
  path(c,[[-r,1],[-r*.65,28],[-8,35],[0,48],[r*.74,27],[r,0]],'#442343','#321d3d',2);
  path(c,[[-r,1],[-r*.65,28],[-8,35],[8,8]],'#985064');
  for(let j=-1;j<=1;j++) disc(c,j*12,16,4,'#2a2642','#f2b883',1);
  box(c,-r,-4,2*r,13,5,current?'#fff8bb':cap,'#351f35',2);
  if(!current) {
    box(c,-12,-4,24,10,3,'#ffe77f','#51293d',1);
    text(c,i,0,30,13,'#fff3ce');
  }
  if(i===15) {
    line(c,0,-4,0,-42,'#462238',4);
    path(c,[[0,-42],[26,-35],[0,-23]],'#ff7676');
  }
  c.restore();
}
export function draw(c,s,reduced) {
  const era=stage(s), t=reduced?0:s.t;
  sky(c,['#146271','#623657','#282f72'][era],['#ffdfac','#ff9c5a','#82d8ed'][era]);
  glow(c,300,161,123,'#ffdaa2');
  disc(c,300,161,42,'#ffecb6');
  for(let i=0;i<13;i++) {
    const u=i*34, y=350+Math.sin(i*3.7)*81;
    if(era===0) {
      line(c,u,y,u,512,'#28595c6b',13);
      for(let j=0;j<3;j++) disc(c,u,y-j*32,37-j*6,'#365f635c');
    } else if(era===1) {
      box(c,u,y-40,30,300,4,'#51283e72');
      for(let j=0;j<9;j++) box(c,u+9,y+j*21-32,11,8,1,'#ffe89b80');
    } else path(c,[[u-90,510],[u,y-78],[u+99,510]],'#2e4d8266');
  }
  for(let i=0;i<27;i++) star(c,(i*137)%400,70+(i*71)%400+4*Math.sin(t+i),2+i%4,'#fffbc493',4);
  const scroll=s.scroll**2;
  const Y=403-100*scroll;
  c.save();
  c.beginPath(); c.rect(0,59,400,393); c.clip();
  for(let i=Math.max(0,s.index-1);i<=Math.min(15,s.index+3);i++) {
    island(c,x(s,i),Y+(s.index-i)*100,width(i),i,i===s.index,era);
  }
  c.restore();
  const X=x(s,s.index),d=s.index===15?0:Math.abs(gap(s));
  const col=d<12?'#ffda6e':d<=width(s.index+1)?'#84ffd8':'#ffe4e4';
  if(s.index<15 && !s.scroll) {
    line(c,X,Y-38,X,Y-116,'#341e41a0',8);
    line(c,X,Y-42,X,Y-116,col,4);
    path(c,[[X-8,Y-114],[X,Y-123],[X+8,Y-114]],null,col,5);
  }
  const k=s.flight?s.flight.age/.36:0;
  const v=Y-20-100*k-37*Math.sin(k*Math.PI);
  c.save();c.translate(s.flight?.x??X,v);
  path(c,[[-4,-6],[-31,-1],[-38,-11],[-29,-12],[-9,-16]],'#ff615b','#5e2940',2);
  box(c,-11,-12,22,28,8,'#ffad6d','#3f2542',3);
  disc(c,0,-18,17,'#fff2bd','#432942',3);
  box(c,-9,-24,24,13,7,'#36253c');
  for(let i=0;i<2;i++) disc(c,-2+9*i,-18,2,'#ffeca8');
  c.restore();
  if(s.t-s.reward<.75) {
    const tx=clamp(X,66,334);
    box(c,tx-60,Y-88,120,28,10,'#281936');
    text(c,'Centre +130',tx,Y-74,16,'#ffeaba');
  }
  box(c,8,8,384,60,16,'#17152dea');
  text(c,eras[era],22,28,17,'#fff2c7','left');
  text(c,s.index+' / 15',219,28,16,'#fff');
  for(let i=0;i<3;i++) star(c,299+i*28,28,11,i<s.hp?'#ffa086':'#4a3552');
  box(c,22,46,356,9,5,'#605173');
  box(c,22,46,356*s.sand/26,9,5,'#ffd885');
  box(c,0,452,400,148,0,'#19142ddd');
  for(let i=0;i<=32;i++) {
    const a=((i*14-s.clock*91)%448+448)%448-24;
    line(c,a,464,a,i%4?474:483,'#dcaf89',2);
  }
  path(c,[[188,492],[200,470],[212,492]],'#ffe7a0');
  for(const [x,w,word] of [[13,100,'◀ Past'],[124,152,'Leap'],[287,100,'Future ▶']]) {
    box(c,x,510,w,68,16,x===124?col:'#433457','#ffe8b7',2);
    text(c,word,x+w/2,544,18,x===124?'#332243':'#ffe9c3');
  }
}
