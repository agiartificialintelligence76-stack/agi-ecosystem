// BLOCKCHAIN's run (2026-11-08): its state, a drop and its end, on top of ./rules.js and ./gen.js. Pure and seeded:
// the same seed and the same drops make the same run (tests/blockchain.test.js).
//
//   const s = createGame({ seed: 7 });           a new run: an empty board and its first tray of three
//   const r = play(s, slot, x, y);               the piece in tray slot 0-2 with its top-left cell at (x, y), or null
//   r.points, r.rows, r.cols, r.cleared, r.chain, r.perfect, r.dealt, r.over …   (what the screen animates)
import { canTurn, gravity } from './mine.js';
import { rng as dice } from '../kit/fx.js';
import { PIECE, PIECES, emptyBoard, filled, fits, fitsAnywhere, fitCount, apply, nextChain, multiplier, points } from './rules.js';
import { dealTray } from './gen.js';

export const VEIN_MOVES = 3;

// createGame({ seed, board, tray, turn }) → the run's state. `board` (64 cells) and `tray` (piece numbers) may be given
// (the demo's opening, tests); otherwise an empty board and a dealt tray.
export function createGame({ seed = 1, board = null, tray = null, turn = 0, roll = null } = {}) {
  const s = {
    seed, rng: roll || dice((seed >>> 0) || 1), board: board ? Uint8Array.from(board) : emptyBoard(), turn,
    tray: [-1, -1, -1],
    hold: -1, holdUsed: false, holdCount: 0,
    veinCharge: 0, veinMoves: 0, veinCount: 0,
    score: 0, chain: 0, misses: 0, bestChain: 0, lines: 0, pieces: 0, perfects: 0, cleared: 0, biggest: 0,
    over: false,
  };
  if (tray) s.tray = [0, 1, 2].map((k) => (tray[k] == null ? -1 : tray[k]));
  else deal(s);
  s.over = stuck(s);
  return s;
}
// Two sockets per tray. Use only legal landing cells and keep the dealer's random stream untouched.
export function wire(s) {
  const cells = new Set();
  for (const [, p] of inTray(s)) {
    for (let y = 0; y <= 8 - p.h; y++) for (let x = 0; x <= 8 - p.w; x++) {
      if (fits(s.board, p, x, y)) for (const d of p.offs) cells.add(y * 8 + x + d);
    }
  }
  const picks = [...cells];
  if (picks.length < 2) return [];
  const n = ((s.seed ^ (s.turn * 2654435761)) >>> 0) % picks.length;
  return [picks[n], picks[(n + Math.floor(picks.length / 2)) % picks.length]];
}

export function deal(s) {
  s.tray = dealTray(s.board, s.rng, s.turn);
  s.turn++;
  if (s.sockets) s.sockets = wire(s);
  return s.tray;
}
// the pieces still in the tray: [slot, piece]
export const inTray = (s) => s.tray.flatMap((t, slot) => (t >= 0 ? [[slot, PIECES[t]]] : []));
// no piece left in the tray (or available via hold swap) fits anywhere: the run is over
export const stuck = (s) => {
  const fit = s.mine ? canTurn : fitsAnywhere;
  if (inTray(s).some(([, p]) => fit(s.board, p))) return false;
  if (!s.holdUsed && s.hold >= 0 && inTray(s).length > 0 && fit(s.board, PIECES[s.hold])) return false;
  return true;
};
// how much room the tray has: the places its pieces fit, together (small: danger)
export const room = (s) => inTray(s).reduce((n, [, p]) => n + fitCount(s.board, p), 0);

// Tactical Hold/Swap piece (Tetris Grandmaster style): once per placement, reserve a tray piece or swap with the held piece.
export function holdPiece(s, slot) {
  if (s.over || s.holdUsed) return null;
  const idx = slot == null ? s.tray.findIndex((v) => v >= 0) : slot;
  if (idx < 0 || idx > 2) return null;
  const t = s.tray[idx];
  if (t == null || t < 0) return null;
  const prevHold = s.hold;
  let dealt = false;
  if (prevHold < 0) {
    s.hold = t;
    s.tray[idx] = -1;
    if (s.tray.every((v) => v < 0)) { deal(s); dealt = true; }
  } else {
    s.tray[idx] = prevHold;
    s.hold = t;
  }
  s.holdUsed = true;
  s.holdCount++;
  s.over = stuck(s);
  return { slot: idx, held: s.hold, trayPiece: s.tray[idx], swapped: prevHold >= 0, dealt, over: s.over };
}
export const swapHold = holdPiece;

