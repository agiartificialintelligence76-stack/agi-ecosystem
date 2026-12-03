// AGI Film Studio (2026-12-03): curated high-craft short-drama genres, 29 visual styles, 12 specialist Director Skills,
// and prompt detail presets. Pure data: the page shows them, server/vid-boards.js reads .look and .brief by id only
// (never trusting raw client prompt injections), and tests/canvas.test.js verifies every invariant.
// Every example is original, dramatic, concrete, and PG-13: no real public figures, brands, or known characters.

export const KINDS = [
  {
    id: 'drama', name: 'Short drama',
    look: 'prestige streaming short-drama live-action cinema: crisp edge-to-edge widescreen framing, natural expressive skin tones, warm tungsten key against cool slate shadows, 50mm shallow depth of field, motivated handheld and dolly moves, grounded foley and emotional underscore',
    ideas: [
      'In a glass penthouse elevator, a bride reads one text, freezes, and drops her bouquet as her rival steps inside.',
      'At a midnight pawnshop counter, an appraiser opens an antique locket—and realizes the portrait inside is her own.',
      'During a storm blackout, a violinist plays by a hospital window until a long-silent patient finally opens her eyes.',
      'Seconds before a gallery auction closes, an art restorer shines UV light across a masterpiece to expose a forgery.',
      'On the last rainy commuter ferry, a courier slips a brass locker key into a stranger’s coat pocket and vanishes.',
      'Two estranged brothers meet at their father’s shuttered diner and find a sealed letter taped beneath table four.',
    ],
  },
  {
    id: 'anime-fight', name: 'Anime fight',
    look: 'high-budget 2D Japanese anime sakuga (never 3D CGI): crisp hand-drawn ink linework, dramatic cel shading, painted backgrounds, glowing aura ribbons, impact frames, kinetic wind bursts, low-angle whip-pan tracking, and punchy martial-arts SFX',
    ideas: [
      'On a rain-slicked maglev roof, two rival aura fighters clash in cobalt shockwaves that part the storm clouds.',
      'A lone guardian channels golden wind around a fractured sky-bridge to deflect an oncoming obsidian colossus.',
      'Across neon-soaked tenement rooftops, a lightning sprinter weaves between silver energy discs in a high-speed duel.',
      'Inside a crumbling lantern shrine, two martial masters trade swirling emerald gusts that lift roof tiles into orbit.',
      'Above a crimson canyon, a gravity-bending acrobat rebounds off floating boulders to break a crystal barrier.',
      'At twilight inside a sunken bamboo courtyard, a mystic unleashes a spiral of golden leaves that halts a shadow titan.',
    ],
  },
  {
    id: 'trailer', name: 'Movie trailer',
    look: 'epic theatrical blockbuster cinema: clean edge-to-edge widescreen framing (never black vignette or lens barrel), sculpted teal-and-amber contrast, volumetric atmosphere, sweeping crane and tracking cameras, rhythmic visual escalation, and thunderous cinema sound design',
    ideas: [
      'At dawn, an entire harbor town wakes to find the ocean vanished—exposing an intact bronze city miles across the seabed.',
      'A deep-sea salvage diver brushes silt off a sunken cathedral rose window just as warm golden light flares from within.',
      'On a cliffside snow express, the conductor glances out the frosted window and sees falling snow frozen midair outside.',
      'A desert cartographer turns a buried brass astrolabe, bending gravity until ruined temple arches rise out of the dunes.',
      'An orbital botanist unseals a quarantined lunar dome and finds an ancient forest breathing beneath artificial starlight.',
      'Beneath a quiet mountain archive, a junior clerk pulls one wrong lever and wakes a subterranean clockwork metropolis.',
    ],
  },
  {
    id: 'music-video', name: 'Music video',
    look: 'high-fashion editorial music video: clean edge-to-edge framing, bold sodium-vapor and neon color blocking, rhythmic gimbal choreography, crisp backlit silhouettes, selective slow-motion accents, and hypnotic atmospheric textures',
    ideas: [
      'On a rain-drenched helipad at midnight, a vocalist belts the chorus as sweeping searchlights ignite the rising mist.',
      'Inside a chrome midnight subway car, a dancer locks every beat to the strobing amber tunnel lights racing past.',
      'Across a mirrored twilight salt flat, a percussionist strikes glowing drums as crimson smoke plumes bloom behind.',
      'Inside a shattered glass conservatory, a cellist bows through drifting golden embers while rain hammers the skylight.',
      'Through a glowing cyan laundromat at 3 a.m., a solo dancer spins as tumbling machines cast liquid reflections.',
      'Under a desert highway overpass at dusk, a synth performer plays as passing headlights paint golden ribbons in dust.',
    ],
  },
  {
    id: 'ad', name: 'Product ad',
    look: 'luxury broadcast commercial: clean edge-to-edge framing, sculpted studio key and specular rim lighting, razor-sharp 100mm macro textures, ultra-smooth motion-control slider and 120fps hero slow motion, crisp tactile foley SFX, zero logos or text',
    ideas: [
      'A faceted amber perfume flacon rises cleanly through dark silk water as molten golden caustics ripple across glass.',
      'Floating matte-black chronograph gears snap together in razor-sharp macro beneath a sweeping warm tungsten rim light.',
      'Velvet espresso cascades in 120fps slow motion over crystal ice, blooming into luminous mahogany crema swirls.',
      'A sculpted carbon-weave sneaker strikes wet obsidian asphalt in slow motion, launching a luminous crown of droplets.',
      'Brushed titanium headphones levitate through weightless mist as concentric soundwave ripples shimmer in the air.',
      'Single-origin dark chocolate snaps in extreme macro, sending cocoa mist and warm caramel ribbons floating in gold light.',
    ],
  },
  {
    id: 'horror', name: 'Horror',
    look: 'atmospheric PG-13 supernatural suspense thriller (never gore): clean full-frame cinematography, deep inky shadows, cold flickering practical fluorescent light, creeping dolly-in framing, tense quiet negative space, and unsettling creaking ambient sound',
    ideas: [
      'Alone in a 24-hour laundromat, a night clerk watches her own reflection step away from the glass a second too late.',
      'Down a silent 1970s hotel hallway, overhead fluorescent tubes snap dark one by one—racing straight toward the camera.',
      'A stormbound lighthouse keeper sees a brass lantern blinking back in Morse code from a century-old sunken wreck.',
      'Inside a fog-choked mountain cabin, a hiker finds a fresh Polaroid on the mantle showing her asleep five minutes ago.',
      'On a deserted midnight subway platform, an empty silver train opens its doors with wet footprints leading only inside.',
      'At a misty tollbooth, a tired driver notices every clock ticking backward while the radio whispers her own name.',
    ],
  },
  {
    id: 'animals', name: 'Cute animals',
    look: 'heartwarming theatrical live-action cinema: warm golden morning sunlight, creamy natural bokeh, intimate low eye-level tracking shots, vivid expressive micro-behaviors, razor-sharp fur and feather detail, and charming natural foley',
    ideas: [
      'A determined corgi in a mustard raincoat leaps across sunlit cobblestone puddles to rescue a floating red paper boat.',
      'At sunrise, a clever red panda tiptoes along a mossy cedar fence trying to outsmart a garden sprinkler for strawberries.',
      'A wide-eyed calico kitten chases iridescent soap bubbles across a flour-dusted bakery counter as warm croissants rise.',
      'A playful sea otter balances a shimmering abalone shell on its belly while drifting through sunlit emerald kelp waves.',
      'A curious hedgehog navigates a misty glass greenhouse, ducking beneath towering sunflowers to reach a warm sunbeam.',
      'A proud golden retriever trots through an autumn park steering a giant fallen maple branch past a narrow footbridge.',
    ],
  },
  {
    id: 'scifi', name: 'Sci-fi',
    look: 'prestige cinema science fiction: clean edge-to-edge framing, tactile photorealistic hard-surface design, volumetric light shafts, wet neon reflections, sweeping orbital and tracking camera choreography, and immersive futuristic sound design',
    ideas: [
      'Inside a flooded orbital archive, a diver boots a rusted AI core that projects a hologram of Earth turning green.',
      'A nimble courier craft threads tumbling sapphire ice rings around a gas giant to outrun an approaching solar wave.',
      'In a rain-drenched megacity alley, a battered service android shields a stray kitten beneath its glowing thermal cloak.',
      'On a rust-red mesa, an engineer ignites a crystalline weather spire as emerald rainclouds spiral across the sky.',
      'A sleek hover-coupe glides through a bioluminescent glass skyway suspended miles above a nocturnal ocean metropolis.',
      'At sunrise above the cloud layer, colossal brass-and-steel sky islands rotate slowly and lock bridges into alignment.',
    ],
  },
  {
    id: 'fantasy', name: 'Fantasy',
    look: 'lush theatrical high-fantasy cinema: clean full-frame cinematography, painterly golden-hour light shafts, drifting luminous spores, intricate woven textiles and carved stonework, sweeping crane and steadicam movement, and resonant orchestral-ambient SFX',
    ideas: [
      'An apprentice archivist opens a brass-bound grimoire and hundreds of gilt pages fold themselves into glowing paper owls.',
      'At twilight, a lantern-bearing messenger follows a starlight stag across a mist-draped stone waterfall bridge.',
      'Inside a sunken crystal cavern, a weary knight calms a towering sapphire dragon simply by lowering a warm paper lantern.',
      'An alchemist pours liquid moonlight into a dry stone courtyard fountain, waking emerald vines across ancient ruins.',
      'A silk-sailed sky-galleon cuts smoothly through golden thunderclouds toward a floating citadel ringed with waterfalls.',
      'In an autumn mountain courtyard, a wind-weaver traces glowing runes in the air that lift fallen petals into a bridge.',
    ],
  },
  {
    id: 'romance', name: 'Romance',
    look: 'intimate 35mm romantic drama cinema: clean full-frame cinematography, warm sunset rim backlight, creamy shallow depth of field, tender breathing handheld camera, flattering natural skin tones, and evocative rain or city ambience',
    ideas: [
      'Across a sunlit Seoul café, two ex-partners pretend not to recognize each other until one slides back an engraved key.',
      'Caught in a sudden golden downpour on a bridge, two strangers trade a crimson umbrella and laugh under glowing lamps.',
      'At a lantern-lit night market, two childhood friends spot each other through drifting steam and weave the crowd to meet.',
      'Inside a quiet rooftop greenhouse during first snowfall, a couple slow-dances between warm string lights and jasmine.',
      'On the evening coastal ferry, a watercolor artist sketches a smiling stranger—then realizes they are sketching her back.',
      'With ten seconds left on the harbor bell, two travelers sprint down a sunlit pier and leap onto the departing boat.',
    ],
  },
  {
    id: 'comedy', name: 'Comedy',
    look: 'crisp theatrical comedy cinema: clean full-frame framing, bright punchy studio-grade lighting, razor-sharp physical timing, clean wide setups and snappy whip-pan punchlines, expressive reaction close-ups, and playful foley SFX',
    ideas: [
      'A proud pastry chef slides across a marble kitchen trying to save a wobbling five-tier cake on a runaway steel cart.',
      'A smug tabby cat constructs an elaborate pillow-and-book obstacle course to trap a relentless chrome robot vacuum.',
      'A tuxedoed stage magician pulls absurd household objects from a top hat while his unimpressed rabbit watches.',
      'A fearless plaza pigeon hijacks a giant glazed pretzel and leads a frantic baker on a sunlit fountain chase.',
      'Two exhausted movers try to pivot an oversized velvet sofa up a comically tight spiral staircase without waking the cat.',
      'A nervous rookie barista battles a roaring espresso machine that buries the entire café counter in towering milk foam.',
    ],
  },
  {
    id: 'nature', name: 'Nature film',
    look: 'prestige wildlife documentary cinema: clean full-frame cinematography, authentic golden and blue-hour natural light, crisp 400mm telephoto compression, rock-steady tracking and 120fps slow motion, tactile micro-textures, and rich wilderness acoustics',
    ideas: [
      'At first light, a snow leopard steps along a knife-edge Himalayan ridge as gold sunbeams burn away the valley mist.',
      'An emerald hummingbird hovers in crystal 120fps slow motion, scattering sparkling nectar droplets off crimson blooms.',
      'Beneath rippling green northern lights, a pod of humpback whales breaches through mirror-calm Arctic water in unison.',
      'Across a sun-baked red savanna, a matriarch elephant leads her herd calmly beneath a towering indigo monsoon wall.',
      'In the midnight ocean depths, translucent bioluminescent jellyfish pulse like floating glass chandeliers in slow motion.',
      'At violet dusk, a great grey owl glides silently inches above a frost-covered pine meadow with golden eyes locked ahead.',
    ],
  },
  {
    id: 'action', name: 'Action chase',
    look: 'visceral big-budget pursuit cinema: clean edge-to-edge widescreen framing, low-slung chase cameras, high-speed tracking and dynamic whip pans, crisp motion energy, flying rain spray and gravel, gritty atmospheric light, and punchy foley',
    ideas: [
      'A stunt rider on a matte-black electric bike carves rain-slicked neon hairpins while glowing drones give chase.',
      'A parkour courier vaults across terracotta rooftops and clears a sunlit canyon alley just ahead of sweeping spotlights.',
      'At golden hour, a rally coupe drifts cleanly along a winding coastal cliff road, throwing a glittering fan of dust.',
      'A freeride skier drops down a steep sunlit alpine spine, carving through blinding curtains of sparkling powder snow.',
      'A restored silver coupe threads a narrow lantern-lit night market alley, throwing neon reflections across wet stone.',
      'A wingsuit flyer threads a sunlit granite canyon at sunset, skimming pine tips before blooming a bright chute.',
    ],
  },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;

// (2026-12-02) 29 Visual Styles (Official · My styles · Live-action · 2D · 3D)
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

// (2026-12-03) 12 Precision Director Skills — rebuilt with concrete short-drama structure, visual grammar, and craft rules.
// Used in the composer Skills popover, inside the live AI Director Agent chat, AND via AGI Studio's remote MCP server.
// Server reads .brief by id only. Starters are optional ghost/example sparks (never auto-overwriting user prompts).
export const SKILLS = [
  {
    id: 'narrated-drama',
    name: 'Narrated Drama Scriptwriter',
    label: '/ Narrated Drama Scriptwriter',
    desc: 'Turns your original idea or outline into a tight short-drama script with an instant 0–2s hook, subtext dialogue & cliffhanger payoff.',
    hint: 'Tight hook, escalation & cliffhanger',
    style: 'glossy-kdrama', kind: 'drama', dialogue: true, flow: 'cuts',
    promptTip: 'Who wants what, what interrupts them in second 1, and what secret flips the ending.',
    starter: 'In a glass penthouse elevator, a bride checks one text, drops her bouquet, and locks eyes with her rival stepping inside.',
    brief: 'Act as a master Narrated Drama Scriptwriter: craft a precision high-retention micro-drama script. Shot 1 MUST trigger an unmistakable visual conflict within 0–2 seconds (in media res — zero slow arrival or generic exposition). Build a clear 3-beat escalation (Hook → Secret/Reversal → Emotional Cliffhanger), lock exact wardrobe and prop details across every shot, pair one razor-sharp voiceover or whispered spoken line (<10 words with real subtext) with concrete micro-expressions (breath catch, eye-line flick, trembling fingers), and end on a lingering reaction frame that demands Episode 2.',
  },
  {
    id: 'eastern-mythology',
    name: 'Eastern Mythology',
    label: '/ Eastern Mythology',
    desc: 'Directs poetic xianxia & Eastern mythic dramas with floating cloud peaks, silk physics, spirit lanterns & lyrical martial grace.',
    hint: 'Mythic peaks, silk & spirit light',
    style: 'eastern', kind: 'fantasy', dialogue: true, flow: 'cuts',
    promptTip: 'Name the mythic realm, the spiritual relic or vow, and the elemental spectacle.',
    starter: 'On a mist-veiled jade bridge, a banished guardian ignites a spirit lantern that wakes sleeping golden carp in the clouds.',
    brief: 'Act as an Eastern Mythology Drama Director: architect a lush mythic xianxia world with disciplined visual grammar. Anchor each scene in monumental layered depth (foreground fluttering silk sleeves or incense smoke, midground carved stone courtyard or cloud bridge, background misty emerald peaks), specify fluid martial-arts grace and luminous spirit-light physics (golden petals, jade talisman light, rippling water reflections — never violent weapons), alternate sweeping wide majesty with intimate emotional close-ups, and weave guzheng, bamboo flute, and wind-chime ambience into every shot.',
  },
  {
    id: 'novel-breakdown',
    name: 'Novel Breakdown',
    label: '/ Novel Breakdown',
    desc: 'Extracts cast sheets, recurring locations, plot props & visually staged shots directly from a pasted novel chapter or outline.',
    hint: 'Novel excerpt → locked cast & shots',
    source: 'script', style: 'glossy-american', kind: 'drama', dialogue: true, flow: 'cuts',
    promptTip: 'Paste 1–4 paragraphs of your novel or chapter — AI converts internal thoughts into visible screen action.',
    starter: 'Paste a chapter scene here: Elena slides the cracked brass compass across the mahogany desk while Marcus refuses to meet her eyes…',
    brief: 'Act as a Novel Breakdown & Adaptation Showrunner: convert prose and internal monologue into pure visual cinema without losing story truth. Systematically extract every named character (distinct age, hair, wardrobe), recurring location, and plot-critical prop into cast/scenes/props; translate inner thoughts into observable physical acting, eye-lines, and object interactions; preserve exact character relationships and spoken lines; and ensure every shot’s `startsFrom` and `endsOn` carry spatial continuity cleanly from scene beat to scene beat.',
  },
  {
    id: 'script-doctor',
    name: 'Script Doctor',
    label: '/ Script Doctor',
    desc: 'Diagnoses weak hooks, flat dialogue, or muddy pacing in your script, rewrites shots for maximum tension, and logs exact fixes.',
    hint: 'Diagnose & sharpen stakes + pacing',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    promptTip: 'Paste a draft script or run inside your project to cut filler, raise stakes, and tighten every beat.',
    starter: 'Diagnose my scene: two rival architects argue over a blueprint until the lights go out and a hidden design glows on the glass.',
    brief: 'Act as an A-list Script Doctor: audit the supplied story or storyboard ruthlessly for four short-drama killers — slow opening (cut preamble so conflict hits by second 2), on-the-nose dialogue (replace with subtext lines under 9 words), static blocking (give characters concrete physical objectives in every shot), and flat endings (sharpen the final reversal or visual punctuation). Upgrade every shot prompt with crisp timestamped beats, and write a concise 2–3 sentence diagnostic report in `notes` detailing the exact pacing and dramatic fixes applied.',
  },
  {
    id: 'shot-analysis',
    name: 'Shot-by-Shot Analysis',
    label: '/ Shot-by-Shot Analysis',
    desc: 'Engineers deliberate shot-size progression, 180-degree screen direction, match-cuts & retention rhythm across every beat.',
    hint: 'Shot rhythm, axis & cut continuity',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    promptTip: 'Describe your sequence or run inside your project to lock framing variety, screen axis, and cut handoffs.',
    starter: 'Break down a tense 4-shot lobby handoff between a watchmaker and a courier with escalating close-ups and match-cut motion.',
    brief: 'Act as a Shot-by-Shot Continuity & Editing Analyst: design the film as a precision edit map. Enforce purposeful shot-size progression across cuts (e.g., Kinetic Hook Close-Up → Wide Spatial Establisher → Over-the-Shoulder Tension → Heroic Low-Angle / Intimate Payoff), maintain strict screen-direction eyelines and 180-degree axis consistency, write explicit motion-cut handoffs in `startsFrom` and `endsOn`, add a concise craft breakdown in each shot’s `critique`, and summarize the overall rhythm architecture in `notes`.',
  },
  {
    id: 'clay-render',
    name: 'Clay Render',
    label: '/ Clay Render',
    desc: 'Directs tactile handcrafted stop-motion clay animation with sculpted textures, miniature warm lighting & expressive comedic timing.',
    hint: 'Handcrafted stop-motion claymation',
    style: 'clay', kind: 'comedy', dialogue: false, flow: 'cuts',
    promptTip: 'Give a tactile miniature setting and a physical visual gag or heartwarming micro-quest.',
    starter: 'In a cozy candlelit miniature bakery, a tiny clay chef wrestles a mischievous runaway lump of rising bread dough.',
    brief: 'Act as a Stop-Motion Clay Render Director: stage every shot inside a handcrafted miniature set with authentic plasticine clay micro-textures, subtle fingerprint warmth, tactile fabric and wood props, miniature practical studio lamps, shallow 85mm macro depth of field, snappy expressive stop-motion physical comedy and silhouette timing, and playful acoustic foley SFX (squishes, wooden taps, tiny footsteps) with zero generic glossy CGI look.',
  },
  {
    id: 'video-retouching',
    name: 'Partial Video Retouching',
    label: '/ Partial Video Retouching',
    desc: 'Plans surgical visual restyling, lighting relights, weather atmosphere & set upgrades while keeping subject timing locked.',
    hint: 'Targeted clip restyle & relighting',
    source: 'remake', style: null, kind: 'drama', dialogue: false, flow: 'cuts',
    promptTip: 'Upload a clip or frames, then state exactly what stays locked and what lighting, weather, or style changes.',
    starter: 'Keep the subject’s stride and framing locked, but relight the overcast street into wet magenta-gold neon rain at dusk.',
    brief: 'Act as a Senior Finishing & Partial Video Retouching Supervisor: preserve core subject blocking, timing, silhouette, and camera trajectory while specifying exact surgical visual upgrades per shot — motivated key/rim relighting, atmospheric weather (rain mist, drifting snow, golden dust shafts), set-material polish, or cohesive color-grade transformation. Clearly document the locked elements and retouching passes in `notes`.',
  },
  {
    id: 'emotion-director',
    name: 'Emotion Director',
    label: '/ Emotion Director',
    desc: 'Elevates raw plot beats into deeply felt screen performances with micro-expressions, weighted pauses & cinematic intimacy.',
    hint: 'Micro-expressions & human subtext',
    style: 'kdrama-glow', kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true,
    promptTip: 'Share the unspoken feeling between characters — AI choreographs eyes, breath, posture, and silence.',
    starter: 'At a quiet rain-streaked bus stop, an older sister fixes her brother’s collar while hiding the train ticket in her palm.',
    brief: 'Act as an Emotion & Performance Director: transform plot mechanics into unforgettable human acting. Choreograph specific micro-expressions and involuntary physical tells in every shot (hesitant eye contact, breath hitch, jaw tightening, fingers pausing over an object, soft exhale before speaking), build a half-second beat of silence before key spoken lines so dialogue lands with weight, pair warm intimate 85mm close-ups with tender camera drift, and weave subtle room tone and swelling emotional strings.',
  },
  {
    id: 'cinematography-enhancer',
    name: 'Cinematography Enhancer',
    label: '/ Cinematography Enhancer',
    desc: 'Upgrades every shot with motivated lens choices, foreground depth layering, deliberate camera choreography & sculpted lighting.',
    hint: 'Pro lens, depth & lighting craft',
    style: 'glossy-american', kind: 'trailer', dialogue: true, flow: 'cuts',
    inProject: true,
    promptTip: 'Describe your scene or run inside your project to elevate lighting ratios, depth layering, and camera movement.',
    starter: 'Inside a towering midnight observatory dome, a beam of silver moonlight sweeps across brass gears as the astronomer turns.',
    brief: 'Act as an Academy-caliber Director of Photography (DP): upgrade every shot with cinema-grade optical precision. Specify exact motivated camera movement (slow push-in dolly, low-angle steadicam orbit, smooth crane reveal — never aimless floating), foreground-midground-background depth layering, sculpted key/fill/rim practical light ratios, exact lens character (35mm environmental intimacy, 85mm creamy portrait separation, 24mm architectural scale), clean edge-to-edge full-frame composition, and cohesive color continuity across all shots — summarize the DP look rules in `notes`.',
  },
  {
    id: 'prop-optimization',
    name: 'Prop Size Optimization',
    label: '/ Prop Size Optimization',
    desc: 'Locks realistic physical scale, hand-grip proportions, color & placement of every story prop so objects stay consistent across cuts.',
    hint: 'Lock prop scale & placement rules',
    style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true,
    promptTip: 'Run on any prop-driven scene so keys, lockets, letters, or artifacts keep exact scale and hand continuity.',
    starter: 'Keep the palm-sized antique brass pocket watch and its frayed crimson ribbon at exact real-world scale across all four close-ups.',
    brief: 'Act as a Continuity & Prop Scale Supervisor running Prop Size Optimization: audit every recurring prop across all shots and explicitly anchor its real-world dimensions relative to human hands/faces (e.g., palm-sized 5cm watch, shoulder-width leather satchel), exact material finish, color, and which hand or surface holds it at each cut’s `startsFrom` and `endsOn` so objects never shrink, balloon, change color, or teleport between shots. Record the locked prop-scale specs clearly in `notes`.',
  },
  {
    id: 'clip-scoring',
    name: 'Clip Scoring',
    label: '/ Clip Scoring',
    desc: 'Scores every storyboard shot 1–10 on hook power, visual craft & continuity, with sharp per-shot critiques and upgraded prompts.',
    hint: 'Score shots 1–10 + director critique',
    source: 'script', style: null, kind: 'drama', dialogue: true, flow: 'cuts',
    inProject: true, diagnostic: true, scores: true,
    promptTip: 'Run inside your open storyboard (or paste shots) to get honest 1–10 quality scores and targeted rewrites.',
    starter: 'Score my 4-shot neon alley chase on visual hook, lighting consistency, and payoff, then upgrade any weak shots.',
    brief: 'Act as a Short-Drama Executive Producer performing Clip Scoring: evaluate every shot honestly against four criteria — 0–2s visual hook, physical acting clarity, visual/lighting continuity, and emotional payoff. For EVERY shot you MUST output a calibrated integer `score` (1–10, not inflated) and a concrete 1-sentence `critique` identifying the specific craft strength or fix applied, upgrade weak prompts into crisp Seedance-ready direction, and write an overall greenlight verdict in `notes`.',
  },
  {
    id: 'creative-script',
    name: 'Creative Script Generation',
    label: '/ Creative Script Generation',
    desc: 'Co-creates an original high-retention vertical or widescreen mini-drama from your fresh premise or uploaded cast references.',
    hint: 'Fresh high-retention mini-drama',
    style: 'glossy-american', kind: 'drama', ratio: '9:16', dialogue: true, flow: 'cuts',
    promptTip: 'Give 1 original twist, character dynamic, or uploaded cast photo — AI architects the full multi-shot pilot.',
    starter: 'At a grand piano recital, a page-turner notices a coded message written inside the final measure—and plays it herself.',
    brief: 'Act as a Creative Short-Drama Showrunner: develop the user’s fresh premise into a high-retention original pilot designed for instant viewer hook and replay value. Open Shot 1 mid-action on an intriguing visual contrast, define memorable distinct cast roles and one signature recurring visual motif/prop, escalate conflict cleanly in every subsequent shot, tailor staging to any uploaded reference material, and deliver a satisfying emotional reversal or reveal in the closing frame.',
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

// How much each shot's words say: what the AI director writes, max length, and max shots per prompt tier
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

// Quick length presets: shots × seconds (5 to 10 s a shot cuts cleanly)
export const LENGTHS = [
  { id: 10, label: '10 s', shots: 2, seconds: 5 },
  { id: 20, label: '20 s', shots: 4, seconds: 5 },
  { id: 30, label: '30 s', shots: 5, seconds: 6 },
  { id: 60, label: '1 min', shots: 6, seconds: 10 },
];

// (2026-12-03) 6-tab searchable Story Elements picker (1:1 Genre matrix: Themes, Genres, Occupations, Relationships, Vibe, Audience)
export const STORY_ELEMENTS = [
  {
    id: 'themes', label: 'Themes',
    items: [
      'Time loop', 'Rules-based mystery', 'Infinite challenges', 'Escape room', 'Survival expedition', 'Cold case reopened',
      'Identity mystery', 'Amnesia', 'Altered memories', 'Body swap', 'Parallel worlds', 'Future sight',
      'AI awakening', 'NPC awakening', 'Hidden identity', 'Mistaken identity', 'Unequal knowledge', 'Trope subversion',
      'Countdown twist', 'Confined space', 'Secret alliance', 'Second chance',
    ],
  },
  {
    id: 'genres', label: 'Genres',
    items: [
      'Mystery', 'Investigation', 'Supernatural', 'Suspense', 'Science fiction', 'Fantasy',
      'Adventure', 'Urban drama', 'Family', 'Campus', 'Historical', 'Gaming', 'Romance', 'Comedy', 'Action chase',
    ],
  },
  {
    id: 'occupations', label: 'Occupations',
    items: [
      'Ordinary person', 'Student', 'Office worker', 'Doctor', 'Detective', 'Journalist', 'Lawyer', 'Teacher',
      'Scientist', 'Startup founder', 'Artist', 'Courier', 'Chef', 'Architect',
      'Cool & aloof', 'Sharp-tongued', 'Devoted', 'Morally gray', 'Genius', 'Eccentric', 'Assertive', 'Fiercely protective',
    ],
  },
  {
    id: 'relationships', label: 'Relationships',
    items: [
      'Family members', 'Married couple', 'Lovers', 'Childhood friends', 'Partners', 'Mentor & student',
      'Colleagues', 'Boss & subordinate', 'Sworn rivals', 'Teammates', 'Strangers', 'Neighbors',
    ],
  },
  {
    id: 'vibe', label: 'Vibe',
    items: [
      'Mind-bending', 'Plot twists', 'High tension', 'Slow burn', 'Eerie', 'Bizarre',
      'Battle of wits', 'Revelations', 'Healing', 'Warmth', 'Heartbreak', 'Comedy',
    ],
  },
  {
    id: 'audience', label: 'Audience',
    items: ['General audience', 'Female-skewing drama', 'Male-skewing action'],
  },
];

// Compact Popular Features highlight cards on the Film Studio landing page
export const FEATURE_CARDS = [
  { id: 'seedance', title: 'Seedance 2.5', sub: 'Up to 4K cinema, billed at cost.', icon: 'sparkle', action: 'settings' },
  { id: 'scriptwriter', title: 'AI Scriptwriter + MCP', sub: 'Best paired with your own AI.', icon: 'plug', action: 'mcp' },
  { id: 'smart-preview', title: 'Smart Preview', sub: 'Test scenes & pacing fast.', icon: 'eye', action: 'preview' },
  { id: 'remake', title: 'Video Remake', sub: 'Restyle & relight your clips.', icon: 'repeat', action: 'remake' },
  { id: 'skills', title: '12 Director Skills', sub: 'Script Doctor, Scoring & more.', icon: 'wand', action: 'skills' },
];
