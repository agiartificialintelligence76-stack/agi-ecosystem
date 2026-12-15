// Fly a mail balloon. The hanging crate inherits the pendulum's velocity
// on release, then the jet stream steers it on the way down.
import { roll, box, disc, line, path, text, sky, star, clamp } from '../kit/ink.js';
export const info = {
  title: 'Cloud Freight', genre: 'Sky crane', line: 'Sling parcels from a drifting airship', tags: ['arcade', 'action'],
  goal: 'Land 3 bullseyes on one flight', hint: 'Drag to fly. Tap DROP over the rooftop.',
  steps: [['Fly', 'Drag the sky left or right. The mail swings with you.'],
    ['Deliver', 'Hit DROP to release your crate. The dashed line predicts its flight in the wind. Lead moving rooftops.'],
    ['Express', 'Spend a little fuel on a brake to steady the swing. Snag a stamp for extra fuel. Deliver ten crates before three misses.']],
  keys: [['Arrows', 'Fly'], ['B', 'Brake'], ['Space', 'Drop package']],
  touch: [['Drag sky', 'Fly'], ['Tap buttons', 'Brake or drop']],
  win: 'even the clouds left a five star review.', lose: 'i found a very confused pigeon wearing your parcel.',
  accent: '#ffe674', bg: '#11243d',
};
const ink='#172541', yellow='#ffdd5d', white='#fff8e7', coral='#ec6556';
const roof=426;
function route(s) {
  const n=s.sent, side=n%2 ? -1 : 1;
  s.mid=200+side*(52+roll(s)*53); s.amp=n<2?0:36+roll(s)*18;
  s.wind=n===0?0:Math.round((roll(s)-.5)*Math.min(280,80+n*32));
  s.phase=roll(s)*Math.PI*2; s.speed=1+n*.18;
  s.stamp={x:s.mid-side*47, y:300+roll(s)*58};
}
export function create(seed) {
  const s={seed,t:0,x:85,v:0,target:85,theta:.27,omega:0,score:0,fuel:3,hearts:3,sent:0,perfect:0,chain:0,trail:[]};
  route(s); return s;
}
const pad=(s,t)=>s.mid+s.amp*Math.sin(s.phase+t*s.speed);
function sling(s) {
  const u=Math.sin(s.theta), v=Math.cos(s.theta);
  return {x:s.x+110*u,y:147+110*v,vx:s.v+110*s.omega*v,vy:-110*s.omega*u};
}
function arc(p,t,w) {
  return {x:p.x+p.vx*t+.5*w*t*t,y:p.y+p.vy*t+360*t*t};
}
const landing=p=>(Math.sqrt(p.vy*p.vy+1440*(roof-p.y))-p.vy)/720;
export function input(s,e) {
  if (e.type==='blur'||e.type==='cancel'||e.type==='release') { s.dir=0; s.drag=false; return; }
  if (s.over || s.fall || s.wait) return;
  const press=e.type==='key', down=e.type==='down';
  if (press && e.key.startsWith('arrow')) s.dir=e.key==='arrowleft'?-1:1;
  if (down && e.y<515) s.drag=true;
  if (s.drag && (down || e.type==='move')) s.target=clamp(e.x,43,357);
  if (e.type==='up') s.drag=false;
  if ((press && e.key==='b') || (down && e.y>=515 && e.x<148)) {
    if (!s.fuel) { s.sound='error'; return; }
    s.fuel--; s.v=s.theta=s.omega=0; s.target=s.x; s.sound='power'; s.brake=s.t+.44;
  }
  if ((press && (e.key===' ' || e.key==='enter')) || (down && e.y>=515 && e.x>=148)) {
    s.fall=sling(s); s.dropTime=s.t; s.dir=0; s.drag=false; s.sound='drop'; s.trail=[];
  }
}
export function tick(s,dt) {
  if(s.over) return;
  if(s.wait) {
    if(s.t<s.wait) return;
    if(!s.hearts || s.sent===10) {
      s.over=true; s.won=s.sent===10; s.stats=[['Delivered',s.sent],['Bullseyes',s.perfect]]; return;
    }
    s.wait=0; s.fall=null; s.target=s.x; s.omega=s.v=0; s.theta=.06; s.trail=[];
    if (s.landed) route(s);
  }
  if (!s.fall) {
    if(s.dir) s.target=clamp(s.target+dt*s.dir*185,43,357);
    // A damped, accelerated anchor drives a pendulum under gravity.
    const accel=clamp((s.target-s.x)*53-12*s.v,-1200,1200);
    s.v+=accel*dt; s.x=clamp(s.x+s.v*dt,40,360);
    s.omega+=dt*(-25*Math.sin(s.theta)-accel/110*Math.cos(s.theta)-1.52*s.omega);
    s.theta=clamp(s.theta+s.omega*dt,-1,1);
    return;
  }
  const end=landing(s.fall), at=s.t-s.dropTime;
  const p=arc(s.fall,Math.min(at,end),s.wind);
  s.trail.push(p);
  if (s.stamp && Math.hypot(s.stamp.x-p.x,s.stamp.y-p.y)<32) {
    s.fuel=Math.min(s.fuel+1,5); s.sound='coin'; s.score+=75; s.stamp=null;
  }
  if(at<end) return;
  s.wait=s.t+.7; s.roofX=pad(s,s.dropTime+end);
  const error=Math.abs(p.x-s.roofX);
  s.landed=error<=44;
  if (s.landed) {
    s.sent++; s.chain++;
    if(error<14) { s.perfect++; s.sound='combo'; s.message='BULLSEYE'; }
    else { s.sound='merge'; s.message='DELIVERED'; }
    s.star=s.perfect>=3; s.score+=100+25*s.chain+(error<14?125:0);
  } else {
    s.chain=0; s.hearts--; s.sound='hurt'; s.message='MISSED';
  }
}
export function bot(s) {
  if (s.over || s.fall || s.wait) return;
  const p=sling(s), t=landing(p), aim=pad(s,s.t+t);
  input(s,{type:'down',x:aim-.5*s.wind*t*t,y:125});
  if(s.t>.75 && Math.abs(arc(p,t,s.wind).x-aim)<12) input(s,{type:'key',key:' '});
}
function cloud(c,x,y,r) {
  disc(c,x,y,r,white); disc(c,x-r,y+r*.3,r*.7,white); disc(c,x+r,y+r*.25,r*.76,white);
  box(c,x-r*1.7,y,r*3.4,r,20,white);
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#399fc9','#fff1c4');
  disc(c,314,184,53,'#ffec96');
  for(let i=0;i<7;i++) cloud(c,(i*151+t*6)%570-80,141+(i*79)%242,18+i*4);
  for(let i=0;i<12;i++) {
    const h=49+(71*i)%123;
    box(c,i*37-9,516-h,34,h,4,i%2?'#72a9be':'#91becb');
    for(let j=1;j<h/16;j++) box(c,i*37,516-h+j*13,14,7,1,'#ffe8bb');
  }
  const x=s.wait?s.roofX:pad(s,s.t);
  box(c,x-38,445,76,81,2,coral,ink,3);
  for(const i of [-1,0,1]) box(c,x+i*22-7,468,14,31,6,white,ink,3);
  box(c,x-49,446,98,13,4,ink);
  box(c,x-45,442,90,10,3,white,ink,2); box(c,x-14,442,28,9,2,yellow);
  path(c,[[x-9,421],[x,432],[x+9,421]],yellow,ink,2);
  if (s.amp) text(c,Math.cos(s.phase+s.t*s.speed)>0?'››':'‹‹',x+28,425,21,ink);
  if (s.stamp) {
    const {x:a,y:b}=s.stamp; disc(c,a,b,16,yellow,ink,2); star(c,a,b,10,coral);
  }
  const p=s.fall||sling(s), end=landing(p);
  if (!s.fall) {
    line(c,s.x,147,p.x,p.y,ink,3);
    for(let j=1;j<=13;j++) {
      const a=arc(p,end*j/13,s.wind); disc(c,a.x,a.y,2.6,ink);
    }
    const dest=arc(p,end,s.wind);
    disc(c,dest.x,dest.y,7,null,ink,2);
  } else if(!reduced) for(const dot of s.trail) disc(c,dot.x,dot.y,4,'#fffbd476');
  const a=s.fall?s.trail.at(-1)||p:p;
  box(c,a.x-19,a.y-16,38,32,4,'#ce6d38',ink,3);
  box(c,a.x-19,a.y-15,38,10,1,'#ffb159',ink,2);
  box(c,a.x-4,a.y-15,8,29,0,yellow);
  c.save(); c.translate(s.x,99); c.rotate(s.v*.00055);
  for(const side of [-1,1]) line(c,side*32,15,side*12,45,ink,3);
  box(c,-54,-35,108,66,33,coral,ink,3); box(c,-30,-34,60,64,31,white); box(c,-13,-34,26,64,13,yellow);
  line(c,-47,3,47,3,ink,2); box(c,-22,34,44,19,7,ink); disc(c,0,43,6,yellow);
  if (s.brake>s.t) star(c,0,0,30,white);
  c.restore();
  box(c,13,12,374,37,14,ink);
  text(c,'MAIL  '+s.sent+'/10',29,31,14,white,'left');
  text(c,'WIND  '+(s.wind<0?'← ':s.wind>0?'→ ':'')+Math.abs(s.wind),212,31,14,yellow);
  text(c,'♥'.repeat(s.hearts),371,31,19,'#ff8a6b','right');
  if (s.wait) {
    box(c,113,314,174,43,12,ink); text(c,s.message,200,336,19,yellow);
  }
  box(c,0,512,400,88,0,ink); box(c,12,528,125,56,16,s.fuel?white:'#788498');
  text(c,'BRAKE  '+s.fuel,75,556,17,ink);
  box(c,149,528,238,56,16,s.fall?'#a5c2cd':yellow);
  text(c,s.fall?'IN TRANSIT':'DROP',268,556,21,ink);
}
