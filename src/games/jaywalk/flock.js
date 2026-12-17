import { hazardAt, isSafe } from './world.js';
import { PARADE } from './rules.js';

function arch(world, i) {
  let row = i + 6;
  while (!isSafe(world.row(row).type)) row++;
  return row;
}
function hatch() {
  return Array.from({length:3},(_,i)=>({x:(i-1)*.82,row:-1.25,hop:0,alive:true,delay:(i+1)*.195}));
}
export function escort(run) {
  run.flock = { ducks:hatch(), history:[], gate:arch(run.world,0), saved:0, power:1, shield:0, grace:.86, legs:0, crownStreak:0, bestCrown:0 };
}

export function whistle(run) {
  const f=run.flock;
  if (!run.alive || f.power < 1 || f.shield > 0) return false;
  f.shield = 1.52;
  f.power = 0;
  run.events.push({ type:'whistle' });
  return true;
}

export function follow(run,dt) {
  const f=run.flock;
  f.shield=Math.max(0,f.shield-dt);
  f.grace=Math.max(0,f.grace-dt);
  f.power=Math.min(1,f.power+dt*.105);
  const h=run.hop;
  const p=h&&!h.bump ? Math.min(1,h.t/h.dur):0;
  const row=p ? h.fromRow + (h.toRow-h.fromRow)*p : run.row;
  const trail=f.history;
  trail.push({t:run.t,x:run.x,row,hop:Math.sin(p*Math.PI)});
  while (trail.length>1 && trail[1].t<run.t-.7) trail.shift();
  let index=trail.length-1, n=0;
  for (const duck of f.ducks) {
    if (!duck.alive) continue;
    while (index>0 && trail[index].t>run.t-duck.delay) index--;
    const sample=trail[index];
    if (run.hops>0 && sample.t<=run.t-duck.delay+dt) {
      const u = Math.min(1,dt*32);
      const resting=1-Math.min(1, Math.hypot(sample.row-run.row,sample.x-run.x));
      duck.x += (sample.x-duck.x+(duck.delay/.195-2)*.83*resting)*u;
      duck.row += (sample.row-(isSafe(run.world.row(run.row).type)?1.18:.45)*resting-duck.row)*u;
      duck.hop = sample.hop;
    }
    if (f.grace<=0 && !f.shield && hazardAt(run.world,Math.round(sample.row),sample.x,run.t,.13)) {
      duck.alive=false;
      run.events.push({ type:'lost',x:duck.x,row:duck.row });
    } else n++;
  }
  return n;
}

export function shelter(run) {
  const f=run.flock;
  if (run.row<f.gate) return;
  const n=f.ducks.filter(d=>d.alive).length;
  if (!n) return;
  f.saved+=n; f.legs++;
  run.hearts+=n*2;
  if (n >= PARADE.needDucks) {
    f.crownStreak = (f.crownStreak || 0) + 1;
    f.bestCrown = Math.max(f.bestCrown || 0, f.crownStreak);
    const pBonus = PARADE.bonusPts * f.crownStreak;
    run.bonus = (run.bonus || 0) + pBonus;
    run.hearts += PARADE.heartBonus;
    if (run.parade) {
      if (run.parade.active) run.parade.charge(0.6, { auto: false });
      else { run.parade.value = 1; run.parade.trigger(); }
    }
    run.events.push({ type: 'parade', on: true, streak: f.crownStreak, bonus: pBonus, mult: PARADE.mult, n });
  } else {
    f.crownStreak = 0;
    if (run.parade?.charge(n / PARADE.needDucks, { auto: true })) {
      run.events.push({ type: 'parade', on: true, streak: 1, bonus: PARADE.bonusPts, mult: PARADE.mult, n });
    }
  }
  run.events.push({type:'shelter',n,royal:n>=PARADE.needDucks,streak:f.crownStreak});
  f.gate=arch(run.world,run.row);
  f.power=1;
  f.grace=.75;
  f.ducks=hatch();
  for (const d of f.ducks) { d.row=run.row; d.x=run.x; }
}
