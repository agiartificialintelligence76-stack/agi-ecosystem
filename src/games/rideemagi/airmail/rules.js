// Airmail Express. One button, no clock or browser dependencies. All scenery,
// collectibles and collisions share a world measured at 720 units tall.
// A rider's position is the contact point between the cat's forepaws.
export const ROUTES = ['Sunbell Port', 'Apricot Hills', 'Moonlight Pier'];
export const FEVER_TIME = 6;
export const SLIPSTREAM_MAX = 100;
export const BOOST_TIME = 1.6;
export const STOPS = 16;
const DT = 1 / 120;
const G = 1550, GLIDE_G = 740, CRUISE = 145;
const PLUNGE = 445, PLUNGE_G = 2450, TERMINAL = 1150;
const LAUNCH = 893, HOP = 685, GRACE = .32;
const FALL = 636;
const GAP = Symbol('gap'), FLUE = Symbol('chimney');

// Four stops form a phrase. The first street introduces broad sweeps,
// the hills put short hops in pairs and the pier swings long-short-long.
// Keep the first flight readable, then deal phrases from the course seed.
const LESSON = [1.54, 1.60, 1.78, 1.42, 1.54, 1.30, 1.80, 1.55];
const PHRASES = [
  [[1.55, 1.66, 1.38, 1.78], [1.42, 1.54, 1.30, 1.80], [1.51, 1.64, 1.72, 1.42]],
  [[1.79, 1.26, 1.23, 1.73], [1.29, 1.31, 1.72, 1.75], [1.78, 1.66, 1.23, 1.25]],
  [[1.78, 1.25, 1.76, 1.22], [1.17, 1.62, 1.36, 1.79], [1.72, 1.44, 1.14, 1.75]]
];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function seedNumber(seed) {
  if (Number.isFinite(seed)) return seed >>> 0;
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function random(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}

// Relative to the previous stop, the next address may be just over the
// ridge, under the crest of the paper plane's glide, or at full stretch.
function address(s, prev) {
  const id = prev.id + 1, route = Math.floor((id - 1) / STOPS) % ROUTES.length;
  if (id > LESSON.length && id % 4 === 1) s.phrase = Math.floor(random(s) * PHRASES[route].length);
  const beat = LESSON[id - 1] ?? PHRASES[route][s.phrase][(id - 1) % 4];
  const duration = beat + (id < 3 ? 0 : (random(s) - .5) * .18);
  const speed = 300 + Math.min(id * 2.06, 162);
  const x = Math.round(prev.x + duration * speed);
  // Limit the climb from one awning to the next. A well-aimed dive must
  // always be possible, including the change of scenery within a flight.
  const slope = route === 1 ? (id % 4 < 2 ? -22 : 22) : 0;
  const change = clamp((random(s) - .5) * 105 + slope, -52, 52);
  const y = Math.round(clamp(prev.y + change, 465, 565));
  const w = id < 4 ? 220 : Math.round(185 - Math.min(55, id * 1.12) + 16 * random(s));
  return { id, route, x, y, w };
}

// The first arc of letters follows the actual unpowered trajectory. Close
// to the stop it bends toward the awning to suggest where to fold the wing.
function trail(s, a, b) {
  const speed = 300 + Math.min(b.id * 2.06, 162);
  const duration = (b.x - a.x) / speed;
  const apex = LAUNCH / G, high = a.y - LAUNCH * apex / 2;
  const glide = t => {
    if (t < apex) return a.y - LAUNCH * t + .5 * G * t * t;
    const drop = t - apex, accel = Math.min(drop, CRUISE / GLIDE_G);
    return high + .5 * GLIDE_G * accel * accel + CRUISE * (drop - accel);
  };
  for (let i = 0; i < 5; i++) {
    const f = [.21, .37, .53, .69, .86][i], t = f * duration;
    const y = i === 4 ? (glide(t) + b.y) * .5 : glide(t);
    const treat = i === 2 && b.id % 11 === 0;
    s.items.push({
      id: b.id * 5 + i, type: treat ? 'treat' : 'letter',
      x: a.x + (b.x - a.x) * f, y: y - 42, taken: false
    });
  }
}

// Split the distance between neighbors into two eaves and one open alley.
// Neither the length of a frame nor a missed delivery rerolls an address.
function stream(s) {
  while (!s.finishes.length || s.next.x < s.x + 2300) {
    const a = s.next, b = address(s, a);
    const gap = Math.min(b.x - a.x - (a.w + b.w) / 2 - 86,
      Math.round(66 + random(s) * 60 + Math.min(50, a.id)));
    const left = s.edge, right = Math.floor((a.x + b.x - gap) / 2);
    const awning = { x: a.x, w: a.w, done: !a.id, missed: false };
    const roof = {
      id: a.id, route: a.route, x: left, y: a.y, w: right - left, awning, chimney: null
    };
    if (a.id >= 3 && random(s) < Math.min(.82, .35 + a.id * .017)) {
      // Chimneys only on an outside lip, never underneath the stripe.
      const x = random(s) < .5 ? left + 24 : right - 24;
      if (Math.abs(x - a.x) >= a.w * .5 + 79) roof.chimney = { x, w: 42, h: 68, hit: false };
    }
    if (a.id && a.id % STOPS === 0) s.finishes.push(a.x + a.w / 2 + 42);
    s.roofs.push(roof);
    trail(s, a, b);
    s.next = b;
    s.edge = right + gap;
  }
  while (s.roofs[0].x + s.roofs[0].w < s.x - 900) s.roofs.shift();
  while (s.items[0].x < s.x - 480) s.items.shift();
}

function forecast(s) {
  // Project exactly the same descent used by the contact solver, including
  // the brief rebound lock. No guides drifting with viewport or frame rate.
  const p = {
    x: s.x, y: s.y, vy: s.vy, speed: s.speed,
    lock: s.lock, diving: s.diving, roofs: s.roofs
  };
  let roof = null;
  for (let i = 0; i < 132 && !roof; i++) roof = advance(p, DT, true);
  const a = roof?.awning;
  const delivery = Boolean(a && !a.done && !a.missed && Math.abs(a.x - p.x) <= a.w / 2);
  return { x: p.x, y: p.y, roofId: a ? roof.id : null, delivery,
    perfect: delivery && Math.abs(a.x - p.x) <= a.w * .18 };
}

function guide(s) {
  s.target = s.roofs.find(r => !r.awning.done && !r.awning.missed) || null;
  s.landing = forecast(s);
}

export function airmailGrade(s) {
  if (!s) return 'C';
  if (s.score >= 11000 || (s.deliveries >= 45 && s.perfects >= 38)) return 'S+';
  if (s.score >= 6500 || s.bestChain >= 14) return 'S';
  if (s.score >= 3200 || s.bestChain >= 7) return 'A';
  if (s.score >= 1200 || s.deliveries >= 6) return 'B';
  return 'C';
}

function slipTierOf(v) {
  if (v >= SLIPSTREAM_MAX) return 3;
  if (v >= 65) return 2;
  if (v >= 30) return 1;
  return 0;
}

export function createRun({ seed = 1, mode = 'story' } = {}) {
  const s = {
    seed, rng: seedNumber(seed), mode, status: 'playing', time: 0, events: [],
    x: 0, y: 515, vy: -LAUNCH, speed: 300, lock: GRACE, diving: false,
    held: false, glide: 0, squash: 0, invincible: 0, hp: 3, maxHp: 3,
    score: 0, deliveries: 0, perfects: 0, chain: 0, bestChain: 0, letters: 0,
    charge: 0, fever: 0, missed: 0, treats: 0, level: 1, route: 0, progress: 0,
    slipstream: 0, slipTier: 0, cleanDives: 0, bestCleanDives: 0, boost: 0, boosts: 0, highGlideTime: 0,
    next: { id: 0, route: 0, x: 0, y: 515, w: 176 },
    edge: -520, roofs: [], items: [], finishes: [], startX: 0, phrase: 0, blocked: null
  };
  stream(s);
  guide(s);
  return s;
}

// Shared by the live rider and the little forecast ring. A roof is a
// one-way landing surface. Crossing below its front edge counts as a fall
// except for a small catch near the lip (just enough room for a paw).
function advance(p, dt, held) {
  p.lock = Math.max(0, p.lock - dt);
  p.diving = held && !p.lock;
  if (p.diving) {
    p.vy = Math.min(TERMINAL, Math.max(PLUNGE, p.vy) + PLUNGE_G * dt);
  } else if (p.vy < 0) {
    p.vy += G * dt;
  } else {
    p.vy = Math.min(CRUISE, p.vy + GLIDE_G * dt);
  }
  const oldX = p.x, oldY = p.y;
  p.speed = Math.min(462, p.speed + 1.35 * dt);
  p.x += p.speed * dt;
  p.y += p.vy * dt;
  if (p.y < 465 - 68) return null;
  for (const r of p.roofs) {
    if (r.x > p.x + 15) break;
    const c = r.chimney;
    if (c && !c.hit && Math.abs(p.x - c.x) < c.w / 2 + 15 && p.y > r.y - c.h + 3) {
      p.blocked = c;
      return FLUE;
    }
    if (p.vy <= 0 || p.x < r.x || p.x > r.x + r.w || p.y < r.y) continue;
    if (oldY <= r.y || (oldX < r.x && p.y <= r.y + 18)) {
      p.y = r.y;
      return r;
    }
    return GAP;
  }
  if (p.y >= FALL) {
    p.y = FALL;
    return GAP;
  }
  return null;
}

function emit(s, type, data) {
  s.events.push({ type, x: s.x, y: s.y, ...data });
}

function bounce(s, lift) {
  s.vy = -lift;
  s.lock = GRACE;
  s.squash = 1;
  s.diving = false;
}

function hurt(s, hazard) {
  // The first alley doubles as practice. A player trying the button
  // immediately gets a harmless rescue launch instead of losing a life.
  if (!s.invincible && !s.fever && !s.boost && s.time >= 2.35) {
    s.chain = 0;
    s.cleanDives = 0;
    s.slipstream = Math.max(0, s.slipstream - 40);
    s.slipTier = slipTierOf(s.slipstream);
    s.hp--;
    s.invincible = 1.85;
    emit(s, 'hurt', { hazard });
    if (!s.hp) {
      s.status = 'lost';
      emit(s, 'lost');
      return;
    }
  } else {
    emit(s, 'bounce');
  }
  bounce(s, LAUNCH);
}

function land(s, roof) {
  const a = roof.awning, error = Math.abs(s.x - a.x);
  if (a.done || a.missed || error > a.w / 2) {
    bounce(s, HOP);
    emit(s, 'bounce');
    return;
  }
  a.done = true;
  s.deliveries++;
  s.bestChain = Math.max(s.bestChain, ++s.chain);
  s.bestCleanDives = Math.max(s.bestCleanDives, ++s.cleanDives);
  const perfect = s.diving && error <= a.w * .18;
  if (perfect) s.perfects++;
  const points = (100 + (perfect ? 50 : 0) + 15 * Math.min(s.chain - 1, 12)) * (s.fever ? 2 : 1);
  s.score += points;
  emit(s, 'delivery', { id: roof.id, perfect, points, chain: s.chain });
  if (!s.boost && s.slipstream < SLIPSTREAM_MAX) {
    const prev = s.slipstream;
    s.slipstream = Math.min(SLIPSTREAM_MAX, s.slipstream + (perfect ? 26 : 14));
    s.slipTier = slipTierOf(s.slipstream);
    if (prev < SLIPSTREAM_MAX && s.slipstream >= SLIPSTREAM_MAX) emit(s, 'slipReady');
  }
  if (!s.fever) {
    s.charge = Math.min(1, s.charge + (perfect ? .4 : .2));
    if (s.charge >= 1) {
      s.fever = FEVER_TIME;
      emit(s, 'fever');
    }
  }
  bounce(s, LAUNCH);
}

function collect(s) {
  const magnet = s.boost > 0 ? 195 : s.fever ? 132 : 52;
  for (const item of s.items) {
    if (item.x > s.x + magnet) break;
    if (item.taken || (item.x - s.x) ** 2 + (item.y - s.y + 42) ** 2 > magnet ** 2) continue;
    item.taken = true;
    if (item.type === 'treat') {
      s.treats++;
      s.hp = Math.min(s.maxHp, s.hp + 1);
    } else s.letters++;
    const points = (item.type === 'treat' ? 60 : 8) * (s.fever ? 2 : 1);
    s.score += points;
    emit(s, item.type, { x: item.x, y: item.y, points });
  }
}

function nextLevel(s) {
  s.startX = s.finishes.shift();
  s.progress = 0;
  s.level++;
  s.route = (s.level - 1) % ROUTES.length;
  stream(s);
  emit(s, 'level', { level: s.level, route: s.route });
}

export function continueEndless(s) {
  if (s.status === 'won') {
    s.events.length = 0;
    s.status = 'playing';
    s.mode = 'endless';
    nextLevel(s);
  }
  return s;
}

export function step(s, dt, input = false) {
  s.events.length = 0;
  if (s.status !== 'playing' || !(dt > 0) || !Number.isFinite(dt)) return s.events;
  const wantBoost = input === 'boost' || Boolean(input && typeof input === 'object' && input.boost);
  const held = typeof input === 'object' && input !== null ? !!input.held : input === 'boost' ? false : !!input;
  s.time += dt;
  s.held = held;
  s.invincible = Math.max(0, s.invincible - dt);
  s.squash = Math.max(0, s.squash - dt / .18);
  if (s.fever > 0) {
    s.fever = Math.max(0, s.fever - dt);
    if (!s.fever) s.charge = 0;
  }
  if (s.boost > 0) {
    s.boost = Math.max(0, s.boost - dt);
  }
  if (wantBoost && s.slipstream >= SLIPSTREAM_MAX && s.boost <= 0) {
    s.slipstream = 0;
    s.slipTier = 0;
    s.boost = BOOST_TIME;
    s.boosts++;
    s.vy = Math.min(s.vy, -620);
    s.diving = false;
    s.lock = Math.max(s.lock, .12);
    const bonus = (120 + Math.min(180, s.cleanDives * 15)) * (s.fever ? 2 : 1);
    s.score += bonus;
    emit(s, 'boost', { points: bonus, cleanDives: s.cleanDives });
  }
  const wasDiving = s.diving;
  if (s.boost > 0 && !s.held && s.vy > -180) s.vy -= 260 * dt;
  const contact = advance(s, dt, s.held);
  if (s.diving !== wasDiving) emit(s, s.diving ? 'dive' : 'glide');
  s.glide = clamp(s.glide + (!s.held && s.vy >= -240 ? 6 : -12) * dt, 0, 1);
  if (!s.diving && s.y < 305 && s.vy >= -240 && !s.boost) {
    s.highGlideTime += dt;
    const prev = s.slipstream;
    s.slipstream = Math.min(SLIPSTREAM_MAX, s.slipstream + 12 * dt);
    s.slipTier = slipTierOf(s.slipstream);
    if (prev < SLIPSTREAM_MAX && s.slipstream >= SLIPSTREAM_MAX) emit(s, 'slipReady');
  }
  stream(s);
  collect(s);

  for (const roof of s.roofs) {
    const a = roof.awning;
    if (!a.done && !a.missed && s.x > a.x + a.w / 2) {
      a.missed = true;
      s.missed++;
      s.chain = 0;
      s.cleanDives = 0;
      s.slipstream = Math.max(0, s.slipstream - 20);
      s.slipTier = slipTierOf(s.slipstream);
      emit(s, 'miss', { x: a.x, y: roof.y, id: roof.id });
    }
  }
  if (contact === FLUE) {
    s.blocked.hit = true;
    s.blocked = null;
    hurt(s, 'chimney');
  } else if (contact === GAP) hurt(s, 'gap');
  else if (contact) land(s, contact);
  if (s.status === 'lost') return s.events;
  guide(s);
  s.progress = clamp((s.x - s.startX) / (s.finishes[0] - s.startX), 0, 1);
  if (s.progress >= 1) {
    emit(s, 'clear', { level: s.level, route: s.route });
    if (s.mode === 'story' && s.level === ROUTES.length) {
      s.status = 'won';
      emit(s, 'won');
    } else nextLevel(s);
  }
  return s.events;
}

export function autoplay(s) {
  if (s.status !== 'playing' || !s.target) return false;
  return s.diving || (s.landing.delivery && s.landing.x >= s.target.awning.x - 2);
}
