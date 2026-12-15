import { createRun, HZ, REFILL, multiplier } from './rules.js';

// One turn of the express is a chain of three two-course orders.
// The second dish becomes your starter, even if a tip window closes.
function board(s) {
  const draw = n => {
    s.rng = (Math.imul(s.rng,1664525)+1013904223)>>>0;
    return Math.floor(n*s.rng/4294967296);
  };
  const bag = s.belt.slice(0,5).map(p=>p.kind);
  const route = [];
  while (bag.length) route.push(...bag.splice(draw(bag.length),1));
  if (s.tables%2) route[3]=route[0];
  const seats = s.tables ? [[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]][draw(5)] : [0,1,2];
  const max = Math.max(6*HZ, (19-s.tables)*HZ);
  seats.forEach((id,i)=>Object.assign(s.guests[id],{ order:route.slice(i,i+2),course:0,max,left:max,rest:0,happy:false }));
  Object.assign(s,{ carry:-1,source:-1,combo:0,bonus:0,arrive:0 });
}

export function counter(options) {
  const s=createRun(options);
  Object.assign(s,{domino:true,tables:0,rng:s.seed});
  board(s);
  return s;
}

export function plate(s,index) {
  const p=s.belt[index];
  if (!Number.isInteger(index) || !p || p.refill || s.over || s.arrive) return null;
  const {kind}=p;
  const active=s.guests.filter(g=>!g.rest);
  const target=active.find(g=>g.order[0]===s.carry && g.order[1]===kind);
  const starter=active.some(g=>g.order[0]===kind);
  s.started=true;
  const e={kind,points:0,finished:0,seats:[],combo:0,starter,from:s.source};
  if (target) {
    s.combo++;
    s.streak++;
    s.bestStreak=Math.max(s.bestStreak,s.streak);
    s.served++;
    s.tea=Math.min(4,s.tea+1);
    s.bonus=HZ*3;
    e.combo=s.combo;
    e.points=(100*s.combo + Math.ceil(50*target.left/target.max))*multiplier(s);
    e.seats.push(s.guests.indexOf(target));
    e.finished=1;
    s.score+=e.points;
    target.rest=1;
    target.happy=true;
    if (s.combo===2) s.doubles++;
    if (s.combo===3) {
      s.triples++;
      s.lives=Math.min(3,s.lives+1);
    }
    if (active.length===1) s.arrive=HZ;
  } else {
    s.bonus=s.combo=0;
    if (!starter) {
      s.streak=0;
      for(const g of active) g.left=Math.max(1,g.left-HZ);
    }
  }
  p.refill=REFILL;
  s.carry=starter || target ? kind : -1;
  s.source=s.carry<0 ? -1 : index;
  return e;
}

export function rush(s) {
  if (!s.started || s.over) return 0;
  s.elapsed++;
  s.distance=(s.distance+1+Math.min(s.tables*.15,1.4))%1672;
  for (const p of s.belt) if (p.refill) p.refill--;
  if (s.bonus && !--s.bonus) s.combo=0;
  const warm=s.steam>0;
  if (warm) s.steam--;
  let lost=0;
  if (s.arrive) {
    if (!--s.arrive) { s.tables++; board(s); }
  } else if (!warm) {
    for (const g of s.guests) if (!g.rest && --g.left<=0) {
      g.rest=1;
      s.lives=Math.max(0,s.lives-1);
      s.streak=0;
      lost++;
    }
    if (s.guests.every(g=>g.rest)) s.arrive=HZ;
  }
  s.won=s.mode==='daily' && s.elapsed>=60*HZ && s.lives>0;
  s.over=s.won || !s.lives;
  return lost;
}

export function planTrain(s) {
  const active=s.guests.filter(g=>!g.rest);
  const next=active.find(g=>g.order[0]===s.carry);
  const first=active.find(g=>!active.some(q=>q.order[1]===g.order[0])) || active[0];
  if (!first) return -1;
  return s.belt.findIndex(p=>!p.refill && p.kind===(next ? next.order[1] : first.order[0]));
}
