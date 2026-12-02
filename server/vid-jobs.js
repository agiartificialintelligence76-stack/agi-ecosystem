// AGI Studio, the video studio (2026-11-29): a shot asked for, made, copied and looked at.
//   1. makeShot (the page's "Generate"): the shot read and priced by the catalog (src/video-studio/catalog.js: the cheapest
//      route of its model that can make it), the video service's own estimate compared, its words and its references
//      looked at (server/vid-ai.js, server/vid-uploads.js), its credits spent and its row kept (supabase/videos.sql
//      vid_start), then sent (server/fh.js fhCreate). A "no" from the service gives its credits back at once; "too many at
//      once" keeps it in line for the clock to send again.
//   2. the page asking how it's going (vid-look) and the clock (every minute, /api/feed?studio) ask the service; once it's
//      made, the clock copies its file into our private bucket in parts of PART bytes (the service keeps it 24 hours; the
//      bucket takes 40 MB a file), with our hidden "AI-generated" tag appended (src/studio/ai-tag.js), keeps its poster and
//      its last frame (ffmpeg, which only /api/feed ships: for Extend), and the AI looks at its first and last frames before
//      its maker sees it.
//   3. the tidy-up (every half hour): uploads after 2 days, a video's files after STUDIO_VIDEO_KEEP_DAYS, and anything stuck
//      for a day given back.
import { rpc } from './limits.js';
import { fhOn, fhSpecs, fhEstimate, fhCreate, fhTask, fhArtifacts, fhRead, fhAsset, taskBody } from './fh.js';
import { checkPrompt, checkResult } from './vid-ai.js';
import { refLinks, fitFrame } from './vid-uploads.js';
import { studioWallet, newOrderId } from './studio.js';
import { AI_XMP, XMP_UUID } from '../src/studio/ai-tag.js';
import {
  MODELS, ROUTES, TOOLS, RES, RATIOS, UPSCALE, MAX_REFS, PROMPT, VID_ID, EDIT, pickRoute, routeChain, toCredits, toolLead, continuityLead, missingTags, upscaleUsd,
} from '../src/video-studio/catalog.js';

export const vidOn = (cfg) => Boolean(fhOn(cfg) && cfg.supabaseUrl && cfg.supabaseKey && cfg.passSecret.length >= 32 && cfg.geminiKey);
export const VJ = {
  PART: 32 * 1024 * 1024,          // a stored part of a video (the bucket takes 40 MB a file)
  MAX_BYTES: 640 * 1024 * 1024,    // the biggest video kept (30 s of 4K is far under it)
  UPSCALE_MAX: 95_000_000,         // the biggest source the upscaler is sent (the service's file store takes 100 MB)
  LEASE_S: 45,
  LOOK_EVERY_MS: 12_000,           // the page asks the service about one video at most this often
  MAKING_MAX_MS: 3 * 3600_000,     // a video still not made after this is given back
  QUEUE_MAX_MS: 30 * 60_000,       // one the service was too busy for, tried again for this long
  DRAFT_MS: 23 * 3600_000,         // a draft finished in HD within this long (the service keeps a task a day)
  PART_NEEDS_MS: 11_000,           // time left to copy one more part
  END_NEEDS_MS: 7_000,             // time left for its poster, its last frame and the AI's look
};
export const partPath = (id, n) => `vid/${id}/v${n}.mp4`;

// ---------- C2PA Content Credentials (2026-11-30) ----------
// Seedance's clips carry their maker's signed C2PA manifest (a top-level "uuid" box of this type; checked on a real clip that
// day: BytePlus ModelArk, "dreamina-seedance-2-5", AI-generated). Its signature covers every other top-level box, so a box
// added to the file (our own "AI-generated" tag below) would make it fail: such a video is kept byte for byte, untagged.
export const C2PA_UUID = Buffer.from('d8fec3d61b0e483c92975828877ec481', 'hex');
// A video's top-level boxes, read a few bytes at a time (read(start, end) → Buffer) → does one hold C2PA Content Credentials?
export async function hasC2pa(read, total, { most = 64 } = {}) {
  let off = 0;
  for (let n = 0; n < most && off + 8 <= total; n++) {
    const b = await read(off, Math.min(total - 1, off + 31));
    if (!b || b.length < 8) return false;
    let size = b.readUInt32BE(0), hdr = 8;
    const type = b.toString('latin1', 4, 8);
    if (size === 1) { if (b.length < 16) return false; size = Number(b.readBigUInt64BE(8)); hdr = 16; }
    else if (size === 0) size = total - off;
    if (type === 'uuid' && b.length >= hdr + 16 && b.subarray(hdr, hdr + 16).equals(C2PA_UUID)) return true;
    if (!(size >= 8)) return false;
    off += size;
  }
  return false;
}
export const posterPath = (id) => `vid/${id}/poster.webp`;
export const framePath = (id, which = 'last') => `vid/${id}/${which}.jpg`;

// ---------- the hidden "AI-generated" tag, appended to an MP4 (src/studio/ai-tag.js: a top-level uuid box of XMP) ----------
export const TAG = (() => {
  const xmp = Buffer.from(AI_XMP, 'utf8');
  const box = Buffer.alloc(8 + 16 + xmp.length);
  box.writeUInt32BE(box.length, 0);
  box.write('uuid', 4, 'latin1');
  Buffer.from(XMP_UUID).copy(box, 8);
  xmp.copy(box, 24);
  return box;
})();

