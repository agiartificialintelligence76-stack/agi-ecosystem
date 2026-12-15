// Each star lies on a perpendicular bisector of two perches. Build a
// flight first and then engrave its stars. The bot replays the witness.
import { pick, roll } from '../kit/ink.js';

export const pegs = Array.from({ length: 20 }, (_, i) => ({ x: 56 + i % 4 * 96, y: 112 + Math.floor(i / 4) * 92 }));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (a, b) => [(b.x - a.x) / dist(a,b), (b.y - a.y) / dist(a,b)];
export function bisect(i, j) {
  if (i === j) return null;
  const a = pegs[i], b = pegs[j];
  const [nx, ny] = unit(a, b);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx, ny };
}
export const offset = (f, p) => (p.x - f.x) * f.nx + (p.y - f.y) * f.ny;
const includes = (f, p) => Math.abs(offset(f, p)) < 13;
const inside = p => p.x >= 29 && p.x <= 371 && p.y >= 89 && p.y <= 492;

function chapter(s) {
  const n = s.stage < 2 ? 2 : s.stage < 5 ? 3 : 4;
  const start = s.stage ? Math.floor(roll(s) * 20) : 16;
  let flight, gems, folds;
  // A peg may be revisited, but don't give two tasks the same line.
  do {
    flight = [start]; gems = []; folds = [];
    for (let i = 0; i < n; i++) {
      const from = flight.at(-1);
      const pool = pegs.map((_, k) => k).filter(k => !flight.includes(k) && dist(pegs[from], pegs[k]) > 155);
      let found = false;
      while (pool.length) {
        const to = s.stage === 0 && i === 0 ? 19 : pick(s, pool);
        pool.splice(pool.indexOf(to), 1);
        const f = bisect(from, to);
        const options = [];
        for (let d = -250; d <= 250; d += 14) {
          const p = { x: f.x - f.ny * d, y: f.y + f.nx * d };
          if (inside(p) && pegs.every(a => dist(a,p) > 29) && gems.every(a => dist(a,p) > 42)
              && folds.every(prev => Math.abs(offset(prev,p)) > 28)) options.push(p);
        }
        if (!options.length) continue;
        const p = pick(s,options);
        const q = pick(s,options.filter(a => dist(a,p) > 92));
        if (!q && (i === 0 || s.stage >= 4)) continue;
        const bond = i === n - 1 && s.stage >= 4;
        gems.push({ ...p, bond });
        if (q) gems.push({ ...q, bond });
        flight.push(to);
        folds.push(f);
        found = true;
        break;
      }
      if (!found) break;
    }
  } while (flight.length !== n + 1);
  const ink = [];
  for (let i = 0; i < (s.stage < 2 ? 0 : s.stage < 6 ? 1 : 2); i++) {
    for (let j = 0; j < 120; j++) {
      const p = { x: 38 + roll(s) * 324, y: 95 + roll(s) * 382 };
      if (pegs.every(a => dist(p, a) > 34) && [...gems,...ink].every(a => dist(a,p) > 51)
        && folds.every(f => Math.abs(offset(f,p)) > 32)) { ink.push(p); break; }
    }
  }
  Object.assign(s, { flight, gems, ink, bird: start, target: -1, undo: null, history: [],
    left: n + (s.stage < 4 ? 2 : 1), base: s.score, par: n, move: null, used: false,
    hint: s.stage >= 4 ? 'Both pink stars need the same crease' :
      s.stage >= 2 ? 'Avoid black suns • Hold a perch to preview' : 'Land on a dot • The crease collects stars' });
}

