// AGI Studio's Canvas (2026-12-01; the owner: "there should be good presets below it that they can roll the dice … like if
// they want anime fight etc", and "short prompt, normal prompt, very detailed prompt"): the kinds of film "Plan it" and Simple
// mode offer, each with the look AGI-1 plans it in and ideas for the dice, and how much each shot's words say. Pure data: the
// page shows them, our server (server/vid-boards.js) reads a kind's look from here by its id (never words the page sends),
// tests/canvas.test.js checks them. Every idea is original and family-friendly: no real person, brand or known character.

export const KINDS = [
  {
    id: 'drama', name: 'Short drama',
    look: 'prestige streaming mini-drama: clean edge-to-edge widescreen cinema, natural skin tones, expressive acting, warm practical tungsten and cool shadow contrast, crisp shallow depth of field, intimate handheld and dolly camera, grounded foley and emotional score',
    ideas: [
      'At a rain-streaked train station, an heirloom watch stops the exact second a long-lost partner steps off the train.',
      'Inside a sunlit glass elevator, a courier trades a glowing silver briefcase with a stranger before the doors slide shut.',
      'During a sudden blackout, two rival chefs race by candlelight to plate the final dish that saves their kitchen.',
      'Inside a quiet midnight observatory, an astronomer decodes a signal proving a hidden planet just crossed the moon.',
      'Inside a quiet museum vault, an art restorer uncovers her late father’s hidden signature beneath a priceless painting.',
      'On the final evening ferry before thick fog rolls in, a traveler hands a stranger a sealed brass key and steps ashore.',
    ],
  },
  {
    id: 'anime-fight', name: 'Anime fight',
    look: 'high-budget 2D Japanese anime sakuga (never 3D CGI): crisp hand-drawn ink linework, dramatic cel shading, painted backgrounds, glowing aura trails, dynamic wind bursts, whip pans, low-angle tracking, and energetic martial-arts SFX',
    ideas: [
      'Two rival martial artists trade glowing energy waves atop a speeding rain-slicked bullet train under neon lightning.',
      'A martial artist channels golden aura to deflect a colossal obsidian mech on a mist-shrouded stone bridge at dusk.',
      'In a neon rainstorm alley, two martial artists with crackling lightning aura race across wet rooftops at high speed.',
      'An acrobat leaps across floating sky-temple pillars, weaving ribbons of glowing turquoise wind around a crystal dragon.',
      'A wandering mystic channels swirling golden wind in an autumn bamboo grove, parting a towering spiral of glowing leaves.',
      'A gravity-bending acrobat launches floating canyon stones into glowing rings in a high-speed aerial contest.',
    ],
  },
  {
    id: 'trailer', name: 'Movie trailer',
    look: 'epic theatrical blockbuster cinema: clean edge-to-edge widescreen framing (never black vignette or lens barrel), rich teal-and-amber grading, volumetric atmosphere, kinetic tracking and crane camera moves, and deep cinematic sound design',
    ideas: [
      'A deep-sea diver discovers an ancient sunken cathedral whose stained glass begins to glow beneath the abyss.',
      'A lone astronaut steps through a monolith doorway on the dark side of the moon into a sunlit ocean world.',
      'An entire coastal town wakes at dawn to find the ocean vanished, revealing shipwrecks miles across the seabed.',
      'A desert explorer uncovers a buried brass astrolabe that bends gravity and lifts a ruined temple out of the dunes.',
      'On a snowbound express train crossing a cliffside bridge, the conductor realizes time outside has frozen still.',
      'An archivist opens a sealed vault beneath a mountain and wakes a slumbering city of clockwork titans.',
    ],
  },
  {
    id: 'music-video', name: 'Music video',
    look: 'high-fashion editorial music video: clean edge-to-edge framing, saturated neon and sodium-vapor color contrast, kinetic gimbal choreography, crisp silhouette lighting, rhythmic slow-motion accents, and rich atmospheric textures',
    ideas: [
      'A vocalist performs on a rain-drenched skyscraper helipad while searchlights and neon billboards pulse behind.',
      'A dancer glides through a chrome subway car as city tunnel lights streak past in hypnotic strobe rhythms.',
      'A drummer plays on a mirrored salt flat at twilight while crimson smoke flares erupt in slow motion.',
      'A violinist plays inside an abandoned glass conservatory as glowing embers drift upward through the rain.',
      'A solo dancer moves through a midnight laundromat where spinning drums cast swirling cyan reflections.',
      'A synth player performs under a desert highway overpass as headlights paint golden streaks through the dust.',
    ],
  },
  {
    id: 'ad', name: 'Product ad',
    look: 'luxury broadcast commercial: clean edge-to-edge framing, sculpted studio key and rim lighting, razor-sharp 100mm macro textures, ultra-smooth motion-control slider and 120fps slow-motion hero reveals, crisp foley SFX, zero logos or text',
    ideas: [
      'A faceted amber perfume bottle rises through dark rippling water as golden caustics refract across the glass.',
      'A matte-black mechanical chronograph assembles itself midair from floating brass gears under dramatic rim light.',
      'Fresh espresso pours in silky slow motion over crystal ice cubes as crema swirls into deep mahogany ribbons.',
      'A sculpted carbon-fiber running shoe lands on wet asphalt in slow motion, blasting a luminous arc of rain droplets.',
      'Sleek wireless headphones float through weightless mist as acoustic ripples shimmer across brushed titanium.',
      'Dark chocolate snaps cleanly in extreme macro, sending cocoa dust and molten caramel flying in warm studio light.',
    ],
  },
  {
    id: 'horror', name: 'Horror',
    look: 'atmospheric PG-13 supernatural thriller (never gore): clean full-frame cinematography, inky shadows, cold tungsten flicker, rolling mist, slow creeping dolly shots, claustrophobic framing, and tense creaking ambient sound design',
    ideas: [
      'Down an empty 1970s hotel corridor, overhead fluorescent lights snap off one by one racing toward the camera.',
      'A night-shift lighthouse keeper spots a lantern signaling back from a shipwreck that sank a century ago.',
      'Inside a rain-lashed mountain cabin, a hiker finds a fresh instant photo of themselves on the mantelpiece.',
      'In a foggy subway station after midnight, an empty train arrives with muddy footprints leading only inward.',
      'A restorer cleans an antique gilded mirror and sees their own reflection turn its head a second too late.',
      'A lone driver stops at a fogbound tollbooth where every clock ticks backward and the radio whispers static.',
    ],
  },
  {
    id: 'animals', name: 'Cute animals',
    look: 'heartwarming live-action cinema: warm golden sunlight, soft natural bokeh, intimate eye-level tracking shots, expressive micro-movements, crisp fur and feather textures, and playful natural foley',
    ideas: [
      'A fluffy corgi in a tiny yellow raincoat splashes triumphantly through glowing rain puddles on a cobblestone lane.',
      'A curious red panda balances along a mossy garden fence to reach a basket of ripe strawberries at sunrise.',
      'A wide-eyed tabby kitten paws at floating soap bubbles drifting across a sunlit wooden bakery counter.',
      'A playful sea otter juggles a shiny smooth pebble on its belly while drifting through golden kelp waves.',
      'A tiny hedgehog explores a sunlit greenhouse, sniffing oversized blooming sunflowers and dodging a watering can.',
      'A golden retriever trots through an autumn park carrying an enormous fallen branch twice its own width.',
    ],
  },
  {
    id: 'scifi', name: 'Sci-fi',
    look: 'prestige cinema science fiction: clean edge-to-edge framing, photorealistic hard-surface design, volumetric fog beams, wet neon reflections, sweeping orbital camera moves, and rich sci-fi soundscapes',
    ideas: [
      'A nimble courier starship weaves through tumbling ice asteroids in a gas giant’s rings to outrun a solar flare.',
      'In a rain-soaked megacity, a weathered service android shelters a stray cat under its glowing holographic coat.',
      'A researcher activates a crystalline terraforming tower on a red desert planet as emerald clouds bloom overhead.',
      'A hover-bike rider blasts through a bioluminescent glass tunnel suspended miles above a neon ocean metropolis.',
      'Inside an orbital greenhouse overgrown with glowing vines, an explorer awakens an ancient spherical navigation AI.',
      'Colossal floating stone-and-steel islands slowly rotate and dock together in the clouds at golden sunrise.',
    ],
  },
  {
    id: 'fantasy', name: 'Fantasy',
    look: 'lush high-fantasy cinema: clean full-frame cinematography, painterly golden-hour sunbeams, drifting enchanted spores, intricate medieval textiles and stonework, sweeping crane and steadicam shots, and resonant orchestral-ambient SFX',
    ideas: [
      'A storm mage rides a bronze broomstick through towering thunderclouds, weaving ribbons of golden lightning.',
      'A knight steps into a sunken crystal cavern and calms a towering sapphire dragon by offering a glowing lantern.',
      'An ancient librarian opens a brass-bound grimoire and hundreds of illuminated pages fold into glowing paper owls.',
      'A lantern-bearing traveler follows a stag made of living starlight across a mist-covered waterfall bridge.',
      'An elven alchemist pours liquid moonlight into a stone fountain, turning a ruined courtyard into a blooming forest.',
      'A wind-ship with billowing silk sails glides above a sea of clouds toward a floating citadel of waterfalls.',
    ],
  },
  {
    id: 'romance', name: 'Romance',
    look: 'intimate 35mm romantic cinema: clean full-frame cinematography, warm sunset backlight, creamy shallow depth of field, gentle floating handheld camera, natural skin tones, and subtle ambient city or rain sound',
    ideas: [
      'Two strangers caught in a sudden Parisian downpour share a crimson umbrella and spin laughing under warm streetlamps.',
      'On a breezy coastal ferry at golden hour, a painter sketches a smiling traveler while sea spray glitters around them.',
      'Two longtime friends spot each other across a lantern-lit night market, weaving through crowds to reunite.',
      'In a quiet rooftop greenhouse during snowfall, a couple slow-dances beside flickering string lights and steaming mugs.',
      'A florist sends a fresh bouquet with a note across the rain-slicked lane and watches the baker smile.',
      'Two travelers sprint along a sunlit seaside pier to leap onto the last evening boat as harbor bells ring.',
    ],
  },
  {
    id: 'comedy', name: 'Comedy',
    look: 'crisp theatrical comedy: clean full-frame cinematography, bright punchy lighting, snappy visual timing, clean wide and whip-pan framing, expressive physical reactions, vibrant detailed sets, and comedic foley sound effects',
    ideas: [
      'A proud pastry chef dives across a bustling kitchen trying to catch a runaway five-tier wedding cake on a rolling cart.',
      'A determined tabby cat stages an elaborate obstacle course to outsmart a relentless chrome robot vacuum.',
      'A suave stage magician pulls an endless chain of increasingly ridiculous objects from a top hat as a rabbit watches.',
      'A bold city pigeon hijacks an oversized pretzel and leads a frantic baker through a crowded sunlit plaza.',
      'An exhausted mover tries to pivot a gigantic velvet sofa up a comically narrow spiral staircase without a scratch.',
      'A rookie barista fights a wildly sputtering espresso machine that fills the entire café counter with foam mountains.',
    ],
  },
  {
    id: 'nature', name: 'Nature film',
    look: 'prestige wildlife documentary: clean full-frame cinematography, authentic natural light, 400mm telephoto compression, rock-steady tracking and 120fps slow-motion moments, crisp micro-textures, and immersive natural wilderness sound',
    ideas: [
      'A lone snow leopard pads silently along a jagged Himalayan ridge as golden sunrise burns away the valley mist.',
      'An emerald hummingbird hovers in crisp slow motion, shaking sparkling nectar droplets from crimson rainforest blooms.',
      'A pod of humpback whales breaches in unison through glassy Arctic waters under ribbons of green northern lights.',
      'A herd of wild elephants marches calmly across a sun-baked savanna as a towering purple monsoon wall rolls in.',
      'Bioluminescent jellyfish drift like glowing glass chandeliers through the indigo calm of the midnight ocean.',
      'A great grey owl glides inches above a snow-dusted pine meadow in silent slow motion, talons extended at dusk.',
    ],
  },
  {
    id: 'action', name: 'Action chase',
    look: 'visceral big-budget action cinema: clean edge-to-edge widescreen framing, low-slung pursuit cameras, high-speed tracking and whip pans, crisp motion blur, flying sparks and rain spray, gritty natural lighting, and punchy foley',
    ideas: [
      'A stunt rider on a matte-black streetbike drifts cleanly around rain-slicked highway curves under glowing city lights.',
      'A parkour runner vaults across sunlit terracotta rooftops and leaps over a canyon alley with glowing drones trailing.',
      'A rally coupe slides sideways along a winding coastal cliff road, kicking up golden gravel spray at sunset.',
      'A freeride skier carves down a sunlit alpine ridge at high speed, kicking up glittering curtains of fresh powder.',
      'A sleek vintage sports car threads a bustling lantern-lit night market alleyway, kicking up shimmering neon reflections.',
      'A wingsuit flyer glides through a sunlit granite canyon at golden hour, skimming treetops before opening the parachute.',
    ],
  },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;

// (2026-12-02) Visual styles — picked independently from story genre (like Dreamina Drama Studio's Style + Genre toolbar)
export const STYLES = [
  { id: 'cinema', name: 'Live-action cinema', hint: 'Film look', look: 'clean edge-to-edge live-action cinema: natural skin tones, grounded practical lighting, shallow depth of field, authentic textures, never cartoon or CGI plastic' },
  { id: 'anime', name: '2D Anime', hint: 'Hand-drawn cel', look: 'high-budget 2D Japanese anime sakuga (never 3D CGI): crisp hand-drawn ink linework, dramatic cel shading, painted backgrounds, expressive anime eyes, dynamic motion smears' },
  { id: 'eastern', name: 'Eastern Fantasy', hint: 'Painterly xianxia', look: 'lush painterly Eastern fantasy cinema: misty emerald peaks, flowing silk robes, warm lantern-lit courtyards, drifting golden spirit petals, clean full-frame widescreen' },
  { id: 'retro', name: 'Retro Film', hint: '1990s 35mm', look: 'nostalgic 1990s 35mm film cinema: warm amber and jade tones, gentle lamp halation, organic grain, intimate handheld framing, authentic period textures' },
  { id: 'cyber', name: 'Neon Sci-Fi', hint: 'Futuristic glow', look: 'prestige futuristic cinema: rain-slicked neon reflections, volumetric light shafts, sleek titanium and glass architecture, crisp depth of field' },
  { id: 'clay', name: 'Clay / Stop-Motion', hint: 'Handcrafted', look: 'tactile handcrafted claymation stop-motion: subtle sculpted clay textures, warm miniature studio sets, charming physical animation, macro shallow depth of field' },
  { id: 'stylized-3d', name: '3D Stylized', hint: 'Theatrical CG', look: 'high-craft theatrical 3D animated cinema: luminous subsurface skin lighting, painterly stylized textures, expressive animation, rich rim light' },
  { id: 'commercial', name: 'Luxury Commercial', hint: 'Studio macro', look: 'luxury broadcast commercial: sculpted studio key and rim lighting, razor-sharp macro details, smooth motion-control slider moves, zero logos or text' },
];
export const styleOf = (id) => STYLES.find((s) => s.id === id) || null;

// (2026-12-02) One-click Director Skills below the Drama Studio composer (server reads brief by id only)
export const SKILLS = [
  {
    id: 'narrated-drama', label: '/ Narrated Drama', hint: 'Emotional arc + tight dialogue hooks',
    style: 'cinema', kind: 'drama', dialogue: true, flow: 'cuts',
    starter: 'At a rain-streaked train station, an heirloom watch stops the exact second a long-lost partner steps off the train.',
    brief: 'Direct like a prestige narrated mini-drama: open with an immediate visual hook in the first 2 seconds, weave crisp emotionally loaded spoken lines or brief voiceover thoughts into key turning points, and land on an unforgettable final reaction shot.',
  },
  {
    id: 'eastern-fantasy', label: '/ Eastern Fantasy', hint: 'Misty peaks, silk & spirit magic',
    style: 'eastern', kind: 'fantasy', dialogue: true, flow: 'cuts',
    starter: 'A lantern-bearing traveler steps onto a mist-shrouded bridge as floating golden spirit petals awaken an ancient courtyard.',
    brief: 'Direct like a poetic Eastern fantasy drama: emphasize billowing silk movement, drifting mist, glowing lanterns, graceful martial-arts elegance, serene wide reveals paired with soulful close-ups, and traditional flute/string atmospheric accents.',
  },
  {
    id: 'anime-sakuga', label: '/ 2D Anime Sakuga', hint: 'Hand-drawn cel action, never 3D',
    style: 'anime', kind: 'anime-fight', dialogue: true, flow: 'one',
    starter: 'Two rival martial artists trade glowing energy waves atop a speeding rain-slicked bullet train under neon lightning.',
    brief: 'Direct like peak 2D Japanese anime sakuga: crisp hand-drawn cel-shaded animation (NEVER 3D CGI), dramatic speed streaks, glowing aura bursts, dynamic whip pans, high-impact martial-arts stances, and energetic anime SFX without realistic weapons.',
  },
  {
    id: 'script-breakdown', label: '/ Script Breakdown', hint: 'Turn your script into locked shots',
    source: 'script', style: 'cinema', kind: 'drama', dialogue: true, flow: 'cuts',
    starter: '',
    brief: 'Act as a film script supervisor breaking down the user’s script into locked cinematic shots: faithfully preserve their scene beats, character names, emotional turns, and exact spoken dialogue while translating every moment into crisp visual blocking and camera moves.',
  },
  {
    id: 'twist-drama', label: '/ Twist Mini-Drama', hint: 'Vertical 9:16 hook & reveal',
    style: 'cinema', kind: 'drama', ratio: '9:16', dialogue: true, flow: 'cuts',
    starter: 'Inside a sunlit glass elevator, a courier trades a glowing silver briefcase with a stranger right before the twist reveals who they really are.',
    brief: 'Direct like a high-retention vertical micro-drama: hook viewers instantly in Shot 1 with a bold close-up or visual mystery, escalate tension rapidly through Shot 2 and Shot 3 with punchy natural dialogue, and deliver a sharp emotional twist in the final shot.',
  },
  {
    id: 'clay-story', label: '/ Claymation Story', hint: 'Handcrafted stop-motion charm',
    style: 'clay', kind: 'comedy', dialogue: false, flow: 'cuts',
    starter: 'A determined clay pastry chef chases a mischievous rolling frosting ball through a cozy miniature bakery kitchen.',
    brief: 'Direct like an award-winning handcrafted claymation short: charming miniature sets, expressive sculpted clay faces, snappy physical comedy timing, crisp tactile stop-motion movement, and playful acoustic foley.',
  },
  {
    id: 'luxury-ad', label: '/ Luxury Ad', hint: '120fps studio macro hero film',
    style: 'commercial', kind: 'ad', dialogue: false, flow: 'cuts',
    starter: 'A faceted amber perfume bottle rises through dark rippling water as golden caustics refract across the glass.',
    brief: 'Direct like a global luxury commercial: sculpted rim lighting, crystal-clear macro textures, silky slow-motion liquid or light caustics, smooth orbital hero reveals, crisp tactile foley, and zero logos or on-screen text.',
  },
];
export const skillOf = (id) => SKILLS.find((s) => s.id === id) || null;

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
  short: { name: 'Short', hint: 'One punchy line', ask: '1 crisp, vivid sentence of about 25 to 35 words naming the visual style, framing, action, lighting, and camera move', most: 450, shots: 20, tokens: 80 },
  normal: { name: 'Normal', hint: 'Two or three lines', ask: '2 to 3 vivid sentences of about 60 to 80 words covering visual style, framing and camera movement, beat-by-beat physical performance, lighting/atmosphere, and sound/SFX', most: 900, shots: 20, tokens: 130 },
  detailed: { name: 'Detailed', hint: 'A rich paragraph', ask: '4 to 5 cinematic sentences of about 100 to 130 words detailing visual medium and palette, exact camera choreography, timestamped real-time acting and environmental reactions, lighting/particles, and dialogue/foley SFX', most: 1600, shots: 20, tokens: 200 },
  very: { name: 'Very detailed', hint: 'Full director brief', ask: '6 to 8 director-grade sentences of about 160 to 200 words specifying exact visual style/medium, framing, depth of field, camera choreography, beat-by-beat motion timing, textures, lighting continuity, atmospheric particles, and synchronized dialogue/foley sound design', most: 2600, shots: 12, tokens: 280 },
};
export const DETAIL_ORDER = ['short', 'normal', 'detailed', 'very'];

// How the shots follow each other: cut together (Shot 1 locks the look; shots 2..N run side by side anchored to Shot 1),
// or one continuous take (each continues the previous clip & exact last frame plus Shot 1's look)
export const FLOW = {
  cuts: { name: 'Drama cuts', hint: 'Shot 1 locks the look; crisp film cuts, faster' },
  one: { name: 'One take', hint: 'Continuous camera from shot to shot, no cuts' },
};

// Simple mode's lengths: a film's shots and their seconds (5 to 10 s a shot cuts well)
export const LENGTHS = [
  { id: 10, label: '10 s', shots: 2, seconds: 5 },
  { id: 20, label: '20 s', shots: 4, seconds: 5 },
  { id: 30, label: '30 s', shots: 5, seconds: 6 },
  { id: 60, label: '1 min', shots: 6, seconds: 10 },
];
