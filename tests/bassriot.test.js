import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLines } from './helpers/agi1-lines.js';
import { LINES, say, shareText } from '../src/games/bassriot/lines.js';
import { create, act, advance, target, dailySeed, rankForStyle, isOverdrive, finalGrade, MAX_CHARGE, MAX_OVERDRIVE, OVERDRIVE_BEATS, RADIUS } from '../src/games/bassriot/rules.js';

const events = (s, type) => s.events.filter(e => e.type === type);

function dance(s, beat) {
  const counter = s.enemies.some(e => e.attackAt === beat);
  act(s, counter ? 'parry' : s.charge === MAX_CHARGE ? 'spin' : 'hit');
}

test('Bass Riot resolves the same inputs at different frame rates and after a saved cursor', () => {
  const a = create(29), b = create(29);
  let saved;
  for (let beat = 0; beat < 49; beat++) {
    if (beat === 7) saved = JSON.parse(JSON.stringify(a));
    const dx = Math.sin(beat), dz = Math.cos(beat);
    advance(a, beat, dx, dz);
    for (let t = 1; t <= 23; t++) advance(b, beat - 1 + t / 23, dx, dz);
    dance(a, beat);
    dance(b, beat);
    if (saved) {
      advance(saved, beat, dx, dz);
      dance(saved, beat);
    }
  }
  assert.deepEqual(a, b);
  assert.deepEqual(a, saved);
  assert.ok(a.wave > 3 && a.kos > 15);
  assert.notDeepEqual(create(0).enemies, create(1).enemies);
});

test('a daily seed changes at midnight UTC regardless of local offset', () => {
  const last = dailySeed(new Date('2026-12-16T23:59:59Z'));
  assert.equal(last.day, '2026-12-16');
  assert.deepEqual(last, dailySeed(new Date('2026-12-17T07:59:59+08:00')));
  assert.notEqual(last.seed, dailySeed(new Date('2026-12-17T00:00:00Z')).seed);
});

test('on-beat attacks pay more, but offbeat attacks still land after the lunge', () => {
  for (const [beat, perfect] of [[0, true], [.18, true], [.2, false], [.5, false], [.82, true]]) {
    const s = create(5);
    advance(s, beat);
    const e = target(s);
    assert.equal(act(s, 'hit'), true);
    assert.equal(act(s, 'hit'), false);
    assert.equal(s.hero.action, 'jab');
    advance(s, beat + .12);
    assert.equal(e.hp, e.maxHp);
    assert.ok(s.hero.x || s.hero.z);
    advance(s, beat + .17);
    assert.equal(e.maxHp - e.hp, perfect ? 2 : 1);
    assert.equal(s.perfects, perfect ? 1 : 0);
    assert.equal(s.charge, perfect ? 16 : 5);
    assert.equal(s.score, perfect ? 150 : 50);
    assert.equal(events(s, 'hit')[0].id, e.id);
    assert.equal(events(s, 'hit')[0].perfect, perfect);
  }
});

test('aim can override auto targeting and an unreachable swing earns no points', () => {
  const s = create(8);
  s.enemies.length = 2;
  const [right, left] = s.enemies;
  Object.assign(right, { x: 2, z: 0, attackAt: 1 });
  Object.assign(left, { x: -1, z: 0 });
  assert.equal(target(s), right);
  assert.equal(target(s, -1, 0), left);
  act(s, 'hit', -1, 0);
  advance(s, .5);
  assert.equal(left.hp, 1);
  assert.equal(right.hp, 3);
  advance(s, .8);
  s.enemies = [right];
  s.hero.x = -4.45;
  Object.assign(right, { x: 4.45, z: 0 });
  assert.equal(act(s, 'hit', 1, 0), true);
  assert.equal(events(s, 'miss').length, 1);
  assert.equal(s.combo, 0);
  assert.equal(s.score, 150);
});

test('jab, hook and kick chain into a second nearby hit and one full-room spin', () => {
  const s = create(1);
  assert.equal(act(s, 'spin'), false);
  for (let b = 0; b < 6; b++) {
    advance(s, b);
    act(s, 'hit');
    assert.equal(s.hero.action, ['jab', 'hook', 'kick'][b % 3]);
  }
  advance(s, 6);
  assert.equal(s.combo, 7);
  assert.equal(s.charge, MAX_CHARGE);
  assert.equal(events(s, 'ready').length, 1);
  const before = s.enemies.filter(e => e.hp).length;
  assert.equal(act(s, 'spin'), true);
  assert.equal(s.charge, 0);
  assert.equal(act(s, 'dodge'), false);
  assert.equal(act(s, 'parry'), false);
  advance(s, 6.4);
  assert.equal(events(s, 'hit').filter(e => e.action === 'spin').length, before);
  assert.equal(s.charge, 0);
  assert.equal(s.kos, 5);
  assert.equal(target(s), null);
  assert.equal(act(s, 'hit'), false);
  assert.ok(s.enemies.some(e => e.action === 'ko'));
  const chain = s.combo;
  s.hero.hp -= 2;
  advance(s, 8);
  assert.equal(s.wave, 2);
  assert.equal(s.hero.hp, s.hero.maxHp - 1);
  assert.equal(s.combo, chain);
  assert.ok(s.enemies.every(e => e.hp > 0));
});

