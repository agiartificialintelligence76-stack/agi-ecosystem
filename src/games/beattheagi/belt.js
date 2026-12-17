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

export function isSlipstreamCascade(spin, dropRow = -1) {
  if (!spin?.winner || !spin.line || !spin.from) return false;
  for (const i of spin.line) {
    const src = spin.from[i];
    if (src < 0) continue;
    const sc = src % 7, sr = (src / 7) | 0;
    const dc = i % 7, dr = (i / 7) | 0;
    if (dr !== sr) return true;
    if (Math.abs(dc - sc) > 1) return true;
    if (dropRow >= 0 && dr !== dropRow && dc !== sc) return true;
  }
  return false;
}

export function cascadeDrops(spin) {
  if (!spin?.from) return 0;
  let drops = 0;
  for (let i = 0; i < 42; i++) {
    const src = spin.from[i];
    if (src >= 0 && ((src / 7) | 0) !== ((i / 7) | 0)) drops++;
  }
  return drops;
}

export function detectSlipstreamFork(cells, who) {
  const threats = [];
  const winCols = new Set();
  for (let c = 0; c < 7; c++) {
    const row = landing(cells, c);
    if (row < 0) continue;
    for (const dir of [1, -1]) {
      const copy = cells.slice();
      copy[at(c, row)] = who;
      const r = shift(copy, row, dir, who, true);
      if (r.winner === who) {
        threats.push({ col: c, row, dir, line: r.line, cascade: isSlipstreamCascade(r, row) });
        winCols.add(c);
      }
    }
  }
  return { isFork: winCols.size >= 2, count: winCols.size, threats };
}

export function beltArt(g,L,M,t) {
  const C=L.C, c=M.fall?.col ?? (M.hover<0 ? 3 : M.hover);
  const row=M.fall?.row ?? landing(M.cells,c);
  g.save();
  for (let r=0;r<6;r++) {
    const on=r===row && M.phase!=='end';
    const dir = M.wind;
    const color = on ? '#ffe27a' : '#8e7c58';
    const y=L.cy(r);
    if (on) {
      // Soft golden astral slipstream band across the active row
      const x0 = L.cx(0) - C * .54, x1 = L.cx(6) + C * .54;
      const band = g.createLinearGradient(x0, y, x1, y);
      band.addColorStop(0, 'rgba(255, 212, 92, 0.04)');
      band.addColorStop(0.5, 'rgba(255, 212, 92, 0.16)');
      band.addColorStop(1, 'rgba(255, 212, 92, 0.04)');
      g.fillStyle = band;
      g.fillRect(x0, y - C * .46, x1 - x0, C * .92);

      // Glowing twin golden slipstream rails
      g.save();
      g.shadowColor = '#ffc933';
      g.shadowBlur = C * .18;
      g.strokeStyle = color; g.lineWidth = .04 * C;
      g.setLineDash([C * .12, C * .11]); g.lineDashOffset = -dir * C * t * .55;
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(x0, y + C * .465 * side); g.lineTo(x1, y + C * .465 * side); g.stroke();
      }
      g.setLineDash([]);
      g.restore();

      // Animated luminous golden directional chevrons gliding along the row
      g.save();
      g.strokeStyle = '#fff3b8';
      g.lineWidth = Math.max(1.8, C * .042);
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let k = 0; k < 6; k++) {
        const phase = ((k / 6) + (t * .42 * dir) % 1 + 1) % 1;
        const ax = x0 + (x1 - x0) * (0.06 + 0.88 * phase);
        const edgeFade = Math.sin(phase * Math.PI);
        g.globalAlpha = 0.22 + 0.42 * edgeFade;
        g.beginPath();
        g.moveTo(ax - dir * C * .08, y - C * .14);
        g.lineTo(ax + dir * C * .08, y);
        g.lineTo(ax - dir * C * .08, y + C * .14);
        g.stroke();
      }
      g.restore();
    }
    for (const end of [0,6]) {
      g.save(); g.translate(L.cx(end)+(end?1:-1)*C*.58,y); g.scale(C,C);
      if (on) { g.shadowColor = '#ffc933'; g.shadowBlur = C * .2; }
      g.fillStyle = on ? '#1f1436' : '#161028';
      g.strokeStyle = color; g.lineWidth = on ? .04 : .026;
      g.beginPath(); g.roundRect(-.17,-.36,.34,.72,.11); g.fill(); g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = on ? '#fff5c4' : color; g.lineWidth = on ? .05 : .038;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-dir*.068,-.155); g.lineTo(dir*.072,0); g.lineTo(-dir*.068,.155); g.stroke();
      g.fillStyle = color;
      for (const dy of [-.255,.255]) { g.beginPath(); g.arc(0,dy,.034,0,Math.PI*2); g.fill(); }
      g.restore();
    }
  }
  g.restore();
}
