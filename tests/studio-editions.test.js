import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cast } from '../src/games/kit/cast.js';
import { backdrop } from '../src/games/kit/backdrop.js';
import { PAINTS } from '../src/games/kit/marquee.js';
import { SHELF } from '../src/games/shelf.js';
import { GOALS } from '../src/games/trophies.js';
import { matchesGame } from '../src/games/collection.js';

test('each new cast has a transparent row of complete, square cels', () => {
  const root = new URL('../public/images/games/', import.meta.url);
  // Last Train and Airmail Express use their own multi-row character rigs.
  const ownRig = ['vladrunner2049', 'rideemagi'];
  const games = SHELF.filter(g => g.edition && !ownRig.includes(g.id));
  assert.equal(games.length, 41);
  for (const { id } of games) {
    const file = readFileSync(new URL('cast/' + id + '.webp', root));
    assert.equal(file.toString('ascii', 8, 16), 'WEBPVP8X', id);
    assert.equal(file[20] & 16, 16, id + ' has alpha');
    const w = 1 + file.readUIntLE(24, 3), h = 1 + file.readUIntLE(27, 3);
    assert.ok(h >= 96 && w >= h * 2 && w % h === 0, id + ' complete cels');
    if (PAINTS[id] && id !== 'singularity') {
      const scene = readFileSync(new URL('scenes/' + id + '.webp', root));
      assert.equal(scene.toString('ascii', 8, 12), 'WEBP', id + ' title');
    }
  }
});

test('the headless renderer can use art fallbacks without Image or a document', async () => {
  const kitten = cast('singularity');
  assert.equal(kitten, cast('singularity'));
  for (const layer of [kitten, backdrop('/images/games/scenes/heartbeat.webp')]) {
    assert.equal(layer.image, null);
    assert.equal(await layer.ready, false);
    assert.equal(layer.draw(null, 0, 0, 0, 80), false);
  }
});

test('the edition catalogue keeps every Classic discoverable and excludes releases without a Classic edition', () => {
  const entries = SHELF.filter(g => g.edition);
  assert.equal(entries.length, 43);
  assert.equal(new Set(entries.map(g => g.edition)).size, entries.length);
  assert.deepEqual(entries.map(g => g.id).sort(), Object.keys(GOALS).sort());
  assert.deepEqual(SHELF.filter(g => !g.edition).map(g => g.id), ['trenchingsimulator', 'bassriot', 'scatter']);
  for (const g of entries) {
    assert.ok(matchesGame(g, g.edition), g.id);
    assert.ok(matchesGame(g, g.classic), g.id);
    assert.ok(!g.classic.includes(g.line), g.id);
  }
});

test('normal links and silent previews use the rework, while Classic is explicit', async () => {
  const initial = Object.getOwnPropertyDescriptor(globalThis, 'location');
  try {
    for (const [i, search] of ['', '?demo&seed=7', '?classic', '?seed=7&classic&demo'].entries()) {
      Object.defineProperty(globalThis, 'location', { value: { search }, configurable: true });
      const { REWORK, DEMO } = await import('../src/games/kit/env.js?case=' + i);
      assert.equal(REWORK, i < 2);
      assert.equal(DEMO, i % 2 === 1);
    }
  } finally {
    if (initial) Object.defineProperty(globalThis, 'location', initial);
    else delete globalThis.location;
  }
});
