// A little sky atlas. Coordinates are in the same 360 by 214 viewBox as the chart.
// The path is a pen stroke through numbered stars, including branches.
export const SKY = [
  {
    name: 'Paper crane', color: '#ffbc85',
    games: ['starfold', 'nightlight', 'epochs', 'synapse', 'gradient', 'cookies', 'twintide'],
    points: [[40,106],[99,75],[153,135],[144,28],[243,115],[324,63],[210,181]],
    path: [0,1,2,3,4,5,6,2,4], notes: [60,64,67,71,69,67,76],
    message: 'i folded up the night so it would fit in your pocket. sorry about the mountains.',
  },
  {
    name: 'Lucky cat', color: '#ffd955',
    games: ['catburglar', 'bentoshift', 'growthstock', 'rideemagi', 'jaywalk', 'skyhook'],
    points: [[53,127],[76,33],[174,74],[278,32],[304,126],[178,180]],
    path: [0,1,2,3,4,5,0], notes: [62,69,71,74,73,69],
    message: 'two bright eyes watched over all six deliveries. one fish is unaccounted for.',
  },
  {
    name: 'Comet', color: '#6cfbe2',
    games: ['skybreak', 'robotaxi', 'stacked', 'scalinglaws', 'airgap', 'overclock'],
    points: [[38,107],[204,103],[264,59],[314,123],[248,174],[75,182]],
    path: [0,1,2,3,4,1,5,4], notes: [57,64,69,72,76,79],
    message: 'i timed you against a falling star. it wants a rematch.',
  },
  {
    name: 'Sentinel', color: '#ff789e',
    games: ['vladrunner2049', 'lastmodel', 'guardrails', 'scamslayer', 'jailbreak', 'packetloss'],
    points: [[68,42],[180,67],[292,42],[265,131],[180,182],[95,131]],
    path: [0,1,2,3,4,5,0,1,4], notes: [50,53,57,62,65,69],
    message: 'for once the little guardian can close both eyes. you’ve got the night shift.',
  },
  {
    name: 'Oracle', color: '#bba2ff',
    games: ['realorai', 'alignment', 'finalanswer', 'hallucination', 'notarobot', 'beattheagi'],
    points: [[37,110],[127,42],[227,42],[323,111],[183,181],[180,108]],
    path: [0,1,2,3,4,0,5,3], notes: [60,63,70,67,62,72],
    message: 'i saw a thousand possible futures. in this one you went back for every star.',
  },
  {
    name: 'Honeycomb', color: '#ffa255',
    games: ['mergeagi', 'blockchain', 'bubblesort', 'hotfix', 'toomanytabs', 'contextwindow'],
    points: [[76,106],[127,30],[229,30],[284,106],[229,184],[127,184]],
    path: [0,1,2,3,4,5,0,2,4,0], notes: [65,69,72,76,74,77],
    message: 'six corners, zero gaps. the bees have elected you chief architect.',
  },
  {
    name: 'Airwaves', color: '#72c8ff',
    games: ['heartbeat', 'goinglive', 'webscraper', 'overthinking', 'singularity', 'autocomplete'],
    points: [[30,107],[95,107],[152,32],[205,179],[259,107],[329,107]],
    path: [0,1,2,3,4,5], notes: [60,67,72,67,74,79],
    message: 'the signal made it all the way home. even the static is singing.',
  },
];

export function locate(game, lit) {
  const group = SKY.find(g => g.games.includes(game)) || SKY.find(g => g.games.some(id => !lit.has(id))) || SKY[0];
  return { group, game: group.games.includes(game) ? game : group.games.find(id => !lit.has(id)) || group.games[0] };
}
