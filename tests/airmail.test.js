import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRun, step, autoplay, continueEndless, airmailGrade,
  FEVER_TIME, SLIPSTREAM_MAX, BOOST_TIME, ROUTES, STOPS
} from '../src/games/rideemagi/airmail/rules.js';

const dt = 1 / 120;
const play = (s, held = autoplay(s)) => step(s, dt, held);
const types = events => events.map(e => e.type);

test('Airmail • the daily street and timing tape are seeded independently of frame grouping', () => {
  const flight = group => {
    const s = createRun({ seed: '2026-12-16', mode: 'daily' });
    const tape = [];
    for (let frame = 0; frame < 1800 / group; frame++) {
      for (let i = 0; i < group; i++) {
        for (const e of play(s)) tape.push([frame * group + i, e.type, e.id, e.points]);
      }
    }
    return [s.x, s.y, s.score, s.roofs, s.items, tape];
  };
  assert.deepEqual(flight(1), flight(5));
  const a = createRun({ seed: '2026-12-16', mode: 'daily' });
  const b = createRun({ seed: '2026-12-17', mode: 'daily' });
  assert.notDeepEqual(a.roofs, b.roofs);
  assert.notDeepEqual(a.items, b.items);
});

test('Airmail • dive folds the plane, early release brakes and the ring predicts the exact next contact', () => {
  const s = createRun({ seed: 7 });
  for (let i = 0; i < 90; i++) play(s, false);
  assert.equal(s.glide, 1);
  const y = s.y;
  assert.ok(types(play(s, true)).includes('dive'));
  const speed = s.vy;
  assert.ok(s.diving && s.y > y);
  assert.ok(types(play(s, false)).includes('glide'));
  assert.ok(!s.diving && s.vy < speed);
  let predicted;
  for (let i = 0; i < 150 && !predicted; i++) {
    play(s, false);
    if (s.landing.perfect) predicted = s.landing;
  }
  assert.ok(predicted?.delivery);
  const address = s.target;
  for (let i = 0; i < 90 && !s.deliveries; i++) play(s, true);
  assert.equal(s.x, predicted.x);
  assert.equal(s.y, predicted.y);
  assert.equal(s.perfects, 1);
  assert.equal(address.awning.done, true);
  assert.ok(s.vy < 0 && s.squash === 1);
  assert.ok(s.target.id > address.id);
  for (let i = 0; i < 15; i++) play(s, true);
  assert.ok(s.vy < 0, 'held input cannot cancel the rebound at contact');
  assert.equal(s.deliveries, 1);
});

// Aim just above an actual generated stop, keeping the normal collision,
// item and event processing active on the following simulation step.
function landOn(s, id, offset = 0) {
  const r = s.roofs.find(v => v.id === id);
  Object.assign(s, { x: r.awning.x + offset * r.awning.w - s.speed * dt,
    y: r.y - 1, vy: 500, lock: 0 });
  return play(s, true).find(e => e.type === 'delivery');
}

test('Airmail • a center counts twice, Fever doubles points, and charge expires', () => {
  const s = createRun({ seed: 7 });
  const normal = landOn(s, 1, .41);
  assert.equal(normal.perfect, false);
  assert.equal(normal.points, 100);
  assert.equal(s.charge, .2);
  assert.equal(landOn(s, 2).perfect, true);
  assert.ok(Math.abs(s.charge - .6) < 1e-6);
  const last = landOn(s, 3);
  assert.equal(last.chain, 3);
  assert.equal(s.fever, FEVER_TIME);
  assert.equal(types(s.events).filter(t => t === 'fever').length, 1);
  const plain = structuredClone(s);
  plain.fever = plain.charge = 0;
  assert.equal(landOn(s, 4).points, 2 * landOn(plain, 4).points);
  for (let i = 0; i < FEVER_TIME * 120; i++) play(s);
  assert.equal(s.fever, 0);
  assert.equal(s.charge, 0);
});

test('Airmail • flying past a customer breaks the chain once but preserves health and charge', () => {
  const s = createRun();
  landOn(s, 1);
  const { hp, charge, bestChain } = s;
  const roof = s.target;
  Object.assign(s, { x: roof.awning.x + roof.awning.w / 2 - 1, y: 235, vy: 5 });
  assert.ok(types(play(s, false)).includes('miss'));
  assert.equal(roof.awning.missed, true);
  assert.equal(s.chain, 0);
  assert.equal(s.bestChain, bestChain);
  assert.equal(s.hp, hp);
  assert.equal(s.charge, charge);
  assert.ok(!types(play(s, false)).includes('miss'));
});

test('Airmail • a gap costs one heart, the next bounce is protected, and a heart cookie works once', () => {
  const s = createRun({ seed: 2 });
  const r = s.roofs[1], end = r.x + r.w;
  const drop = () => {
    Object.assign(s, { x: end + 4, y: 635, lock: 0, vy: 450 });
    return play(s, true).find(e => e.type === 'hurt');
  };
  assert.equal(drop(), undefined, 'first alley is practice');
  s.time = 5;
  assert.equal(drop().hazard, 'gap');
  assert.equal(s.hp, 2);
  assert.ok(s.invincible > 0 && s.vy < 0);
  assert.equal(drop(), undefined);
  assert.equal(s.hp, 2);
  const cookie = s.items.find(item => item.type === 'treat');
  Object.assign(s, { x: cookie.x, y: cookie.y + 42, vy: 0 });
  assert.ok(types(play(s, false)).includes('treat'));
  assert.equal(s.hp, 3);
  assert.equal(s.treats, 1);
  s.hp = 2;
  play(s, false);
  assert.equal(s.hp, 2);
  assert.equal(s.treats, 1);
});

