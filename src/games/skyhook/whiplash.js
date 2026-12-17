// The tether starts on the rim of one planet and terminates in the next
// planet's mail slot. A second grab freezes the current tangent as a new
// origin. Releasing on the Tangent Apex Sweet-Spot fires a Whiplash Boom
// and charges Hyper-Mail Overdrive (2x score + wider magnetic parcel catch).
import { createRun, stop, HZ, DAILY } from './rules.js';
import { gradeOf } from '../kit/fx.js';

export const SPAN = 402, SPEED = 202, RIM = 68;
export const OVERDRIVE_STOPS = 3;
const limit = n => Math.max(-1.55,Math.min(1.55,n));
const world = (seed,id) => {
  const p = stop(seed,id);
  return { ...p, x: id*SPAN, radius: 44 + p.radius % 9, y:p.y*.76 };
};
export const parcelRadius = s => (s.overdriveLeft > 0 ? 44 : 25);
export const whiplashRatio = s => (s.overdriveLeft > 0 ? Math.min(1, s.overdriveLeft / OVERDRIVE_STOPS) : Math.min(1, s.overdriveCharge || 0));
export function courierRank(s) {
  const tiers = s.mode === 'daily' ? [1800, 3000, 4400, 5800] : [900, 2000, 3600, 5500];
  return gradeOf(s.score || 0, tiers);
}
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
    bank:false,grabbed:false,clock:0,trail:[],slope:0,elapsed:0,whiplash:false,lastLaunch:null});
}
export function startRoute(options) {
  const s=createRun(options);
  s.express=true;
  s.whiplashes=0;
  s.overdriveCharge=0;
  s.overdriveLeft=0;
  s.overdrives=0;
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
export const radius = s => Math.max(21,41-1.45*s.delivered);
const danger = (s,x,y) => s.rock && Math.hypot(x-s.rock.x,y-s.rock.y)<s.rock.r+9;
export function preview(s) {
  const points=[];
  const pr=parcelRadius(s);
  let get=s.grabbed,crash=false,minParcel=Infinity;
  for (let x=s.p.x;x<s.dest.x;x+=3) {
    const y=atX(s,x);
    points.push({x,y});
    if(danger(s,x,y)){crash=true;break;}
    const pd=Math.hypot(x-s.parcel.x,y-s.parcel.y);
    if(pd<minParcel) minParcel=pd;
    if(pd<pr)get=true;
  }
  const dy=Math.abs(atX(s,s.dest.x)-s.dest.y);
  const hit=!crash&&dy<=radius(s);
  const sweet=!crash && (
    (hit && dy<=radius(s)*.48) ||
    (s.bank && hit && s.grabbed && dy<=radius(s)*.72) ||
    (!s.bank && minParcel<=14 && !crash)
  );
  return {points,get,hit,crash,sweet,dy};
}
export function sweetSpot(s) {
  const plan=preview(s);
  return { active: plan.sweet, hit: plan.hit, get: plan.get, dy: plan.dy };
}
export function launchBank(s) {
  if (!s.aiming) return;
  const plan=preview(s);
  const boom=plan.sweet;
  let overdriveTriggered=false;
  s.aiming=false;s.phase='flight';
  if (boom) {
    s.whiplash=true;
    s.whiplashes=(s.whiplashes||0)+1;
    if (s.overdriveLeft<=0) {
      s.overdriveCharge=Math.min(1,(s.overdriveCharge||0)+(s.bank?.42:.34));
      if (s.overdriveCharge>=1) {
        s.overdriveCharge=0;
        s.overdriveLeft=OVERDRIVE_STOPS;
        s.overdrives=(s.overdrives||0)+1;
        overdriveTriggered=true;
      }
    }
  }
  s.lastLaunch={ whiplash: boom, overdriveTriggered, bank: s.bank, at: s.time };
  return true;
}
export function nudge(s,dir) {
  if(!s.aiming&&!aimBank(s))return;
  s.slope=limit(s.slope+dir*.038);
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
  const speed=SPEED*(s.whiplash?1.26:1);
  const x=Math.min(s.dest.x,s.p.x+speed/HZ),y=atX(s,x);
  s.trail.push({x:s.p.x,y:s.p.y,boom:!!s.whiplash,overdrive:s.overdriveLeft>0});
  if(s.trail.length>42)s.trail.shift();
  s.p={x,y};
  if(!s.grabbed && Math.hypot(x-s.parcel.x,y-s.parcel.y)<parcelRadius(s))s.grabbed=true;
  const crash=danger(s,x,y)||Math.abs(y)>195;
  if(x<s.dest.x&&!crash)return;
  const hit=!crash && Math.abs(y-s.dest.y)<=radius(s), perfect=hit&&s.grabbed;
  const wasOverdrive=s.overdriveLeft>0;
  let overdriveTriggered=false;
  s.chain=perfect?s.chain+1:0;
  s.bestChain=Math.max(s.bestChain,s.chain);
  const basePoints=hit?150+(perfect?150+30*s.chain:0)+(s.bank?0:80)+(s.whiplash?60:0):0;
  const mult=wasOverdrive?2:1;
  const points=basePoints*mult;
  const refund=s.chain>0&&s.chain%3===0&&s.stamps<3;
  s.arrived=hit;
  if(hit) {
    s.delivered++;
    if (wasOverdrive) {
      s.overdriveLeft=Math.max(0,s.overdriveLeft-1);
      if (perfect && s.whiplash) s.overdriveLeft=Math.min(OVERDRIVE_STOPS,s.overdriveLeft+1);
    } else if (perfect) {
      s.overdriveCharge=Math.min(1,(s.overdriveCharge||0)+(s.whiplash?.34:.25));
      if (s.overdriveCharge>=1) {
        s.overdriveCharge=0;
        s.overdriveLeft=OVERDRIVE_STOPS;
        s.overdrives=(s.overdrives||0)+1;
        overdriveTriggered=true;
      }
    }
  } else {
    s.stamps--;
    s.overdriveCharge=0;
    s.overdriveLeft=0;
  }
  if(perfect)s.perfect++;
  if(refund)s.stamps++;
  if(hit&&s.bank)s.relays++;
  s.score+=points;s.elapsed=0;
  s.won=s.mode==='daily'&&s.delivered===DAILY;
  s.over=s.won||!s.stamps;s.phase=s.over?'end':'dock';
  return {hit,perfect,refund,points,crash,whiplash:!!s.whiplash,overdrive:wasOverdrive,overdriveTriggered,mult,miss:y<s.dest.y?'early':'late'};
}
