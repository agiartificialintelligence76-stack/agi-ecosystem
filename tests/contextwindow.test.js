// CONTEXT WINDOW (2026-11-24): its rules in Node (no browser): tokens join her tail behind her, a run of 3+ of one color
// is held until a different color commits it (10 × n × n, chained), junk shatters behind a commit and the sides join,
// her context overflows into lost hearts, the walls and her tail end a run (Zen wraps and snips), the same seed plays the
// same run, its own player lasts minutes, and AGI-1's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/games/contextwindow/rules.js';
import { river, mark, reverse, sail, swim } from '../src/games/contextwindow/river.js';
import { createBot, think, playRun } from '../src/games/contextwindow/ai.js';
import { LINES, TIPS, endLine, shareText } from '../src/games/contextwindow/lines.js';
import { checkLines } from './helpers/agi1-lines.js';

test('context window / cues separate a third match from a commit without recommending spam', () => {
  const same = { kind: 'color', c: 0 }, other = { kind: 'color', c: 1 };
  assert.equal(C.tokenCue(same, 0, 1), null);
  assert.equal(C.tokenCue(same, 0, 2), 'match');
  assert.equal(C.tokenCue({ kind: 'wild' }, 0, 2), 'match');
  assert.equal(C.tokenCue(other, 0, 2), null);
  assert.equal(C.tokenCue(other, 0, 3), 'commit');
  for (const t of [same, { kind: 'wild' }, { kind: 'spam', c: C.SPAM }, { kind: 'clear' }]) {
    assert.equal(C.tokenCue(t, 0, 4), null);
  }
});

const { createRun, step, turn, drain, frontRun, points, TUNE, SPAM } = C;
// a run with an empty board, her heading right from (1, 5), and the tokens we put down
function lab(tokens = [], opts = {}) {
  const S = createRun({ seed: 3, W: 15, H: 11, ...opts });
  S.tokens.length = 0; S.head = { x: 1, y: 5, px: 1, py: 5 }; S.dir = { x: 1, y: 0 }; S.ready = 0;
  tokens.forEach((t, i) => S.tokens.push({ kind: 'color', life: 99, max: 99, age: 1, id: 900 + i, x: 2 + i, y: 5, ...t }));
  // (no new tokens drop in where we're testing)
  S.cfg = { ...S.cfg, specials: false, spam: false };
  return S;
}
const eatAll = (S, n) => { for (let i = 0; i < n; i++) step(S); };

test('tokens join her tail right behind her, in the order she ate them', () => {
  const S = lab([{ c: 0 }, { c: 1 }, { c: 2 }]);
  eatAll(S, 3);
  assert.deepEqual(S.body.map((s) => s.c), [2, 1, 0], 'newest first');
  assert.deepEqual(S.body.map((s) => [s.x, s.y]), [[3, 5], [2, 5], [1, 5]], 'the path she came along');
  assert.equal(S.stats.eaten, 3);
});

test('three of a color is held; a different color commits it for 10 × n × n, and the tail closes up', () => {
  const S = lab([{ c: 1 }, { c: 1 }, { c: 1 }, { c: 1 }, { c: 0 }]);
  eatAll(S, 4);
  assert.equal(frontRun(S), 4, 'held, not committed yet');
  assert.equal(S.commits, 0);
  eatAll(S, 1);
  const e = drain(S).find((x) => x.type === 'commit');
  assert.ok(e, 'committed');
  assert.equal(e.n, 4);
  assert.equal(e.pts, 160, '10 × 4 × 4');
  assert.deepEqual(S.body.map((s) => s.c), [0], 'only the committing token is left');
  assert.equal(points(6, 1, false), 4 * points(3, 1, false), 'six in a row is worth four times three');
});

test('commits in a row chain (up to ×5) and the chain lapses after its window', () => {
  const S = lab([]);
  for (let k = 0; k < 7; k++) for (let j = 0; j < 3; j++) S.tokens.push({ kind: 'color', c: k % 2, life: 99, max: 99, age: 1, id: 1000 + k * 3 + j, x: 2 + k * 3 + j, y: 5 });
  S.W = 40;
  const chains = [];
  for (let i = 0; i < 21; i++) { step(S); for (const e of drain(S)) if (e.type === 'commit') chains.push(e.chain); }
  assert.deepEqual(chains, [1, 2, 3, 4, 5, 5]);
  C.update(S, TUNE.chainWindow + 0.1);
  assert.equal(S.chain, 0, 'the chain lapsed');
});

