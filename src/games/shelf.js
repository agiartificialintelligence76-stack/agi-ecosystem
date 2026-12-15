// AGI games' picker on agi1.app/games (2026-11-08, the owner: "on the /games page can you compact all the games so its easy to
// pick like they have to scroll down a lot if theres so many games … and there should be a preview of gameplay on every
// game"): every game as a compact tile with a looping gameplay preview, in the order the page shows them ("Featured"),
// what each one is in a few words, and the filters. Pure data (tests/page.test.js reads it in Node and checks games.html
// says the same).
import { GAMES } from './list.js';

// the filters above the tiles (a game can be in several): `all` shows every game
export const FILTERS = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'action', label: 'Action' },
  { id: 'puzzle', label: 'Puzzle' },
  { id: '3d', label: '3D' },
  { id: 'chill', label: 'Sim & idle' },
]);

// the sorts: Featured (this list's order), Newest (`added`), Most played and Top rated (our server's numbers)
export const SORTS = Object.freeze([
  { id: 'featured', label: 'Featured' },
  { id: 'new', label: 'Newest' },
  { id: 'played', label: 'Most played' },
  { id: 'rated', label: 'Top rated' },
]);

// Featured keeps TRENCHING SIMULATOR first, followed by the newest release.
// Only the latest release gets the New badge and filter.
export const SHELF = Object.freeze([
  { id: 'trenchingsimulator', genre: 'Trading sim', line: 'Six trading terminals, play money only', tags: ['chill'], added: '2026-10-20', badge: 'Play money' },
  { id: 'catburglar', genre: 'Stealth puzzle', line: 'Steal the fish, leap for the diamond', tags: ['new', 'puzzle'], added: '2026-12-15T21:05' },
  { id: 'bentoshift', genre: 'Kitchen arcade', line: 'Swap orders, serve triples, pour tea', tags: ['new', 'arcade'], added: '2026-12-15T21:04' },
  { id: 'skyhook', genre: 'Orbit arcade', line: 'Swing parcels through express gates', tags: ['new', 'arcade', 'action'], added: '2026-12-15T21:03' },
  { id: 'nightlight', genre: 'Light puzzle', line: 'Aim mirrors through moth gates to bloom', tags: ['new', 'puzzle'], added: '2026-12-15T21:02' },
  { id: 'twintide', genre: 'Koi duet', line: 'Catch pearl pairs and lantern shields', tags: ['new', 'arcade', 'action'], added: '2026-12-15T21:01' },
  { id: 'starfold', genre: 'Paper puzzle', line: 'Fold stars, free cranes, double your moves', tags: ['puzzle'], added: '2026-12-15' },
  { id: 'contextwindow', genre: 'Snake puzzle', line: 'Guide the koi through gates to copy tokens', tags: ['arcade', 'puzzle'], added: '2026-11-24T10:05' },
  { id: 'toomanytabs', genre: 'Tile match', line: 'Match triples with a tab-fetching pup', tags: ['puzzle'], added: '2026-11-24T10:04' },
  { id: 'scalinglaws', genre: 'Crowd runner', line: 'Pick gates for shields or triple crystals', tags: ['arcade', 'action'], added: '2026-11-24T10:03' },
  { id: 'webscraper', genre: 'Swallow arena', line: 'Swallow the city and catch its couriers', tags: ['action', 'arcade'], added: '2026-11-24T10:02' },
  { id: 'hotfix', genre: 'Combo puzzle', line: 'Route power and chain chips to beat bugs', tags: ['puzzle'], added: '2026-11-24T10:01' },
  { id: 'finalanswer', genre: 'Quiz show', line: 'Climb 15 rungs and brave the Spotlight', tags: ['puzzle'], added: '2026-11-23' },
  { id: 'goinglive', genre: 'Streamer sim', line: 'Cut videos, go live and grow your audience', tags: ['chill'], added: '2026-11-14T12:30' },
  { id: 'growthstock', genre: 'Stock farm', line: 'Plant stock crops and attract pollinators', tags: ['chill'], added: '2026-11-14' },
  { id: 'overthinking', genre: 'Lasso arcade', line: 'Loop thoughts under lanterns at midnight', tags: ['arcade', 'puzzle'], added: '2026-11-13' },
  { id: 'bubblesort', genre: 'Bubble shooter', line: 'Drop bubbles and charge the pearl ring', tags: ['puzzle', 'arcade'], added: '2026-11-09' },
  { id: 'realorai', genre: 'Photo quiz', line: 'Scan edges to spot the generated photo', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'airgap', genre: 'Air hockey', line: 'Bank shots off bumpers in air hockey', tags: ['arcade', 'action'], added: '2026-11-09' },
  { id: 'mergeagi', genre: 'Merge puzzle', line: 'Tip gravity to line up bigger merges', tags: ['puzzle'], added: '2026-11-08' },
  { id: 'packetloss', genre: 'Maze chase', line: 'Race relays through a neon maze', tags: ['arcade', 'action'], added: '2026-11-09' },
  { id: 'heartbeat', genre: 'Rhythm', line: 'Hit gold notes to light up the stage', tags: ['arcade'], added: '2026-11-08' },
  { id: 'cookies', genre: 'Physics puzzle', line: 'Freeze, fling and feed the bakery cat', tags: ['puzzle'], added: '2026-11-09' },
  { id: 'beattheagi', genre: 'Four in a row', line: 'Beat her ladder or solve tactical puzzles', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'autocomplete', genre: 'Word game', line: 'Swipe words between air mail stops', tags: ['puzzle'], added: '2026-11-09' },
  { id: 'lastmodel', genre: 'Survival', line: 'Capture relay pads and survive the swarm', tags: ['action'], added: '2026-11-08' },
  { id: 'overclock', genre: 'Pinball', line: 'Light three bumpers for a magnetic save', tags: ['arcade', 'action'], added: '2026-11-08T10:00' },
  { id: 'rideemagi', genre: 'Runner', line: 'Deliver rooftop mail by jumping and ducking', tags: ['arcade'], added: '2026-10-19' },
  { id: 'notarobot', genre: 'Microgames', line: 'Beat human checks at Turbo speed', tags: ['arcade', 'action'], added: '2026-11-08T10:00' },
  { id: 'blockchain', genre: 'Block puzzle', line: 'Fit blocks and light both power sockets', tags: ['puzzle'], added: '2026-11-08' },
  { id: 'gradient', genre: '3D mini golf', line: 'Use a crystal to brake your golf ball', tags: ['arcade', '3d'], added: '2026-11-08T10:00' },
  { id: 'robotaxi', genre: 'Racing', line: 'Race through neon gates to boost', tags: ['arcade', 'action'], added: '2026-11-08' },
  { id: 'alignment', genre: 'Swipe story', line: 'Seal a meter and face the consequences', tags: ['chill'], added: '2026-11-08T10:00' },
  { id: 'vladrunner2049', genre: "Beat 'em up", line: 'Dodge and chain Echo Strikes with Vlad', tags: ['action'], added: '2026-10-23' },
  { id: 'guardrails', genre: 'Tower defense', line: 'Link towers into circuits for extra power', tags: ['action'], added: '2026-11-08T10:00' },
  { id: 'stacked', genre: 'Stacker', line: 'Stack floors and build skybridges', tags: ['arcade', '3d'], added: '2026-11-08' },
  { id: 'synapse', genre: 'Link puzzle', line: 'Link neurons in a gold flower sequence', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'scamslayer', genre: 'Slicer', line: 'Follow glowing arrows to slice scams', tags: ['arcade', 'action'], added: '2026-11-08' },
  { id: 'hallucination', genre: 'Spot the diff', line: 'Spot differences along a golden trail', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'skybreak', genre: '3D climb', line: 'Leap and glide from the city to the Moon', tags: ['arcade', '3d'], added: '2026-10-31' },
  { id: 'epochs', genre: 'Echo puzzle', line: 'Solve echo puzzles and collect hourglasses', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'jaywalk', genre: 'Hopper', line: 'Deliver parcels across busy streets', tags: ['arcade', '3d'], added: '2026-11-08' },
  { id: 'jailbreak', genre: 'Brick breaker', line: 'Warp the ball to burn through bricks', tags: ['arcade'], added: '2026-11-08' },
  { id: 'singularity', genre: 'Idle', line: 'Sync comet laps to grow her mind', tags: ['chill'], added: '2026-11-08' },
].map((g) => Object.freeze({ ...g, name: GAMES[g.id]?.name, path: GAMES[g.id]?.path, tags: Object.freeze(g.tags) })));

