// All draws are resolved up front. Stopping a deal or changing the speed
// can only affect the presentation, never the cards or the score.
import { COLS, ROWS, NAMES } from './rules.js';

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

export function sequence(result, old, fast = false) {
  const cues = [];
  let won = 0, combo = 0;
  const rate = fast ? 1.22 : 1;
  const cue = (type, step, seconds, extra) => {
    cues.push({ type, step, combo, won, rate, seconds, ...extra });
  };
  for (const [index, step] of result.steps.entries()) {
    if (!index) cue('roll', step, fast ? .34 : .78, { old, sealedIndex: result.sealedIndex ?? -1, stormColumn: result.stormColumn ?? -1 });
    else cue('drop', step, fast ? .19 : .43, { distance: falls(result.steps[index - 1]) });
    if (!step.wins.length) continue;
    combo++;
    // The dealer calls each rank, highest first, then the multiplier once
    // for the entire hand. Keep the win lit until the voice finishes.
    for (const win of step.wins.slice().reverse()) {
      cue('light', step, .48 / rate, { win, call: NAMES[win.id].toLowerCase() });
    }
    won += step.points;
    const duration = step.mult === 1 ? .39 : step.mult === 2 ? .56 : .78;
    cue('strike', step, duration / rate, { call: step.mult > 1 ? step.mult : null });
    if (step.flipped.length) cue('flip', step, .48 / rate, { call: 'lucky' });
    else cue('burst', step, fast ? .1 : .2);
  }
  const final = result.steps.at(-1);
  if (won) cue('collect', final, (won >= 250 ? 1.35 : .54) * (fast ? .52 : 1));
  else if (!result.awarded) cue('rest', final, fast ? .15 : .36);
  if (result.awarded) cue('bonus', final, fast ? 1.06 : 1.85);
  if (result.bonus && !result.free) cue('finale', final, fast ? 1.48 : 2.22);
  return cues;
}
