// One tick per 1/120 s. The course never looks at display size, frame rate or
// the wall clock. All interaction happens on the horizontal line through the noses.
export const HZ = 120;
export const IN = 36, OUT = 156, BETWEEN = (IN + OUT) / 2;
export const DAILY = 40;
export const TRAVEL = 42;
export const HEARTS = 3;

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x74696465) >>> 0 };
}

function next(run) {
  run.rng = (Math.imul(run.rng, 1664525) + 1013904223) >>> 0;
  return run.rng / 4294967296;
}

// The first two gates teach split, then close. A gold pair between alternating
// gates is optional: switch exactly halfway through the approach for a bonus.
function addGate(run) {
  const n = ++run.generated;
  const wide = n === 1 || (n > 2 && (run.repeat >= 2 || next(run) < 0.64 ? !run.lastWide : run.lastWide));
  const gap = Math.max(78, 161 - Math.floor(n * 2.1)) + Math.floor(next(run) * 16);
  if (n >= 4 && wide !== run.lastWide) {
    run.rows.push({ n, tick: run.lastTick + Math.floor(gap / 2), target: BETWEEN, gold: true });
  }
  run.repeat = wide === run.lastWide ? run.repeat + 1 : 1;
  run.lastWide = wide;
  // A charm sits between rocks. On repeated lanes this rewards a brief
  // feint toward the middle, even though staying put clears the next gate.
  if (n === 1 || (n % 4 === 1 && !run.rows.at(-1)?.gold)) {
    run.charms.push({ tick: n === 1 ? 79 : run.lastTick + Math.floor(gap / 2), target: n === 1 ? OUT : BETWEEN });
  }
  run.lastTick = n === 1 ? 148 : run.lastTick + gap;
  run.rows.push({ n, tick: run.lastTick, target: wide ? OUT : IN, gold: false });
}

function fill(run) {
  while (run.lastTick < run.tick + 470 && (run.mode !== 'daily' || run.generated < DAILY)) addGate(run);
}

export function createRun({ mode = 'endless', seed = 1, day = '' } = {}) {
  const run = {
    mode, seed: seed >>> 0, day, rng: seed >>> 0, tick: 0, rows: [], charms: [], lanterns: 0, ward: false, lit: -100,
    generated: 0, lastTick: 0, repeat: 0, lastWide: null,
    open: 0, gates: 0, hearts: HEARTS, score: 0, pairs: 0, suns: 0,
    streak: 0, best: 0, over: false, won: false,
  };
  fill(run);
  return run;
}

export const separation = run => IN + (OUT - IN) * run.open / TRAVEL;
export const speed = run => Math.min(3.15, 1.82 + 0.027 * run.gates);

// The two landing rings use exactly the same margin as a scored catch.
export const linedUp = (row, x) => Math.abs(x - row.target) <= (row.gold ? 28 : 26);

export function step(run, held) {
  if (run.over) return null;
  run.tick++;
  run.open = Math.max(0, Math.min(TRAVEL, run.open + (held ? 1 : -1)));
  if (run.charms[0]?.tick === run.tick) {
    const charm = run.charms.shift();
    if (linedUp(charm, separation(run))) {
      run.lanterns++;
      run.ward = true;
      run.lit = run.tick;
    }
  }
  const row = run.rows[0];
  if (run.tick < row.tick) return null;
  run.rows.shift();
  const x = separation(run);
  const hit = !row.gold && Math.abs(x - row.target) > 56;
  const caught = linedUp(row, x);
  const saved = hit && run.ward;
  let points = 0, heal = false;
  if (row.gold) {
    if (caught) {
      run.suns++;
      points = 300;
      if (run.suns % 5 === 0 && run.hearts < HEARTS) {
        run.hearts++;
        heal = true;
      }
    }
  } else {
    run.gates++;
    if (hit) {
      if (saved) run.ward = false;
      else run.hearts--;
      run.streak = 0;
    } else if (caught) {
      run.pairs++;
      run.streak++;
      run.best = Math.max(run.best, run.streak);
      points = 100 + Math.min(10, run.streak - 1) * 20;
    } else {
      run.streak = 0;
      points = 40;
    }
  }
  run.score += points;
  if (!run.hearts) run.over = true;
  else if (run.mode === 'daily' && run.gates === DAILY) run.over = run.won = true;
  if (!run.over) fill(run);
  return { row, hit, saved, caught, heal, points };
}

// The shelf preview uses exactly the same binary input as a person.
export function pilot(run) {
  const first = run.rows[0];
  if (!first) return false;
  if (first.gold) {
    const goWide = run.rows[1].target === OUT;
    return first.tick - run.tick <= TRAVEL / 2 ? goWide : !goWide;
  }
  return first.target === OUT;
}
