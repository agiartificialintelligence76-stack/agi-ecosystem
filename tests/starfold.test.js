import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, dailySeed, makeSky, preview, fold, forecast, neighbor, arm, SIZE, DAILY_SKIES } from '../src/games/starfold/rules.js';
import { LINES, say, shareText } from '../src/games/starfold/lines.js';
import { createSound } from '../src/games/starfold/sound.js';
import { checkLines } from './helpers/agi1-lines.js';

function sheet(...groups) {
  const board = Array(SIZE * SIZE).fill(null);
  groups.forEach((cells, kind) => cells.forEach(i => { board[i] = kind; }));
  return board;
}

test('all twins reflected across one crease lift off, independent of drag direction', () => {
  const board = sheet([0, 5], [7, 10], [14, 15], [18, 22]);
  assert.deepEqual(preview(board, 0, 5), [[0, 5], [7, 10], [14, 15]]);
  assert.deepEqual(preview(board, 10, 7), [[5, 0], [10, 7], [15, 14]]);
  const run = { ...createRun(), board };
  const hit = fold(run, 14, 15);
  assert.equal(hit.board, board);
  assert.equal(hit.points, 900);
  assert.equal(run.pairs, 3);
  assert.equal(run.folds, 2);
  assert.deepEqual(run.board, sheet([], [], [], [18, 22]));
});

test('diagonal and oblique creases require both parallel segments and collinear midpoints', () => {
  assert.deepEqual(preview(sheet([1, 6], [2, 12], [8, 13], [0, 7]), 1, 6),
    [[1, 6], [2, 12], [8, 13]]);
  // (1,0) -> (3,1), shifted along the crease by (-1,2).
  assert.deepEqual(preview(sheet([1, 9], [12, 20], [16, 24]), 1, 9), [[1, 9], [12, 20]]);
  assert.deepEqual(preview(sheet([0, 5], [6, 11], [7, 10]), 6, 11),
    [[0, 5], [6, 11], [7, 10]]);
});

test('bad drops, empty space, self-pairs and mismatches leave even the last fold intact', () => {
  const run = { ...createRun(), board: sheet([0, 5], [7, 8]), folds: 1 };
  const original = structuredClone(run);
  for (const [a, b] of [[0, 0], [0, 1], [0, 7], [3, 4], [-1, 0], [5, 36], [NaN, 3], ['0', 5]]) {
    assert.equal(fold(run, a, b), null);
    assert.deepEqual(run, original);
  }
  assert.equal(fold(run, 0, 5).points, 100);
  assert.equal(run.over, true);
  assert.equal(run.won, false);
  assert.equal(fold(run, 7, 8), null);
  assert.equal(run.folds, 0);
});

test('a final fold that clears the sky earns the next allowance, and consecutive chords score more', () => {
  const run = createRun({ seed: 7 });
  run.folds = 1;
  const first = fold(run, 7, 25);
  assert.equal(first.points, 1150);
  assert.equal(first.perfect, true);
  assert.equal(run.over, false);
  assert.equal(run.folds, 2);
  assert.equal(fold(run, 0, 4).points, 500);
  assert.equal(fold(run, 20, 21).points, 850);
  assert.equal(run.sky, 3);
  assert.equal(run.folds, 3);
  assert.equal(run.chain, 3);
  run.board = sheet([1, 3], [12, 17]);
  assert.equal(fold(run, 1, 3).points, 100);
  assert.equal(run.chain, 0);
});

test('choosing the wrong twin splits a chord and spends a spare', () => {
  const run = { ...createRun(), board: sheet([0, 5, 7, 10]) };
  assert.equal(preview(run.board, 0, 5).length, 2);
  assert.equal(fold(run, 0, 7).pairs.length, 1);
  assert.equal(fold(run, 5, 10).perfect, false);
  assert.equal(run.score, 200);
  assert.equal(run.folds, run.par + 1);
});

