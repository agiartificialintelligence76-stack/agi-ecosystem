// Flywheel. Retract the chain to change both the orbit and its angular speed.
import { sky, text, box, disc, glow, star, line, path, roll, clamp } from '../kit/ink.js';

export const info = {
  title:'Flywheel', genre:'Orbital arcade', line:'Reel in the chain and break the locks', tags:['arcade','action'],
  goal:'Break 8 locks without hitting a red spike', hint:'Hold to reel in. Let go to swing out.',
  steps:[
    ['Swing', 'The chained block moves clockwise. Hold to pull it in and spin faster. Release to reach the outer track.'],
    ['Break the locks', 'Hit yellow locks with your block. Red spikes cost one of four shields. The chain itself is safe.'],
    ['Open the vault', 'Clear five seals in three laps each. Catch a whole ring on the first pass for a bonus.'],
  ],
  touch:[['Hold anywhere','Reel in']], keys:[['Space or ↑','Reel in']],
  win:'i knew those five locks looked flimsy.', lose:'the hinges were right there the whole time.',
  accent:'#ffda7e',bg:'#110f1b',
};
const tau=2*Math.PI;
const X=200,Y=300,inner=96,outer=163;
const point=(a,r)=>[X+Math.sin(a)*r,Y-Math.cos(a)*r];
function setup(s) {
  const count=4+s.level;
  s.bolts=[];
  s.angle=0;
  s.radius=outer;
  s.intro=.65;
  let r=outer;
  for(let i=0;i<count;i++) {
    if(i && (i===1 || roll(s)<.52)) r=inner+outer-r;
    const a=(i+1)*tau/(count+1);
    s.bolts.push({a,r,spike:false});
    if(i>0 && (s.level>=3 || roll(s)<.45)) s.bolts.push({a,r:inner+outer-r,spike:true});
  }
}
export function create(seed) {
  const s={seed,t:0,score:0,level:1,hp:4,streak:0,best:0,bursts:[],cleared:0,ready:false,held:false};
  setup(s);
  return s;
}
export function input(s,e) {
  if (s.over) return;
  if(e.type==='down' || e.type==='key' && [' ','arrowup','enter'].includes(e.key)) {
    s.ready=true;
    s.held=true;
    s.sound='tap';
  }
  if(['up','blur','cancel'].includes(e.type) || e.type==='release' && [' ','arrowup','enter'].includes(e.key)) s.held=false;
}
function done(s,won) {
  s.over=true; s.won=won;
  s.stats=[['Locks',s.cleared],['Best streak',s.best]];
}
export function tick(s,dt) {
  s.bursts=s.bursts.filter(b=>(b.life-=dt)>0);
  if(!s.ready || s.over) return;
  if (s.intro>0) { s.intro-=dt; return; }
  const speed=(1.03+s.level*.14)*(outer/s.radius)**.85;
  s.radius=clamp(s.radius+(s.held?-1:1)*dt*490,inner,outer);
  const previous=s.angle;
  s.angle+=dt*speed;
  for(const b of s.bolts) {
    if (b.done) continue;
    // Sample the contact at the instant the block crosses the spoke.
    const crossing = b.a + Math.floor((s.angle-b.a)/tau)*tau;
    if (previous>=crossing || Math.abs(s.radius-b.r)>26) continue;
    b.done=true;
    s.bursts.push({x:point(b.a,b.r)[0],y:point(b.a,b.r)[1],life:.55,bad:b.spike});
    if (b.spike) {
      s.sound='hurt'; s.hp--; s.streak=0;
      if(s.hp<=0) return done(s,false);
    } else {
      s.streak++;
      s.best=Math.max(s.streak,s.best);
      if (s.streak>=8) s.star=true;
      s.score+=50+10*Math.min(s.streak,10);
      s.cleared++;
      s.sound='coin'; s.pitch=.7+.07*Math.min(12,s.streak);
    }
  }
  if(!s.bolts.some(b=>!b.spike && !b.done)) {
    if(s.angle<tau) { s.score+=300; s.toast='One orbit  +300'; }
    if (s.level===5) { s.score+=200*s.hp; done(s,true); }
    else { s.level++; s.sound='levelup'; setup(s); }
  } else if(s.angle >= tau*3) done(s,false);
}
export function bot(s) {
  if (!s.ready) { input(s,{type:'down'}); input(s,{type:'up'}); }
  const next=s.bolts.find(b=>!b.done&&!b.spike&&b.a>s.angle);
  if (next && s.held!==(next.r===inner) && next.a-s.angle<.55) input(s,{type:s.held?'up':'down'});
}
function lock(c,b) {
  c.save(); c.translate(...point(b.a,b.r));
  if(b.spike) {
    c.rotate(b.a);
    star(c,0,0,23,'#ff4364',8);
    disc(c,0,0,10,'#700f30');
    line(c,-4,-4,4,4,'#ffded7',3); line(c,4,-4,-4,4,'#ffded7',3);
  } else {
    glow(c,0,0,35,'#f69d2c');
    disc(c,0,-5,10,null,'#42212d',8);
    disc(c,0,-5,10,null,'#ffed95',4);
    box(c,-15,-6,30,23,6,'#ea8528','#362136',2);
    box(c,-14,-6,28,18,6,'#ffdc66');
    disc(c,0,1,4,'#5a2836');
    line(c,0,2,0,7,'#5a2836',3);
  }
  c.restore();
}
export function draw(c,s,reduced) {
  sky(c,'#29233b','#100f22');
  const t=reduced?0:s.t;
  for(let i=0;i<12;i++) {
    line(c,0,i*55,400,i*55,'#bdbbfc08',2);
    disc(c,15,i*55+27,3,'#827490');
    disc(c,385,i*55+27,3,'#827490');
  }
  box(c,27,22,346,52,14,'#191529','#43415c',2);
  text(c,'SEAL  '+s.level+' / 5',46,48,18,'#fff6db','left');
  for(let i=0;i<4;i++) {
    const a=241+i*31;
    path(c,[[a,39],[a+11,36],[a+22,39],[a+21,52],[a+11,61],[a+1,52]],i<s.hp?'#6deeeb':'#49334a','#130e27',2);
  }
  disc(c,X,Y,192,'#110d20','#564968',3);
  for(let i=0;i<80;i++) {
    const a=i*tau/80;
    line(c,...point(a,i%5?182:177),...point(a,188),'#635269',i%5?2:5);
  }
  for(const r of [inner,outer]) {
    disc(c,X,Y,r,null,'#2e293e',36);
    disc(c,X,Y,r,null,'#8a789951',3);
    for(let i=0;i<16;i++) {
      const a=i*tau/16+t*.14;
      path(c,[point(a,r-5),point(a+.035,r),point(a,r+5)],null,'#c9aec94f',2);
    }
  }
  for(const b of s.bolts) if(!b.done) lock(c,b);
  c.save(); c.translate(X,Y); c.rotate(s.angle);
  for(let i=53;i<s.radius;i+=15) box(c,-5,-i-19,10,21,6,null,'#a0aacc',3);
  box(c,-16,-s.radius-16,32,32,7,'#22d8da','#c4ffef',4);
  box(c,-9,-s.radius-9,18,18,4,'#12455b');
  path(c,[[-4,-s.radius-6],[5,-s.radius],[-4,-s.radius+6]],null,'#acfff0',3);
  c.restore();
  disc(c,X,Y,55,'#201834','#c3884e',5);
  disc(c,X,Y,48,null,'#6c4e56',2);
  text(c,s.streak+'×',X,Y-11,28,'#ffe48f');
  text(c,'LAP '+Math.min(3,1+Math.floor(s.angle/tau))+'/3',X,Y+15,13,'#ddd3ec');
  for(const b of s.bursts) {
    c.globalAlpha=b.life/.55;
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      const r=reduced?18:10+(.55-b.life)*85;
      star(c,b.x+Math.sin(a)*r,b.y+Math.cos(a)*r,6,b.bad?'#ff8c9b':'#ffe382',4);
    }
  }
  c.globalAlpha=1;
  box(c,42,519,316,59,16,s.held?'#76efeb':'#ffce71','#1b152b',3);
  text(c,!s.ready?'Tap to start the wheel':s.held?'Release to swing wide':'Hold to reel in',200,549,19,'#20152c');
}
