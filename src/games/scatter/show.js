// Choreograph a resolved spin. Cancelling an animation or changing speed
// never consumes a random number, moves an award or rolls another board.
import { COLS, ROWS } from './rules.js';

export function falls(previous) {
  const distance = Array(COLS * ROWS);
  for (let col = 0; col < COLS; col++) {
    let holes = 0;
    for (let row = ROWS - 1; row >= 0; row--) {
      const i = row * COLS + col;
      if (previous.removed.includes(i)) holes++;
      else distance[i + holes * COLS] = holes;
    }
    for (let r = 0; r < holes; r++) distance[col + r * COLS] = holes;
  }
  return distance;
}

export function sequence(result, old, bank, fast) {
  const cues = [];
  let mult = bank, base = 0;
  const speed = fast ? .54 : 1;
  const cue = (type, step, seconds, extra) => {
    cues.push({ type, step, mult, base, seconds: seconds * speed, ...extra });
  };
  for (const [index, step] of result.steps.entries()) {
    if (index === 0) cue('roll', step, .96, { old });
    else cue('drop', step, .39, { distance: falls(result.steps[index - 1]) });
    // Only a scoring spin lights the orbs. An orb can fall several times
    // without another announcement. The new-arrival indices are unique.
    if (result.base) for (const i of step.arrivals) {
      const value = -step.board[i];
      if (value <= 0) continue;
      mult += value;
      const rate = fast ? 1.2 : 1;
      cue('strike', step, 0, { i, value, rate, seconds: (value >= 15 ? 1 : .86) / rate });
    }
    if (step.wins.length) {
      base += step.base;
      cue('light', step, .52);
      cue('burst', step, .25);
    }
  }
  const final = result.steps.at(-1);
  if (base) cue('collect', final, result.points >= 250 ? 1.42 : .82);
  else cue('rest', final, .32);
  if (result.awarded) cue('bonus', final, 0, { seconds: fast ? 1.26 : 1.92 });
  if (result.bonus && !result.free) cue('finale', final, 0, { seconds: fast ? 1.55 : 2.18 });
  return cues;
}
