// AGI Studio's video service (2026-11-29): its API, from our server only (FRAMEHUSH_API_KEY, a Vercel setting: never in a
// page, a log line or git). From its integration guide (www.framehush.com/video-studio/api-guide, updated 2026-11-26):
//   POST /v1/video-studio/capabilities { model }        → a model's known limits and state (free)
//   POST /v1/video-studio/estimate { model, duration, resolution } → { available, usd } (free, never charges)
//   POST /v1/videos { model, prompt, duration, ratio, resolution, images, videos, audios, draft?, draft_task_id? }
//        → { id: "task_…", status, progress }: the task is made and paid for (a failed one is refunded by itself).
//        Never sent twice by itself: an answer lost on the way (a timeout) may still have made one.
//   GET  /v1/videos/{id}                                → { status: queued | in_progress | completed | failed, progress, error }
//   GET  /v1/tasks/{id}/artifacts                       → { video_archive_state, artifacts: [{ key, mime_type, content_url }] }
//        content_url: a short-lived signed address (no key needed), which streams and takes HTTP ranges. The service keeps
//        a result 24 hours only: our clock copies it into our own storage first (server/vid-jobs.js).
// Its errors: an OpenAI-style envelope ({ error: { message, type, code } }) or, on video tasks, a flat one ({ code, message });
// links, keys and amounts in a message are masked by the service. Nothing here names the service to a visitor.
import { readLimited } from './coins.js';
import { FH_MODEL, resName } from './fh-models.js';

export const FH_BASE = 'https://www.framehush.com';
export const TASK_ID = /^task_[A-Za-z0-9]{6,80}$/;
const ANSWER_MAX = 400_000;
const fhOn = (cfg) => Boolean(cfg.fhKey);
export { fhOn };

// Its key and any signed address out of a text (a log line, an error)
export function scrubFh(text, key = '') {
  let s = String(text ?? '');
  if (key) s = s.split(key).join('***');
  return s.replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***').replace(/([?&](?:access|e|token|signature|sig)=)[^&\s"']+/gi, '$1***')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
}

// Its "no", sorted: why (what our server does about it) and its own message (masked by the service, for a person to fix)
//   key: our key is missing, wrong or switched off (the owner fixes it) · balance: the owner's account is out of money ·
//   access: the key may not use that model · bad: the request itself (never sent again as it is) · gone: not there ·
//   later: try again in a while (409) · busy: too many at once (429) · down: the service, or the way to it · lost: no answer
//   in time (a task may have been made)
const BALANCE = /quota|balance|insufficient|credit|余额|额度|不足/i;
export function fhError(status, data, key = '') {
  const e = data?.error && typeof data.error === 'object' ? data.error : data || {};
  const message = scrubFh(String(e.message || (typeof data === 'string' ? data : '') || ''), key).replace(/\s+/g, ' ').trim().slice(0, 240);
  const code = String(e.code || e.type || '').slice(0, 40);
  let why = 'down';
  if (status === 401) why = 'key';
  else if (status === 402 || ((status === 403 || status === 429) && BALANCE.test(message))) why = 'balance';
  else if (status === 403) why = 'access';
  else if (status === 400 || status === 413 || status === 422) why = 'bad';
  else if (status === 404 || status === 410) why = 'gone';
  else if (status === 409) why = 'later';
  else if (status === 429) why = 'busy';
  return Object.assign(new Error(`fh: HTTP ${status}${code ? ` ${code}` : ''}${message ? `: ${message}` : ''}`), { why, status, code, text: message });
}