test('aiming previews chain and perfect rewards, without spending a fold', () => {
  const run = createRun({ seed: 52, mode: 'daily' });
  assert.equal(forecast(run, []), null);
  while (!run.over) {
    for (const [a, b] of makeSky(run.seed, run.sky).moves) {
      const before = structuredClone(run);
      const estimate = forecast(run, preview(run.board, a, b));
      assert.deepEqual(run, before);
      const { clear, perfect, points } = fold(run, a, b);
      assert.deepEqual(estimate, { chain: run.chain, clear, perfect, points });
      assert.equal(run.score - before.score, points);
    }
  }
  assert.ok(run.won);
});

test('keyboard navigation wraps across rows and visits every star, even on sparse sheets', () => {
  for (const board of [makeSky(14, 5).board, sheet([0, 23, 32, 35]), sheet([2, 5])]) {
    const stars = board.flatMap((kind, i) => kind == null ? [] : [i]);
    for (const [n, i] of stars.entries()) {
      const next = neighbor(board, i, 'ArrowRight');
      assert.equal(next, stars[(n + 1) % stars.length]);
      assert.equal(neighbor(board, next, 'ArrowLeft'), i);
    }
  }
  const board = sheet([1, 6, 13, 25]);
  assert.equal(neighbor(board, 13, 'ArrowUp'), 1);
  assert.equal(neighbor(board, 13, 'ArrowDown'), 25);
  assert.equal(neighbor(board, 25, 'ArrowDown'), 25);
});

test('UTC day stays fixed across zones and rolls over at midnight', () => {
  const a = dailySeed(new Date('2026-12-16T07:59:59+08:00'));
  assert.deepEqual(a, dailySeed(new Date('2026-12-15T00:00:00Z')));
  assert.equal(a.day, '2026-12-15');
  const b = dailySeed(new Date('2026-12-16T00:00:00Z'));
  assert.notEqual(a.seed, b.seed);
  assert.notDeepEqual(makeSky(a.seed, 5).board, makeSky(b.seed, 5).board);
});

test('replays match, including score, daily finish and the final sheet', () => {
  const play = () => {
    const run = createRun({ mode: 'daily', ...dailySeed(new Date('2026-12-15T00:00:00Z')) });
    const turns = [];
    for (let n = 1; n <= DAILY_SKIES; n++) {
      for (const [a, b] of makeSky(run.seed, n).moves) turns.push(fold(run, a, b));
    }
    assert.equal(run.cleared, 8);
    assert.equal(run.won, true);
    assert.equal(run.over, true);
    assert.equal(run.perfect, 8);
    assert.equal(run.chain, 5);
    assert.ok(run.board.every(v => v === null));
    assert.equal(fold(run, 0, 1), null);
    return { run, turns };
  };
  assert.deepEqual(play(), play());
});

test('endless generator supplies a legal multi-pair solution at par and caps the bank', () => {
  for (let seed = 0; seed < 100; seed++) {
    const run = createRun({ seed });
    for (let n = 1; n <= 25; n++) {
      const { board, moves } = makeSky(seed, n);
      assert.deepEqual(board, run.board);
      assert.equal(run.par, moves.length);
      assert.ok(run.folds >= run.par && run.folds <= run.par + 3);
      for (const [a, b] of moves) {
        const move = fold(run, a, b);
        assert.ok(move.pairs.length >= 2);
        assert.equal(new Set(move.pairs.flat()).size, 2 * move.pairs.length);
      }
      assert.equal(run.sky, n + 1);
      assert.equal(run.over, false);
    }
  }
});

