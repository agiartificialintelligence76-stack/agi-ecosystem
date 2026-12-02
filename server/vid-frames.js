// AGI Studio, the video studio (2026-11-29; fixed 2026-12-02): a finished video's first and last frames, read from a local
// file in /tmp with ffmpeg (never over HTTPS: @ffmpeg-installer/linux-x64 ships a 2018 static build whose GnuTLS fails on
// modern HTTPS endpoints, which left production videos with frame=false and broke Extend / One take).
// The first frame is its poster when the service gives none; the last frame is what Extend starts the next shot from.
// ffmpeg is the @ffmpeg-installer package's Linux binary, which only /api/feed ships (vercel.json includeFiles), so both the
// clock (/api/feed?studio) and on-demand recovery (POST /api/feed?vid-frame) run there.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ffmpegBin } from './inf-mark.js';
import { isContentUrl } from './fh.js';
import { rpc } from './limits.js';
import { VID_ID } from '../src/video-studio/catalog.js';

export const FRAME = {
  TICKET_MS: 10 * 60_000,
  MAX_BYTES: 250_000_000,          // what /tmp (512 MB) comfortably holds to read a video's last frame
};

const isJpeg = (b) => Buffer.isBuffer(b) && b.length > 1000 && b[0] === 0xff && b[1] === 0xd8;
const scrubErr = (err) => String(err || '').replace(/https?:\/\/\S+/g, '<url>').replace(/\/tmp\/\S+/g, '<file>').replace(/\s+/g, ' ').trim().slice(0, 160);

async function runPipe(bin, args, timeoutMs) {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    let size = 0, err = '';
    p.stdout.on('data', (d) => { size += d.length; if (size < 20_000_000) out.push(d); });
    p.stderr.on('data', (d) => { if (err.length < 1000) err += d; });
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('frames: ffmpeg ran out of time')); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`frames: ffmpeg didn't start (${e.code || e.message})`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      const jpeg = Buffer.concat(out);
      if (code === 0 && isJpeg(jpeg)) resolve(jpeg);
      else reject(new Error(`frames: ffmpeg stopped (${code}): ${scrubErr(err)}`));
    });
  });
}

async function runStatus(bin, args, timeoutMs) {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { if (err.length < 1000) err += d; });
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('frames: ffmpeg ran out of time')); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`frames: ffmpeg didn't start (${e.code || e.message})`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`frames: ffmpeg stopped (${code}): ${scrubErr(err)}`));
    });
  });
}

const VF = "scale='min(1920,iw)':-2:flags=bicubic,format=yuvj420p";