// ---------- a shot, read from what the page sent ----------
const isId = (v) => typeof v === 'string' && VID_ID.test(v);
const ids = (v, most) => (v === undefined || v === null ? [] : Array.isArray(v) && v.length <= most && v.every(isId) && new Set(v).size === v.length ? v : null);
// → { ok: true, shot } or { ok: false, why: 'bad' | 'tool' | 'model' | 'prompt' | 'res' | 'seconds' | 'ratio' | 'refs' | 'needs', field? }
const cleanPrompt = (v) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim() : '');
export function readShot(input) {
  const x = input && typeof input === 'object' ? input : {};
  const tool = String(x.tool || '');
  if (!Object.hasOwn(TOOLS, tool)) return { ok: false, why: 'tool' };
  const from = x.from === undefined || x.from === null ? null : x.from;
  if (from !== null && !isId(from)) return { ok: false, why: 'bad', field: 'from' };
  const res = String(x.res || '');
  if (tool === 'upscale') {
    const upload = x.upload === undefined || x.upload === null ? null : x.upload;
    if (upload !== null && !isId(upload)) return { ok: false, why: 'bad', field: 'upload' };
    if ((from === null) === (upload === null)) return { ok: false, why: 'needs', field: 'source' };
    if (!UPSCALE.res.includes(res)) return { ok: false, why: 'res' };
    return { ok: true, shot: { tool, model: 'upscale', res, from, upload, prompt: '', seconds: 0, ratio: null, draft: false, images: [], videos: [], audios: [] } };
  }
  const model = String(x.model || '');
  if (!Object.hasOwn(MODELS, model)) return { ok: false, why: 'model' };
  if (!Object.hasOwn(RES, res)) return { ok: false, why: 'res' };
  // (2026-11-30) Edit: a clip changed by the words (the service's "edit" task: the official Seedance 2.5 and 2.5 Flash). Its
  // clip is one of this wallet's videos (from) or a clip it uploaded (upload): its length and shape are the clip's, read
  // when it's priced. Pictures and sounds may come with it; the clip is @video1, so no other clips.
  if (tool === 'edit') {
    if (!MODELS[model].routes.some((id) => ROUTES[id].edit)) return { ok: false, why: 'model' };
    const upload = x.upload === undefined || x.upload === null ? null : x.upload;
    if (upload !== null && !isId(upload)) return { ok: false, why: 'bad', field: 'upload' };
    if ((from === null) === (upload === null)) return { ok: false, why: 'needs', field: 'source' };
    if (x.draft === true) return { ok: false, why: 'bad', field: 'draft' };
    const prompt = cleanPrompt(x.prompt);
    if ([...prompt].length < PROMPT.MIN || [...prompt].length > PROMPT.MAX) return { ok: false, why: 'prompt' };
    const images = ids(x.images, MAX_REFS.img), audios = ids(x.audios, MAX_REFS.aud), videos = ids(x.videos, 0);
    if (!images || !audios || !videos) return { ok: false, why: 'refs' };
    if (upload !== null && images.concat(audios).includes(upload)) return { ok: false, why: 'refs' };
    return { ok: true, shot: { tool, model, res, from, upload, prompt, seconds: 0, ratio: null, draft: false, images, videos: [], audios } };
  }
  const draft = x.draft === true;
  // Seedance 2.5 Pro's second step: its draft, rendered again in HD (no words, references, length or shape of its own)
  const final = model === 'seedance-pro' && from !== null && tool !== 'extend';
  if (draft && (model !== 'seedance-pro' || res !== '480p' || from !== null)) return { ok: false, why: 'bad', field: 'draft' };
  if (final) {
    if (!['720p', '1080p'].includes(res)) return { ok: false, why: 'res' };
    return { ok: true, shot: { tool, model, res, from, final: true, prompt: '', seconds: 0, ratio: null, draft: false, images: [], videos: [], audios: [] } };
  }
  const prompt = cleanPrompt(x.prompt);
  if ([...prompt].length < PROMPT.MIN || [...prompt].length > PROMPT.MAX) return { ok: false, why: 'prompt' };
  const seconds = Number(x.seconds);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return { ok: false, why: 'seconds' };
  const ratio = String(x.ratio || '');
  if (!Object.hasOwn(RATIOS, ratio)) return { ok: false, why: 'ratio' };
  const images = ids(x.images, MAX_REFS.img), videos = ids(x.videos, MAX_REFS.vid), audios = ids(x.audios, MAX_REFS.aud);
  if (!images || !videos || !audios) return { ok: false, why: 'refs' };
  const anchor = x.anchor === undefined || x.anchor === null ? null : x.anchor;
  if (anchor !== null && !isId(anchor)) return { ok: false, why: 'bad', field: 'anchor' };
  if (tool === 'extend' && from === null) return { ok: false, why: 'needs', field: 'from' };
  if (tool !== 'extend' && from !== null) return { ok: false, why: 'bad', field: 'from' };
  const needs = TOOLS[tool].needs || {};
  const have = { img: images.length + (tool === 'extend' ? 1 : 0) + (anchor ? 1 : 0), vid: videos.length, aud: audios.length };
  for (const k of ['img', 'vid', 'aud']) if ((needs[k] || 0) > have[k]) return { ok: false, why: 'needs', field: k };
  if ((needs.any || 0) > have.img + have.vid + have.aud) return { ok: false, why: 'needs', field: 'refs' };
  return { ok: true, shot: { tool, model, res, seconds, ratio, prompt, draft, from, images, videos, audios, ...(anchor ? { anchor } : {}) } };
}

// The words the service gets: what the tool means, then the person's own
export const fullPrompt = (shot) => `${toolLead(shot.tool, { model: shot.model })}${shot.prompt}`.trim();

// ---------- 1: a shot asked for ----------
// (2026-12-01) A video's frame in pixels, at a resolution and an aspect ratio (480p 16:9 → 854 × 480, 21:9 → 1120 × 480,
// 9:16 → 480 × 854; the short side is the resolution's)
const SHORT = { '480p': 480, '720p': 720, '768p': 768, '1080p': 1080, '2k': 1440, '4k': 2160 };
export function frameSize(res, ratio) {
  const b = SHORT[res] || 1080;
  const r = RATIOS[ratio] || RATIOS['16:9'];
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  return r.w >= r.h ? { w: even((b * r.w) / r.h), h: b } : { w: b, h: even((b * r.h) / r.w) };
}
// The routes that take a picture only at the frame's own size and shape (every route but the official API's, which fits
// pictures itself, and the upscaler, which takes none)
export const FITS_PICTURES = (route) => !['sd25-pro', 'sd25-flash', 'upscale'].includes(route);
// How each picture of a shot is fitted: its first (and last) frame filled and cropped to the frame; a reference shown whole
// → { <upload id>: { w, h, mode } }
export function picturesFit(shot) {
  if (!['image', 'frames', 'refs', 'motion', 'audio', 'extend'].includes(shot.tool)) return null;
  const size = frameSize(shot.res, shot.ratio);
  const frames = shot.tool === 'image' ? 1 : shot.tool === 'frames' ? 2 : 0;
  return Object.fromEntries(shot.images.map((id, i) => [id, { ...size, mode: i < frames ? 'cover' : 'contain' }]));
}
// (2026-12-01; 2026-12-03: smart route cycling across pools) A route that turns a shot down at once OR fails
// asynchronously during polling cycles to the next eligible route for the same model within MORE (1.5x of what the page
// quoted, so dedicated 480p/720p and flat-clip routes on 17-25s are reachable while short 5s clips never jump 5x to $1.20).
// Never reroutes on account/key/balance errors or timeouts where a task may already exist ('lost').
export const REROUTE = { MORE: 1.5, TRIES: 3, ASYNC_TRIES: 2, ASYNC_MAX_MS: 20 * 60_000, COOL_HITS: 2, COOL_MS: 10 * 60_000 };
const canRerouteSync = (err) => ['bad', 'access', 'gone', 'down'].includes(err?.why);

// Per-instance rolling route health: COOL_HITS consecutive failures cools a route off for COOL_MS so back-to-back shots
// start directly on a healthier eligible pool (while keeping the user's quoted price), healing immediately on any success.
const routeHealth = new Map();
let oldReroute = false;
export function noteRouteOk(route) {
  if (route) routeHealth.delete(route);
}
export function noteRouteFail(route, now = Date.now()) {
  if (!route) return;
  const prev = routeHealth.get(route);
  const fails = (prev && prev.at > now - REROUTE.COOL_MS ? prev.fails : 0) + 1;
  routeHealth.set(route, { fails, at: now, until: fails >= REROUTE.COOL_HITS ? now + REROUTE.COOL_MS : 0 });
}
export function coolRoutes(now = Date.now()) {
  const out = new Set();
  for (const [r, h] of routeHealth.entries()) {
    if (h.until > now) out.add(r);
    else if (now - h.at >= REROUTE.COOL_MS) routeHealth.delete(r);
  }
  return out;
}
export const _resetRouteHealth = () => { routeHealth.clear(); oldReroute = false; };

async function rerouteRow(cfg, { id, route, usd, request, task = null, settings = null }) {
  const base = { p_id: id, p_route: route, p_usd: Math.round(usd * 1e6) / 1e6, p_request: request };
  if (!oldReroute && (task !== null || settings !== null)) {
    try {
      return await rpc(cfg, 'vid_reroute', { ...base, p_task: task, p_settings: settings }, 'videos');
    } catch (err) {
      if (err?.code !== 'PGRST202') throw err;
      oldReroute = true;
      console.warn('[videos] vid_reroute has no p_task/p_settings: run supabase/videos.sql again (async route cycling off until then)');
      if (task !== null) return false;
    }
  }
  if (task !== null) return false;
  return rpc(cfg, 'vid_reroute', base, 'videos').catch(() => false);
}

