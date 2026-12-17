// LAST TRAIN. Commands are single edges (-1, +1 or 'tag'), never held keys.
// Approach times are seconds until impact on the simulation clock. Hitstop
// freezes both sides, even the tell for the *next* incoming passenger.
export const FIXED_DT = 1 / 120;
export const RANGE = .44;
export const OVERDRIVE_DURATION = 6.5;
export const RELAY_RUSH = 4.0;
const CONTACT = .22;
export const DISTRICTS = [
  { name: 'Neon Downpour', boss: 'Neon Warden', kind: 'warden', hp: 6 },
  { name: 'Orange Expanse', boss: 'Solar Juggernaut', kind: 'juggernaut', hp: 8 },
  { name: 'Memory Spire', boss: 'Memory Archon', kind: 'archon', hp: 10 },
];

function seedOf(seed) {
  if (typeof seed === 'number') return seed >>> 0;
  // UTC daily strings and numeric seeds are both valid.
  let hash = 2166136261;
  for (const c of String(seed)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return hash >>> 0;
}
function random(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}

function act(s, kind, side, duration, contact = 0, perfect = false) {
  s.face = side;
  s.action = {
    kind, side, duration, age: 0, contact, perfect,
    stage: kind === 'hit' ? (s.chain - 1) % 3 + 1 : 1,
  };
}

export function styleGrade(s) {
  if (!s) return 'C';
  const pts = (s.bestChain || 0) * 4 + (s.perfects || 0) * 3 + (s.bestDriveStreak || 0) * 12 + (s.tags || 0) * 18 + (s.surges || 0) * 30;
  if (pts >= 220 || (s.score || 0) >= 24000) return 'S+';
  if (pts >= 135 || (s.score || 0) >= 14000) return 'S';
  if (pts >= 75 || (s.score || 0) >= 7000) return 'A';
  if (pts >= 35 || (s.score || 0) >= 2500) return 'B';
  return 'C';
}

export function liveStyleRank(s) {
  if (!s) return 'C';
  const meter = (s.chain || 0) * 5 + (s.driveStreak || 0) * 12 + (s.overdrive > 0 ? 45 : 0) + (s.relayRush > 0 ? 20 : 0);
  if (meter >= 110) return 'S+';
  if (meter >= 72) return 'S';
  if (meter >= 42) return 'A';
  if (meter >= 18) return 'B';
  return 'C';
}

export function createRun({ seed = 1, mode = 'story', hero = 'vlad' } = {}) {
  const s = {
    seed, rng: seedOf(seed), mode: ['story', 'endless', 'daily'].includes(mode) ? mode : 'story',
    status: 'playing', hero: hero === 'agi' ? 'agi' : 'vlad',
    time: 0, clock: 0, score: 0, chain: 0, bestChain: 0, perfects: 0, kills: 0,
    driveStreak: 0, bestDriveStreak: 0, afterimage: 0, overdrive: 0, relayRush: 0, surges: 0,
    hp: 5, maxHp: 5, echo: 0, tags: 0, invulnerable: 0, waveHits: 0,
    level: 0, district: 0, progress: 0, boss: null, interlude: 0,
    freeze: 0, cooldown: 0, pending: null, tagTime: 0, whiffs: 0,
    enemies: [], nextId: 1, events: [],
  };
  startDistrict(s);
  return s;
}

// Each phrase is a little hand-written rhythm, mirrored and linked by
// the route seed. Lowercase is a shorter beat. B takes both beats (brute),
// S is a quick runner. A space gives a breath between two clusters.
const patterns = [
  ['LR LrR', 'RL RlL', 'LRr Lr', 'Ll R Lr'],
  ['BR LsR', 'RrB Lr', 'LsR Bl', 'RlL Rb'],
  ['BrS LrB', 'RsLl Br', 'RlR BsL', 'LrB SlR'],
];
// Letter case alone describes pace. B/S approach from the side opposite
// the previous threat, giving the player time to recognise a new stance.
function route(s) {
  const chart = [];
  const intensity = Math.min(1, (s.level - 1) / 6);
  const pace = 1 - .36 * intensity;
  const window = .62 - .24 * intensity;
  let at = 0;
  let previous = 1;
  function cue(side, kind, gap, reach = window) {
    const travel = (kind === 'runner' ? .58 : kind === 'brute' ? .98 : .84) * pace;
    const approach = travel + reach;
    at = chart.length ? at + gap : approach;
    chart.push({ side, kind, at, approach, window: reach });
    previous = side;
  }

  if (s.level === 1) {
    const opening = random(s) < .5 ? -1 : 1;
    cue(opening, 'grunt', 0, .86);
    cue(-opening, 'grunt', 1.66, .81);
    cue(-opening, 'grunt', 1.34, .74);
    cue(opening, 'grunt', 1.04, .70);
    cue(-opening, 'brute', 1.34, .74);
  }
  const groups = s.level === 1 ? 2 : s.level === 2 ? 3 : 4;
  for (let group = 0; group < groups; group++) {
    const pool = patterns[Math.min(s.level - 1, 2)];
    const phrase = pool[Math.floor(random(s) * pool.length)];
    const mirror = random(s) < .5 ? -1 : 1;
    let rest = true;
    for (const letter of phrase) {
      if (letter === ' ') { rest = true; continue; }
      const code = letter.toUpperCase();
      const kind = code === 'B' ? 'brute' : code === 'S' ? 'runner' : 'grunt';
      const side = code === 'L' ? -mirror : code === 'R' ? mirror : -previous;
      let gap = (rest ? 1.24 : letter === code ? .85 : .59) * pace;
      if (side === previous) gap = Math.max(gap, .74 * pace);
      if (chart.at(-1)?.kind === 'brute') gap += .61;
      // Keep consecutive enemies in the same lane in deadline order.
      if (kind === 'runner' && chart.at(-1)?.kind === 'runner') gap += .18;
      cue(side, kind, gap, kind === 'runner' ? window * .9 : window);
      rest = false;
    }
  }
  return chart;
}

function startDistrict(s) {
  s.level++;
  s.district = (s.level - 1) % DISTRICTS.length;
  s.chart = route(s);
  s.index = 0;
  s.start = s.clock;
  s.progress = 0;
  s.boss = null;
  s.interlude = 0;
  s.cooldown = s.invulnerable = s.tagTime = s.whiffs = 0;
  s.pending = null;
  s.enemies.length = 0;
  act(s, 'idle', s.chart[0].side, 0);
  if (s.level > 1) s.events.push({ type: 'level', level: s.level, district: s.district });
  board(s);
}

function phase(e, name) {
  if (e.phase !== name) {
    e.phase = name;
    e.phaseAge = 0;
  }
}

function place(e, overdrive = false) {
  e.inRange = e.eta <= e.window;
  e.perfect = e.inRange && e.eta <= e.window * (overdrive ? .48 : .32);
  const t = Math.max(0, e.eta);
  e.distance = e.inRange
    ? CONTACT + (RANGE - CONTACT) * t / e.window
    : RANGE + (1 - RANGE) * (t - e.window) / (e.approach - e.window);
  e.x = e.side * e.distance;
  phase(e, e.inRange ? 'windup' : 'run');
}

function spawn(s, { kind, side, approach, window }, elapsed = 0, boss = false) {
  const district = DISTRICTS[s.district];
  const hp = boss ? district.hp + Math.min(6, 2 * Math.floor((s.level - 1) / 3)) : kind === 'brute' ? 2 : 1;
  const e = {
    id: s.nextId++, side, kind, boss, name: boss ? district.boss : kind,
    age: 0, phaseAge: 0, hp, maxHp: hp, approach, window, eta: approach - elapsed, turns: 0,
  };
  place(e);
  s.enemies.push(e);
  if (boss) {
    s.boss = e;
    s.events.push({ type: 'boss', id: e.id, kind, side, name: e.name });
  }
  s.events.push({ type: 'spawn', id: e.id, kind, side });
  return e;
}

function board(s) {
  const elapsed = s.clock - s.start;
  while (s.index < s.chart.length) {
    const row = s.chart[s.index], delay = elapsed - (row.at - row.approach);
    if (delay < 0) break;
    spawn(s, row, delay);
    s.index++;
  }
  if (!s.boss && s.index === s.chart.length && !s.enemies.length) {
    spawn(s, {
      kind: DISTRICTS[s.district].kind,
      side: -s.face, approach: 1.83, window: .74,
    }, 0, true);
  }
  if (s.boss) s.progress = .75 + .25 * (1 - s.boss.hp / s.boss.maxHp);
  else s.progress = .75 * Math.min(1, elapsed / s.chart.at(-1).at);
}

const incoming = e => e.phase === 'windup' || e.phase === 'run';

function retire(e, state) {
  e.perfect = e.inRange = false;
  phase(e, state);
}

// The first boss vaults over you, the second knocks twice on the same
// door, the third sends a runner across the beat before the return.
function rebound(s, e) {
  e.turns++;
  const speed = Math.max(.74, 1 - (s.level - 1) * .03);
  if (!e.boss || (e.kind === 'juggernaut' && e.turns % 2)) {
    e.window = .48 * speed;
    e.approach = e.window;
  } else {
    if (e.kind !== 'warden' || e.turns % 3 !== 0) e.side *= -1;
    e.window = .57 * speed;
    e.approach = (e.kind === 'juggernaut' ? 1.26 : 1.02) * speed;
    if (e.kind === 'archon' && e.turns % 3 === 1) {
      spawn(s, { side: -e.side, kind: 'runner', approach: .92 * speed, window: .44 * speed });
      e.approach = 1.55 * speed;
    }
  }
  e.eta = e.approach;
  place(e);
}

function advance(s, dt) {
  // A boss may add an escort during its recovery. It starts on the next tick.
  for (let i = s.enemies.length - 1; i >= 0; i--) {
    const e = s.enemies[i];
    e.age += dt;
    e.phaseAge += dt;
    if (incoming(e)) {
      e.eta = Math.max(0, e.eta - dt);
      place(e, s.overdrive > 0);
    } else if (e.phase === 'hurt') {
      if (e.phaseAge >= (e.boss ? .18 : .14)) rebound(s, e);
    } else if (e.phaseAge >= (e.phase === 'ko' ? .42 : .32)) {
      if (e.boss && e.hp > 0) rebound(s, e);
      else s.enemies.splice(i, 1);
    }
  }
}

function contact(s, e, tag) {
  const perfect = !tag && e.perfect;
  const overdrive = s.overdrive > 0;
  const rush = !tag && s.relayRush > 0;
  const damage = Math.min(e.hp, tag ? 2 : 1);
  e.hp -= damage;
  const kill = e.hp === 0;
  // The first target alone pays less than a perfect. Hold for armor or
  // catch two enemies in the same wave for the bigger relay bonus.
  const relay = tag ? 280 * s.waveHits++ + 155 * (damage - 1) : 0;
  const basePoints = damage * ((tag ? 135 : perfect ? 180 : 100) + (e.boss ? 60 : 0) + Math.min(320, s.chain * 8))
    + relay + (kill && e.maxHp > 1 ? 100 : 0);
  const points = overdrive ? basePoints * 2 : rush ? Math.round(basePoints * 1.25) : basePoints;
  s.score += points;
  s.chain++;
  s.bestChain = Math.max(s.chain, s.bestChain);
  if (perfect) {
    s.perfects++;
    s.driveStreak++;
    s.bestDriveStreak = Math.max(s.driveStreak, s.bestDriveStreak);
    if (!overdrive && s.afterimage < 100) {
      const gain = s.driveStreak >= 4 ? 34 : s.driveStreak >= 2 ? 28 : 22;
      s.afterimage = Math.min(100, s.afterimage + gain);
      if (s.afterimage === 100) s.events.push({ type: 'driveReady' });
    }
  } else if (!tag) {
    s.driveStreak = 0;
  }
  if (kill) s.kills++;
  if (!tag) {
    act(s, 'hit', e.side, .285, e.distance, perfect);
    s.freeze = perfect ? .079 : .044;
    s.cooldown = .15; // never recover a tick before a brute is hittable again
  }
  s.events.push({
    type: 'hit', id: e.id, side: e.side, kind: e.kind, distance: e.distance,
    perfect, kill, points, chain: s.chain, tag, driveStreak: s.driveStreak, overdrive, rush,
  });
  retire(e, kill ? 'ko' : 'hurt');
  if (!tag && s.echo < 100) {
    const echoGain = overdrive ? (perfect ? 28 : 16) : (perfect ? 19 : 11);
    s.echo = Math.min(100, s.echo + echoGain);
    if (s.echo === 100) s.events.push({ type: 'ready' });
  }
}

function tagTeam(s) {
  const partner = s.hero;
  s.hero = partner === 'vlad' ? 'agi' : 'vlad';
  s.tags++;
  s.waveHits = 0;
  s.echo = 0;
  s.relayRush = RELAY_RUSH;
  if (s.overdrive <= 0 && s.afterimage < 100) {
    s.afterimage = Math.min(100, s.afterimage + 30);
    if (s.afterimage === 100) s.events.push({ type: 'driveReady' });
  }
  s.freeze = .105;
  s.cooldown = s.tagTime = .46;
  s.invulnerable = .55;
  s.whiffs = 0;
  act(s, 'tag', s.face, .46);
  s.events.push({ type: 'tag', hero: s.hero, partner, side: s.face });
}

function surgeDrive(s) {
  s.afterimage = 0;
  s.overdrive = OVERDRIVE_DURATION;
  s.surges++;
  s.invulnerable = Math.max(s.invulnerable, .65);
  s.freeze = .075;
  s.whiffs = 0;
  for (const e of s.enemies) if (incoming(e)) place(e, true);
  s.events.push({ type: 'overdrive', hero: s.hero, duration: OVERDRIVE_DURATION });
}

function nearest(s, side) {
  let threat = null;
  for (const e of s.enemies) {
    if (!incoming(e) || (side && e.side !== side)) continue;
    if (!threat || threat.eta > e.eta) threat = e;
  }
  return threat;
}

function strike(s, side) {
  const e = nearest(s, side);
  if (e?.inRange) {
    s.events.push({ type: 'swing', side, hero: s.hero });
    s.whiffs = 0;
    contact(s, e, false);
    return;
  }
  // Long repeated whiffs expose the player. A late tap just before the
  // range marker is handled by the short input buffer below.
  s.chain = 0;
  s.driveStreak = 0;
  s.whiffs = Math.min(2, s.whiffs + 1);
  s.cooldown = s.whiffs === 1 ? .35 : .55;
  act(s, 'miss', side, s.cooldown);
  s.events.push({ type: 'miss', side });
}

function resolveInput(s, dt) {
  const input = s.pending;
  if (!input) return;
  input.remaining -= dt;
  if (s.cooldown > 0) {
    if (input.remaining <= 0) s.pending = null;
    return;
  }
  const cmd = input.cmd;
  if (cmd === 'tag') {
    if (s.echo === 100) tagTeam(s);
  } else if (cmd === 'surge') {
    if (s.afterimage === 100 && s.overdrive <= 0) surgeDrive(s);
  } else {
    const e = nearest(s, cmd);
    if (e && !e.inRange && e.eta - e.window < input.remaining) return;
    strike(s, cmd);
  }
  s.pending = null;
}

function enemyStrike(s, e) {
  retire(e, 'attack');
  if (s.invulnerable > 0) return;
  s.hp--;
  s.chain = 0;
  s.driveStreak = 0;
  s.pending = null;
  s.invulnerable = .72;
  s.freeze = .092;
  s.cooldown = .16;
  act(s, 'hurt', e.side, .34, e.distance);
  s.events.push({ type: 'hurt', id: e.id, side: e.side, kind: e.kind, hp: s.hp });
  if (!s.hp) {
    s.status = 'lost';
    s.events.push({ type: 'lost' });
  }
}

function clear(s) {
  s.progress = 1;
  s.interlude = 1.45;
  s.pending = null;
  const points = 800 + 80 * s.hp;
  const heal = Math.min(s.maxHp - s.hp, 1);
  s.hp += heal;
  s.score += points;
  s.events.push({ type: 'clear', level: s.level, district: s.district, heal, points });
  for (const e of s.enemies) {
    if (e.phase === 'ko') continue;
    e.hp = 0;
    retire(e, 'ko');
  }
}

function tick(s, dt) {
  s.time += dt;
  if (s.freeze > 0) {
    const frozen = Math.min(dt, s.freeze);
    dt -= frozen;
    s.freeze -= frozen;
    if (!dt) return;
  }
  s.clock += dt;
  s.action.age += dt;
  if (s.action.kind !== 'idle' && s.action.age >= s.action.duration) act(s, 'idle', s.face, 0);
  s.cooldown = Math.max(0, s.cooldown - dt);
  s.invulnerable = Math.max(0, s.invulnerable - dt);
  s.tagTime = Math.max(0, s.tagTime - dt);
  s.relayRush = Math.max(0, s.relayRush - dt);
  if (s.overdrive > 0) {
    s.overdrive = Math.max(0, s.overdrive - dt);
    if (!s.overdrive) s.events.push({ type: 'overdriveEnd' });
  }
  advance(s, dt);
  if (s.interlude > 0) {
    s.interlude = Math.max(0, s.interlude - dt);
    if (!s.interlude) {
      if (s.mode === 'story' && s.level === DISTRICTS.length) {
        s.status = 'won';
        s.events.push({ type: 'won' });
      } else startDistrict(s);
    }
    return;
  }

  board(s);
  resolveInput(s, dt);
  if (s.tagTime > 0) {
    for (const e of s.enemies) {
      // The shockwave also catches a second opponent entering the frame.
      // A rebounding boss can only be struck once per tag.
      if (e.tagged === s.tags || (!incoming(e) && e.phase !== 'hurt')) continue;
      e.tagged = s.tags;
      contact(s, e, true);
    }
  }
  if (s.boss?.hp === 0) { clear(s); return; }
  for (const e of s.enemies) {
    if (e.inRange && e.eta <= 0) enemyStrike(s, e);
    if (s.status === 'lost') break;
  }
}

// One-shot input buffering survives a hit freeze. Additional key presses
// cannot queue a string of attacks while the first one is still playing.
export function step(s, dt = FIXED_DT, command = null) {
  s.events = [];
  if (s.status !== 'playing' || !Number.isFinite(dt) || dt <= 0) return s.events;
  if (!s.interlude && !s.pending && (command === -1 || command === 1 ||
      (command === 'tag' && s.echo === 100) ||
      (command === 'surge' && s.afterimage === 100 && s.overdrive <= 0))) {
    s.pending = { cmd: command, remaining: .095 };
  }
  // Even an unusually large host interval cannot spin the update loop
  // forever. The arcade loop normally delivers just one fixed step.
  dt = Math.min(dt, 1);
  const slices = Math.ceil(dt / FIXED_DT);
  for (let i = 0; i < slices && s.status === 'playing'; i++) tick(s, dt / slices);
  return s.events;
}

export function continueEndless(s) {
  if (s.status !== 'won') return false;
  s.status = 'playing';
  s.mode = 'endless';
  s.events = [];
  startDistrict(s);
  return true;
}

// Preview plays through exactly the same command interface as the player.
// Vary the timing across a phrase, and hold a charge for a pair or a boss.
export function autoplay(s) {
  if (s.status !== 'playing' || s.freeze || s.cooldown || s.interlude || s.pending) return null;
  const e = nearest(s);
  if (!e?.inRange) return null;
  if (s.echo === 100 && (e.boss || s.enemies.some(other => other !== e && incoming(other)))) return 'tag';
  return e.eta <= e.window * (e.id % 5 ? .25 : .42) ? e.side : null;
}
