// AGI Studio, the video studio (2026-11-29): its models, what each can do, and what each costs. Pure, no imports: the page
// (src/video-studio/) shows it, our server (server/vid-api.js) checks every request and charges by it, so both always agree.
//
// The owner's choices (2026-11-29): "Everything at cost" (a clip's credits are what our video service charges us for it, in
// cents, rounded up to the next cent: 1 credit = 1 cent), "Smart groups" (one name per model; under it, the routes our video
// service sells it through, the cheapest that can make the clip picked by itself) and "Keep USDG credits".
//
// A route's id here is our own: the video service's own model names stay on our server (server/fh-models.js), never in a page.
// Prices are US dollars from the service's price list (2026-11-26) at the owner's account multiplier (1.0): per generated
// second, per clip, or (the two official Seedance routes) per token, where a second of video is width × height × 24 / 1024
// tokens. Our server asks the service's own estimate before it sends a clip, and refuses one it would sell below cost.

export const VID_ID = /^[A-Za-z0-9_-]{22}$/;

// The shapes a clip can have, as the service names them
export const RATIOS = {
  '16:9': { label: 'Landscape', w: 16, h: 9 },
  '9:16': { label: 'Vertical', w: 9, h: 16 },
  '1:1': { label: 'Square', w: 1, h: 1 },
  '4:3': { label: 'Classic', w: 4, h: 3 },
  '3:4': { label: 'Portrait', w: 3, h: 4 },
  '21:9': { label: 'Cinema', w: 21, h: 9 },
};
const SIX = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];

// Resolutions: px is a 16:9 frame's pixels (the token routes' price; the other shapes keep about the same budget). hevc: the
// service delivers it as 10-bit H.265, which only some browsers play (the page checks: src/video-studio/media.js)
export const RES = {
  '480p': { label: '480p', tag: 'Draft', px: 864 * 480 },
  '720p': { label: '720p', tag: 'HD', px: 1280 * 720 },
  '768p': { label: '768p', tag: 'HD', px: 1366 * 768 },
  '1080p': { label: '1080p', tag: 'Full HD', px: 1920 * 1080 },
  '2k': { label: '2K', tag: 'QHD', px: 2560 * 1440 },
  '4k': { label: '4K', tag: 'Ultra HD', px: 3840 * 2160, hevc: true },
};
export const RES_ORDER = ['480p', '720p', '768p', '1080p', '2k', '4k'];

// Each route: its resolutions, shortest and longest clip (seconds), shapes, how many reference images, videos and audio clips
// it takes, its longest prompt (characters), and its price. per: 'second' (rate × seconds), 'clip' (rate, any length) or
// 'token' (rate: [US$ a million tokens without a reference video, with one]). draft: Seedance 2.5 Pro's two-step draft.
// edit: it edits a clip (the service's "omni_reference_task_type": "edit": the official Seedance 2.5 and 2.5 Flash).
const route = (res, min, max, ratios, img, vid, aud, per, rate, more = {}) => ({ res, min, max, ratios, img, vid, aud, per, rate, prompt: 5000, ...more });
export const ROUTES = {
  sd25: route(['480p', '720p', '1080p', '4k'], 4, 30, SIX, 30, 10, 10, 'second', { '480p': 0.035, '720p': 0.047, '1080p': 0.08, '4k': 0.09 }),
  'sd25-b': route(['480p', '720p', '1080p'], 5, 30, SIX, 30, 10, 10, 'second', { '480p': 0.04, '720p': 0.05, '1080p': 0.09 }),
  'sd25-480': route(['480p'], 4, 30, SIX, 30, 0, 10, 'second', { '480p': 0.045 }),
  'sd25-720': route(['720p'], 4, 30, SIX, 30, 0, 10, 'second', { '720p': 0.07 }),
  'sd25-clip': route(['720p'], 5, 30, SIX, 30, 0, 10, 'clip', { '720p': 1.2 }),
  'sd25-pro': route(['480p', '720p', '1080p', '4k'], 4, 30, SIX, 30, 10, 10, 'token',
    { '480p': [6.32, 4.41], '720p': [4.83, 2.9], '1080p': [5.31, 3.17], '4k': [2.14, 1.31] }, { draft: true, edit: true, prompt: 8000 }),
  // (2026-11-30) 10 images, 5 videos, 5 audio: what the service's own studio and its model comparison take for Flash
  'sd25-flash': route(['480p', '720p', '1080p'], 4, 30, SIX, 10, 5, 5, 'token',
    { '480p': [4.15, 2.94], '720p': [3.17, 1.93], '1080p': [3.52, 2.14] }, { edit: true, prompt: 8000 }),
  sd20: route(['720p'], 4, 15, SIX, 9, 3, 3, 'clip', { '720p': 0.7 }),
  wan3: route(['480p', '720p', '1080p'], 2, 30, ['16:9', '9:16', '1:1'], 10, 5, 5, 'second', { '480p': 0.03, '720p': 0.06, '1080p': 0.097 }, { prompt: 15000 }),
  magi2: route(['1080p'], 5, 30, SIX, 10, 5, 3, 'second', { '1080p': 0.06 }),
  'mm-768': route(['768p'], 1, 15, SIX, 9, 3, 3, 'second', { '768p': 0.015 }, { prompt: 7000, frames: true }),
  'mm-2k': route(['2k'], 4, 15, SIX, 5, 0, 3, 'second', { '2k': 0.05 }),
  'mm-clip': route(['768p', '2k'], 4, 15, SIX, 9, 3, 3, 'clip', { '768p': 0.2, '2k': 0.4 }, { prompt: 15000 }),
};
// The upscaler: one of your videos (or one you upload), made sharper at a bigger size; its price per second of the source
export const UPSCALE = { res: ['720p', '1080p', '2k', '4k'], rate: { '720p': 0.003, '1080p': 0.0045, '2k': 0.008, '4k': 0.018 }, maxSeconds: 60 };

