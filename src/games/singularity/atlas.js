// The sky atlas observes contacts after drift() has settled the bounce.
// It never steers the paddle, changes the pot or replaces a catch. Chart
// numbers are decimal strings on disk so the counter has no last page.
import { ARC, delta } from './orbit.js';

const colors = ['#78edff', '#ffcc68', '#afa7ff', '#91ffbc', '#ff8fbf', '#ffe68f'];
const skies = ['Dawn', 'Amber', 'Twilight', 'Jade', 'Rose', 'Lunar', 'Winter', 'Summer',
  'Frost', 'Ember', 'Coral', 'Midnight', 'Pearl', 'Autumn', 'Indigo', 'Velvet'];
const quests = [
  ['Chain', 'Catch three in a row', 3],
  ['Tips', 'Catch near either red tip twice', 2],
  ['Centers', 'Catch on the gold center twice', 2],
  ['Both tips', 'Catch once near each red tip', 2],
  ['Chain', 'Catch five in a row', 5],
  ['New lights', 'Light three new crystals in a row', 3]
];
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const decimal = value => typeof value === 'string' && /^\d+$/.test(value)
  ? BigInt(value) : BigInt(count(value));
const sum = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1)
  + ((mask >> 3) & 1) + ((mask >> 4) & 1);

export function readAtlas(raw = {}) {
  const sets = decimal(raw?.sets);
  const gold = decimal(raw?.gold);
  const mask = count(raw?.mask);
  return {
    sets, gold: gold > sets ? sets : gold,
    mask: mask < 31 ? mask : 0,
    marks: count(raw?.marks) & 0xfff,
    progress: Math.min(count(raw?.progress), 5),
    sides: count(raw?.sides) & 3
  };
}

export function saveAtlas(a) {
  return { ...a, sets: String(a.sets), gold: String(a.gold) };
}

function hash(n) {
  let h = 2166136261;
  for (const c of String(n)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 16, 0x7feb352d);
  h = Math.imul(h ^ h >>> 15, 0x846ca68b);
  return (h ^ h >>> 16) >>> 0;
}

// A spread visits every outline once. Later spreads rotate the starting
// point and change the name, colors and star field, all recoverable by #.
export function chart(n, outlines) {
  const spread = n / BigInt(outlines);
  const variant = hash(n);
  const start = spread === 0n ? 0 : hash(spread) % outlines;
  const index = (start + Number(n % BigInt(outlines))) % outlines;
  const color = colors[variant % colors.length];
  const sky = skies[(variant >>> 6) % skies.length];
  return { index, variant, color, sky, number: String(n + 1n) };
}

function challenge(n) {
  const size = BigInt(quests.length);
  return (Number(n % size) + (n < size ? 0 : hash(n / size) % quests.length)) % quests.length;
}

export function objective(a) {
  const [label, text, goal] = quests[challenge(a.sets)];
  return { label, text, goal, done: a.progress >= goal, lit: sum(a.mask) };
}

export function resumeLights(a, o) {
  o.lit = [];
  for (let i = 0; i < 5; i++) if (a.mask & (1 << i)) o.lit[i] = true;
}

export function observe(a, o, hit) {
  const kind = challenge(a.sets);
  const goal = quests[kind][2];
  const fresh = !(a.mask & (1 << hit.j));
  if (a.progress < goal) {
    // The transient streak comes from this chart only. Hold a completed
    // bonus even if the next pass misses before the fifth crystal.
    if (kind === 0 || kind === 4) a.progress = hit.caught ? a.progress + 1 : 0;
    else if (kind === 5) a.progress = hit.caught && fresh ? a.progress + 1 : 0;
    else if (hit.caught) {
      const offset = delta(o.ripples.at(-1).angle, o.turn) / ARC;
      if (kind === 2 && Math.abs(offset) <= .23) a.progress++;
      if (Math.abs(offset) >= .64) {
        if (kind === 1) a.progress++;
        if (kind === 3) {
          a.sides |= offset < 0 ? 1 : 2;
          a.progress = sum(a.sides);
        }
      }
    }
  }
  if (hit.caught) a.mask |= 1 << hit.j;
  if (!hit.full) return null;
  const gold = a.progress >= goal;
  const finished = a.sets++;
  if (gold) a.gold++;
  a.marks = (a.marks * 2 + Number(gold)) & 0xfff;
  a.mask = a.sides = a.progress = 0;
  return { finished, gold };
}