// → { ok: true, job, cost, credits, queued? } or { ok: false, why, …more } (its credits are never spent on a "no" before it's
// sent; one the service refuses after is given back: refunded: true)
const ests = new Map();                 // the service's estimates, kept 30 minutes per server copy (route|res|seconds → usd)
export const _resetEstimates = () => ests.clear();
async function estimate(cfg, route, res, seconds, now) {
  if (ROUTES[route]?.per === 'token') return null;            // its estimate is only a preview: our own sum counts
  const key = `${route}|${res}|${seconds}`;
  const have = ests.get(key);
  if (have && now - have.at < 30 * 60_000) return have.usd;
  const usd = await fhEstimate(cfg, { route, seconds, res });
  if (usd !== null) ests.set(key, { usd, at: now });
  return usd;
}

export async function makeShot(cfg, { wallet, input, cost = null, now = Date.now() }) {
  const r = readShot(input);
  if (!r.ok) return r;
  const s = r.shot;
  const code = studioWallet(cfg.passSecret, wallet);
  const specs = await fhSpecs(cfg, { now, wait: false });
  // the video it starts from (Extend, Upscale, a draft finished in HD) and optional visual anchor (Drama Studio Shot 1): this wallet's own, made
  let src = null, anchorJob = null;
  if (s.from) {
    src = await rpc(cfg, 'vid_get', { p_id: s.from }, 'videos');
    if (!src || src.wallet_code !== code || src.status !== 'done') return { ok: false, why: 'from' };
    // (2026-12-02) Extend: even if src.frame isn't flagged yet (e.g. recovered into storage before vid_frame_set SQL is run),
    // assetFrom checks storage below and returns 'no_frame' before spending credits if last.jpg truly isn't there.
    if (s.final) {
      if (!src.draft || src.route !== 'sd25-pro' || !src.task) return { ok: false, why: 'from' };
      if (now - Date.parse(src.done_at) > VJ.DRAFT_MS) return { ok: false, why: 'draft_old' };
      Object.assign(s, { tool: src.tool, seconds: src.seconds, ratio: src.ratio });
    }
    if (s.tool === 'upscale') {
      if (!(Number(src.bytes) <= VJ.UPSCALE_MAX)) return { ok: false, why: 'too_big' };
      if (UPSCALE.res.indexOf(s.res) <= UPSCALE.res.indexOf(src.res)) return { ok: false, why: 'res' };
      s.seconds = Math.max(1, Math.ceil(src.seconds));
    }
    if (s.tool === 'edit') {
      if (!(Number(src.bytes) <= VJ.UPSCALE_MAX)) return { ok: false, why: 'too_big' };
      if (!(Number(src.seconds) >= EDIT.minSeconds - 0.25 && Number(src.seconds) <= EDIT.maxSeconds + 0.5)) return { ok: false, why: 'edit_length' };
      s.seconds = Math.min(EDIT.maxSeconds, Math.max(EDIT.minSeconds, Math.ceil(Number(src.seconds) - 0.25)));
      s.ratio = RATIOS[src.ratio] ? src.ratio : null;
    }
  }
  if (s.anchor && s.anchor !== s.from) {
    anchorJob = await rpc(cfg, 'vid_get', { p_id: s.anchor }, 'videos');
    if (!anchorJob || anchorJob.wallet_code !== code || anchorJob.status !== 'done') return { ok: false, why: 'from' };
  }
  // its uploads: this wallet's own, passed (their kinds and lengths, for its price and its limits)
  const upIds = s.tool === 'upscale' ? (s.upload ? [s.upload] : []) : [...s.images, ...s.videos, ...s.audios, ...(s.tool === 'edit' && s.upload ? [s.upload] : [])];
  const rows = await Promise.all(upIds.map((id) => rpc(cfg, 'vid_upload_get', { p_id: id }, 'videos')));
  if (rows.some((u) => !u || u.wallet_code !== code || u.status !== 'ok')) return { ok: false, why: 'upload' };
  const kindOf = new Map(rows.map((u) => [u.id, u]));
  const wrong = (list, kind) => list.some((id) => kindOf.get(id)?.kind !== kind);
  if (wrong(s.images, 'image') || wrong(s.videos, 'video') || wrong(s.audios, 'audio')) return { ok: false, why: 'upload' };
  const secs = (list) => list.reduce((t, id) => t + Math.ceil(Number(kindOf.get(id)?.seconds) || 0), 0);
  if (s.tool === 'edit' && s.upload) {
    const u = kindOf.get(s.upload);
    if (u?.kind !== 'video') return { ok: false, why: 'upload' };
    if (!(Number(u.seconds) >= EDIT.minSeconds - 0.25 && Number(u.seconds) <= EDIT.maxSeconds + 0.5)) return { ok: false, why: 'edit_length' };
    s.seconds = Math.min(EDIT.maxSeconds, Math.max(EDIT.minSeconds, Math.ceil(Number(u.seconds) - 0.25)));
  }
  // an edit's clip goes in and the new one comes out as long: both are billed (the "with a reference video" rate)
  const vidSeconds = s.final ? Number(src?.settings?.vidSeconds) || 0 : s.tool === 'edit' ? s.seconds : secs(s.videos);
  if (vidSeconds > MAX_REFS.vidSeconds || secs(s.audios) > MAX_REFS.audSeconds) return { ok: false, why: 'refs_long' };
  if (s.tool === 'upscale' && s.upload) {
    if (kindOf.get(s.upload)?.kind !== 'video') return { ok: false, why: 'upload' };
    s.seconds = Math.max(1, Math.ceil(Number(kindOf.get(s.upload).seconds) || 0));
  }
  // its price: the cheapest route that can make it (the routes the service says are down left out)
  const words = s.final || s.tool === 'upscale' ? '' : fullPrompt(s);
  const needAnchorImg = Boolean(anchorJob);
  const counts = { img: s.images.length + (s.tool === 'extend' ? 1 : 0) + (needAnchorImg ? 1 : 0), vid: s.videos.length + (s.tool === 'edit' ? 1 : 0), aud: s.audios.length };
  if (words) {
    const missing = missingTags(words, { img: s.images.length + (s.tool === 'extend' ? 1 : 0), vid: counts.vid, aud: counts.aud });
    if (missing.length) return { ok: false, why: 'tags', tags: missing };
  }
  let pick, q = null;
  if (s.tool === 'upscale') {
    if (s.seconds > UPSCALE.maxSeconds) return { ok: false, why: 'seconds' };
    if (specs.down.has('upscale')) return { ok: false, why: 'model_busy' };
    pick = { route: 'upscale', usd: upscaleUsd(s.res, s.seconds) };
  } else {
    q = { res: s.res, seconds: s.seconds, ratio: s.ratio || '16:9', ...counts, vidSeconds, promptLength: words.length, draft: s.draft, edit: s.tool === 'edit' };
    pick = pickRoute(s.model, q, { down: specs.down });
    if (!pick.route) return { ok: false, why: pick.why === 'busy' ? 'model_busy' : 'settings', field: pick.why };
  }
  const credits = toCredits(pick.usd);
  // the page showed another price (a route went down, the list changed): say so first, so nobody pays what they didn't see
  if (cost !== null && Number(cost) !== credits) return { ok: false, why: 'price', cost: credits };
  // (2026-12-03) If the cheapest route is cooled off after consecutive failures on this server copy, start straight on a
  // healthy pool within REROUTE.MORE while keeping the quoted price unchanged.
  let send = pick;
  if (q && !s.final) {
    const cool = coolRoutes(now);
    if (cool.has(pick.route)) {
      const healthy = routeChain(s.model, q, { down: new Set([...specs.down, ...cool]), maxCredits: Math.ceil(credits * REROUTE.MORE), preferSafe: true });
      if (healthy.length) send = healthy[0];
    }
  }
  // (2026-12-02) Video-only continuity anchoring: carry the previous shot's clip (Extend) or Shot 1's clip (Cuts anchor)
  // on zero-extra-cost routes (per !== 'token' with video-ref slots) so camera momentum, lighting, props & audio lock seamlessly.
  const clipJob = s.tool === 'extend' ? src : anchorJob;
  const canCarryClip = (route) => Boolean(
    clipJob && ROUTES[route]?.per !== 'token' && ROUTES[route]?.vid > s.videos.length
    && Number(clipJob.parts) >= 1 && Number(clipJob.parts) <= 2
    && Number(clipJob.bytes) > 0 && Number(clipJob.bytes) <= 45_000_000
    && vidSeconds + Math.ceil(Number(clipJob.seconds) || 0) <= MAX_REFS.vidSeconds,
  );
  // the service's own price, the words' look and the references' links, at once
  const extendFrame = s.tool === 'extend' ? framePath(src.id, 'last') : null;
  // (2026-12-01) pictures made the frame's size for the routes that need it (any route it may go to: the next one may too)
  const fit = picturesFit(s);
  const fitFrameOpt = FITS_PICTURES(send.route) ? { ...frameSize(s.res, s.ratio), mode: 'cover' } : null;
  const fitAnchorOpt = FITS_PICTURES(send.route) ? { ...frameSize(s.res, s.ratio), mode: 'contain' } : null;
  const [est, verdict, links, frameLink, anchorLink, clipLink, sourceLink] = await Promise.all([
    estimate(cfg, send.route, s.res, s.seconds, now),
    words ? checkPrompt(cfg, s.prompt).catch((err) => ({ ok: null, err })) : { ok: true },
    upIds.length && !(s.tool === 'upscale') ? refLinks(cfg, rows, { now, fit: fit && FITS_PICTURES(send.route) ? fit : null }) : { ok: true, refs: [] },
    extendFrame ? assetFrom(cfg, extendFrame, 'image', 'image/jpeg', { fit: fitFrameOpt }) : null,
    needAnchorImg ? anchorAssetFrom(cfg, anchorJob, { fit: fitAnchorOpt }) : null,
    canCarryClip(send.route) ? videoAsset(cfg, clipJob, { timeoutMs: 9000 }) : null,
    s.tool === 'upscale' ? (s.upload ? refLinks(cfg, rows, { now }) : videoAsset(cfg, src))
      : s.tool === 'edit' && !s.upload ? videoAsset(cfg, src) : null,
  ]);
  const estLimit = send.route === pick.route ? credits : Math.ceil(credits * REROUTE.MORE);
  if (est !== null && toCredits(est) > estLimit) {
    console.warn(`[videos] the price list is out of date: ${send.route} at ${s.res} for ${s.seconds} s costs $${est}, AGI Studio asks ${credits} credits (src/video-studio/catalog.js)`);
    return { ok: false, why: 'price_list' };
  }
  if (verdict.ok === null) { console.warn(`[videos] a prompt couldn't be looked at: ${verdict.err?.message}`); return { ok: false, why: 'ai' }; }
  if (!verdict.ok) return { ok: false, why: 'prompt_no', reason: verdict.why };
  if (!links.ok) return links;
  if (extendFrame && !frameLink) return { ok: false, why: src?.frame === true ? 'busy' : 'no_frame' };
  let images = links.refs.filter((x) => x.kind === 'image').map((x) => x.url);
  let videos = links.refs.filter((x) => x.kind === 'video' && x.id !== s.upload).map((x) => ({ url: x.url, duration: Math.max(1, Math.round(x.seconds || 0)) }));
  const audios = links.refs.filter((x) => x.kind === 'audio').map((x) => ({ url: x.url, duration: Math.max(1, Math.round(x.seconds || 0)) }));
  if (frameLink) images = [frameLink, ...images];
  let anchorImgTag = null;
  if (anchorLink) {
    images = [...images, anchorLink];
    anchorImgTag = `@image${images.length}`;
  }
  if (s.tool === 'edit') {
    const link = s.upload ? links.refs.find((x) => x.id === s.upload)?.url : sourceLink;
    if (!link) return { ok: false, why: 'busy' };
    videos = [{ url: link, duration: s.seconds }];
  }
  let upVideos = null;
  if (s.tool === 'upscale') {
    const link = s.upload ? (sourceLink?.ok ? sourceLink.refs[0]?.url : null) : sourceLink;
    if (!link) return { ok: false, why: sourceLink?.why === 'expired' ? 'expired' : 'busy' };
    upVideos = [{ url: link, duration: s.seconds }];
  }
  const bodyFor = (route, { dropClip = false } = {}) => {
    const useClip = Boolean(!dropClip && clipLink && canCarryClip(route) && !upVideos);
    const routeVideos = useClip ? [...videos, { url: clipLink, duration: Math.max(1, Math.round(Number(clipJob.seconds) || 5)) }] : (upVideos || videos);
    const clipTag = useClip ? `@video${routeVideos.length}` : null;
    let routePrompt = words;
    if (s.tool === 'extend' && (clipTag || anchorImgTag)) {
      routePrompt = `${continuityLead({ tool: 'extend', clipTag, anchorImgTag })}${s.prompt}`.trim();
    } else if (s.tool !== 'extend' && s.tool !== 'edit' && s.tool !== 'upscale' && (anchorImgTag || clipTag)) {
      routePrompt = `${continuityLead({ tool: s.tool, anchorImgTag, anchorClipTag: clipTag })}${words}`.trim();
    }
    const maxLen = ROUTES[route]?.prompt || PROMPT.MAX;
    if (routePrompt.length > maxLen) routePrompt = routePrompt.slice(0, maxLen).trim();
    return {
      body: taskBody({
        route, prompt: routePrompt, seconds: s.seconds, ratio: s.ratio, res: s.res, images, videos: routeVideos, audios,
        draft: s.draft, from: s.final ? src.task : null, edit: s.tool === 'edit',
      }, specs.names?.[route]),
      usedClip: useClip,
    };
  };
  const firstBuilt = bodyFor(send.route);
  const body = firstBuilt.body;
  // its credits, and its row
  const id = newOrderId();
  const settings = {
    images: s.images, videos: s.videos, audios: s.audios, upload: s.upload || null, vidSeconds, final: s.final === true,
    tried: [send.route],
    ...(firstBuilt.usedClip ? { clipAnchor: true } : {}),
    ...(anchorImgTag ? { anchorImgTag } : {}),
    ...(s.anchor ? { anchor: s.anchor } : {}),
    ...(s.tool === 'extend' || s.final || s.tool === 'upscale' || s.tool === 'edit' ? { fromSeconds: src?.seconds ?? (s.tool === 'edit' ? s.seconds : null), fromRes: src?.res ?? null } : {}),
  };
  let st;
  try {
    st = await rpc(cfg, 'vid_start', {
      p_id: id, p_wallet: code, p_tool: s.tool, p_model: s.model, p_route: send.route, p_prompt: s.final ? (src.prompt || null) : (s.prompt || null),
      p_settings: settings, p_seconds: s.seconds, p_res: s.res, p_ratio: s.ratio, p_draft: s.draft, p_from: s.from, p_cost: credits,
      p_usd: Math.round(send.usd * 1e6) / 1e6, p_request: body, p_active_cap: cfg.vidActiveCap, p_day_cap: cfg.vidDayCap,
    }, 'videos');
  } catch (err) {
    // videos.sql from before Edit (its tools' check has no 'edit'): nothing was spent; every other tool works
    if (err?.code === '23514' && s.tool === 'edit') return { ok: false, why: 'edit_not_ready' };
    throw err;
  }
  if (st?.ok !== true) {
    const why = st?.why || 'busy';
    return { ok: false, why, ...(why === 'short' ? { have: (Number(st.paid) || 0) + (Number(st.free) || 0) + (Number(st.bonus) || 0), cost: credits } : {}) };
  }
  // sent
  try {
    const t = await fhCreate(cfg, body);
    noteRouteOk(send.route);
    await rpc(cfg, 'vid_sent', { p_id: id, p_task: t.id }, 'videos');
    return { ok: true, id, cost: credits, credits: st.credits, ...(send.route !== pick.route ? { rerouted: true } : {}) };
  } catch (first) {
    let err = first;
    if (canRerouteSync(err) || err.why === 'busy') noteRouteFail(send.route, now);
    // (2026-12-01; 2026-12-03) turned down at once: cycle through eligible routes within REROUTE.MORE (preferring separate
    // no-video-ref pools on safety refusals, and never retrying key/balance/lost errors).
    if (canRerouteSync(err) && q && !s.final) {
      const tried = new Set([send.route]);
      for (let k = 0; k < REROUTE.TRIES; k++) {
        const isRefused = REFUSED.test(String(err?.text || err?.message || ''));
        const alts = routeChain(s.model, q, { down: specs.down, tried, maxCredits: Math.ceil(credits * REROUTE.MORE), preferSafe: isRefused });
        const alt = alts[0];
        if (!alt) break;
        tried.add(alt.route);
        const built = bodyFor(alt.route, { dropClip: isRefused });
        const nextSettings = {
          ...settings,
          tried: [...tried],
          clipAnchor: built.usedClip,
          ...(isRefused && firstBuilt.usedClip && !built.usedClip ? { strippedClip: true } : {}),
        };
        try {
          const t = await fhCreate(cfg, built.body);
          noteRouteOk(alt.route);
          await rpc(cfg, 'vid_sent', { p_id: id, p_task: t.id }, 'videos');
          const $ = (x) => `$${(Math.round(x * 1e4) / 1e4).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
          console.warn(`[videos] ${id}: ${send.route} turned it down (${err.message}); made on ${alt.route} instead (${$(alt.usd)} for the ${$(pick.usd)} asked)`);
          await rerouteRow(cfg, { id, route: alt.route, usd: alt.usd, request: built.body, settings: nextSettings });
          return { ok: true, id, cost: credits, credits: st.credits, rerouted: true };
        } catch (next) {
          err = next;
          if (canRerouteSync(err) || err.why === 'busy') noteRouteFail(alt.route, now);
          if (err.why === 'busy') {
            await rerouteRow(cfg, { id, route: alt.route, usd: alt.usd, request: built.body, settings: nextSettings });
            break;
          }
          if (!canRerouteSync(err)) break;
        }
      }
    }
    if (err.why === 'busy') {
      await rpc(cfg, 'vid_sent', { p_id: id, p_task: null }, 'videos');
      return { ok: true, id, cost: credits, credits: st.credits, queued: true };
    }
    const why = failWhy(err);
    // (2026-12-02) A prompt that already passed our Gemini PG-13 check but tripped the video model's strict filter
    // (e.g. anime sword/action wording with a real portrait) is marked 'filtered' so false positives never trigger a 24 h lockout.
    const stored = why === 'refused' ? 'filtered' : why;
    if (err.why === 'lost') console.warn(`[videos] ${id}: the video service's answer never came (${err.message}): given back; check its task log around ${new Date(now).toISOString()}`);
    else console.warn(`[videos] ${id}: the video service said no: ${err.message}`);
    if (err.why === 'key' || err.why === 'balance') console.error(`[videos] the video service can't make videos (${err.why}): ${err.why === 'balance' ? 'top up the account' : 'check FRAMEHUSH_API_KEY'}`);
    const f = await fail(cfg, id, stored, err.text || err.message, true);
    return { ok: false, why: 'failed', reason: stored, refunded: f.refunded === true, credits: f.credits };
  }
}

// One of our files sent to the service's file store → its link, or null (it isn't there, or the store didn't answer)
async function assetFrom(cfg, path, kind, type, { fit = null } = {}) {
  const F = await import('./studio-files.js');
  try {
    let bytes = await F.getFile(cfg, path, { max: 12_000_000, timeoutMs: 8000 });
    if (bytes && fit && kind === 'image') { bytes = await fitFrame(bytes, fit); type = 'image/jpeg'; }
    return bytes ? (await fhAsset(cfg, { kind, bytes, type, name: path.split('/').pop() })).url : null;
  } catch (err) {
    console.warn(`[videos] a file for the video service: ${err.message}`);
    return null;
  }
}
// Shot 1 visual anchor frame: prefers full-res first.jpg, falls back to last.jpg or poster.webp (converted to JPEG)
async function anchorAssetFrom(cfg, j, { fit = null } = {}) {
  const F = await import('./studio-files.js');
  try {
    let bytes = await F.getFile(cfg, framePath(j.id, 'first'), { max: 12_000_000, timeoutMs: 6000 }).catch(() => null);
    if (!bytes) bytes = await F.getFile(cfg, framePath(j.id, 'last'), { max: 12_000_000, timeoutMs: 6000 }).catch(() => null);
    if (!bytes) {
      const webp = await F.getFile(cfg, posterPath(j.id), { max: 8_000_000, timeoutMs: 6000 }).catch(() => null);
      if (webp) {
        const sharp = await F.loadSharp();
        bytes = await sharp(webp).jpeg({ quality: 90 }).toBuffer();
      }
    }
    if (!bytes) return null;
    if (fit) bytes = await fitFrame(bytes, fit);
    return (await fhAsset(cfg, { kind: 'image', bytes, type: 'image/jpeg', name: 'anchor.jpg' }, { timeoutMs: 12_000 })).url;
  } catch (err) {
    console.warn(`[videos] an anchor frame for the video service: ${err.message}`);
    return null;
  }
}
// One of our videos (all its parts) sent to the service's file store, for the upscaler / edit / continuity → its link, or null
async function videoAsset(cfg, j, { timeoutMs = 20_000 } = {}) {
  const F = await import('./studio-files.js');
  try {
    const partMs = Math.min(15_000, timeoutMs);
    const parts = await Promise.all(Array.from({ length: j.parts }, (_, n) => F.getFile(cfg, partPath(j.id, n), { max: VJ.PART + TAG.length + 10, timeoutMs: partMs })));
    if (parts.some((p) => !p)) return null;
    return (await fhAsset(cfg, { kind: 'video', bytes: Buffer.concat(parts), type: 'video/mp4', name: 'source.mp4' }, { timeoutMs })).url;
  } catch (err) {
    console.warn(`[videos] a video for the video service: ${err.message}`);
    return null;
  }
}

// Why one couldn't be made, as our pages say it: the service's (or our) safety check, its own limits, it took too long, the
// service itself
const REFUSED = /审核|违规|敏感|不合规|moderat|sensitive|safety|policy|nsfw|inappropriate|not allowed|violat|content.?(?:filter|check|review)/i;
const LIMITS = /参考|秒|时长|分辨率|比例|reference|duration|seconds|resolution|ratio|aspect|too (?:long|short)|exceed|invalid/i;
export function failWhy(err) {
  const text = String(err?.text || err?.message || '');
  if (REFUSED.test(text)) return 'refused';
  if (err?.why === 'bad' || LIMITS.test(text)) return 'settings';
  if (err?.why === 'key' || err?.why === 'balance' || err?.why === 'access') return 'service';
  if (err?.why === 'busy' || err?.why === 'down' || err?.why === 'lost') return 'busy';
  return 'failed';
}
export async function fail(cfg, id, why, detail, refund = true) {
  const r = await rpc(cfg, 'vid_fail', { p_id: id, p_error: why, p_detail: detail ? String(detail).slice(0, 240) : null, p_refund: refund }, 'videos');
  return { refunded: r?.refunded === true };
}

// Rebuilds a shot's prompt without an optional continuity @video tag when cycling onto a no-video-ref route (or retrying
// after an upstream @video safety refusal), keeping @image1 and any Shot 1 anchor image intact.
function promptWithoutClip(j, route) {
  const s = j.settings && typeof j.settings === 'object' ? j.settings : {};
  const anchorImgTag = typeof s.anchorImgTag === 'string' ? s.anchorImgTag : null;
  const raw = String(j.prompt || '');
  const words = fullPrompt({ tool: j.tool, model: j.model, prompt: raw });
  let out = words;
  if (j.tool === 'extend' && anchorImgTag) {
    out = `${continuityLead({ tool: 'extend', clipTag: null, anchorImgTag })}${raw}`.trim();
  } else if (j.tool !== 'extend' && j.tool !== 'edit' && j.tool !== 'upscale' && anchorImgTag) {
    out = `${continuityLead({ tool: j.tool, anchorImgTag, anchorClipTag: null })}${words}`.trim();
  }
  const maxLen = ROUTES[route]?.prompt || PROMPT.MAX;
  return out.length > maxLen ? out.slice(0, maxLen).trim() : out;
}

// (2026-12-03) Async route failover when an upstream task fails during polling (e.g. #39 safety false-positive or upstream
// error): leases the job, probes 6-arg vid_reroute before submitting (so an older DB never orphans a billable task), and
// cycles to the next eligible route within REROUTE.MORE (preferring separate no-video-ref pools on safety blocks).
async function cycleFailed(cfg, j, why, now) {
  if (oldReroute) return null;
  if (j.tool === 'upscale' || j.tool === 'edit' || j.settings?.final) return null;
  if (!['refused', 'settings', 'failed', 'busy'].includes(why)) return null;
  if ((Number(j.tries) || 0) >= REROUTE.ASYNC_TRIES) return null;
  if (!j.request || typeof j.request !== 'object') return null;
  if (j.created_at && now - Date.parse(j.created_at) > REROUTE.ASYNC_MAX_MS) return null;

  const s = j.settings && typeof j.settings === 'object' ? j.settings : {};
  const userImgs = Array.isArray(s.images) ? s.images.length : 0;
  const userVids = Array.isArray(s.videos) ? s.videos.length : 0;
  const userAuds = Array.isArray(s.audios) ? s.audios.length : 0;
  const reqImgs = Array.isArray(j.request.images) ? j.request.images : [];
  const reqVids = Array.isArray(j.request.videos) ? j.request.videos : [];
  const reqAuds = Array.isArray(j.request.audios) ? j.request.audios : [];
  const hasOptClip = Boolean(s.clipAnchor === true && reqVids.length > userVids);
  const q = {
    res: j.res,
    seconds: j.seconds,
    ratio: j.ratio || '16:9',
    img: Math.max(userImgs, reqImgs.length),
    vid: userVids,
    aud: Math.max(userAuds, reqAuds.length),
    vidSeconds: Number(s.vidSeconds) || 0,
    promptLength: String(j.request.prompt || j.prompt || '').length,
    draft: j.draft === true,
    edit: false,
  };
  const tried = new Set([...(Array.isArray(s.tried) ? s.tried : []), j.route]);
  const specs = await fhSpecs(cfg, { now, wait: false }).catch(() => ({ down: new Set(), names: {} }));
  const maxCredits = Math.ceil(Number(j.cost || 0) * REROUTE.MORE);
  const candidates = routeChain(j.model, q, { down: specs.down, tried, maxCredits, preferSafe: why === 'refused' });
  // Single-route resolutions (e.g. 4K on sd25): if an optional continuity @video1 triggered safety, retry once without it.
  if (!candidates.length && why === 'refused' && hasOptClip && !s.strippedClip && ROUTES[j.route]) {
    candidates.push({ route: j.route, usd: Number(j.usd) || 0, credits: Number(j.cost) || 0, stripOnly: true });
  }
  if (!candidates.length) return null;

  if (!(await rpc(cfg, 'vid_lease', { p_id: j.id, p_secs: VJ.LEASE_S }, 'videos'))) return { state: 'making', later: true };
  const fresh = await rpc(cfg, 'vid_get', { p_id: j.id }, 'videos');
  if (!fresh || fresh.status !== 'making' || fresh.task !== j.task) return { state: fresh?.status || 'making' };

  let tries = 0;
  for (const alt of candidates) {
    if (tries >= REROUTE.TRIES) break;
    tries += 1;
    const dropClip = Boolean(hasOptClip && (alt.stripOnly || why === 'refused' || (ROUTES[alt.route]?.vid || 0) <= userVids));
    const routeVideos = dropClip ? reqVids.slice(0, userVids) : reqVids;
    const maxLen = ROUTES[alt.route]?.prompt || PROMPT.MAX;
    const rawPrompt = dropClip ? promptWithoutClip(j, alt.route) : String(j.request.prompt || j.prompt || '');
    const routePrompt = rawPrompt.length > maxLen ? rawPrompt.slice(0, maxLen).trim() : rawPrompt;
    const altBody = taskBody({
      route: alt.route, prompt: routePrompt, seconds: j.seconds, ratio: j.ratio || '16:9', res: j.res,
      images: reqImgs, videos: routeVideos, audios: reqAuds, draft: j.draft === true,
    }, specs.names?.[alt.route]);
    tried.add(alt.route);
    const nextSettings = {
      ...s,
      tried: [...tried],
      ...(dropClip ? { clipAnchor: false, strippedClip: true } : {}),
    };
    // Probe 6-arg vid_reroute before submitting to FrameHush so an older DB never orphans a billable task
    try {
      const ok = await rpc(cfg, 'vid_reroute', {
        p_id: j.id, p_route: j.route, p_usd: Math.round((Number(j.usd) || 0) * 1e6) / 1e6, p_request: null, p_task: null, p_settings: nextSettings,
      }, 'videos');
      if (!ok) return { state: 'making', later: true };
    } catch (err) {
      if (err?.code === 'PGRST202') {
        oldReroute = true;
        console.warn('[videos] vid_reroute has no p_task/p_settings: run supabase/videos.sql again (async route cycling off until then)');
        return null;
      }
      throw err;
    }
    try {
      const next = await fhCreate(cfg, altBody, { timeoutMs: 12_000 });
      noteRouteOk(alt.route);
      await rpc(cfg, 'vid_reroute', {
        p_id: j.id, p_route: alt.route, p_usd: Math.round(alt.usd * 1e6) / 1e6, p_request: altBody, p_task: next.id, p_settings: nextSettings,
      }, 'videos');
      console.warn(`[videos] ${j.id}: ${j.route} failed (${why}); cycled to ${alt.route}${dropClip ? ' (without continuity clip)' : ''}`);
      return { state: 'making', progress: 0, rerouted: true };
    } catch (err) {
      if (canRerouteSync(err) || err.why === 'busy') noteRouteFail(alt.route, now);
      if (['key', 'balance', 'lost'].includes(err.why)) break;
    }
  }
  return null;
}

// ---------- 2: how it's going ----------
// Asks the service about one video that's being made, at most every VJ.LOOK_EVERY_MS (j: its row). → its state
export async function poll(cfg, j, { now = Date.now(), force = false } = {}) {
  if (j.status !== 'making' || !j.task) return { state: j.status };
  if (!force && j.checked_at && now - Date.parse(j.checked_at) < VJ.LOOK_EVERY_MS) return { state: 'making' };
  if (now - Date.parse(j.sent_at || j.created_at) > VJ.MAKING_MAX_MS) {
    await fail(cfg, j.id, 'timeout', 'not made in 3 hours', true);
    return { state: 'failed' };
  }
  let t;
  try { t = await fhTask(cfg, j.task); } catch (err) {
    if (err.why === 'gone') { await fail(cfg, j.id, 'failed', 'its task is gone', true); return { state: 'failed' }; }
    return { state: 'making', later: true };
  }
  if (t.status === 'failed') {
    // its own words decide: filtered by the model, a setting it couldn't make, or just not made
    const why = failWhy({ text: t.error?.text });
    if (['refused', 'settings', 'failed', 'busy'].includes(why)) noteRouteFail(j.route, now);
    const cycled = await cycleFailed(cfg, j, why, now).catch((err) => {
      console.warn(`[videos] ${j.id}: route failover failed: ${err?.message}`);
      return null;
    });
    if (cycled) return cycled;
    await fail(cfg, j.id, why === 'settings' ? 'settings' : why === 'refused' ? 'filtered' : 'failed', `${t.error?.code || ''} ${t.error?.text || ''}`.trim(), true);
    return { state: 'failed' };
  }
  if (t.status === 'done') {
    noteRouteOk(j.route);
    await rpc(cfg, 'vid_step', { p_id: j.id, p_status: 'saving', p_progress: 100 }, 'videos');
    return { state: 'saving' };
  }
  await rpc(cfg, 'vid_step', { p_id: j.id, p_status: 'making', p_progress: t.progress ?? null }, 'videos');
  return { state: 'making', progress: t.progress };
}

// One the service was too busy for: sent again (the same request), for a while
async function resend(cfg, j, { now = Date.now() } = {}) {
  if (now - Date.parse(j.created_at) > VJ.QUEUE_MAX_MS || !j.request) {
    await fail(cfg, j.id, 'busy', 'the video service stayed busy', true);
    return { state: 'failed' };
  }
  try {
    const t = await fhCreate(cfg, j.request);
    noteRouteOk(j.route);
    await rpc(cfg, 'vid_sent', { p_id: j.id, p_task: t.id }, 'videos');
    return { state: 'making' };
  } catch (err) {
    if (err.why === 'busy') { await rpc(cfg, 'vid_sent', { p_id: j.id, p_task: null }, 'videos'); return { state: 'queued' }; }
    if (canRerouteSync(err)) noteRouteFail(j.route, now);
    const why = failWhy(err);
    await fail(cfg, j.id, why === 'refused' ? 'filtered' : why, err.text || err.message, true);
    return { state: 'failed' };
  }
}

// ---------- 2b: a made video, copied, framed and looked at (the clock) ----------
// → { state: 'saving' (more next minute) | 'done' | 'failed', parts? }
// Its row while it's kept. p_c2pa goes only with a video that has Content Credentials, and when the database still has
// vid_saving from before them (videos.sql of the morning of 2026-11-30: no p_c2pa), it's kept all the same, untagged, only
// unmarked until videos.sql is run again: so this code never stops videos being saved, whichever videos.sql was run last.
let oldSaving = false;
export async function savingRow(cfg, args, c2pa) {
  if (c2pa) {
    try { return await rpc(cfg, 'vid_saving', { ...args, p_c2pa: true }, 'videos'); } catch (err) {
      if (err?.code !== 'PGRST202') throw err;
      if (!oldSaving) { oldSaving = true; console.warn('[videos] vid_saving has no p_c2pa: run supabase/videos.sql again (Content Credentials kept, not marked)'); }
    }
  }
  return rpc(cfg, 'vid_saving', args, 'videos');
}

export async function save(cfg, j, { deadline, files = null, frames = null } = {}) {
  const F = files || await import('./studio-files.js');
  const left = () => deadline - Date.now();
  let arts;
  try { arts = await fhArtifacts(cfg, j.task); } catch (err) {
    if (err.why === 'gone') { await fail(cfg, j.id, 'expired', 'its file was gone before it was copied', true); return { state: 'failed' }; }
    return { state: 'saving', later: true };
  }
  if (arts.state === 'expired' || arts.state === 'empty') {
    await fail(cfg, j.id, 'expired', `its file: ${arts.state}`, true);
    return { state: 'failed' };
  }
  if (arts.state !== 'ready' || !arts.video) return { state: 'saving', later: true };
  const url = arts.video.url;
  let total = Number(j.bytes) || 0, saved = Number(j.saved) || 0, parts = Number(j.parts) || 0;
  const ps = Number(j.part_size) || VJ.PART;
  let tagged = j.tagged === true;
  const c2pa = j.c2pa === true;
  if (!total) {
    let head;
    try { head = await fhRead(url, { start: 0, end: 15, max: 64 }); } catch { return { state: 'saving', later: true }; }
    const size = Number(head.total);
    if (!(size > 1000)) return { state: 'saving', later: true };
    if (size > VJ.MAX_BYTES) { await fail(cfg, j.id, 'too_big', `${size} bytes`, true); return { state: 'failed' }; }
    const mp4 = head.bytes.toString('latin1', 4, 8) === 'ftyp';
    // its maker's Content Credentials, if it has them: then it's kept exactly as made (our tag would break their signature)
    let credentials = false;
    if (mp4) {
      try { credentials = await hasC2pa(async (start, end) => (await fhRead(url, { start, end, max: 64, timeoutMs: 6000 })).bytes, size); } catch { return { state: 'saving', later: true }; }
    }
    tagged = mp4 && !credentials;
    total = size;
    parts = Math.ceil(size / ps);
    await savingRow(cfg, { p_id: j.id, p_bytes: size + (tagged ? TAG.length : 0), p_parts: parts, p_part_size: ps, p_saved: 0, p_mime: 'video/mp4', p_tagged: tagged }, credentials);
    j = { ...j, c2pa: credentials };
  } else if (tagged) total -= TAG.length;
  // its parts, as many as there's time for (a single-part video stays in memory so ffmpeg reads it locally, never over HTTPS)
  let localBytes = null;
  while (saved < total && left() > VJ.PART_NEEDS_MS) {
    const n = Math.floor(saved / ps);
    const end = Math.min(total, (n + 1) * ps) - 1;
    let got;
    try { got = await fhRead(url, { start: n * ps, end, max: ps + 1, timeoutMs: Math.min(15_000, left() - 4000) }); } catch (err) {
      console.warn(`[videos] ${j.id}: copying part ${n}: ${err.message}`);
      return { state: 'saving', later: true };
    }
    if (got.bytes.length !== end - n * ps + 1) return { state: 'saving', later: true };
    const last = end === total - 1;
    const bytes = last && tagged ? Buffer.concat([got.bytes, TAG]) : got.bytes;
    try { await F.putFile(cfg, partPath(j.id, n), bytes, parts === 1 ? 'video/mp4' : 'application/octet-stream', { timeoutMs: Math.max(3000, Math.min(15_000, left() - 2000)) }); } catch (err) {
      console.warn(`[videos] ${j.id}: keeping part ${n}: ${err.message}`);
      return { state: 'saving', later: true };
    }
    if (parts === 1 && n === 0) localBytes = bytes;
    saved = end + 1;
    await savingRow(cfg, { p_id: j.id, p_bytes: total + (tagged ? TAG.length : 0), p_parts: parts, p_part_size: ps, p_saved: saved, p_mime: 'video/mp4', p_tagged: tagged }, j.c2pa === true || c2pa);
  }
  if (saved < total || left() < VJ.END_NEEDS_MS) return { state: 'saving', parts: Math.floor(saved / ps) };
  // its poster (the service's), its first and last frames (ffmpeg from the local MP4 file), and the AI's look at them
  const sharp = await F.loadSharp();
  const pics = [];
  let poster = false, frame = false;
  if (arts.poster) {
    try {
      const p = await fhRead(arts.poster.url, { max: 8_000_000, timeoutMs: 6000 });
      const webp = await sharp(p.bytes, { limitInputPixels: 60_000_000 }).resize(960, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      await F.putFile(cfg, posterPath(j.id), webp, 'image/webp', { timeoutMs: 6000 });
      poster = true;
      const firstJpeg = await sharp(p.bytes, { limitInputPixels: 60_000_000 }).resize(1920, 1920, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      await F.putFile(cfg, framePath(j.id, 'first'), firstJpeg, 'image/jpeg', { timeoutMs: 6000 }).catch(() => {});
      pics.push(await sharp(p.bytes, { limitInputPixels: 60_000_000 }).resize(512, 512, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer());
    } catch (err) { console.warn(`[videos] ${j.id}: its poster: ${err.message}`); }
  }
  try {
    const budget = Math.max(4000, left() - 3000);
    let f = null;
    if (frames) {
      f = await frames(url, { first: !poster, timeoutMs: budget });
    } else {
      const VF = await import('./vid-frames.js');
      if (localBytes) f = await VF.grabFrames(localBytes, { first: !poster, timeoutMs: budget });
      else f = await VF.framesFromStorage(cfg, { id: j.id, parts, bytes: total }, { first: !poster, timeoutMs: budget, files: F });
    }
    if (f?.first) {
      const webp = await sharp(f.first).resize(960, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      await F.putFile(cfg, posterPath(j.id), webp, 'image/webp', { timeoutMs: 6000 });
      poster = true;
      const firstJpeg = await sharp(f.first).resize(1920, 1920, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      await F.putFile(cfg, framePath(j.id, 'first'), firstJpeg, 'image/jpeg', { timeoutMs: 6000 }).catch(() => {});
      pics.push(await sharp(f.first).resize(512, 512, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer());
    }
    if (f?.last) {
      const jpeg = await sharp(f.last).resize(1920, 1920, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      await F.putFile(cfg, framePath(j.id, 'last'), jpeg, 'image/jpeg', { timeoutMs: 6000 });
      frame = true;
      pics.push(await sharp(f.last).resize(512, 512, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer());
    }
  } catch (err) { console.warn(`[videos] ${j.id}: its frames: ${err.message}`); }
  let checked = false;
  if (pics.length) {
    let v;
    try { v = await checkResult(cfg, pics); } catch (err) {
      console.warn(`[videos] ${j.id}: the AI's look: ${err.message}`);
      return { state: 'saving', later: true };                    // looked at next minute
    }
    if (!v.ok) {
      await removeFiles(cfg, j.id, parts, F).catch(() => {});
      await fail(cfg, j.id, 'refused', `our check: ${v.why}`, true);
      return { state: 'failed' };
    }
    checked = true;
  } else {
    console.warn(`[videos] ${j.id}: no poster or frame to look at: shown as the video service screened it`);
  }
  await rpc(cfg, 'vid_done', { p_id: j.id, p_poster: poster, p_frame: frame, p_checked: checked }, 'videos');
  return { state: 'done' };
}

export async function removeFiles(cfg, id, parts, files = null) {
  const F = files || await import('./studio-files.js');
  const names = [...Array.from({ length: Math.max(0, Number(parts) || 0) }, (_, n) => partPath(id, n)), posterPath(id), framePath(id, 'last'), framePath(id, 'first')];
  const listed = await F.listFiles(cfg, `vid/${id}`).catch(() => []);
  return F.deleteFiles(cfg, [...new Set([...names, ...listed])]);
}

// One video's next step (the clock, or the page asking: look = true never copies a file). → { state }
export async function tick(cfg, id, { now = Date.now(), deadline = Date.now() + 15_000, look = false, files = null, frames = null } = {}) {
  let j = await rpc(cfg, 'vid_get', { p_id: id }, 'videos');
  if (!j || !['queued', 'making', 'saving'].includes(j.status)) return { state: j?.status || 'gone' };
  if (j.status === 'making') {
    const p = await poll(cfg, j, { now, force: !look });
    if (p.state !== 'saving' || look) return p;
    j = await rpc(cfg, 'vid_get', { p_id: id }, 'videos');
  }
  if (look) return { state: j.status };
  if (!(await rpc(cfg, 'vid_lease', { p_id: id, p_secs: VJ.LEASE_S }, 'videos'))) return { state: j.status, busy: true };
  if (j.status === 'queued') return resend(cfg, j, { now });
  return save(cfg, j, { deadline, files, frames });
}

// ---------- the clock (every minute, /api/feed?studio) ----------
export async function vidClock(cfg, { now = Date.now(), deadline = Date.now() + 15_000, files = null, frames = null } = {}) {
  const out = { due: 0, done: 0, failed: 0, saving: 0 };
  const due = await rpc(cfg, 'vid_due', { p_limit: 12 }, 'videos');
  out.due = Array.isArray(due) ? due.length : 0;
  for (const id of Array.isArray(due) ? due : []) {
    if (Date.now() > deadline - 3000) break;
    try {
      const r = await tick(cfg, id, { now: Date.now(), deadline, files, frames });
      if (r.state === 'done') out.done += 1;
      else if (r.state === 'failed') out.failed += 1;
      else if (r.state === 'saving') out.saving += 1;
    } catch (err) {
      console.warn(`[videos] ${id}: ${err.message}`);
    }
  }
  if (new Date(now).getUTCMinutes() % 30 === 7 && Date.now() < deadline - 3000) {
    try { out.tidy = await tidy(cfg, { files }); } catch (err) { console.warn(`[videos] the tidy-up: ${err.message}`); }
  }
  return out;
}

export async function tidy(cfg, { files = null } = {}) {
  const t = await rpc(cfg, 'vid_tidy', { p_keep_days: cfg.vidKeepDays }, 'videos');
  const F = files || await import('./studio-files.js');
  const { removeUpload } = await import('./vid-uploads.js');
  let deleted = 0;
  for (const u of Array.isArray(t?.uploads) ? t.uploads : []) deleted += await removeUpload(cfg, u.id, u.ext).catch(() => 0);
  for (const v of Array.isArray(t?.files) ? t.files : []) deleted += await removeFiles(cfg, v.id, v.parts, F).catch(() => 0);
  // (2026-12-01) canvas timelines joined into one MP4, after their 2 days (a videos.sql from before them has none)
  if (Array.isArray(t?.joins) && t.joins.length) {
    const { removeJoin } = await import('./vid-join.js');
    for (const j of t.joins) deleted += await removeJoin(cfg, j.id, j.parts, F).catch(() => 0);
  }
  let stuck = 0;
  for (const id of Array.isArray(t?.stuck) ? t.stuck : []) {
    if ((await fail(cfg, id, 'timeout', 'stuck for a day', true).catch(() => null))) stuck += 1;
  }
  return { uploads: t?.uploads?.length || 0, expired: t?.files?.length || 0, files: deleted, stuck, joins: t?.joins?.length || 0 };
}

// ---------- what a page sees of one ----------
// (never its task, its route's service name, what it cost the studio or the service's own words)
export function jobView(j) {
  const done = j.status === 'done';
  const s = j.settings && typeof j.settings === 'object' ? j.settings : {};
  return {
    id: j.id, tool: j.tool, model: j.model, prompt: j.prompt || '', res: j.res, seconds: j.seconds, ratio: j.ratio || null,
    draft: j.draft === true, from: j.from_job || null, cost: j.cost, status: j.status, progress: j.progress ?? null,
    error: j.status === 'failed' ? j.error || 'failed' : null,
    created: Date.parse(j.created_at) || null, sent: Date.parse(j.sent_at) || null, done: Date.parse(j.done_at) || null,
    bytes: done ? Number(j.bytes) || null : null, parts: done ? Number(j.parts) || null : null, partSize: done ? Number(j.part_size) || null : null,
    poster: done && j.poster === true, frame: done && j.frame === true, hevc: j.res === '4k', c2pa: done && j.c2pa === true,
    refs: { images: Array.isArray(s.images) ? s.images : [], videos: Array.isArray(s.videos) ? s.videos : [], audios: Array.isArray(s.audios) ? s.audios : [] },
    upload: typeof s.upload === 'string' ? s.upload : null, vidSeconds: Number(s.vidSeconds) || 0, final: s.final === true,
    ...(typeof s.anchor === 'string' && VID_ID.test(s.anchor) ? { anchor: s.anchor } : {}),
  };
}
