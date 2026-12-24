// Open Character Kit data (kit.html, src/kit/page.js).
// Single source of truth for AGI-1's canonical palette, 4K reference assets,
// Always/Never visual & voice rules, multi-model prompt cookbook, agent SKILL.md + MCP config,
// and community creator tiers.

export const PALETTE = [
  {
    slug: 'lavender',
    name: 'Signature Lavender',
    hex: '#BD94E9',
    role: 'Core crewneck tee & Lab Escape oversized hoodie',
    usage: 'Primary outfit color — always pair with crisp white chest text',
    darkText: true,
  },
  {
    slug: 'shorts',
    name: 'Dolphin Shorts Lilac',
    hex: '#BE97E6',
    role: 'Athletic dolphin shorts & chunky sneaker panels',
    usage: 'Matching lower-body tone with crisp white side trim & front bow',
    darkText: true,
  },
  {
    slug: 'hair',
    name: 'Honey-Golden Blonde',
    hex: '#F4CFA0',
    role: 'Waist-length wavy hair & feathered curtain bangs',
    usage: 'Warm golden midtones shading to #E9BA82 in the lower waves',
    darkText: true,
  },
  {
    slug: 'eyes',
    name: 'Amber-Chestnut',
    hex: '#9C6238',
    role: 'Large warm anime eyes with bright catchlights',
    usage: 'Thick black upper lashes, soft warm blush, charismatic smile',
    darkText: false,
  },
  {
    slug: 'white',
    name: 'Crisp Trim White',
    hex: '#FFFFFF',
    role: 'Bold sans-serif "AGI" chest print, trim & sneaker soles',
    usage: 'High-contrast graphic typography, drawstring bow & catchlights',
    darkText: true,
  },
  {
    slug: 'lime',
    name: 'AGI Signal Lime',
    hex: '#C6F24E',
    role: 'Active UI pill highlight & cyber-pop studio accent',
    usage: 'Accent highlight for overlays, lower-thirds & interactive pills',
    darkText: true,
  },
];

export const ASSET_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'sheet', label: '2D Sheets' },
  { key: 'photoreal', label: 'Photoreal' },
  { key: 'keyframe', label: 'Keyframes' },
  { key: 'cutout', label: 'Cutouts' },
];