// Exact final frame from a local file: decodes the final ~0.4 s into temp JPEGs and keeps the very last frame (so Extend
// picks up seamlessly on the exact end frame, with zero jump-cut). Falls back to deeper seeks for very short / unusual clips.
async function lastFromFile(bin, file, timeoutMs) {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vflast-'));
  try {
    const started = Date.now();
    const left = () => Math.max(1500, timeoutMs - (Date.now() - started));
    const pat = path.join(dir, 'f%04d.jpg');
    await runStatus(bin, ['-hide_banner', '-v', 'error', '-nostdin', '-y', '-sseof', '-0.4', '-i', file, '-vf', VF, '-q:v', '2', pat], Math.max(1500, Math.round(timeoutMs * 0.7))).catch(() => {});
    const files = fs.readdirSync(dir).filter((f) => /^f\d+\.jpg$/.test(f)).sort();
    for (let i = files.length - 1; i >= 0; i--) {
      const b = fs.readFileSync(path.join(dir, files[i]));
      if (isJpeg(b)) return b;
    }
    // Fallback seeks (very short clips or keyframes far from EOF)
    for (const seek of ['-1.2', '-3.0']) {
      if (left() < 1500) break;
      const b = await runPipe(bin, ['-hide_banner', '-v', 'error', '-nostdin', '-sseof', seek, '-i', file, '-frames:v', '1', '-vf', VF, '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], left()).catch(() => null);
      if (isJpeg(b)) return b;
    }
    // Last-resort fallback for ultra-short clips (<0.4 s)
    if (left() >= 1500) {
      const b = await runPipe(bin, ['-hide_banner', '-v', 'error', '-nostdin', '-i', file, '-frames:v', '1', '-vf', VF, '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], left()).catch(() => null);
      if (isJpeg(b)) return b;
    }
    return null;
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* clean */ }
  }
}

async function one(bin, input, { last, seek = '-0.25', timeoutMs }) {
  const args = ['-hide_banner', '-v', 'error', '-nostdin', ...(last ? ['-sseof', seek] : []), '-i', input,
    '-frames:v', '1', '-vf', VF, '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'];
  return runPipe(bin, args, timeoutMs);
}

// source: Buffer (MP4 bytes), { file: '/tmp/...' } (local file path), or a signed video-service URL (legacy).
// → { first: JPEG | null, last: JPEG | null } · null when ffmpeg isn't here
export async function grabFrames(source, { first = true, timeoutMs = 8000, bin = null } = {}) {
  const isBuf = Buffer.isBuffer(source);
  const isFile = Boolean(source && typeof source === 'object' && typeof source.file === 'string');
  if (!isBuf && !isFile && !isContentUrl(source) && !bin) throw new Error('frames: not the video service\'s address');
  const ffmpeg = bin || await ffmpegBin();
  if (!ffmpeg) return null;
  let dir = null;
  let input = isFile ? source.file : source;
  try {
    if (isBuf) {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const os = await import('node:os');
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vframe-'));
      input = path.join(dir, 'in.mp4');
      fs.writeFileSync(input, source);
    }
    const local = isBuf || isFile;
    const started = Date.now();
    const left = () => Math.max(1500, timeoutMs - (Date.now() - started));
    const lastBudget = first ? Math.round(timeoutMs * 0.65) : timeoutMs;
    const lastFrame = local
      ? await lastFromFile(ffmpeg, input, lastBudget).catch((err) => { console.warn(`[videos] ${err.message}`); return null; })
      : await one(ffmpeg, input, { last: true, seek: '-0.25', timeoutMs: lastBudget })
          .catch(() => one(ffmpeg, input, { last: true, seek: '-0.8', timeoutMs: Math.max(1500, left()) }))
          .catch((err) => { console.warn(`[videos] ${err.message}`); return null; });
    const firstFrame = first
      ? await one(ffmpeg, input, { last: false, timeoutMs: left() }).catch((err) => { console.warn(`[videos] ${err.message}`); return null; })
      : null;
    return { first: firstFrame, last: lastFrame };
  } finally {
    if (dir) {
      try { (await import('node:fs')).rmSync(dir, { recursive: true, force: true }); } catch { /* clean */ }
    }
  }
}

// Reads a stored video's parts from Supabase Storage into /tmp and extracts its frames locally with ffmpeg.
export async function framesFromStorage(cfg, j, { first = false, timeoutMs = 15_000, bin = null, files = null } = {}) {
  const parts = Number(j?.parts) || 0;
  if (!j?.id || !(parts >= 1)) return null;
  if (Number(j.bytes) > FRAME.MAX_BYTES) return null;
  const ffmpeg = bin || await ffmpegBin();
  if (!ffmpeg) return null;
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const F = files || await import('./studio-files.js');
  const { partPath, VJ, TAG } = await import('./vid-jobs.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vframe-'));
  const file = path.join(dir, 'in.mp4');
  const started = Date.now();
  const left = () => Math.max(2000, timeoutMs - (Date.now() - started));
  try {
    const fd = fs.openSync(file, 'w');
    try {
      for (let k = 0; k < parts; k++) {
        const b = await F.getFile(cfg, partPath(j.id, k), { max: VJ.PART + TAG.length + 10, timeoutMs: Math.min(12_000, left()) });
        if (!b) return null;
        fs.writeSync(fd, b);
      }
    } finally { fs.closeSync(fd); }
    return await grabFrames({ file }, { first, timeoutMs: Math.max(3000, left()), bin: ffmpeg });
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* clean */ }
  }
}

// ---------- on-demand last-frame recovery (POST /api/feed?vid-frame) ----------
// For videos finished before local-file extraction (or if a clock tick ever missed a frame): extracts last.jpg from our
// stored MP4 in Supabase Storage, writes it to storage, and marks the row (backwards-compatible if videos.sql isn't re-run).
const sig = (secret, payload) => createHmac('sha256', String(secret)).update(`vid-frame:${payload}`).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function frameTicket(secret, data, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ ...data, exp: now + FRAME.TICKET_MS })).toString('base64url');
  return `${payload}.${sig(secret, payload)}`;
}
export function readFrameTicket(secret, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 2000) return null;
  const [payload, s, extra] = ticket.split('.');
  if (!payload || !s || extra !== undefined || !same(s, sig(secret, payload))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return d && d.exp > now && VID_ID.test(String(d.i)) && typeof d.w === 'string' && d.w.length >= 16 ? d : null;
  } catch {
    return null;
  }
}

