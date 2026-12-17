import { DAILY_SKIES, SIZE, x, y } from './rules.js';

const cells=Array.from({length:SIZE*SIZE},(_,i)=>i);
const filled=b=>cells.filter(i=>b[i]!=null);
const empty=()=>Array(36).fill(null);

// Signed distances in twice-cell units keep the half-cell creases exact.
function reflection(a,b,i) {
  const u=x(b)-x(a), v=y(b)-y(a);
  const dot=(x(a)+x(b)-2*x(i))*u+(y(a)+y(b)-2*y(i))*v;
  if (dot<=0) return i;
  const q=dot/(u*u+v*v), tx=x(i)+u*q, ty=y(i)+v*q;
  if (tx<0 || ty<0 || tx>=SIZE || ty>=SIZE || !Number.isInteger(tx) || !Number.isInteger(ty)) return -1;
  return tx+SIZE*ty;
}

export function project(board,nest,a,b) {
  if (board[a]==null || a===b || board[a]!==board[b]) return null;
  if (reflection(a,b,nest)!==nest) return null;
  const after=empty(), pairs=[], drift=[];
  for (const i of filled(board)) {
    const j=reflection(a,b,i);
    if (j<0 || (board[j]!=null && board[j]!==board[i])) return null;
    if (i===j) after[i]=after[i]??board[i];
    else if (board[j]!=null) {
      pairs.push([i,j]);
      after[j]=board[j]+1;
    } else {
      drift.push([i,j]);
      after[j]=board[i];
    }
  }
  return {a,b,board,after,pairs,drift,clear:filled(after).length===1};
}

// Grow a puzzle backwards out of a single sun. A reverse fold can
// divide a star, move it across the crease, or leave it in place.
export function nursery(seed,sky) {
  let state=(seed^Math.imul(0x9e3779b9,sky))>>>0;
  const rand=n=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return Math.floor(state*n/4294967296); };
  const nest=sky===1?22:[7,10,25,28,8,26][rand(6)];
  const rank=sky===1?2:sky<5?3:4;
  const steps=Math.min(7,2+Math.ceil((sky-1)*.7));
  let best;
  for(let trial=0;trial<8;trial++) {
    let board=empty();
    board[nest]=rank;
    const moves=[];
    while (moves.length<steps) {
      const occupied=filled(board);
      const options=[];
      for (const b of occupied) {
        if (board[b]===0) continue;
        for (const a of cells) {
          if (board[a]!=null || (sky<3 && x(a)!==x(b) && y(a)!==y(b))) continue;
          if (occupied.some(i=>reflection(a,b,i)!==i)) continue;
          const next=board.slice();
          for (const i of occupied) {
            const j=reflection(b,a,i);
            if (j<0 || j===i) continue;
            if (i===b || (board[i]>0 && rand(5)<(sky===1?5:3))) {
              next[j]=--next[i];
            } else if (i!==nest && sky>2 && rand(3)===0) {
              next[j]=next[i]; next[i]=null;
            }
          }
          const p=project(next,nest,a,b);
          if (p && p.after.every((k,i)=>k===board[i])) {
            const spread=Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b));
            options.push({next,a,b,weight:rand(25)+p.pairs.length*5+(spread===1?-4:0)});
          }
        }
      }
      if (!options.length) break;
      const {next,a,b}=options.sort((a,b)=>b.weight-a.weight)[0];
      moves.unshift([a,b]); board=next;
    }
    if (!best || moves.length>best.par || (moves.length===best.par && filled(board).length>filled(best.board).length))
      best={board,nest,moves,par:moves.length,rank};
    if (best.par===steps && filled(best.board).length>=Math.min(12,2**rank)) break;
  }
  return best;
}

function load(s,sky) {
  const chart=nursery(s.seed,sky);
  Object.assign(s,chart,{sky,history:[],used:0,folds:chart.par,wing:-1});
}

export function nova({seed=1,day='',mode='run'}={}) {
  const s={nova:true,seed,day,mode,score:0,perfect:0,pairs:0,cleared:0,bestFold:0,rewinds:0,goldenFolds:0,solarStreak:0,bestSolarStreak:0,over:false,won:false};
  load(s,1);
  return s;
}

export function undo(s) {
  if (s.over || !s.history.length) return false;
  const last=s.history.pop();
  Object.assign(s,last);
  s.rewinds++;
  return true;
}

export function fuse(s,a,b) {
  if (s.over) return null;
  const p=project(s.board,s.nest,a,b);
  if (!p) return null;
  const {board,score,bestFold,pairs,goldenFolds,sky,nest}=s;
  s.history.push({board,score,bestFold,pairs,goldenFolds});
  s.board=p.after;
  s.used++;
  s.folds=Math.max(0,s.par-s.used);
  const n=p.pairs.length;
  s.bestFold=Math.max(n,bestFold);
  s.pairs+=n;
  // Golden Constellation Fold: merging 3+ stars (2+ twin pairs) in one crisp fold triggers Constellation Resonance
  const goldenFold = n >= 2;
  const goldenBonus = goldenFold ? (n >= 3 ? 350 : 150) : 0;
  if (goldenFold) s.goldenFolds++;
  const perfect=p.clear && s.used<=s.par;
  let streakBonus = 0;
  if (p.clear) {
    if (perfect) {
      s.perfect++;
      s.solarStreak++;
      s.bestSolarStreak = Math.max(s.bestSolarStreak, s.solarStreak);
      if (s.solarStreak >= 2) streakBonus = s.solarStreak * 150;
    } else {
      s.solarStreak = 0;
    }
  }
  const clearPoints = p.clear ? Math.max(100, 1000 - 100 * Math.max(0, s.used - s.par)) + streakBonus : 0;
  const points = n * n * 100 + goldenBonus + clearPoints;
  s.score += points;
  const constellation = goldenFold ? p.pairs.map(([, dst]) => dst) : [];
  if (p.clear) {
    s.cleared++;
    if (s.mode==='daily' && sky===DAILY_SKIES) s.over=s.won=true;
    else load(s,sky+1);
  }
  return {...p,perfect,points,goldenFold,goldenBonus,streakBonus,solarStreak:s.solarStreak,constellation,sky,nest,wing:-1};
}
