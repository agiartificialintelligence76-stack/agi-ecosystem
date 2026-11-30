// AGI Studio, the video studio (2026-11-29): the pictures, clips and sounds people attach to a shot. Vercel takes at most
// 4.5 MB a request, so a file comes as its own requests (POST /api/launch?vid-up=<ticket>&part=<n>, its bytes as the body),
// each with the ticket our server gave when the upload was opened (signed with PASS_SECRET: this upload, this wallet, 30
// minutes):
//   • a picture: one request (the page makes it a JPEG of 2048 px at most first); made a plain JPEG here (no EXIF, no
//     location), looked at by the AI (server/vid-ai.js checkImage) BEFORE it's kept: one that doesn't pass is never stored.
//   • a clip (MP4, MOV or WebM, 2 to 30 s, 40 MB at most) or a sound (MP3, WAV, M4A or OGG, 2 to 30 s, 15 MB at most): in
//     parts of PART bytes, then (a clip) three small frames the page took of it, then "done": put together, its kind read
//     from its own first bytes, looked at by the AI (a clip by its frames, a sound by itself), kept, its parts deleted.
// What passes is kept in our private bucket 2 days (vup/<id>.<ext>; the clock's tidy-up deletes it) and sent to the video
// service's own file store, which gives a 12-hour link the video models can read (server/fh.js fhAsset): sent again when a
// shot needs it and its link is older than ASSET_MS.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { rpc } from './limits.js';
import { loadSharp, putFile, getFile, deleteFiles, listFiles } from './studio-files.js';
import { checkImage, checkClip, checkAudio } from './vid-ai.js';
import { mp4Info } from './mp4.js';
import { fhAsset } from './fh.js';
import { UPLOADS } from '../src/video-studio/catalog.js';

export const VUP = {
  PER_DAY: 80,                     // uploads one wallet may start a day
  TICKET_MS: 30 * 60_000,
  PART: 3_500_000,
  IMAGE_MAX: 4_000_000,            // a picture as the page sends it (JPEG, 2048 px at most)
  IMAGE_PX: 2048,
  FRAMES: 3,
  FRAME_BYTES: 300_000,
  FRAME_PX: 512,
  ASSET_MS: 10 * 3600_000,         // the video service's links last 12 hours: one older than 10 is sent again
};
export const UPLOAD_ID = /^[A-Za-z0-9_-]{22}$/;
const MAX_PIXELS = 50_000_000;

// ---------- tickets ----------
const b64url = (data) => Buffer.from(data).toString('base64url');
const sig = (secret, payload) => createHmac('sha256', String(secret)).update(`vid-up:${payload}`).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function makeTicket(secret, data, now = Date.now()) {
  const payload = b64url(JSON.stringify({ ...data, exp: now + VUP.TICKET_MS }));
  return `${payload}.${sig(secret, payload)}`;
}
export function readTicket(secret, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 700) return null;
  const [payload, s, extra] = ticket.split('.');
  if (!payload || !s || extra !== undefined || !same(s, sig(secret, payload))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return d && typeof d.exp === 'number' && d.exp > now && UPLOAD_ID.test(String(d.u)) ? d : null;
  } catch {
    return null;
  }
}

