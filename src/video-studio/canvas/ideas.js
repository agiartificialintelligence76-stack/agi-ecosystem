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

// (2026-12-02) 29 Visual Styles — 1:1 with Dreamina Drama Studio's Style Picker (Official · Live-action · 2D · 3D)
// Every preview image is served from public/film-styles/<id>.webp (strict CSP 'self'). Server reads .look by id only.
export const STYLE_CATS = [
  { id: 'official', label: 'Official' },
  { id: 'mine', label: 'My styles' },
  { id: 'live', label: 'Live-action' },
  { id: '2d', label: '2D' },
  { id: '3d', label: '3D' },
];

export const STYLES = [
  {
    id: 'retro-neon', name: 'Retro Neon Wasteland', cat: 'live', img: '/film-styles/retro-neon.webp', hint: 'Magenta & cyan neon',
    look: 'moody retro neon wasteland live-action cinema: drenched magenta and electric cyan neon reflections, nocturnal haze, gritty weathered textures, high-contrast shallow depth of field, analog 35mm halation',
  },
  {
    id: 'american-boom', name: 'American Boom', cat: 'live', img: '/film-styles/american-boom.webp', hint: '1950s sunlit Americana',
    look: 'mid-century sunlit Americana live-action cinema: rich Kodachrome reds, chrome and turquoise accents, warm golden window shafts, crisp nostalgic diner and suburban textures, 35mm film grain',
  },
  {
    id: 'glossy-american', name: 'Glossy American Drama', cat: 'live', img: '/film-styles/glossy-american.webp', hint: 'Prestige TV drama',
    look: 'prestige glossy American streaming drama live-action cinema: clean edge-to-edge widescreen framing, sculpted warm tungsten key light and cool slate shadow fill, razor-sharp creamy bokeh, natural expressive skin tones',
  },
  {
    id: 'surreal-cg', name: 'Surreal Western CG', cat: '3d', img: '/film-styles/surreal-cg.webp', hint: 'Dreamy ethereal 3D',
    look: 'luminous surreal Western CG animated cinema: ethereal backlit bloom, porcelain subsurface skin glow, drifting crystalline light motes, painterly depth of field, delicate fantastical atmosphere',
  },
  {
    id: 'vintage-hollywood', name: 'Vintage Hollywood', cat: 'live', img: '/film-styles/vintage-hollywood.webp', hint: 'Golden Age glamour',
    look: 'Golden Age vintage Hollywood live-action cinema: warm champagne tungsten spotlights, shimmering gala bokeh, velvet shadows, classic diffusion glow, subtle 35mm celluloid film grain and glamorous staging',
  },
  {
    id: 'american-game', name: 'American Game Art', cat: '2d', img: '/film-styles/american-game.webp', hint: 'Bold painted concept',
    look: 'stylized Western AAA game key-art 2D animation (never generic photo): bold angular ink contours, painterly sunset brush textures, windswept dramatic silhouettes, vivid warm-gold and violet rim lighting',
  },
  {
    id: 'cartoon-3d', name: '3D Cartoon', cat: '3d', img: '/film-styles/cartoon-3d.webp', hint: 'Feature animated 3D',
    look: 'high-craft theatrical 3D cartoon feature animation: expressive stylized characters, luminous subsurface scattering, soft plush textures, vibrant warm rim light, charming cinematic camera movement',
  },
  {
    id: 'adult-3d', name: '3D Adult Cartoon', cat: '3d', img: '/film-styles/adult-3d.webp', hint: 'Noir velvet stylized 3D',
    look: 'sleek noir stylized 3D animated drama: rich crimson velvet and warm amber key light, dramatic chiaroscuro rim shadows, polished stylized character design, sultry theatrical staging',
  },
  {
    id: 'retro-pop', name: 'Retro Pop Art', cat: '2d', img: '/film-styles/retro-pop.webp', hint: 'Comic Ben-Day halftone',
    look: 'vibrant 1960s retro pop-art 2D animation: bold primary red, yellow and cobalt panels, crisp black ink outlines, vintage Ben-Day halftone dot shading, snappy graphic composition',
  },
  {
    id: 'bw-hollywood', name: 'B&W Hollywood', cat: 'live', img: '/film-styles/bw-hollywood.webp', hint: 'Silver-gelatin monochrome',
    look: 'classic black-and-white Hollywood silver-gelatin live-action cinema: deep velvety blacks, luminous pearl highlights, sculpted dramatic shadows, timeless 35mm monochrome grain, zero color',
  },
  {
    id: 'dark-illustration', name: 'Dark Illustration', cat: '2d', img: '/film-styles/dark-illustration.webp', hint: 'High-contrast ink noir',
    look: 'razor-sharp dark noir graphic-novel 2D illustration: stark ivory and jet-black ink contrast, dramatic overhead spotlight beams, crisp architectural silhouettes, atmospheric smoky mood',
  },
  {
    id: 'dark-fantasy', name: 'Dark Fantasy Art', cat: '2d', img: '/film-styles/dark-fantasy.webp', hint: 'Gothic painterly lace',
    look: 'gothic dark fantasy painterly 2D illustration: pale moonlit porcelain highlights, swirling mist, intricate filigree and lace textures, crimson rose accents, brooding cathedral atmosphere',
  },
  {
    id: 'flat-kids', name: 'Flat Kids Illustration', cat: '2d', img: '/film-styles/flat-kids.webp', hint: 'Picture-book gouache',
    look: 'warm children’s picture-book flat 2D gouache illustration: gentle rounded shapes, sunlit emerald meadows, soft pastel skies, charming handcrafted paper texture, playful storybook motion',
  },
  {
    id: 'hollywood-tech', name: 'Hollywood Tech Film', cat: 'live', img: '/film-styles/hollywood-tech.webp', hint: 'Crisp corporate thriller',
    look: 'crisp modern Hollywood tech-thriller live-action cinema: sleek glass-and-steel architecture, cool cyan-slate daylight grade, razor-sharp focus, smooth steadi-cam tracking, grounded boardroom and city realism',
  },
  {
    id: 'kdrama-glow', name: 'K-Drama Urban Glow', cat: 'live', img: '/film-styles/kdrama-glow.webp', hint: 'Warm Seoul golden hour',
    look: 'prestige Korean urban drama live-action cinema: warm golden-hour sunlight streaming through modern city cafés, creamy shallow depth of field, soft flattering skin glow, intimate eye-line framing',
  },
  {
    id: 'glossy-kdrama', name: 'Glossy K-Drama', cat: 'live', img: '/film-styles/glossy-kdrama.webp', hint: 'Luminous cool-pastel K-drama',
    look: 'glossy high-budget Korean streaming drama live-action cinema: luminous airy pastel-blue and soft pearl lighting, crystal-clean high-key contrast, ultra-shallow portrait bokeh, polished modern wardrobe',
  },
  {
    id: 'korean-cool', name: 'Korean Cool Tone', cat: 'live', img: '/film-styles/korean-cool.webp', hint: 'Auteur indie realism',
    look: 'understated Korean auteur indie live-action cinema: cool muted slate and warm wood natural daylight, unhurried observational framing, authentic quiet interior textures, grounded filmic restraint',
  },
  {
    id: 'japanese-youth', name: 'Japanese Youth Film', cat: 'live', img: '/film-styles/japanese-youth.webp', hint: 'Sunlit spring coming-of-age',
    look: 'airy Japanese coming-of-age live-action cinema: bright overexposed spring daylight, drifting pale blossom petals, translucent cyan-white sky tones, gentle handheld lens flare, poetic quiet nostalgia',
  },
  {
    id: 'japanese-daily', name: 'Japanese Daily Life', cat: 'live', img: '/film-styles/japanese-daily.webp', hint: 'Quiet tatami morning light',
    look: 'serene Japanese slice-of-life live-action cinema: soft filtered morning light through wooden shoji windows, muted cedar and olive tones, calm composed framing, tactile everyday atmospheric stillness',
  },
  {
    id: 'japanese-romance', name: 'Glossy Japanese Romance', cat: 'live', img: '/film-styles/japanese-romance.webp', hint: 'Amber twilight intimacy',
    look: 'glossy Japanese romantic drama live-action cinema: warm amber sunset rim light against twilight dusk, soft silky bloom, intimate close-up bokeh, tender emotional camera drift',
  },
  {
    id: 'fujifilm-xs10', name: 'Fujifilm X-S10', cat: 'live', img: '/film-styles/fujifilm-xs10.webp', hint: 'Classic Chrome film sim',
    look: 'crisp modern mirrorless film-simulation live-action cinema: rich Classic Chrome deep cobalt sky and coastal emerald tones, subtle organic film grain, clean sunlit dynamic range, natural skin tones',
  },
  {
    id: 'scifi-line', name: 'Sci-Fi Line Art', cat: '2d', img: '/film-styles/scifi-line.webp', hint: 'Detailed architectural anime',
    look: 'meticulous 2D sci-fi line-art animation (never 3D CGI): ultra-fine architectural pen inkwork, moody slate-and-teal painted urban streets, glowing warm signal accents, crisp cinematic layout',
  },
  {
    id: 'tezuka-cartoon', name: 'Tezuka Cartoon', cat: '2d', img: '/film-styles/tezuka-cartoon.webp', hint: 'Classic storybook cel',
    look: 'classic mid-century hand-drawn 2D Japanese animation: expressive bold ink lines, luminous azure painted cloudscapes, graceful storybook character acting, warm nostalgic hand-painted cel color',
  },
  {
    id: 'cel-90s', name: '90s Cel Animation', cat: '2d', img: '/film-styles/cel-90s.webp', hint: 'Retro 1990s hand-painted cel',
    look: 'authentic 1990s 2D Japanese anime sakuga cel animation (never 3D CGI): rich hand-painted gouache backgrounds, crisp ink linework, warm twilight cel shading, subtle analog film halation and grain',
  },
  {
    id: 'vivid-manga', name: 'Vivid Japanese Manga', cat: '2d', img: '/film-styles/vivid-manga.webp', hint: 'Electric chromatic manga',
    look: 'explosive vivid Japanese action manga 2D animation (never 3D CGI): bold heavy ink crosshatching, hyper-saturated violet, gold and crimson aura bursts, kinetic speedlines, dramatic heroic low angles',
  },
  {
    id: 'dark-shonen', name: 'Dark Shonen Manga', cat: '2d', img: '/film-styles/dark-shonen.webp', hint: 'Ink-wash & screentone',
    look: 'intense dark shonen manga 2D animation (never 3D CGI): razor-sharp monochrome ink linework, gritty screentone shading, swirling black ink-wash smoke, stark high-contrast slashes of white light',
  },
  {
    id: 'showa-anime', name: 'Shōwa-Era Anime', cat: '2d', img: '/film-styles/showa-anime.webp', hint: '1980s city-pop OVA',
    look: 'nostalgic 1980s Shōwa-era city-pop 2D OVA anime (never 3D CGI): crisp hand-drawn character silhouettes, neon twilight skyline reflections, pastel magenta and cyan highlights, warm vintage cel grain',
  },
  {
    id: 'eastern', name: 'Eastern Fantasy', cat: 'live', img: '/film-styles/eastern.webp', hint: 'Painterly xianxia cinema',
    look: 'lush painterly Eastern fantasy live-action cinema: misty emerald peaks, flowing silk robes, warm lantern-lit courtyards, drifting golden spirit petals, clean full-frame widescreen',
  },
  {
    id: 'clay', name: 'Clay / Stop-Motion', cat: '3d', img: '/film-styles/clay.webp', hint: 'Handcrafted claymation',
    look: 'tactile handcrafted claymation stop-motion: subtle sculpted clay textures, warm miniature studio sets, charming physical frame-by-frame animation, macro shallow depth of field',
  },
];

