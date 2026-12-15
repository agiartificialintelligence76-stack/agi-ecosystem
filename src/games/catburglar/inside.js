import { createRun, DAILY, hot, legal, makeRoom, SIZE } from './rules.js';

// Two sets of paws share the same beat. Only the kitten slides along
// a wall. The lead cat has to be able to take every requested step.
export function mirror(room, pos, pal, dest) {
  if (!legal(room, pos, dest)) return null;
  const q = pal + pos - dest;
  const next = legal(room, pal, q) ? q : pal;
  return next === dest ? null : next;
}

function unlocked(r, a, b, fish) {
  return fish && ((a === r.exit && b === r.key) || (b === r.exit && a === r.key));
}

// The planner searches both cats, the beam phase and both pickups. Store
// predecessors instead of copying whole candidate paths into the queue.
export function solve(r, state = {}, rich = false) {
  const queue = [{ a:state.pos ?? r.start, b:state.pal ?? r.partner, t:state.turn || 0,
    fish:!!state.fish, gem:!!state.gem, prev:null }];
  const seen = new Uint8Array(36*36*16);
  for (const p of queue) {
    const id = (p.a*36 + p.b)*16 + p.fish*8 + p.gem*4 + p.t%4;
    if (seen[id]) continue;
    seen[id] = 1;
    if (unlocked(r,p.a,p.b,p.fish)) {
      if (rich && !p.gem) continue;
      const path = [];
      for (let q=p; q.prev; q=q.prev) path.push(q.a);
      return path.reverse();
    }
    if (p.t >= r.limit) continue;
    for (const a of [p.a-SIZE,p.a+1,p.a+SIZE,p.a-1,p.a]) {
      const b = mirror(r,p.a,p.b,a);
      if (b == null || hot(r,a,p.t) || hot(r,b,p.t)) continue;
      queue.push({ a,b,t:p.t+1,fish:p.fish || a===r.fish || b===r.fish,
        gem:p.gem || a===r.gem || b===r.gem,prev:p });
    }
  }
  return null;
}

function setup(s) {
  for (let trial=0; trial<20; trial++) {
    const level = trial === 19 ? 1 : Math.min(s.level, 2+trial%4);
    const r = makeRoom(s.seed+trial,level);
    // A simple first gallery teaches the exit and plate together.
    if (level === 1) {
      Object.assign(r,{start:30, partner:5, exit:0, key:35, fish:18, gem:10,
        walls:[8,15,20,27], camera:15, scan:[[16,17],[21], [14,13], [9,3]],
        pads:Array(36).fill(null)});
      r.pads[25]=0; r.pads[16]=1;
    } else {
      // The pair visits two panels per beat. Thin the solo floor,
      // leaving more hazards as the heist climbs.
      let n=0;
      r.pads = r.pads.map(p=>p!=null && ++n <= Math.min(8,s.level+1) ? p : null);
      const free = Array.from({length:36},(_,i)=>i).filter(i=>
        !r.walls.includes(i) && ![r.exit,r.start,r.fish,r.gem].includes(i) && r.pads[i] == null);
      r.partner = free.filter(i=>!hot(r,i,0))[trial%5];
      const plates = free.filter(i=>i!==r.partner && !r.scan.flat().includes(i));
      r.key = plates[(s.seed + trial*7 + s.level)%plates.length];
      if (r.partner==null || r.key==null) continue;
    }
    r.limit=30;
    const path=solve(r);
    if (!path || path.length<5 || path.length>22) continue;
    const bonus=solve(r,{},true);
    if (!bonus) continue;
    r.par=path.length;
    r.limit=Math.max(path.length+Math.max(4,10-s.level),bonus.length+3);
    reset(s,r);
    return;
  }
  throw new Error('No paired escape');
}

function reset(s,r) {
  Object.assign(s,{ room:r,pos:r.start,pal:r.partner,turn:0,fish:false,gem:false,hinted:false,leap:false });
}

export function heist(opts) {
  const s=createRun(opts);
  s.duo=true;
  setup(s);
  return s;
}

export function sneak(s,to) {
  const {room,turn,level,pos,pal,fish,gem}=s;
  const next=mirror(room,pos,pal,to);
  if (s.over || next==null) return null;
  const e={room,turn,level,from:pos,to,pal,next,fish,gem,type:to===pos?'wait':'step',points:0};
  const alarm=hot(room,to,turn)||hot(room,next,turn);
  s.pos=to; s.pal=next; s.turn++;
  if (!fish && [to,next].includes(room.fish)) { s.fish=true; e.type='fish'; }
  if (!gem && [to,next].includes(room.gem)) { s.gem=true; e.type='gem'; }
  if (!alarm && unlocked(room,to,next,s.fish)) {
    e.type='escape';
    e.gem=s.gem;
    const perfect=!s.hinted && s.turn<=room.par;
    e.points=500+(room.limit-s.turn)*25+(s.gem?350:0)+(perfect?150:0);
    s.score+=e.points; s.cleared++;
    if (s.gem) s.gems++;
    if (perfect) s.perfect++;
    if (s.mode==='daily' && level===DAILY) s.won=s.over=true;
    else { s.level++; setup(s); }
  } else if (alarm || s.turn>=room.limit) {
    e.type=alarm?'caught':'timeout';
    if (--s.hearts===0) s.over=true;
    else reset(s,room);
  }
  return e;
}