async function call(cfg, method, path, { body = null, timeoutMs = 8000, form = null } = {}) {
  if (!fhOn(cfg)) throw Object.assign(new Error('fh: FRAMEHUSH_API_KEY is missing'), { why: 'key' });
  let res;
  try {
    res = await fetch(`${FH_BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${cfg.fhKey}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : form ? { body: form } : {}),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const late = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw Object.assign(new Error(`fh: ${late ? 'no answer in time' : scrubFh(String(err?.message || 'unreachable'), cfg.fhKey).slice(0, 80)}`), { why: late ? 'lost' : 'down' });
  }
  const bytes = await readLimited(res, ANSWER_MAX).catch(() => null);
  const text = bytes ? bytes.toString('utf8') : '';
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 300); }
  if (!res.ok) throw fhError(res.status, data, cfg.fhKey);
  if (!bytes) throw Object.assign(new Error('fh: an answer too big'), { why: 'down' });
  if (data === null || typeof data !== 'object') throw Object.assign(new Error('fh: an answer that is not JSON'), { why: 'down' });
  // a flat task error with a 200 (the guide: "Submit and task failures return { code: 'task_failed', message }")
  if (data.code === 'task_failed' && !data.id) throw fhError(400, data, cfg.fhKey);
  return data;
}

// ---------- what each model can do right now ----------
const n = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
// One route's capabilities, in the catalog's terms (src/video-studio/catalog.js applyLive). → { down, live, names } · throws
export async function fhCapabilities(cfg, route, { timeoutMs = 6000 } = {}) {
  const c = await call(cfg, 'POST', '/v1/video-studio/capabilities', { body: { model: FH_MODEL[route] }, timeoutMs });
  const status = String(c.status || 'unknown').toLowerCase();
  const down = status === 'unavailable' || status === 'replenishing' || c.generation_ready === false;
  const names = Array.isArray(c.resolutions) ? c.resolutions.map(String) : null;
  const live = {};
  if (names) live.res = names.map((r) => r.toLowerCase());
  if (Array.isArray(c.aspect_ratios)) live.ratios = c.aspect_ratios.map(String);
  const durations = Array.isArray(c.durations) ? c.durations.map(Number).filter((s) => Number.isInteger(s) && s > 0) : [];
  // a list of whole seconds with gaps is a list of steps; one without gaps is a span
  if (durations.length >= 2) {
    const sorted = [...new Set(durations)].sort((a, b) => a - b);
    if (sorted[sorted.length - 1] - sorted[0] + 1 === sorted.length) { live.min = sorted[0]; live.max = sorted[sorted.length - 1]; } else live.steps = sorted;
  }
  for (const [k, f] of [['img', 'max_image_refs'], ['vid', 'max_video_refs'], ['aud', 'max_audio_refs'], ['prompt', 'prompt_max_chars']]) {
    const v = n(c[f]);
    if (v !== null && v >= 0) live[k] = Math.floor(v);
  }
  return {
    down, live, names,
    audioNeedsImage: c.audio_requires_image === true, needsVisual: c.requires_visual === true,
    maxImageBytes: n(c.max_image_bytes), clip: { min: n(c.min_clip_seconds), max: n(c.max_clip_seconds), total: n(c.max_total_clip_seconds) },
  };
}

// Every route's, kept SPECS_MS per server copy (read again in the background after that; a route that can't be read keeps
// what was known, else the price list as it is). → { at, down: Set, routes: { <id>: live }, names, info }
const SPECS_MS = 10 * 60_000;
let specs = null, reading = null;
export const _resetFh = () => { specs = null; reading = null; };
export async function fhSpecs(cfg, { now = Date.now(), wait = true } = {}) {
  if (!fhOn(cfg)) return { at: 0, down: new Set(), routes: {}, names: {}, info: {} };
  if (specs && now - specs.at < SPECS_MS) return specs;
  reading ??= (async () => {
    const out = { at: now, down: new Set(), routes: {}, names: {}, info: {} };
    await Promise.all(Object.keys(FH_MODEL).map(async (route) => {
      try {
        const c = await fhCapabilities(cfg, route);
        if (c.down) out.down.add(route);
        out.routes[route] = c.live;
        if (c.names) out.names[route] = c.names;
        out.info[route] = { audioNeedsImage: c.audioNeedsImage, needsVisual: c.needsVisual, maxImageBytes: c.maxImageBytes, clip: c.clip };
      } catch (err) {
        const before = specs?.routes?.[route];
        if (before) {
          out.routes[route] = before;
          if (specs.down.has(route)) out.down.add(route);
          if (specs.names[route]) out.names[route] = specs.names[route];
          if (specs.info[route]) out.info[route] = specs.info[route];
        }
        // a model the key can't use (403/404) is down; the rest keep the price list's limits
        if (err.why === 'access' || err.why === 'gone') out.down.add(route);
        if (err.why === 'key') console.error('[videos] FRAMEHUSH_API_KEY was refused (401): check it in Vercel');
      }
    }));
    specs = out;
    reading = null;
    return out;
  })();
  if (wait || !specs) return reading;
  return specs;
}

// ---------- a price, from the service itself ----------
// → its estimate in US dollars, or null (none for this model, or no answer in time: our own price list counts)
export async function fhEstimate(cfg, { route, seconds, res }, { timeoutMs = 4000 } = {}) {
  try {
    const e = await call(cfg, 'POST', '/v1/video-studio/estimate', {
      body: { model: FH_MODEL[route], duration: seconds, resolution: resName(route, res, specs?.names?.[route]) }, timeoutMs,
    });
    const usd = Number(e?.usd);
    return e?.available === true && Number.isFinite(usd) && usd >= 0 ? usd : null;
  } catch (err) {
    if (err.why === 'key') throw err;
    return null;
  }
}

// ---------- a reference file, in the service's own file store ----------
// POST /v1/video-studio/assets (multipart: kind, file): one picture, clip or sound (pictures and sounds 30 MB at most, clips
// 100 MB) → a signed link the video models can read, valid 12 hours. → { url, until } · throws
const ASSET = /^https:\/\/www\.framehush\.com\/v1\/studio-assets\/[A-Za-z0-9._-]{4,200}(?:\?[^#\s]{0,600})?$/;
export const isAssetUrl = (u) => typeof u === 'string' && ASSET.test(u);
export async function fhAsset(cfg, { kind, bytes, type, name }, { timeoutMs = 20_000 } = {}) {
  if (!['image', 'video', 'audio'].includes(kind)) throw Object.assign(new Error('fh: an asset of no kind'), { why: 'bad' });
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', new Blob([bytes], { type }), name);
  const a = await call(cfg, 'POST', '/v1/video-studio/assets', { form, timeoutMs });
  if (!isAssetUrl(a?.url)) throw Object.assign(new Error('fh: an asset without its link'), { why: 'down' });
  const until = Number(a.expires_at) > 0 ? Number(a.expires_at) * 1000 : Date.now() + 11 * 3600_000;
  return { url: a.url, until };
}

// ---------- a clip ----------
// The request for one clip. shot: { route, prompt, seconds, ratio, res, images: [url], videos: [{ url, duration }], audios,
// draft (Seedance 2.5 Pro's first step), from (its second step: the draft's task) }
export function taskBody(shot, names = null) {
  const model = FH_MODEL[shot.route];
  if (!model) throw Object.assign(new Error('fh: a route without a model'), { why: 'bad' });
  const resolution = resName(shot.route, shot.res, names);
  if (shot.route === 'upscale') return { model, resolution, videos: shot.videos };
  // Seedance 2.5 Pro's second step: only the draft's task and the resolution (the guide: "must omit prompt/references/
  // duration/ratio")
  if (shot.from) return { model, draft_task_id: shot.from, resolution };
  // (2026-11-30) an edit: its clip first among the videos (@video1), pictures and sounds with it; no length or shape (the
  // guide: "ratio is fixed to adaptive and duration to -1 for edits … the gateway replaces any value you send")
  if (shot.edit) {
    const body = { model, prompt: shot.prompt, omni_reference_task_type: 'edit', resolution, videos: shot.videos };
    if (shot.images?.length) body.images = shot.images;
    if (shot.audios?.length) body.audios = shot.audios;
    return body;
  }
  const body = { model, prompt: shot.prompt, duration: shot.seconds, ratio: shot.ratio, resolution };
  if (shot.images?.length) body.images = shot.images;
  if (shot.videos?.length) body.videos = shot.videos;
  if (shot.audios?.length) body.audios = shot.audios;
  if (shot.draft) body.draft = true;
  return body;
}
// → { id, status, progress } · throws (why: 'lost' when its answer never came: it may have been made)
export async function fhCreate(cfg, body, { timeoutMs = 20_000 } = {}) {
  const t = await call(cfg, 'POST', '/v1/videos', { body, timeoutMs });
  if (!TASK_ID.test(String(t.id))) throw Object.assign(new Error('fh: no task id in its answer'), { why: 'lost' });
  return { id: t.id, status: String(t.status || 'queued'), progress: n(t.progress) };
}

// A task's state. → { status: 'queued' | 'making' | 'done' | 'failed', progress (0–100 or null), error: { code, text } | null }
export async function fhTask(cfg, id, { timeoutMs = 7000 } = {}) {
  if (!TASK_ID.test(String(id))) throw Object.assign(new Error('fh: not a task id'), { why: 'bad' });
  const t = await call(cfg, 'GET', `/v1/videos/${id}`, { timeoutMs });
  const s = String(t.status || '').toLowerCase();
  const status = s === 'completed' || s === 'succeeded' || s === 'success' ? 'done'
    : s === 'failed' || s === 'failure' || s === 'cancelled' || s === 'canceled' || s === 'expired' ? 'failed'
      : s === 'queued' || s === 'pending' || s === 'submitted' ? 'queued' : 'making';
  const progress = n(t.progress);
  const e = t.error && typeof t.error === 'object' ? t.error : null;
  return {
    status, progress: progress !== null ? Math.max(0, Math.min(100, Math.round(progress))) : null,
    error: status === 'failed' ? { code: String(e?.code || 'task_failed').slice(0, 40), text: scrubFh(String(e?.message || ''), cfg.fhKey).slice(0, 240) } : null,
  };
}

// A finished task's files. → { state: 'ready' | 'pending' | 'expired' | 'empty', video: { url, type } | null, poster }
const CONTENT = /^https:\/\/www\.framehush\.com\/v1\/tasks\/task_[A-Za-z0-9]{6,80}\/artifacts\/[a-z_-]{2,20}\/content(?:\?[^#\s]{0,600})?$/;
export const isContentUrl = (u) => typeof u === 'string' && CONTENT.test(u);
export async function fhArtifacts(cfg, id, { timeoutMs = 7000 } = {}) {
  if (!TASK_ID.test(String(id))) throw Object.assign(new Error('fh: not a task id'), { why: 'bad' });
  const a = await call(cfg, 'GET', `/v1/tasks/${id}/artifacts`, { timeoutMs });
  const state = String(a.video_archive_state || 'pending').toLowerCase();
  const list = Array.isArray(a.artifacts) ? a.artifacts : [];
  const pick = (want) => {
    const x = list.find((y) => y && (y.key === want || y.type === want) && isContentUrl(y.content_url));
    return x ? { url: x.content_url, type: String(x.mime_type || '') } : null;
  };
  let video = pick('video');
  if (!video && isContentUrl(a.legacy_content_url)) video = { url: a.legacy_content_url, type: 'video/mp4' };
  return { state: ['ready', 'pending', 'archiving', 'expired', 'empty'].includes(state) ? state : 'pending', video, poster: pick('poster') || pick('image') };
}

// Part of a finished file, from its signed address (only the service's own). → { bytes, total, type } · throws
export async function fhRead(url, { start = 0, end = null, max = 30_000_000, timeoutMs = 15_000 } = {}) {
  if (!isContentUrl(url)) throw Object.assign(new Error('fh: not a content address'), { why: 'bad' });
  let res;
  try {
    res = await fetch(url, {
      headers: end !== null || start > 0 ? { Range: `bytes=${start}-${end ?? ''}` } : {},
      redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw Object.assign(new Error(`fh: a file: ${err?.name === 'TimeoutError' ? 'no answer in time' : 'unreachable'}`), { why: 'down' });
  }
  if (res.status === 404 || res.status === 410) throw Object.assign(new Error(`fh: a file: HTTP ${res.status}`), { why: 'gone' });
  if (!res.ok) throw Object.assign(new Error(`fh: a file: HTTP ${res.status}`), { why: res.status === 429 ? 'busy' : 'down' });
  const range = /bytes (\d+)-(\d+)\/(\d+)/.exec(res.headers.get('content-range') || '');
  const total = range ? Number(range[3]) : Number(res.headers.get('content-length')) || null;
  const bytes = await readLimited(res, max);
  if (!bytes) throw Object.assign(new Error('fh: a file bigger than expected'), { why: 'big' });
  if (res.status === 200 && start > 0) throw Object.assign(new Error('fh: a file without ranges'), { why: 'down' });
  return { bytes, total, type: String(res.headers.get('content-type') || '') };
}
