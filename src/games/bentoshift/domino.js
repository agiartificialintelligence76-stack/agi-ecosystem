import { createRun, HZ, REFILL, multiplier } from './rules.js';

export const OMAKASE_TICKS = 9 * HZ;
export const GOLDEN_BONUS = 300;

function pickGoldenSlot(s) {
  const active = s.guests.filter(g => !g.rest);
  const needed = new Set();
  for (const g of active) {
    needed.add(g.order[0]);
    needed.add(g.order[1]);
  }
  const candidates = [];
  for (let i = 0; i < s.belt.length; i++) {
    if (i !== s.source && !s.belt[i].refill && needed.has(s.belt[i].kind)) candidates.push(i);
  }
  if (!candidates.length) {
    for (let i = 0; i < s.belt.length; i++) {
      if (i !== s.source && !s.belt[i].refill) candidates.push(i);
    }
  }
  if (!candidates.length) return -1;
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return candidates[Math.floor((candidates.length * s.rng) / 4294967296)];
}

export function igniteOmakase(s) {
  if (!s?.omakase) return false;
  s.omakase.active = true;
  s.omakase.fever = s.omakase.maxFever;
  s.omakase.gauge = 0;
  s.omakase.mult = 2;
  s.omakase.rushes++;
  // Bonus patience freeze cushion so the player can savor and chain the rush.
  s.steam = Math.max(s.steam, 3 * HZ);
  s.omakase.goldenSlot = pickGoldenSlot(s);
  return true;
}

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
  if (s.omakase?.active) s.omakase.goldenSlot = pickGoldenSlot(s);
}

export function counter(options) {
  const s=createRun(options);
  Object.assign(s,{
    domino:true,tables:0,rng:s.seed,
    omakase:{ gauge:0, fever:0, maxFever:OMAKASE_TICKS, mult:1, active:false, rushes:0, goldenSlot:-1, goldenServed:0 },
  });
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
  const isGolden = Boolean(s.omakase && index === s.omakase.goldenSlot);
  s.started=true;
  const e={kind,points:0,finished:0,seats:[],combo:0,starter,from:s.source,golden:false,omakaseIgnited:false,omakaseActive:Boolean(s.omakase?.active)};
  if (target) {
    s.combo++;
    s.streak++;
    s.bestStreak=Math.max(s.bestStreak,s.streak);
    s.served++;
    s.tea=Math.min(4,s.tea+1);
    s.bonus=HZ*3;
    e.combo=s.combo;
    const rushMult = s.omakase?.active ? s.omakase.mult : 1;
    let pts = (100*s.combo + Math.ceil(50*target.left/target.max)) * multiplier(s) * rushMult;
    if (isGolden) {
      e.golden = true;
      pts += GOLDEN_BONUS * rushMult;
      s.omakase.goldenServed++;
      s.omakase.goldenSlot = -1;
    }
    e.points = pts;
    e.seats.push(s.guests.indexOf(target));
    e.finished=1;
    s.score+=e.points;
    target.rest=1;
    target.happy=true;
    if (s.combo===2) s.doubles++;
    if (s.omakase) {
      if (s.omakase.active) {
        s.omakase.fever = Math.min(s.omakase.maxFever, s.omakase.fever + Math.round(1.5 * HZ));
      } else {
        s.omakase.gauge = Math.min(1, s.omakase.gauge + (s.combo === 3 ? 1 : 0.34));
      }
    }
    if (s.combo===3) {
      s.triples++;
      s.lives=Math.min(3,s.lives+1);
      if (s.omakase) {
        igniteOmakase(s);
        e.omakaseIgnited = true;
        e.omakaseActive = true;
      }
    } else if (s.omakase && !s.omakase.active && s.omakase.gauge >= 1) {
      igniteOmakase(s);
      e.omakaseIgnited = true;
      e.omakaseActive = true;
    } else if (isGolden && s.omakase?.active && active.length > 1) {
      s.omakase.goldenSlot = pickGoldenSlot(s);
    }
    if (active.length===1) s.arrive=HZ;
  } else {
    s.bonus=s.combo=0;
    if (starter && isGolden && s.omakase) {
      const rushMult = s.omakase.active ? s.omakase.mult : 1;
      e.golden = true;
      e.points = Math.round(GOLDEN_BONUS * 0.5) * rushMult;
      s.score += e.points;
      s.omakase.goldenServed++;
      s.omakase.goldenSlot = s.omakase.active ? pickGoldenSlot(s) : -1;
    }
    if (!starter) {
      s.streak=0;
      if (s.omakase && !s.omakase.active) s.omakase.gauge = Math.max(0, s.omakase.gauge - 0.25);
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
  if (s.omakase?.active) {
    if (--s.omakase.fever <= 0) {
      s.omakase.active = false;
      s.omakase.fever = 0;
      s.omakase.mult = 1;
      s.omakase.goldenSlot = -1;
    }
  }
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
  const want = next ? next.order[1] : first.order[0];
  const gs = s.omakase?.goldenSlot ?? -1;
  if (gs >= 0 && !s.belt[gs]?.refill && s.belt[gs]?.kind === want) return gs;
  return s.belt.findIndex(p=>!p.refill && p.kind===want);
}
