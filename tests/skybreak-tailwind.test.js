import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CEILING, FINISH, FLOOR, LEG, STEP, WIDTH, GALE_MAX, DRAGONBURST_TIME,
  current, dailySeed, gates, opening, pilot, start, update, zone, galeReady, flightGrade, liveFlightRank,
} from '../src/games/skybreak/tailwind/rules.js';

// Place a stationary rider just before the next gate plane. Scoring, health
// and events still go through the same crossing code as a full flight.
function cross(s, goal = opening(current(s), s.t + STEP), input = {}) {
  Object.assign(s, { x: goal.x, y: goal.y, vx: 0, vy: 0, d: current(s).d - .01 });
  return update(s, input).map(e => e.kind);
}

function fly(options) {
  const s = start(options), events = [];
  for (let i = 0; i < 150 / STEP && !s.over; i++) events.push(...update(s, pilot(s)));
  return { s, events };
}

test('daily courses roll over at UTC midnight, including across a year boundary', () => {
  const late = dailySeed(new Date('2026-12-31T23:59:59.999Z'));
  const local = dailySeed(new Date('2027-01-01T07:59:59.999+08:00'));
  const next = dailySeed(new Date('2027-01-01T08:00:00+08:00'));
  assert.equal(late.day, '2026-12-31');
  assert.deepEqual(late, local);
  assert.equal(next.day, '2027-01-01');
  assert.notEqual(next.seed, late.seed);
  const s = start({ mode: 'daily', ...local });
  assert.deepEqual([s.mode, s.day, s.seed], ['daily', late.day, late.seed]);
  assert.deepEqual(s.course, gates(late.seed));
  assert.notDeepEqual(s.course, gates(next.seed));
});

test('each seeded leg has two gold forks, two low lines and a final sanctuary', () => {
  assert.equal(FINISH, 3 * LEG);
  for (const seed of [0, 42, 0xffffffff]) {
    const course = gates(seed);
    assert.deepEqual(course, gates(seed, FINISH * 2).slice(0, FINISH));
    for (let i = 0; i < FINISH; i += LEG) {
      const leg = course.slice(i, i + LEG);
      const forks = leg.filter(g => g.gold);
      assert.equal(forks.length, 2);
      for (const g of forks) {
        assert.ok(g.gold.r < g.r);
        assert.ok(Math.hypot(g.x - g.gold.x, g.y - g.gold.y) > g.r + g.gold.r);
      }
      assert.equal(leg.filter(g => g.low).length, 2);
      assert.deepEqual(leg.filter(g => g.beacon), [leg.at(-1)]);
    }
    for (const [i, row] of course.entries()) {
      assert.equal(row.i, i);
      assert.ok(row.d > (course[i - 1]?.d ?? 0));
      assert.ok(Math.abs(row.x) <= WIDTH && row.y >= FLOOR && row.y <= CEILING);
    }
  }
});

test('the moving opening used for aiming is also the scoring centre', () => {
  const s = start({ seed: 713 });
  s.index = s.course.findIndex(g => g.move);
  const row = current(s), before = { ...row };
  assert.notDeepEqual(opening(row, 0), opening(row, 1));
  const target = opening(row, STEP);
  assert.deepEqual(cross(s, target), ['perfect']);
  assert.deepEqual([s.last.x, s.last.y, s.last.error], [target.x, target.y, 0]);
  assert.deepEqual(row, before, 'animation leaves the seeded positions unchanged');
});

test('the crossing counts at the gate plane even if the rider leaves the rim by the tick end', () => {
  const s = start();
  const row = current(s);
  s.d = row.d - .01;
  s.x = row.x + row.r - .02;
  s.vx = 16.5;
  const events = update(s, { horizontal: 1 });
  assert.ok(s.x > row.x + row.r);
  assert.deepEqual(events.map(e => e.kind), ['ring']);
  assert.deepEqual([s.last.save, s.hit, s.score], [false, 1, 100]);
  assert.deepEqual(update(s), [], 'the same ring cannot score twice');
});

test('a gold line pays more, charges faster and rejoins the same next gate', () => {
  const main = start(), hard = start();
  main.index = hard.index = main.course.findIndex(g => g.gold);
  assert.deepEqual(cross(main), ['perfect']);
  assert.deepEqual(cross(hard, current(hard).gold), ['perfect']);
  assert.deepEqual([main.gold, main.score, main.charge], [0, 200, .33]);
  assert.deepEqual([hard.gold, hard.score, hard.charge], [1, 440, .55]);
  assert.equal(hard.last.gold, true);
  assert.deepEqual(current(hard), current(main));
  assert.equal(hard.hit, 1);
});