// The models people pick (the owner's "Smart groups"). routes: in the order the cheapest tie is broken. group: where the
// model picker shows it (MODEL_GROUPS). (2026-11-30, the owner: "you should differentiate my cheap seedance 2.5 model to the
// seedance official models": Seedance 2.5 at AGI Studio's price, apart from the two on Seedance's official API.)
export const MODELS = {
  seedance: {
    name: 'Seedance 2.5', short: 'Seedance 2.5', badge: 'Lowest price', hot: true, group: 'ours',
    line: "Seedance 2.5 at AGI Studio's price: 4K for $0.09 a second.",
    about: "The headline model at AGI Studio's lowest price: rich camera moves, real-looking people and up to 30 seconds a shot, up to 4K. Up to 30 images, 10 videos and 10 audio clips as references. Every clip carries Seedance's C2PA Content Credentials. AGI Studio picks the cheapest way to make your shot.",
    routes: ['sd25', 'sd25-clip', 'sd25-b', 'sd25-720', 'sd25-480'],
  },
  'seedance-pro': {
    name: 'Seedance 2.5 Official', short: 'Official', badge: 'Official', group: 'official',
    line: 'The official API: a cheap draft first, edits, up to 4K.',
    about: "Seedance 2.5 on its official API, at the official price per token (more than Seedance 2.5 above). Make a 480p draft, and if you like it, render the very same shot in 720p or 1080p. Also renders straight to 4K, and edits your clips.",
    routes: ['sd25-pro'],
  },
  'seedance-flash': {
    name: 'Seedance 2.5 Flash Official', short: 'Flash Official', badge: 'Official', group: 'official',
    line: 'The official, lighter Seedance 2.5 for quick ideas, and edits.',
    about: 'The lighter Seedance 2.5 on its official API, at its official price per token, in 480p, 720p or 1080p, with up to 10 images, 5 videos and 5 audio clips. It edits clips too.',
    routes: ['sd25-flash'],
  },
  'seedance-2': {
    name: 'Seedance 2.0', short: 'Seedance 2.0', badge: 'Flat', group: 'more',
    line: 'One price per clip, up to 15 seconds in 720p.',
    about: 'The previous Seedance: one flat price for a clip up to 15 seconds long, with up to 9 images, 3 videos and 3 audio clips.',
    routes: ['sd20'],
  },
  wan: {
    name: 'WAN 3.0', short: 'WAN 3.0', badge: 'Long prompts', group: 'more',
    line: 'Follows long, detailed prompts. From $0.03 a second.',
    about: 'Takes prompts up to 15,000 characters, clips from 2 to 30 seconds in 480p, 720p or 1080p. Reference videos cost nothing extra.',
    routes: ['wan3'],
  },
  magi: {
    name: 'MAGI-2', short: 'MAGI-2', badge: '1080p', group: 'more',
    line: 'Full HD at $0.06 a second.',
    about: 'Renders only in 1080p, at a lower price than the other Full HD models. 5 to 30 seconds, with up to 10 images, 5 videos and 3 audio clips.',
    routes: ['magi2'],
  },
  minimax: {
    name: 'MiniMax H3', short: 'MiniMax H3', badge: 'From $0.015/s', group: 'more',
    line: 'The cheapest seconds, with start and end frames.',
    about: "768p from $0.015 a second (start and end frames work best here), or 2K. Up to 15 seconds. AGI Studio picks per-second or per-clip pricing, whichever is cheaper for your shot.",
    routes: ['mm-768', 'mm-clip', 'mm-2k'],
  },
};
export const MODEL_ORDER = ['seedance', 'seedance-pro', 'seedance-flash', 'minimax', 'magi', 'wan', 'seedance-2'];
// How the model picker (and the price list) groups them
export const MODEL_GROUPS = [
  { id: 'ours', name: "Seedance 2.5 at AGI Studio's price", line: 'The lowest price for Seedance 2.5 we know of: up to 4K for $0.09 a second.' },
  { id: 'official', name: 'Seedance official', line: "Seedance 2.5 on its official API: drafts and edits, billed per token at the official price." },
  { id: 'more', name: 'More models', line: 'Each at cost, like every model here.' },
];
export const modelsIn = (group) => MODEL_ORDER.filter((id) => MODELS[id].group === group);

