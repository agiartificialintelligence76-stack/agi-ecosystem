import { PIECES, fitsAnywhere, fullLines, popcount } from './rules.js';

const turns = PIECES.map(p => PIECES.findIndex(q =>
  q.family === p.family && p.cells.every(([x, y]) => q.offs.includes(8 * x + p.h - 1 - y))));
export function rotate(s, slot) {
  const t = s.tray[slot];
  if (s.over || !(t >= 0)) return false;
  s.tray[slot] = turns[t];
  return t !== s.tray[slot];
}
export function canTurn(board, p) {
  let t = PIECES.indexOf(p);
  for (let i = 0; i < 4; i++, t = turns[t]) if (fitsAnywhere(board, PIECES[t])) return true;
  return false;
}

// Lay a stratum in a vacant shaft. Later shafts contain more iron, less headroom.
function dig(board, mine) {
  board.fill(0);
  const n = Math.min(6, 2 + mine.depth);
  for (let j = 0; j < n; j++) {
    const x = (j * 3 + mine.offset + mine.depth) % 8;
    const h = 2 + (j * 7 + mine.depth) % Math.min(4, mine.depth + 1);
    for (let k = 0; k < h; k++) board[x + 56 - k * 8] = 1 + (j + k) % 6;
    mine.ore.push(x + 64 - h * 8);
  }
  mine.total = n;
}

export function shaft(s) {
  s.mine = { depth: 1, offset: s.seed % 8, ore: [], bank: 0 };
  dig(s.board, s.mine);
  return s;
}

// A completed line releases the supports. Every surviving cell falls independently;
// a crystal that reaches the bottom is collected before the next avalanche.
export function gravity(board, a, mine) {
  if (!a.lines) return;
  const origin = Array.from(board, (_, i) => i);
  const before = mine.ore.length;
  a.falls = [];
  for (;;) {
    const gems = [];
    for (let x = 0; x < 8; x++) {
      let dest = x + 56;
      for (let i = dest; i >= 0; i -= 8) {
        if (!board[i]) continue;
        const gem = mine.ore.includes(i);
        const v = board[i];
        board[i] = 0;
        if (gem && dest >= 56) continue;
        if (gem) gems.push(dest);
        board[dest] = v;
        origin[dest] = origin[i];
        dest -= 8;
      }
    }
    mine.ore = gems;
    const { rows, cols } = fullLines(board);
    if (!(rows || cols)) break;
    a.lines += popcount(rows) + popcount(cols);
    for (let i = 0; i < 64; i++) if ((rows >> (i >> 3) | cols >> (i % 8)) & 1) {
      a.cleared.push({ i: origin[i], c: board[i] - 1 });
      board[i] = 0;
    }
  }
  a.dug = before - mine.ore.length;
  mine.bank += a.dug;
  if (!mine.ore.length) {
    mine.depth++;
    a.next = true;
    dig(board, mine);
  } else for (let i = 0; i < 64; i++) if (board[i] && origin[i] !== i) a.falls.push([i, origin[i]]);
}

// Granite silhouettes, a cable descent and the lamps of the pit.
export function quarry(g, L, t, depth) {
  const { W, H, C } = L;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0,'#263c56'); grad.addColorStop(.38,'#a04843');
  grad.addColorStop(.72,'#562847'); grad.addColorStop(1,'#231730');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.save(); g.scale(C, C);
  const w = W/C, h = H/C;
  for (let j = 0; j < 4; j++) {
    g.fillStyle = ['#fcaa5f42','#4e2344','#341e3e','#211730'][j];
    g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i < w + 1; i += .32) {
      const y = h * (.37 + j * .19) + Math.sin(i*.87 + j * 3 + depth)*1.32 + .25*Math.sin(i*13);
      g.lineTo(i, y); g.lineTo(i+.18, y);
    }
    g.lineTo(w,h); g.fill();
  }
  for (const k of [.1,.88]) {
    g.fillStyle = '#17142d';
    for (let j=0;j<2;j++) g.fillRect(w*k+j*.8,0,.047,h);
    for (let y = (t*.48)%4 - 2; y < h; y+=4) {
      g.fillRect(w*k-.12, y, 1.08, .91);
      g.fillStyle = '#ffa331'; g.fillRect(w*k+.15,y+.09,.55,.08);
      g.fillStyle = '#17142d';
    }
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = '#ffc0609c';
    g.fillRect(w * ((i*.618)%1), (h*32 + i*3.56 - (t*.48)%(h*30))%h, .034, .053);
  }
  g.restore();
}

