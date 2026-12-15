// A shift ends when the last train leaves. Take either curb, brake to
// board, then commit to the destination lane. Distances here are metres.
import { MPU, LANE_X } from './config.js';

export function dispatch(run) {
  run.shift = { time: 47, stop: 124, drop: false, deliveries: 0, express: 0, tip: 0,
    brake: false, charge: 0, dwell: 0, streak: 0, won: false, smooth: true };
}
export function driveShift(run, input) {
  const q=run.shift, d=q.stop-run.dist;
  if (d<74) input.target = q.drop ? LANE_X[q.lane] : q.deliveries%2 ? -1500 : 1500;
  input.brake = !q.drop && d < 38;
}
export function transmission(run,dt,brake) {
  const s=run.shift;
  if (run.over) return 0;
  if (brake && run.spin<=0) {
    run.boostT=0;
    s.charge=Math.min(1,s.charge+dt*.95);
    s.brake=true;
    return .38;
  }
  if (s.brake && s.charge>.28 && run.spin<=0) {
    // Braking at a stop or in the wake of a vehicle stores more energy.
    run.boostT=(.65 + run.boost*1.4)*s.charge;
    if (run.boostT>.32) run.events.push({type:'boost'});
    run.boost=0;
  }
  s.charge=0;
  s.brake=false;
  return run.boostT>0 ? 1.52 : 1;
}
export function dispatchStep(run,dt) {
  const s=run.shift;
  if (run.over) return;
  s.time=Math.max(0,s.time-dt);
  if (!s.time) {run.over=true; return;}
  if (run.spin>0) s.smooth=false;
  const d=s.stop-run.dist;
  const inBay=d<14 && d> -28;
  const curb=Math.abs(run.x)>920 && Math.abs(run.x)<2160;
  const lane=Math.abs(run.x-LANE_X[s.lane])<710;
  if (inBay && !run.spin && (s.drop ? lane : s.brake && curb && run.speed<=run.cruise*.74)) {
    const side=Math.sign(run.x);
    if (s.side!==side) s.dwell=0;
    s.side=side;
    s.dwell+=dt;
    if (s.drop || s.dwell>=.32) {
      if (!s.drop) {
        s.fast=side>0;
        s.lane=((run.seed * 5+s.deliveries*7) >>> 0)%2+(s.fast?0:2);
        s.stop=run.dist + (s.fast ? 475 : 336) + 32*s.deliveries;
        s.drop=true; s.smooth=true; s.dwell=0;
        run.boost=1; run.fares++;
        run.events.push({type:'board',fast:s.fast});
      } else {
        s.deliveries++;s.drop=false;s.stop=run.dist+190;
        if(s.fast) s.express++;
        if(s.smooth)s.streak++;else s.streak=0;
        const pts=(s.fast?4500:2300)+(s.smooth?700:0)+s.streak*150;
        run.points+=pts; s.time+=s.fast?2:1;
        run.shields=Math.min(3,run.shields+1);
        run.events.push({type:'dropoff',pts});
        if(s.deliveries===3) {
          s.won=true;run.over=true;run.points+=Math.floor(150*s.time);
        }
      }
    }
  } else {
    s.dwell=0;
    if(d < -28){
      s.stop=run.dist+150; s.smooth=false;
      run.events.push({type:'missed'});
    }
  }
  if (run.boostT<=0 && !s.brake && !run.spin) {
    const drafting=run.traffic.cars.some(c=>!c.hit && c.z>run.z+640 && c.z<run.z+4200 && Math.abs(c.x-run.x)<420);
    if(drafting) run.boost=Math.min(1,run.boost+dt*.6);
    s.drafting=drafting;
  } else s.drafting=false;
}
export function bayZ(run) {return (run.startM+run.shift.stop)/MPU;}
export function bays(s) {return s.drop ? [LANE_X[s.lane]] : [-1500,1500];}