// → { ok: true, id, frame: true } | { ok: false, why: 'ticket' | 'gone' | 'no_ffmpeg' | 'no_frame' | 'too_big' }
export async function extractFrame(cfg, ticket, { now = Date.now(), bin = null, files = null } = {}) {
  const t = readFrameTicket(cfg.passSecret, ticket, now);
  if (!t) return { ok: false, why: 'ticket' };
  const j = await rpc(cfg, 'vid_get', { p_id: t.i }, 'videos');
  if (!j || j.wallet_code !== t.w || j.status !== 'done' || !(Number(j.parts) >= 1)) return { ok: false, why: 'gone' };
  const F = files || await import('./studio-files.js');
  const { framePath, posterPath } = await import('./vid-jobs.js');
  // already extracted and stored (e.g. before vid_frame_set SQL was run)
  if (j.frame === true) return { ok: true, id: j.id, frame: true };
  const existing = await F.getFile(cfg, framePath(j.id, 'last'), { max: 4_000_000, timeoutMs: 5000 }).catch(() => null);
  if (isJpeg(existing)) {
    await rpc(cfg, 'vid_frame_set', { p_id: j.id }, 'videos').catch(() => {});
    return { ok: true, id: j.id, frame: true };
  }
  if (Number(j.bytes) > FRAME.MAX_BYTES) return { ok: false, why: 'too_big' };
  const ffmpeg = bin || await ffmpegBin();
  if (!ffmpeg) return { ok: false, why: 'no_ffmpeg' };
  const f = await framesFromStorage(cfg, j, { first: j.poster !== true, timeoutMs: 25_000, bin: ffmpeg, files: F });
  if (!f?.last) return { ok: false, why: 'no_frame' };
  const sharp = F.loadSharp ? await F.loadSharp() : await (await import('./studio-files.js')).loadSharp();
  const jpeg = await sharp(f.last).resize(1920, 1920, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  await F.putFile(cfg, framePath(j.id, 'last'), jpeg, 'image/jpeg', { timeoutMs: 8000 });
  if (j.poster !== true && f.first) {
    try {
      const webp = await sharp(f.first).resize(960, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      await F.putFile(cfg, posterPath(j.id), webp, 'image/webp', { timeoutMs: 6000 });
    } catch { /* poster optional here */ }
  }
  await rpc(cfg, 'vid_frame_set', { p_id: j.id }, 'videos').catch(() => {});
  return { ok: true, id: j.id, frame: true };
}

// POST /api/feed?vid-frame { ticket } (api/feed.js)
export async function framePost(cfg, request) {
  const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!cfg.supabaseUrl || !cfg.supabaseKey || cfg.passSecret.length < 32) return json(503, { error: 'not_ready' });
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json(415, { error: 'bad_request' });
  const raw = await request.text();
  if (raw.length > 4000) return json(413, { error: 'bad_request' });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { error: 'bad_request' }); }
  try {
    const r = await extractFrame(cfg, body?.ticket);
    if (r.ok) return json(200, r);
    return json(r.why === 'ticket' ? 401 : r.why === 'gone' ? 404 : r.why === 'no_ffmpeg' ? 503 : 422, { error: r.why });
  } catch (err) {
    console.warn(`[videos] extracting a last frame: ${err.message}`);
    return json(503, { error: err?.code === 'PGRST202' ? 'not_ready' : 'busy' });
  }
}