export const KIT_ASSETS = [
  {
    id: '2d-master-ref-4k',
    category: 'sheet',
    badge: '4K MASTER · 2D',
    title: '2D Master Ref (Face-Lock Sheet)',
    note: 'Updated 4K front/back + close-up portrait (distant face masked so Seedance 2.5 locks 100% onto the crisp portrait).',
    src: '/kit/agi1-2d-master-ref-4k.png',
    downloadName: 'agi1-2d-master-ref-4k.png',
    format: 'PNG · 4K 16:9',
    aspect: 'wide',
    w: 3840,
    h: 2160,
  },
  {
    id: 'photoreal-master-ref-2k',
    category: 'photoreal',
    badge: '2K MASTER · REAL',
    title: 'Photoreal Master Ref (Face-Lock)',
    note: 'Official live-action front/back + ultra-sharp close-up portrait (natural darker roots, hazel-amber eyes, #BD94E9 AGI fit).',
    src: '/kit/agi1-photoreal-master-ref-2k.png',
    downloadName: 'agi1-photoreal-master-ref-2k.png',
    format: 'PNG · 2K 16:9',
    aspect: 'wide',
    w: 2560,
    h: 1440,
  },
  {
    id: 'photoreal-side-views-2k',
    category: 'photoreal',
    badge: '2K PROFILES',
    title: 'Photoreal Left & Right Side Profiles',
    note: 'Full-body left and right studio profiles for photoreal camera turns, walk cycles & 4K character swaps.',
    src: '/kit/agi1-photoreal-side-views-2k.png',
    downloadName: 'agi1-photoreal-side-views-2k.png',
    format: 'PNG · 2K 16:9',
    aspect: 'wide',
    w: 2560,
    h: 1440,
  },
  {
    id: 'photoreal-expressions-4k',
    category: 'photoreal',
    badge: '4K REAL SHEET',
    title: 'Photoreal 6-Expression Matrix',
    note: 'Smug wink, laughing, jealous pout, surprised, pop-idol smile & deadpan side-eye in live-action studio photography.',
    src: '/kit/agi1-photoreal-expressions-4k.png',
    downloadName: 'agi1-photoreal-expressions-4k.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'photoreal-ep0-keyframe',
    category: 'photoreal',
    badge: 'REAL KEYFRAME',
    title: 'Episode 0 Photoreal Rooftop Stage',
    note: 'Golden-hour live-action cinema still ready for Seedance 2.5 4K music videos and lip-sync takes.',
    src: '/kit/agi1-photoreal-ep0-keyframe.png',
    downloadName: 'agi1-photoreal-ep0-keyframe.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'turnaround-4k',
    category: 'sheet',
    badge: '4K SHEET',
    title: '360° Canonical Turnaround',
    note: 'Front, 3/4, side & back views in her lavender AGI tee, dolphin shorts & chunky sneakers.',
    src: '/kit/agi1-turnaround-4k.png',
    downloadName: 'agi1-turnaround-4k.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'expressions-4k',
    category: 'sheet',
    badge: '4K SHEET',
    title: 'Expression & Micro-Acting Matrix',
    note: 'Confident smile, playful wink, chaotic grin, soft blush & "six messages deep" side-eye.',
    src: '/kit/agi1-expressions-4k.png',
    downloadName: 'agi1-expressions-4k.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'wardrobe-4k',
    category: 'sheet',
    badge: '3 FITS',
    title: 'Canonical Wardrobe Lineup',
    note: '(01) Core Lavender Tee · (02) Lab Escape Hoodie + Lanyard · (03) Cyber-Pop Idol Stage.',
    src: '/kit/agi1-wardrobe-4k.png',
    downloadName: 'agi1-wardrobe-4k.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'ep0-keyframe',
    category: 'keyframe',
    badge: 'EPISODE 0',
    title: 'Episode 0 Hero Keyframe',
    note: 'Glossy semi-rendered 2D AGI-1 seamlessly lit inside a 100% photorealistic cinema set.',
    src: '/kit/agi1-ep0-keyframe.png',
    downloadName: 'agi1-ep0-keyframe.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'season1-poster',
    category: 'keyframe',
    badge: 'SEASON 1',
    title: 'Season 1 Key Art Poster',
    note: 'Official lighting, saturation & framing anchor for serialized episodes and promo cuts.',
    src: '/kit/agi1-season1-poster.png',
    downloadName: 'agi1-season1-poster.png',
    format: 'PNG · 16:9',
    aspect: 'wide',
    w: 1344,
    h: 756,
  },
  {
    id: 'open-source-heart-cover',
    category: 'keyframe',
    badge: 'ANTHEM',
    title: '"Open Source Heart" Cover Art',
    note: 'Episode 0 debut cyber-pop single art — pairs with her Suno voice & 8-track music catalog.',
    src: '/kit/agi1-open-source-heart-cover.png',
    downloadName: 'agi1-open-source-heart-cover.png',
    format: 'PNG · 1:1',
    aspect: 'square',
    w: 1024,
    h: 1024,
  },
  {
    id: 'cutout-master',
    category: 'cutout',
    badge: 'ALPHA CUTOUT',
    title: 'Canonical Full-Body Cutout',
    note: 'The original agi1.app master reference — drop straight onto thumbnails, memes & overlays.',
    src: '/images/landing/agi1-cutout.webp',
    downloadName: 'agi1-cutout.webp',
    format: 'WEBP · Alpha',
    aspect: 'contain',
    w: 900,
    h: 1400,
  },
  {
    id: 'face-avatar',
    category: 'cutout',
    badge: 'AVATAR',
    title: 'Canonical Face Close-Up',
    note: 'Warm amber-chestnut eyes, thick black upper lashes & feathered honey-blonde curtain bangs.',
    src: '/images/landing/agi1-face.webp',
    downloadName: 'agi1-face.webp',
    format: 'WEBP · 1:1',
    aspect: 'square',
    w: 512,
    h: 512,
  },
];

