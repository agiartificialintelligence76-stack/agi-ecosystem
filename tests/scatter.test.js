import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, say, shareText } from '../src/games/scatter/lines.js';
import { checkLines } from './helpers/agi1-lines.js';
import { sequence } from '../src/games/scatter/show.js';
import {
  COLS, ROWS, SCATTER, NAMES, PAY, MULTIPLIERS, BONUS_LIMIT, dailySeed, create, spin, score,
} from '../src/games/scatter/rules.js';

test('Thunder Scatter replays every board from a seed or saved cursor, including a bonus in progress', () => {
  const a = create(305), b = create(305);
  assert.deepEqual(spin(a), spin(b));
  assert.equal(a.free, 8);
  const saved = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 100; i++) assert.deepEqual(spin(a), spin(saved));
  assert.deepEqual(a, saved);
  assert.notDeepEqual(spin(create(0)), spin(create(1)));
  const before = dailySeed(new Date('2026-12-16T23:59:59Z'));
  assert.deepEqual(before, dailySeed(new Date('2026-12-17T07:59:59+08:00')));
  assert.equal(before.day, '2026-12-16');
  assert.notEqual(before.seed, dailySeed(new Date('2026-12-17T00:00:00Z')).seed);
});

test('8 anywhere scores, with new tiers at 10 and 12 and one award for a whole group', () => {
  assert.equal(NAMES.length, 8);
  for (let id = 0; id < NAMES.length; id++) {
    for (const [count, tier] of [[7, -1], [8, 0], [9, 0], [10, 1], [11, 1], [12, 2], [30, 2]]) {
      const board = Array(30).fill(SCATTER);
      for (let i = 0; i < count; i++) board[i * 7 % 30] = id;
      const points = PAY[id][tier] ?? 0;
      assert.deepEqual(score(board), {
        wins: count < 8 ? [] : [{ id, count, points }],
        removed: count < 8 ? [] : board.flatMap((v, i) => v === id ? [i] : []),
        base: points,
      });
    }
  }
});

test('simultaneous groups clear together while drums and multiplier orbs never clear', () => {
  const board = Array.from({ length: 30 }, (_, i) => i < 20 ? i % 2 : -5);
  const result = score(board);
  assert.deepEqual(result.wins, [{ id: 0, count: 10, points: 20 }, { id: 1, count: 10, points: 30 }]);
  assert.equal(result.base, 50);
  assert.deepEqual(result.removed, Array.from({ length: 20 }, (_, i) => i));
  assert.deepEqual(score(Array(30).fill(SCATTER)), { wins: [], removed: [], base: 0 });
});

test('tumbles refill only from the top and preserve surviving symbols in each column', () => {
  const state = create(274);
  const all = Array.from({ length: COLS * ROWS }, (_, i) => i);
  assert.equal(all.length, 30);
  const allowed = new Set([...NAMES.keys(), SCATTER, ...MULTIPLIERS.map(n => -n)]);
  for (let n = 0; n < 250; n++) {
    const { steps } = spin(state);
    assert.deepEqual(steps[0].arrivals, all);
    assert.equal(steps.at(-1).removed.length, 0);
    assert.equal(steps.at(-1).base, 0);
    for (const [i, step] of steps.entries()) {
      assert.equal(step.board.length, 30);
      assert.ok(step.board.every(id => allowed.has(id)));
      if (!i) continue;
      const prev = steps[i - 1];
      assert.notEqual(step.board, prev.board);
      assert.ok(prev.removed.length >= 8);
      for (let col = 0; col < COLS; col++) {
        const cells = all.filter(k => k % COLS === col);
        const kept = cells.filter(k => !prev.removed.includes(k));
        const gaps = ROWS - kept.length;
        assert.deepEqual(step.arrivals.filter(k => k % COLS === col), cells.slice(0, gaps));
        assert.deepEqual(cells.slice(gaps).map(k => step.board[k]), kept.map(k => prev.board[k]));
      }
    }
  }
});

test('a late 4× joins 5× once and applies to the entire tumble', () => {
  const result = spin(create(40365));
  const orbs = result.steps.map(step => step.arrivals.map(i => step.board[i]).filter(v => v < 0));
  assert.deepEqual(orbs, [[-5], [-4], []]);
  assert.deepEqual(result.steps.map(s => s.base), [10, 20, 0]);
  assert.equal(result.mult, 9);
  assert.equal(result.points, 30 * 9);
});

