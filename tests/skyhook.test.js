import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLines } from './helpers/agi1-lines.js';
import { R, HZ, DAILY, dailySeed, stop, createRun, aim, position, hold, release, cancel, tick, pilot, relayCenter, boost } from '../src/games/skyhook/rules.js';
import { startRoute, fly, aimBank, launchBank, point, sweetSpot, parcelRadius, whiplashRatio, courierRank } from '../src/games/skyhook/whiplash.js';
import { LINES, say, shareText } from '../src/games/skyhook/lines.js';

function launch(s, angle) {
  assert.ok(hold(s));
  s.angle = angle;
  assert.ok(release(s));
  let event;
  for (let i = 0; i < HZ * 2 && !event; i++) event = tick(s);
  assert.ok(event);
  for (let i = 0; i < HZ && s.phase === 'dock'; i++) tick(s);
  return event;
}

test('skyhook: seeded runs repeat to the tick, and daily routes change at midnight UTC', () => {
  const a = dailySeed(new Date('2026-03-31T23:59:59.999Z'));
  const b = dailySeed(new Date('2026-04-01T00:00:00Z'));
  assert.equal(a.day, '2026-03-31');
  assert.notEqual(a.seed, b.seed);
  assert.deepEqual(a, dailySeed(new Date('2026-04-01T02:00:00+03:00')));
  assert.notDeepEqual(stop(a.seed, 9), stop(b.seed, 9));
  const one = createRun(a), two = createRun(a);
  for (let i = 0; i < 4200; i++) assert.deepEqual(pilot(one), pilot(two));
  assert.deepEqual(one, two);
  assert.ok(one.delivered > DAILY);
  assert.equal(one.over, false);
});

test('skyhook: painted release windows match ray intersections in both directions', () => {
  const spins = new Set();
  for (let seed = 0; seed < 13; seed++) {
    const s = createRun({ seed: seed * 7919 });
    for (let i = 0; i < 22; i++) {
      const { arc, gold, anchor, goal } = s;
      spins.add(anchor.spin);
      assert.ok(aim(s, arc.from).hit && aim(s, arc.to).hit);
      assert.ok(!aim(s, arc.from - anchor.spin * .001).hit);
      assert.ok(!aim(s, arc.to + anchor.spin * .001).hit);
      assert.ok(aim(s, gold.from).perfect && aim(s, gold.to).perfect);
      assert.ok(!aim(s, gold.from - anchor.spin * .001).perfect);
      assert.ok(!aim(s, gold.to + anchor.spin * .001).perfect);
      const a = aim(s, gold.center);
      const end = launch(s, gold.center);
      assert.ok(end.perfect && end.hit);
      assert.ok(Math.abs(Math.hypot(end.x - goal.x, end.y - goal.y) - R) < 1e-5);
      assert.ok(Math.abs(end.x - a.x - a.vx * a.length) < 1e-5);
      assert.deepEqual(s.anchor, goal);
    }
  }
  assert.equal(spins.size, 2);
});

test('skyhook: timing feedback follows spin, including after a full lap', () => {
  for (const seed of [7, 3679, 48757, 746354]) {
    for (const [delta, miss] of [[-.7, 'early'], [0, null], [.7, 'late']]) {
      const s = createRun({ seed });
      hold(s);
      s.angle = s.arc.center + (delta + 2 * Math.PI) * s.anchor.spin;
      release(s);
      let result;
      for (let i = 0; i < HZ && !result; i++) result = tick(s);
      assert.equal(result.miss, miss);
    }
  }
});

test('skyhook: cancel, double input and late presses cannot spend stamps', () => {
  const s = createRun();
  assert.equal(release(s), false);
  assert.equal(hold(s), true);
  assert.equal(hold(s), false);
  tick(s);
  cancel(s);
  const p = position(s);
  for (let i = 0; i < HZ; i++) tick(s);
  assert.deepEqual(position(s), p);
  assert.equal(release(s), false);
  assert.equal(s.stamps, 3);
  hold(s);
  s.angle = s.gold.center;
  release(s);
  assert.equal(hold(s), false);
  assert.equal(release(s), false);
  for (let n = 0; n < HZ && s.phase === 'flight'; n++) tick(s);
  assert.equal(s.phase, 'dock');
  assert.equal(hold(s), false);
  assert.equal(s.stamps, 3);
});

test('skyhook: miss retries the same stop, three misses end a run permanently', () => {
  const s = createRun({ seed: 327 });
  const goal = s.goal;
  for (let i = 2; i >= 0; i--) {
    const miss = launch(s, s.arc.center + Math.PI);
    assert.equal(miss.hit, false);
    assert.equal(s.stamps, i);
    assert.deepEqual(goal, s.goal);
  }
  assert.equal(s.score, 0);
  assert.equal(s.over, true);
  const last = structuredClone(s);
  for (let i = 0; i < HZ; i++) { hold(s); tick(s); release(s); cancel(s); }
  assert.deepEqual(s, last);
});