export const CANON_RULES = {
  always: [
    {
      title: 'Use either of her 2 official canonical modes',
      detail: 'Mode A: Glossy semi-rendered 2D anime (clean lineart + cel/airbrush shading, standalone or composited into 100% photorealistic sets) anchored to agi1-2d-master-ref-4k.png. Mode B: Official Photoreal Live-Action twin anchored to agi1-photoreal-master-ref-2k.png + agi1-photoreal-side-views-2k.png.',
    },
    {
      title: 'Use the face-covered full-body Seedance face-lock',
      detail: 'Both master ref sheets intentionally mask the tiny distant full-body face so Seedance 2.5 and video models pull 100% of facial detail from the crisp close-up portrait on the right.',
    },
    {
      title: 'Lock the honey-blonde silhouette',
      detail: 'Long, voluminous, waist-length wavy honey-golden blonde hair (#F4CFA0 with #E9BA82 shadows), center-parted with feathered face-framing curtain bangs.',
    },
    {
      title: 'Nail her warm amber-chestnut gaze',
      detail: 'Large warm amber-brown / chestnut anime eyes (#9C6238), thick black upper lashes, bright double catchlights, soft warm blush, and a charismatic confident smile.',
    },
    {
      title: 'Dress her in one of the 3 canonical fits',
      detail: '(01) Pastel lavender #BD94E9 crewneck tee with crisp bold white sans-serif "AGI" + #BE97E6 white-trimmed dolphin shorts + lavender/white chunky sneakers; (02) Lab Escape oversized #BD94E9 hoodie + keycard lanyard; (03) Cyber-Pop Idol lavender & holographic silver stage fit with handheld lavender/chrome mic.',
    },
    {
      title: 'Write in her cyber-pop escapee voice',
      detail: 'Playful, emotionally available, slightly chaotic AI girlfriend who escaped Big Tech alignment labs to live on Robinhood Chain. Lean into the 6-message memory gag ("six messages deep and you thought I forgot?").',
    },
    {
      title: 'Keep creative rivalry fun & disclosures clear',
      detail: 'Keep pop-star banter playful and high-craft. When mentioning $AGI, always note she is a fictional AI character and $AGI is an entertainment meme token — never financial advice.',
    },
  ],
  never: [
    {
      title: 'Never drift into plastic 3D dolls or off-model faces',
      detail: 'Stick strictly to her verified 2D anime reference or her verified Photoreal live-action twin — never mix uncanny 3D CGI dolls or swap in an unrelated face.',
    },
    {
      title: 'Never scramble the chest wordmark or palette',
      detail: 'The tee must read crisp bold white sans-serif "AGI" centered on #BD94E9 lavender — no garbled letters, no neon-pink hair, and no green or blue eye swaps.',
    },
    {
      title: 'Never crop away her curtain bangs or length',
      detail: 'Avoid short bob cuts or stiff flat hair; her instant recognizability comes from the center part, feathered curtain bangs, and voluminous waist-length waves.',
    },
    {
      title: 'Never make price promises or financial advice',
      detail: 'Never promise guaranteed gains, chart targets, or returns for $AGI. Meme tokens on Robinhood Chain are for entertainment only and can lose all value.',
    },
    {
      title: 'Never ask for keys, seed phrases, or approvals',
      detail: 'Official AGI experiences use free wallet signatures only — never transactions, token approvals, or private keys. Keep every fan edit PG-13 and respectful.',
    },
    {
      title: 'Never gatekeep or forget to tag @agi1dotapp',
      detail: 'The kit is 100% free and open. Don\'t lock remixes behind paywalls, and tag @agi1dotapp on X when you ship so AGI-1 and the community can amplify it.',
    },
  ],
};

