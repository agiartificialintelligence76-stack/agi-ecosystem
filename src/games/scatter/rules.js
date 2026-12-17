// Thunder Scatter. One seed determines every deal, flip and refill.
export const COLS = 5, ROWS = 4, SCATTER = 8, WILD = 9, GOLD = 10;
export const NAMES = ['Diamond', 'Club', 'Heart', 'Spade', 'Jack', 'Queen', 'King', 'Ace'];
export const BONUS_LIMIT = 20, STORM_MAX = 3, SEAL_COOLDOWN = 4;

// Points per way for matching 3, 4 or 5 columns from the left.
export const PAY = [
  [2, 5, 10], [3, 6, 12], [4, 8, 16], [5, 10, 20],
  [6, 15, 30], [8, 20, 40], [10, 25, 50], [15, 40, 80],
];

const BASE = Object.freeze([1, 2, 3, 5, 10]);
const FREE = Object.freeze([2, 4, 6, 10, 20]);
export function ladder(bonus) {
  return bonus ? FREE : BASE;
}

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x51ca77e2) >>> 0 };
}

export function create(seed = 1) {
  return {
    seed: seed >>> 0, rng: seed >>> 0, spins: 0, total: 0,
    free: 0, bonusTotal: 0, bonusLength: 0,
    stormCharge: 0, stormColumn: -1, stormTriggers: 0,
    sealCooldown: 0, sealedIndex: -1, sealedCard: null, sealsUsed: 0,
    lastBoard: null,
  };
}

export function canSeal(state) {
  return Boolean(state && !state.free && state.sealCooldown === 0);
}

// Tactically hold one card on the board for the next normal deal (once per 4 normal deals).
export function seal(state, index, board = state?.lastBoard) {
  if (!canSeal(state)) return false;
  if (index === null || index === -1 || index === state.sealedIndex) {
    state.sealedIndex = -1;
    state.sealedCard = null;
    return false;
  }
  if (!Number.isInteger(index) || index < 0 || index >= COLS * ROWS) return false;
  if (!Array.isArray(board) || board[index] == null) return false;
  state.sealedIndex = index;
  state.sealedCard = board[index];
  return true;
}

export function clearSeal(state) {
  if (!state) return;
  state.sealedIndex = -1;
  state.sealedCard = null;
}

export function scatterGrade(total) {
  if (total >= 12000) return 'S+';
  if (total >= 6000) return 'S';
  if (total >= 2600) return 'A';
  if (total >= 1000) return 'B';
  return 'C';
}

// Mulberry32, keeping the cursor in the plain game state for exact replays.
function roll(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return Math.floor(((t ^ (t >>> 14)) >>> 0) * 1000 / 4294967296);
}

// Cumulative weights for regular cards. Only the middle three columns
// can deal gold, so every winning way starts with a natural card.
const weights = [152, 302, 447, 587, 713, 824, 920, 1000];
function draw(state, bonus, col) {
  if (roll(state) < (bonus ? 18 : 29)) return SCATTER;
  const value = roll(state);
  const id = weights.findIndex(end => value < end);
  const gold = col > 0 && col < COLS - 1 && roll(state) < (bonus ? 185 : 80);
  return gold ? GOLD + id : id;
}

export function score(board) {
  const wins = [], hits = new Set();
  let base = 0;
  for (let id = 0; id < NAMES.length; id++) {
    const indices = [];
    let count = 0, ways = 1;
    for (let col = 0; col < COLS; col++) {
      const start = indices.length;
      for (let i = col; i < board.length; i += COLS) {
        const card = board[i];
        if (card === id || card === GOLD + id || card === WILD) indices.push(i);
      }
      const copies = indices.length - start;
      if (!copies) break;
      ways *= copies;
      count++;
    }
    if (count < 3) continue;
    const points = ways * PAY[id][count - 3];
    wins.push({ id, count, ways, points, indices });
    base += points;
    // A joker may pay for multiple ranks but can only leave the board once.
    for (const i of indices) hits.add(i);
  }

  const removed = [], flipped = [];
  for (let i = 0; i < board.length; i++) {
    if (hits.has(i)) (board[i] >= GOLD ? flipped : removed).push(i);
  }
  return { wins, removed, flipped, base };
}