// ---------- what a file is, from its own first bytes ----------
// → 'jpg' | 'mp4' | 'mov' | 'webm' | 'mp3' | 'wav' | 'm4a' | 'ogg' | null
export function sniff(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.toString('latin1', 4, 8) === 'ftyp') {
    const brand = b.toString('latin1', 8, 12);
    if (/^M4A |^M4B /.test(brand)) return 'm4a';
    if (brand === 'qt  ') return 'mov';
    return 'mp4';
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE') return 'wav';
  if (b.toString('latin1', 0, 4) === 'OggS') return 'ogg';
  if (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  return null;
}
const KIND_OF = { jpg: 'image', mp4: 'video', mov: 'video', webm: 'video', mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio' };
const TYPE_OF = { jpg: 'image/jpeg', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg' };
export const typeOf = (ext) => TYPE_OF[ext] || 'application/octet-stream';
// what the page says a file is → its extension (its own bytes are read again here)
const EXT_OF = {
  'image/jpeg': 'jpg', 'image/png': 'jpg', 'image/webp': 'jpg', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a', 'audio/aac': 'm4a', 'audio/ogg': 'ogg',
};
export const filePath = (id, ext) => `vup/${id}.${ext}`;

// A picture made plain: any JPEG, PNG or WebP → a JPEG of VUP.IMAGE_PX at most, upright, without its metadata
export async function plainJpeg(bytes, { px = VUP.IMAGE_PX, quality = 90, sharp = null } = {}) {
  const s = sharp || await loadSharp();
  const meta = await s(bytes, { limitInputPixels: MAX_PIXELS }).metadata().catch(() => null);
  if (!meta || !meta.width || !meta.height || !['jpeg', 'png', 'webp'].includes(meta.format)) return null;
  return s(bytes, { limitInputPixels: MAX_PIXELS }).rotate().resize(px, px, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).jpeg({ quality }).toBuffer().catch(() => null);
}

// ---------- 1: opening an upload ----------
// kind: 'image' | 'video' | 'audio' · type: what the browser says it is · bytes · seconds (a clip's or a sound's, as the page
// measured it) · consent (the page's box: "I have the right to use this", needed for every upload).
// → { ok: true, id, ticket, part, parts } or { ok: false, why: 'kind' | 'type' | 'size' | 'length' | 'consent' | 'too_many' |
// 'banned' | 'busy' }
export async function openUpload(cfg, { code, kind, type, bytes, seconds, consent, id }) {
  const u = UPLOADS[kind];
  if (!u) return { ok: false, why: 'kind' };
  if (consent !== true) return { ok: false, why: 'consent' };
  const ext = EXT_OF[String(type || '').toLowerCase()];
  if (!ext || KIND_OF[ext] !== kind) return { ok: false, why: 'type' };
  const size = Number(bytes);
  const most = kind === 'image' ? VUP.IMAGE_MAX : u.maxBytes;
  if (!Number.isSafeInteger(size) || size < 1000 || size > most) return { ok: false, why: 'size' };
  let s = null;
  if (kind !== 'image') {
    s = Number(seconds);
    if (!Number.isFinite(s) || s < u.minSeconds - 0.25 || s > u.maxSeconds + 0.5) return { ok: false, why: 'length' };
    s = Math.round(Math.min(Math.max(s, u.minSeconds), u.maxSeconds) * 100) / 100;
  }
  const parts = kind === 'image' ? 1 : Math.ceil(size / VUP.PART);
  const r = await rpc(cfg, 'vid_upload_open', { p_id: id, p_wallet: code, p_kind: kind, p_ext: ext, p_bytes: size, p_seconds: s, p_per_day: VUP.PER_DAY }, 'videos');
  if (r?.ok !== true) return { ok: false, why: ['too_many', 'banned'].includes(r?.why) ? r.why : 'busy' };
  const ticket = makeTicket(cfg.passSecret, { u: id, w: code, k: kind, x: ext, b: size, p: parts, s });
  return { ok: true, id, ticket, part: VUP.PART, parts };
}

// ---------- 2: its bytes (a picture whole; a clip's or a sound's parts; a clip's frames) ----------
// → { status, body } for the answer
export async function receive(cfg, t, { part = null, frame = null, body }) {
  const up = await rpc(cfg, 'vid_upload_get', { p_id: t.u }, 'videos');
  if (!up || up.wallet_code !== t.w || up.kind !== t.k) return { status: 404, body: { error: 'gone' } };
  if (up.status !== 'open') return { status: 409, body: { error: 'done', status: up.status } };
  if (t.k === 'image') {
    if (part !== 0 || frame !== null) return { status: 400, body: { error: 'bad_request' } };
    if (body.length > VUP.IMAGE_MAX) return { status: 413, body: { error: 'size' } };
    const jpeg = await plainJpeg(body);
    if (!jpeg) {
      await rpc(cfg, 'vid_upload_set', { p_id: t.u, p_status: 'refused', p_why: 'picture', p_seconds: null }, 'videos');
      return { status: 422, body: { error: 'picture' } };
    }
    let verdict;
    try { verdict = await checkImage(cfg, jpeg); } catch (err) {
      console.warn(`[videos] an upload couldn't be looked at: ${err.message}`);
      return { status: 503, body: { error: 'ai' } };                   // nothing kept: the page sends it again
    }
    if (!verdict.ok) {
      await rpc(cfg, 'vid_upload_set', { p_id: t.u, p_status: 'refused', p_why: verdict.why, p_seconds: null }, 'videos');
      return { status: 422, body: { error: 'refused', why: verdict.why } };
    }
    await putFile(cfg, filePath(t.u, 'jpg'), jpeg, 'image/jpeg', { timeoutMs: 9000 });
    await rpc(cfg, 'vid_upload_set', { p_id: t.u, p_status: 'ok', p_why: null, p_seconds: null }, 'videos');
    return { status: 200, body: { ok: true, id: t.u, kind: 'image', people: verdict.people, real: verdict.real } };
  }
  if (frame !== null) {
    if (t.k !== 'video' || !(Number.isInteger(frame) && frame >= 0 && frame < VUP.FRAMES) || part !== null) return { status: 400, body: { error: 'bad_request' } };
    if (body.length > VUP.FRAME_BYTES) return { status: 413, body: { error: 'size' } };
    const jpeg = await plainJpeg(body, { px: VUP.FRAME_PX, quality: 82 });
    if (!jpeg) return { status: 422, body: { error: 'picture' } };
    await putFile(cfg, `vup/${t.u}/f${frame}.jpg`, jpeg, 'image/jpeg', { timeoutMs: 8000 });
    return { status: 200, body: { ok: true } };
  }
  if (!(Number.isInteger(part) && part >= 0 && part < t.p)) return { status: 400, body: { error: 'bad_request' } };
  const want = part < t.p - 1 ? VUP.PART : t.b - VUP.PART * (t.p - 1);
  if (body.length !== want) return { status: 400, body: { error: 'size' } };
  await putFile(cfg, `vup/${t.u}/${part}.part`, body, 'application/octet-stream', { timeoutMs: 12_000 });
  return { status: 200, body: { ok: true } };
}

// ---------- 3: a clip or a sound, put together and looked at ----------
// → { ok: true, id, kind, seconds } or { ok: false, why } · throws (why 'ai') when the AI can't say (nothing decided: the
// page asks again)
export async function finish(cfg, t) {
  const up = await rpc(cfg, 'vid_upload_get', { p_id: t.u }, 'videos');
  if (!up || up.wallet_code !== t.w || up.kind !== t.k || t.k === 'image') return { ok: false, why: 'gone' };
  if (up.status !== 'open') return up.status === 'ok' ? { ok: true, id: t.u, kind: t.k, seconds: Number(up.seconds) || null } : { ok: false, why: 'done' };
  const refuse = async (why) => {
    await rpc(cfg, 'vid_upload_set', { p_id: t.u, p_status: 'refused', p_why: why, p_seconds: null }, 'videos');
    await removeUpload(cfg, t.u, null).catch((err) => console.warn(`[videos] a refused upload's files: ${err.message}`));
    return { ok: false, why };
  };
  const parts = await Promise.all(Array.from({ length: t.p }, (_, i) => getFile(cfg, `vup/${t.u}/${i}.part`, { max: VUP.PART + 1000, timeoutMs: 9000 })));
  if (parts.some((p) => !p)) return { ok: false, why: 'parts' };
  const file = Buffer.concat(parts);
  if (file.length !== t.b) return refuse('parts');
  const ext = sniff(file);
  if (!ext || KIND_OF[ext] !== t.k) return refuse(t.k === 'video' ? 'video' : 'audio');
  let seconds = Number(t.s) || null;
  if (ext === 'mp4' || ext === 'mov') {
    const info = mp4Info(file);
    if (info?.seconds) seconds = info.seconds;
  }
  const u = UPLOADS[t.k];
  if (!(seconds >= u.minSeconds - 0.25 && seconds <= u.maxSeconds + 0.5)) return refuse('length');
  let verdict;
  if (t.k === 'video') {
    const frames = (await Promise.all(Array.from({ length: VUP.FRAMES }, (_, i) => getFile(cfg, `vup/${t.u}/f${i}.jpg`, { max: VUP.FRAME_BYTES * 2 }))))
      .filter(Boolean);
    if (!frames.length) return { ok: false, why: 'frames' };
    verdict = await checkClip(cfg, frames);
  } else {
    verdict = await checkAudio(cfg, file, typeOf(ext));
  }
  if (!verdict.ok) return refuse(verdict.why);
  await putFile(cfg, filePath(t.u, ext), file, ext === 'mp4' ? 'video/mp4' : 'application/octet-stream', { timeoutMs: 14_000 });
  const clean = Math.round(Math.min(Math.max(seconds, u.minSeconds), u.maxSeconds) * 100) / 100;
  await rpc(cfg, 'vid_upload_set', { p_id: t.u, p_status: 'ok', p_why: null, p_seconds: clean }, 'videos');
  await deleteFiles(cfg, [...Array.from({ length: t.p }, (_, i) => `vup/${t.u}/${i}.part`), ...Array.from({ length: VUP.FRAMES }, (_, i) => `vup/${t.u}/f${i}.jpg`)])
    .catch((err) => console.warn(`[videos] an upload's parts: ${err.message}`));
  return { ok: true, id: t.u, kind: t.k, seconds: Math.round(clean * 10) / 10 };
}

// An upload's files deleted
export async function removeUpload(cfg, id, ext) {
  if (!UPLOAD_ID.test(String(id))) return 0;
  const names = [...(ext ? [filePath(id, ext)] : Object.keys(KIND_OF).map((x) => filePath(id, x))), ...await listFiles(cfg, `vup/${id}`).catch(() => [])];
  return deleteFiles(cfg, names);
}

// ---------- 4: the links a shot sends ----------
// A wallet's own uploads (rows: vid_upload_get's, checked by the caller: theirs and passed), as the video service's links: [{
// id, kind, url, seconds }] in their order. → { ok: true, refs } or { ok: false, why: 'expired' (its file is gone: older than
// 2 days) | 'busy' (the service's file store didn't answer) }
const links = new Map();                 // upload id → { url, until } (per server copy)
export async function refLinks(cfg, rows, { now = Date.now() } = {}) {
  try {
    const refs = await Promise.all(rows.map(async (u) => {
      const have = links.get(u.id);
      if (have && have.until - now > 15 * 60_000) return { id: u.id, kind: u.kind, url: have.url, seconds: Number(u.seconds) || null };
      const bytes = await getFile(cfg, filePath(u.id, u.ext), { max: 45_000_000, timeoutMs: 12_000 });
      if (!bytes) throw Object.assign(new Error('gone'), { why: 'expired' });
      const a = await fhAsset(cfg, { kind: u.kind, bytes, type: typeOf(u.ext), name: `ref.${u.ext}` });
      links.set(u.id, { url: a.url, until: Math.min(a.until, now + VUP.ASSET_MS) });
      return { id: u.id, kind: u.kind, url: a.url, seconds: Number(u.seconds) || null };
    }));
    return { ok: true, refs };
  } catch (err) {
    if (err.why === 'expired') return { ok: false, why: 'expired' };
    if (err.why === 'key' || err.why === 'balance') throw err;
    console.warn(`[videos] a reference couldn't be sent: ${err.message}`);
    return { ok: false, why: 'busy' };
  }
}
export const _resetLinks = () => links.clear();
