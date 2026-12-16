import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, say, shareText } from '../src/games/scatter/lines.js';
import { checkLines } from './helpers/agi1-lines.js';
import { sequence } from '../src/games/scatter/show.js';
import {
  COLS, ROWS, SCATTER, WILD, GOLD, NAMES, PAY, BONUS_LIMIT, dailySeed, create, spin, score, ladder,
} from '../src/games/scatter/rules.js';

test('Thunder Scatter replays from a seed or saved cursor, including a bonus in progress', () => {
  const a = create(1602467), b = create(1602467);
  assert.deepEqual(spin(a), spin(b));
  assert.equal(a.free, 10);
  const saved = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 100; i++) assert.deepEqual(spin(a), spin(saved));
  assert.deepEqual(a, saved);
  assert.notDeepEqual(spin(create(0)), spin(create(1)));
  const before = dailySeed(new Date('2026-12-16T23:59:59Z'));
  assert.deepEqual(before, dailySeed(new Date('2026-12-17T07:59:59+08:00')));
  assert.equal(before.day, '2026-12-16');
  assert.notEqual(before.seed, dailySeed(new Date('2026-12-17T00:00:00Z')).seed);
});

test('only the longest match of at least three consecutive columns from the left pays', () => {
  assert.deepEqual([COLS, ROWS, NAMES.length], [5, 4, 8]);
  for (const id of NAMES.keys()) {
    const board = Array(20).fill(id);
    for (let count = 5; count >= 0; count--) {
      const { wins, removed, flipped, base } = score(board);
      const ways = 4 ** count;
      assert.equal(wins.length, Number(count >= 3));
      assert.equal(base, count < 3 ? 0 : PAY[id][count - 3] * ways);
      if (count >= 3) {
        assert.equal(wins[0].count, count);
        assert.equal(wins[0].ways, ways);
      }
      assert.equal(removed.length, count < 3 ? 0 : 4 * count);
      assert.deepEqual(flipped, []);
      if (count) for (let i = count - 1; i < 20; i += 5) board[i] = SCATTER;
    }
    // Four full columns starting at the second column cannot win.
    assert.equal(score(board.map((_, i) => i % 5 ? id : SCATTER)).base, 0);
  }
});

test('hearts and aces can pay together across different rows while a disconnected ace stays put', () => {
  const board = [
    0, GOLD + 2, GOLD + 2, 3, 0,
    7, 7,        4,        5, 0,
    2, GOLD + 7, 7,        2, 7,
    3, 3,        GOLD + 2, 3, 3,
  ];
  assert.deepEqual(score(board), {
    wins: [
      { id: 2, count: 4, ways: 2, points: 16, indices: [10, 1, 2, 17, 13] },
      { id: 7, count: 3, ways: 2, points: 30, indices: [5, 6, 11, 12] },
    ],
    base: 46, removed: [5, 6, 10, 12, 13], flipped: [1, 2, 11, 17],
  });
});

test('a joker can count toward several wins but clears once, and unused gold stays gold', () => {
  const board = Array(20).fill(SCATTER);
  board.splice(0, 4, 4, WILD, GOLD + 4, GOLD + 1);
  board.splice(5, 3, 5, 5, 5);
  board[12] = WILD;
  const { wins, base, removed, flipped } = score(board);
  assert.deepEqual(wins.map(w => [w.id, w.ways]), [[4, 2], [5, 4]]);
  assert.equal(base, PAY[4][0] * 2 + PAY[5][0] * 4);
  assert.deepEqual(removed, [0, 1, 5, 6, 7, 12]);
  assert.deepEqual(flipped, [2]);
});

test('winning gold flips before gravity and every survivor stays in its column in order', () => {
  const state = create(1602467);
  const all = Array.from({ length: COLS * ROWS }, (_, i) => i);
  let flips = 0, jokerWins = 0;
  for (let n = 0; n < 250; n++) {
    const { steps } = spin(state);
    assert.deepEqual(steps[0].arrivals, all);
    assert.equal(steps.at(-1).wins.length, 0);
    assert.equal(steps.at(-1).points, 0);
    for (const [i, step] of steps.entries()) {
      assert.equal(step.board.length, 20);
      for (const k of step.arrivals) {
        const id = step.board[k];
        const middle = k % COLS > 0 && k % COLS < COLS - 1;
        assert.ok(id >= 0 && (id <= SCATTER || (middle && id >= GOLD && id < GOLD + NAMES.length)));
      }
      if (!i) continue;
      const prev = steps[i - 1];
      assert.notEqual(step.board, prev.board);
      assert.ok(prev.removed.length >= 1);
      flips += prev.flipped.length;
      jokerWins += prev.removed.filter(k => prev.board[k] === WILD).length;
      for (let col = 0; col < COLS; col++) {
        const cells = all.filter(k => k % COLS === col);
        const kept = cells.filter(k => !prev.removed.includes(k));
        const gaps = ROWS - kept.length;
        assert.deepEqual(step.arrivals.filter(k => k % COLS === col), cells.slice(0, gaps));
        assert.deepEqual(cells.slice(gaps).map(k => step.board[k]),
          kept.map(k => prev.flipped.includes(k) ? WILD : prev.board[k]));
      }
    }
  }
  assert.ok(flips > 0 && jokerWins > 0);
});