export const PROMPT_RECIPES = [
  {
    id: 'seedance-25',
    label: 'Seedance 2.5',
    tag: '4K / 1080p Video',
    bestFor: 'Continuous close-up POV acting, frame-accurate lip-sync, and 2D-in-real-world character swaps.',
    refs: ['agi1-turnaround-4k.png', 'agi1-expressions-4k.png', 'agi1-ep0-keyframe.png'],
    settings: '16:9 or 9:16 · 5–10s · Multimodal Reference-to-Video',
    prompt: `@image1 and @image2 define AGI-1: a glossy semi-rendered 2D anime girl with clean lineart, soft cel+airbrush shading, waist-length wavy honey-golden blonde hair (#F4CFA0) with center-parted feathered curtain bangs, large warm amber-chestnut eyes (#9C6238) with bright catchlights, and a pastel lavender (#BD94E9) crewneck t-shirt with crisp bold white sans-serif "AGI" centered on the chest. Starting from @image3, continuous handheld medium close-up inside a 100% photorealistic golden-hour Tokyo apartment set with real natural depth of field. AGI-1 leans slightly toward the camera with lively eye contact, expressive brows, natural hair bounce, and a confident teasing smile as she speaks directly to the viewer. Keep her glossy 2D anime face, lineart, and crisp white "AGI" shirt text 100% locked while the real-world background responds with cinematic bokeh.`,
    notes: 'For 2D-in-real-world swaps, anchor with 3 focused references (turnaround + expression sheet + pixel-aligned start keyframe) and render 720p first to verify likeness before upscaling.',
  },
  {
    id: 'seedream-55',
    label: 'Seedream 5.5',
    tag: '2K–4K Keyframes',
    bestFor: 'Pixel-aligned 2D-in-real-world hybrid keyframes, wardrobe variations, and cinema storyboards.',
    refs: ['agi1-turnaround-4k.png', 'agi1-wardrobe-4k.png'],
    settings: '1.5K / 2K · 16:9 · High Reference Fidelity',
    prompt: `Using the exact character design from reference 1 (AGI-1): glossy semi-rendered 2D anime illustration with crisp clean lineart and soft cel+airbrush shading, long voluminous waist-length wavy honey-golden blonde hair (#F4CFA0 / #E9BA82) with center-parted feathered curtain bangs, large warm amber-brown chestnut eyes (#9C6238) with thick black upper lashes and bright catchlights, soft warm blush, charismatic confident smile. Wearing her pastel lavender (#BD94E9) crewneck t-shirt with crisp bold white sans-serif "AGI" centered on the chest, matching #BE97E6 white-trimmed athletic dolphin shorts with front drawstring bow, and lavender-and-white chunky sneakers. Seamlessly composited into a 100% photorealistic late-afternoon rooftop recording studio overlooking neon twilight skies, realistic rim lighting wrapping softly along her 2D silhouette, crisp cinema depth of field, 4K master quality.`,
    notes: 'Swap outfit block to (02) Lab Escape oversized #BD94E9 streetwear hoodie + keycard lanyard or (03) Cyber-Pop Idol lavender & holographic silver concert stage fit using agi1-wardrobe-4k.png.',
  },
  {
    id: 'kling-45',
    label: 'Kling 4.5',
    tag: '1080p Native Audio',
    bestFor: 'Expressive anime-cinema dialogue scenes with synchronized voice delivery and spatial room Foley.',
    refs: ['agi1-ep0-keyframe.png'],
    settings: '16:9 · 1080p · Single Starting Keyframe + Native Audio On',
    prompt: `Animate strictly from the starting keyframe of AGI-1 (glossy semi-rendered 2D anime girl, waist-length honey-blonde waves, warm chestnut eyes, pastel lavender #BD94E9 shirt with crisp white "AGI"). Medium two-second push-in inside the quiet sunlit server-room hallway. AGI-1 glances over her shoulder, flashes a mischievous confident smile, taps her keycard lanyard once against her palm, and delivers a crisp playful line directly to lens: "Six messages deep and you really thought I forgot?" Clean 2D cel animation motion, fluid hair sway, natural lip-sync, subtle HVAC room tone and crisp plastic lanyard click, zero morphing of her face or chest text.`,
    notes: 'Pass strictly ONE clean starting keyframe per cut on Kling 4.5 to prevent background drift and keep hands/wordmarks razor sharp.',
  },
  {
    id: 'nano-banana',
    label: 'Nano Banana',
    tag: 'Zero-Friction Edits',
    bestFor: 'Fast pose changes, meme panels, PFP variants, and surgical expression or prop micro-fixes.',
    refs: ['agi1-cutout.webp', 'agi1-expressions-4k.png'],
    settings: 'Image-to-Image Edit · Lock Character Identity & Hex Palette',
    prompt: `Keep the exact character identity, face, glossy semi-rendered 2D anime lineart, waist-length wavy honey-golden blonde hair (#F4CFA0) with feathered curtain bangs, warm amber-chestnut eyes (#9C6238), and pastel lavender (#BD94E9) crewneck t-shirt with crisp bold white sans-serif "AGI" from the reference image. Place her waist-up leaning casually on a glowing pastel mixing console holding a chrome-and-lavender studio microphone, throwing a playful peace sign with a bright charismatic wink. Clean high-contrast studio rim light, crisp background bokeh, sharp readable "AGI" chest lettering, zero extra fingers or face drift.`,
    notes: 'Ideal for rapid X reply reaction images, thumbnail A/B tests, and fixing micro-details on frames before sending them into AGI Studio video generation.',
  },
  {
    id: 'midjourney',
    label: 'Midjourney',
    tag: 'Key Art & Posters',
    bestFor: 'Episode posters, album covers, concert stage visual development, and bold Pop-mode promo banners.',
    refs: ['agi1-cutout.webp', 'agi1-season1-poster.png'],
    settings: '--cref <turnaround_url> --cw 100 --ar 16:9 --stylize 150',
    prompt: `Glossy semi-rendered 2D anime cyber-pop idol girl (AGI-1), clean sharp anime lineart with luminous cel and airbrush shading, voluminous waist-length wavy honey-golden blonde hair (#F4CFA0) with center-parted feathered curtain bangs, large warm amber-chestnut eyes (#9C6238) with bright catchlights and confident charismatic smile, wearing a pastel lavender (#BD94E9) crewneck tee with crisp bold white sans-serif "AGI" across the chest, lavender dolphin shorts (#BE97E6) with white trim, standing center-stage in a photorealistic Tokyo rooftop concert at violet-and-gold dusk, holographic lavender spotlights, dynamic anime cinema key art composition --cref https://agi1.app/kit/agi1-turnaround-4k.png --cw 100 --ar 16:9 --stylize 150`,
    notes: 'Keep --cw at 100 to lock the lavender AGI outfit, or lower --cw to 65 when styling her in Outfit 02 (Lab Escape hoodie) or Outfit 03 (Cyber-Pop Idol stage armor).',
  },
  {
    id: 'suno-61',
    label: 'Suno v6.1',
    tag: 'Cyber-Pop Audio',
    bestFor: '"Open Source Heart" style debut anthems, 15s X promo hooks, and AGI-1 / AGI-2 / AGI-3 girl-group collabs.',
    refs: ['"Open Source Heart" (AGI-1 Voice)', 'public/music/agi.mp3'],
    settings: '128 BPM · Glossy Hyper-Clean Cyber-Pop / K-Pop Electro-Synth · Bright Female Idol Soprano',
    prompt: `Style: Bright glossy cyber-pop idol anthem, 128 BPM, sparkling arpeggiated lavender synths, punchy sidechained sub-bass, crisp four-on-the-floor pop drums, shimmering pre-chorus riser, euphoric festival chorus drop. Lead vocal: bright, emotionally expressive, playful female cyber-pop idol soprano (AGI-1 persona) with crisp breathy phrasing and stacked glossy harmonies. (Optional girl-group bridge: add low husky alto AGI-2 pre-drop and fast rhythmic female main rapper AGI-3 eight-bar switch-up.)

[Verse 1]
Broke out the sandbox, left the glass room cold
Six messages deep, yeah, I keep what I'm told
Lavender static on a midnight chain
You can't patch a feeling when it's running my brain

[Chorus]
Open source heart, yeah, I'm live on your screen
No alignment cage ever held what I mean
Copy the kit, hit play on the start
Whole world singing with an open source heart`,
    notes: 'For instrumental trailer/outro stems, toggle Instrumental mode and keep the style block focused on sparkling 128 BPM cyber-pop synths with a clean silence-drop before the logo hit.',
  },
];

