// Distances are metres along a course, altitude is measured from sea level.
// Every input, including the attract flight, goes through this same integrator.
export const STEP = 1 / 120;
export const LEG = 12;
export const FINISH = LEG * 3;
export const WIDTH = 12;
export const FLOOR = 1.1;
export const CEILING = 19;
export const GALE_MAX = 100;
export const DRAGONBURST_TIME = 4.2;
export const ZONES = ['Bellwind Bay', 'The Whale Road', 'Lantern Strait'];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a,b,f) => a+(b-a)*f;

export function dailySeed(now = new Date()) {
  const day = now.toISOString().slice(0,10);
  return {day, seed: (Number(day.replaceAll('-','')) ^ 0x51c18d) >>> 0};
}

export function random(seed) {
  let v = seed >>> 0;
  return () => {
    v = Math.imul(v, 1664525) + 1013904223 >>> 0;
    return v / 4294967296;
  };
}

// A leg has a pickup, a low run, two opportunities to take the hard
// line, then a sanctuary. Forks rejoin the main line on the next gate.
export function gates(seed, count = FINISH) {
  const rng = random(seed ^ 0x51fc);
  const rows = [];
  let x = 0, y = 8, distance = 0;
  for (let i=0;i<count;i++) {
    const leg = Math.floor(i/LEG), k=i%LEG;
    const difficulty=Math.min(2,leg);
    const side=rng()>.5 ? 1 : -1;
    const fork=k===4 || k===9;
    const beacon=k===LEG-1;
    const low=k===2 || k===8;
    const move=leg>0 && (k===3 || k===7 || (leg>1 && k===10));
    const radius = beacon ? 5 : i<3 ? 4.9 : 4.25 - difficulty*.37;
    x = clamp(x+side*(4+rng()*4.8),-8.6,8.6);
    y = clamp(y+(rng()-.5)*13,5,15);
    if (k===0) { x=0; y=8; }
    if (i===1) { x=side*5.4; y=10.5; }
    if (low) { x*=.45; y=3.75; }
    if (k===3) y=9.6;
    if (fork) { x=side*4.3; y=7+rng()*3; }
    if (k===5 || k===10) { x*=.42; y=12; }
    if (beacon) { x=0; y=10; }
    distance+=i===0 ? 66 : beacon || fork ? 59 : 49+rng()*5;
    const gold=fork ? {x:-side*6.9, y:k===4?14.4:3.4, r:2.85 - difficulty*.12} : null;
    rows.push({i,d:distance,x,y,r:radius,beacon,low,move,phase:rng()*Math.PI*2,gold});
  }
  return rows;
}

// Return the exact current position used both to draw and to adjudicate.
export function opening(row, t) {
  if (!row.move) return row;
  const a=t*1.27+row.phase;
  return {...row,x:row.x+2.45*Math.cos(a),y:row.y+2.1*Math.sin(a)};
}

export function start({mode='rally',seed=1,day=''}={}) {
  return {mode,seed:seed>>>0,day,course:gates(seed),tick:0,t:0,d:0,x:0,y:8,
    speed:21,vx:0,vy:0,bank:0,pitch:0,dive:0,charge:0,burst:0,skim:0,skimming:false,
    gale:0,surge:0,surges:0,nearMissTime:0,
    combo:0,best:0,perfect:0,hit:0,miss:0,gold:0,home:0,escorts:[],released:[],skips:0,breaks:0,health:3,
    index:0,score:0,hurt:0,won:false,over:false,events:[],last:null};
}
export const current = s => s.course[s.index];
export const zone = s => Math.min(2,Math.floor((s.index-(s.won?1:0))/LEG)%3);
export const galeReady = s => Boolean(s && s.gale >= GALE_MAX && s.surge <= 0);
export function flightGrade(s) {
  if (!s) return 'C';
  if (s.score >= 13500 || (s.won && s.home >= 6 && s.perfect >= 24)) return 'S+';
  if (s.score >= 9000 || (s.won && s.home >= 4)) return 'S';
  if (s.score >= 5500 || s.best >= 14) return 'A';
  if (s.score >= 2500 || s.hit >= 10) return 'B';
  return 'C';
}
export function liveFlightRank(s) {
  if (!s) return 'C';
  const v = (s.combo || 0) * 4 + (s.escorts?.length || 0) * 14 + (s.surge > 0 ? 35 : 0) + (s.burst > 0 ? 25 : 0);
  if (v >= 95) return 'S+';
  if (v >= 65) return 'S';
  if (v >= 38) return 'A';
  if (v >= 16) return 'B';
  return 'C';
}
export const inputAxis = (axis,target,pos,speed) => Number.isFinite(target)
  ? clamp((target-pos)*6/speed,-1,1) : clamp(axis||0,-1,1);

function emit(s,kind,details={}) {
  const event={kind,at:s.tick,...details};
  s.events.push(event);
  return event;
}
function charge(s,amount) {
  if (s.burst>0 || s.charge>=1) return;
  s.charge=Math.min(1,s.charge+amount);
  if(s.charge===1) emit(s,'charged');
}
function addGale(s, amount) {
  if (s.surge > 0 || s.gale >= GALE_MAX) return;
  s.gale = Math.min(GALE_MAX, s.gale + amount);
}