test('a parry reads a half-beat wind-up window with a small late grace', () => {
  for (const [t, works, perfect] of [[2.49, false], [2.5, true, false], [3, true, true], [3.18, true, true], [3.2, false]]) {
    const s = create(19);
    advance(s, t);
    const [tell] = events(s, 'tell');
    assert.equal(tell.attackAt - tell.beat, 2);
    act(s, 'parry');
    assert.equal(act(s, 'parry'), false);
    advance(s, 3.5);
    assert.equal(s.hero.hp, s.hero.maxHp - (works ? 0 : 1));
    assert.equal(s.parries, works ? 1 : 0);
    if (works) {
      assert.equal(events(s, 'parry')[0].perfect, perfect);
      assert.equal(s.charge, perfect ? 30 : 20);
      assert.equal(events(s, 'ko')[0].id, tell.id);
    }
  }
});

test('a moonwalk faces backwards, avoids a strike and cannot be spammed', () => {
  const s = create(3);
  advance(s, 2.7);
  assert.equal(act(s, 'dodge', 1, 0), true);
  advance(s, 3);
  assert.equal(s.hero.action, 'dodge');
  assert.ok(Math.sin(s.hero.angle) < -.99 && s.hero.x > 0);
  assert.equal(events(s, 'evade').length, 1);
  assert.equal(act(s, 'dodge', 1, 0), false);
  advance(s, 3.9);
  assert.equal(s.hero.hp, s.hero.maxHp);
  assert.equal(act(s, 'dodge'), false);
  advance(s, 4.1);
  assert.equal(act(s, 'dodge'), true);
});

test('a moonwalk timed to contact earns a spin on the next beat, an early escape does not', () => {
  for (const at of [2.68, 2.9, 3, 3.1]) {
    const s = create(3);
    advance(s, at);
    assert.ok(act(s, 'dodge'));
    advance(s, 4);
    const timed = at !== 2.68;
    assert.equal(s.hero.hp, 6);
    assert.equal(events(s, 'evade')[0].perfect, timed);
    assert.equal(s.perfects, Number(timed));
    assert.equal(s.charge, timed ? MAX_CHARGE : 0);
    assert.equal(act(s, 'spin'), timed);
    advance(s, 4.4);
    assert.equal(s.charge, 0);
    assert.equal(s.kos, timed ? 5 : 0);
  }
});

test('the third-wave headliner repeats a protected strike unless countered', () => {
  for (const counter of [false, true]) {
    const s = create(19);
    s.wave = 2;
    s.waveAt = 1;
    s.enemies = [];
    advance(s, 2);
    const boss = target(s);
    assert.equal(boss.kind, 'boss');
    assert.equal(boss.attackAt, 4);
    assert.equal(boss.armor, true);
    assert.ok(events(s, 'wave').at(-1).boss);
    act(s, 'hit');
    advance(s, 4);
    assert.equal(boss.hp, boss.maxHp - 2);
    assert.equal(boss.attackAt, 4);
    if (counter) act(s, 'parry');
    advance(s, 5);
    assert.equal(boss.followUp, !counter);
    assert.equal(s.hero.hp, s.hero.maxHp - (counter ? 0 : 2));
    if (!counter) assert.equal(boss.attackAt, 7);
    else assert.equal(boss.hp, boss.maxHp - 7);
  }
});

test('combo expiry breaks the streak without losing the best combo', () => {
  const s = create(6);
  s.nextTell = 8;
  act(s, 'hit');
  advance(s, 3.4);
  assert.equal(s.combo, 1);
  advance(s, 3.45);
  assert.equal(s.combo, 0);
  assert.equal(s.bestCombo, 1);
  assert.equal(events(s, 'break').length, 1);
});

test('endless rush keeps rivals on the rooftop and attacks on distinct beats', () => {
  const s = create(131);
  for (let beat = 0; beat < 172; beat++) {
    advance(s, beat, Math.cos(beat) * 4, Math.sin(beat) * 4);
    dance(s, beat);
    assert.ok(s.enemies.length <= 8);
    for (const f of [s.hero, ...s.enemies]) {
      assert.ok(Math.hypot(f.x, f.z) <= RADIUS + 1e-9);
      assert.ok(f.hp >= 0 && f.hp <= f.maxHp);
      assert.ok(Number.isFinite(f.angle));
    }
    assert.ok(s.charge >= 0 && s.charge <= MAX_CHARGE);
  }
  assert.ok(s.wave > 10);
  const attacks = events(s, 'tell').map(e => e.attackAt);
  assert.equal(new Set(attacks).size, attacks.length);
  for (const e of events(s, 'wave')) assert.equal(e.boss, e.wave % 3 === 0);
  assert.equal(s.score, s.events.reduce((sum, e) => sum + (e.points || 0), 0));
});

