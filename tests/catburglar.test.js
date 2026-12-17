import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, dailySeed, hot, hint, canLeap, makeRoom, route, step, DAILY } from '../src/games/catburglar/rules.js';
import { heist, sneak, solve, activateCloak, streakMult } from '../src/games/catburglar/inside.js';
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

test('catburglar / Inside Job Shadow Cloak slips through spotlight beams and Phantom Streak escalates', () => {
  const s = heist({ seed: 7 });
  assert.equal(s.cloakCharges, 0);
  assert.equal(activateCloak(s), false);
  // Solve room 1 with the diamond: builds heist flow, charges cloak, starts Phantom Streak
  const path1 = solve(s.room, {}, true);
  assert.ok(path1 && path1.length >= 5);
  let sawFlow = false;
  let lastEv = null;
  for (const to of path1) {
    lastEv = sneak(s, to);
    if (lastEv.heistFlow) sawFlow = true;
  }
  assert.equal(sawFlow, true);
  assert.equal(lastEv.type, 'escape');
  assert.equal(s.streak, 1);
  assert.equal(s.bestStreak, 1);
  assert.ok(s.cloakCharges >= 1);
  // Solve room 2 cleanly: Phantom Streak escalates multiplier to 1.25x
  const path2 = solve(s.room, {}, true);
  let ev2 = null;
  for (const to of path2) ev2 = sneak(s, to);
  assert.equal(ev2.type, 'escape');
  assert.equal(ev2.streak, 2);
  assert.equal(ev2.mult, streakMult(2));
  assert.equal(ev2.mult, 1.25);
  assert.equal(s.bestStreak, 2);
  // Arm Shadow Cloak and intentionally walk onto an active laser/spotlight tile
  const room = s.room;
  const hotTarget = [s.pos - 6, s.pos + 1, s.pos + 6, s.pos - 1, s.pos].find(
    (t) => t >= 0 && t < 36 && !room.walls.includes(t) && (hot(room, t, s.turn) || (() => {
      const q = s.pal + s.pos - t;
      const nb = (q >= 0 && q < 36 && Math.abs((q % 6) - (s.pal % 6)) + Math.abs(Math.floor(q / 6) - Math.floor(s.pal / 6)) <= 1 && !room.walls.includes(q)) ? q : s.pal;
      return nb !== t && hot(room, nb, s.turn);
    })())
  );
  // Force a guaranteed active spotlight cell adjacent to black cat if room start has none
  const adj = [s.pos - 6, s.pos + 1, s.pos + 6, s.pos - 1].find(
    (t) => t >= 0 && t < 36 && Math.abs((t % 6) - (s.pos % 6)) + Math.abs(Math.floor(t / 6) - Math.floor(s.pos / 6)) === 1 && !room.walls.includes(t) && t !== s.pal
  );
  const target = hotTarget ?? adj;
  if (!hot(room, target, s.turn)) room.pads[target] = s.turn & 1;
  const chargesBefore = s.cloakCharges;
  const scoreBefore = s.score;
  assert.equal(activateCloak(s), true);
  assert.equal(s.cloaked, true);
  assert.equal(s.cloakCharges, chargesBefore - 1);
  assert.equal(activateCloak(s), false);
  const dodgeEv = sneak(s, target);
  assert.equal(dodgeEv.cloakDodge, true);
  assert.notEqual(dodgeEv.type, 'caught');
  assert.equal(s.cloaked, false);
  assert.equal(s.cloakDodges, 1);
  assert.equal(s.hearts, 3);
  assert.ok(s.score >= scoreBefore + 120);
  // Without cloak, stepping onto an active alarm catches the cats and resets streak
  room.pads[s.pos] = s.turn & 1;
  const caughtEv = sneak(s, s.pos);
  assert.equal(caughtEv.type, 'caught');
  assert.equal(s.streak, 0);
  assert.equal(s.bestStreak, 2);
});
