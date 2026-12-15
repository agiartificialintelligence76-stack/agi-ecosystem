// STARFOLD. The visible grid is a sheet of paper. Folding a onto b reflects
// all ink across their perpendicular bisector. Only coincident twins lift off.
// Use integer coordinates throughout. A replay is just a seed and a list of cell pairs.
export const SIZE = 6;
export const DAILY_SKIES = 8;
const cells = Array.from({ length: SIZE * SIZE }, (_, i) => i);
export const x = i => i % SIZE;
export const y = i => Math.floor(i / SIZE);

// Horizontal navigation visits every occupied cell, including isolated stars.
// Vertical navigation is a shortcut, favoring stars in the same column.
export function neighbor(board, cursor, key) {
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const step = key === 'ArrowRight' ? 1 : -1;
    for (let n = 1; n <= board.length; n++) {
      const i = (cursor + n * step + board.length) % board.length;
      if (board[i] != null) return i;
    }
    return cursor;
  }
  const dy = key === 'ArrowUp' ? -1 : 1;
  let next = cursor, best = Infinity;
  for (const [i, kind] of board.entries()) {
    if (kind == null) continue;
    const along = (y(i) - y(cursor)) * dy;
    const dist = along + Math.abs(x(i) - x(cursor)) * 2;
    if (along > 0 && dist < best) { best = dist; next = i; }
  }
  return next;
}

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x53af01d) >>> 0 };
}

// Relative to the crease, a and b have equal and opposite signed distances.
// Two segments share a crease iff they're parallel and their midpoints lie
// on the same perpendicular. No tolerance or floating-point angle buckets.
export function aligned(a, b, c, d) {
  const dx = x(b) - x(a), dy = y(b) - y(a);
  return a !== b && c !== d &&
    dx * (y(d) - y(c)) === dy * (x(d) - x(c)) &&
    dx * (x(c) + x(d) - x(a) - x(b)) + dy * (y(c) + y(d) - y(a) - y(b)) === 0;
}

export function preview(board, a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b ||
      board[a] == null || board[a] !== board[b]) return [];
  const pairs = [];
  for (const i of cells) {
    if (board[i] == null) continue;
    for (let j = i + 1; j < board.length; j++) {
      if (board[i] !== board[j] || !aligned(a, b, i, j)) continue;
      // Orient each hit from the lifted half of the page to the flat half.
      const forward = (x(j) - x(i)) * (x(b) - x(a)) + (y(j) - y(i)) * (y(b) - y(a)) > 0;
      pairs.push(forward ? [i, j] : [j, i]);
    }
  }
  return pairs;
}

function dice(seed) {
  let s = seed >>> 0;
  return n => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 4294967296) * n);
  };
}

function shuffled(items, rand) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Keep all the useful symmetry axes, including oblique ones for later skies.
// A player can always fold on ANY bisector, even one that only removes one pair.
const axes = [];
for (const i of cells) for (let j = i + 1; j < cells.length; j++) {
  let axis = axes.find(group => aligned(...group[0], i, j));
  if (!axis) axes.push(axis = []);
  axis.push([i, j]);
}

function pattern(sky) {
  if (sky === 1) return [3];
  if (sky === 2) return [2, 2];
  if (sky === 3) return [3, 2];
  if (sky <= 5) return [3, 2, 2];
  if (sky <= 7) return [3, 3, 2];
  return sky % 4 === 0 ? [4, 3, 2, 2] : [3, 3, 2, 2];
}

function verify(board, moves, sizes) {
  const left = board.slice();
  for (const [i, [a, b]] of moves.entries()) {
    const pairs = preview(left, a, b);
    // An unintended hit can strand another group. Reject this layout.
    if (pairs.length !== sizes[i]) return false;
    for (const [u, v] of pairs) left[u] = left[v] = null;
  }
  return true;
}

