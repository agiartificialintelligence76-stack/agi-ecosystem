import { at, landing, other } from './rules.js';
import { WIN } from './engine.js';

const lines = [];
for (let i=0; i<42; i++) for (const [x,y] of [[1,0],[0,1],[1,1],[-1,1]]) {
  const last = i%7+x*3;
  if (last>=0 && last<7 && (i/7|0)+3*y<6) lines.push([0,1,2,3].map(n=>i+n*(x+7*y)));
}

// Shift the landing rack by one detent, then let every unsupported stone fall.
// Map each destination to its starting cell for the animation and replay.
export function shift(cells,row,dir,who,animate=false) {
  const start = cells.slice(), from = animate ? new Int8Array(42).fill(-1) : null;
  for (let c=0;c<7;c++) {
    let h = 0;
    for (let r=0;r<6;r++) {
      const i = at(r===row ? (c-dir+7)%7 : c,r);
      if (!start[i]) continue;
      const j = at(c,h++);
      cells[j] = start[i]; if (from) from[j] = i;
    }
    while (h<6) cells[at(c,h++)] = 0;
  }
  let winner=0, line=null, rank=0;
  for (const run of lines) {
    let a=0,b=0;
    for (const i of run) if (cells[i]===who) a++; else if (cells[i]) b++;
    if (a===4 || b===4) {
      if (!winner || a===4) { winner = a===4 ? who : other(who); line=run; }
    }
    if (!b) rank += [0,1,9,72,0][a];
    if (!a) rank -= [0,1,9,72,0][b];
  }
  return { winner, line, rank, from };
}

// Depth-limited negamax, streaming successive depths to the attention display.
// Every ply has two possible rolls even when only one column is available.
export function searchBelt(_,cells,color,level,{seed=1,maxDepth=6,onDepth}={}) {
  const cap = Math.min([1,2,2,3,4,5][level],maxDepth);
  const cols=[3,2,4,1,5,0,6];
  let nodes=0,result;
  function visit(board,who,d,alpha,beta,root) {
    const dirs=[1,-1];
    let best=-Infinity;
    for (const c of cols) {
      const row = landing(board,c);
      if (row<0) continue;
      for (const dir of dirs) {
        const copy = board.slice();
        copy[at(c,row)]=who;
        const r=shift(copy,row,dir,who);
        nodes++;
        let score = r.winner ? (WIN-7+d)*(r.winner===who ? 1 : -1) :
          d===1 ? r.rank : -visit(copy,other(who),d-1,-beta,-alpha,null);
        if (root) {
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          if (level===0) score=seed%100;
          else if (!r.winner) score += (seed/4294967296-.5)*[0,118,24,10,2,0][level];
          root.scores[c]=Math.max(root.scores[c]??-Infinity,score);
          if (score>best) Object.assign(root,{move:c,best:c,dir,score});
        }
        best=Math.max(score,best);
        if (!root) {
          alpha=Math.max(alpha,best);
          if (alpha>=beta) return best;
        }
      }
    }
    return best===-Infinity ? 0 : best;
  }
  for (let depth=1;depth<=cap;depth++) {
    result={scores:Array(7).fill(null),depth,move:-1};
    visit(cells,color,depth,-Infinity,Infinity,result);
    result.nodes=nodes; onDepth?.(result);
  }
  return result;
}

export function beltArt(g,L,M,t) {
  const C=L.C, c=M.fall?.col ?? (M.hover<0 ? 3 : M.hover);
  const row=M.fall?.row ?? landing(M.cells,c);
  g.save();
  for (let r=0;r<6;r++) {
    const on=r===row && M.phase!=='end';
    const dir = M.wind;
    const color = on ? '#ffde53' : '#8a82ad';
    const y=L.cy(r);
    if (on) {
      g.strokeStyle=color; g.lineWidth=.034*C;
      g.setLineDash([C*.095,C*.12]); g.lineDashOffset=-dir*C*t*.38;
      for (const side of [-1,1]) {
        g.beginPath(); g.moveTo(L.cx(0)-C*.54,y+C*.463*side); g.lineTo(L.cx(6)+C*.54,y+C*.463*side); g.stroke();
      }
      g.setLineDash([]);
    }
    for (const end of [0,6]) {
      g.save(); g.translate(L.cx(end)+(end?1:-1)*C*.57,y); g.scale(C,C);
      g.fillStyle='#241536'; g.strokeStyle=color; g.lineWidth=.031;
      g.beginPath(); g.roundRect(-.16,-.356,.32,.712,.106); g.fill(); g.stroke();
      g.strokeStyle=color; g.lineWidth=.043;
      g.beginPath(); g.moveTo(-dir*.062,-.15); g.lineTo(dir*.062,0); g.lineTo(-dir*.062,.15); g.stroke();
      g.fillStyle=color;
      for (const dy of [-.25,.25]) { g.beginPath(); g.arc(0,dy,.033,0,Math.PI*2); g.fill(); }
      g.restore();
    }
  }
  g.restore();
}
