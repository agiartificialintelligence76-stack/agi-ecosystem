import assert from 'node:assert/strict';
import test from 'node:test';
import { BETWEEN, DAILY, HEARTS, IN, OUT, TRAVEL, createRun, dailySeed, pilot, separation, speed, step, linedUp } from '../src/games/twintide/rules.js';
import { duet, swim, swapKoi, eclipseRatio, waltzRank, ECLIPSE_PAIRS } from '../src/games/twintide/duet.js';
import { LINES, say, shareText } from '../src/games/twintide/lines.js';
import { createSound } from '../src/games/twintide/sound.js';
import { checkLines } from './helpers/agi1-lines.js';

test('TWIN TIDE · catch rings distinguish sun and pearl tolerances on either side', () => {
  for (const gold of [true, false]) for (const side of [-1, 1]) {
    const margin = gold ? 28 : 26;
    const row = { gold, target: gold ? BETWEEN : OUT };
    assert.equal(linedUp(row, row.target + margin * side), true);
    assert.equal(linedUp(row, row.target + (margin + 1) * side), false);
  }
});

function reach(run, held) {
  let event;
  do { event = step(run, held); } while (!event && !run.over);
  return event;
}

test('TWIN TIDE · the same seed and inputs yield the same river, score and hits', () => {
  const record = seed => {
    const run = createRun({ seed });
    const events = [];
    while (!run.over && run.tick < 15_000) {
      const e = step(run, run.tick % 252 < 139);
      if (e) events.push(e);
    }
    return { score: run.score, events };
  };
  assert.deepEqual(record(7), record(7));
  assert.notDeepEqual(record(8), record(7));
  assert.equal(createRun({ seed: -1 }).seed, 0xffffffff);
});

test('TWIN TIDE · hold and release are symmetric, bounded, and can reverse midstream', () => {
  const run = createRun();
  assert.equal(separation(run), IN);
  for (let i = 0; i < TRAVEL / 2; i++) step(run, true);
  assert.equal(separation(run), BETWEEN);
  step(run, false);
  assert.ok(separation(run) < BETWEEN);
  const first = reach(run, true);
  assert.equal(separation(run), OUT);
  assert.equal(first.row.target, OUT);
  assert.equal(first.points, 100);
  const second = reach(run, false);
  assert.equal(separation(run), IN);
  assert.equal(second.points, 120);
  assert.equal(run.score, 220);
  assert.equal(run.best, 2);
});

test('TWIN TIDE · a narrow escape is distinct from both a hit and a perfect pair', () => {
  const run = createRun();
  while (run.tick < run.rows[0].tick - 27) step(run, false);
  const escape = reach(run, true);
  assert.equal(escape.hit, false);
  assert.equal(escape.caught, false);
  assert.equal(run.score, 40);
  assert.equal(run.streak, 0);
  assert.equal(run.hearts, HEARTS);
  assert.equal(reach(run, true).hit, true);
  assert.equal(run.hearts, HEARTS - 1);
});

test('TWIN TIDE · sun pairs reward a half switch, heal every five and never punish a miss', () => {
  const run = createRun({ seed: 7 });
  run.hearts = 2;
  run.streak = 3;
  run.suns = 4;
  run.rows.unshift({ n: 1, tick: 1, gold: true, target: BETWEEN }, { n: 1, tick: 21, gold: true, target: BETWEEN });
  const miss = step(run, true);
  assert.ok(!miss.hit && !miss.caught && !miss.heal);
  assert.equal(run.hearts, 2);
  assert.equal(run.streak, 3);
  const sun = reach(run, true);
  assert.ok(sun.caught && sun.heal);
  assert.equal(run.hearts, 3);
  assert.equal(run.suns, 5);
  assert.equal(run.score, 300);
  assert.equal(run.streak, 3);
});

test('TWIN TIDE · three hits end the run and the result is frozen', () => {
  const run = createRun({ seed: 7 });
  while (!run.over && run.tick < 5000) step(run, false);
  assert.ok(run.over && !run.won);
  assert.equal(run.hearts, 0);
  const end = structuredClone(run);
  assert.equal(step(run, true), null);
  assert.deepEqual(run, end);
});