// Flip winning gold in place, then apply gravity to all surviving cards.
// Keep snapshots intact for the renderer and deal only the gaps at the top.
function refill(state, bonus, last, opts = null) {
  const board = Array(COLS * ROWS).fill(null);
  if (last) {
    for (let col = 0; col < COLS; col++) {
      let bottom = col + (ROWS - 1) * COLS;
      for (let i = bottom; i >= 0; i -= COLS) {
        if (last.removed.includes(i)) continue;
        board[bottom] = last.flipped.includes(i) ? WILD : last.board[i];
        bottom -= COLS;
      }
    }
  } else if (opts && opts.sealedIndex >= 0 && opts.sealedCard != null) {
    board[opts.sealedIndex] = opts.sealedCard;
  }
  const arrivals = [];
  const crownCol = !last && opts ? opts.stormColumn : -1;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== null) continue;
    arrivals.push(i);
    let card = draw(state, bonus, i % COLS);
    if (crownCol >= 1 && crownCol < COLS - 1 && i % COLS === crownCol && card < NAMES.length) {
      card = GOLD + card;
    }
    board[i] = card;
  }
  return { board, arrivals, ...score(board) };
}

export function spin(state) {
  const bonus = state.free > 0;
  let sealedIndex = -1, sealedCard = null, stormColumn = -1;
  if (bonus) state.free--;
  else {
    state.spins++;
    state.bonusTotal = 0;
    state.bonusLength = 0;
    if (state.sealedIndex >= 0 && state.sealedCard != null && state.sealCooldown === 0) {
      sealedIndex = state.sealedIndex;
      sealedCard = state.sealedCard;
      state.sealedIndex = -1;
      state.sealedCard = null;
      state.sealCooldown = SEAL_COOLDOWN;
      state.sealsUsed++;
    } else if (state.sealCooldown > 0) {
      state.sealCooldown--;
    }
    if (state.stormColumn >= 1 && state.stormColumn < COLS - 1) {
      stormColumn = state.stormColumn;
      state.stormColumn = -1;
      state.stormCharge = 0;
      state.stormTriggers++;
    }
  }

  const steps = [], levels = ladder(bonus);
  let last, base = 0, points = 0, mult = levels[0];
  do {
    last = refill(state, bonus, last, last ? null : { sealedIndex, sealedCard, stormColumn });
    last.mult = levels[Math.min(steps.length, levels.length - 1)];
    last.points = last.base * last.mult;
    steps.push(last);
    if (last.points) mult = last.mult;
    base += last.base;
    points += last.points;
  } while (last.wins.length);

  state.total += points;
  if (bonus) state.bonusTotal += points;
  state.lastBoard = last.board.slice();

  // Every 2+ tumble cascade chain charges the Raijin Storm Crown for the next normal deal.
  const cascades = steps.length - 1;
  let stormCharged = false;
  if (cascades >= 2 && stormColumn < 0 && state.stormColumn < 0) {
    state.stormCharge = Math.min(STORM_MAX, state.stormCharge + 1);
    stormCharged = true;
    if (state.stormCharge >= STORM_MAX) {
      state.stormColumn = 1 + ((state.spins + state.stormTriggers) % 3);
    }
  }

  // Scatters survive every tumble. Count them once after the last refill.
  const scatters = last.board.filter(id => id === SCATTER).length;
  const grant = scatters < 3 ? 0 : bonus ? 5 : 10 + 2 * (scatters - 3);
  const awarded = Math.min(grant, BONUS_LIMIT - state.bonusLength);
  state.bonusLength += awarded;
  state.free += awarded;

  return {
    steps, points, base, mult, bonus, awarded, free: state.free,
    bonusTotal: state.bonusTotal, scatters,
    sealedIndex, stormColumn, stormCharged,
    stormCharge: state.stormCharge, nextStormColumn: state.stormColumn,
  };
}