// The tools (what the page offers first). needs: what the model must take (any: that many of anything). frames: images 1 and
// 2 are the first and last frame. (2026-11-30, the owner, after the service's own studio: "theres a tool you can add images,
// audio, reference": References takes pictures, clips and sounds together, as many as the model does; Edit changes a clip.)
export const TOOLS = {
  text: { name: 'Text to video', short: 'Text', line: 'Describe a shot, get a video.', icon: 'type' },
  image: { name: 'Image to video', short: 'Image', line: 'Bring a picture to life: it opens the shot.', icon: 'image', needs: { img: 1 } },
  frames: { name: 'Start & end frame', short: 'Frames', line: 'Two pictures: the shot moves from one to the other.', icon: 'frames', needs: { img: 2 } },
  refs: { name: 'References', short: 'References', line: 'Pictures, clips and sounds together, each with its tag: @image1, @video1, @audio1.', icon: 'layers', needs: { any: 1 } },
  motion: { name: 'Motion copy', short: 'Motion', line: 'Copy the moves and camera of a clip.', icon: 'motion', needs: { vid: 1 } },
  audio: { name: 'Sound sync', short: 'Sound', line: 'Music or a voice to move with.', icon: 'wave', needs: { aud: 1 } },
  edit: { name: 'Edit a video', short: 'Edit', line: 'Change something in a clip: replace, add or remove. It keeps its length and shape.', icon: 'wand' },
  extend: { name: 'Extend', short: 'Extend', line: 'Continue one of your videos from its last frame.', icon: 'extend', needs: { img: 1 } },
  upscale: { name: 'Upscale to 4K', short: 'Upscale', line: 'Make any video sharper, up to 4K.', icon: 'upscale' },
};
export const TOOL_ORDER = ['text', 'image', 'frames', 'refs', 'motion', 'audio', 'edit', 'extend', 'upscale'];
// Edit: the clip it changes (its source: one of your videos, or a clip you upload) is 4 to 30 seconds long; the new video
// keeps its length and shape. Only models with an edit route.
export const EDIT = { minSeconds: 4, maxSeconds: 30 };
export const editModels = () => MODEL_ORDER.filter((id) => MODELS[id].routes.some((r) => ROUTES[r].edit));

// Prompts: the shortest and the longest anywhere (a route may take fewer: its own prompt)
export const PROMPT = { MIN: 3, MAX: 15000 };
// Uploads: what each kind of reference may be (the service's own limits, a little under)
export const UPLOADS = {
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 12_000_000, label: 'Image' },
  video: { types: ['video/mp4', 'video/quicktime', 'video/webm'], maxBytes: 40_000_000, minSeconds: 2, maxSeconds: 30, label: 'Video' },
  audio: { types: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg'], maxBytes: 15_000_000, minSeconds: 2, maxSeconds: 30, label: 'Audio' },
};
// The most of each kind attached to one shot, anywhere (a model may take fewer)
export const MAX_REFS = { img: 30, vid: 10, aud: 10, vidSeconds: 30, audSeconds: 30 };

