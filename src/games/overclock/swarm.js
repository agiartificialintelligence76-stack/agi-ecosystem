import { addPoints } from './rules.js';
import { MID } from './table.js';

export const BUGS = [
  {name:'ORPHAN', hp:3, tone:'#ff8735', accent:'#ffea82'},
  {name:'DEADLOCK', hp:5, tone:'#32f8cc', accent:'#eeff9b'},
  {name:'OVERFLOW', hp:7, tone:'#ff4986', accent:'#ffea9b'},
];

export function invade(S) {
  S.swarm = {
    stage:0,hp:BUGS[0].hp,x:MID,y:595,clock:0,blink:0,wait:0,
    slots:[],salvo:0,next:2.2,parries:0,hits:0,pulse:0,bridge:0,perfect:false,
  };
}

function signal(S,type,x,y) { S.ev.push({type,t:S.t,x,y}); }

function impact(S, power, parry) {
  const g=S.swarm;
  if (g.wait>0 || !g.hp) return;
  g.hp=Math.max(0,g.hp-power);
  g.blink=.15;
  addPoints(S.R,g.hp ? (parry?45000:25000) : 150000*(1+g.stage),'bug',[g.x,g.y]);
  if (parry) g.parries++;
  else g.hits++;
  signal(S,g.hp?'wound':'clear',g.x,g.y);
  if (!g.hp) {
    g.wait=1.12;
    g.slots.length=0;
    if (g.stage===BUGS.length-1) g.perfect=true;
  }
}

// A split-second dual flip steers a falling ball up the centre.
// Single flips return the matching beam as it crosses the copper traces.
export function pulse(S, g, live) {
  if (g.pulse>0 || !(S.input.pulse || (S.input.left && S.input.right))) return;
  const ball=live.find(b=>b.live && b.x>112 && b.x<466 && b.y>g.y+65 && b.y<1060);
  if (!ball) return;
  const dx=g.x-ball.x, dy=g.y-ball.y, len=Math.hypot(dx,dy);
  ball.vx=dx*1790/len;
  ball.vy=dy*1790/len;
  ball.bolt=.36;
  g.pulse=4;
  signal(S,'surge',ball.x,ball.y);
}

export function attack(S,dt,live) {
  const g=S.swarm;
  if (g.wait>0) {
    g.wait=Math.max(0,g.wait-dt);
    if (g.wait===0 && !g.perfect) {
      g.hp=BUGS[++g.stage].hp;
      g.next=1.2; g.pulse=0;
    }
    return;
  }
  if (g.perfect || S.R.tilted || S.phase==='bonus') return;
  g.clock+=dt;
  g.blink=Math.max(0,g.blink-dt);
  g.pulse=Math.max(0,g.pulse-dt);
  const phase=g.clock*(1.16+.22*g.stage);
  g.x=MID+(79+13*g.stage)*Math.sin(phase);
  g.y=595+(22+15*g.stage)*Math.cos(phase*1.72);
  if (S.phase!=='play') { g.slots.length=0; return; }
  pulse(S,g,live);
  for (const b of live) {
    if(!b.live) continue;
    b.bolt=Math.max(0,(b.bolt||0)-dt);
    if (g.blink>0) continue;
    const dx=b.x-g.x,dy=b.y-g.y;
    const d=Math.hypot(dx,dy);
    if (d>56) continue;
    const nx=d>0?dx/d:0, ny=d>0?dy/d:1;
    b.x=g.x+nx*57; b.y=g.y+ny*57;
    const v=Math.max(710,Math.min(1240,Math.hypot(b.vx,b.vy)*.95));
    b.vx=nx*v; b.vy=ny*v;
    impact(S,b.bolt>0?2:1,false);
    b.bolt=0;
    if (g.wait) return;
  }
  g.next-=dt;
  if (g.next<=0) {
    const side=(++g.salvo + (S.seed>>>0))%2?1:-1;
    g.slots.push({x:g.x,y:g.y,side,back:false});
    if (g.stage===2 && g.salvo%3===0) g.slots.push({x:g.x,y:g.y,side:-side,back:false});
    g.next=(g.stage===1 && g.salvo%2 ? .78 : 2.75-g.stage*.31);
  }
  for (let i=g.slots.length-1;i>=0;i--) {
    const shot=g.slots[i];
    if (shot.back) {
      shot.y-=dt*925;
      shot.x+=(g.x-shot.x)*Math.min(1,dt*12);
      if (shot.y<g.y+38) {
        g.slots.splice(i,1);
        impact(S,1,true);
        if (g.wait) return;
      }
      continue;
    }
    const ax=MID+shot.side*78;
    shot.x+=(ax-shot.x)*Math.min(1,dt*6);
    shot.y+=dt*(258+g.stage*54);
    const key=shot.side<0?'left':'right';
    if (shot.y>=866 && shot.y<992 && S.input[key] && !S.prev[key]) {
      shot.back=true;
      signal(S,'parry',shot.x,shot.y);
    } else if (shot.y>=992) {
      g.slots.splice(i,1);
      g.pulse=Math.min(4,g.pulse+.8);
      signal(S,'short',shot.x,shot.y);
    }
  }
}