test('commentary is lowercase and deterministic, and share text leaves the link to the kit', () => {
  checkLines(LINES);
  for (const [key, pool] of Object.entries(LINES)) {
    for (const line of pool) assert.equal(line.toLowerCase(), line);
    assert.equal(say(key, pool.length + 1), say(key, 1));
  }
  const share = shareText({ score: 4200, mode: 'daily', day: '2026-12-15', sky: 8, bestFold: 3, won: true });
  for (const text of ['STARFOLD', '4,200', 'Daily Run', '2026-12-15', 'All 8', '3 pairs']) assert.ok(share.includes(text));
  assert.doesNotMatch(share, /https?:|wallet|profit|buy|sell/i);
  assert.match(shareText({ score: 100, sky: 2, bestFold: 1 }), /Endless[\s\S]*Sky 2[\s\S]*1 pair in/);
});

test('the kit sound switch silences every generated voice', () => {
  const notes = [];
  const audio = { settings: { sound: false }, tone: o => notes.push(o), noise: o => notes.push(o) };
  const s = createSound(audio);
  function play() { s.start(); s.pick(2); s.preview(3); s.release(3); s.miss(); s.clear(2); s.end(true); }
  play();
  assert.equal(notes.length, 0);
  audio.settings.sound = true;
  play();
  assert.ok(notes.some(n => n.freq > 200));
  assert.ok(notes.every(n => n.dur > 0 && n.vol > 0));
});

test('wing direction rescues a crane and two creases can spend just one fold', () => {
  const seed=7, s=createRun({seed}), reverse=createRun({seed});
  const [[a,b]]=makeSky(seed,1).moves;
  assert.equal(arm(s),false);
  assert.equal(fold(reverse,b,a).rescued,false);
  assert.equal(fold(s,a,b).rescued,true);
  assert.equal(s.cranes,1);
  assert.equal(s.score,reverse.score);
  assert.ok(arm(s));
  assert.equal(fold(s,-1,-1),null);
  assert.equal(s.cranes,1);
  const [first,second]=makeSky(seed,2).moves;
  s.folds=1;
  assert.ok(fold(s,...first).first);
  assert.equal(s.folds,1);
  assert.equal(arm(s),false);
  assert.equal(fold(s,...second).perfect,true);
  assert.equal(s.sky,3);
  assert.equal(s.echo,false);
  assert.equal(s.cranes,1);
});

test('Golden Constellation Fold & Solar Crown Mastery: multi-star folds trigger Constellation Resonance and par-perfect skies build Solar Streak', async () => {
  const { nova, fuse, undo } = await import('../src/games/starfold/nova.js');
  const s = nova({ seed: 7, mode: 'run' });
  // Solve sky 1 at par using its generated moves (sky 1 starts with a 2-pair Golden Constellation Fold!)
  let sawGolden = false;
  for (let sky = 1; sky <= 3; sky++) {
    const moves = s.moves.slice();
    for (const [a, b] of moves) {
      const ev = fuse(s, a, b);
      assert.ok(ev, `sky ${sky} legal fold`);
      if (ev.pairs.length >= 2) {
        sawGolden = true;
        assert.equal(ev.goldenFold, true, 'merging 3+ stars triggers Constellation Resonance');
        assert.ok(ev.goldenBonus >= 150, 'awards Golden Fold mastery bonus');
        assert.equal(ev.constellation.length, ev.pairs.length, 'tracks constellation star nodes');
      }
      if (ev.clear) {
        assert.equal(ev.perfect, true, `sky ${sky} par-perfect`);
        assert.equal(ev.solarStreak, sky, `Solar Streak climbs to ${sky}`);
        if (sky >= 2) assert.equal(ev.streakBonus, sky * 150, 'awards escalating Solar Streak bonus');
      }
    }
  }
  assert.ok(sawGolden, 'triggered Golden Constellation Fold');
  assert.equal(s.solarStreak, 3);
  assert.equal(s.bestSolarStreak, 3);
  assert.ok(s.goldenFolds >= 1);
  // Undo restores goldenFolds snapshot cleanly
  const beforeFolds = s.goldenFolds;
  const [fa, fb] = s.moves[0];
  const e = fuse(s, fa, fb);
  assert.ok(e);
  assert.equal(undo(s), true);
  assert.equal(s.goldenFolds, beforeFolds);
});
