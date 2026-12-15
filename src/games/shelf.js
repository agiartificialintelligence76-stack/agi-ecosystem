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
  { id: 'catburglar', genre: 'Trick shots', line: 'Bank feline leaps through museum jewels', tags: ['new', 'puzzle', 'arcade'], added: '2026-12-15T21:05',
    classic: 'Stealth puzzle Steal the fish, leap for the diamond' },
  { id: 'bentoshift', genre: 'Packing puzzle', line: 'Turn sushi and pack perfect picnic boxes', tags: ['new', 'puzzle', 'chill'], added: '2026-12-15T21:04',
    classic: 'Kitchen arcade Swap orders, serve triples, pour tea' },
  { id: 'skyhook', genre: 'Sky crane', line: 'Sling parcels from a drifting airship', tags: ['new', 'arcade', 'action'], added: '2026-12-15T21:03',
    classic: 'Orbit arcade Swing parcels through express gates' },
  { id: 'nightlight', genre: 'Swarm garden', line: 'Lead fireflies to bloom sleeping gardens', tags: ['new', 'arcade', 'chill'], added: '2026-12-15T21:02',
    classic: 'Light puzzle Aim mirrors through moth gates to bloom' },
  { id: 'twintide', genre: 'Tide puzzle', line: 'Slide two koi home on opposing currents', tags: ['new', 'puzzle', 'chill'], added: '2026-12-15T21:01',
    classic: 'Koi duet Catch pearl pairs and lantern shields' },
  { id: 'starfold', genre: 'Origami', line: 'Fly the crane to draw creases of light', tags: ['puzzle'], added: '2026-12-15',
    classic: 'Paper puzzle Fold stars, free cranes, double your moves' },
  { id: 'contextwindow', genre: 'Code puzzle', line: 'Program a koi with a tiny looping memory', tags: ['puzzle', 'chill'], added: '2026-11-24T10:05',
    classic: 'Snake puzzle Guide the koi through gates to copy tokens' },
  { id: 'toomanytabs', genre: 'Multitasking', line: 'Juggle four windows on a melting laptop', tags: ['arcade', 'chill'], added: '2026-11-24T10:04',
    classic: 'Tile match Match triples with a tab-fetching pup' },
  { id: 'scalinglaws', genre: 'Chain reaction', line: 'Time a pulse to ignite an entire galaxy', tags: ['arcade', 'puzzle'], added: '2026-11-24T10:03',
    classic: 'Crowd runner Pick gates for shields or triple crystals' },
  { id: 'webscraper', genre: 'Swing climb', line: 'Zip up a skyscraper on threads of silk', tags: ['action', 'arcade'], added: '2026-11-24T10:02',
    classic: 'Swallow arena Swallow the city and catch its couriers' },
  { id: 'hotfix', genre: 'Orbit defense', line: 'Spin a firewall and purge incoming bugs', tags: ['action', 'arcade'], added: '2026-11-24T10:01',
    classic: 'Combo puzzle Route power and chain chips to beat bugs' },
  { id: 'finalanswer', genre: 'Trivia RPG', line: 'Cast spells by banishing wrong answers', tags: ['puzzle'], added: '2026-11-23',
    classic: 'Quiz show Climb 15 rungs and brave the Spotlight' },
  { id: 'goinglive', genre: 'Camera arcade', line: 'Frame live clips before chat moves on', tags: ['arcade', 'action'], added: '2026-11-14T12:30',
    classic: 'Streamer sim Cut videos, go live and grow your audience' },
  { id: 'growthstock', genre: 'Route puzzle', line: 'Route one bee through 26 stock crops', tags: ['puzzle', 'chill'], added: '2026-11-14',
    classic: 'Stock farm Plant stock crops and attract pollinators' },
  { id: 'overthinking', genre: 'Balance puzzle', line: 'Balance sleepy thoughts on a moon mobile', tags: ['puzzle', 'chill'], added: '2026-11-13',
    classic: 'Lasso arcade Loop thoughts under lanterns at midnight' },
  { id: 'bubblesort', genre: 'Fluid puzzle', line: 'Bend two tides to sort rising pearls', tags: ['arcade', 'puzzle'], added: '2026-11-09',
    classic: 'Bubble shooter Drop bubbles and charge the pearl ring' },
  { id: 'realorai', genre: 'Forensics', line: 'Find and erase AI edits in real photos', tags: ['puzzle'], added: '2026-11-08T10:00',
    classic: 'Photo quiz Scan edges to spot the generated photo' },
  { id: 'airgap', genre: 'Magnet curling', line: 'Curl magnets and steal the scoring rings', tags: ['arcade', 'puzzle'], added: '2026-11-09',
    classic: 'Air hockey Bank shots off bumpers in air hockey' },
  { id: 'mergeagi', genre: 'Gene puzzle', line: 'Splice growing chains to hatch a mind', tags: ['puzzle'], added: '2026-11-08',
    classic: 'Merge puzzle Tip gravity to line up bigger merges' },
  { id: 'packetloss', genre: 'Switchboard', line: 'Rewire the mail as it races down the line', tags: ['puzzle', 'arcade'], added: '2026-11-09',
    classic: 'Maze chase Race relays through a neon maze' },
  { id: 'heartbeat', genre: 'Music puzzle', line: 'Turn linked records to remix a heartbeat', tags: ['puzzle', 'chill'], added: '2026-11-08',
    classic: 'Rhythm Hit gold notes to light up the stage' },
  { id: 'cookies', genre: 'Packing puzzle', line: 'Stamp a whole tray from one sheet of dough', tags: ['puzzle', 'chill'], added: '2026-11-09',
    classic: 'Physics puzzle Freeze, fling and feed the bakery cat' },
  { id: 'beattheagi', genre: 'Mind games', line: 'Read her tell and counter in three lanes', tags: ['puzzle', 'action'], added: '2026-11-08T10:00',
    classic: 'Four in a row Beat her ladder or solve tactical puzzles' },
  { id: 'autocomplete', genre: 'Word chains', line: 'Repair a telegram from both ends', tags: ['puzzle', 'chill'], added: '2026-11-09',
    classic: 'Word game Swipe words between air mail stops' },
  { id: 'lastmodel', genre: 'Tactics', line: 'Hijack bots to turn their attacks around', tags: ['action', 'puzzle'], added: '2026-11-08',
    classic: 'Survival Capture relay pads and survive the swarm' },
  { id: 'overclock', genre: 'Hill race', line: 'Drive a steam train on the edge of meltdown', tags: ['arcade', 'action'], added: '2026-11-08T10:00',
    classic: 'Pinball Light three bumpers for a magnetic save' },
  { id: 'rideemagi', genre: 'Aerial stunts', line: 'Aim a mooncat leap and pounce on kites', tags: ['arcade', 'action'], added: '2026-10-19',
    classic: 'Runner Deliver rooftop mail by jumping and ducking' },
  { id: 'notarobot', genre: 'Stealth', line: 'Change disguises to slip past scanners', tags: ['action', 'arcade'], added: '2026-11-08T10:00',
    classic: 'Microgames Beat human checks at Turbo speed' },
  { id: 'blockchain', genre: 'Orbital arcade', line: 'Reel in the chain and break the locks', tags: ['arcade', 'action'], added: '2026-11-08',
    classic: 'Block puzzle Fit blocks and light both power sockets' },
  { id: 'gradient', genre: '3D snowboard', line: 'Carve the ridge and land aerial spins', tags: ['3d', 'action', 'arcade'], added: '2026-11-08T10:00',
    classic: '3D mini golf Use a crystal to brake your golf ball' },
  { id: 'robotaxi', genre: 'Driving', line: 'Drift city blocks and park for fares', tags: ['arcade', 'action'], added: '2026-11-08',
    classic: 'Racing Race through neon gates to boost' },
  { id: 'alignment', genre: 'Story puzzle', line: 'Swap seats to pass an AI bill of rights', tags: ['puzzle', 'chill'], added: '2026-11-08T10:00',
    classic: 'Swipe story Seal a meter and face the consequences' },
  { id: 'vladrunner2049', genre: 'Tag tactics', line: 'Script a tag team combo, beat three bosses', tags: ['action', 'puzzle'], added: '2026-10-23',
    classic: 'Beat \'em up Dodge and chain Echo Strikes with Vlad' },
  { id: 'guardrails', genre: 'Ricochet', line: 'Draw wards to bounce back the gremlins', tags: ['action', 'arcade'], added: '2026-11-08T10:00',
    classic: 'Tower defense Link towers into circuits for extra power' },
  { id: 'stacked', genre: 'Logistics', line: 'Dig out cargo and load the midnight ship', tags: ['puzzle', 'chill'], added: '2026-11-08',
    classic: 'Stacker Stack floors and build skybridges' },
  { id: 'synapse', genre: 'Musical memory', line: 'Play back melodies on migrating neurons', tags: ['puzzle', 'chill'], added: '2026-11-08T10:00',
    classic: 'Link puzzle Link neurons in a gold flower sequence' },
  { id: 'scamslayer', genre: 'Tracking', line: 'Track hidden fakes at a masked ball', tags: ['arcade', 'action'], added: '2026-11-08',
    classic: 'Slicer Follow glowing arrows to slice scams' },
  { id: 'hallucination', genre: 'Deduction', line: 'Cross-examine dreams to expose the liars', tags: ['puzzle', 'chill'], added: '2026-11-08T10:00',
    classic: 'Spot the diff Spot differences along a golden trail' },
  { id: 'skybreak', genre: '3D freefall', line: 'Dive through the spinning sky city', tags: ['action', 'arcade', '3d'], added: '2026-10-31',
    classic: '3D climb Leap and glide from the city to the Moon' },
  { id: 'epochs', genre: 'Time travel', line: 'Scrub time to land on drifting islands', tags: ['arcade', 'puzzle'], added: '2026-11-08T10:00',
    classic: 'Echo puzzle Solve echo puzzles and collect hourglasses' },
  { id: 'jaywalk', genre: 'Street arcade', line: 'Paint crosswalks and stop rainy traffic', tags: ['action', 'arcade'], added: '2026-11-08',
    classic: 'Hopper Deliver parcels across busy streets' },
  { id: 'jailbreak', genre: 'Platformer', line: 'Flip gravity to escape a floating prison', tags: ['action', 'arcade'], added: '2026-11-08',
    classic: 'Brick breaker Warp the ball to burn through bricks' },
  { id: 'singularity', genre: 'Gravity arcade', line: 'Bend starlight into a newborn mind', tags: ['arcade', 'action'], added: '2026-11-08',
    classic: 'Idle Sync comet laps to grow her mind' },
].map((g) => Object.freeze({ ...g, name: GAMES[g.id]?.name, path: GAMES[g.id]?.path, tags: Object.freeze(g.tags) })));

// each game's preview on its tile: a short muted loop of the game playing itself (its `?demo`, recorded by
// tools/games/capture-reworks.mjs for the new editions) and a still from it, both in public/images/games/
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