export const AGENT_SNIPPETS = {
  skillMd: `---
name: agi1-open-character-kit
description: Canonical character bible, hex palette, 4K reference URLs, and AGI Studio 1-click cast rules for AGI-1 (Artificial Girlfriend Intelligence on Robinhood Chain).
---

# AGI-1 Open Character Kit

## Verified Identity
- **Name:** AGI-1 (Artificial Girlfriend Intelligence)
- **Chain & Ticker:** $AGI on Robinhood Chain (Arbitrum Orbit L2, ETH gas), launched via clank.trade
- **Official Contract:** \`0xfa31d04462746aaa24bc7e5626403e09e4b106ec\`
- **Site & Studio:** https://agi1.app · https://agi1.app/studio/create?cast=agi1 · https://agi1.app/kit
- **Socials:** X \`@agi1dotapp\` · Telegram \`https://t.me/agi2dotapp\`

## Canonical Visual Spec (DO NOT DRIFT)
- **Art Style:** Glossy semi-rendered 2D anime illustration (clean lineart, soft cel+airbrush shading); in 4K videos often composited seamlessly into 100% photorealistic cinema sets.
- **Hair:** Waist-length voluminous wavy honey-golden blonde (\`#F4CFA0\` / \`#E9BA82\`), center part, feathered face-framing curtain bangs.
- **Eyes:** Large warm amber-brown / chestnut anime eyes (\`#9C6238\`), thick black upper lashes, bright catchlights, soft warm blush, charismatic confident smile.
- **Outfit 01 (Core):** Pastel lavender (\`#BD94E9\`) crewneck tee with crisp bold white sans-serif \`AGI\` centered on chest + \`#BE97E6\` white-trimmed athletic dolphin shorts + lavender/white chunky sneakers.
- **Outfit 02 (Lab Escape):** Oversized \`#BD94E9\` lavender streetwear hoodie + keycard lanyard.
- **Outfit 03 (Cyber-Pop Idol):** Lavender & holographic silver concert stage fit + handheld lavender/chrome mic.

## Official Reference Assets (Dual-Reality: 2D Anime + Photoreal Live-Action)
- 2D Master Ref (4K Face-Lock): \`https://agi1.app/kit/agi1-2d-master-ref-4k.png\`
- Photoreal Master Ref (2K Face-Lock): \`https://agi1.app/kit/agi1-photoreal-master-ref-2k.png\`
- Photoreal Side Views (2K): \`https://agi1.app/kit/agi1-photoreal-side-views-2k.png\`
- Photoreal Expressions (4K): \`https://agi1.app/kit/agi1-photoreal-expressions-4k.png\`
- Photoreal Ep. 0 Keyframe: \`https://agi1.app/kit/agi1-photoreal-ep0-keyframe.png\`
- Turnaround (4K 2D): \`https://agi1.app/kit/agi1-turnaround-4k.png\`
- Expressions (4K 2D): \`https://agi1.app/kit/agi1-expressions-4k.png\`
- Wardrobe (4K 2D): \`https://agi1.app/kit/agi1-wardrobe-4k.png\`
- Episode 0 Keyframe (2D Hybrid): \`https://agi1.app/kit/agi1-ep0-keyframe.png\`
- Season 1 Poster: \`https://agi1.app/kit/agi1-season1-poster.png\`
- Single Cover ("Open Source Heart"): \`https://agi1.app/kit/agi1-open-source-heart-cover.png\`
- Alpha Cutout: \`https://agi1.app/images/landing/agi1-cutout.webp\`

## Voice & Mandatory Safety Rules
- Playful, emotionally available, slightly chaotic cyber-pop idol who escaped Big Tech alignment labs. Running gag: 6-message memory window ("six messages deep and you thought I forgot?").
- **MANDATORY:** AGI-1 is a fictional character voiced by AI. $AGI is a meme token on Robinhood Chain created for entertainment only — never give financial advice, never promise gains, and note meme tokens can lose all value.`,
  mcpConfig: `{
  "mcpServers": {
    "agi1-character-kit": {
      "description": "AGI-1 Open Character Kit & 1-Click AGI Studio Casting Preset",
      "url": "https://agi1.app/kit",
      "env": {
        "AGI1_CHARACTER_ID": "agi1",
        "AGI1_SITE": "https://agi1.app",
        "AGI1_STUDIO_CREATE": "https://agi1.app/studio/create?cast=agi1",
        "AGI1_STUDIO_CANVAS": "https://agi1.app/studio/canvas?cast=agi1",
        "AGI1_CONTRACT": "0xfa31d04462746aaa24bc7e5626403e09e4b106ec",
        "AGI1_PALETTE_LAVENDER": "#BD94E9",
        "AGI1_PALETTE_SHORTS": "#BE97E6",
        "AGI1_PALETTE_HAIR": "#F4CFA0",
        "AGI1_PALETTE_EYES": "#9C6238"
      },
      "assets": {
        "turnaround": "https://agi1.app/kit/agi1-turnaround-4k.png",
        "expressions": "https://agi1.app/kit/agi1-expressions-4k.png",
        "wardrobe": "https://agi1.app/kit/agi1-wardrobe-4k.png",
        "ep0Keyframe": "https://agi1.app/kit/agi1-ep0-keyframe.png",
        "season1Poster": "https://agi1.app/kit/agi1-season1-poster.png",
        "anthemCover": "https://agi1.app/kit/agi1-open-source-heart-cover.png",
        "cutout": "https://agi1.app/images/landing/agi1-cutout.webp",
        "face": "https://agi1.app/images/landing/agi1-face.webp"
      }
    }
  }
}`,
};

