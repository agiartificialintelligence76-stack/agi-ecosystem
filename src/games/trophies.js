// A constellation is a route, never a gate. One star per game on this device.
// Individual keys keep two games finishing in different tabs from losing a star.
import { gameStore } from './kit/store.js';
import { DEMO, QUERY } from './kit/env.js';

const CLASSIC = Object.freeze({
  rideemagi: 'Catch a winged letter and duck at a mailbox',
  skybreak: 'Glide through a sky gate',
  vladrunner2049: 'Land an Echo Strike with Dodge then Heavy',
  mergeagi: 'Trigger a 3-step chain',
  blockchain: 'Clear two lines at once',
  epochs: 'Solve a level using an echo',
  synapse: 'Fill a board in one move per pair',
  bubblesort: 'Drop five bubbles in one shot',
  cookies: 'Feed the cat with all three pixels',
  autocomplete: 'Surprise AGI-1 with a longer word',
  beattheagi: 'Win a ladder match',
  hotfix: 'Chain 4 combos in one turn',
  toomanytabs: 'Chain 3 triples before the timer fades',
  starfold: 'Clear 3 skies at par in one run',
  catburglar: 'Escape a room with the diamond',
  bentoshift: 'Serve a triple',
  skyhook: 'Land 3 gold deliveries in a row',
  nightlight: 'Solve 3 gardens at par without hints',
  twintide: 'Catch 10 pearl pairs in a row',
  heartbeat: 'Perfect 3 of 4 gold stars in one set',
  scamslayer: 'Follow 3 gold slash arrows',
  lastmodel: 'Capture a relay pad',
  jailbreak: 'Thread the warp gate twice',
  stacked: 'Complete a skybridge',
  jaywalk: 'Deliver a parcel',
  robotaxi: 'Pass 3 neon gates in one run',
  overclock: 'Light all 3 satellite bumpers',
  goinglive: 'Land a perfect video cut',
  notarobot: 'Pass a Turbo check',
  finalanswer: 'Win a Spotlight question',
  hallucination: 'Chain three gold-trail finds',
  realorai: 'Use edge scan and beat AGI-1 on a photo',
  alignment: 'Survive a sealed meter’s echo',
  singularity: 'Sync three consecutive pulses',
  growthstock: 'Harvest a bee-pollinated crop',
  gradient: 'Finish a hole under par',
  guardrails: 'Link three towers in one circuit',
  airgap: 'Score off a bumper',
  packetloss: 'Complete a relay before time runs out',
  overthinking: 'Catch three thoughts in one loop',
  contextwindow: 'Commit four or more matching tokens',
  scalinglaws: 'Triple a crystal with a gold pad',
  webscraper: 'Catch two couriers in one round',
});

export const GOALS = QUERY.has('classic') ? CLASSIC : Object.freeze({
  catburglar: 'Clear 4 vaults in one heist',
  bentoshift: 'Finish two picnic boxes without a hint',
  skyhook: 'Land 3 bullseyes on one flight',
  nightlight: 'Clear a garden with owls without a scare',
  twintide: 'Solve two pools at par without a hint',
  starfold: 'Finish three skies at par in one flight',
  contextwindow: 'Collect the lotuses in six ponds',
  toomanytabs: 'Finish 10 jobs before the first timeout',
  scalinglaws: 'Light ten worlds with a single pulse',
  webscraper: 'Scrape 500 metres in one climb',
  hotfix: 'Deflect 12 bugs without a breach',
  finalanswer: 'Defeat two challengers',
  goinglive: 'Film four perfect close-ups',
  growthstock: 'Harvest 20 crops with no wild flights',
  overthinking: 'Balance five mobiles before sunrise',
  bubblesort: 'Match 10 pearls in a row',
  realorai: 'Remove 5 edits without using Compare',
  airgap: 'Win an end by at least five points',
  mergeagi: 'Fuse 4 cells in a single swipe',
  packetloss: 'Deliver eight letters without a loss',
  heartbeat: 'Release four records in one set',
  cookies: 'Bake a full tray with no scraps',
  beattheagi: 'Reflect a hit with Mirror',
  autocomplete: 'Send four perfect telegrams in a row',
  lastmodel: 'Hijack and erase three bots in a turn',
  overclock: 'Charge three depots at redline in one trip',
  rideemagi: 'Pounce onto three kites in a row',
  notarobot: 'Clear the second floor without a strike',
  blockchain: 'Break 8 locks without hitting a red spike',
  gradient: 'Land a double spin on the powder course',
  robotaxi: 'Deliver three passengers without a scrape',
  alignment: 'Pass a motion with all six votes',
  vladrunner2049: 'Knock out Furnace with both partners standing',
  guardrails: 'Deflect 12 gremlins in one night',
  stacked: 'Ship five crates in a row without a shuffle',
  synapse: 'Finish the first reversed melody',
  scamslayer: 'Catch three crews without a scan',
  hallucination: 'Solve four cases without a wrong verdict',
  skybreak: 'Hit four gold cores in one dive',
  epochs: 'Land 3 jumps dead centre',
  jaywalk: 'Pick up six stars on successful crossings',
  jailbreak: 'Clear two blocks without losing a shield',
  singularity: 'Feed 5 stars without taking damage',
});

const save = game => gameStore('star:' + game);
const known = game => typeof game === 'string' && Object.hasOwn(GOALS, game);
export const earned = game => known(game) && save(game).read().lit === true;
export const litGames = () => Object.keys(GOALS).filter(earned);

// Called from gameplay, never from the deterministic simulation. A continuous
// condition (e.g. reaching a streak) only needs to touch storage on its first hit.
const seen = new Set();
export function award(game) {
  if (DEMO || QUERY.has('qa') || !known(game) || seen.has(game)) return false;
  // Some cabinets run their physics under the title as an attract loop.
  if (typeof document !== 'undefined') {
    const state = document.getElementById('ak-root')?.dataset.akState;
    if (state === 'title' || state === 'boot') return false;
  }
  seen.add(game);
  if (earned(game)) return false;
  save(game).write({ lit: true });
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('arcade:star', { detail: game }));
  }
  return true;
}
