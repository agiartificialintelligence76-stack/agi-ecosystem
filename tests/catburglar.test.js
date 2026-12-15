import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, dailySeed, hot, hint, canLeap, makeRoom, route, step, DAILY } from '../src/games/catburglar/rules.js';
import { LINES, shareText } from '../src/games/catburglar/lines.js';
import { checkLines } from './helpers/agi1-lines.js';

test('catburglar / one worldwide heist per UTC day, replayable rooms', () => {
  const a = dailySeed(new Date('2026-09-01T00:00:01Z'));
  assert.deepEqual(a, dailySeed(new Date('2026-09-02T07:59:59+08:00')));
  assert.notEqual(a.seed, dailySeed(new Date('2026-09-02')).seed);
  assert.deepEqual(makeRoom(a.seed, 2), makeRoom(a.seed, 2));
  assert.notDeepEqual(makeRoom(a.seed, 2), makeRoom(a.seed + 1, 2));
});

test('catburglar / no wrapping, jumping or walking through exhibits', () => {
  const run = createRun();
  const before = structuredClone(run);
  for (const to of [29, 23, 36, -1, 30.5, NaN, null, 8, 35]) assert.equal(step(run, to), null);
  assert.deepEqual(run, before);
  step(run, 24);
  assert.equal(step(run, 25), null);
  assert.equal(run.turn, 1);
  assert.equal(run.pos, 24);
});

test('catburglar / wait to invert red, but never wait on a hot tile', () => {
  const run = createRun();
  const room = run.room;
  step(run, 24);
  step(run, 18);
  assert.equal(hot(room, 19, run.turn), true);
  assert.equal(step(run, 18).type, 'wait');
  assert.equal(hot(room, 19, run.turn), false);
  assert.equal(step(run, 19).type, 'step');
  assert.equal(step(run, 19).type, 'caught');
  assert.equal(run.hearts, 2);
  assert.equal(run.pos, room.start);
  assert.equal(run.turn, 0);
  assert.deepEqual(run.room, room);
});

test('catburglar / last move is legal, locked doors do not cash in loot, three timeouts end it', () => {
  const run = createRun();
  run.pos = 34;
  assert.equal(step(run, 35).type, 'step');
  assert.equal(run.cleared, 0);
  for (let i = 0; i < 3; i++) {
    run.turn = run.room.limit - 1;
    run.gem = true;
    assert.equal(step(run, run.pos).type, 'timeout');
    assert.equal(run.score, 0);
    assert.equal(run.gems, 0);
    assert.equal(run.hearts, 2 - i);
  }
  assert.ok(run.over);
  assert.equal(step(run, run.pos), null);
  const saved = createRun();
  Object.assign(saved, { pos: 34, turn: saved.room.limit - 1, fish: true });
  assert.equal(step(saved, 35).points, 500);
  assert.equal(saved.level, 2);
});

test('catburglar / a hint can mean wait, hints cost the par bonus but no moves', () => {
  const run = createRun();
  const { limit, par } = run.room;
  const fast = route(run.room);
  assert.equal(fast.length, par);
  for (const to of fast) step(run, to);
  assert.equal(run.score, 500 + 25 * (limit - par) + 150);
  const helped = createRun();
  step(helped, 24);
  step(helped, 18);
  assert.equal(hint(helped), 18);
  assert.equal(helped.turn, 2);
  while (helped.level === 1 && !helped.over) {
    const to = hint(helped);
    assert.notEqual(to, null);
    step(helped, to);
  }
  assert.equal(helped.score, run.score - 150);
  assert.equal(helped.hinted, false);
  helped.turn = helped.room.limit - 1;
  assert.equal(hint(helped), null);
});

test('catburglar / generated galleries admit a real escape with the jewel, even deep in endless', () => {
  for (const seed of [0, 1, 7, 49, 10852, 0xffffffff]) {
    const run = createRun({ seed });
    for (let level = 1; level <= 30; level++) {
      const { room } = run;
      const path = route(room, {}, true);
      assert.ok(path.length <= room.limit);
      assert.equal(route(room).length, room.par);
      const rewards = path.map(to => step(run, to));
      assert.equal(rewards.at(-1).type, 'escape');
      assert.ok(rewards.at(-1).points >= 850);
      assert.equal(run.gems, level);
      assert.equal(run.hearts, 3);
    }
  }
});

test('catburglar / daily ends at six, score is final and shareable, AGI-1 stays in character', () => {
  const run = createRun({ mode: 'daily', ...dailySeed(new Date('2026-12-15')) });
  for (let i = 0; i < DAILY; i++) for (const to of route(run.room)) step(run, to);
  assert.ok(run.won && run.over);
  assert.equal(run.perfect, 6);
  assert.equal(hint(run), null);
  assert.equal(step(run, run.pos), null);
  assert.match(shareText(run), /CAT BURGLAR .*Daily Run 2026-12-15/);
  assert.ok(shareText(run).includes(run.score + ' pts'));
  checkLines(LINES);
});

test('catburglar / clockwise camera and one leap per attempt', () => {
  const s = createRun();
  assert.equal(hot(s.room,22,0), true);
  assert.equal(hot(s.room,22,1), false);
  assert.equal(hot(s.room,27,1), true);
  assert.equal(canLeap(s,23),false);
  assert.equal(step(s,18).leap,true);
  assert.equal(step(s,30),null);
  assert.equal(s.turn,1);
  step(s,18);
  step(s,19);
  assert.equal(s.hearts,2);
  assert.ok(s.leap);
});