test('spam is junk: committing right in front of it shatters it, and the sides join', () => {
  const S = lab([{ c: 2 }, { c: 2 }, { kind: 'spam', c: SPAM }, { c: 0 }, { c: 0 }, { c: 0 }, { c: 2 }]);
  eatAll(S, 7);
  const ev = drain(S).map((e) => e.type);
  assert.ok(ev.includes('shatter') && ev.includes('shattered'), 'the junk shattered');
  assert.ok(ev.includes('join'), 'and the two sides joined into a run of three');
  assert.deepEqual(S.body.map((s) => s.c), [2, 2, 2]);
  assert.equal(frontRun(S), 3);
});

test('past 24 she forgets her oldest token and loses a heart; three and it’s over', () => {
  const S = lab([]);
  S.W = 60;
  for (let i = 0; i < 30; i++) S.tokens.push({ kind: 'color', c: i % 2, life: 99, max: 99, age: 1, id: 2000 + i, x: 2 + i, y: 5 });
  for (let i = 0; i < 30 && !S.over; i++) step(S);
  assert.equal(S.over, true);
  assert.equal(S.cause, 'overflow');
  assert.equal(S.stats.forgot, TUNE.hearts);
  assert.ok(S.body.length <= TUNE.limit);
});

test('the edge, a firewall and her own tail end a run; Zen wraps round and lets the tail go', () => {
  const edge = lab([]);
  edge.head.x = 14;
  step(edge);
  assert.equal(edge.cause, 'edge');
  const wall = lab([]);
  wall.walls.add(5 * wall.W + 2);
  step(wall);
  assert.equal(wall.cause, 'wall');
  const zen = lab([], { mode: 'zen' });
  zen.head.x = 14;
  step(zen);
  assert.equal(zen.over, false);
  assert.equal(zen.head.x, 0, 'wrapped round');
});

test('turns: no reversing into her own tail, at most three queued, and a turn wakes her up', () => {
  const S = lab([{ c: 0 }]);
  step(S);
  S.ready = 1;
  assert.equal(turn(S, 'left'), false, 'no straight back into her tail');
  assert.equal(turn(S, 'up'), true);
  assert.equal(S.ready, 0);
  turn(S, 'left'); turn(S, 'down');
  assert.equal(turn(S, 'right'), false, 'three at most');
});

test('the same seed, the same run (the Daily is the same for everyone)', async () => {
  const a = await playRun({ seed: 42, profile: 'steady', maxTime: 90 });
  const b = await playRun({ seed: 42, profile: 'steady', maxTime: 90 });
  assert.deepEqual(a, b);
  const d1 = C.dailySeed(new Date(2026, 10, 24)), d2 = C.dailySeed(new Date(2026, 10, 24)), d3 = C.dailySeed(new Date(2026, 10, 25));
  assert.equal(d1.seed, d2.seed); assert.notEqual(d1.seed, d3.seed); assert.equal(d1.key, '2026-11-24');
});

test('its own player lasts: steady over a minute, expert longer, and they score', async () => {
  const runs = { steady: [], expert: [] };
  for (const profile of Object.keys(runs)) for (let s = 1; s <= 5; s++) runs[profile].push(await playRun({ seed: s * 7919, profile, maxTime: 600 }));
  const med = (xs) => xs.map((r) => r.time).sort((a, b) => a - b)[2];
  assert.ok(med(runs.steady) > 60, `steady median ${med(runs.steady)}s`);
  assert.ok(med(runs.expert) > med(runs.steady) * 0.8, 'expert at least as long');
  for (const r of runs.steady) { assert.ok(r.commits > 3); assert.ok(r.score > 300); }
});

test('her lines, tips and end words', () => {
  checkLines(LINES);
  for (const t of Object.values(TIPS)) assert.ok(t.length < 120);
  assert.ok(endLine({ score: 9000, best: 100, isBest: true }).length > 3);
  assert.match(shareText(1234, 'daily', 6), /^I committed a ×6 thought and 1,234 points of context in CONTEXT WINDOW \(today’s daily\) on agi1\.app/);
  assert.ok(C.TRAILS.every((t, i, a) => !i || t.need > a[i - 1].need), 'trails open in order');
  void createBot; void think;
});

