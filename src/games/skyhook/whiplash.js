// The tether starts on the rim of one planet and terminates in the next
// planet's mail slot. A second grab freezes the current tangent as a new
// origin. The aiming ribbon and the pilot integrate exactly the same curve.
import { createRun, stop, HZ, DAILY } from './rules.js';

export const SPAN = 402, SPEED = 202, RIM = 68;
const limit = n => Math.max(-1.55,Math.min(1.55,n));
const world = (seed,id) => {
  const p = stop(seed,id);
  return { ...p, x: id*SPAN, radius: 44 + p.radius % 9, y:p.y*.76 };
};
function chart(s) {
  s.anchor = world(s.seed,s.delivered);
  s.goal = world(s.seed,s.delivered+1);
  const from = { x:s.anchor.x+RIM,y:s.anchor.y };
  const dest = { x:s.goal.x-RIM,y:s.goal.y };
  const drift = s.goal.spin*(45+Math.abs(s.anchor.offset)*.65);
  const side = (s.goal.kind%2 ? -1 : 1);
  const arch = s.delivered<2 ? 0 : side*(45+Math.abs(s.goal.offset)*.68);
  const parcel = {x:(from.x+dest.x)*.5,y:(from.y+dest.y)*.5-drift/4+arch};
  const rock = s.delivered<2 ? null : {x:parcel.x+13,y:parcel.y-arch*1.3,r:15+Math.min(13,s.delivered)};
  Object.assign(s,{from,dest,parcel,rock,drift,phase:'ready',aiming:false,p:{...from},base:from,
    bank:false,grabbed:false,clock:0,trail:[],slope:0,elapsed:0});
}
export function startRoute(options) {
  const s=createRun(options);
  s.express=true;
  chart(s);
  return s;
}
export function atX(s,x,angle=s.slope) {
  const u=x-s.base.x;
  return s.base.y+angle*u+s.drift*(u/(SPAN-2*RIM))**2;
}
function toPoint(s,p) { return limit((p.y-atX(s,p.x,0))/(p.x-s.base.x)); }
export function point(s,p) {
  if (!s.aiming) return;
  s.slope = toPoint(s,{x: Math.max(s.base.x+35,p.x), y:p.y});
}
export function aimBank(s) {
  if (s.aiming || (s.phase !== 'ready' && (s.phase !== 'flight'||s.bank)))return false;
  if (s.phase==='flight') {
    s.base = {...s.p};
    s.bank=true;
  }
  s.aiming=true;
  return true;
}
export function launchBank(s) {
  if (!s.aiming) return;
  s.aiming=false;s.phase='flight';
  return true;
}
export function nudge(s,dir) {
  if(!s.aiming&&!aimBank(s))return;
  s.slope=limit(s.slope+dir*.038);
}
export const radius = s => Math.max(21,41-1.45*s.delivered);
const danger = (s,x,y) => s.rock && Math.hypot(x-s.rock.x,y-s.rock.y)<s.rock.r+9;
export function preview(s) {
  const points=[];
  let get=s.grabbed,crash=false;
  for (let x=s.p.x;x<s.dest.x;x+=3) {
    const y=atX(s,x);
    points.push({x,y});
    if(danger(s,x,y)){crash=true;break;}
    if(Math.hypot(x-s.parcel.x,y-s.parcel.y)<25)get=true;
  }
  const dy=Math.abs(atX(s,s.dest.x)-s.dest.y);
  return {points,get,hit:!crash&&dy<=radius(s),crash};
}
export function fly(s,bot=false) {
  if(s.over)return;
  s.time++;s.elapsed++;
  if (s.phase==='dock'){
    if (s.elapsed>=62) chart(s);
    return;
  }
  if (bot) {
    if(s.phase==='ready'){
      aimBank(s);
      s.slope=toPoint(s,s.parcel)+.16*Math.max(0,1-s.elapsed/58);
      if(s.elapsed>60)launchBank(s);
    }else if(!s.bank&&s.p.x>=s.parcel.x && s.rock)aimBank(s);
    else if(s.aiming) {
      s.slope=toPoint(s,s.dest);
      if(++s.clock>26)launchBank(s);
    }
  }
  if(s.phase!=='flight'||s.aiming)return;
  const x=Math.min(s.dest.x,s.p.x+SPEED/HZ),y=atX(s,x);
  s.trail.push(s.p);if(s.trail.length>36)s.trail.shift();
  s.p={x,y};
  if(!s.grabbed && Math.hypot(x-s.parcel.x,y-s.parcel.y)<25)s.grabbed=true;
  const crash=danger(s,x,y)||Math.abs(y)>195;
  if(x<s.dest.x&&!crash)return;
  const hit=!crash && Math.abs(y-s.dest.y)<=radius(s), perfect=hit&&s.grabbed;
  s.chain=perfect?s.chain+1:0;
  s.bestChain=Math.max(s.bestChain,s.chain);
  const points=hit?150+(perfect?150+30*s.chain:0)+(s.bank?0:80):0;
  const refund=s.chain>0&&s.chain%3===0&&s.stamps<3;
  s.arrived=hit;
  if(hit)s.delivered++;
  else s.stamps--;
  if(perfect)s.perfect++;
  if(refund)s.stamps++;
  if(hit&&s.bank)s.relays++;
  s.score+=points;s.elapsed=0;
  s.won=s.mode==='daily'&&s.delivered===DAILY;
  s.over=s.won||!s.stamps;s.phase=s.over?'end':'dock';
  return {hit,perfect,refund,points,crash,miss:y<s.dest.y?'early':'late'};
}
