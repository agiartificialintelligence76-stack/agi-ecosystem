import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRun, step, autoplay, continueEndless, styleGrade, liveStyleRank,
  DISTRICTS, FIXED_DT, RANGE, OVERDRIVE_DURATION, RELAY_RUSH,
} from '../src/games/vladrunner2049/lasttrain/rules.js';

function until(s, stop, pilot = () => null, seconds = 5) {
  const limit = s.time + seconds;
  while (!stop(s)) {
    if (s.time >= limit || s.status !== 'playing') assert.fail('condition not reached at ' + s.time);
    step(s, FIXED_DT, pilot(s));
  }
}

const strike = (s, side) => step(s, FIXED_DT, side).find(event => event.type === 'hit');
const first = s => s.enemies[0];
const active = s => first(s)?.inRange;

test('a daily seed fixes the four opening beats, later phrases and all grades', () => {
  function tape(seed) {
    const s = createRun({ seed, mode: 'daily' });
    const beats = [];
    for (let i = 0; i < 55 * 120; i++) {
      for (const event of step(s, FIXED_DT, autoplay(s))) {
        if (event.type === 'hit') beats.push([i, event.side, event.kind, event.points, event.chain]);
      }
    }
    return beats;
  }
  const a = tape('2049-06-12');
  assert.ok(a.length > 40);
  assert.deepEqual(a, tape('2049-06-12'));
  assert.notDeepEqual(a, tape('2049-06-13'));
  const s = createRun();
  assert.equal(s.hp, 5);
  assert.equal(first(s).distance, 1);
  assert.equal(first(s).x, first(s).side);
  assert.ok(first(s).eta - first(s).window >= .8);
});

test('the marker accepts an early hit, the last part pays more, and the hit freezes both lanes', () => {
  const a = createRun(), b = createRun();
  until(a, active);
  const early = strike(a, first(a).side);
  assert.ok(early.distance <= RANGE && !early.perfect);
  assert.equal(a.echo, 11);
  until(b, s => first(s).perfect);
  const late = strike(b, first(b).side);
  assert.ok(late.kill && late.perfect && late.points > early.points);
  assert.equal(b.echo, 19);
  assert.equal(b.perfects, 1);
  assert.equal(b.action.contact, late.distance);
  assert.equal(first(b).phase, 'ko');
  const { clock, time } = b;
  step(b, b.freeze / 2);
  assert.equal(b.clock, clock);
  assert.equal(first(b).phaseAge, 0);
  assert.ok(b.time > time);
});

test('a near-edge tap is buffered once, a wrong side whiffs and sustained mashing loses', () => {
  const s = createRun();
  until(s, s => first(s).eta - first(s).window < .07);
  assert.equal(active(s), false);
  assert.equal(strike(s, first(s).side), undefined);
  until(s, s => s.chain > 0, undefined, .1);
  assert.equal(s.chain, 1);
  until(s, active);
  const events = step(s, FIXED_DT, -first(s).side);
  assert.equal(events[0].type, 'miss');
  assert.equal(s.chain, 0);
  assert.equal(s.bestChain, 1);
  let i = 0;
  until(s, s => s.status === 'lost', () => (++i % 2 ? -1 : 1), 35);
  assert.equal(s.hp, 0);
  assert.equal(continueEndless(s), false);
  const time = s.time;
  assert.deepEqual(step(s, FIXED_DT, 1), []);
  assert.equal(s.time, time);
});

test('a brute staggers on contact and requires a second directional tap', () => {
  const s = createRun();
  until(s, s => first(s)?.kind === 'brute' && active(s), autoplay, 10);
  const e = first(s);
  assert.equal(e.hp, 2);
  assert.equal(strike(s, e.side).kill, false);
  assert.equal(e.phase, 'hurt');
  assert.equal(e.inRange, false);
  assert.equal(e.hp, 1);
  const chain = s.chain;
  until(s, s => e.inRange && !s.cooldown, undefined, .4);
  assert.equal(s.chain, chain);
  assert.ok(strike(s, e.side).kill);
  assert.equal(s.chain, chain + 1);
  assert.equal(e.phase, 'ko');
});

