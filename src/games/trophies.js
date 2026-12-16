// A constellation is a route, never a gate. One star per game on this device.
// Individual keys keep two games finishing in different tabs from losing a star.
import { gameStore } from './kit/store.js';
import { DEMO, QUERY } from './kit/env.js';

const ORIGINAL_GOALS = Object.freeze({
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

// A shared collection star can be earned by either route. Show the goal for the active rules.
export const GOALS = QUERY.has('classic') ? ORIGINAL_GOALS : Object.freeze({
  ...ORIGINAL_GOALS,
  webscraper: 'Wrap three gold cells in one run',
  scalinglaws: 'Smash three sentries in a single run',
  scamslayer: 'Chain three scams in one dash',
  jailbreak: 'Free three birds in one level',
  packetloss: 'Deliver two cars to each of the four flags',
  lastmodel: 'Link three different colors before your wings fade',
  synapse: 'Tune a board at par without a hint or undo',
  robotaxi: 'Get 3 passengers to the train in one shift',
  stacked: 'Anchor your first skybridge on the fifth floor',
  jaywalk: 'Lead a duckling to the first striped gate',
  airgap: 'Score with a charged puck or break all three blocks',
  overclock: 'Defeat the first pinball boss',
  goinglive: 'Earn seven stars in one three-shot reel',
  singularity: 'Light all five crystals with your magnetic arc',
  overthinking: 'Gather 3 thoughts with a single hit',
  hallucination: 'Place 3 prints in a row without a mistake',
  toomanytabs: 'Send 3 parcels in one combo',
  contextwindow: 'Open 3 lotus blooms in one swim',
  bentoshift: 'Link three lunches in one combo',
  skybreak: QUERY.has('dragon') ? 'Land three perfect dragon leaps in a row' : 'Bring three hatchlings home in a rally',
  vladrunner2049: QUERY.has('mixtape') ? 'Punch a returning cassette back on gold' : 'Fill the Energy gauge and tag in your partner',
  rideemagi: QUERY.has('koi') ? 'Chain three cat bells to call High Tide' : 'Make three deliveries in a row',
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
