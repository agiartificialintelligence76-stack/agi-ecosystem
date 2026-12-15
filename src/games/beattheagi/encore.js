import { Match } from './match.js';
import { emptyBoard, drop, legalCols, PINK, MINT } from './rules.js';

// Encoded as legal opening moves so a board can never contain floating stones.
export function position(opening) {
  const cells = emptyBoard();
  for (let i = 0; i < opening.length; i++) {
    const result = drop(cells, Number(opening[i]) - 1, i % 2 ? MINT : PINK);
    if (!result || result.line) throw Error('Invalid opening: ' + opening);
  }
  return cells;
}

// A puzzle is solved only if pink can force a win against *every* answer in
// the remaining drops. Mint prefers a counter-win, then the longest defence.
export function tactics(cells, left, turn = PINK) {
  const moves = [];
  let nodes = 0;
  let best = -1, value = turn === PINK ? -Infinity : Infinity;
  for (const col of legalCols(cells)) {
    const copy = cells.slice();
    const placed = drop(copy, col, turn);
    const next = turn === PINK ? MINT : PINK;
    const remain = left - (turn === PINK ? 1 : 0);
    let score;
    if (placed.line) score = turn === PINK ? left : -1;
    else if (!remain || placed.full) score = 0;
    else {
      const future = tactics(copy, remain, next);
      nodes += future.nodes;
      score = future.value;
    }
    nodes++;
    moves.push({col, score});
    if (turn === PINK ? score > value : score < value) { value = score; best = col; }
  }
  return { moves, best, value, nodes };
}

export function encoreMatch(i, events = {}) {
  const { opening, limit } = ENCORES[i];
  const hooks = { ...events };
  hooks.think = ({ cells, onDone, onDepth }) => {
    const left = limit - Math.ceil(match.history.length / 2);
    const { best, value, moves, nodes } = tactics(cells, left, MINT);
    const scores = Array(7).fill(null);
    for (const move of moves) scores[move.col] = -200 * move.score;
    const depth = left * 2;
    onDepth({ scores, depth, best, nodes, score: -200 * value });
    onDone({ move: best, nodes, score: -200 * value, depth });
  };
  const match = new Match({ mode: 'encore', cells: position(opening), humans: { [PINK]: true },
    turn: PINK, level: 2, seed: i + 1, limit, hooks });
  return match;
}

// Each set has one unique winning first drop. Later sets require a fork or a forced block.
export const ENCORES = [
  { opening: '41542424', limit: 1 },
  { opening: '341643345412613622', limit: 1 },
  { opening: '344561157733634234', limit: 1 },
  { opening: '7352663157676766', limit: 1 },
  { opening: '732521736731145436', limit: 1 },
  { opening: '3313524114', limit: 1 },
  { opening: '1567532267411611', limit: 2 },
  { opening: '65411112614136', limit: 2 },
  { opening: '46456567311327', limit: 2 },
  { opening: '41621713357624', limit: 2 },
  { opening: '2445137127774763', limit: 2 },
  { opening: '575624255531', limit: 2 },
  { opening: '6662115163747552', limit: 3 },
  { opening: '612265624157142117463626', limit: 3 },
  { opening: '326152547716677446', limit: 3 },
  { opening: '244415116744', limit: 3 },
  { opening: '13477655567265772544652676', limit: 3 },
  { opening: '6126357657411224', limit: 3 },
];
