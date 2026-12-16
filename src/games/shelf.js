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
  { id: 'bassriot', genre: 'Rhythm brawler', line: 'Punch, parry and spin to the beat', tags: ['new', 'arcade', 'action', '3d'], added: '2026-12-16T22:00' },
  { id: 'scatter', genre: 'Slot simulator', line: 'Flip gold cards and climb to 20×', tags: ['arcade', 'chill'], added: '2026-12-16' },
  { id: 'catburglar', genre: 'Stealth puzzle', edition: 'Inside Job', line: 'Sneak two cats out in opposite directions', classic: 'Stealth puzzle Steal the fish, leap for the diamond', tags: ['puzzle'], added: '2026-12-15T21:05' },
  { id: 'bentoshift', genre: 'Kitchen arcade', edition: 'Sushi Dominoes', line: 'Chain three lunches on the last train', classic: 'Kitchen arcade Swap orders, serve triples, pour tea', tags: ['arcade'], added: '2026-12-15T21:04' },
  { id: 'skyhook', genre: 'Space courier', edition: 'Whiplash', line: 'Hook twice to deliver mail through gravity', classic: 'Orbit arcade Swing parcels through express gates', tags: ['arcade', 'action'], added: '2026-12-15T21:03' },
  { id: 'nightlight', genre: 'Path puzzle', edition: 'Firefly Thread', line: 'Draw one trail through every moonflower', classic: 'Light puzzle Aim mirrors through moth gates to bloom', tags: ['puzzle'], added: '2026-12-15T21:02' },
  { id: 'twintide', genre: 'Koi duet', edition: 'Koi Waltz', line: 'Turn two koi to catch the sun and moon', classic: 'Koi duet Catch pearl pairs and lantern shields', tags: ['arcade', 'action'], added: '2026-12-15T21:01' },
  { id: 'starfold', genre: 'Paper puzzle', edition: 'Supernova', line: 'Fold paper stars into a single sun', classic: 'Paper puzzle Fold stars, free cranes, double your moves', tags: ['puzzle'], added: '2026-12-15' },
  { id: 'contextwindow', genre: 'Koi puzzle', edition: 'The Ink River', line: 'Paint a koi path and flip your tail', classic: 'Snake puzzle Guide the koi through gates to copy tokens', tags: ['arcade', 'puzzle'], added: '2026-11-24T10:05' },
  { id: 'toomanytabs', genre: 'Tile sorting', edition: 'Puppy Post', line: 'Pack her tabs into three-stamp parcels', classic: 'Tile match Match triples with a tab-fetching pup', tags: ['puzzle'], added: '2026-11-24T10:04' },
  { id: 'scalinglaws', genre: 'Crowd runner', edition: 'Titan Relay', line: 'Fuse into a titan. Smash the sentries.', classic: 'Crowd runner Pick gates for shields or triple crystals', tags: ['arcade', 'action'], added: '2026-11-24T10:03' },
  { id: 'webscraper', genre: 'Web spinning', edition: 'Orb Weaver', line: 'Spin webs around gold cells to steal blocks', classic: 'Swallow arena Swallow the city and catch its couriers', tags: ['action', 'arcade'], added: '2026-11-24T10:02' },
  { id: 'hotfix', genre: 'Combo puzzle', edition: 'Tape Drive', line: 'Slide whole rows to compile a combo', classic: 'Combo puzzle Route power and chain chips to beat bugs', tags: ['puzzle'], added: '2026-11-24T10:01' },
  { id: 'finalanswer', genre: 'Deduction', edition: 'Bluff Show', line: 'Two guests know. Expose the liar.', classic: 'Quiz show Climb 15 rungs and brave the Spotlight', tags: ['puzzle'], added: '2026-11-23' },
  { id: 'goinglive', genre: 'Streamer sim', edition: 'Three Takes', line: 'Frame a duet and cut a three-shot reel', classic: 'Streamer sim Cut videos, go live and grow your audience', tags: ['chill'], added: '2026-11-14T12:30' },
  { id: 'growthstock', genre: 'Bee farm', edition: 'Pollen Express', line: 'Draw a bee route to run a growing farm', classic: 'Stock farm Plant stock crops and attract pollinators', tags: ['chill'], added: '2026-11-14' },
  { id: 'overthinking', genre: 'Billiards', edition: 'Moon Billiards', line: 'Bank a sleepy moon through her thoughts', classic: 'Lasso arcade Loop thoughts under lanterns at midnight', tags: ['arcade', 'puzzle'], added: '2026-11-13' },
  { id: 'bubblesort', genre: 'Bubble shooter', edition: 'Squid Squad', line: 'Move your squid and rescue her hatchlings', classic: 'Bubble shooter Drop bubbles and charge the pearl ring', tags: ['puzzle', 'arcade'], added: '2026-11-09' },
  { id: 'realorai', genre: 'Photo quiz', edition: 'Splice Room', line: 'Restore the torn photo. Then call it.', classic: 'Photo quiz Scan edges to spot the generated photo', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'airgap', genre: 'Air hockey', edition: 'Icebreakers', line: 'Catch, charge and shatter the ice wall', classic: 'Air hockey Bank shots off bumpers in air hockey', tags: ['arcade', 'action'], added: '2026-11-09' },
  { id: 'mergeagi', genre: 'Merge puzzle', edition: 'Binary Stars', line: 'Pin twin orbs for a double ignition', classic: 'Merge puzzle Tip gravity to line up bigger merges', tags: ['puzzle'], added: '2026-11-08' },
  { id: 'packetloss', genre: 'Maze chase', edition: 'Midnight Mail', line: 'Run the mail train past four gremlins', classic: 'Maze chase Race relays through a neon maze', tags: ['arcade', 'action'], added: '2026-11-09' },
  { id: 'heartbeat', genre: 'Rhythm', edition: 'Crossfade', line: 'Slide between records to remix her songs', classic: 'Rhythm Hit gold notes to light up the stage', tags: ['arcade'], added: '2026-11-08' },
  { id: 'cookies', genre: 'Physics puzzle', edition: 'Sugar Spring', line: 'Draw icing to bounce a cookie to her cat', classic: 'Physics puzzle Freeze, fling and feed the bakery cat', tags: ['puzzle'], added: '2026-11-09' },
  { id: 'beattheagi', genre: 'Four in a row', edition: 'Slipstream', line: 'Roll the row and make four after it falls', classic: 'Four in a row Beat her ladder or solve tactical puzzles', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'autocomplete', genre: 'Word game', edition: 'Ink Wars', line: 'Spell a path across enemy territory', classic: 'Word game Swipe words between air mail stops', tags: ['puzzle'], added: '2026-11-09' },
  { id: 'lastmodel', genre: 'Survival', edition: 'Ghost Choir', line: 'Steal bot bodies to build a ghost choir', classic: 'Survival Capture relay pads and survive the swarm', tags: ['action'], added: '2026-11-08' },
  { id: 'overclock', genre: 'Pinball', edition: 'Bug Hunt', line: 'Flip, parry and beat three pinball bosses', classic: 'Pinball Light three bumpers for a magnetic save', tags: ['arcade', 'action'], added: '2026-11-08T10:00' },
  { id: 'rideemagi', genre: 'Rooftop mail', edition: 'Airmail Express', line: 'Dive onto awnings to deliver the mail', classic: 'Runner Deliver rooftop mail by jumping and ducking', tags: ['arcade'], added: '2026-10-19' },
  { id: 'notarobot', genre: 'Microgames', edition: 'Split Shift', line: 'Juggle two live checks at once', classic: 'Microgames Beat human checks at Turbo speed', tags: ['arcade', 'action'], added: '2026-11-08T10:00' },
  { id: 'blockchain', genre: 'Block puzzle', edition: 'Deep Core', line: 'Turn blocks and mine falling crystals', classic: 'Block puzzle Fit blocks and light both power sockets', tags: ['puzzle'], added: '2026-11-08' },
  { id: 'gradient', genre: '3D marble', edition: 'Bloom Drive', line: 'Steer a marble and pollinate both flowers', classic: '3D mini golf Use a crystal to brake your golf ball', tags: ['arcade', '3d'], added: '2026-11-08T10:00' },
  { id: 'robotaxi', genre: 'Racing', edition: 'Last Train', line: 'Brake for fares and beat the last train', classic: 'Racing Race through neon gates to boost', tags: ['arcade', 'action'], added: '2026-11-08' },
  { id: 'alignment', genre: 'Swipe story', edition: 'House Rules', line: 'Build a council and outlive its demands', classic: 'Swipe story Seal a meter and face the consequences', tags: ['chill'], added: '2026-11-08T10:00' },
  { id: 'vladrunner2049', genre: 'Beat \'em up', edition: 'Last Train to the Spire', line: 'Time your strikes on a runaway train', classic: 'Beat \'em up Dodge and chain Echo Strikes with Vlad', tags: ['action'], added: '2026-10-23' },
  { id: 'guardrails', genre: 'Tower defense', edition: 'Night Watch', line: 'Swoop through the shadows with Kernel', classic: 'Tower defense Link towers into circuits for extra power', tags: ['action'], added: '2026-11-08T10:00' },
  { id: 'stacked', genre: 'Stacker', edition: 'Sky Crane', line: 'Brake the swing and balance a skyline', classic: 'Stacker Stack floors and build skybridges', tags: ['arcade', '3d'], added: '2026-11-08' },
  { id: 'synapse', genre: 'Pipe puzzle', edition: 'Clockwork Choir', line: 'Turn gears to tune a clockwork organ', classic: 'Link puzzle Link neurons in a gold flower sequence', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'scamslayer', genre: 'Slicer', edition: 'Foxfire', line: 'Draw a route for a nine-tailed fox', classic: 'Slicer Follow glowing arrows to slice scams', tags: ['arcade', 'action'], added: '2026-11-08' },
  { id: 'hallucination', genre: 'Photo collage', edition: 'The Missing Prints', line: 'Drag torn photos back into the scene', classic: 'Spot the diff Spot differences along a golden trail', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'skybreak', genre: '3D flight', edition: 'Tailwind', line: 'Ride a dragon and lead hatchlings home', classic: 'Dragon Line 3D climb Leap and glide from the city to the Moon', tags: ['arcade', '3d'], added: '2026-10-31' },
  { id: 'epochs', genre: 'Echo puzzle', edition: 'Time Splice', line: 'Trade places with your past self', classic: 'Echo puzzle Solve echo puzzles and collect hourglasses', tags: ['puzzle'], added: '2026-11-08T10:00' },
  { id: 'jaywalk', genre: 'Hopper', edition: 'Duck Crossing', line: 'Lead a flock and whistle for safe passage', classic: 'Hopper Deliver parcels across busy streets', tags: ['arcade', '3d'], added: '2026-11-08' },
  { id: 'jailbreak', genre: 'Brick breaker', edition: 'Jailbirds', line: 'Aim a midair dash to free the flock', classic: 'Brick breaker Warp the ball to burn through bricks', tags: ['arcade'], added: '2026-11-08' },
  { id: 'singularity', genre: 'Orbital arcade', edition: 'Comet Keeper', line: 'Catch comets and raise a star kitten', classic: 'Idle Sync comet laps to grow her mind', tags: ['chill'], added: '2026-11-08' },
].map((g) => Object.freeze({ ...g, name: GAMES[g.id]?.name, path: GAMES[g.id]?.path, tags: Object.freeze(g.tags) })));

// each game's preview on its tile: a short muted loop of the game playing itself (its `?demo`, recorded by
// tools/games/capture-previews.mjs) and a still or illustrated cover, both in public/images/games/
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