test('TWIN TIDE · the shared river changes at midnight UTC and finishes after 40 gates', () => {
  const options = dailySeed(new Date('2026-12-15T00:10:00+08:00'));
  assert.equal(options.day, '2026-12-14');
  assert.deepEqual(options, dailySeed(new Date('2026-12-14T23:59:59Z')));
  assert.notEqual(options.seed, dailySeed(new Date('2026-12-15T00:00Z')).seed);
  for (let seed = 0; seed < 80; seed++) {
    const run = createRun({ mode: 'daily', seed });
    while (!run.over && run.tick < 8000) {
      const e = step(run, pilot(run));
      if (e) assert.ok(e.caught);
    }
    assert.ok(run.won);
    assert.equal(run.pairs, DAILY);
    assert.equal(run.best, 40);
    assert.equal(run.hearts, HEARTS);
    assert.equal(run.score, 10900 + 300 * run.suns);
    assert.equal(run.rows.length, 0);
  }
});

test('TWIN TIDE · the actual shelf pilot can play every gate even at max speed', () => {
  const run = createRun({ seed: 7 });
  const start = speed(run);
  for (let tick = 0; tick < 20_000; tick++) step(run, pilot(run));
  assert.ok(run.gates > 150 && run.gates === run.pairs);
  assert.ok(speed(run) > start);
  assert.ok(!run.over && run.hearts === HEARTS);
  assert.ok(run.rows.length < 20);
});

test('TWIN TIDE · AGI-1 and the score card', () => {
  checkLines(LINES);
  const lines = Object.values(LINES).flat();
  assert.equal(new Set(lines).size, lines.length);
  for (const line of lines) assert.equal(line, line.toLowerCase());
  assert.equal(say('hit', LINES.hit.length), LINES.hit[0]);
  const run = createRun({ mode: 'daily', day: '2026-12-15' });
  reach(run, true);
  assert.match(shareText(run), /TWIN TIDE.*Daily Run.*2026-12-15\n100 points/);
});

test('TWIN TIDE · mute blocks every game sound', () => {
  let calls = 0;
  const audio = { settings: { sound: false }, tone: () => calls++, noise: () => calls++ };
  const sound = createSound(audio);
  const run = createRun();
  sound.start();
  sound.move(true);
  sound.event(reach(run, true), run);
  sound.event(reach(run, true), run);
  assert.equal(calls, 0);
  audio.settings.sound = true;
  sound.move(false);
  assert.ok(calls > 0);
});

test('TWIN TIDE · a lantern can save only one crash and a missed charm costs nothing', () => {
  const s = createRun();
  reach(s, true);
  assert.equal(s.ward, true);
  const event = reach(s, true);
  assert.equal(event.saved, true);
  assert.equal(s.hearts, HEARTS);
  assert.equal(s.ward, false);
  const miss = createRun();
  reach(miss, false);
  assert.equal(miss.lanterns, 0);
  assert.equal(miss.hearts, HEARTS - 1);
});

test('TWIN TIDE · solar-lunar eclipse harmony charges on unbroken rhythm, clears eddies and doubles waltz points', () => {
  const s = duet({ mode: 'daily', seed: 7, day: '2026-12-16' });
  assert.equal(eclipseRatio(s), 0);
  swapKoi(s);
  assert.equal(s.swapped, true);
  assert.equal(s.turnRipples.length, 1);
  let sawEclipseTrigger = false, sawDouble = false;
  while (!s.over) {
    const ev = swim(s, 0, true);
    if (!ev) continue;
    if (ev.eclipseTriggered) {
      sawEclipseTrigger = true;
      assert.equal(s.eclipsePairs, ECLIPSE_PAIRS);
      assert.equal(s.eddies.length, 0);
      assert.equal(ev.mult, 2);
    }
    if (ev.eclipse && ev.caught) sawDouble = true;
  }
  assert.ok(s.won && s.pairs === DAILY);
  assert.ok(sawEclipseTrigger, 'unbroken rhythm triggers Eclipse Harmony');
  assert.ok(sawDouble, 'Eclipse Harmony activates 2x Waltz scoring');
  assert.ok(s.eclipses >= 1);
  assert.ok(s.clearedEddies >= 1, 'Golden Lotus Wave clears dark shadow eddies');
  assert.ok(['A', 'S', 'S+'].includes(waltzRank(s)));
});
