// BASS RIOT • the song is the clock. All times are quarter-note beats.
// Fixed ticks make a replay independent of how often a frame was drawn.
const TICKS = 120, TAU = Math.PI * 2;
export const PERFECT = .19, PARRY = .5, MAX_CHARGE = 100, MAX_OVERDRIVE = 100, OVERDRIVE_BEATS = 8, RADIUS = 4.5;
export const STYLE_RANKS = ['D', 'C', 'B', 'A', 'S', 'SSS'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const onBeat = t => Math.abs(t - Math.round(t)) <= PERFECT;

export function rankForStyle(style) {
  if (style >= 135) return 'SSS';
  if (style >= 105) return 'S';
  if (style >= 75) return 'A';
  if (style >= 48) return 'B';
  if (style >= 22) return 'C';
  return 'D';
}

export function isOverdrive(s) {
  return Boolean(s && s.overdriveUntil > 0 && s.beat < s.overdriveUntil);
}

export function finalGrade(s) {
  if (!s) return 'C';
  if (s.bestStyleRank === 'SSS' || s.score >= 28000) return 'S+';
  if (s.bestStyleRank === 'S' || s.score >= 14000) return 'S';
  if (s.bestStyleRank === 'A' || s.score >= 6500) return 'A';
  if (s.bestStyleRank === 'B' || s.score >= 2500) return 'B';
  return 'C';
}

export function dailySeed(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return { day, seed: (Number(day.replaceAll('-', '')) ^ 0x714beef) >>> 0 };
}

// Keep the random cursor in the serializable run, separate from FX and sound.
function random(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}

function emit(s, type, f, detail) {
  s.events.push({ type, beat: s.beat, x: f.x, z: f.z, id: f.id, kind: f.kind, ...detail });
}

function fighter(s, kind, hp, x, z) {
  return { id: s.nextId++, kind, hp, maxHp: hp, x, z, angle: 0,
    action: 'idle', since: s.beat, duration: 1, attackAt: null, armor: false, followUp: false };
}

function pose(s, f, action, duration) {
  f.action = action;
  f.since = s.beat;
  f.duration = duration;
}

function place(f, x, z) {
  const scale = RADIUS / Math.max(RADIUS, Math.hypot(x, z));
  f.x = x * scale;
  f.z = z * scale;
}

export function create(seed = 1) {
  const s = {
    seed: seed >>> 0, rng: seed >>> 0, tick: 0, beat: 0, nextId: 0,
    enemies: [], events: [], score: 0, combo: 0, bestCombo: 0, charge: 0,
    style: 0, bestStyle: 0, styleRank: 'D', bestStyleRank: 'D',
    overdrive: 0, overdriveUntil: 0, drops: 0,
    wave: 0, waveAt: null, kos: 0, perfects: 0, parries: 0, over: false,
    lastHit: -10, recover: 0, parryAt: 0, dodgeAt: 0, safeUntil: 0, move: null,
  };
  s.hero = fighter(s, 'hero', 6, 0, 0);
  wave(s);
  return s;
}

function wave(s) {
  s.wave++;
  s.waveAt = null;
  s.hero.hp = Math.min(s.hero.maxHp, s.hero.hp + 1);
  const boss = s.wave % 3 === 0;
  const count = Math.min(8, 5 + Math.floor(s.wave / 2));
  const heavy = Math.min(4, Math.floor(s.wave / 2));
  const tier = Math.min(3, Math.floor(s.wave / 5));
  // Spawn on a ring, with a gap around the player if they ended up at the edge.
  const offset = facing(s.hero, { x: 0, z: 0 }) + (random(s) - .5) * .7;
  const arc = Math.hypot(s.hero.x, s.hero.z) > 2.35 ? Math.PI * 1.6 : TAU;
  for (let i = 0; i < count; i++) {
    const a = offset + (i - (count - 1) / 2) * arc / count;
    const kind = boss && i === Math.floor(count / 2) ? 'boss' : i < heavy ? 'heavy' : 'punk';
    const hp = kind === 'boss' ? 15 + tier * 3 : kind === 'heavy' ? 6 + tier : 3 + tier;
    const r = 3.45 + .69 * random(s);
    const e = fighter(s, kind, hp, Math.sin(a) * r, Math.cos(a) * r);
    e.slot = a;
    e.angle = facing(e, s.hero);
    s.enemies.push(e);
  }
  s.nextTell = s.beat + 1;
  s.encore = null;
  s.bossLead = boss;
  emit(s, 'wave', s.hero, { wave: s.wave, boss });
}

// Left to its own devices, the dancer prioritizes incoming attacks. A direction
// strongly biases the selection, without requiring pixel-perfect aim.
export function target(s, dx = 0, dz = 0) {
  if (s.over) return null;
  const length = Math.hypot(dx, dz);
  let best = null, cost = Infinity;
  for (const e of s.enemies) {
    if (!e.hp) continue;
    const h = s.hero, d = dist(h, e);
    const dot = length && d ? (dx * (e.x - h.x) + dz * (e.z - h.z)) / (length * d) : 0;
    const threat = e.attackAt === null ? 0 : 6 - (e.attackAt - s.beat);
    const rank = d - dot * 6 - (length ? .18 : 1) * threat;
    if (rank < cost) { best = e; cost = rank; }
  }
  return best;
}

function adjustStyle(s, delta) {
  s.style = Math.max(0, Math.min(160, s.style + delta));
  if (s.style > s.bestStyle) s.bestStyle = s.style;
  const next = rankForStyle(s.style);
  const prevIdx = STYLE_RANKS.indexOf(s.styleRank);
  const nextIdx = STYLE_RANKS.indexOf(next);
  s.styleRank = next;
  if (nextIdx > STYLE_RANKS.indexOf(s.bestStyleRank)) s.bestStyleRank = next;
  if (nextIdx > prevIdx) emit(s, 'rankUp', s.hero, { rank: next });
}

function gainOverdrive(s, amount) {
  if (isOverdrive(s) || s.overdrive >= MAX_OVERDRIVE) return;
  s.overdrive = Math.min(MAX_OVERDRIVE, s.overdrive + amount);
  if (s.overdrive === MAX_OVERDRIVE) emit(s, 'overdriveReady', s.hero);
}

function breakCombo(s) {
  if (s.combo) {
    emit(s, 'break', s.hero, { combo: s.combo });
    adjustStyle(s, -24);
  }
  s.combo = 0;
}

function cancelTell(s, e) {
  e.attackAt = null;
  e.armor = false;
  e.followUp = false;
  if (s.encore?.id === e.id) s.encore = null;
}

function damage(s, e, amount, action, perfect) {
  const counter = action === 'parry';
  const encore = isOverdrive(s);
  const dealt = Math.min(e.hp, amount);
  e.hp -= dealt;
  s.combo++;
  s.lastHit = s.beat;
  s.bestCombo = Math.max(s.combo, s.bestCombo);
  const basePoints = (perfect ? 150 : 50) * Math.min(8, 1 + Math.floor((s.combo - 1) / 5));
  const points = encore ? basePoints * 2 : basePoints;
  s.score += points;
  emit(s, 'hit', e, { action, perfect, points, damage: dealt, combo: s.combo, encore });
  const styleGain = counter ? (perfect ? 24 : 12) : action === 'spin' ? 6 : (perfect ? 14 : 5) + (s.combo >= 5 ? 4 : 0) + (encore ? 6 : 0);
  adjustStyle(s, styleGain);
  gainOverdrive(s, counter ? (perfect ? 24 : 14) : action === 'spin' ? 8 : (perfect ? 12 : 4));
  if (action !== 'spin' && s.charge < MAX_CHARGE) {
    const charge = counter ? (perfect ? 30 : 20) : (perfect ? 16 : 5);
    s.charge = Math.min(MAX_CHARGE, s.charge + charge);
    if (s.charge === MAX_CHARGE) emit(s, 'ready', s.hero);
  }
  // Armored wind-ups can be cancelled only by a counter, a spin or a KO.
  if (e.hp && e.armor && !counter && action !== 'spin') return;
  cancelTell(s, e);
  e.angle = facing(e, s.hero);
  e.push = e.hp ? (perfect ? .7 : .32) : 1.75;
  pose(s, e, e.hp ? 'hurt' : 'ko', e.hp ? .58 : 1);
  if (e.hp) return;
  s.kos++;
  const baseBonus = e.kind === 'boss' ? 1500 : e.kind === 'heavy' ? 400 : 200;
  const bonus = encore ? Math.round(baseBonus * 1.5) : baseBonus;
  s.score += bonus;
  emit(s, 'ko', e, { points: bonus, encore });
  adjustStyle(s, e.kind === 'boss' ? 28 : 10);
  gainOverdrive(s, e.kind === 'boss' ? 25 : 8);
  if (s.enemies.every(other => !other.hp)) s.waveAt = Math.ceil(s.beat + 1);
}

function strike(s, move) {
  const { action, perfect, foeId } = move;
  const encore = isOverdrive(s);
  if (perfect) s.perfects++;
  if (action === 'spin') {
    emit(s, 'spin', s.hero, { perfect, encore });
    for (const e of s.enemies) if (e.hp) damage(s, e, (perfect ? 5 : 3) + (encore ? 1 : 0), action, perfect);
    return;
  }
  const e = s.enemies.find(f => f.id === foeId);
  if (!e?.hp) return;
  if (action === 'parry') {
    s.parries++;
    emit(s, 'parry', s.hero, { perfect, encore });
    damage(s, e, (perfect ? 5 : 3) + (encore ? 1 : 0), action, perfect);
  } else {
    damage(s, e, (perfect ? 2 : 1) + (encore ? 1 : 0), action, perfect);
    if (perfect && action === 'kick') {
      const other = s.enemies.find(f => f !== e && f.hp && dist(f, s.hero) < 2.4);
      if (other) damage(s, other, 2 + (encore ? 1 : 0), action, true);
    }
  }
}

// Inputs launch a short, interruptible travel phase. Move to a point just
// short of the target so the hit lands with the outstretched fist or foot.
function lunge(s, foe, action, perfect) {
  const h = s.hero;
  h.angle = facing(h, foe);
  const reach = foe.kind === 'boss' ? 1.44 : 1.14;
  s.move = { action, perfect, foeId: foe.id, x: h.x, z: h.z,
    endX: foe.x - Math.sin(h.angle) * reach, endZ: foe.z - Math.cos(h.angle) * reach,
    start: s.tick, ticks: 18 };
}

function miss(s, action) {
  emit(s, 'miss', s.hero, { action });
  adjustStyle(s, -18);
  breakCombo(s);
}

export function act(s, type, dx = 0, dz = 0) {
  const h = s.hero, t = s.beat;
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return false;
  if (s.over || s.waveAt !== null || (h.action === 'hurt' && t < s.recover) ||
      (h.action === 'spin' && t < s.recover) || s.move?.action === 'parry') return false;
  const perfect = onBeat(t);
  if (type === 'parry') {
    if (t < s.parryAt || h.action === 'dodge') return false;
    const e = s.enemies.find(f => f.attackAt !== null && f.attackAt - t <= PARRY);
    pose(s, h, 'parry', .8);
    s.parryAt = t + .85;
    s.recover = t + .55;
    if (!e) {
      s.move = null;
      miss(s, type);
      return true;
    }
    s.safeUntil = t + .69;
    lunge(s, e, 'parry', perfect);
    cancelTell(s, e);
    return true;
  }
  if (type === 'dodge') {
    if (t < s.dodgeAt) return false;
    const foe = target(s);
    const angle = dx || dz ? Math.atan2(dx, dz) :
      Math.hypot(h.x, h.z) > 2.6 ? Math.atan2(-h.x, -h.z) : facing(h, foe) + Math.PI / 2;
    h.angle = angle + Math.PI;
    pose(s, h, 'dodge', .68);
    s.safeUntil = t + .68;
    s.dodgeAt = t + 1.3;
    s.recover = t + .45;
    s.move = { action: 'dodge', x: h.x, z: h.z, start: s.tick, ticks: 52,
      endX: h.x + 2.5 * Math.sin(angle), endZ: h.z + 2.5 * Math.cos(angle) };
    emit(s, 'dodge', h);
    return true;
  }
  if (type === 'drop') {
    if (s.overdrive < MAX_OVERDRIVE || isOverdrive(s)) return false;
    s.overdrive = 0;
    s.overdriveUntil = t + OVERDRIVE_BEATS;
    s.drops++;
    s.safeUntil = Math.max(s.safeUntil, t + 1.15);
    s.recover = Math.max(s.recover, t + .35);
    s.move = null;
    pose(s, h, 'spin', .8);
    let stunned = 0;
    for (const e of s.enemies) {
      if (!e.hp) continue;
      stunned++;
      cancelTell(s, e);
      e.angle = facing(e, h);
      e.push = 1.35;
      pose(s, e, 'hurt', 1.35);
    }
    const points = stunned * (perfect ? 100 : 50);
    s.score += points;
    adjustStyle(s, 30);
    emit(s, 'drop', h, { perfect, stunned, points, until: s.overdriveUntil });
    return true;
  }
  if (t < s.recover) return false;
  if (type === 'spin') {
    if (s.charge < MAX_CHARGE) return false;
    s.charge = 0;
    pose(s, h, 'spin', 1);
    s.safeUntil = t + 1;
    s.recover = t + .88;
    s.move = { action: type, perfect, start: s.tick, ticks: 28 };
    return true;
  }
  if (type !== 'hit') return false;
  const e = target(s, dx, dz);
  if (!e) return false;
  const action = ['jab', 'hook', 'kick'][s.combo % 3];
  pose(s, h, action, .84);
  s.recover = t + .57;
  h.angle = facing(h, e);
  emit(s, 'swing', h, { action, perfect, targetId: e.id });
  if (dist(h, e) > (perfect ? 7.2 : 5.6)) miss(s, action);
  else lunge(s, e, action, perfect);
  return true;
}

// One stage manager chooses the next attacker. Wind-ups can overlap in
// later waves but contacts never share a beat. A boss repeats the phrase
// three beats later unless the player broke the first wind-up.
function schedule(s) {
  const alive = s.enemies.filter(e => e.hp && e.attackAt === null);
  if (!alive.length) { s.nextTell++; return; }
  const boss = alive.find(e => e.kind === 'boss');
  const repeat = boss && s.encore?.id === boss.id;
  const e = boss && (repeat || s.bossLead) ? boss : alive[Math.floor(random(s) * alive.length)];
  s.bossLead = false;
  s.encore = null;
  e.followUp = !!repeat;
  e.push = 0;
  e.armor = e.kind !== 'punk';
  e.attackAt = s.beat + 2;
  pose(s, e, 'windup', 2);
  emit(s, 'tell', e, { attackAt: e.attackAt });
  if (e.kind === 'boss' && !repeat) {
    s.encore = { id: e.id };
    s.nextTell = s.beat + 3;
  } else {
    s.nextTell = s.beat + (s.wave <= 2 ? 3 : s.wave < 6 ? 2 : s.wave < 10 && random(s) < .5 ? 2 : 1);
  }
}

function incoming(s, e) {
  const h = s.hero;
  const contact = e.attackAt;
  const late = s.beat - contact;
  if (late >= 0 && e.action !== 'strike') pose(s, e, 'strike', .79);
  const safe = s.beat < s.safeUntil;
  if (late < 0 || (!safe && late <= PERFECT)) return;
  e.attackAt = null;
  e.armor = false;
  e.followUp = false;
  if (safe || dist(e, h) > (e.kind === 'boss' ? 2.7 : 2.08)) {
    // A last-instant moonwalk turns a defensive step into the next downbeat's
    // finisher. Moving out of range and the spin's immunity don't count.
    const perfect = safe && h.action === 'dodge' && Math.abs(h.since - contact) <= PERFECT;
    if (perfect) {
      s.perfects++;
      s.charge = MAX_CHARGE;
      emit(s, 'ready', h);
      adjustStyle(s, 26);
      gainOverdrive(s, 28);
    } else {
      adjustStyle(s, 8);
    }
    emit(s, 'evade', h, { perfect });
    return;
  }
  const amount = Math.min(h.hp, e.kind === 'boss' ? 2 : 1);
  h.hp -= amount;
  s.move = null;
  s.recover = s.beat + .44;
  s.safeUntil = s.beat + .68;
  pose(s, h, h.hp ? 'hurt' : 'ko', h.hp ? .55 : 1);
  h.angle = facing(h, e);
  place(h, h.x - Math.sin(h.angle) * .55, h.z - Math.cos(h.angle) * .55);
  emit(s, 'hurt', h, { damage: amount });
  adjustStyle(s, -45);
  breakCombo(s);
  if (!h.hp) {
    s.over = true;
    emit(s, 'over', h);
  }
}

function slide(s, f) {
  const t = Math.min(1, (s.beat - f.since) / .4);
  const before = Math.max(0, t - 1 / (.4 * TICKS));
  const d = f.push * ((1 - before) ** 2 - (1 - t) ** 2);
  place(f, f.x - Math.sin(f.angle) * d, f.z - Math.cos(f.angle) * d);
  if (t === 1) f.push = 0;
}

function heroStep(s, dx, dz) {
  const h = s.hero, m = s.move;
  if (m) {
    const elapsed = s.tick - m.start;
    if (m.action !== 'spin') {
      const p = 1 - (1 - elapsed / m.ticks) ** 2;
      place(h, m.x + (m.endX - m.x) * p, m.z + (m.endZ - m.z) * p);
    }
    if (elapsed >= m.ticks) {
      if (m.action !== 'dodge') strike(s, m);
      s.move = null;
    }
    return;
  }
  if (h.action !== 'idle' && h.action !== 'run' && s.beat < h.since + h.duration) return;
  const length = Math.hypot(dx, dz);
  if (length) {
    const speed = 2.95 / (TICKS * Math.max(1, length));
    place(h, h.x + speed * dx, h.z + speed * dz);
    h.angle = Math.atan2(dx, dz);
    if (h.action !== 'run') pose(s, h, 'run', 1);
  } else {
    if (h.action !== 'idle') pose(s, h, 'idle', 1);
    const e = target(s);
    if (e) h.angle = facing(h, e);
  }
}

function opponentStep(s, e) {
  if (e.push) slide(s, e);
  if (!e.hp) return;
  if (e.attackAt !== null) incoming(s, e);
  if (s.over || ((e.action === 'strike' || e.action === 'hurt') && s.beat < e.since + e.duration)) return;
  const h = s.hero, advancing = e.attackAt !== null;
  const angle = e.slot + s.beat * .12;
  const d = dist(e, h);
  const radius = advancing ? (e.kind === 'boss' ? 1.45 : 1.18) : 2.9 + Math.sin(e.slot * 4 + s.beat * .51) * .42;
  e.angle = facing(e, h);
  let vx = advancing ? Math.sin(e.angle) * (d - radius) : h.x + Math.sin(angle) * radius - e.x;
  let vz = advancing ? Math.cos(e.angle) * (d - radius) : h.z + Math.cos(angle) * radius - e.z;
  if (!advancing && d < 1.53) {
    vx -= Math.sin(e.angle) * (1.53 - d) * 6;
    vz -= Math.cos(e.angle) * (1.53 - d) * 6;
  }
  // Leave space for the rest of the dance crew, yielding to an incoming rival.
  if (!advancing) for (const other of s.enemies) {
    if (other === e || !other.hp) continue;
    const separation = dist(e, other);
    if (separation < 1.47) {
      const push = (1.47 - separation) * 5 / Math.max(.01, separation);
      vx += (e.x - other.x) * push;
      vz += (e.z - other.z) * push;
    }
  }
  const length = Math.hypot(vx, vz);
  const speed = Math.min(advancing ? 5 : 1.5, length * (advancing ? 6 : 1.5));
  const step = speed / (TICKS * Math.max(length, .001));
  place(e, e.x + step * vx, e.z + step * vz);
  const next = speed > 1 ? 'run' : 'idle';
  if (!advancing && e.action !== next) pose(s, e, next, 1);
}

// Convert absolute music time only once. Never discard a beat when a frame
// stalls, and ignore out-of-order timestamps during audio resume.
export function advance(s, beat, dx = 0, dz = 0) {
  if (!Number.isFinite(beat) || !Number.isFinite(dx) || !Number.isFinite(dz)) return;
  const end = Math.floor(beat * TICKS + 1e-7);
  while (!s.over && s.tick < end) {
    s.beat = ++s.tick / TICKS;
    if (s.overdriveUntil > 0 && s.beat >= s.overdriveUntil) {
      s.overdriveUntil = 0;
      emit(s, 'overdriveEnd', s.hero);
    }
    if (s.waveAt !== null && s.beat >= s.waveAt) wave(s);
    if (s.waveAt === null && s.beat >= s.nextTell) schedule(s);
    if (s.combo && s.beat - s.lastHit > (isOverdrive(s) ? 4.5 : 3.25)) breakCombo(s);
    heroStep(s, dx, dz);
    for (const e of s.enemies) {
      opponentStep(s, e);
      if (s.over) return;
    }
    if (s.enemies.some(e => !e.hp && s.beat >= e.since + e.duration)) {
      s.enemies = s.enemies.filter(e => e.hp || s.beat < e.since + e.duration);
    }
  }
}