// each game's preview on its tile: a short muted loop of the game playing itself (its `?demo`, recorded by
// tools/games/capture-previews.mjs) and a still from it, both in public/images/games/
export const previewOf = (id) => ({ video: `/images/games/${id}.mp4`, poster: `/images/games/${id}.webp` });

// the tiles in a sort's order: Featured is SHELF's; Newest by `added` (then Featured); Most played and Top rated by our
// server's numbers (`stats`: { [id]: { plays, ratings, average } }; a game without them keeps its Featured place after
// those with them)
export function sortShelf(sort, stats = {}) {
  const rank = new Map(SHELF.map((g, i) => [g.id, i]));
  const by = (key) => (a, b) => key(b) - key(a) || rank.get(a.id) - rank.get(b.id);
  const list = [...SHELF];
  if (sort === 'new') return list.sort((a, b) => b.added.localeCompare(a.added) || rank.get(a.id) - rank.get(b.id));
  if (sort === 'played') return list.sort(by((g) => (Number.isSafeInteger(stats[g.id]?.plays) ? stats[g.id].plays : -1)));
  if (sort === 'rated') {
    return list.sort(by((g) => {
      const s = stats[g.id];
      return s && s.ratings > 0 && Number.isFinite(s.average) ? s.average + Math.min(s.ratings, 1000) / 1e6 : -1;
    }));
  }
  return list;
}
// the game picker in the ratings (2026-11-08, the owner's "One game + picker"): best rated first (the higher average, then
// more ratings), then the games nobody has rated yet, the most played first; ties keep the Featured order
export function pickOrder(stats = {}) {
  const rank = new Map(SHELF.map((g, i) => [g.id, i]));
  const rated = (id) => {
    const s = stats[id];
    return s && Number.isSafeInteger(s.ratings) && s.ratings > 0 && Number.isFinite(s.average) ? s : null;
  };
  const plays = (id) => (Number.isSafeInteger(stats[id]?.plays) && stats[id].plays >= 0 ? stats[id].plays : -1);
  return [...SHELF].sort((a, b) => {
    const ra = rated(a.id), rb = rated(b.id);
    if (ra && rb) return rb.average - ra.average || rb.ratings - ra.ratings || plays(b.id) - plays(a.id) || rank.get(a.id) - rank.get(b.id);
    if (ra || rb) return ra ? -1 : 1;
    return plays(b.id) - plays(a.id) || rank.get(a.id) - rank.get(b.id);
  });
}
export const inFilter = (game, filter) => filter === 'all' || game.tags.includes(filter);
export const countIn = (filter) => SHELF.filter((g) => inFilter(g, filter)).length;
