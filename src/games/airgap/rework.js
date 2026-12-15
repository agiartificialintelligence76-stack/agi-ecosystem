// Simultaneous collisions between permanent stones and one new curling stone.
// An incoming charged stone can emit one push or pull at a distance set by
// the player. Both sides share the same table and friction.
import { box, clamp, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

const ICE = '#6bffec', FIRE = '#ff785e', GOLD = '#ffd983', BLACK = '#061e36', WHITE = '#f3ffff';
const colors = [ICE,FIRE], modes = ['GLIDE','REPEL','PULL'];
const LEFT = 27, RIGHT = 373, TOP = 87, BASE = 476, R = 16;
export const info = {
  title:'Polar League',genre:'Magnet curling',line:'Curl magnets and steal the scoring rings',tags:['arcade','puzzle'],
  hint:'Aim where you want to stop, then release',goal:'Win an end by at least five points',
  steps:[
    ['Slide to a stop','Aim at a landing spot. Release to send a stone from the bottom line. Every stone stays in play for the whole end.'],
    ['Choose your charge','Glide restores one cell. Repel and Pull spend one cell to move other stones, even your own, around your landing spot.'],
    ['Claim the ice','Four stones each. Rings score 5, 3 or 1. The highest total after three ends wins. Tied? Closest stone in the last end wins.']
  ],
  touch:[['Tap mode','Glide, Repel or Pull'],['Drag and release','Aim and slide']],
  keys:[['Arrows','Aim'],['1 / 2 / 3','Glide, Repel, Pull'],['Space','Slide']],
  win:'your fridge would be proud of those magnets.',lose:'i demand a recount. and a warmer seat.',
  accent:ICE,bg:'#03172b'
};
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function ice(s) {
  s.end++; s.turn = 0; s.side = 0; s.stones = []; s.charge = [1,1]; s.mode = 0;
  s.goal = {x:120+roll(s)*160,y:234+roll(s)*85};
  s.x = s.goal.x; s.y = s.goal.y; s.timer = 0; s.flying = 0; s.pulse = null;
  s.hint = info.hint;
}
export function create(seed) {
  const s = {seed,t:0,score:0,end:0,total:[0,0],held:{},center:0};
  ice(s); return s;
}
const points = (goal,p) => {
  const d = dist(goal,p);
  return d<=30 ? 5 : d<=68 ? 3 : d<=106 ? 1 : 0;
};
function tally(s) {
  const a = [0,0];
  for (const p of s.stones) a[p.side] += points(s.goal,p);
  return a;
}
function launch(s,x,y,mode) {
  if (s.side===0) s.hint = 'Watch the angles as the stones settle';
  const from = s.side===0 ? BASE : TOP;
  const d = Math.hypot(x-200,y-from);
  // With linear drag an unobstructed stone approaches the target asymptotically.
  s.stones.push({x:200,y:from,vx:(x-200)*3.45,vy:(y-from)*3.45,side:s.side});
  s.charge[s.side] = clamp(s.charge[s.side]+(mode ? -1 : 1),0,2);
  s.pulse = mode ? {x,y,mode,wait:d>100 ? .41 : .26,life:.4} : null;
  s.flying = .001; s.sound = 'whoosh';
}
function aim(s,x,y) {
  s.x = clamp(x,LEFT,RIGHT); s.y = clamp(y,TOP,BASE-33);
}
export function input(s,e) {
  if (e.type==='blur' || e.type==='cancel') { s.pointer=null; s.held={}; return; }
  if (e.type==='release') { delete s.held[e.key]; return; }
  if (s.over || s.flying || s.timer || s.side) return;
  let mode = -1;
  if (e.type==='down') {
    if (e.y>=510) mode = Math.floor(e.x/134);
    else { s.pointer=e.id; aim(s,e.x,e.y); }
  } else if (s.pointer===e.id && (e.type==='move' || e.type==='up')) {
    aim(s,e.x,e.y);
    if (e.type==='up') { s.pointer=null; launch(s,s.x,s.y,s.mode); }
  } else if (e.type==='key') {
    if (e.key===' ' || e.key==='enter') { s.pointer=null; launch(s,s.x,s.y,s.mode); }
    else if ('123'.includes(e.key)) mode = Number(e.key)-1;
    else if (e.key.startsWith('arrow')) s.held[e.key]=1;
  }
  if (mode>=0 && mode<3) {
    if (mode && !s.charge[0]) { s.toast='Glide to recharge'; s.sound='error'; }
    else { s.mode=mode; s.sound='tap'; }
  }
}
function physics(s,dt) {
  s.flying+=dt;
  if (s.pulse) {
    const f=s.pulse;
    if (f.wait>0) {
      f.wait-=dt;
      if (f.wait<=0) {
        for (const p of s.stones.slice(0,-1)) {
          const d=dist(p,f);
          if (d>135) continue;
          const strength = (f.mode===1 ? 368 : -300)*(1-d/155)/Math.max(1,d);
          p.vx+=(p.x-f.x)*strength; p.vy+=(p.y-f.y)*strength;
        }
        s.sound='power';
      }
    } else if ((f.life-=dt)<=0) s.pulse=null;
  }
  let speed=0;
  for (let i=0;i<s.stones.length;i++) {
    const p=s.stones[i];
    p.x+=dt*p.vx; p.y+=dt*p.vy;
    p.vx*=1-3.45*dt; p.vy*=1-3.45*dt;
    for(let j=0;j<i;j++) {
      const q=s.stones[j], d=dist(p,q);
      if (d>=2*R) continue;
      const nx=d ? (p.x-q.x)/d : 1, ny=d ? (p.y-q.y)/d : 0;
      const overlap = R-d*.5;
      p.x+=overlap*nx; p.y+=overlap*ny; q.x-=overlap*nx; q.y-=overlap*ny;
      const sep = (p.vx-q.vx)*nx+(p.vy-q.vy)*ny;
      if (sep<0) {
        const change = -.94*sep;
        p.vx+=change*nx; p.vy+=change*ny; q.vx-=change*nx; q.vy-=change*ny;
        if (change>70) s.sound='hit';
      }
    }
  }
  for (const p of s.stones) {
    if (p.x<LEFT || p.x>RIGHT) { p.vx*=-.72; p.x=clamp(p.x,LEFT,RIGHT); }
    if (p.y<TOP || p.y>BASE) { p.vy*=-.72; p.y=clamp(p.y,TOP,BASE); }
    speed=Math.max(speed,Math.hypot(p.vx,p.vy));
  }
  return (speed<11 && !s.pulse) || s.flying>3;
}
function choose(s) {
  // Simulate legal shots. Each round expands the rival's search.
  let best=-Infinity, shot;
  const count=s.side ? 1+s.end*2 : 15;
  for (let i=0;i<count;i++) {
    const a=i*2.4, r=i===0 ? 0 : (i%4+1)*17;
    const x=s.goal.x+r*Math.cos(a), y=s.goal.y+r*Math.sin(a);
    const mode=s.charge[s.side]?i%3:0;
    const f={...s,stones:s.stones.map(p=>({...p})),charge:s.charge.slice()};
    launch(f,x,y,mode);
    while (!physics(f,1/60)) { /* evaluate all collisions */ }
    const apts=tally(f), rating=apts[s.side]-apts[1-s.side]+(f.charge[s.side] ? .22:0);
    if (rating>best) { best=rating; shot={x,y,mode}; }
  }
  return shot;
}
function settle(s) {
  s.flying=0; s.turn++;
  for(const p of s.stones) { p.vx=0; p.vy=0; }
  const values=tally(s);
  if (points(s.goal,s.stones.at(-1))===5 && !s.side) { s.center++; s.sound='coin'; }
  if (s.turn===8) {
    s.total[0]+=values[0]; s.total[1]+=values[1];
    if (values[0]-values[1]>=5) s.star=true;
    s.score=s.total[0]*100+s.center*30;
    s.timer=1.65; s.sound=values[0]>=values[1] ? 'combo':'drop';
    s.hint='Scoring the end';
  } else {
    s.score=(s.total[0]+values[0])*100+s.center*30;
    s.side=1-s.side;
    if(s.side) { s.cpu=choose(s);
      // Coral learns to land closer to her predicted stop each end.
      const angle=roll(s)*Math.PI*2, radius=(4-s.end)*(9+roll(s)*8);
      s.cpu.x=clamp(s.cpu.x+Math.cos(angle)*radius,LEFT,RIGHT);
      s.cpu.y=clamp(s.cpu.y+Math.sin(angle)*radius,TOP+33,BASE);
      s.timer=.68; s.hint='Coral is lining up a shot'; }
    else {
      s.mode=0; s.x=s.goal.x; s.y=s.goal.y; s.hint=info.hint;
      s.held={};
    }
  }
}
export function tick(s,dt) {
  if(s.over) return;
  if(s.flying) {
    if(physics(s,dt)) settle(s);
  } else if(s.timer) {
    s.timer=Math.max(0,s.timer-dt);
    if (!s.timer) {
      if(s.turn<8) launch(s,s.cpu.x,s.cpu.y,s.cpu.mode);
      else if(s.end<3) ice(s);
      else {
        s.over=true;
        const closest=s.stones.reduce((a,b)=>dist(a,s.goal)<dist(b,s.goal)?a:b);
        s.won=s.total[0]>s.total[1] || (s.total[0]===s.total[1] && closest.side===0);
        s.stats=[['You',s.total[0]],['Coral',s.total[1]],['Bullseyes',s.center]];
      }
    }
  } else {
    const h=s.held;
    aim(s,s.x+dt*208*((h.arrowright||0)-(h.arrowleft||0)),s.y+dt*208*((h.arrowdown||0)-(h.arrowup||0)));
  }
}
export function bot(s) {
  if(s.flying || s.timer || s.side || s.over) return;
  if(!s.plan) {
    s.plan=choose(s); s.fireAt=s.t+.44;
    input(s,{type:'key',key:String(s.plan.mode+1)});
  }
  input(s,{type:s.t<s.fireAt?'down':'up',id:1,x:s.plan.x,y:s.plan.y});
  if(s.t>=s.fireAt) s.plan=null;
}
function stone(c,p,n) {
  const col=colors[p.side], x=p.x,y=p.y;
  disc(c,x,y+4,R,'#050f21b9');
  disc(c,x,y+2,R,BLACK,col,1);
  disc(c,x,y-2,R,col,BLACK,2);
  disc(c,x,y-2,11,p.side?'#84174d':'#076887',WHITE,1);
  text(c,n||'•',x,y-1,14,WHITE);
  line(c,x-9,y-11,x-5,y-14,WHITE,2);
}
export function draw(c,s,reduced) {
  sky(c,'#03243d','#06172b');
  box(c,9,68,382,427,35,'#12405b','#416590',3);
  c.save(); c.clip();
  for(let i=0;i<=48;i++) line(c,0,70+i*10,400,30+i*10,'#94d1fd12',1);
  for(let i=0;i<45;i++) line(c,(i*113)%400,(i*271)%500,(i*113)%400-12,(i*271)%500+26,'#d6ffff12',1);
  for(const [y,col] of [[TOP,FIRE],[BASE,ICE]]) {
    line(c,15,y,385,y,col+'99',3);
    for(let i=0;i<8;i++) line(c,i*56,y-8,i*56+13,y+9,col+'66',2);
  }
  const x=s.goal.x,y=s.goal.y;
  glow(c,x,y,179,'#4cb4d4');
  for(const [r,fill,v] of [[106,'#155379',1],[68,'#0d2c50',3],[30,'#efcc7a',5]]) {
    disc(c,x,y,r,fill,r===30 ? GOLD:'#98c9f5',2);
    text(c,String(v),x,y-(r===30?0:r-16),r===30?23:15,r===30?BLACK:WHITE);
  }
  for(let i=0;i<45;i++){
    const a=i*6.283/45+(reduced?0:s.t*.06);
    line(c,x+112*Math.cos(a),y+112*Math.sin(a),x+117*Math.cos(a),y+117*Math.sin(a),i%5===0?GOLD:'#82bada',2);
  }
  const side=s.side, col=colors[side], target=side ? s.cpu:s;
  if(!s.flying && s.turn<8) {
    const from=side ? TOP:BASE;
    c.setLineDash([5,7]); line(c,200,from,target.x,target.y,col,2); c.setLineDash([]);
    if(target.mode) disc(c,target.x,target.y,134,col+'16',col+'88',1);
    disc(c,target.x,target.y,20,null,col,2);
    stone(c,{x:200,y:from,side},null);
  }
  if(s.pulse && s.pulse.wait<=0){
    const f=s.pulse;
    disc(c,f.x,f.y,135*(f.mode===1?1-f.life/.4:f.life/.4),col+'24',col,3);
  }
  for(const p of s.stones) stone(c,p,points(s.goal,p));
  c.restore();
  const a=tally(s);
  text(c,'YOU   '+s.total[0],16,19,16,ICE,'left');
  text(c,'CORAL   '+s.total[1],384,19,16,FIRE,'right');
  text(c,'END  '+s.end+'/3',200,19,16,WHITE);
  text(c,'On ice  '+a[0],16,45,14,WHITE,'left');
  text(c,'On ice  '+a[1],384,45,14,WHITE,'right');
  text(c,'THROW  '+Math.min(8,s.turn+1)+'/8',200,45,13,col);
  modes.forEach((name,i)=>{
    const on=!s.side && s.mode===i, x=9+i*129;
    box(c,x,513,122,56,10,on?ICE:'#1c3c51',ICE+'88',1.3);
    text(c,name,x+61,532,15,on?BLACK:WHITE);
    text(c,i?'-1 cell':'+1 cell',x+61,551,13,on?BLACK:'#bdcfde');
  });
  text(c,'CELLS  '+s.charge[0]+'/2',198,586,13,ICE);
  if(s.turn===8){
    box(c,55,237,290,77,15,BLACK,GOLD,2);
    text(c,'END '+s.end,200,260,14,GOLD); text(c,'You '+a[0]+'    /    Coral '+a[1],200,290,22,WHITE);
  }
}
