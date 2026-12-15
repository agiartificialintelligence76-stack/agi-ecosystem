// Run four desktop windows against a single, shared heat budget.
// Work and deadlines keep their fractions when a window is suspended.
import { roll, clamp, box, path, disc, line, sky, text, star } from '../kit/ink.js';
export const info = {
  title:'Pup OS', genre:'Multitasking', line:'Juggle four windows on a melting laptop', tags:['arcade','chill'],
  goal:'Finish 10 jobs before the first timeout', hint:'Tap windows to run or pause their jobs',
  steps:[['Run a window','Tap to start its green bar. The first tap starts all deadlines. Complete 24 jobs.'],
    ['Share memory','Keep the running total at 6 or below to cool the laptop. Overload buys speed but risks a two-second freeze.'],
    ['Puppy fan','Cool instantly and double speed for 3 seconds. Earn another fan every six jobs. Three missed deadlines end the shift.']],
  keys:[['1 – 4','Run or suspend a job'],['Space','Turn on the fan']],
  touch:[['Tap windows','Run or pause'],['Tap fan','Cool and speed up']],
  accent:'#b1ffb0',bg:'#1d2341',win:'all files saved. the fan is now airborne.',lose:'your laptop just tried to toast a bagel.',
};
const ink='#1d2341', navy='#34385c', white='#fff7e1', mint='#9af8ba', pink='#ff8b96', gold='#ffd45e';
const jobs=['Cat reel','Hot pizza','Moon FM','Pup mail'];
function deal(s,i) {
  const kind=s.dealt%4;
  const ram=2+Math.floor(roll(s)*3);
  const duration=2+ram*.53+roll(s)*.8;
  const limit=duration+6.6-Math.min(4,s.saved*.19)+roll(s)*2.4;
  s.dealt++;
  s.tabs[i]={ram,kind,duration,limit,remaining:limit,work:0,on:false};
}
export function create(seed) {
  const s={seed,t:0,score:0,saved:0,missed:0,heat:0,fans:1,fan:0,stuck:0,tabs:[],dealt:0,started:false};
  for(let j=0;j<4;j++) deal(s,j);
  return s;
}
const ram=s=>s.tabs.reduce((v,p)=>v+(p.on?p.ram:0),0);
export function input(s,e) {
  if(s.over || (e.type!=='key' && e.type!=='down')) return;
  let i=-1;
  if(e.type==='key') i=['1','2','3','4',' '].indexOf(e.key);
  else if(e.y>=510) i=4;
  else if(e.y>=109 && e.y<490) i=(e.x<200?0:1)+(e.y<299?0:2);
  if(i===4 && s.fan===0 && s.fans && s.started) {
    s.fan=3; s.fans--; s.heat=0; s.stuck=0; s.sound='power'; return;
  }
  if(i>=0 && i<4 && !s.tabs[i].done && !s.stuck) {
    const a=s.tabs[i]; s.started=true; a.on=!a.on; s.sound=a.on?'tap':'back';
  }
}
export function tick(s,dt) {
  if(!s.started || s.over) return;
  s.stuck=Math.max(0,s.stuck-dt); s.fan=Math.max(0,s.fan-dt);
  if(!s.stuck) {
    const load=ram(s);
    s.heat=clamp(s.heat+dt*(s.fan?-100:load>6?(load-6)*11:-21),0,100);
    if(s.heat===100) {
      s.stuck=2; s.heat=0; s.sound='hurt';
      for(const p of s.tabs) p.on=false;
    }
  }
  for(let i=0;i<4;i++) {
    const p=s.tabs[i];
    if(p.done) {
      if(s.t>p.done && s.dealt-s.missed<24) deal(s,i);
      continue;
    }
    p.remaining-=dt;
    if(p.on) p.work+=dt*(s.fan?2:1);
    if(p.work>=p.duration || p.remaining<=0) {
      p.done=s.t+.58; p.on=false;
      if(p.work>=p.duration) {
        p.success=true; s.saved++; s.score+=80+p.ram*10+Math.max(0,Math.round(p.remaining*10));
        if(s.saved===10 && !s.missed) s.star=true;
        if(s.saved%6===0) s.fans++;
        s.sound='coin';
      } else { s.missed++; s.sound='hurt'; }
      if(s.saved===24 || s.missed===3) {
        s.over=true; s.won=s.saved===24; s.stats=[['Files saved',s.saved],['Timeouts',s.missed]];
        return;
      }
    }
  }
  s.hint=s.stuck?'Frozen! Use the fan to recover':ram(s)>6?'Overload! Pause a job or use the fan.':info.hint;
}
export function bot(s) {
  if(s.over || s.t<(s.next||.35)) return;
  s.next=s.t+.28;
  const press=i=>input(s,{type:'key',key:i===4?' ':String(i+1)});
  if(s.fans && (s.heat>48 || s.stuck)) { press(4); return; }
  const order=[0,1,2,3].filter(i=>!s.tabs[i].done).sort((a,b)=>{
    const x=s.tabs[a], y=s.tabs[b];
    return x.remaining+x.work-x.duration-y.remaining-y.work+y.duration;
  });
  if(!s.fan && !s.fans && s.heat>62 && ram(s)>6) {
    press(order.reverse().find(i=>s.tabs[i].on)); return;
  }
  const i=order.find(i=>!s.tabs[i].on);
  if(i!=null && (s.fans || s.fan>.4 || s.heat<24 || ram(s)+s.tabs[i].ram<=6)) press(i);
}
function mascot(c,x,y,kind,t) {
  c.save(); c.translate(x,y+2*Math.sin(5*t));
  if(kind===0 || kind===3) {
    const col=kind===0?'#ffb974':'#d99054';
    for(const d of [-1,1]) {
      if(!kind) path(c,[[d*8,-15],[d*23,-28],[d*24,-4]],col,ink,2.5);
      else box(c,d*23-10,-19,20,36,10,'#a0583f',ink,2.5);
    }
    box(c,-26,-18,52,41,18,col,ink,2.5);
    disc(c,0,11,12,white);
    for(const d of [-1,1]) {
      disc(c,d*11,-1,3,ink);
      line(c,d*13,8,d*18,8,pink,3);
    }
    disc(c,0,6,4,ink);
    path(c,[[-5,11],[0,15],[5,11]],null,ink,2);
  } else if(kind===1) {
    c.rotate(-.28); path(c,[[-24,-18],[23,-18],[0,26]],gold,ink,2.5);
    box(c,-29,-24,58,12,6,'#f9974d',ink,2.5);
    for(const [a,b] of [[-9,-5],[10,-4],[0,10]]) disc(c,a,b,5,'#e44d4a');
  } else {
    disc(c,0,0,21,gold,ink,3); disc(c,9,-7,17,navy);
    star(c,19,-9,13,white); star(c,-22,12,7,white);
  }
  c.restore();
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#7c9ddb','#ceb1ee');
  for(let i=0;i<12;i++) {
    const x=(i*97+t*12)%520-60, y=81+i*35;
    box(c,x,y,68,11,0,'#e5eafb'); box(c,x+12,y-10,38,12,0,'#e5eafb');
  }
  box(c,10,10,380,91,14,ink);
  text(c,'SAVED   '+s.saved+' / 24',24,31,15,mint,'left');
  text(c,'TIMEOUTS   '+s.missed+' / 3',375,31,15,pink,'right');
  const memory=ram(s);
  text(c,'RAM  '+memory+' / 6',24,61,16,memory>6?pink:white,'left');
  text(c,'HEAT   '+Math.round(s.heat)+'%',375,61,16,s.heat>65?pink:white,'right');
  for(let j=0;j<6;j++) box(c,24+26*j,78,22,10,2,j<memory?(memory>6?pink:mint):navy);
  box(c,219,78,156,10,3,navy); box(c,219,78,s.heat*1.56,10,3,s.heat>65?pink:gold);
  for(let i=0;i<4;i++) {
    const p=s.tabs[i], a=11+(i%2)*194, b=114+(i>>1)*190;
    const label=p.done?(p.success?'SAVED':'LOST'):p.on?'RUNNING':'PAUSED';
    const accent=p.done?(p.success?mint:pink):p.on?mint:white;
    box(c,a+2,b+5,181,176,12,ink);
    box(c,a,b,181,176,12,accent,ink,3);
    text(c,(i+1)+'   '+jobs[p.kind],a+11,b+17,15,ink,'left');
    box(c,a+124,b+6,46,22,5,ink); text(c,p.ram+' GB',a+147,b+17,13,white);
    box(c,a+8,b+34,165,102,8,navy);
    mascot(c,a+88,b+67,p.kind,p.on?t:0);
    if(p.on) for (let k=0;k<6;k++) star(c,a+27+((k*71)%126),b+50+(k*19)%43,4+2*Math.sin(t*7+k),white,4);
    box(c,a+19,b+112,142,13,4,ink);
    box(c,a+19,b+112,142*clamp(p.work/p.duration,0,1),13,4,mint);
    text(c,label,a+13,b+154,14,ink,'left');
    if(!p.done) {
      const danger=p.remaining<3;
      box(c,a+106,b+142,65,25,6,danger?pink:ink);
      text(c,Math.ceil(p.remaining)+'s',a+138,b+154,15,danger?ink:white);
    }
  }
  box(c,12,508,376,77,20,ink);
  c.save(); c.translate(54,546); c.rotate(t*(s.fan?12:2));
  for(let j=0;j<4;j++) { c.rotate(Math.PI/2); box(c,-5,-26,17,27,8,mint); }
  disc(c,0,0,7,white,ink,2); c.restore();
  text(c,s.fan?'TURBO  '+s.fan.toFixed(1)+'s':'PUP FAN   ×'+s.fans,96,535,19,mint,'left');
  text(c,'Cool down  +  double speed',96,560,15,white,'left');
  if(s.stuck) {
    box(c,29,249,342,86,15,ink,pink,3); text(c,'SYSTEM FROZEN',200,279,21,pink);
    text(c,'Restarting in '+s.stuck.toFixed(1)+'s',200,306,16,white);
  }
}
