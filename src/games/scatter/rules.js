// Thunder Scatter. A seed determines every drop. Time, animation speed and
// whether the player heard the callouts have no effect on the next spin.
export const COLS = 6, ROWS = 5, SCATTER = 8;
export const NAMES = ['Jade', 'Sapphire', 'Amethyst', 'Ruby', 'Bell', 'Fan', 'Koi', 'Fox'];
export const MULTIPLIERS = [2, 3, 4, 5, 8, 10, 15, 20, 25, 50, 100];
export const BONUS_LIMIT = 20;

// Points per symbol group at 8–9, 10–11 and 12+ anywhere on the current board.
export const PAY = [
  [10, 20, 50], [15, 30, 75], [20, 40, 100], [25, 50, 125],
  [30, 60, 150], [40, 80, 200], [50, 100, 250], [80, 160, 400],
];

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x51ca77e2) >>> 0 };
}

export function create(seed = 1) {
  return { seed: seed >>> 0, rng: seed >>> 0, spins: 0, total: 0,
    free: 0, mult: 0, bonusTotal: 0, bonusLength: 0 };
}

// Mulberry32, keeping the cursor in the plain game state for exact replays.
function roll(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return Math.floor(((t ^ (t >>> 14)) >>> 0) * 1000 / 4294967296);
}

// Each refill has a freshly rolled favorite. All positions are independent
// given that favorite. These are cumulative weights out of 1,000.
const favoriteOdds = [240, 450, 630, 770, 870, 940, 980, 1000];
const orbOdds = [155, 315, 560, 785, 860, 920, 950, 973, 988, 996, 1000];
function pick(state, odds) {
  const draw = roll(state);
  return odds.findIndex(end => draw < end);
}

function drop(state, bonus, favorite) {
  const draw = roll(state);
  const drums = bonus ? 20 : 39;
  const specials = drums + (bonus ? 44 : 30);
  if (draw < drums) return SCATTER;
  if (draw < specials) return -MULTIPLIERS[pick(state, orbOdds)];
  // Give 16% of drops to the favorite and split the rest across all eight.
  const start = specials + 160;
  if (draw < start) return favorite;
  return Math.floor((draw - start) * NAMES.length / (1000 - start));
}

// Keep survivors in their own column, in order. A hole on the top edge
// identifies exactly one new symbol, which the renderer can drop into place.
function refill(state, bonus, last) {
  const board = Array(COLS * ROWS).fill(null);
  if (last) {
    const gone = new Set(last.removed);
    for (let col = 0; col < COLS; col++) {
      let bottom = col + (ROWS - 1) * COLS;
      for (let i = bottom; i >= 0; i -= COLS) {
        if (gone.has(i)) continue;
        board[bottom] = last.board[i];
        bottom -= COLS;
      }
    }
  }
  const favorite = pick(state, favoriteOdds);
  const arrivals = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== null) continue;
    arrivals.push(i);
    board[i] = drop(state, bonus, favorite);
  }
  return { board, arrivals, ...score(board) };
}

export function score(board) {
  const counts = Array(NAMES.length).fill(0);
  for (const id of board) if (id >= 0 && id < SCATTER) counts[id]++;
  const wins = [], removed = [];
  let base = 0;
  counts.forEach((count, id) => {
    if (count < 8) return;
    const points = PAY[id][count < 10 ? 0 : count < 12 ? 1 : 2];
    wins.push({ id, count, points });
    base += points;
  });
  for (let i = 0; i < board.length; i++) if (counts[board[i]] >= 8) removed.push(i);
  return { wins, removed, base };
}

export function spin(state) {
  const bonus = state.free > 0;
  if (bonus) state.free--;
  else {
    state.spins++;
    state.bonusTotal = 0;
    state.bonusLength = 0;
  }

  const steps = [];
  let last, base = 0;
  do {
    last = refill(state, bonus, last);
    steps.push(last);
    base += last.base;
  } while (last.removed.length);

  // Special symbols never clear. Count them once on the settled board,
  // including any that joined partway through a cascade.
  let scatters = 0, orbs = 0;
  for (const id of last.board) {
    if (id === SCATTER) scatters++;
    if (id < 0) orbs -= id;
  }
  // A miss preserves the previous bonus multiplier, without adding orbs.
  // Zero banked orbs means unmultiplied points, never an extra 1×.
  const mult = base ? Math.max(1, state.mult + orbs) : 1;
  const points = base * mult;
  state.total += points;
  if (bonus) {
    state.bonusTotal += points;
    if (base) state.mult += orbs;
  }

  // The cap applies to the entire bonus, including already used spins.
  const grant = bonus ? (scatters >= 3 ? 3 : 0) : (scatters >= 4 ? 8 : 0);
  const awarded = Math.min(grant, BONUS_LIMIT - state.bonusLength);
  state.bonusLength += awarded;
  state.free += awarded;
  if (!state.free) state.mult = 0;

  return { steps, points, base, mult, bonus, awarded, free: state.free,
    bonusTotal: state.bonusTotal, scatters };
}