export function shaftArt(g, L, mine) {
  const { C, gx, gy } = L;
  g.save(); g.translate(gx, gy); g.scale(C, C);
  g.lineWidth = .055;
  for (const y of [-.09, 8.09]) {
    g.fillStyle = '#412942'; g.fillRect(-.08, y - .08, 8.16, .16);
    g.strokeStyle = '#ffb23c';
    g.beginPath();
    for (let i = 0; i < 32; i++) {
      g.moveTo(i / 4, y + .072); g.lineTo(i / 4 + .12, y - .072);
    }
    g.stroke();
  }
  for (const sl of L.slots) {
    const x = (sl.x + sl.w - gx)/C - .42, y = (sl.y - gy)/C + .4;
    g.strokeStyle = '#ffbf31aa'; g.lineWidth = .048;
    g.beginPath(); g.arc(x,y,.17,.5,5.97); g.stroke();
    g.beginPath(); g.moveTo(x + .18,y-.18); g.lineTo(x+.18,y); g.lineTo(x+.067,y-.078); g.stroke();
  }
  const hue = ['#ffbf31', '#5affec', '#ff76bd'][(mine.depth - 1) % 3];
  g.fillStyle = '#221b36';
  g.beginPath(); g.roundRect(2.38, 7.89, 3.24, .45, .12); g.fill();
  g.textAlign = 'center'; g.font = 'bold .29px monospace';
  g.fillStyle = hue;
  g.fillText(`MINE ${mine.depth} · ${mine.total - mine.ore.length}/${mine.total}`, 4, 8.216);
  g.restore();
}

export function crystal(g, x, y, C, t, depth) {
  const ink = ['#ffb627', '#20dcb9', '#ee529d'][(depth - 1) % 3];
  g.save(); g.translate(x, y); g.scale(C, C);
  g.fillStyle = '#38213e'; g.strokeStyle = ink; g.lineWidth = .041;
  g.beginPath(); g.roundRect(-.443, -.443, .886, .886, .154); g.fill(); g.stroke();
  const poly = (fill, pts) => {
    g.fillStyle = fill; g.beginPath();
    for (const [a,b] of pts) g.lineTo(a,b);
    g.closePath(); g.fill();
  };
  g.translate(0, .032 * Math.sin(4 * t + x));
  poly(ink, [[-.385,-.09],[-.217,-.27],[.217,-.27],[.385,-.09],[0,.33]]);
  poly('#fff7dd', [[-.385,-.09],[-.217,-.27],[0,-.09]]);
  poly('#fff9', [[-.15,-.09],[.15,-.09],[0,.33]]);
  poly('#531c5244', [[.15,-.09],[.385,-.09],[0,.33]]);
  g.strokeStyle = '#fff9'; g.lineWidth = .027;
  g.beginPath(); g.moveTo(-.38,-.09); g.lineTo(.38,-.09); g.stroke();
  g.translate(.24, -.205); g.rotate(.16 * Math.sin(5*t));
  g.scale(.85 + .3 * Math.sin(t*4 + y), 1);
  poly('white', [[0,-.21],[.044,-.045],[.19,0],[.044,.03],[0,.2],[-.043,.03],[-.18,0],[-.043,-.045]]);
  g.restore();
}
