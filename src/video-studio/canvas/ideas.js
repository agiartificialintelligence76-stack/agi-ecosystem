// AGI Studio's Canvas (2026-12-01; the owner: "there should be good presets below it that they can roll the dice … like if
// they want anime fight etc", and "short prompt, normal prompt, very detailed prompt"): the kinds of film "Plan it" and Simple
// mode offer, each with the look AGI-1 plans it in and ideas for the dice, and how much each shot's words say. Pure data: the
// page shows them, our server (server/vid-boards.js) reads a kind's look from here by its id (never words the page sends),
// tests/canvas.test.js checks them. Every idea is original and family-friendly: no real person, brand or known character.

export const KINDS = [
  {
    id: 'anime-fight', name: 'Anime fight',
    look: 'Japanese anime action: bold line art, speed lines, dramatic lighting, dynamic camera (whip pans, low angles, impact frames)',
    ideas: [
      'Two rival swordswomen duel on a rooftop at sunset while cherry blossoms swirl around them.',
      'A young martial artist faces a giant stone golem in a ruined temple and wins with one perfect strike.',
      'A street fighter with glowing fists battles a rival in a neon alley during a thunderstorm.',
      'A ninja and a samurai clash on a bamboo bridge as the wind tears through the leaves.',
      'A mage girl blocks a dragon’s fire with a shield of light, then strikes back from the sky.',
    ],
  },
  {
    id: 'trailer', name: 'Movie trailer',
    look: 'an epic cinematic trailer: anamorphic widescreen look, dramatic contrast, slow push-ins, big reveals',
    ideas: [
      'A lone astronaut finds a glowing door on the far side of the moon.',
      'A small fishing town wakes up to find the sea has vanished overnight.',
      'An old lighthouse keeper gets a letter that arrives fifty years too late.',
      'A conductor realizes every passenger on the night train is the same person.',
      'A treasure hunter follows a map that redraws itself whenever she looks away.',
    ],
  },
  {
    id: 'music-video', name: 'Music video',
    look: 'a stylish music video: bold colors, rhythmic movement, moving camera, light that pulses with the beat',
    ideas: [
      'A singer performs on a rooftop at night as the city lights pulse to the beat.',
      'A dancer moves through a laundromat where every machine spins in slow motion.',
      'A band plays in the desert at golden hour while colored smoke drifts behind them.',
      'A skater glides through an empty mall at midnight under flickering neon signs.',
      'A girl sings into a vintage microphone as the room around her turns into a starry sky.',
    ],
  },
  {
    id: 'ad', name: 'Product ad',
    look: 'a premium commercial: clean studio light, macro details, smooth slider and orbit moves, no logos or brand names',
    ideas: [
      'A glass perfume bottle rises out of still water as light bends around it.',
      'A pair of running shoes splashes through puddles on a rainy street at dawn.',
      'Coffee is poured in slow motion as steam curls into the morning light.',
      'A watch lights up on a climber’s wrist at the top of a snowy mountain.',
      'A chocolate bar snaps in half in slow motion, crumbs flying in warm light.',
    ],
  },
  {
    id: 'horror', name: 'Horror',
    look: 'eerie PG-13 suspense: low light, fog, slow creeping camera, long silences, never gore',
    ideas: [
      'A babysitter hears music from the attic of a house that has no attic.',
      'A hiker finds a cabin in the woods with her own photo hanging on the wall.',
      'In an empty hospital hallway, the lights switch off one by one toward the camera.',
      'A girl’s reflection in the mirror smiles a second too late.',
      'A night bus keeps stopping at a station that isn’t on any map.',
    ],
  },
  {
    id: 'animals', name: 'Cute animals',
    look: 'warm and playful: soft natural light, close-ups at the animal’s eye level, gentle handheld camera',
    ideas: [
      'A corgi in a tiny raincoat jumps into every puddle on its morning walk.',
      'A kitten tries to catch the first snowflakes of winter on a windowsill.',
      'A baby goat bounces across a sunny meadow and lands on a hay bale.',
      'A golden retriever brings its owner every sock in the house, one by one.',
      'A family of ducklings follows their mother across a cobblestone street.',
    ],
  },
  {
    id: 'scifi', name: 'Sci-fi',
    look: 'sleek science fiction: volumetric light, neon and chrome, wide establishing shots, smooth drone moves',
    ideas: [
      'A delivery robot in a rainy neon city finds a lost kitten and takes it home.',
      'A pilot races a tiny starship through the rings of a gas giant to escape a storm.',
      'Scientists wake an android in a frozen lab, and it asks what year it is.',
      'A city of floating islands rearranges itself every morning at sunrise.',
      'A girl and her robot dog explore an overgrown space station that fell to Earth.',
    ],
  },
  {
    id: 'fantasy', name: 'Fantasy',
    look: 'magical fantasy: painterly golden light, mist, sweeping crane shots over vast landscapes',
    ideas: [
      'A young witch on a broom races a flock of birds over a misty valley.',
      'A knight befriends a small dragon that is afraid of fire.',
      'A forest spirit made of leaves leads a lost traveler to a hidden village.',
      'A girl opens an old book and its pages fly out as a flock of paper birds.',
      'An elf archer climbs a giant tree to catch a falling star.',
    ],
  },
  {
    id: 'romance', name: 'Romance',
    look: 'soft romance: warm backlight, shallow depth of field, slow gentle camera, small glances',
    ideas: [
      'Two strangers share an umbrella in the rain and end up dancing in the street.',
      'A baker leaves a heart-shaped pastry for the florist across the street every morning.',
      'Two old friends meet again on the same train platform after ten years.',
      'A couple races to catch the last ferry, laughing, as the sun sets over the harbor.',
      'A letter carried by the wind lands at the feet of the right person.',
    ],
  },
  {
    id: 'comedy', name: 'Comedy',
    look: 'bright comedy: snappy timing, playful camera, big reactions, colorful sets',
    ideas: [
      'A chef chases a runaway pancake across a busy restaurant kitchen.',
      'A man tries to sneak a giant birthday cake past his sleeping roommate.',
      'A robot vacuum declares war on the family cat.',
      'A pigeon steals a hot dog and leads the whole park on a chase.',
      'A magician’s rabbit won’t come out of the hat, so the magician goes in after it.',
    ],
  },
  {
    id: 'nature', name: 'Nature film',
    look: 'a nature documentary: natural light, long lenses, calm and patient camera, rich detail',
    ideas: [
      'A snow leopard crosses a ridge as the morning fog lifts.',
      'A hummingbird visits flower after flower in super slow motion.',
      'Sea turtles hatch on a moonlit beach and race toward the waves.',
      'A storm rolls over the savanna as a herd of elephants walks into the rain.',
      'Jellyfish glow in the deep ocean like floating lanterns.',
    ],
  },
  {
    id: 'action', name: 'Action chase',
    look: 'high-energy action: fast tracking shots, handheld energy, motion blur, close calls',
    ideas: [
      'A courier on a motorbike weaves through traffic to deliver a glowing package.',
      'A thief escapes across rooftops with a guard dog close behind.',
      'A car chase on narrow mountain roads ends with a jump over a broken bridge.',
      'A free runner leaps between cranes on a building site at sunset.',
      'A skier outruns an avalanche down a steep mountain.',
    ],
  },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;

// A random idea: of one kind, or of any; never the one given
export function rollIdea(kindId = null, not = '') {
  const pool = (kindId ? [kindOf(kindId)].filter(Boolean) : KINDS).flatMap((k) => k.ideas.map((idea) => ({ kind: k.id, idea })));
  const left = pool.filter((x) => x.idea !== not);
  const list = left.length ? left : pool;
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return list[a[0] % list.length];
}

// How much each shot's words say (the owner: "short prompt, normal prompt, very detailed prompt"): what AGI-1 is asked to
// write, the longest it may be, and the most shots it plans at that much (its answer must come back in time)
export const DETAIL = {
  short: { name: 'Short', hint: 'One line each', ask: 'one sentence of about 20 words', most: 400, shots: 20, tokens: 60 },
  normal: { name: 'Normal', hint: 'Two or three lines', ask: '2 to 3 sentences, about 50 words', most: 800, shots: 20, tokens: 100 },
  detailed: { name: 'Detailed', hint: 'A short paragraph', ask: '4 to 5 sentences, about 90 words', most: 1500, shots: 20, tokens: 160 },
  very: { name: 'Very detailed', hint: 'A full paragraph', ask: '6 to 8 sentences, about 150 words, with the lighting, lens, colors and movement in detail', most: 2500, shots: 12, tokens: 240 },
};
export const DETAIL_ORDER = ['short', 'normal', 'detailed', 'very'];

// How the shots follow each other: cut together (made side by side), or one continuous take (each starts on the last frame of
// the one before: made one after another, so it takes longer)
export const FLOW = {
  cuts: { name: 'Cuts', hint: 'Made side by side: faster' },
  one: { name: 'One take', hint: 'Each starts where the last ends: slower' },
};

// Simple mode's lengths: a film's shots and their seconds (5 to 10 s a shot cuts well)
export const LENGTHS = [
  { id: 10, label: '10 s', shots: 2, seconds: 5 },
  { id: 20, label: '20 s', shots: 4, seconds: 5 },
  { id: 30, label: '30 s', shots: 5, seconds: 6 },
  { id: 60, label: '1 min', shots: 6, seconds: 10 },
];