test('a fourth drum on the last refill grants eight free spins without carrying base orbs', () => {
  const state = create(305);
  const result = spin(state);
  assert.equal(result.steps[0].board.filter(v => v === SCATTER).length, 3);
  assert.equal(result.scatters, 4);
  assert.equal(result.bonus, false);
  assert.equal(result.awarded, 8);
  assert.equal(result.points, 450);
  assert.equal(state.free, 8);
  assert.equal(state.mult, 0);
  assert.equal(state.bonusTotal, 0);
  const first = spin(state);
  assert.equal(first.bonus, true);
  assert.equal(first.free, 7);
  assert.equal(state.spins, 1);
  assert.equal(state.total, 450 + first.bonusTotal);
});

test('drums can trigger on a miss, only winning bonus orbs stack and the bank resets after scoring', () => {
  const state = create(52);
  const trigger = spin(state);
  assert.equal(trigger.points, 0);
  assert.equal(trigger.awarded, 8);
  const turns = Array.from({ length: 11 }, () => spin(state));
  assert.ok(turns[0].steps[0].board.some(v => v < 0));
  assert.deepEqual(turns.slice(0, 5).map(t => t.mult), [1, 1, 4, 1, 16]);
  assert.equal(turns[4].awarded, 3);
  assert.equal(turns[6].mult, 41);
  assert.ok(turns[6].steps.at(-1).board.every(v => v >= 0));
  const last = turns.at(-1);
  assert.equal(last.points, 25 * 57);
  assert.equal(last.bonusTotal, turns.reduce((sum, t) => sum + t.points, 0));
  assert.equal(state.total, last.bonusTotal);
  assert.equal(state.mult, 0);
  assert.equal(state.free, 0);
  assert.equal(state.spins, 1);
  assert.equal(spin(state).bonusTotal, 0);
  assert.equal(state.spins, 2);
});

test('three drums can extend the last free spin and the entire bonus ends by spin twenty', () => {
  const state = create(266);
  spin(state);
  for (let i = 0; i < 7; i++) spin(state);
  assert.equal(state.free, 1);
  const next = spin(state);
  assert.equal(next.scatters, 3);
  assert.equal(next.free, 3);
  assert.equal(state.mult, 85);

  const long = create(25961);
  spin(long);
  const turns = Array.from({ length: BONUS_LIMIT }, () => spin(long));
  assert.ok(turns.every(t => t.bonus));
  assert.equal(turns.filter(t => t.awarded === 3).length, 4);
  assert.ok(turns.some(t => t.scatters >= 3 && !t.awarded));
  assert.equal(long.free, 0);
  assert.equal(spin(long).bonus, false);
});

test('both speeds call each scoring orb once and drop every survivor from its own row', () => {
  const state = create(305);
  for (let turn = 0; turn < 180; turn++) {
    const bank = state.mult;
    const result = spin(state);
    const normal = sequence(result, [], bank, false);
    const fast = sequence(result, [], bank, true);
    assert.deepEqual(normal.map(c => c.type), fast.map(c => c.type));
    assert.equal(normal.filter(c => c.type === 'collect').length, Number(result.points > 0));
    const calls = normal.filter(c => c.type === 'strike').map(c => c.value);
    if (turn === 0) assert.deepEqual(calls, [5, 4]);
    const landed = result.steps.at(-1).board.filter(id => id < 0).map(id => -id);
    assert.deepEqual(calls.sort(), result.points ? landed.sort() : []);
    for (const cues of [normal, fast]) {
      const last = cues.at(-1);
      assert.equal(last.base * Math.max(1, last.mult), result.points);
      assert.equal(cues.filter(c => c.type === 'bonus').length, Number(result.awarded > 0));
      assert.equal(last.type === 'finale', result.bonus && !result.free);
      assert.ok(cues.every(c => c.seconds > 0));
    }
    let before = result.steps[0];
    for (const { step, distance } of normal.filter(c => c.type === 'drop')) {
      assert.equal(distance.length, ROWS * COLS);
      for (const [i, id] of step.board.entries()) {
        const from = i - distance[i] * COLS;
        if (step.arrivals.includes(i)) assert.ok(from < 0);
        else {
          assert.equal(id, before.board[from]);
          assert.ok(!before.removed.includes(from));
        }
      }
      before = step;
    }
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