test('a full flare saves a near miss on activation, doubles points and cannot chain itself', () => {
  const s = start();
  s.charge = .99;
  assert.deepEqual(cross(s, current(s), { break: true }), ['charged', 'perfect']);
  assert.equal(s.breaks, 0);
  const row = current(s);
  assert.deepEqual(cross(s, { x: row.x, y: row.y + 1.2 * row.r }, { break: true }), ['flare', 'ring']);
  assert.equal(s.last.save, true);
  assert.deepEqual([s.last.points, s.combo, s.health, s.charge], [250, 2, 3, 0]);
  cross(s, current(s), { break: true });
  assert.deepEqual([s.breaks, s.charge, s.last.points], [1, 0, 500]);
  assert.deepEqual(cross(s, { x: 0, y: CEILING }), ['hit']);
  assert.deepEqual([s.last.save, s.health], [false, 2], 'outside even the flare radius');
  for (let i = 0; i < 4 / STEP; i++) update(s, pilot(s));
  assert.equal(s.burst, 0);
});

test('a sustained skim builds charge and awards speed and points only on lifting out', () => {
  const s = start();
  s.y = FLOOR;
  assert.deepEqual(update(s).map(e => e.kind), ['dive']);
  for (let i = 0; i < 90; i++) assert.equal(update(s).length, 0);
  assert.equal(s.skim, 1);
  assert.ok(s.charge > 0);
  assert.deepEqual([s.score, s.skips], [0, 0]);
  let before;
  for (let i = 0; i < 60 && s.skimming; i++) {
    before = s.speed;
    update(s, { vertical: 1 });
  }
  assert.deepEqual(s.events.map(e => e.kind), ['skip']);
  assert.ok(s.speed > before);
  assert.deepEqual([s.score, s.skips, s.skim], [75, 1, 0]);
  assert.deepEqual(update(s), []);
  const brief = start();
  brief.y = 2;
  update(brief);
  for (let i = 0; i < 20; i++) update(brief, { vertical: 1 });
  assert.deepEqual([brief.skimming, brief.skips, brief.score], [false, 0, 0]);
});


test('a miss breaks the streak and a cleared sanctuary restores one heart, up to three', () => {
  const s = start();
  cross(s);
  cross(s);
  assert.deepEqual(cross(s, { x: 0, y: CEILING }), ['hit']);
  assert.deepEqual([s.combo, s.best, s.miss, s.health], [0, 2, 1, 2]);
  cross(s);
  assert.equal(s.last.points, 200, 'the old streak no longer boosts the score');
  for (let k = 1; k <= 2; k++) {
    for (let i = s.index; i < k * LEG - 1; i++) cross(s);
    assert.deepEqual(cross(s), ['checkpoint']);
    assert.equal(s.health, 3);
    assert.equal(zone(s), k);
    assert.equal(s.last.points, 200 + Math.min(8, s.combo - 1) * 25 + 300);
  }
});

test('losing the last heart ends the run exactly once, even at the finish', () => {
  const s = start({ mode: 'daily' });
  const miss = { x: 0, y: CEILING };
  cross(s, miss);
  cross(s, miss);
  assert.equal(s.health, 1);
  s.index = FINISH - 1;
  assert.deepEqual(cross(s, miss), ['hit', 'fall']);
  assert.deepEqual([s.health, s.over, s.won, s.miss], [0, true, false, 3]);
  const tick = s.tick;
  assert.deepEqual(update(s), []);
  assert.equal(s.tick, tick);
});

test('pointer and keyboard steering stop at the same world limits', () => {
  const keys = start(), pointer = start();
  for (let i = 0; i < 120; i++) {
    update(keys, { horizontal: 1, vertical: -1 });
    update(pointer, { x: 100, y: -100 });
  }
  assert.deepEqual(keys, pointer);
  assert.deepEqual([keys.x, keys.y, keys.vx, keys.vy], [WIDTH, FLOOR, 0, 0]);
  for (let i = 0; i < 220; i++) update(keys, { horizontal: -1, vertical: 1 });
  assert.deepEqual([keys.x, keys.y, keys.vx, keys.vy], [-WIDTH, CEILING, 0, 0]);
});

test('a complete seeded flight reproduces every event and finishes in the third region', () => {
  const options = { mode: 'daily', ...dailySeed(new Date('2026-12-16T12:00:00Z')) };
  const { s, events } = fly(options);
  assert.deepEqual(fly(options), { s, events });
  assert.deepEqual([s.over, s.won, zone(s)], [true, true, 2]);
  assert.deepEqual([s.index, s.hit, s.best, s.miss, s.gold], [FINISH, FINISH, FINISH, 0, 6]);
  assert.equal(events.filter(e => e.kind === 'checkpoint').length, 3);
  assert.deepEqual(events.slice(-2).map(e => e.kind), ['checkpoint', 'finish']);
  assert.equal(s.score, events.reduce((total, e) => total + (e.points ?? 0), 0));
  assert.equal(current(s), undefined);
  assert.deepEqual(pilot(s), {});
  const tick = s.tick;
  assert.deepEqual(update(s, { break: true }), []);
  assert.equal(s.tick, tick);
  assert.ok(fly({ mode: 'rally', seed: 42 }).s.won);
});