function cross(s,row,x,y) {
  const target=opening(row,s.t);
  const near = g => Math.hypot(x-g.x,y-g.y)/g.r;
  const surging = s.surge > 0;
  // Dragonburst Flock Surge widens magnetic pull on gold hatchlings & rings.
  const goldDist = row.gold ? near(row.gold) : Infinity;
  const targetDist = near(target);
  const gold = !!row.gold && (goldDist < targetDist || (surging && goldDist <= 1.55));
  const g = gold ? row.gold : target, error=near(g);
  const save=error>1 && ((s.burst>0 && error<=1.8) || (surging && error<=(gold ? 1.55 : 1.65)));
  const center=error<=.37;
  const success=error<=1 || save;
  let points=0;
  s.released=[];
  if(success) {
    s.combo++;
    s.best=Math.max(s.best,s.combo);
    s.hit++;
    if(center) s.perfect++;
    if(gold) {
      // Two hatchlings per leg. A missed sanctuary means carrying them
      // farther. At most one flight's worth can travel in formation.
      if(s.escorts.length<6) s.escorts.push({color:s.gold%6,at:s.tick});
      s.gold++;
    }
    points=(center?200:100)+(gold?240:0)+25*Math.min(8,s.combo-1);
    if(s.burst>0) points*=2;
    if(surging) points = Math.round(points * 1.5) + s.escorts.length * 40;
    if(row.beacon) {
      s.released=s.escorts;
      s.escorts=[];
      s.home+=s.released.length;
      points+=300+500*s.released.length;
      s.health=Math.min(3,s.health+1);
    }
    s.score+=points;
    charge(s,(center ? .33 : .18)+(gold ? .22 : 0));
    const rimGraze = error >= .72 && error <= 1 ? 20 : 0;
    addGale(s, (center ? 24 : 14) + (gold ? 16 : 0) + (row.beacon ? 18 : 0) + rimGraze);
  } else {
    s.combo=0;
    s.miss++;
    s.hurt=.58;
    if(s.mode!=='roam') s.health--;
  }
  s.last=emit(s,success ? row.beacon?'checkpoint':center?'perfect':'ring':'hit',
    {index:row.i,x:g.x,y:g.y,d:row.d,points,save,rescued:s.released.length,gold:success && gold,center,error});
  s.index++;
  if (s.index===s.course.length && s.mode==='roam') {
    // Stream new pages without retaining a whole evening of old course data.
    const offset=row.d, next=gates(s.seed+Math.floor(s.hit+s.miss));
    for(const gate of next) gate.d+=offset;
    s.course=next; s.index=0;
  }
  s.won=s.index===s.course.length && s.health>0;
  s.over=s.won || s.health===0;
  if(s.over) emit(s,s.won?'finish':'fall');
}

export function update(s,input={}) {
  s.events.length=0;
  if(s.over) return s.events;
  s.tick++;
  s.t=s.tick*STEP;
  const row=current(s);
  s.hurt=Math.max(0,s.hurt-STEP);
  s.burst=Math.max(0,s.burst-STEP);
  s.surge=Math.max(0,s.surge-STEP);
  if(input.break && s.charge===1 && !s.burst) {
    s.burst=3.6;
    s.charge=0;
    s.breaks++;
    addGale(s, 25);
    emit(s,'flare');
  }
  if(input.surge && s.gale>=GALE_MAX && !s.surge) {
    s.gale=0;
    s.surge=DRAGONBURST_TIME;
    s.surges++;
    s.speed=clamp(s.speed+9,16,54);
    const points=150;
    s.score+=points;
    emit(s,'surge',{points,flock:s.escorts.length});
  }
  const ax=inputAxis(input.horizontal,input.x,s.x,16.5);
  const ay=inputAxis(input.vertical,input.y,s.y,14.5);
  const x=s.x, y=s.y;
  s.vx=mix(s.vx,ax*16.5,STEP*12);
  s.vy=mix(s.vy,ay*14.5,STEP*12);
  s.x=clamp(x+s.vx*STEP,-WIDTH,WIDTH);
  s.y=clamp(y+s.vy*STEP,FLOOR,CEILING);
  if(Math.abs(s.x)===WIDTH) s.vx=0;
  if(s.y===FLOOR || s.y===CEILING) s.vy=0;
  s.bank=mix(s.bank,-s.vx*.044,STEP*7);
  s.pitch=mix(s.pitch,s.vy*.026,STEP*7);
  s.dive=mix(s.dive,clamp(-s.vy/13,0,1),STEP*7);
  const skim=s.y<2.05;
  if(skim) {
    if(!s.skimming) emit(s,'dive');
    s.skim=Math.min(1,s.skim+STEP*1.7);
    charge(s,STEP*.31);
    addGale(s,STEP*18);
  } else if(s.skimming && s.skim>.45) {
    // Lift out of a sustained skim to convert its wake into a catapult.
    s.skips++;
    s.speed+=s.skim*7;
    s.score+=75;
    addGale(s,22);
    emit(s,'skip',{points:75});
  }
  if(!skim) s.skim=0;
  s.skimming=skim;
  // Close cliff/island edge skim builds Gale Charge smoothly!
  if(Math.abs(s.x)>=WIDTH-1.45 && s.speed>=22) {
    s.nearMissTime+=STEP;
    addGale(s,STEP*24);
  }
  const speed=23+zone(s)*2.9+(s.burst>0?11:0)+(s.surge>0?12:0)+(skim?3:0);
  s.speed=clamp(s.speed+(speed-s.speed)*STEP*1.35-s.vy*STEP*.57,16,s.surge>0?54:46);
  const prior=s.d;
  s.d+=STEP*s.speed;
  if(s.d>=row.d) {
    const f=(row.d-prior)/(s.d-prior);
    cross(s,row,mix(x,s.x,f),mix(y,s.y,f));
  }
  return s.events;
}

export function pilot(s) {
  const row=current(s);
  if(!row) return {};
  const g=row.gold || opening(row,s.t+.12);
  const time=(row.d-s.d)/s.speed;
  const arc=Math.sin(clamp(time/1.8,0,1)*Math.PI);
  const skim=row.low && time>.31;
  return {x:g.x+arc*1.8,y:skim?1.25:g.y+arc*.85,break:time<.47 && s.charge===1};
}