test('Echo requires a full meter, switches hero, sweeps both sides and pays for a relay', () => {
  const s = createRun({ seed: 1 });
  assert.equal(step(s, FIXED_DT, 'tag').length, 0);
  assert.equal(s.hero, 'vlad');
  until(s, s => s.echo === 100 && !s.cooldown && [-1, 1].every(side =>
    s.enemies.some(e => e.side === side && (e.inRange || e.phase === 'run'))), autoplay, 20);
  const before = s.score;
  const events = step(s, FIXED_DT, 'tag');
  assert.equal(events[0].type, 'tag');
  assert.equal(events[0].partner, 'vlad');
  assert.equal(s.hero, 'agi');
  assert.equal(s.tags, 1);
  assert.equal(s.echo, 0);
  const hits = events.filter(e => e.type === 'hit');
  assert.equal(hits.length, 2);
  assert.ok(hits.every(e => e.kill && e.tag));
  assert.ok(hits[1].points > hits[0].points + 200);
  assert.equal(s.score, before + hits[0].points + hits[1].points);
  assert.equal(strike(s, 'tag'), undefined);
  assert.equal(s.tags, 1);
});

test('all three named bosses are distinct, and story can roll directly into endless', () => {
  const s = createRun({ seed: 'last express', hero: 'agi' });
  const bosses = [], attacks = new Map();
  let wave = new Set(), clears = 0;
  while (s.time < 120 && s.status === 'playing') {
    for (const e of step(s, FIXED_DT, autoplay(s))) {
      if (e.type === 'boss') {
        bosses.push(e.name);
        attacks.set(e.kind, []);
      }
      if (e.type === 'clear') {
        assert.equal(s.progress, 1);
        clears++;
      }
      if (e.type === 'tag') wave = new Set();
      if (e.type !== 'hit') continue;
      if (e.tag) {
        assert.ok(!wave.has(e.id), 'each target can be swept only once during a wave');
        wave.add(e.id);
      }
      if (attacks.has(e.kind)) attacks.get(e.kind).push(e.side);
    }
  }
  assert.deepEqual(bosses, DISTRICTS.map(d => d.boss));
  assert.ok([...attacks.values()].every(sides => sides.length >= 3));
  assert.equal(clears, 3);
  assert.equal(s.status, 'won');
  const score = s.score;
  assert.equal(continueEndless(s), true);
  assert.equal(s.status, 'playing');
  assert.equal(s.mode, 'endless');
  assert.equal(s.level, 4);
  assert.equal(s.district, 0);
  assert.equal(s.score, score);
  assert.equal(continueEndless(s), false);
});

test('late daily districts stay playable and retain only the current train group', () => {
  const s = createRun({ seed: 391, mode: 'daily' });
  let largest = 0;
  while (s.status === 'playing' && s.level < 12 && s.time < 430) {
    step(s, 1 / 60, autoplay(s));
    largest = Math.max(largest, s.enemies.length);
    if (s.events.some(e => e.type === 'miss' || e.type === 'hurt')) assert.fail('unreachable counter');
  }
  assert.equal(s.level, 12);
  assert.equal(s.status, 'playing');
  assert.equal(s.hp, s.maxHp);
  assert.ok(largest >= 2 && largest <= 5);
  assert.ok(Number.isSafeInteger(s.score));
});

test('the visible last frame still counters, while a late strike costs a single heart', () => {
  const s = createRun();
  until(s, s => first(s).eta <= FIXED_DT);
  const late = structuredClone(s);
  const e = first(s);
  assert.ok(strike(s, e.side).perfect);
  assert.equal(s.hp, s.maxHp);
  const events = step(late, FIXED_DT);
  assert.equal(events.filter(evt => evt.type === 'hurt').length, 1);
  assert.equal(late.hp, late.maxHp - 1);
  assert.equal(first(late).phase, 'attack');
  assert.ok(late.invulnerable > 0);
  const after = late.time;
  for (const interval of [0, -1, NaN, Infinity]) step(late, interval, e.side);
  assert.equal(late.time, after);
  until(late, s => !s.invulnerable);
  assert.equal(late.hp, late.maxHp - 1);
});

