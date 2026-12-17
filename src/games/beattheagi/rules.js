// BEAT THE AGI (2026-11-08): the board as the game shows it, and the ladder's bookkeeping. Pure JavaScript (no DOM),
// tested in tests/beattheagi.test.js.
//
// `cells`: 42 numbers, index r * 7 + c, row 0 at the bottom; 0 empty, 1 pink (you, or the first player in pass &
// play), 2 mint (AGI-1, or the second player).
import { LEVELS, TOP } from './levels.js';

export const COLS = 7, ROWS = 6, CELLS = 42;
export const PINK = 1, MINT = 2;
export const other = (who) => (who === PINK ? MINT : PINK);
export const at = (c, r) => r * 7 + c;

export const emptyBoard = () => new Array(CELLS).fill(0);
// the row a stone dropped in `col` lands on (-1: the column is full)
export function landing(cells, col) {
  if (col < 0 || col >= COLS) return -1;
  for (let r = 0; r < ROWS; r++) if (!cells[at(col, r)]) return r;
  return -1;
}
// Arrow keys skip filled columns. The first arrow starts near the centre.
export function nextColumn(cells, from, dir) {
  if (dir !== 1 && dir !== -1) return from;
  if (from < 0) {
    for (let d = 0; d <= 3; d++) {
      if (landing(cells, 3 + d * dir) >= 0) return 3 + d * dir;
      if (landing(cells, 3 - d * dir) >= 0) return 3 - d * dir;
    }
    return -1;
  }
  for (let c = from + dir; c >= 0 && c < COLS; c += dir) {
    if (landing(cells, c) >= 0) return c;
  }
  return from;
}
export const legalCols = (cells) => [0, 1, 2, 3, 4, 5, 6].filter((c) => !cells[at(c, ROWS - 1)]);
export const isFull = (cells) => legalCols(cells).length === 0;
export const count = (cells) => cells.reduce((n, v) => n + (v ? 1 : 0), 0);

// The four (or more) in a row through cell (c, r) for its owner, longest first, as cell indexes in order along the
// line; null when there's none.
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
export function lineThrough(cells, c, r) {
  const who = cells[at(c, r)];
  if (!who) return null;
  let found = null;
  for (const [dx, dy] of DIRS) {
    const run = [at(c, r)];
    for (let k = 1; ; k++) {
      const x = c + dx * k, y = r + dy * k;
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS || cells[at(x, y)] !== who) break;
      run.push(at(x, y));
    }
    for (let k = 1; ; k++) {
      const x = c - dx * k, y = r - dy * k;
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS || cells[at(x, y)] !== who) break;
      run.unshift(at(x, y));
    }
    if (run.length >= 4 && (!found || run.length > found.length)) found = run;
  }
  return found;
}
// any four on the board: { who, line } or null
export function findFour(cells) {
  for (let i = 0; i < CELLS; i++) {
    if (!cells[i]) continue;
    const line = lineThrough(cells, i % 7, (i / 7) | 0);
    if (line) return { who: cells[i], line };
  }
  return null;
}

// Drop a stone: → { row, line (a four through it or null), full (the board is full) } or null if the column is full
export function drop(cells, col, who) {
  const row = landing(cells, col);
  if (row < 0) return null;
  cells[at(col, row)] = who;
  return { row, line: lineThrough(cells, col, row), full: isFull(cells) };
}

// The empty cells `who` could fill right now to make four (her threats, for the training wheels)
export function threatsNow(cells, who) {
  const out = [];
  for (const c of legalCols(cells)) {
    const r = landing(cells, c);
    cells[at(c, r)] = who;
    const line = lineThrough(cells, c, r);
    if (line) out.push({ col: c, row: r, line });
    cells[at(c, r)] = 0;
  }
  return out;
}
// Every empty cell (playable or not) that would make four for `who` (to see a threat being built)
export function winningCells(cells, who) {
  const out = [];
  for (let i = 0; i < CELLS; i++) {
    if (cells[i]) continue;
    cells[i] = who;
    if (lineThrough(cells, i % 7, (i / 7) | 0)) out.push(i);
    cells[i] = 0;
  }
  return out;
}

// Pure deterministic Double-Threat (Fork) detection for classic gravity boards
export function detectFork(cells, who) {
  const threats = threatsNow(cells, who);
  return { isFork: threats.length >= 2, count: threats.length, threats };
}

