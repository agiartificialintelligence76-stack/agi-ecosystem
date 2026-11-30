// AGI Studio's video service (2026-11-29, the owner: "ill be using https://www.framehush.com/ API (add all the models)"): our
// route ids (src/video-studio/catalog.js ROUTES, the ones the page knows) → the service's own model ids and the resolution
// names it takes. Only our server reads this file: the service's name and its model ids never reach a page.
// From its API guide (www.framehush.com/video-studio/api-guide, updated 2026-11-26) and its price list (/api/pricing, read in
// the owner's signed-in Chrome on 2026-11-29: the owner's group "default", multiplier 1.0).
export const FH_MODEL = {
  sd25: 'seedance-2-5',                         // #39 · Seedance 2.5 · 480p–4K · video refs · per second
  'sd25-b': '特价v-sd-2.5-按秒',                 // #41 · Seedance 2.5 · 480p–1080p · video refs · per second
  'sd25-480': 'L-Seedance-2.5-480p',            // #18 · Seedance 2.5 · 480p · no video refs · per second
  'sd25-720': 'L-Seedance-2.5-720p',            // #19 · Seedance 2.5 · 720p · no video refs · per second
  'sd25-clip': 'seedance2.5-V',                 // #5  · Seedance 2.5 · 720p · no video refs · per clip ($1.20)
  'sd25-pro': 'doubao-seedance-2-5-260628',     // #36 · Seedance 2.5 official · 480p–4K · per token · draft
  'sd25-flash': 'doubao-seedance-2-5-flash-261115', // #37 · Seedance 2.5 Flash official · per token
  sd20: 'XG-Seedance-2.0-720',                  // #34 · Seedance 2.0 · 720p · per clip ($0.70)
  wan3: 'wan-3.0',                              // #38 · WAN 3.0 · 480p–1080p · per second
  magi2: 'magi-2-1080P',                        // #42 · MAGI2 · 1080p · per second
  'mm-768': 'MiniMax-H3',                       // #30 · MiniMax H3 · 768p · per second · first/last frame
  'mm-2k': 'ME-MiniMax-H3-2K',                  // #27 · MiniMax H3 · 2K · per second · no video refs
  'mm-clip': 'mtapi-minimax-h3',                // #28 · MiniMax H3 · 768p/2K · per clip
  upscale: 'auto-hd',                           // #29 · HD upscaling · 720p–4K · per output second
};
// The resolution names it takes, by route, when its capabilities don't say (they're read live: server/fh.js fhSpecs)
const NAMES = { '480p': '480p', '720p': '720p', '768p': '768p', '1080p': '1080p', '2k': '2k', '4k': '4K' };
const OWN = { upscale: { '2k': '2k', '4k': '4k' }, 'mm-2k': { '2k': '2k' }, 'mm-clip': { '2k': '2k' } };
export function resName(route, res, declared = null) {
  const said = Array.isArray(declared) ? declared.find((d) => String(d).toLowerCase() === res) : null;
  return said || OWN[route]?.[res] || NAMES[res] || res;
}
export const routeOf = (fhModel) => Object.keys(FH_MODEL).find((k) => FH_MODEL[k] === fhModel) || null;
