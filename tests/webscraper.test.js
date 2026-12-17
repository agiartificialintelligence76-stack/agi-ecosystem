// WEB SCRAPER (2026-11-24): its rules in Node (no browser): the city (the same from the same seed, inside its edges, a
// bit of everything), what falls in (smaller than the portal and over it) and how it grows, portals swallowing smaller
// portals and coming back, a round's clock and standings, Scrape it all's share and stars, the rivals' minds playing
// whole rounds, and AGI-1's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as WS from '../src/games/webscraper/rules.js';
import { spin, trail } from '../src/games/webscraper/spindle.js';
import { playRound, createBrain, think } from '../src/games/webscraper/ai.js';
import { LINES, shareText } from '../src/games/webscraper/lines.js';
import { checkLines } from './helpers/agi1-lines.js';

const { makeCity, createRound, update, drain, canEat, ranking, rankOf, share, stars, TUNE, TYPES, TYPE_IDS, valueOf } = WS;
const still = () => ({ x: 0, y: 0 });

test('the city: the same from the same seed, inside its edges, with small things and big ones', () => {
  const a = makeCity(5), b = makeCity(5), c = makeCity(6);
  assert.deepEqual(a.items, b.items);
  assert.notDeepEqual(a.items, c.items);
  for (const it of a.items) { assert.ok(it.x >= 1 && it.y >= 1 && it.x <= a.size - 1 && it.y <= a.size - 1); assert.ok(TYPES[it.type]); }
  const kinds = new Set(a.items.map((it) => it.type));
  assert.ok(kinds.size >= 16, `${kinds.size} kinds of things`);
  assert.ok(a.items.filter((it) => it.r < TUNE.start * TUNE.eat).length > 100, 'plenty a new portal can eat');
  assert.ok(valueOf('tower') > valueOf('car') && valueOf('car') > valueOf('cone'));
  assert.equal(a.total, a.items.reduce((s, it) => s + it.value, 0));
});

test('only what’s smaller than the portal, and over it, falls in; the portal grows by what it eats', () => {
  const S = createRound({ mode: 'solo', seed: 2 });
  const me = S.me;
  for (const it of S.items) it.gone = true;
  const cone = { id: 1, type: 'cone', x: me.x + 0.1, y: me.y, a: 0, r: TYPES.cone.r, value: valueOf('cone'), gone: false };
  const car = { id: 2, type: 'car', x: me.x - 0.1, y: me.y, a: 0, r: TYPES.car.r, value: valueOf('car'), gone: false };
  S.items.push(cone, car);
  S.grid = { n: 1, cells: [[cone, car]] };
  const r0 = me.r;
  update(S, 1 / 30, still);
  assert.equal(cone.gone, true, 'the cone fell in');
  assert.equal(car.gone, false, 'the car is too big for a new portal');
  assert.equal(canEat(me, TYPES.car.r), false);
  assert.ok(me.r > r0, 'it grew');
  assert.ok(drain(S).some((e) => e.type === 'eat' && e.you && e.first && e.thing === 'cone'), 'a first for her scrapbook');
});

test('a clearly bigger portal swallows a smaller one, which comes back small a moment later', () => {
  const S = createRound({ mode: 'battle', seed: 3 });
  const [me, rival] = S.holes;
  const target = { r: 1, dead: 0 };
  assert.equal(WS.canSwallow({ r: TUNE.holeEat - 0.001, dead: 0 }, target), false);
  assert.equal(WS.canSwallow({ r: TUNE.holeEat, dead: 0 }, target), true);
  assert.equal(WS.canSwallow({ r: TUNE.holeEat, dead: 1 }, target), false);
  me.r = 3; me.area = Math.PI * 9;
  rival.x = me.x + 0.5; rival.y = me.y; rival.r = 1; rival.area = Math.PI;
  update(S, 1 / 30, still);
  assert.ok(rival.dead > 0, 'swallowed');
  assert.equal(me.kills, 1);
  assert.ok(drain(S).some((e) => e.type === 'swallow' && e.you));
  for (let t = 0; t < TUNE.respawn + 0.2; t += 1 / 30) update(S, 1 / 30, still);
  assert.equal(rival.dead, 0, 'back');
  assert.ok(rival.r >= TUNE.start && rival.r < 1, 'and small');
});

test('a round lasts two minutes; standings by score; Scrape it all scores the share of the city', () => {
  const S = createRound({ mode: 'battle', seed: 4 });
  for (let t = 0; t < TUNE.round + 1 && !S.over; t += 1 / 30) update(S, 1 / 30, still);
  assert.equal(S.over, true);
  assert.equal(ranking(S).length, 4);
  assert.ok(rankOf(S, S.me) >= 1 && rankOf(S, S.me) <= 4);
  const solo = createRound({ mode: 'solo', seed: 4 });
  assert.equal(solo.holes.length, 1);
  solo.scraped = solo.city.total * 0.81; assert.equal(stars(solo), 3);
  solo.scraped = solo.city.total * 0.5; assert.equal(stars(solo), 1);
  assert.equal(share(solo), 50);
});

test('the rivals’ minds play whole rounds; a sharper mind usually wins; the same seed, the same round', async () => {
  let wins = 0;
  for (let s = 1; s <= 6; s++) if ((await playRound({ seed: s * 17, profile: 'expert', rivals: 'newbie' })).rank === 1) wins++;
  assert.ok(wins >= 4, `expert beat newbie rivals ${wins}/6`);
  assert.deepEqual(await playRound({ seed: 9 }), await playRound({ seed: 9 }));
  const solo = await playRound({ mode: 'solo', seed: 5, profile: 'steady' });
  assert.ok(solo.share > 30, `scraped ${solo.share}%`);
  void createBrain; void think;
});