test('tide gates copy once per commit, wrap back empty and still punish a miss', () => {
  const S = createRun({ tides: true, seed: 4, W: 13, H: 15 });
  S.tokens = [];
  S.head.x = 12;
  S.body.push({ x: 11, y: 7, c: 1 });
  step(S);
  assert.equal(S.head.x, 0);
  assert.equal(frontRun(S), 2);
  assert.equal(S.tides.ready, false);
  for (let i = 0; i < S.W; i++) step(S);
  assert.equal(frontRun(S), 2);
  assert.equal(S.tides.count, 2);
  S.head.x = 12; S.head.y = 6;
  step(S);
  assert.equal(S.cause, 'edge');
});

test('Ink River / Tail-Flip 5+ chain triggers Master Calligrapher Hanko Seal, Brushwork Multiplier, and Golden Lotus Surge', () => {
  const s = river(C.createRun({ seed: 77, W: 15, H: 11, tides: true }));
  s.tokens.length = 0;
  s.head = { x: 6, y: 5, px: 6, py: 5 };
  s.dir = { x: 1, y: 0 };
  // Give the koi 2 tokens of color 0 in her tail so reversing puts them right behind the new head
  s.body = [
    { x: 5, y: 5, px: 5, py: 5, c: 0, id: 101, born: 0 },
    { x: 4, y: 5, px: 4, py: 5, c: 0, id: 102, born: 0 },
  ];
  // Flip the koi so she now faces left from x=4, y=5 with [0, 0] already behind her
  assert.equal(reverse(s), true);
  assert.equal(s.river.flippedThisCommit, true);
  // Place 3 more of color 0 and 1 of color 1 to the left of the flipped head (x=3,2,1,0) -> 5-token chain!
  s.tokens.push(
    { kind: 'color', c: 0, x: 3, y: 5, life: 99, max: 99, age: 1, id: 201 },
    { kind: 'color', c: 0, x: 2, y: 5, life: 99, max: 99, age: 1, id: 202 },
    { kind: 'color', c: 0, x: 1, y: 5, life: 99, max: 99, age: 1, id: 203 },
    { kind: 'color', c: 1, x: 0, y: 5, life: 99, max: 99, age: 1, id: 204 },
  );
  const inkBefore = s.river.ink;
  for (let i = 0; i < 4; i++) assert.equal(mark(s, 'left'), true);
  sail(s);
  for (let t = 0; t < 80; t++) swim(s, 1 / 60);
  const evs = drain(s);
  const seal = evs.find((e) => e.type === 'seal');
  assert.ok(seal, 'Master Calligrapher Seal emitted');
  assert.equal(seal.n, 5);
  assert.equal(seal.flipped, true);
  assert.equal(seal.lotus, true);
  assert.equal(seal.inkBonus, 10);
  assert.equal(s.river.seals, 1);
  assert.equal(s.river.brushMult, 1.5);
  assert.equal(s.river.lotusLeft, 2);
  assert.equal(s.river.lotusSurges, 1);
  assert.ok(s.river.ink >= inkBefore - 4 + 25 + 10, 'bonus ink recovery applied');
  // Next bloom under Golden Lotus Surge doubles flourish points and decrements lotusLeft
  s.tokens = [
    { kind: 'color', c: 1, x: 0, y: 4, life: 99, max: 99, age: 1, id: 301 },
    { kind: 'color', c: 1, x: 0, y: 3, life: 99, max: 99, age: 1, id: 302 },
    { kind: 'color', c: 2, x: 0, y: 2, life: 99, max: 99, age: 1, id: 303 },
  ];
  for (let i = 0; i < 3; i++) assert.equal(mark(s, 'up'), true);
  sail(s);
  for (let t = 0; t < 80; t++) swim(s, 1 / 60);
  const lotusEv = drain(s).find((e) => e.type === 'lotus');
  assert.ok(lotusEv && lotusEv.pts > 0, 'Golden Lotus Surge 2x bonus awarded');
  assert.equal(s.river.lotusLeft, 1);
});