const STYLE_ALIASES = {
  cinema: 'glossy-american',
  anime: 'cel-90s',
  retro: 'american-boom',
  cyber: 'retro-neon',
  'stylized-3d': 'cartoon-3d',
  commercial: 'hollywood-tech',
};
export const styleOf = (id) => {
  const key = STYLE_ALIASES[id] || id;
  return STYLES.find((s) => s.id === key) || null;
};

// (2026-12-02) All 12 exact Dreamina Drama Studio Skills — available in the composer Skills popover, / Skill pills,
// inside active Film Studio projects (Run AI Skill), AND via AGI Studio's remote MCP server. Server reads .brief by id only.
export const SKILLS = [
  {
    id: 'narrated-drama',
    name: 'Narrated Drama Scriptwriter',
    label: '/ Narrated Drama Scriptwriter',
    desc: 'Rewrite your novel or screenplay as a short drama told with punchy hooks, emotional narration & tight dialogue.',
    hint: 'Short drama with hook & narration',
    style: 'glossy-kdrama', kind: 'drama', dialogue: true, flow: 'cuts',
    starter: 'At a rain-streaked train station, an heirloom watch stops the exact second a long-lost partner steps off the train.',
    brief: 'Act as a Narrated Drama Scriptwriter: adapt the premise or screenplay into a binge-worthy short drama opened by an instant 2-second visual hook, weaving concise emotionally charged narration or spoken lines into every turning point, and landing on a memorable cliffhanger or reaction shot.',
  },
  {
    id: 'eastern-mythology',
    name: 'Eastern Mythology',
    label: '/ Eastern Mythology',
    desc: 'Expand or generate from scratch early-stage Eastern mythology & xianxia worlds with silk, mist & lantern spectacle.',
    hint: 'Mythic peaks, silk & spirit light',
    style: 'eastern', kind: 'fantasy', dialogue: true, flow: 'cuts',
    starter: 'A lantern-bearing traveler steps onto a mist-shrouded bridge as floating golden spirit petals awaken an ancient courtyard.',
    brief: 'Act as an Eastern Mythology Drama Director: expand the concept into a poetic mythic xianxia world rich with billowing silk, drifting mountain mist, glowing spirit lanterns, celestial architecture, graceful martial-arts elegance, serene wide reveals paired with soulful close-ups, and traditional flute/guzheng atmospheric sound.',
  },
  {
    id: 'novel-breakdown',
    name: 'Novel Breakdown',
    label: '/ Novel Breakdown',
    desc: 'Breaks down novels and web fiction for adaptation into locked cast, scenes, props and visual shot beats.',
    hint: 'Adapt web fiction into locked shots',
    source: 'script', style: 'glossy-american', kind: 'drama', dialogue: true, flow: 'cuts',
    starter: '',
    brief: 'Act as a Novel Breakdown Adapter: dissect the supplied novel excerpt or web-fiction passage into an adaptable short-drama structure — extract every recurring character, iconic location, and plot-critical prop cleanly, distill inner monologue into visible cinematic acting and tight spoken lines, and preserve story continuity across every shot.',
  },
  {
    id: 'script-doctor',
    name: 'Script Doctor',
    label: '/ Script Doctor',
    desc: 'Diagnoses and optimizes scripts: pinpoints issues with pacing, stakes & dialogue, upgrades shots, and writes Director Notes.',
    hint: 'Diagnose & upgrade pacing + stakes',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    starter: '',
    brief: 'Act as a veteran Script Doctor: diagnose weaknesses in the provided story or script (slow openings, unclear stakes, flat dialogue, weak transitions), sharpen the emotional escalation and payoff across all shots, and write a concise, actionable diagnostic report in `notes` explaining the exact pacing and script fixes you applied.',
  },
  {
    id: 'shot-analysis',
    name: 'Shot-by-Shot Analysis',
    label: '/ Shot-by-Shot Analysis',
    desc: 'Performs shot-by-shot structural analysis of short-drama rhythm, visual hooks, framing variety and continuity handoffs.',
    hint: 'Structural rhythm & shot breakdown',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    starter: '',
    brief: 'Act as a Shot-by-Shot Structural Analyst: engineer every shot for short-drama retention — specify exact shot size progression (Hook → Establishing → Escalation → Payoff), clear camera axis and spatial continuity between `startsFrom` and `endsOn`, and summarize the structural shot-rhythm analysis in `notes` (plus a short craft note in each shot’s `critique`).',
  },
  {
    id: 'clay-render',
    name: 'Clay Render',
    label: '/ Clay Render',
    desc: 'Turns stories or rough clay-model clips into tactile handcrafted stop-motion clay animation with miniature sets.',
    hint: 'Handcrafted stop-motion claymation',
    style: 'clay', kind: 'comedy', dialogue: false, flow: 'cuts',
    starter: 'A determined clay pastry chef chases a mischievous rolling frosting ball through a cozy miniature bakery kitchen.',
    brief: 'Act as a Clay Render Stop-Motion Director: direct every shot in tactile handcrafted claymation style with visible sculpted clay micro-textures, cozy miniature practical studio lighting, expressive stop-motion physical comedy and micro-movements, shallow macro depth of field, and charming acoustic foley.',
  },
  {
    id: 'video-retouching',
    name: 'Partial Video Retouching',
    label: '/ Partial Video Retouching',
    desc: 'Plans targeted visual restyling, lighting polish & designated region retouching for uploaded clips or remake shots.',
    hint: 'Targeted clip restyle & polish',
    source: 'remake', style: null, kind: 'drama', dialogue: false, flow: 'cuts',
    starter: 'Keep the subject’s performance and camera timing intact while transforming the rainy alley lighting into warm golden neon twilight.',
    brief: 'Act as a Partial Video Retouching & VFX Supervisor: keep core subject blocking, timing, and composition faithfully anchored while specifying exact targeted visual enhancements (lighting relight, wardrobe/set texture polish, weather atmosphere, background replacement, or style transfer) cleanly for each shot, and summarize the retouching plan in `notes`.',
  },
  {
    id: 'emotion-director',
    name: 'Emotion Director',
    label: '/ Emotion Director',
    desc: 'Transforms raw outlines or scripts into deeply felt performances with micro-expressions, pauses & emotional subtext.',
    hint: 'Deepen acting & micro-expressions',
    style: 'kdrama-glow', kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true,
    starter: 'Across a sunlit café table, two former best friends recognize each other but pretend they are strangers until one drops a familiar key.',
    brief: 'Act as an Emotion Director: transform raw plot beats into deeply human screen performances — choreograph subtle eye contact, breath catches, trembling hands, meaningful silences before spoken lines, intimate close-up reactions, and emotionally swelling soundscapes so viewers feel every shift in subtext.',
  },
  {
    id: 'cinematography-enhancer',
    name: 'Cinematography Enhancer',
    label: '/ Cinematography Enhancer',
    desc: 'Elevates camera position, composition, camera movement, lens depth and practical lighting across every shot.',
    hint: 'Upgrade framing, lighting & camera',
    style: 'glossy-american', kind: 'trailer', dialogue: true, flow: 'cuts',
    inProject: true,
    starter: 'Inside a rain-slicked observatory dome at midnight, a lone astronomer turns as a beam of silver starlight cuts across the brass telescope.',
    brief: 'Act as a Master Cinematographer (DP): elevate every shot with motivated camera blocking, foreground-midground-background depth layering, deliberate dolly/steadicam/crane moves, sculpted key/rim/practical lighting ratios, crisp edge-to-edge widescreen framing, and cohesive color continuity — summarize key DP upgrades in `notes`.',
  },
  {
    id: 'prop-optimization',
    name: 'Prop Size Optimization',
    label: '/ Prop Size Optimization',
    desc: 'Automatically detects proportion, scale & placement continuity issues between characters and key props across shots.',
    hint: 'Fix prop scale & visual continuity',
    style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    starter: '',
    brief: 'Act as a Prop & Continuity Supervisor performing Prop Size Optimization: explicitly lock realistic physical dimensions, hand-grip scale, exact placement, and material color of every key prop relative to characters across all shots so objects never shrink, grow, vanish, or swap hands between cuts, and list the scale/continuity rules locked in `notes`.',
  },
  {
    id: 'clip-scoring',
    name: 'Clip Scoring',
    label: '/ Clip Scoring',
    desc: 'Evaluates the quality of every storyboard shot (1–10 score + targeted upgrade advice) for hooks, pacing & visual craft.',
    hint: 'Score shots 1–10 + upgrade tips',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true, scores: true,
    starter: '',
    brief: 'Act as a Short-Drama Executive Producer running Clip Scoring: evaluate and upgrade every shot for visual hook strength, continuity, lighting/composition, and emotional clarity. For EVERY shot you MUST assign a realistic integer `score` from 1 to 10 and a concise 1-sentence `critique` explaining why and how the upgraded prompt improves it, plus an overall film verdict in `notes`.',
  },
  {
    id: 'creative-script',
    name: 'Creative Script Generation',
    label: '/ Creative Script Generation',
    desc: 'Upload reference materials or describe your story idea to generate an original high-retention mini-drama from scratch.',
    hint: 'Original high-retention mini-drama',
    style: 'glossy-american', kind: 'drama', ratio: '9:16', dialogue: true, flow: 'cuts',
    starter: 'Inside a sunlit glass elevator, a courier trades a glowing silver briefcase with a stranger right before the doors reveal who they really are.',
    brief: 'Act as a Creative Short-Drama Showrunner: generate a fresh, high-retention original mini-drama with an unforgettable opening hook in Shot 1, crisp escalating conflict in the middle beats, vivid visual storytelling tailored to any uploaded reference materials, and a sharp emotional twist or reveal in the final shot.',
  },
];

const SKILL_ALIASES = {
  'eastern-fantasy': 'eastern-mythology',
  'script-breakdown': 'novel-breakdown',
  'clay-story': 'clay-render',
  'anime-sakuga': 'cinematography-enhancer',
  'twist-drama': 'creative-script',
  'luxury-ad': 'cinematography-enhancer',
};
export const skillOf = (id) => {
  const key = SKILL_ALIASES[id] || id;
  return SKILLS.find((s) => s.id === key) || null;
};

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