test('skyhook: successive gold awards postage, the first lap matters, and mint breaks the chain', () => {
  const s = createRun();
  launch(s, s.arc.center + Math.PI);
  assert.equal(s.stamps, 2);
  assert.equal(launch(s, s.gold.center).points, 225);
  assert.equal(launch(s, s.gold.center).points, 245);
  assert.equal(launch(s, s.gold.center).refund, true);
  assert.equal(s.stamps, 3);
  for (let i = 0; i < 5; i++) launch(s, s.gold.center);
  assert.equal(s.stamps, 3);
  assert.equal(s.bestChain, 8);
  assert.equal(launch(s, s.arc.from).points, 225);
  assert.equal(s.chain, 0);
  hold(s);
  for (let n = 0; n < 10 * HZ && (s.turn < Math.PI * 2 || !aim(s).perfect); n++) tick(s);
  release(s);
  let event;
  for (let n = 0; n < HZ && s.phase === 'flight'; n++) event = tick(s);
  assert.equal(event.points, 200);
});

test('skyhook: auto courier plays complete 12-stop dailies without extra moves or special scoring', () => {
  for (const seed of [0, 7, 32761, 0xFFFFFFFF]) {
    const s = createRun({ seed, mode: 'daily', day: '2026-12-15' });
    for (let i = 0; i < HZ * 65; i++) pilot(s);
    assert.ok(s.won && s.over);
    assert.equal(s.delivered, DAILY);
    assert.equal(s.bestChain, DAILY);
    assert.equal(s.stamps, 3);
    assert.match(shareText(s), /SKYHOOK · Daily Run 2026-12-15/);
    assert.ok(shareText(s).includes(String(s.score)));
  }
});

test('skyhook: commentary is short, lowercase, original and family friendly', () => {
  checkLines(LINES);
  const all = Object.values(LINES).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [key, lines] of Object.entries(LINES)) {
    assert.equal(say(key, lines.length), lines[0]);
    for (const line of lines) assert.equal(line.toLowerCase(), line);
  }
});

test('skyhook: a single relay input per flight links three different windows', () => {
  const s = createRun({seed:7});
  for (let i=0;i<7;i++) {
    hold(s);
    s.angle = s.gold.center;
    release(s);
    if (i < 6) while (s.elapsed < relayCenter(s)*s.duration) tick(s);
    assert.equal(boost(s),i<6);
    assert.equal(boost(s),null);
    let result;
    while (!result) result=tick(s);
    assert.equal(result.bonus,i<6 ? 100+25*Math.min(i,4) : 0);
    while (s.phase==='dock') tick(s);
  }
  assert.equal(s.relays,6);
  assert.equal(s.relayChain,0);
  assert.equal(s.stamps,3);
});

test('skyhook: tangent apex whiplash fires boom, charges hyper-mail overdrive for 2x score and wider parcel catch', () => {
  const s = startRoute({ seed: 7, mode: 'daily', day: '2026-12-16' });
  assert.equal(parcelRadius(s), 25);
  assert.equal(whiplashRatio(s), 0);
  // Aim dead-center into the chute on stop 0 (tangent sweet-spot)
  assert.ok(aimBank(s));
  point(s, s.dest);
  assert.equal(sweetSpot(s).active, true);
  assert.equal(launchBank(s), true);
  assert.equal(s.whiplash, true);
  assert.equal(s.whiplashes, 1);
  assert.ok(s.lastLaunch.whiplash);
  assert.ok(whiplashRatio(s) > 0);
  // Fly consecutive sweet-spot deliveries via auto-pilot until Hyper-Mail Overdrive ignites
  let sawOverdriveDelivery = false;
  for (let i = 0; !s.over && i < 10000; i++) {
    const ev = fly(s, true);
    if (ev?.overdrive && ev.hit) {
      sawOverdriveDelivery = true;
      assert.equal(ev.mult, 2);
    }
    if (s.overdriveLeft > 0) {
      assert.equal(parcelRadius(s), 44);
    }
  }
  assert.ok(s.won && s.delivered === DAILY);
  assert.ok(s.overdrives >= 1, 'Hyper-Mail Overdrive activates on chained sweet-spot deliveries');
  assert.ok(sawOverdriveDelivery, 'Overdrive doubles delivery points');
  assert.ok(['A', 'S', 'S+'].includes(courierRank(s)));
});
