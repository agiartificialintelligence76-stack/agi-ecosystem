// All time on the belt, the customers and the shift clock uses fixed 120 Hz ticks.
// Each diner has a separate stream of orders so serving one cannot reroll another.
export const HZ = 120;
export const DAILY_TICKS = 60 * HZ;
export const FOODS = ['Salmon', 'Maki', 'Rice ball', 'Egg', 'Dango'];
export const SEATS = 3;
export const PLATES = FOODS.length * 2;
export const REFILL = 105;
const TURNOVER = 147;

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0xb37f05) >>> 0 };
}

function random(s, n) {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0;
  return Math.floor(s.rng / 4294967296 * n);
}

function menu(seat) {
  const first = random(seat, FOODS.length);
  const second = (first + 1 + random(seat, FOODS.length - 1)) % FOODS.length;
  return [first, second];
}

export function createRun({seed = 1, mode = 'run', day = ''} = {}) {
  const rng = { rng: seed >>> 0 };
  const food = FOODS.map((_, i) => i);
  for (let i = food.length - 1; i > 0; i--) {
    const j = random(rng, i + 1);
    [food[i], food[j]] = [food[j], food[i]];
  }
  // The opening has a double immediately, or a triple if you set it up.
  const orders = [[food[0], food[2]], [food[1], food[0]], [food[0], food[3]]];
  const guests = orders.map((order, i) => ({
    order, rng: (seed ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0, course: 0,
    max: (14 + i * 2) * HZ, left: (14 + i * 2) * HZ, rest: 0, happy: false,
  }));
  return {
    seed: seed >>> 0, mode, day, guests, score: 0, lives: 3, streak: 0, bestStreak: 0,
    tea: 4, steam: 0, pours: 0, swaps: 0,
    elapsed: 0, started: false, over: false, won: false, served: 0, doubles: 0, triples: 0,
    belt: [...food, ...food].map(kind => ({ kind, refill: 0 })), distance: 0,
  };
}

export const wants = guest => guest.rest ? -1 : guest.order[guest.course];
export const countMatches = (run, kind) => run.guests.filter(g => !g.rest && wants(g) === kind).length;
export const multiplier = run => 1 + Math.min(4, Math.floor(run.streak / 5));

function seatAgain(g, elapsed) {
  g.order = menu(g);
  g.course = 0;
  g.happy = false;
  g.max = Math.max(3 * HZ, 12 * HZ - Math.floor(elapsed / 8));
  g.left = g.max;
}

function finish(g, happy) {
  g.happy = happy;
  g.rest = TURNOVER;
}

// A full pot can be poured for the entire counter or spent changing one
// diner's first course. Only successful servings earn fresh leaves.
export function tea(run, seat = -1) {
  if (run.over || run.tea < 4) return false;
  if (seat === -1) {
    if (run.steam || run.guests.every(g => g.rest)) return false;
    run.steam = HZ * 5;
    run.pours++;
  } else {
    const g = run.guests[seat];
    if (!Number.isInteger(seat) || !g || g.rest || g.course) return false;
    g.order.reverse();
    run.swaps++;
  }
  run.tea = 0;
  return true;
}

// One dish goes to the whole matching group. A wrong dish costs time, never
// instantly ends the shift. Empty plates and clicks during a full changeover
// cost nothing. An idle player gets as long as they need to read the first tray.
export function serve(run, index) {
  if (run.over || !Number.isInteger(index) || !run.belt[index] || run.belt[index].refill) return null;
  if (run.guests.every(g => g.rest)) return null;
  const dish = run.belt[index];
  const seats = [];
  let finished = 0;
  for (const [i, g] of run.guests.entries()) {
    if (wants(g) !== dish.kind) continue;
    seats.push(i);
    if (g.course === 0) {
      g.course = 1;
      g.left = Math.min(g.max, g.left + HZ);
    } else {
      finish(g, true);
      finished++;
    }
  }
  run.started = true;
  dish.refill = REFILL;
  const n = seats.length;
  if (!n) {
    run.streak = 0;
    for (const g of run.guests) if (!g.rest) g.left = Math.max(1, g.left - HZ);
    return {kind: dish.kind, seats, points: 0, finished: 0};
  }
  run.tea = Math.min(4, run.tea + n);
  run.streak++;
  run.bestStreak = Math.max(run.bestStreak, run.streak);
  run.served += finished;
  if (n === 2) run.doubles++;
  if (n === 3) {
    run.triples++;
    run.lives = Math.min(SEATS, run.lives + 1);
  }
  const points = (n * n * 25 + finished * 60) * multiplier(run);
  run.score += points;
  return {kind: dish.kind, points, seats, finished};
}

export function tick(run) {
  if (!run.started || run.over) return 0;
  run.elapsed++;
  run.distance = (run.distance + 1 + Math.min(1.4, run.elapsed / (HZ * 55))) % 1672;
  for (const p of run.belt) if (p.refill) p.refill--;
  const warm = run.steam > 0;
  if (warm) run.steam--;
  let left = 0;
  for (const g of run.guests) {
    if (g.rest) {
      if (--g.rest === 0) seatAgain(g, run.elapsed);
    } else if (!warm && --g.left === 0) {
      finish(g, false);
      run.streak = 0;
      left++;
    }
  }
  run.lives = Math.max(0, run.lives - left);
  run.won = run.lives > 0 && run.mode === 'daily' && run.elapsed >= DAILY_TICKS;
  run.over = run.won || run.lives === 0;
  return left;
}

// The shelf player prioritizes urgent diners, then sets up a shared dish.
export function plan(run) {
  let pick = -1, best = -1;
  for (const [i, p] of run.belt.entries()) {
    if (p.refill) continue;
    const n = countMatches(run, p.kind);
    if (!n) continue;
    let value = n * n;
    for (const g of run.guests) if (wants(g) === p.kind) {
      if (g.left < HZ * 2) value += 20;
      if (!g.course) value += countMatches(run, g.order[1]) * 2.5;
    }
    if (value > best) { best = value; pick = i; }
  }
  return pick;
}
