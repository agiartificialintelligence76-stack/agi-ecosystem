// A turn is a short program of permutations. No fall or bug clock until commit.
import { findGroups, W, H, turn } from './rules.js';

export function spool(run) {
  run.deck = { left: Math.max(1, 2 + (run.patches.overclock || 0) - Number(!!run.slow)), used: 0,
    horiz: false, vert: false,
    sockets: [(7 + run.turns * 7) % 30, (23 + run.turns * 7) % 30] };
}

export function reel(cells, start, vertical, steps) {
  const n = vertical ? H : W;
  const first = vertical ? start % W : start - start % W;
  const track = Array.from({ length: n }, (_, j) => first + (vertical ? j * W : j))
    .filter(i => !cells[i].lock);
  const out = cells.slice();
  const offset = track.length && (steps % track.length + track.length) % track.length;
  if (offset) track.forEach((i,j) => { out[track[(j + offset) % track.length]] = cells[i]; });
  return { cells: out, offset, start, vertical, steps, track, groups: findGroups(out) };
}

export function power(deck, groups) {
  const lit = deck.sockets.filter(i => groups.some(g => g.cells.includes(i)));
  return { mode: [null, 'patch', 'power'][lit.length], lit };
}

export function thread(run, shift) {
  if (run.over || run.offer || (!shift?.offset && !run.deck.used)) return null;
  if (shift?.offset) {
    run.cells = shift.cells;
    run.deck.used++;
    if (shift.vertical) run.deck.vert = true;
    else run.deck.horiz = true;
    if (--run.deck.left > 0) return null;
  }
  const pwr = power(run.deck, findGroups(run.cells));
  const timeline = turn(run, [], { ...pwr, crossAxis: Boolean(run.deck.horiz && run.deck.vert) });
  spool(run);
  return timeline;
}

// Try every basic cyclic permutation. Avoid erasing a combo already on the tape.
export function bestReel(run) {
  let best = null, value = -1;
  function score(groups) {
    return groups.reduce((sum,g) => sum + g.cells.length + 3, 0)
      + ({ patch: 2, power: 7 }[power(run.deck, groups).mode] || 0);
  }
  for (const vertical of [false, true]) {
    for (let i = 0; i < (vertical ? W : H); i++) {
      for (let n = 1; n <= (vertical ? H : W) / 2; n++) {
        for (const steps of [n,-n]) {
          const start = vertical ? i + (steps > 0 ? 0 : H - 1)*W : i*W + (steps > 0 ? 0 : W - 1);
          const move = reel(run.cells, start, vertical, steps);
          const v = score(move.groups);
          if (move.offset && v > value) { value = v; best = move; }
        }
      }
    }
  }
  if (run.deck.used && score(findGroups(run.cells)) >= value) return null;
  return best;
}