export function create(seed) {
  const s = { seed, t: 0, stage: 0, score: 0, perfect: 0, lives: 3, combo: 0, gathered: 0 };
  chapter(s);
  return s;
}
export function plan(s, peg) {
  if (!pegs[peg] || peg === s.bird) return null;
  const f = bisect(s.bird, peg);
  const pair = s.gems.filter(g => g.bond).every(g => includes(f,g));
  const lit = s.gems.map((g,i) => !g.lit && includes(f,g) && (!g.bond || pair) ? i : -1).filter(i => i >= 0);
  return { ...f, peg, from: s.bird, lit, bad: s.ink.some(g => Math.abs(offset(f,g)) < 19) };
}
function fly(s, peg) {
  const f = plan(s, peg);
  s.target = -1;
  if (!f) return;
  if (f.bad) { s.sound = 'error'; s.toast = 'Black sun blocks this crease'; return; }
  s.undo = { bird: s.bird, score: s.score, combo: s.combo, gathered: s.gathered, lit: f.lit };
  s.left--;
  s.history.push(f);
  s.move = { ...f, age: 0 };
  s.sound = 'whoosh';
}
function losePage(s) {
  s.lives--;
  s.score = s.base;
  s.gathered -= s.gems.filter(g => g.lit).length;
  s.combo = 0;
  if (!s.lives) { finish(s); return; }
  for (const g of s.gems) g.lit = false;
  Object.assign(s, { bird: s.flight[0], left: s.par + (s.stage < 4 ? 2 : 1),
    history: [], undo: null, target: -1, used: false, move: null, toast: 'Fresh sheet • Try the same sky', sound: 'hurt' });
}
function finish(s) {
  s.over = true;
  s.won = s.stage === 8;
  s.stats = [['Skies', s.stage + ' / 8'], ['At par', s.perfect], ['Stars', s.gathered]];
}
export function tick(s, dt) {
  const m = s.move;
  if (!m || s.over) return;
  m.age += dt;
  if (m.age >= .25 && s.bird !== m.peg) {
    s.bird = m.peg;
    for (const i of m.lit) s.gems[i].lit = true;
    const k = m.lit.length;
    s.gathered += k;
    s.combo = k ? s.combo + 1 : 0;
    s.score += 100 * k * k + 50 * Math.max(0, s.combo - 1);
    if (k) {
      s.tone = [392,494,587,784,988,1174].slice(0,k+1).map((freq,i) =>
        ({ freq: freq * (1 + s.stage / 14), dur: .46, vol: .14, at: i * .046, type: 'sine' }));
    } else s.sound = 'drop';
    m.clear = s.gems.every(g => g.lit);
    if (m.clear) s.hint = 'Sky lit • +' + (500 + 150 * s.left);
  }
  if (m.age < (m.clear ? 1.12 : .5)) return;
  s.move = null;
  if (m.clear) {
    s.score += 500 + 150 * s.left;
    if (s.history.length <= s.par) s.perfect++;
    if (s.perfect >= 3) s.star = true;
    s.sound = 'levelup';
    if (++s.stage === 8) finish(s);
    else chapter(s);
  } else if (s.left === 0) losePage(s);
}
function rewind(s) {
  if (!s.undo || s.used) return;
  const { lit, ...state } = s.undo;
  for (const i of lit) s.gems[i].lit = false;
  s.history.pop();
  Object.assign(s, state, { undo: null, used: true, left: s.left + 1, target: -1, sound: 'back' });
}
function aim(e) {
  let nearest = -1, range = 47;
  pegs.forEach((p,i) => { const d = dist(e,p); if (d < range) { range = d; nearest = i; } });
  return nearest;
}
export function input(s, e) {
  if (s.over || s.move) return;
  if (e.type === 'blur' || e.type === 'cancel') { s.drag = null; s.target = -1; return; }
  if (e.type === 'key') {
    if (e.key === 'z') return rewind(s);
    if (e.key === ' ' || e.key === 'enter') return fly(s,s.target);
    const d = { arrowright:1, arrowleft:-1, arrowup:-4, arrowdown:4 }[e.key];
    if (d) s.target = ((s.target < 0 ? s.bird : s.target) + d + 20) % 20;
  }
  if (e.type === 'down' && s.drag == null) {
    if (e.y > 526 && e.x > 264) return rewind(s);
    s.drag = e.id;
    s.target = aim(e);
  } else if (s.drag === e.id && s.drag != null) {
    s.target = aim(e);
    if (e.type === 'up') { s.drag = null; fly(s,s.target); }
  }
}
export function bot(s) {
  if (s.move || s.over) return;
  const peg = s.flight[s.history.length + 1];
  s.think = (s.think || 0) + 1;
  if (s.think === 12) s.target = peg;
  if (s.think > 52) { fly(s,peg); s.think = 0; }
}