test('invalid and stale inputs cannot corrupt state, and defeat is final', () => {
  const s = create(123);
  advance(s, 2);
  const copy = structuredClone(s);
  for (const t of [0, -10, NaN, Infinity]) advance(s, t);
  assert.equal(act(s, 'hit', NaN, 0), false);
  assert.equal(act(s, 'invalid'), false);
  assert.deepEqual(s, copy);
  advance(s, 120);
  assert.equal(s.over, true);
  assert.equal(events(s, 'over').length, 1);
  assert.equal(s.hero.hp, 0);
  assert.equal(s.hero.action, 'ko');
  assert.equal(target(s), null);
  const end = structuredClone(s);
  advance(s, 123, 1, 1);
  for (const key of ['hit', 'parry', 'dodge', 'spin']) assert.equal(act(s, key), false);
  assert.deepEqual(s, end);
});

test('AGI-1 comments on the set, and the share text contains only run details', () => {
  checkLines(LINES);
  for (const key of ['down', 'boss', 'combo', 'daily']) {
    assert.ok(LINES[key].length >= 5);
    assert.ok(LINES[key].includes(say(key, 81)));
    assert.equal(say(key, 81), say(key, 81));
  }
  const result = { day: '2026-12-16', score: 3210, wave: 7, bestCombo: 21 };
  assert.match(shareText(result), /BASS RIOT.*Daily 2026-12-16.*3,210 points.*Wave 7.*21 hit combo/);
  assert.doesNotMatch(shareText({ ...result, day: null }), /Daily/);
});

test('Style Rank climbs D through SSS on perfect streaks and decays on misses or hits taken', () => {
  assert.equal(rankForStyle(0), 'D');
  assert.equal(rankForStyle(25), 'C');
  assert.equal(rankForStyle(55), 'B');
  assert.equal(rankForStyle(80), 'A');
  assert.equal(rankForStyle(110), 'S');
  assert.equal(rankForStyle(140), 'SSS');

  const s = create(11);
  assert.equal(s.styleRank, 'D');
  for (let b = 0; b < 14; b++) {
    advance(s, b);
    dance(s, b);
  }
  advance(s, 14.5);
  assert.ok(['A', 'S', 'SSS'].includes(s.bestStyleRank));
  assert.ok(events(s, 'rankUp').length >= 3);
  assert.ok(['A', 'S', 'S+'].includes(finalGrade(s)));
  advance(s, 16);
  s.hero.x = -4.45;
  s.enemies = [s.enemies.find(e => e.hp) || s.enemies[0]];
  Object.assign(s.enemies[0], { x: 4.45, z: 0, hp: 5 });
  const beforeMiss = s.style;
  assert.equal(act(s, 'hit', 1, 0), true);
  assert.ok(s.style < beforeMiss);
});

test('Bass Drop Overdrive blasts a room-wide stun shockwave, doubles hit points for 8 beats and stays deterministic', () => {
  const s = create(7);
  assert.equal(act(s, 'drop'), false);
  // Charge overdrive via perfect rhythm chain
  for (let b = 0; b < 14 && s.overdrive < MAX_OVERDRIVE; b++) {
    advance(s, b);
    dance(s, b);
  }
  advance(s, Math.floor(s.beat) + 2);
  assert.equal(s.overdrive, MAX_OVERDRIVE);
  assert.ok(events(s, 'overdriveReady').length >= 1);
  // Ensure there is an incoming attack to verify shockwave stun cancels tells
  const alive = s.enemies.filter(e => e.hp > 0);
  assert.ok(alive.length > 0);
  alive[0].attackAt = s.beat + 1;
  alive[0].armor = true;
  const startBeat = s.beat;
  assert.equal(act(s, 'drop'), true);
  assert.equal(s.overdrive, 0);
  assert.equal(s.drops, 1);
  assert.equal(isOverdrive(s), true);
  assert.equal(s.overdriveUntil, startBeat + OVERDRIVE_BEATS);
  assert.equal(alive[0].attackAt, null);
  assert.equal(alive[0].armor, false);
  assert.equal(alive[0].action, 'hurt');
  // Cannot trigger a second drop while already in overdrive
  assert.equal(act(s, 'drop'), false);
  // Hit during overdrive earns 2x points and matches event points sum invariant
  advance(s, startBeat + 1);
  assert.equal(act(s, 'hit'), true);
  advance(s, startBeat + 1.3);
  const encoreHit = events(s, 'hit').at(-1);
  assert.equal(encoreHit.encore, true);
  assert.equal(s.score, s.events.reduce((sum, e) => sum + (e.points || 0), 0));
  // Overdrive expires cleanly after OVERDRIVE_BEATS
  advance(s, startBeat + OVERDRIVE_BEATS + .1);
  assert.equal(isOverdrive(s), false);
  assert.equal(events(s, 'overdriveEnd').length, 1);
  // Defeat blocks drop
  s.over = true;
  s.overdrive = MAX_OVERDRIVE;
  assert.equal(act(s, 'drop'), false);
});
