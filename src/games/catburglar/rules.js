// A heist is a turn-based walk. The red panels show where you cannot
// land on THIS move. Crossing a room changes neither future rooms nor seeds.
import { rng } from '../kit/fx.js';

export const SIZE = 6;
export const DAILY = 6;
const cells = Array.from({ length: SIZE * SIZE }, (_, i) => i);
export const x = i => i % SIZE;
export const y = i => Math.floor(i / SIZE);
export const distance = (a, b) => Math.abs(x(a) - x(b)) + Math.abs(y(a) - y(b));
export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0xcafeba5e) >>> 0 };
}

export function legal(room, from, to) {
  return Number.isInteger(to) && to >= 0 && to < cells.length && distance(from, to) <= 1 && !room.walls.includes(to);
}
export const hot = (room, to, turn) =>
  room.pads[to] === (turn & 1) || !!room.scan?.[turn % 4].includes(to);

export function canLeap(run, to) {
  return run.leap && !run.over && Number.isInteger(to) && to >= 0 && to < cells.length &&
    distance(run.pos,to) === 2 && (x(run.pos) === x(to) || y(run.pos) === y(to)) &&
    !run.room.walls.includes(to);
}

// Shortest route in (tile, camera angle, fish, jewel) space. Waiting is a move.
// Use the same planner for generation, the optional hint and the shelf replay.
export function route(room, { pos = room.start, turn = 0, fish = false, gem = false } = {}, bonus = false) {
  const queue = [{ pos, turn, fish, gem, path: [] }];
  const visited = new Set();
  for (const p of queue) {
    const key = p.pos * 16 + (p.turn & 3) + 4 * p.fish + 8 * p.gem;
    if (visited.has(key)) continue;
    visited.add(key);
    if (p.pos === room.exit && p.fish) {
      if (!bonus || p.gem) return p.path;
      continue; // A fish opens the door immediately, even on a jewel detour.
    }
    for (const q of [p.pos - SIZE, p.pos + 1, p.pos + SIZE, p.pos - 1, p.pos]) {
      if (!legal(room, p.pos, q) || hot(room, q, p.turn)) continue;
      queue.push({ pos: q, turn: p.turn + 1, fish: p.fish || q === room.fish,
        gem: p.gem || q === room.gem, path: [...p.path, q] });
    }
  }
  return null;
}

function gallery(room, level) {
  // Cameras sweep clockwise. Cache four footprints so the planner, the
  // rendered cone and the move check agree, including stops at displays.
  room.camera = room.walls.includes(21) ? 21 :
    room.walls.find(i => x(i)>0 && x(i)<5 && y(i)>0 && y(i)<5) ?? room.walls[0];
  room.scan = [1,SIZE,-1,-SIZE].map(offset => {
    const ray = [];
    for (let d=1;d<=2;d++) {
      const at = room.camera + d*offset;
      if (at<0 || at>=cells.length || distance(room.camera,at)!==d ||
          room.walls.includes(at) || [room.exit,room.fish,room.gem,room.start].includes(at)) break;
      ray.push(at);
    }
    return ray;
  });
  const fast = route(room), rich = route(room, {}, true);
  if (!fast || !rich || rich.length > fast.length + 5 || fast.length > 21) return null;
  const spare = Math.max(2, 6 - Math.floor(level / 2));
  return { ...room, par: fast.length, limit: Math.max(fast.length + spare, rich.length) };
}

export function makeRoom(seed, level) {
  const r = rng(seed ^ Math.imul(level, 0x9e3779b9));
  if (level > 1) {
    for (let i = 0; i < 64; i++) {
      const start = r.pick([30, 31, 34, 35]);
      const exit = x(start) < 3 ? 35 : 30;
      const fish = r.int(0, 11);
      const gem = r.int(12, 23);
      const open = r.shuffle(cells.filter(c => ![start, exit, fish, gem].includes(c)));
      const walls = open.splice(0, Math.min(9, 4 + Math.floor(level / 2)));
      const pads = cells.map(() => null);
      for (let k = 0; k < Math.min(17, 5 + level * 2); k++) pads[open[k]] = k % 2;
      const room = gallery({ start, exit, fish, gem, walls, pads }, level);
      if (room && room.par >= 10) return room;
    }
  }
  // An open teaching room with a safe first step and a tempting side trip.
  const pads = cells.map(() => null);
  for (const [i, c] of [19, 10, 15, 26, 29, 6, 23, 32].entries()) pads[c] = i % 2;
  return gallery({ start: 30, fish: 8, gem: 4, exit: 35, walls: [1, 12, 16, 21, 25, 33], pads }, level);
}

function enter(run, room) {
  Object.assign(run, { room, pos: room.start, turn: 0, fish: false, gem: false, hinted: false, leap: true });
}

export function createRun({ seed = 7, day = '', mode = 'run' } = {}) {
  const run = { seed: seed >>> 0, day, mode, level: 1, hearts: 3, score: 0,
    cleared: 0, gems: 0, perfect: 0, over: false, won: false };
  enter(run, makeRoom(run.seed, 1));
  return run;
}

export function hint(run) {
  if (run.over) return null;
  const path = route(run.room, run);
  if (!path || path.length + run.turn > run.room.limit) return null;
  run.hinted = true;
  return path[0];
}

export function step(run, to) {
  const { room, pos, turn } = run;
  const leap = canLeap(run,to);
  if (run.over || (!leap && !legal(room, pos, to))) return null;
  const event = { room, leap, from: pos, to, turn, fish: run.fish, gem: run.gem, level: run.level,
    type: pos === to ? 'wait' : 'step', points: 0 };
  const hit = hot(room, to, turn);
  const escape = to === room.exit && run.fish;
  if (hit || (!escape && turn + 1 >= room.limit)) {
    event.type = hit ? 'caught' : 'timeout';
    if (--run.hearts === 0) run.over = true;
    else enter(run, room);
    return event;
  }
  if (leap) run.leap = false;
  run.turn++;
  run.pos = to;
  if (!run.fish && to === room.fish) { run.fish = true; event.type = 'fish'; }
  if (!run.gem && to === room.gem) { run.gem = true; event.type = 'gem'; }
  if (escape) {
    const perfect = !run.hinted && run.turn <= room.par;
    event.points = 500 + 25 * (room.limit - run.turn) + (run.gem ? 350 : 0) + (perfect ? 150 : 0);
    event.type = 'escape';
    run.score += event.points;
    run.cleared++;
    if (run.gem) run.gems++;
    if (perfect) run.perfect++;
    if (run.mode === 'daily' && run.level === DAILY) run.won = run.over = true;
    else enter(run, makeRoom(run.seed, ++run.level));
  }
  return event;
}