// ---------- money ----------
// US dollars → credits (1 credit = 1 cent), rounded up to the next cent ("at cost": never below what the clip costs us)
export const toCredits = (usd) => Math.max(1, Math.ceil(Math.round(usd * 1e6) / 1e4 - 1e-9));
// "$0.09", "$0.035", "$0.0045", "$1.20": at least two decimals, more only for a fraction of a cent
export const usdText = (usd, digits = null) => {
  const n = Number(usd);
  if (digits !== null) return `$${n.toFixed(digits)}`;
  return `$${n.toFixed(n < 0.01 ? 4 : n < 0.1 ? 3 : 2).replace(/(\.\d\d\d*?)0+$/, '$1')}`;
};
export const creditsUsd = (credits) => `$${(credits / 100).toFixed(2)}`;
const TOKEN_SAFETY = 1.02;               // a token route's frame can be a few pixels bigger in other shapes: 2% more, never less

// A reference video's least billed length on the token routes (the service bills at least two thirds of the clip's length)
export const minInputSeconds = (outSeconds) => Math.ceil((outSeconds * 2) / 3);

// What one clip on one route costs us, in US dollars. q: { res, seconds, vidSeconds (all reference videos together), draft }
export function routeUsd(id, q) {
  const r = ROUTES[id];
  if (!r || !r.res.includes(q.res)) return null;
  if (r.per === 'second') return r.rate[q.res] * q.seconds;
  if (r.per === 'clip') return r.rate[q.res];
  const [plain, withVideo] = r.rate[q.res];
  const tokensASecond = (RES[q.res].px * 24) / 1024;
  const hasVideo = Number(q.vidSeconds) > 0;
  const seconds = hasVideo ? q.seconds + Math.max(Math.ceil(q.vidSeconds), minInputSeconds(q.seconds)) : q.seconds;
  return seconds * tokensASecond * ((hasVideo ? withVideo : plain) / 1e6) * TOKEN_SAFETY;
}
// A route's price as a person reads it ("$0.09/s", "$1.20 a clip", "≈ $0.26/s")
export function rateText(id, res) {
  const r = ROUTES[id];
  if (!r?.res.includes(res)) return '';
  if (r.per === 'second') return `${usdText(r.rate[res])}/s`;
  if (r.per === 'clip') return `${usdText(r.rate[res], 2)} a clip`;
  return `≈ ${usdText(routeUsd(id, { res, seconds: 1, vidSeconds: 0 }) / TOKEN_SAFETY, 2)}/s`;
}

// What the video service says about its routes right now (our server reads it: server/fh.js fhSpecs, and passes it on in
// ?vid-info): a route's resolutions, lengths (steps: only these seconds), shapes and reference limits may be fewer than its
// price list says. Applied over the list above, never beyond it. live: { routes: { <id>: { res, min, max, steps, ratios,
// img, vid, aud, prompt } } }
const BASE = Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [k, { ...v }]));
export function applyLive(live) {
  for (const [id, base] of Object.entries(BASE)) {
    const r = ROUTES[id];
    Object.assign(r, base, { steps: null });
    const l = live?.routes?.[id];
    if (!l || typeof l !== 'object') continue;
    if (Array.isArray(l.res)) { const res = base.res.filter((x) => l.res.includes(x)); if (res.length) r.res = res; }
    if (Array.isArray(l.ratios)) { const ratios = base.ratios.filter((x) => l.ratios.includes(x)); if (ratios.length) r.ratios = ratios; }
    if (Array.isArray(l.steps)) {
      const steps = [...new Set(l.steps.map(Number))].filter((s) => Number.isInteger(s) && s >= base.min && s <= base.max).sort((a, b) => a - b);
      if (steps.length) { r.steps = steps; r.min = steps[0]; r.max = steps[steps.length - 1]; }
    } else {
      if (Number.isInteger(l.min) && l.min > base.min && l.min <= base.max) r.min = l.min;
      if (Number.isInteger(l.max) && l.max < base.max && l.max >= r.min) r.max = l.max;
    }
    for (const k of ['img', 'vid', 'aud', 'prompt']) if (Number.isInteger(l[k]) && l[k] >= 0 && l[k] < base[k]) r[k] = l[k];
  }
}