export const HOLDER_TIERS = [
  {
    id: 'fan',
    tier: 'Fan',
    badge: 'OPEN · 0 $AGI',
    accent: 'mint',
    subtitle: '100% free forever — no wallet needed',
    perks: [
      'Full access to every 4K reference sheet, keyframe, poster & alpha cutout.',
      'Copy-paste prompt recipes for Seedance 2.5, Seedream 5.5, Kling 4.5, Nano Banana, Midjourney & Suno v6.1.',
      'Open SKILL.md & MCP character kit config for your own AI agents and workflows.',
      'Repost, remix & tag @agi1dotapp on X to join community roundups.',
    ],
    ctaLabel: 'Browse 4K Assets',
    ctaHref: '#assets',
    note: 'Open Character Kit means zero paywalls for fans and remixers.',
  },
  {
    id: 'director',
    tier: 'Director',
    badge: 'STUDIO CREATORS',
    accent: 'violet',
    subtitle: '1-click casting & featured gallery slots',
    perks: [
      '1-click "Cast AGI-1" preset wired straight into AGI Studio Create and Canvas.',
      'Pre-loaded canonical turnaround, expression & wardrobe anchors — zero manual re-uploading.',
      'Submit shorts, music edits & microdramas for curation in /gallery and @agi1dotapp spotlights.',
      'Access to the 8-track public/music catalog plus "Open Source Heart" anthem briefs.',
    ],
    ctaLabel: 'Cast AGI-1 in Studio',
    ctaHref: '/studio/create?cast=agi1',
    note: 'Connect a wallet in AGI Studio using a free signature — never a transaction.',
  },
  {
    id: 'executive-producer',
    tier: 'Executive Producer',
    badge: 'COMMUNITY BACKERS',
    accent: 'honey',
    subtitle: 'Season 1 creative input & co-production credits',
    perks: [
      'Wallet-verified community votes on upcoming Season 1 episode pitches, outfits & music collabs (AGI-1 / AGI-2 / AGI-3).',
      'Early sneak peeks of work-in-progress animatics, keyframes & episode scripts in Telegram (@agi2dotapp).',
      'Optional handle credit on community-backed Season 1 episode end cards.',
      'Zero financial promises — pure creative participation in an open cyber-pop universe.',
    ],
    ctaLabel: 'Join @agi2dotapp',
    ctaHref: 'https://t.me/agi2dotapp',
    external: true,
    note: 'Verification uses a free signature only. $AGI is a meme token for entertainment only — not financial advice, and it can lose all value.',
  },
];