test('Airmail • a chimney cannot charge two hits, Fever protects, and game over stops simulation', () => {
  const s = createRun({ seed: 7 });
  const r = s.roofs.find(roof => roof.chimney);
  const start = { x: r.chimney.x - 3, y: r.y - 48, lock: 0, time: 9, vy: 50, hp: 1 };
  Object.assign(s, start);
  const immune = structuredClone(s);
  immune.fever = 3;
  play(immune, true);
  assert.ok(immune.hp === 1 && immune.vy < 0);
  Object.assign(immune, start, { fever: 0 });
  assert.ok(!types(play(immune, true)).includes('hurt'));
  assert.equal(play(s, true).find(e => e.type === 'hurt').hazard, 'chimney');
  assert.equal(s.status, 'lost');
  const { x, time, score } = s;
  continueEndless(s);
  assert.deepEqual(play(s, true), []);
  assert.deepEqual([s.x, s.time, s.score, s.status], [x, time, score, 'lost']);
});

test('Airmail • all 48 deliveries connect, then endless keeps the same score and a bounded street', () => {
  const s = createRun({ seed: 7 }), clear = [], deliveries = [];
  for (let i = 0; i < 120 * 95 && s.status === 'playing'; i++) {
    for (const e of play(s)) {
      if (e.type === 'clear') clear.push(e.route);
      if (e.type === 'delivery') deliveries.push(i);
    }
  }
  assert.equal(s.status, 'won');
  assert.equal(s.progress, 1);
  assert.deepEqual(clear, [0, 1, 2]);
  assert.deepEqual(deliveries.slice(0, 5), [184, 377, 581, 742, 927]);
  assert.equal(s.perfects, STOPS * ROUTES.length);
  assert.equal(s.deliveries, s.perfects);
  assert.equal(s.hp, s.maxHp);
  const { x, score } = s;
  assert.deepEqual(play(s, true), []);
  assert.equal(continueEndless(s), s);
  assert.deepEqual([s.x, s.score, s.mode, s.level, s.route], [x, score, 'endless', 4, 0]);
  continueEndless(s);
  assert.equal(s.level, 4);
  for (let i = 0; i < 120 * 95; i++) {
    play(s);
    if (i % 90) continue;
    assert.ok(s.roofs.length < 30 && s.items.length < 150 && s.finishes.length < 3);
    assert.ok(s.landing.x > s.x);
    assert.ok(s.progress >= 0 && s.progress <= 1);
  }
  assert.ok(s.level >= 7 && s.score > score);
  assert.equal(s.status, 'playing');
  assert.equal(s.missed, 0);
});

test('Airmail • gaps, eaves and chimneys stay out of every delivery stripe', () => {
  for (let seed = 0; seed < 100; seed++) {
    let right = -Infinity;
    for (const { x, w, awning: a, chimney: c } of createRun({ seed }).roofs) {
      assert.ok(x > right);
      assert.ok(a.x - a.w / 2 > x && a.x + a.w / 2 < x + w);
      if (c) assert.ok(Math.abs(c.x - a.x) > a.w / 2 + 70);
      right = x + w;
    }
  }
});

test('Airmail • the dive cue has a human-sized reaction window, including the last pier', () => {
  const s = createRun({ seed: 7 });
  let cue = 0;
  for (let i = 0; i < 90 * 120 && s.status === 'playing'; i++) {
    cue = s.landing.delivery ? cue + 1 : 0;
    // Simulate holding a quarter second after the gold pin appears.
    play(s, s.diving || cue > 30);
  }
  assert.equal(s.status, 'won');
  assert.equal(s.deliveries, STOPS * ROUTES.length);
  assert.equal(s.hp, s.maxHp);
});

test('Airmail • Skystream Slipstream fills on high glides & clean dives and Wind-Burst gives updraft lift & wide magnet sweep', () => {
  const s = createRun({ seed: 7 });
  assert.equal(s.slipstream, 0);
  assert.equal(s.slipTier, 0);
  // Cannot trigger boost before Skystream is full
  assert.ok(!types(step(s, dt, 'boost')).includes('boost'));
  // Chain clean dives and high glides until Skystream fills
  let sawReady = false;
  for (let i = 0; i < 120 * 18 && s.slipstream < SLIPSTREAM_MAX; i++) {
    if (types(play(s)).includes('slipReady')) sawReady = true;
  }
  assert.equal(s.slipstream, SLIPSTREAM_MAX);
  assert.equal(s.slipTier, 3);
  assert.equal(sawReady, true);
  assert.ok(s.highGlideTime > 0);
  assert.ok(s.bestCleanDives >= 2);
  // Force downward velocity near an uncollected letter to verify updraft lift + wide magnet sweep
  const farItem = s.items.find(it => !it.taken && it.x > s.x + 80 && it.x < s.x + 170);
  s.vy = 220;
  const beforeScore = s.score;
  const ev = step(s, dt, { held: false, boost: true });
  assert.ok(types(ev).includes('boost'));
  assert.equal(s.slipstream, 0);
  assert.equal(s.boosts, 1);
  assert.ok(s.boost > BOOST_TIME - .05);
  assert.ok(s.vy < -500, 'Wind-Burst grants strong updraft lift');
  assert.ok(s.score > beforeScore);
  if (farItem && Math.hypot(farItem.x - s.x, farItem.y - s.y + 42) <= 195) {
    assert.equal(farItem.taken, true);
  }
  assert.ok(['C', 'B', 'A', 'S', 'S+'].includes(airmailGrade(s)));
});