// The forecast and committed drop use the same scoring rules. Pass a board copy to preview.
export function resolvePlacement(board, p, x, y, chain, misses, mine = null, veinActive = false) {
  const a = apply(board, p, x, y);
  if (mine) gravity(board, a, mine);
  const ch = nextChain(chain, misses, a.lines > 0);
  const perfect = a.lines > 0 && filled(board) === 0;
  const pts = points({ placed: a.placed.length, cleared: a.cleared.length, lines: a.lines, chain: ch.chain, perfect });
  let digReward = 0;
  if (a.dug) {
    digReward = a.dug * 180 + (a.next ? 500 : 0);
    pts.bonus += digReward; pts.total += digReward;
  }
  if (veinActive && (a.lines > 0 || a.dug > 0)) {
    const veinBonus = pts.clear + digReward;
    pts.bonus += veinBonus; pts.total += veinBonus;
  }
  return { a, ch, perfect, pts };
}

// Drop the piece in `slot` with its top-left at (x, y): → what happened (for the screen), or null if it can't go there
export function play(s, slot, x, y) {
  if (s.over) return null;
  const t = s.tray[slot];
  if (t == null || t < 0) return null;
  const p = PIECES[t];
  if (!fits(s.board, p, x, y)) return null;
  const chainBefore = s.chain;
  const veinWasActive = s.veinMoves > 0;
  const { a, ch, perfect, pts } = resolvePlacement(s.board, p, x, y, s.chain, s.misses, s.mine, veinWasActive);
  let bonus = false;
  if (s.sockets?.length) {
    s.sockets = s.sockets.filter(i => !a.placed.includes(i));
    bonus = !s.sockets.length;
  }
  s.tray[slot] = bonus ? PIECE['dot-0'] : -1;
  s.holdUsed = false;
  s.chain = ch.chain;
  s.misses = ch.misses;
  s.bestChain = Math.max(s.bestChain, s.chain);
  s.score += pts.total;
  s.lines += a.lines;
  s.pieces++;
  s.cleared += a.cleared.length;
  s.biggest = Math.max(s.biggest, a.lines);
  if (perfect) s.perfects++;
  // Core Vein Overload: clearing 2+ lines or lighting both sockets sparks a golden 2× surge!
  let veinTriggered = false;
  if (veinWasActive) {
    s.veinMoves = Math.max(0, s.veinMoves - 1);
    if (a.lines >= 2 || bonus) {
      s.veinMoves = Math.min(VEIN_MOVES, s.veinMoves + 2);
      veinTriggered = true;
    }
  } else if (a.lines >= 2 || bonus) {
    s.veinCharge = 0;
    s.veinMoves = VEIN_MOVES;
    s.veinCount++;
    veinTriggered = true;
  } else if (a.lines === 1 || a.dug > 0) {
    s.veinCharge = Math.min(1, s.veinCharge + (a.lines ? 0.35 : 0) + (a.dug ? 0.3 : 0));
    if (s.veinCharge >= 1) {
      s.veinCharge = 0;
      s.veinMoves = VEIN_MOVES;
      s.veinCount++;
      veinTriggered = true;
    }
  }
  let dealt = false;
  if (s.tray.every((v) => v < 0)) { deal(s); dealt = true; }
  s.over = stuck(s);
  return {
    ...(s.mine && { falls: a.falls, dug: a.dug, next: a.next }),
    slot, bonus, piece: t, x, y, color: p.color,
    placed: a.placed, rows: a.rows, cols: a.cols, lines: a.lines, cleared: a.cleared,
    chain: s.chain, chainBefore, misses: s.misses, broke: ch.broke, mult: a.lines ? multiplier(s.chain) : 0,
    perfect, points: pts.total, parts: pts, dealt, over: s.over, score: s.score,
    veinActive: veinWasActive, veinTriggered, veinMoves: s.veinMoves, veinCharge: s.veinCharge,
  };
}