test('her lines', () => {
  checkLines(LINES);
  assert.match(shareText({ mode: 'battle', day: '2026-12-15', rank: 1, score: 5000 }), /WEB SCRAPER daily 2026-12-15/);
  assert.match(shareText({ mode: 'battle', rank: 1, score: 5000 }), /#1 in WEB SCRAPER with 5,000 data on agi1\.app/);
  assert.ok(TYPE_IDS.length >= 20);
});

test('couriers grant a temporary pull without changing the size needed to eat', () => {
  const S = createRound({ mode: 'solo', seed: 27, couriers: true });
  update(S, 0, () => null);
  const d = S.drones[0];
  Object.assign(S.me, { x: d.x, y: d.y });
  update(S, .01, () => null);
  assert.equal(S.catches, 1);
  assert.equal(S.magnet, 5);
  assert.ok(d.cool > S.magnet);
  for (let i = 0; i < 310; i++) update(S, 1 / 60, () => null);
  assert.equal(S.magnet, 0);
  assert.equal(S.catches, 1);
});

test('GOTY Grand Tapestry Chain escalates combo multiplier and charges Golden Silk Overdrive', () => {
  const S = createRound({ mode: 'battle', seed: 7 });
  spin(S);
  // Place two gold nodes inside a single large multi-cell territory loop (8 x 8 = 64 sq m >= GRAND_AREA)
  S.silk.nodes[0] = { x: 46, y: 44, taken: false };
  S.silk.nodes[1] = { x: 50, y: 48, taken: false };
  const rival = S.holes.find((h) => !h.you);
  Object.assign(rival, { x: 48, y: 46 });
  for (const [x, y] of [[44, 42], [52, 42], [52, 50], [44, 50], [44, 42]]) {
    Object.assign(S.me, { x, y });
    trail(S, S.me, 1 / 60);
  }
  assert.equal(S.silk.gems, 2, 'captured both gold cells in one grand loop');
  assert.equal(S.silk.tapestries, 1);
  assert.equal(S.silk.chain, 1);
  assert.equal(rival.webbed, 3, 'rival ensnared inside Grand Tapestry');
  assert.equal(S.silk.overdrive.active, true, '2 cells + rival + large area ignites Golden Silk Overdrive');
  assert.equal(S.silk.overdrives, 1);
  assert.ok(S.silk.captures.length >= 1 && S.silk.captures[0].grand, 'records stained-glass grand capture');
  assert.ok(S.silk.ripples.length >= 1, 'spawns capture ripple');
  // Second Grand Tapestry within the chain window escalates multiplier to 2x!
  for (const [x, y] of [[20, 20], [28, 20], [28, 28], [20, 28], [20, 20]]) {
    Object.assign(S.me, { x, y });
    trail(S, S.me, 1 / 60);
  }
  assert.equal(S.silk.chain, 2, 'Grand Tapestry Chain escalates to 2x');
  assert.equal(S.silk.bestChain, 2);
});

test('GOTY Golden Silk Overdrive grants faster weave speed, 2x score, and Golden Shield Aura against larger rivals', () => {
  const S = createRound({ mode: 'battle', seed: 12 });
  spin(S);
  for (const it of S.items) it.gone = true;
  const cone = { id: 9001, type: 'cone', x: S.me.x, y: S.me.y, a: 0, r: TYPES.cone.r, value: valueOf('cone'), gone: false };
  S.items.push(cone);
  S.grid = { n: 1, cells: [[cone]] };
  // Activate Golden Silk Overdrive
  S.silk.overdrive.charge(1, { auto: true });
  assert.equal(S.silk.overdrive.active, true);
  // Put a huge rival directly on top of the player -> Golden Shield Aura deflects & webs rival instead of swallowing!
  const rival = S.holes.find((h) => !h.you);
  rival.r = 4; rival.area = Math.PI * 16;
  rival.x = S.me.x + 0.1; rival.y = S.me.y;
  const scoreBefore = S.me.score;
  update(S, 1 / 30, (h) => (h.you ? { x: 1, y: 0 } : { x: 0, y: 0 }));
  assert.equal(S.me.dead, 0, 'Golden Shield Aura prevents being swallowed by larger rival');
  assert.equal(S.silk.shields, 1, 'shield deflection recorded');
  assert.ok(rival.webbed >= 2, 'attacking rival gets webbed on shield bounce');
  assert.equal(cone.gone, true, 'cone eaten during Overdrive');
  // Score includes 2x cone value + 300 shield deflect bonus
  assert.equal(S.me.score - scoreBefore, cone.value * 2 + 300, 'Overdrive doubles captured item score + awards shield bonus');
  // Verify faster weave speed during Overdrive vs normal
  const speedOver = Math.hypot(S.me.vx, S.me.vy);
  const S2 = createRound({ mode: 'battle', seed: 12 });
  spin(S2);
  for (const it of S2.items) it.gone = true;
  update(S2, 1 / 30, (h) => (h.you ? { x: 1, y: 0 } : { x: 0, y: 0 }));
  const speedNormal = Math.hypot(S2.me.vx, S2.me.vy);
  assert.ok(speedOver > speedNormal * 1.4, `expected faster Overdrive weave speed (${speedOver.toFixed(2)} vs ${speedNormal.toFixed(2)})`);
});
