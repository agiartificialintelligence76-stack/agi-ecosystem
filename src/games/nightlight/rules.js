// Routes use decimal xy coordinates. The first ray starts at the lamp.
// Branch routes start at the prism. Linked moth cells jump across the
// glasshouse without bending the beam. Other internal bends are mirrors.
const gardens = [
  { n: 4, rays: [[1, 21, 22, 30, 33]], gates: [[22, 30]], buds: [33], par: 1 },
  { n: 4, rays: [[0, 30, 33, 3]], buds: [32, 3], par: 2 },
  { n: 5, rays: [[2, 22, 20, 10, 11, 40, 44]], gates: [[11, 40]], buds: [21, 44], par: 3, extra: 1 },
  { n: 5, rays: [[0, 40, 44, 34, 13, 3, 4]], gates: [[34, 13]], buds: [42, 4], par: 3, extra: 1 },
  { n: 5, rays: [[2, 22], [22, 21, 33, 30, 40], [22, 24, 4]], gates: [[21, 33]], buds: [40, 4], par: 2, extra: 1 },
  { n: 6, rays: [[2, 32], [32, 30, 0, 1], [32, 35, 55, 51]], buds: [10, 1, 53, 51], par: 3, extra: 1 },
  { n: 6, rays: [[3, 23], [23, 20, 50, 52, 32], [23, 25, 5, 4]], buds: [40, 32, 4], par: 4, extra: 2 },
  { n: 6, rays: [[0, 50, 55, 45, 34, 4, 2, 33, 31, 11, 12]], gates: [[45, 34], [2, 33]], buds: [54, 24, 32, 12], par: 5, extra: 2 },
  { n: 6, rays: [[0, 20, 23], [23, 3, 1, 11], [23, 53, 55, 5, 4]], buds: [11, 43, 35, 4], par: 4, extra: 2 },
  { n: 6, rays: [[2, 22], [22, 21, 44, 40, 10, 11, 34, 35, 55], [22, 25, 5, 3, 13, 14]], gates: [[21, 44], [11, 34]], buds: [42, 20, 55, 15, 14], par: 6, extra: 1 },
];

export const LEVELS = gardens.length;
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];

export function dailySeed(day) {
  let hash = 2166136261;
  for (const ch of 'nightlight/' + day) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function trace(board, mask) {
  const { n, start, dir, mirrors, prism, buds } = board;
  const segments = [], lit = [], seen = new Set();
  const queue = [[start, dir, 0]];
  while (queue.length) {
    let [cell, d, color] = queue.pop();
    while (!seen.has(cell * 4 + d)) {
      seen.add(cell * 4 + d);
      const x = cell % n + DX[d], y = Math.floor(cell / n) + DY[d];
      const outside = x < 0 || x >= n || y < 0 || y >= n;
      const next = outside ? -1 : x + y * n;
      segments.push({ from: cell, to: next, d, color });
      if (outside || next === start) break;
      cell = next;
      const exit = board.portals?.[cell];
      if (exit != null) {
        segments.at(-1).jump = exit;
        cell = exit;
      }
      if (buds.includes(cell) && !lit.includes(cell)) lit.push(cell);
      if (cell === prism) {
        queue.push([cell, (d + 1) % 4, 1], [cell, (d + 3) % 4, 2]);
        break;
      }
      const index = mirrors.indexOf(cell);
      if (index >= 0) d ^= mask & (1 << index) ? 1 : 3;
    }
  }
  return { segments, lit, solved: lit.length === buds.length };
}

function bits(value) {
  let total = 0;
  for (; value; value &= value - 1) total++;
  return total;
}

export function nearest(board, mask) {
  let moves = Infinity, flip = -1;
  for (const goal of board.goals) {
    const delta = mask ^ goal;
    const distance = bits(delta);
    if (distance < moves) {
      moves = distance;
      flip = delta ? 31 - Math.clz32(delta & -delta) : -1;
    }
  }
  return { moves, flip };
}

export function makeBoard(seed, level) {
  const { n, rays, buds, par, extra = 0 } = gardens[level];
  let state = dailySeed(seed + '/' + level);
  const rand = max => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * max);
  };
  const symmetry = rand(8);
  function transform(xy) {
    let x = Math.floor(xy / 10), y = xy % 10;
    if (symmetry & 1) x = n - 1 - x;
    if (symmetry & 2) y = n - 1 - y;
    return symmetry & 4 ? y + x * n : x + y * n;
  }
  const paths = rays.map(path => path.map(transform));
  const [start, turn] = paths[0];
  const dir = start % n === turn % n ? (turn > start ? 1 : 3) : (turn > start ? 0 : 2);
  const portals = {};
  const gates = (gardens[level].gates || []).map(pair => pair.map(transform));
  for (const [a,b] of gates) {
    portals[a] = b;
    portals[b] = a;
  }
  const mirrors = paths.flatMap(path => path.slice(1, -1)).filter(cell => portals[cell] == null);
  const board = { n, start, dir, mirrors, portals, gates, prism: paths[1]?.[0] ?? -1, buds: buds.map(transform), par, goals: [] };
  // Keep all planted paths clear, including the cells between bends.
  const free = new Set(Array.from({ length: n * n }, (_, i) => i));
  for (const path of paths) {
    free.delete(path[0]);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if (portals[a] === b) { free.delete(b); continue; }
      const stride = Math.sign(b - a) * (a % n === b % n ? n : 1);
      for (let at = a; at !== b; at += stride) free.delete(at + stride);
    }
  }
  const empty = [...free];
  for (let i = 0; i < extra; i++) mirrors.push(...empty.splice(rand(empty.length), 1));
  // Exhaustively find every solution so alternate paths count and par is exact.
  const masks = Array.from({ length: 1 << mirrors.length }, (_, mask) => mask);
  board.goals = masks.filter(mask => trace(board, mask).solved);
  const candidates = masks.filter(mask => nearest(board, mask).moves === par);
  if (!candidates.length) throw new Error('Unreachable par for garden ' + level);
  board.initial = candidates[rand(candidates.length)];
  return board;
}

