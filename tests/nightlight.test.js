import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, makeBoard, trace, flip, nearest, neighbor, advance, reset, LEVELS, shareText } from '../src/games/nightlight/rules.js';
import { LINES, say } from '../src/games/nightlight/lines.js';
import { checkLines } from './helpers/agi1-lines.js';

test('nightlight: the same seed reproduces each garden, daily ignores a local seed', () => {
  const day = '2026-12-15';
  assert.deepEqual(createRun({ day, seed: 12 }), createRun({ day, seed: 98 }));
  assert.notEqual(createRun({ day }).seed, createRun({ day: '2026-12-16' }).seed);
  for (let i = 0; i < LEVELS; i++) assert.deepEqual(makeBoard(7, i), makeBoard(7, i));
  assert.notDeepEqual(makeBoard(7, 9), makeBoard(17, 9));
});

test('nightlight: the first mirror turns the sun toward the bud only once', () => {
  const run = createRun();
  const before = structuredClone(run);
  for (const index of [NaN, -1, .2, 1, Infinity]) assert.equal(flip(run, index), false);
  advance(run);
  assert.deepEqual(run, before);
  assert.equal(flip(run, 0), true);
  assert.equal(run.light.solved, true);
  assert.equal(run.score, 1100);
  assert.equal(flip(run, 0), false);
  reset(run);
  assert.equal(run.score, 1100);
  assert.equal(run.moves, 1);
});

test('nightlight: prisms split sideways, buds transmit light, and loops terminate', () => {
  const board = { n: 5, start: 10, dir: 0, mirrors: [], prism: 12, buds: [7, 2, 22] };
  const light = trace(board, 0);
  assert.equal(light.solved, true);
  assert.deepEqual(new Set(light.segments.map(s => s.color)), new Set([0, 1, 2]));
  // Route one branch back to the prism from the right, creating a cycle.
  board.mirrors = [2, 4, 14];
  board.buds = [7, 22, 0];
  const loop = trace(board, 2);
  assert.equal(loop.solved, false);
  assert.equal(loop.lit.length, 2);
  assert.ok(loop.segments.length <= board.n ** 2 * 4);
});

test('nightlight: arrows reach every mirror in spatial order and skip empty rows', () => {
  const board = { n: 5, mirrors: [14, 1, 22, 10] };
  assert.equal(neighbor(board, 1, 'arrowdown'), 3);
  assert.equal(neighbor(board, 0, 'arrowup'), 1);
  assert.equal(neighbor(board, 1, 'arrowup'), 2);
  assert.equal(neighbor(board, 2, 'arrowdown'), 1);
  assert.equal(neighbor(board, 3, 'arrowright'), 0);
  assert.equal(neighbor(board, 1, 'arrowleft'), 2);
  for (let i = 0; i < LEVELS; i++) {
    const b = makeBoard(18, i);
    const seen = new Set();
    let idx = 0;
    for (const _ of b.mirrors) {
      seen.add(idx);
      idx = neighbor(b, idx, 'arrowright');
    }
    assert.equal(seen.size, b.mirrors.length);
    assert.equal(idx, 0);
  }
});

test('nightlight: resetting does not erase the cost of hints or extra turns', () => {
  const run = createRun({ level: 1 });
  flip(run, 0, true);
  reset(run);
  assert.equal(run.hints, 1);
  assert.equal(run.moves, 1);
  assert.equal(run.mask, run.board.initial);
  flip(run, 0);
  flip(run, 1);
  assert.equal(run.earned, 1200 - 150 - 50);
  assert.equal(run.perfect, 0);
});