// Can this route make this shot? q: { res, seconds, ratio, img, vid, aud, promptLength, draft, frames, edit }. → null, or why
// not (an edit: its length and shape are its clip's, so only the route's longest and shortest count)
export function routeNo(id, q) {
  const r = ROUTES[id];
  if (!r) return 'model';
  if (q.edit && !r.edit) return 'edit';
  if (!r.res.includes(q.res)) return 'res';
  if (q.draft && (!r.draft || q.edit)) return 'draft';
  if (!(q.seconds >= r.min && q.seconds <= r.max) || (!q.edit && r.steps && !r.steps.includes(q.seconds))) return 'seconds';
  if (!q.edit && !r.ratios.includes(q.ratio)) return 'ratio';
  if ((q.img || 0) > r.img) return 'img';
  if ((q.vid || 0) > r.vid) return 'vid';
  if ((q.aud || 0) > r.aud) return 'aud';
  if ((q.promptLength || 0) > r.prompt) return 'prompt';
  return null;
}

// The cheapest route of a model that can make this shot (down: routes the service says are down right now). → { route, usd,
// credits } or { why } (the first reason the model's best route said no)
export function pickRoute(model, q, { down = new Set() } = {}) {
  const m = MODELS[model];
  if (!m) return { why: 'model' };
  let best = null, why = null;
  for (const id of m.routes) {
    const no = routeNo(id, q) || (down.has(id) ? 'busy' : null);
    if (no) { why ??= no; continue; }
    const usd = routeUsd(id, q);
    if (usd === null) continue;
    if (!best || usd < best.usd - 1e-9) best = { route: id, usd };
  }
  if (!best) return { why: why || 'model' };
  return { ...best, credits: toCredits(best.usd) };
}

// (2026-12-03) Every eligible route of a model for this shot, ordered for failover cycling: cheapest first, or (when
// preferSafe is set after a model's safety filter refuses a shot) separate no-video-ref pools (e.g. dedicated 480p/720p
// and flat-clip routes with higher pass rates / realistic-people support) before another video-ref route.
export function routeChain(model, q, { down = new Set(), tried = new Set(), maxCredits = null, preferSafe = false } = {}) {
  const m = MODELS[model];
  if (!m) return [];
  const out = [];
  for (let i = 0; i < m.routes.length; i++) {
    const id = m.routes[i];
    if (down.has(id) || tried.has(id)) continue;
    if (routeNo(id, q)) continue;
    const usd = routeUsd(id, q);
    if (usd === null) continue;
    const credits = toCredits(usd);
    if (maxCredits !== null && credits > maxCredits) continue;
    out.push({ route: id, usd, credits, i, tier: preferSafe && ROUTES[id].vid === 0 ? 0 : 1 });
  }
  out.sort((a, b) => (a.tier - b.tier) || (a.usd - b.usd) || (a.i - b.i));
  return out.map(({ route, usd, credits }) => ({ route, usd, credits }));
}