// Pure deterministic Grandmaster Streak & Crown Bonus calculator
export function grandmasterBonus({ forks = 0, cascade = false, level = 0, streak = 0, result = 'win', mastery = 0 } = {}) {
  const f = Math.max(0, Math.floor(forks));
  const s = Math.max(0, Math.floor(streak));
  const m = Number.isFinite(mastery) ? Math.max(0, Math.min(1, mastery)) : 0;
  const overdrive = m >= 1 || s >= 2;
  const mult = +(1 + Math.min(2, s * 0.25 + (overdrive ? 0.5 : 0))).toFixed(2);
  const base = result === 'win' ? (level + 1) * 200 : result === 'draw' ? 100 : 0;
  const rawCrown = f * 150 + (cascade && result === 'win' ? 250 : 0);
  const crownBonus = Math.round(rawCrown * mult);
  const totalScore = Math.round((base + rawCrown) * mult);
  const overdriveGain = +(
    (result === 'win' ? 0.3 : result === 'draw' ? 0.12 : 0) +
    f * 0.28 +
    (cascade && result === 'win' ? 0.36 : 0)
  ).toFixed(3);
  const nextMastery = result === 'loss'
    ? +(Math.max(0, m * 0.45 + f * 0.18)).toFixed(3)
    : +Math.min(1, m + overdriveGain).toFixed(3);
  const nextStreak = result === 'win' ? s + 1 : result === 'draw' ? s : 0;
  const rank = totalScore >= 1450 ? 'S+' : totalScore >= 900 ? 'S' : totalScore >= 500 ? 'A' : totalScore >= 200 ? 'B' : 'C';
  return { crownBonus, totalScore, overdriveGain, nextMastery, nextStreak, mult, overdrive, rank };
}

// A board from a picture (tests, the demo's openings): rows top first, '.' empty, 'x' pink, 'o' mint
export function fromPicture(rows) {
  const cells = emptyBoard();
  rows.forEach((row, i) => {
    const r = ROWS - 1 - i;
    [...row].forEach((ch, c) => { cells[at(c, r)] = ch === 'x' ? PINK : ch === 'o' ? MINT : 0; });
  });
  return cells;
}
export const toPicture = (cells) => Array.from({ length: ROWS }, (_, i) => {
  const r = ROWS - 1 - i;
  return Array.from({ length: COLS }, (_, c) => '.xo'[cells[at(c, r)]]).join('');
});

// ---------- the ladder's save ----------
// { unlocked: 0..5 (the highest level she'll play), level (the one picked), starter: 'you' | 'her' | 'swap',
//   stats: { [id]: { w, d, l, streak, best } }, agiWins, firstStarter, crown, mastery, gmStreak }
export function readSave(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stats = {};
  for (const L of LEVELS) {
    const x = s.stats?.[L.id] || {};
    stats[L.id] = { w: num(x.w), d: num(x.d), l: num(x.l), streak: num(x.streak), best: num(x.best) };
  }
  const unlocked = Math.min(TOP, num(s.unlocked));
  const m = Number(s.mastery);
  return {
    unlocked,
    level: Math.min(unlocked, num(s.level ?? unlocked)),
    starter: ['you', 'her', 'swap'].includes(s.starter) ? s.starter : 'you',
    stats,
    agiWins: num(s.agiWins),
    encore: num(s.encore),
    lastFirst: s.lastFirst === 'her' ? 'her' : 'you',
    pp: { pink: num(s.pp?.pink), mint: num(s.pp?.mint), draws: num(s.pp?.draws) },
    crown: num(s.crown),
    mastery: Number.isFinite(m) ? Math.max(0, Math.min(1, m)) : 0,
    gmStreak: num(s.gmStreak),
  };
}
function num(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }

// A game at `level` ended ('win' | 'draw' | 'loss', from the player's side) → the new save and what changed
export function recordResult(save, level, result, extra = {}) {
  const s = readSave(save);
  const id = LEVELS[level].id;
  const st = s.stats[id];
  if (result === 'win') { st.w++; st.streak++; st.best = Math.max(st.best, st.streak); }
  else if (result === 'draw') { st.d++; }
  else { st.l++; st.streak = 0; }
  let promoted = false, firstAgi = false;
  if (result === 'win' && level === s.unlocked && level < TOP) { s.unlocked = level + 1; promoted = true; }
  if (result === 'win' && level === TOP) { firstAgi = s.agiWins === 0; s.agiWins++; }
  const gm = grandmasterBonus({
    forks: extra.forks || 0,
    cascade: Boolean(extra.cascade),
    level,
    streak: s.gmStreak,
    result,
    mastery: s.mastery,
  });
  s.crown += gm.crownBonus;
  s.mastery = gm.nextMastery;
  s.gmStreak = gm.nextStreak;
  return { save: s, promoted, firstAgi, next: promoted ? level + 1 : null, stats: st, gm };
}

// who starts the next game at this level: the player's choice, or turns
export function firstMover(save, { rematch = false } = {}) {
  const s = readSave(save);
  if (s.starter === 'you') return 'you';
  if (s.starter === 'her') return 'her';
  return rematch ? (s.lastFirst === 'you' ? 'her' : 'you') : s.lastFirst;
}
export const record = (st) => `${st.w}-${st.d}-${st.l}`;