test('roam streams new seeded courses at continuous distances even after repeated misses', () => {
  const s = start({ mode: 'roam', seed: 77 });
  for (let page = 1; page <= 3; page++) {
    const previous = s.course, end = previous.at(-1).d;
    for (let i = 0; i < FINISH; i++) {
      const row = current(s);
      const events = cross(s, { x: row.x > 0 ? -WIDTH : WIDTH, y: CEILING });
      assert.deepEqual(events, ['hit']);
    }
    assert.deepEqual([s.over, s.won, s.health, s.miss], [false, false, 3, page * FINISH]);
    assert.deepEqual([s.index, zone(s), s.course.length], [0, 0, FINISH]);
    assert.notEqual(s.course, previous);
    assert.ok(current(s).d > s.d && s.d >= end);
    const next = gates(s.seed + page * FINISH);
    assert.deepEqual(s.course, next.map(row => ({ ...row, d: row.d + end })));
  }
  assert.deepEqual(cross(s), ['perfect']);
});

test('hatchlings stick with the rider through a missed sanctuary and score on arrival exactly once', () => {
  const s = start({ seed: 32 });
  s.index = 4;
  cross(s, current(s).gold);
  s.index = 9;
  cross(s, current(s).gold);
  assert.deepEqual(s.escorts.map(b => b.color), [0, 1]);
  assert.equal(s.home, 0);
  s.index = LEG - 1;
  cross(s, {x: WIDTH, y: CEILING});
  assert.deepEqual([s.health, s.home, s.escorts.length, s.last.rescued], [2, 0, 2, 0]);
  s.index = 2 * LEG - 1;
  cross(s);
  assert.deepEqual([s.health, s.home, s.last.rescued, s.last.points], [3, 2, 2, 1500]);
  assert.equal(s.escorts.length, 0);
  assert.equal(s.released.length, 2);
  s.index = FINISH - 1;
  cross(s);
  assert.deepEqual([s.home, s.last.rescued, s.released.length], [2, 0, 0]);
  assert.equal(fly({ seed: 7 }).s.home, 6);
});

test('post-flight commentary and shared results describe the actual mode and rescues', async () => {
  const {commentary, shareText} = await import('../src/games/skybreak/tailwind/lines.js');
  const {s} = fly({mode: 'daily', ...dailySeed(new Date('2026-12-16T00:00:00Z'))});
  const text = shareText(s);
  assert.match(text, /Daily Run 2026-12-16/);
  assert.match(text, /6 home, 36 rings, 36 in a row/);
  assert.match(text, /games\/skybreak\?daily$/);
  assert.match(shareText(start({mode:'roam'})), /Free Flight/);
  assert.doesNotMatch(shareText(start()), /daily/i);
  for (const state of [s, {...s,home:4}, {...s,hit:32,home:0}, {...s,hit:35,home:5},
    start(), start({mode:'roam'}), {...s,won:false}, {...s,won:false,escorts:[{}]}, {...start(),miss:3}]) {
    const line = commentary(state);
    assert.equal(line,line.toLowerCase());
    assert.doesNotMatch(line,/\b(buy|sell|invest|trading|profit)\b/);
    assert.ok(line.length > 10);
  }
});

test('Gale Charge builds on gates and cliff skims and powers Dragonburst Flock Surge with wider magnet & flock bonuses', () => {
  const s = start({ seed: 19 });
  assert.equal(s.gale, 0);
  assert.equal(galeReady(s), false);
  // Cannot unleash Dragonburst before Gale Charge is full
  assert.deepEqual(update(s, { surge: true }), []);
  // Build Gale Charge through consecutive gates + island edge skimming
  for (let i = 0; i < 4; i++) cross(s);
  assert.ok(s.gale > 50);
  // Skim outer cliff edge to top off Gale Charge
  s.x = WIDTH - 0.8;
  s.speed = 26;
  for (let i = 0; i < 240 && s.gale < GALE_MAX; i++) {
    s.d = Math.min(s.d, current(s).d - 5);
    update(s, { horizontal: 1 });
  }
  assert.equal(s.gale, GALE_MAX);
  assert.equal(galeReady(s), true);
  assert.ok(s.nearMissTime > 0);
  // Ensure at least one escort hatchling so we verify V-formation flock bonus
  s.escorts.push({ color: 0, at: s.tick });
  const beforeScore = s.score;
  const surgeEvents = update(s, { surge: true });
  assert.equal(surgeEvents[0].kind, 'surge');
  assert.equal(surgeEvents[0].points, 150);
  assert.equal(s.gale, 0);
  assert.equal(s.surges, 1);
  assert.ok(s.surge > DRAGONBURST_TIME - .05);
  assert.equal(s.score, beforeScore + 150);
  assert.ok(['B', 'A', 'S', 'S+'].includes(liveFlightRank(s)));
  // Wider magnetic pull saves a wide near-miss ring during Dragonburst Surge & awards flock bonus
  const row = current(s);
  const g = opening(row, s.t + STEP);
  const ev = cross(s, { x: g.x, y: g.y + 1.35 * g.r });
  assert.ok(ev.includes('ring'));
  assert.equal(s.last.save, true);
  assert.ok(s.last.points > 150);
  assert.ok(['C', 'B', 'A', 'S', 'S+'].includes(flightGrade(s)));
});