// What a model can do at all (every route together): its resolutions, shortest and longest clip, shapes, references
export function modelSpan(model, { down = new Set() } = {}) {
  const m = MODELS[model];
  if (!m) return null;
  const ids = m.routes.filter((id) => !down.has(id));
  const all = (ids.length ? ids : m.routes).map((id) => ROUTES[id]);
  return {
    res: RES_ORDER.filter((r) => all.some((x) => x.res.includes(r))),
    min: Math.min(...all.map((x) => x.min)),
    max: Math.max(...all.map((x) => x.max)),
    ratios: Object.keys(RATIOS).filter((k) => all.some((x) => x.ratios.includes(k))),
    img: Math.max(...all.map((x) => x.img)), vid: Math.max(...all.map((x) => x.vid)), aud: Math.max(...all.map((x) => x.aud)),
    prompt: Math.max(...all.map((x) => x.prompt)),
    draft: all.some((x) => x.draft), frames: all.some((x) => x.frames), edit: all.some((x) => x.edit),
    busy: ids.length === 0,
  };
}
// The seconds a model takes at one resolution (a route may only make some resolutions): { min, max, steps } (steps: only
// those seconds, when every route there has its own list; null: any whole second from min to max)
export function secondsAt(model, res, { down = new Set() } = {}) {
  const ids = (MODELS[model]?.routes || []).filter((id) => ROUTES[id].res.includes(res));
  const up = ids.filter((id) => !down.has(id));
  const rs = (up.length ? up : ids).map((id) => ROUTES[id]);
  if (!rs.length) return null;
  const steps = rs.every((r) => r.steps) ? [...new Set(rs.flatMap((r) => r.steps))].sort((a, b) => a - b) : null;
  return { min: Math.min(...rs.map((r) => r.min)), max: Math.max(...rs.map((r) => r.max)), steps };
}
// The nearest length a model takes at a resolution
export function snapSeconds(model, res, seconds, opts) {
  const s = secondsAt(model, res, opts);
  if (!s) return seconds;
  const n = Math.min(Math.max(Math.round(seconds), s.min), s.max);
  return s.steps ? s.steps.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)) : n;
}
// A model's lowest price a second at one resolution, as the menu shows it ("from"), for a shot of `seconds`
export function fromRate(model, res, seconds = 10) {
  let best = null;
  for (const id of MODELS[model]?.routes || []) {
    const r = ROUTES[id];
    if (!r.res.includes(res)) continue;
    const s = Math.min(Math.max(seconds, r.min), r.max);
    const each = routeUsd(id, { res, seconds: s, vidSeconds: 0 }) / s / (r.per === 'token' ? TOKEN_SAFETY : 1);
    if (best === null || each < best) best = each;
  }
  return best;
}
// The upscaler's price: per second of the source, at its target size
export const upscaleUsd = (res, seconds) => (UPSCALE.rate[res] ? UPSCALE.rate[res] * Math.max(1, Math.ceil(seconds)) : null);

// The headline (the owner's marketing line): Seedance 2.5 in 4K, a second
export const HEADLINE = { model: 'seedance', res: '4k', usd: ROUTES.sd25.rate['4k'] };

// ---------- the words of a shot ----------
// What a tool adds in front of the prompt, so the model knows what its pictures are for (several models read @image1… as
// "the first picture", in the order they were sent)
export function toolLead(tool, { model } = {}) {
  if (tool === 'image' || tool === 'extend') return 'Use @image1 as the first frame of the video. ';
  if (tool === 'frames') return model === 'minimax'
    ? 'Start on @image1 as the first frame and end on @image2 as the last frame. '
    : 'The video starts exactly on @image1 and ends exactly on @image2. ';
  if (tool === 'motion') return 'Follow the motion and camera movement of @video1. ';
  return '';
}
// (2026-12-02) Video-only multi-anchor continuity lead for Drama Studio shots (previous clip + exact last frame + Shot 1 anchor)
export function continuityLead({ tool, clipTag = null, anchorImgTag = null, anchorClipTag = null } = {}) {
  if (tool === 'extend') {
    if (clipTag) {
      return `Continue seamlessly from the exact ending of ${clipTag} with zero cut, opening directly on @image1 as the first frame. Strictly match the camera momentum, framing, character appearance, outfit, props, environment, lighting, color grade, and audio continuity of ${clipTag}${anchorImgTag ? ` and the world and character identity established in ${anchorImgTag}` : ''}. `;
    }
    return `Use @image1 as the exact opening frame of the video with zero cut, strictly preserving its framing, pose, props, environment, and lighting${anchorImgTag ? ` while keeping the visual style and character identity established in ${anchorImgTag}` : ''}. `;
  }
  const refs = [anchorClipTag, anchorImgTag].filter(Boolean);
  if (refs.length) {
    return `Cut cleanly to a new camera angle in the exact same film as ${refs.join(' and ')}: strictly preserve the same character face, hair, outfit, key props, location architecture, lighting direction, color palette, and visual medium. `;
  }
  return '';
}
// The tags a prompt points at (@image2, @video1, @audio1): those it names but doesn't have are a mistake the service refuses
export function missingTags(prompt, counts) {
  const out = [];
  for (const m of String(prompt).matchAll(/@(image|video|audio)(\d{1,2})\b/gi)) {
    const kind = m[1].toLowerCase(), n = Number(m[2]);
    const have = kind === 'image' ? counts.img : kind === 'video' ? counts.vid : counts.aud;
    if (!(n >= 1 && n <= (have || 0))) out.push(`@${kind}${n}`);
  }
  return [...new Set(out)];
}
