import { dailySeed, LEVELS, DX, DY } from './rules.js';

// Each score is a walk. A break between strokes is a pair of moths.
// All footprints become buds, so alternate routes can also solve a garden.
const beds = [
  [4,'0,1,2,3,7,11,10,9,13,12'],
  [4,'0,4,8,12,13,14,15,11,10,6,5,1,2,3'],
  [5,'20,15,10,5,0,1,2 24,23,18,13,12,7,8,9'],
  [5,'4,3,2,1,0,5,10,11,12,7,8 20,15,16,17,22,23,24,19,14'],
  [5,'12,11,10,5,0,1,6 19,24,23,22,21,16,17 4,3,2,7,8,13'],
  [6,'30,24,18,12,6,0,1,2,8,7 28,34,33,32,26,20,14,15,9,3,4,5,11,17,16'],
  [6,'0,1,2,8,14,13,7 33,34,35,29,23,17,11,10,9 30,24,25,19,20,26,27,21,15,16'],
  [6,'5,4,3,2,8,7,1,0,6,12,18,19 35,34,28,22,21,15,16,10,11,17 31,30,24,25,26,27,33'],
  [7,'42,43,36,29,28,21,14,7,0,1,2,9,8 47,48,41,34,33,32,25,18,17,16,23,22 6,5,12,11,10,3,4'],
  [7,'24,17,16,15,22,21,28,35,42,43,44,37,30 0,1,8,9,2,3,4,11,12,5,6,13,20,19 46,47,48,41,34,27,26,33,32,31,38,45'],
];

export function plot(seed,level) {
  const [n,score]=beds[level];
  const transform=((seed ^ Math.imul(level+1,0x9e3779b9))>>>5)%8;
  function cell(i) {
    let x=i%n,y=Math.floor(i/n);
    if (transform&1) x=n-1-x;
    if (transform&2) y=n-1-y;
    return transform&4 ? x*n+y : y*n+x;
  }
  const parts=score.split(' ').map(section=>section.split(',').map(cell));
  const order=parts.flat(), start=order[0], end=order.at(-1);
  const gates=parts.slice(1).map((p,i)=>[parts[i].at(-1),p[0]]);
  const buds=order.filter(i=>i!==start && i!==end && !gates.flat().includes(i));
  const dir=direction(n,start,order[1]);
  return {n,order,start,end,dir,gates,buds,prism:-1,mirrors:[],par:order.length-1-gates.length};
}

function direction(n,a,b) {
  return DX.findIndex((x,i)=>b%n-a%n===x && Math.floor(b/n)-Math.floor(a/n)===DY[i]);
}
export function flight({seed=1,day='',level=0}={}) {
  const s={
    firefly:true,seed:day?dailySeed(day):seed,day,score:0,total:0,perfect:0,done:false,
    moonStreak:0,bestMoonStreak:0,fullMoons:0,hintPulses:0,
  };
  plant(s,level);
  return s;
}

function plant(s,level) {
  Object.assign(s,{
    level,board:plot(s.seed,level),moves:0,hints:0,earned:0,
    unbroken:true,fullMoon:false,moonMult:1,pulseEarned:false,pulseCell:-1,
  });
  uproot(s);
}

export function uproot(s) {
  if (s.done || s.earned) return;
  if (s.moves > 0) s.unbroken = false;
  s.pulseCell = -1;
  s.thread=[s.board.start];
  s.light={lit:[],segments:[],solved:false};
}

export function back(s) {
  if (!s.light.segments.length || s.earned || s.done) return false;
  s.unbroken = false;
  s.pulseCell = -1;
  const last=s.light.segments.pop();
  if (last.jump!=null) s.thread.pop();
  if (s.board.buds.includes(s.thread.pop())) s.light.lit.pop();
  return true;
}

export function weave(s,i,assist=false) {
  const {board:b,thread,light}=s;
  const from=thread.at(-1), d=direction(b.n,from,i);
  if (s.done || s.earned || d<0 || !b.order.includes(i) || thread.includes(i)) return false;
  const jump=b.gates.find(g=>g.includes(i))?.find(k=>k!==i);
  if (i===b.end && thread.length!==b.order.length-1) return false;
  light.segments.push({from,to:i,d,color:Math.floor(thread.length/5)%3,jump});
  thread.push(i);
  if (jump!=null) thread.push(jump);
  else if (i!==b.end) light.lit.push(i);
  s.moves++;
  s.pulseCell = -1;
  if (assist) {
    s.hints++;
    s.unbroken = false;
  }
  if (i===b.end) {
    light.solved=true;
    const unbroken = Boolean(s.unbroken && !s.hints && s.moves === b.par);
    const base = Math.max(100,1000+b.buds.length*50-(s.moves-b.par)*25-s.hints*150);
    if (unbroken) {
      s.fullMoon = true;
      s.fullMoons++;
      s.moonStreak++;
      s.bestMoonStreak = Math.max(s.bestMoonStreak, s.moonStreak);
      s.moonMult = 1 + Math.min(1.5, (s.moonStreak - 1) * 0.25);
      s.earned = Math.round(base * s.moonMult) + 200;
      if (s.moonStreak >= 2 && s.hintPulses < 3) {
        s.hintPulses++;
        s.pulseEarned = true;
      }
    } else {
      s.fullMoon = false;
      s.moonStreak = 0;
      s.moonMult = 1;
      s.pulseEarned = false;
      s.earned = base;
    }
    s.score+=s.earned;
    s.total+=s.moves;
    if (!s.hints && s.moves===b.par) s.perfect++;
  }
  return true;
}

// Firefly Hint Pulse (earned from unbroken Moonbeam streaks): illuminates the next ideal flower with zero score cost.
export function hintPulse(s) {
  if (s.done || s.earned || s.hintPulses <= 0) return -1;
  const mismatch = s.thread.findIndex((v, i) => s.board.order[i] !== v);
  const nextCell = mismatch >= 0 ? s.board.order[Math.max(1, mismatch)] : s.board.order[s.thread.length];
  if (nextCell == null) return -1;
  s.hintPulses--;
  s.pulseCell = nextCell;
  return nextCell;
}

export function guide(s) {
  if (s.done || s.earned) return -1;
  // Backtrack to a known-good branch on request. Never charge for undo.
  const mismatch=s.thread.findIndex((v,i)=>s.board.order[i]!==v);
  if (mismatch>=0) while (s.thread.length>mismatch) back(s);
  return s.board.order[s.thread.length];
}
export function nextBed(s) {
  if (!s.light.solved || s.done) return;
  if (s.level+1===LEVELS) s.done=true;
  else plant(s,s.level+1);
}