export function makeSky(seed, sky) {
  const rand = dice(seed ^ Math.imul(sky, 0x9e3779b9));
  const sizes = pattern(sky);
  const kinds = shuffled([0, 1, 2, 3], rand);
  const board = cells.map(() => null);
  const moves = [];
  if (sky === 1) {
    const flip = rand(2);
    const cell = (u, v) => flip ? u * SIZE + v : v * SIZE + u;
    for (const [i, [u, v]] of [[1, 1], [0, 3], [2, 4]].entries()) {
      const a = cell(u, v), b = cell(5 - u, v);
      board[a] = board[b] = kinds[i];
      if (!i) moves.push([a, b]);
    }
    return { board, moves };
  }
  const pool = axes.filter(group => {
    const [a, b] = group[0];
    return group.length > 1 && (sky >= 5 || x(a) === x(b) || y(a) === y(b) ||
      (sky >= 3 && Math.abs(x(b) - x(a)) === Math.abs(y(b) - y(a))));
  });
  for (let attempt = 0; attempt < 32; attempt++) {
    board.fill(null);
    moves.length = 0;
    const available = shuffled(pool, rand);
    for (const size of sizes) {
      while (available.length) {
        const free = available.pop().filter(([a, b]) => board[a] === null && board[b] === null);
        if (free.length < size) continue;
        const pairs = shuffled(free, rand).slice(0, size);
        const colors = shuffled(kinds, rand);
        for (const [i, [a, b]] of pairs.entries()) board[a] = board[b] = colors[i];
        moves.push(pairs[0]);
        break;
      }
    }
    if (moves.length === sizes.length && verify(board, moves, sizes)) return { board, moves };
  }
  // Guaranteed multi-fold fallback: four different vertical creases, each
  // assigned its own color. Two can share a row but never share a cell.
  board.fill(null);
  moves.length = 0;
  const rows = shuffled([0, 1, 2, 3, 4, 5], rand);
  for (const [i, count] of sizes.entries()) {
    const [u, v] = [[0, 1], [2, 3], [4, 5], [0, 2]][i];
    for (let k = 0; k < count; k++) {
      const offset = SIZE * rows[i === 3 ? k + 4 : k];
      board[offset + u] = board[offset + v] = kinds[i];
      if (!k) moves.push([offset + u, offset + v]);
    }
  }
  return { board, moves };
}

function deal(run, sky) {
  const { board, moves } = makeSky(run.seed, sky);
  run.sky = sky;
  run.board = board;
  run.par = moves.length;
  run.used = 0;
  run.wing = moves[0][0];
  run.echo = run.armed = false;
  run.folds = run.par + Math.min(3, run.folds + (sky % 3 === 0 ? 1 : 0));
}

export function createRun({ seed = 1, mode = 'run', day = '' } = {}) {
  const run = { seed: seed >>> 0, mode, day, score: 0, folds: 2, bestFold: 0,
    cranes: 0, rescued: 0, pairs: 0, chain: 0, perfect: 0, cleared: 0, over: false, won: false };
  deal(run, 1);
  return run;
}

// All the pairs on one crease are disjoint. Aiming can quote the actual reward
// before the paper moves, including the chain and the final par bonus.
export function forecast(run, pairs) {
  const n = pairs.length;
  if (run.over || !n) return null;
  const chain = n > 1 ? Math.min(5, run.chain + 1) : 0;
  const clear = run.board.filter(k => k !== null).length === n * 2;
  const perfect = clear && run.used + 1 <= run.par;
  const points = 100 * n * n + 50 * n * Math.max(0, chain - 1) + (perfect ? 250 : 0);
  return { chain, clear, perfect, points };
}

// A crane joins two different creases into a single move. Charge only
// once a valid first fold leaves ink on the page. A finishing fold or
// an invalid drop never wastes a bird.
export function arm(run) {
  if (run.over || !run.cranes || run.echo) return false;
  run.armed = !run.armed;
  return true;
}

export const liftsWing = (run, pairs) => pairs.some(([from]) => from === run.wing);

// Invalid drops cost nothing. Return the old sheet for animation so drawing
// and input never have to mutate a partially resolved turn.
export function fold(run, a, b) {
  if (run.over) return null;
  const pairs = preview(run.board, a, b);
  const n = pairs.length;
  if (!n) return null;
  const { chain, clear, perfect, points } = forecast(run, pairs);
  const { board, sky, wing } = run;
  const rescued = liftsWing(run,pairs);
  const first = run.armed && !clear && run.cranes > 0;
  if (first) run.cranes--;
  if (rescued) {
    run.cranes = Math.min(3,run.cranes + 1);
    run.rescued++;
  }
  run.echo = first;
  run.armed = false;
  run.board = board.slice();
  for (const [i, j] of pairs) run.board[i] = run.board[j] = null;
  if (run.board[wing] === null) run.wing = -1;
  if (!first) {
    run.folds--;
    run.used++;
  }
  run.pairs += n;
  run.bestFold = Math.max(n, run.bestFold);
  run.chain = chain;
  run.score += points;
  if (clear) {
    run.cleared++;
    if (perfect) run.perfect++;
    if (run.mode === 'daily' && sky === DAILY_SKIES) run.won = run.over = true;
    else deal(run, sky + 1);
  } else if (run.folds === 0) run.over = true;
  return { board, sky, wing, rescued, first, a, b, pairs, clear, perfect, points };
}
