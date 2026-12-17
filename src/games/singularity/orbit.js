// Polar billiards. Impact offset changes angular momentum. A graze
// sends the next pass around in a tight curve, the centre sends it straight.
// Consecutive curved & crystal catches charge Syzygy Overdrive and summon
// high-value Radiant Star-Comets in a Supernova Shower.
import { gradeOf } from '../kit/fx.js';

const TAU=Math.PI*2;
export const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const ARC=.62;
export const SYZYGY_DURATION=10;
export const CURVE_THRESHOLD=.12;

export function orbit() {
  return {
    angle:-1.57,aim:-1.57,turn:0,keys:0,travel:.05,spin:.74,t:0,chain:0,
    laps:0,lit:[],active:false,trail:[],ripples:[],flash:0,
    syzygy:0,syzygyTimer:0,syzygyCount:0,starComet:false,starCatches:0,curvedStreak:0,
  };
}
export function launch(o) {
  if(o.active)return;
  o.active=true;
  o.angle=o.aim;
  o.travel=.05;
}
export function crystal(o,k){
  return k*TAU/5-.088*o.t;
}
export function syzygyRatio(o){
  return o.syzygyTimer>0 ? Math.min(1,o.syzygyTimer/SYZYGY_DURATION) : Math.min(1,o.syzygy);
}
export function celestialRank(o, sets=0){
  const score=(o.chain||0)*60+(o.syzygyCount||0)*420+(o.starCatches||0)*190+Number(sets||0)*500;
  return gradeOf(score,[240,720,1600,3200]);
}
export function drift(o,dt,auto=false) {
  o.t+=dt;
  o.trail=o.trail.filter(p=>(p.age+=dt)<.32);
  o.ripples=o.ripples.filter(p=>(p.age+=dt)<.39);
  if(o.syzygyTimer>0){
    o.syzygyTimer=Math.max(0,o.syzygyTimer-dt);
    if(o.syzygyTimer===0 && !o.active) o.starComet=false;
  } else if(o.active && o.syzygy>0){
    o.syzygy=Math.max(0,o.syzygy-.012*dt);
  }
  if(auto){
    launch(o);o.aim=o.angle+Math.cos(o.t*4)*.24;
  }
  if(o.keys){
    o.aim+=o.keys*dt*4.3;launch(o);
  }
  o.turn+=delta(o.aim,o.turn)*Math.min(1,15*dt);
  o.flash=Math.max(0,o.flash-dt);
  if(!o.active)return;
  const pace=1+Math.min(.65,o.chain*.042);
  o.angle+=o.spin*(1+1.4*Math.pow(1-o.travel,2))*dt*pace;
  o.travel+=dt*pace*.92;
  if(!o.trail.length||o.trail.at(-1).age>.014){
    o.trail.push({angle:o.angle,r:o.travel,age:0,star:!!o.starComet,syzygy:o.syzygyTimer>0});
  }
  if(o.travel<1)return;
  const offset=delta(o.angle,o.turn);
  const impactAngle=o.angle;
  const caught=Math.abs(offset)<=ARC;
  const j=(Math.round((o.angle-crystal(o,0))*5/TAU)%5+5)%5;
  const fresh=caught && !o.lit[j];
  const curved=caught && Math.abs(offset)>CURVE_THRESHOLD;
  const wasStar=caught && !!o.starComet;
  let syzygyTriggered=false;
  if(caught){
    o.lit[j]=true;o.flash=.26;o.chain++;
    o.spin=Math.max(-1.16,Math.min(1.16,offset*2.18));
    o.angle+=Math.PI+offset*.88;
    o.curvedStreak=curved?o.curvedStreak+1:0;
    if(wasStar) o.starCatches++;
  } else{
    o.chain=0;o.spin=-.65*Math.sign(o.spin||1);
    o.angle+=1.73;
    o.syzygy=0;o.syzygyTimer=0;o.starComet=false;o.curvedStreak=0;
  }
  o.laps++;o.travel=0;
  const full=o.lit.filter(Boolean).length===5;
  if(full)o.lit=[];
  if(caught){
    if(o.syzygyTimer>0){
      const extend=full?2.4:curved?.85:.45;
      o.syzygyTimer=Math.min(SYZYGY_DURATION,o.syzygyTimer+extend);
    } else {
      const charge=.16+(fresh?.09:0)+(curved?.11:0)+(full?.38:0);
      o.syzygy=Math.min(1,o.syzygy+charge);
      if(o.syzygy>=1){
        o.syzygy=0;
        o.syzygyTimer=SYZYGY_DURATION;
        o.syzygyCount++;
        syzygyTriggered=true;
      }
    }
    o.starComet=syzygyTriggered || (o.syzygyTimer>0 && o.chain%2===0) || (full && o.chain>=5);
  }
  o.ripples.push({angle:impactAngle,age:0,caught,star:wasStar,syzygy:o.syzygyTimer>0||syzygyTriggered});
  const power=!caught?1:full?48:5+Math.min(12,o.chain);
  const syzygyActive=o.syzygyTimer>0;
  const syzygyMult=!caught?1:(syzygyActive?2:1)*(wasStar?2:1);
  return {
    caught,full,j,power,
    fresh,curved,starComet:wasStar,syzygyActive,syzygyTriggered,syzygyMult,
    effectivePower:power*syzygyMult,
  };
}