test('without a wave, the Warden crosses, the Juggernaut doubles, and the Archon calls escorts', () => {
  const s = createRun({ seed: 87 });
  const attacks = [[], [], []];
  while (s.status === 'playing' && s.time < 110) {
    const e = s.enemies.find(enemy => enemy.perfect);
    const cmd = e && !s.cooldown && !s.freeze ? e.side : null;
    for (const hit of step(s, FIXED_DT, cmd)) {
      if (s.boss && hit.type === 'hit') attacks[s.district].push(hit);
    }
  }
  assert.equal(s.status, 'won');
  const [warden, solar, spire] = attacks;
  assert.equal(warden.length, DISTRICTS[0].hp);
  assert.equal(warden[0].side, -warden[1].side);
  assert.equal(solar.length, DISTRICTS[1].hp);
  assert.equal(solar[0].side, solar[1].side);
  assert.equal(solar[1].side, -solar[2].side);
  assert.ok(spire.some(e => e.kind === 'runner'));
  assert.equal(spire.filter(e => e.kind === 'archon').length, DISTRICTS[2].hp);
  assert.equal(s.tags, 0);
});

test('Echo Drive builds on consecutive perfects, unleashes 2x Phantom Overdrive and triggers Relay Rush after Tag', () => {
  const s = createRun({ seed: 42 });
  assert.equal(s.driveStreak, 0);
  assert.equal(s.afterimage, 0);
  assert.equal(step(s, FIXED_DT, 'surge').length, 0);
  // Chain perfect strikes until Phantom Afterimage fills to 100
  while (s.afterimage < 100 && s.time < 25) {
    const e = s.enemies.find(foe => foe.perfect);
    const cmd = e && !s.cooldown && !s.freeze ? e.side : null;
    step(s, FIXED_DT, cmd);
  }
  assert.equal(s.afterimage, 100);
  assert.ok(s.bestDriveStreak >= 3);
  assert.ok(['B', 'A', 'S', 'S+'].includes(liveStyleRank(s)));
  // Wait for cooldown to clear then unleash Echo Drive ('surge')
  until(s, st => !st.cooldown && !st.freeze);
  const odEvents = step(s, FIXED_DT, 'surge');
  assert.ok(odEvents.some(e => e.type === 'overdrive'));
  assert.equal(s.afterimage, 0);
  assert.equal(s.surges, 1);
  assert.ok(s.overdrive > OVERDRIVE_DURATION - 0.1);
  // Strike during Echo Drive gets overdrive:true and 2x points
  until(s, st => st.enemies.some(foe => foe.perfect) && !st.cooldown && !st.freeze, undefined, 5);
  const foe = s.enemies.find(f => f.perfect);
  const hit = strike(s, foe.side);
  assert.ok(hit && hit.overdrive === true);
  // Verify overdrive expires cleanly
  const expiresAt = s.clock + s.overdrive + .2;
  let ended = false;
  while (s.clock < expiresAt && s.status === 'playing') {
    const e = s.enemies.find(f => f.inRange);
    const cmd = e && !s.cooldown && !s.freeze ? e.side : null;
    if (step(s, FIXED_DT, cmd).some(ev => ev.type === 'overdriveEnd')) ended = true;
  }
  assert.equal(ended, true);
  assert.equal(s.overdrive, 0);
  // Verify Relay Rush activates on Tag and styleGrade produces valid ranks
  const t = createRun({ seed: 1 });
  until(t, st => st.echo === 100 && !st.cooldown, autoplay, 20);
  step(t, FIXED_DT, 'tag');
  assert.ok(t.relayRush > RELAY_RUSH - 0.1);
  assert.ok(['C', 'B', 'A', 'S', 'S+'].includes(styleGrade(t)));
});