function load(run, level) {
  const board = makeBoard(run.seed, level);
  Object.assign(run, { level, board, mask: board.initial, moves: 0, hints: 0,
    light: trace(board, board.initial), earned: 0 });
  return run;
}

export function createRun({ seed = 1, day = '', level = 0 } = {}) {
  return load({ seed: day ? dailySeed(day) : seed, day, score: 0, total: 0, perfect: 0, done: false }, level);
}

// Horizontal moves read across rows and wrap through every mirror. Vertical
// moves jump to the closest column on the next populated row, skipping gaps.
export function neighbor({ n, mirrors }, index, key) {
  const cell = mirrors[index];
  const up = key === 'arrowup', down = key === 'arrowdown';
  const sign = up || key === 'arrowleft' ? -1 : 1;
  const row = i => Math.floor(i / n);
  const wrap = (delta, length) => ((sign * delta + length) % length) || length;
  let best = index, rank = Infinity;
  for (const [i, next] of mirrors.entries()) {
    const distance = up || down
      ? wrap(row(next) - row(cell), n) * n + Math.abs(next % n - cell % n)
      : wrap(next - cell, n * n);
    if (distance < rank) { best = i; rank = distance; }
  }
  return best;
}

export function flip(run, index, hint = false) {
  if (run.light.solved || !Number.isInteger(index) || index < 0 || index >= run.board.mirrors.length) return false;
  run.mask ^= 1 << index;
  run.moves++;
  if (hint) run.hints++;
  run.light = trace(run.board, run.mask);
  if (run.light.solved) {
    const extra = run.moves - run.board.par;
    run.earned = Math.max(100, 1000 + run.board.buds.length * 100 - extra * 50 - run.hints * 150);
    run.score += run.earned;
    run.total += run.moves;
    if (!extra && !run.hints) run.perfect++;
  }
  return true;
}

// Reset restores only the optics. Earlier turns and hints still count.
export function reset(run) {
  if (run.light.solved) return;
  run.mask = run.board.initial;
  run.light = trace(run.board, run.mask);
}

export function advance(run) {
  if (!run.light.solved || run.done) return;
  if (run.level + 1 === LEVELS) run.done = true;
  else load(run, run.level + 1);
}

export function shareText(run) {
  return 'NIGHTLIGHT ' + (run.day ? 'Daily Run ' + run.day : '· greenhouse run') +
    '\n' + run.score + ' points · ' + run.perfect + '/' + LEVELS + ' perfect gardens · ' + run.total + ' turns';
}