test('nightlight: seeded runs are solvable in exactly par and score just once per garden', () => {
  for (let seed = 0; seed < 64; seed++) {
    const run = createRun({ seed });
    let points = 0;
    for (let i = 0; i < LEVELS; i++) {
      assert.equal(run.level, i);
      assert.equal(run.light.solved, false);
      for (let remaining = run.board.par; remaining > 0; remaining--) {
        const choice = nearest(run.board, run.mask);
        assert.equal(choice.moves, remaining);
        assert.ok(flip(run, choice.flip));
      }
      assert.equal(run.light.solved, true);
      points += 1000 + run.board.buds.length * 100;
      assert.equal(run.score, points);
      advance(run);
    }
    assert.ok(run.done);
    assert.equal(run.perfect, LEVELS);
    assert.match(shareText(run), /NIGHTLIGHT.*\n.*10\/10 perfect/);
  }
});

test('nightlight: AGI-1 has unique, lowercase garden lines and a shareable date', () => {
  checkLines(LINES);
  const all = Object.values(LINES).flat();
  assert.equal(all.length, new Set(all).size);
  assert.ok(all.every(line => line === line.toLowerCase()));
  assert.equal(say('turn', 0), say('turn', LINES.turn.length));
  assert.match(shareText(createRun({ day: '2026-12-15' })), /Daily Run 2026-12-15/);
});

test('nightlight: each gate transmits in both directions including cell zero', () => {
  const b = { n: 4, start: 8, dir: 0, mirrors: [], buds: [1], portals: { 9:0, 0:9 } };
  const path = trace(b,0);
  assert.equal(path.segments[0].jump,0);
  assert.ok(path.solved);
  assert.ok(trace({...b, start:1, dir:2, buds:[8]},0).solved);
  const last = makeBoard(19,LEVELS-1);
  assert.equal(last.gates.length,2);
  assert.ok(last.goals.some(mask => trace(last,mask).segments.filter(s=>s.jump != null).length >= 2));
});

test('Unbroken Moonbeam Flow & Lantern Resonance: single-sweep Full Moon Bloom escalates streak multiplier and earns free Hint Pulse', async () => {
  const { flight, weave, back, nextBed, hintPulse } = await import('../src/games/nightlight/firefly.js');
  const s = flight({ seed: 7 });
  const sweep = (run) => {
    while (!run.light.solved) {
      const next = run.board.order[run.thread.length];
      assert.equal(weave(run, next), true);
    }
  };
  // Garden 1: unbroken sweep -> Full Moon Bloom (1x + 200 bonus, moonStreak 1)
  sweep(s);
  assert.equal(s.fullMoon, true);
  assert.equal(s.moonStreak, 1);
  assert.equal(s.fullMoons, 1);
  assert.equal(s.moonMult, 1);
  assert.equal(s.hintPulses, 0, 'first perfect garden builds streak to 1');
  const g1 = s.earned;
  assert.equal(g1, 1000 + s.board.buds.length * 50 + 200);

  // Garden 2: second consecutive unbroken sweep -> Moonbeam Streak Multiplier 1.25x + earns 1 Firefly Hint Pulse!
  nextBed(s);
  sweep(s);
  assert.equal(s.fullMoon, true);
  assert.equal(s.moonStreak, 2);
  assert.equal(s.bestMoonStreak, 2);
  assert.equal(s.moonMult, 1.25);
  assert.equal(s.pulseEarned, true);
  assert.equal(s.hintPulses, 1);
  const g2Base = 1000 + s.board.buds.length * 50;
  assert.equal(s.earned, Math.round(g2Base * 1.25) + 200);

  // Garden 3: use free Firefly Hint Pulse (illuminates next bud without breaking unbroken flow or charging hints!)
  nextBed(s);
  const pulsed = hintPulse(s);
  assert.equal(pulsed, s.board.order[1]);
  assert.equal(s.pulseCell, pulsed);
  assert.equal(s.hintPulses, 0);
  assert.equal(s.hints, 0);
  assert.equal(s.unbroken, true);
  // Backtracking breaks unbroken flow so Full Moon Bloom does not trigger and streak resets
  assert.equal(weave(s, s.board.order[1]), true);
  assert.equal(back(s), true);
  assert.equal(s.unbroken, false);
  sweep(s);
  assert.equal(s.fullMoon, false);
  assert.equal(s.moonStreak, 0);
  assert.equal(s.bestMoonStreak, 2);
});
