import test from 'node:test';
import assert from 'node:assert/strict';
import { SHELF } from '../src/games/shelf.js';
import { GOALS } from '../src/games/trophies.js';
import { matchesGame } from '../src/games/collection.js';

test('the edition catalogue keeps every Classic discoverable and excludes the simulator', () => {
  const entries = SHELF.filter(g => g.edition);
  assert.equal(entries.length, 43);
  assert.equal(new Set(entries.map(g => g.edition)).size, entries.length);
  assert.deepEqual(entries.map(g => g.id).sort(), Object.keys(GOALS).sort());
  assert.deepEqual(SHELF.filter(g => !g.edition).map(g => g.id), ['trenchingsimulator']);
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
