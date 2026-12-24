// 1-Click "Cast AGI-1" preset helper for AGI Studio (Create & Canvas).
// Imported by src/kit/page.js and reusable by AGI Studio routes reading ?cast=agi1.

export const AGI1_STUDIO_PRESET = Object.freeze({
  id: 'agi1',
  name: 'AGI-1',
  fullName: 'AGI-1 (Artificial Girlfriend Intelligence)',
  handle: '@agi1dotapp',
  chain: 'Robinhood Chain',
  contract: '0xfa31d04462746aaa24bc7e5626403e09e4b106ec',
  artStyle: 'Glossy semi-rendered 2D anime illustration with clean lineart and soft cel+airbrush shading, composited cleanly into photorealistic cinema sets or full glossy anime worlds.',
  palette: Object.freeze({
    shirt: '#BD94E9',
    shorts: '#BE97E6',
    hair: '#F4CFA0',
    hairShadow: '#E9BA82',
    eyes: '#9C6238',
    trim: '#FFFFFF',
    accent: '#C6F24E',
  }),
  references: Object.freeze([
    {
      id: 'turnaround-4k',
      role: 'turnaround',
      label: '4K Turnaround',
      src: '/kit/agi1-turnaround-4k.png',
    },
    {
      id: 'expressions-4k',
      role: 'expressions',
      label: '4K Expressions',
      src: '/kit/agi1-expressions-4k.png',
    },
    {
      id: 'wardrobe-4k',
      role: 'wardrobe',
      label: '3 Canonical Fits',
      src: '/kit/agi1-wardrobe-4k.png',
    },
    {
      id: 'ep0-keyframe',
      role: 'keyframe',
      label: 'Ep. 0 Keyframe',
      src: '/kit/agi1-ep0-keyframe.png',
    },
    {
      id: 'cutout-master',
      role: 'cutout',
      label: 'Full-Body Cutout',
      src: '/images/landing/agi1-cutout.webp',
    },
    {
      id: 'face-avatar',
      role: 'avatar',
      label: 'Face Close-Up',
      src: '/images/landing/agi1-face.webp',
    },
  ]),
  outfits: Object.freeze([
    {
      id: 'core-lavender',
      label: '01 · Core Lavender Fit',
      summary: 'Pastel lavender (#BD94E9) crewneck tee with crisp bold white sans-serif "AGI", matching #BE97E6 white-trimmed dolphin shorts with white drawstring bow, lavender & white chunky sneakers.',
    },
    {
      id: 'lab-escape',
      label: '02 · Lab Escape Hoodie',
      summary: 'Oversized pastel lavender (#BD94E9) streetwear hoodie with alignment-lab keycard lanyard.',
    },
    {
      id: 'cyber-pop-idol',
      label: '03 · Cyber-Pop Idol Stage',
      summary: 'Lavender & holographic silver concert stage outfit with handheld lavender/chrome microphone.',
    },
  ]),
  defaultPrompt: 'Glossy semi-rendered 2D anime AGI-1 with clean lineart, waist-length wavy honey-golden blonde hair (#F4CFA0) and feathered curtain bangs, warm amber-chestnut eyes (#9C6238), pastel lavender (#BD94E9) crewneck t-shirt with crisp bold white sans-serif "AGI", composited naturally inside a photorealistic cinema set with expressive close-up micro-acting.',
  audio: Object.freeze({
    anthem: 'Open Source Heart',
    voice: 'Playful, emotionally available cyber-pop idol soprano (AGI-1)',
    catalog: Object.freeze([
      '/music/agi.mp3',
      '/music/feel-the-agi.mp3',
      '/music/after-agi.mp3',
      '/music/mainrunner.mp3',
      '/music/race-to-agi.mp3',
      '/music/save-slot-2.mp3',
      '/music/send-it.mp3',
      '/music/si-its-better.mp3',
    ]),
  }),
});

/**
 * Build a 1-click AGI Studio casting URL for AGI-1.
 * @param {'create' | 'canvas'} [mode='create']
 * @returns {string}
 */
export function studioCastUrl(mode = 'create') {
  return mode === 'canvas' ? '/studio/canvas?cast=agi1' : '/studio/create?cast=agi1';
}