test('every winning board climbs one level, even with multiple ranks, and each spin resets', () => {
  assert.deepEqual(ladder(false), [1, 2, 3, 5, 10]);
  assert.deepEqual(ladder(true), [2, 4, 6, 10, 20]);
  const regular = spin(create(1376));
  assert.deepEqual(regular.steps.slice(0, 6).map(s => s.mult), [1, 2, 3, 5, 10, 10]);
  assert.equal(regular.mult, 10);
  assert.equal(regular.points, regular.steps.reduce((sum, step) => sum + step.base * step.mult, 0));

  const state = create(1602467);
  spin(state);
  const first = spin(state);
  assert.deepEqual(first.steps.slice(0, -1).map(s => s.mult), [2, 4, 6, 10, 20, 20]);
  assert.deepEqual(first.steps[1].wins.map(w => w.id), [2, 7]);
  assert.deepEqual(first.steps.map(s => s.points), [40, 416, 36, 2400, 960, 120, 0]);
  assert.equal(first.points, 3972);
  assert.equal(first.mult, 20);
  assert.equal(spin(state).steps[0].mult, 2);
});

test('scatters on a late refill count once, and free spins do not use up daily deals', () => {
  const state = create(539);
  const trigger = spin(state);
  assert.deepEqual(trigger.steps.map(s => s.board.filter(v => v === SCATTER).length), [2, 3, 3]);
  assert.equal(trigger.scatters, 3);
  assert.equal(trigger.awarded, 10);
  assert.equal(trigger.bonus, false);
  assert.equal(trigger.bonusTotal, 0);
  const turns = Array.from({ length: 10 }, () => spin(state));
  assert.ok(turns.every(t => t.bonus));
  assert.equal(turns.at(-1).free, 0);
  assert.equal(state.spins, 1);
  const subtotal = turns.reduce((sum, t) => sum + t.points, 0);
  assert.equal(turns.at(-1).bonusTotal, subtotal);
  assert.equal(state.total, trigger.points + subtotal);
  assert.equal(spin(state).bonusTotal, 0);
  assert.equal(state.spins, 2);
});

test('extra scatters add two spins apiece even on a miss and the last free spin can extend by five', () => {
  const miss = spin(create(68));
  assert.equal(miss.points, 0);
  assert.equal(miss.scatters, 4);
  assert.equal(miss.awarded, 12);
  const state = create(648);
  spin(state);
  for (let i = 0; i < 9; i++) spin(state);
  assert.equal(state.free, 1);
  const next = spin(state);
  assert.equal(next.scatters, 3);
  assert.equal(next.awarded, 5);
  assert.equal(next.free, 5);
});

test('the cap includes spent free spins and trims or suppresses retriggers', () => {
  for (const [seed, awards] of [[5269, [4]], [5166, [5, 5, 0]]]) {
    const state = create(seed);
    spin(state);
    const turns = Array.from({ length: BONUS_LIMIT }, () => spin(state));
    assert.ok(turns.every(t => t.bonus));
    assert.deepEqual(turns.filter(t => t.scatters >= 3).map(t => t.awarded), awards);
    assert.equal(state.free, 0);
    assert.equal(spin(state).bonus, false);
  }
});

test('the demo calls each rank then its multiplier, and keeps the same hand in fast mode', () => {
  const state = create(1602467);
  const opening = spin(state);
  const old = opening.steps.at(-1).board;
  const result = spin(state);
  const normal = sequence(result, old), fast = sequence(result, old, true);
  const calls = cues => cues.filter(c => c.call).map(c => c.call);
  assert.deepEqual(calls(normal), ['spade', 2, 'lucky', 'ace', 'heart', 4, 'club', 6, 'jack', 'diamond', 10,
    'lucky', 'queen', 20, 'lucky', 'jack', 20]);
  assert.deepEqual(calls(fast), calls(normal));
  assert.deepEqual(normal.filter(c => c.type === 'strike').map(c => c.won), [40, 456, 492, 2892, 3852, 3972]);
  assert.equal(normal[0].old, old);
  assert.equal(normal.at(-1).won, result.points);
  assert.ok(fast.every((cue, i) => cue.seconds > 0 && cue.seconds < normal[i].seconds));
  for (const cue of normal.filter(c => c.type === 'drop')) {
    const prev = result.steps[cue.combo - 1];
    cue.step.board.forEach((id, i) => {
      const from = i - cue.distance[i] * COLS;
      if (from < 0) assert.ok(cue.step.arrivals.includes(i));
      else assert.equal(id, prev.flipped.includes(from) ? WILD : prev.board[from]);
    });
  }
});

test('the four announcement pools stay in character and share only the result', () => {
  checkLines(LINES, { min: 20 });
  for (const key of ['miss', 'win', 'big', 'free']) {
    assert.ok(LINES[key].length >= 5);
    const line = say(key, 305);
    assert.ok(LINES[key].includes(line));
    assert.equal(say(key, 305), line);
  }
  const text = shareText({ day: '2026-12-16', score: 2145, best: 1320 });
  assert.match(text, /THUNDER SCATTER.*Daily 2026-12-16.*2,145 points.*Best spin 1,320/);
  assert.doesNotMatch(shareText({ score: 0, best: 0 }), /Daily/);
});
