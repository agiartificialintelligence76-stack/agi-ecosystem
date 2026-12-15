import test from 'node:test';
import assert from 'node:assert/strict';
import * as vinyl from '../src/games/heartbeat/rework.js';
import * as ball from '../src/games/scamslayer/rework.js';
import * as ghost from '../src/games/lastmodel/rework.js';
import * as escape from '../src/games/jailbreak/rework.js';
import * as port from '../src/games/stacked/rework.js';
import * as rain from '../src/games/jaywalk/rework.js';
import * as taxi from '../src/games/robotaxi/rework.js';

const key = key => ({ type: 'key', key });
const touch = (x, y, type = 'down') => ({ type, id: 1, x, y });
const dt = 1 / 60;
function step(game, s, frames, auto = false) {
  for (let i = 0; i < frames && !s.over; i++) {
    s.t += dt;
    if (auto) game.bot(s);
    if (!s.over) game.tick(s, dt);
  }
  return s;
}

for (const game of [vinyl, ball, ghost, escape, port, rain, taxi]) {
  test(game.info.title + ' has a repeatable, playable route to a star and a win', () => {
    const replay = () => step(game, game.create(7), 12000, true);
    const s = replay();
    assert.deepEqual(s, replay());
    assert.equal(s.star, true);
    assert.equal(s.over, true);
    assert.equal(s.won, true);
    assert.ok(Number.isInteger(s.score) && s.score > 0);
    assert.notDeepEqual(game.create(7), game.create(8));
  });
}

test('Vinyl Bloom turns only the directly linked ring, wraps at eight and plays layered notes', () => {
  const s = vinyl.create(19);
  s.link = [-1, 2, 0]; s.offset = [7, 0, 1];
  vinyl.input(s, key('arrowright'));
  assert.deepEqual(s.offset, [0, 7, 1]);
  vinyl.input(s, touch(224, 502));
  assert.deepEqual(s.offset, [0, 0, 3]);
  step(vinyl, s, 20);
  assert.ok(s.tone.length >= 1 && s.tone.every(note => note.freq > 0));
  s.moves = 1;
  vinyl.input(s, touch(200, 77));
  vinyl.input(s, touch(357, 234, 'move'));
  assert.equal(s.moves, 0);
  assert.equal(s.over, true);
});

test('Masks Off hides verdict input during swaps and keeps a fake under its moving spotlight', () => {
  const s = ball.create(44);
  ball.input(s, key('a'));
  assert.equal(s.mark, 0);
  step(ball, s, 101);
  assert.equal(s.phase, 'dance');
  ball.input(s, key('s'));
  const time = s.clock;
  step(ball, s, 30);
  assert.ok(time - s.clock < .25);
  step(ball, s, 420);
  assert.equal(s.phase, 'hunt');
  ball.input(s, touch(65, 543));
  assert.equal(s.seen, s.fake);
  ball.input(s, key('abcdef'[Math.log2(s.fake)]));
  ball.input(s, key('enter'));
  assert.equal(s.solved, 1);
  assert.equal(s.clean, 0);
});

test('Body Snatch previews the exact surviving bots and takes no hit from erased bots', () => {
  const s = ghost.create(7);
  s.bots = [{ p: 7, kind: 0 }, { p: 5, kind: 0 }, { p: 22, kind: 0 }, { p: 18, kind: 1 }];
  assert.equal(ghost.preview(s, 24), null);
  const plan = ghost.preview(s, 7);
  assert.equal(plan.n, 3);
  ghost.input(s, touch(200, 200));
  assert.equal(s.hero, 12);
  ghost.input(s, touch(200, 200, 'up'));
  assert.equal(s.hero, 7);
  assert.equal(s.hp, 5);
  assert.equal(s.star, true);
  assert.deepEqual(s.bots, [{ p: 18, kind: 2 }]);
  ghost.input(s, key('arrowleft'));
  assert.equal(s.aim, -1);
});

test('Ceiling Run respects the underside of a deck, escapes through its opening and releases held movement', () => {
  const s = escape.create(23);
  step(escape, s, 120);
  assert.equal(s.oxy, 28);
  escape.input(s, key(' '));
  step(escape, s, 31);
  assert.equal(s.y, 430);
  escape.input(s, touch(s.gaps[0] > 0 ? 350 : 50, 557));
  step(escape, s, 60);
  assert.ok(s.y < 413);
  escape.input(s, { type: 'blur' });
  const x = s.x;
  step(escape, s, 20);
  assert.equal(s.x, x);
});

test('Night Freight rejects the wrong color, charges only for a transfer and permits loading on empty', () => {
  const s = port.create(70);
  s.stacks = [[0, 1], [2], [], []]; s.order = [0, 1, 2]; s.fuel = 1;
  port.input(s, key('1'));
  port.input(s, key(' '));
  assert.deepEqual(s.order, [0, 1, 2]);
  assert.equal(s.fuel, 1);
  port.input(s, key('3'));
  assert.equal(s.fuel, 0);
  assert.equal(s.stacks[2][0], 1);
  port.input(s, touch(42, 440)); port.input(s, touch(138, 150, 'up'));
  assert.equal(s.shipped, 1);
  assert.ok(!s.over);
  port.input(s, key('3')); port.input(s, key(' '));
  assert.equal(s.combo, 2);
});

test('Raincheck lets players drag a route, spends a light only once and keeps stopped cars solid', () => {
  const s = rain.create(4);
  rain.input(s, touch(226, 424));
  rain.input(s, touch(278, 337, 'move'));
  assert.deepEqual(s.route.slice(2), [278, 226]);
  rain.input(s, touch(200, 565)); rain.input(s, key('4')); rain.input(s, key('4'));
  assert.equal(s.stops, 1);
  const road = s.roads[3];
  road.x = 226; s.x = 226; s.y = 424;
  step(rain, s, 1);
  assert.equal(road.x, 226);
  assert.equal(s.lives, 2);
  assert.equal(s.gems, 0);
});

test('Drift Dispatch requires a full stop at pickup and carries momentum into turns', () => {
  const s = taxi.create(9);
  taxi.input(s, key('arrowup'));
  step(taxi, s, 44);
  assert.ok(Math.abs(s.y - s.target.y) < 28);
  assert.equal(s.rider, undefined);
  taxi.input(s, { type: 'release', key: 'arrowup' });
  step(taxi, s, 30);
  assert.equal(s.rider, true);
  s.x = 200; s.y = 385;
  taxi.input(s, touch(350, 385));
  step(taxi, s, 20);
  assert.ok(s.vx > 100);
  taxi.input(s, { type: 'blur' });
  step(taxi, s, 30);
  assert.ok(Math.abs(s.vx) < 2);
  step(taxi, s, 2600);
  assert.equal(s.over, true);
  assert.equal(s.won, false);
});
