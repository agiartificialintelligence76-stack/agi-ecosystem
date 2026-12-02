// AGI Studio, the video studio (2026-11-29): media in the browser. What this browser can play (4K comes as 10-bit H.265,
// which some browsers can't), a big video's download put together from its parts, and what the page does to a file before
// it's uploaded (a picture made a JPEG of 2048 px at most; a clip's length and three small frames; a sound's length).

// ---------- can this browser play 4K (HEVC, 10-bit)? ----------
let hevc = null;
export async function canPlayHevc() {
  if (hevc !== null) return hevc;
  const v = document.createElement('video');
  const said = ['video/mp4; codecs="hvc1.2.4.L153.B0"', 'video/mp4; codecs="hev1.2.4.L153.B0"', 'video/mp4; codecs="hvc1"']
    .some((t) => v.canPlayType(t) === 'probably' || v.canPlayType(t) === 'maybe');
  hevc = said;
  try {
    if (navigator.mediaCapabilities?.decodingInfo) {
      const r = await navigator.mediaCapabilities.decodingInfo({
        type: 'file', video: { contentType: 'video/mp4; codecs="hvc1.2.4.L153.B0"', width: 3840, height: 2160, bitrate: 40_000_000, framerate: 24 },
      });
      hevc = Boolean(r?.supported);
    }
  } catch { /* the guess above stands */ }
  return hevc;
}

// ---------- the API's addresses for a video's files ----------
const API = '/api/launch';
export const videoUrl = (id) => `${API}?vid-video=${id}.mp4`;
export const posterUrl = (id) => `${API}?vid-poster=${id}.webp`;
export const frameUrl = (id) => `${API}?vid-frame=${id}.jpg`;
export const downloadUrl = (id) => `${API}?vid-dl=${id}.mp4`;

// (2026-12-02) A finished video whose last frame wasn't saved yet (e.g. made before local-file extraction):
// asks /api/launch for a short-lived ticket and /api/feed?vid-frame to extract last.jpg from storage on demand (~1 s).
const FRAME_MAX_BYTES = 250_000_000;
export const canExtend = (j) => Boolean(j?.status === 'done' && (j.frame || (Number(j.parts) >= 1 && Number(j.bytes) > 0 && Number(j.bytes) <= FRAME_MAX_BYTES)));
const frameStates = new Map();
const framePromises = new Map();
export const frameState = (id) => frameStates.get(id) || null;
export function ensureFrame(ctx, id, { retry = false } = {}) {
  if (!id) return Promise.resolve(false);
  const j = ctx.jobs.get(id);
  if (j?.frame) return Promise.resolve(true);
  if (!canExtend(j)) { frameStates.set(id, 'bad'); return Promise.resolve(false); }
  if (!retry && frameStates.get(id) === 'bad') return Promise.resolve(false);
  if (framePromises.has(id)) return framePromises.get(id);
  frameStates.set(id, 'loading');
  const p = (async () => {
    try {
      const open = await ctx.act('vid-frame', { job: id });
      if (!open.ok) { frameStates.set(id, 'bad'); return false; }
      if (!open.data?.ready) {
        if (!open.data?.ticket) { frameStates.set(id, 'bad'); return false; }
        const resp = await fetch('/api/feed?vid-frame', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticket: open.data.ticket }),
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.ok) { frameStates.set(id, 'bad'); return false; }
      }
      frameStates.set(id, 'ok');
      const now = ctx.jobs.get(id) || j;
      if (now) ctx.jobs.put({ ...now, frame: true });
      return true;
    } catch {
      frameStates.set(id, 'bad');
      return false;
    } finally {
      framePromises.delete(id);
    }
  })();
  framePromises.set(id, p);
  return p;
}

// A video kept in several parts (over 32 MB): its bytes read from our own address, range after range (4 MB each, the most
// Vercel answers), then saved as one file. onProgress(0…1). → true when saved
export async function downloadParts(job, name, onProgress = () => {}) {
  const total = Number(job.bytes);
  if (!(total > 0)) return false;
  const chunks = [];
  let at = 0;
  while (at < total) {
    const res = await fetch(videoUrl(job.id), { headers: { Range: `bytes=${at}-` } });
    if (res.status !== 206) throw new Error(`download: HTTP ${res.status}`);
    const b = new Uint8Array(await res.arrayBuffer());
    if (!b.length) throw new Error('download: an empty part');
    chunks.push(b);
    at += b.length;
    onProgress(Math.min(1, at / total));
  }
  saveBlob(new Blob(chunks, { type: 'video/mp4' }), name);
  return true;
}
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export const fileName = (job) => `AGI-Studio-${job.model}-${job.res}-${String(job.id).slice(0, 8)}.mp4`;

// ---------- before an upload ----------
const loadImage = (url) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('picture'));
  img.src = url;
});
// Any picture → a JPEG of 2048 px at most on its longest side (sharper than the models need, smaller to send). → Blob
export async function pictureForUpload(file, { px = 2048, quality = 0.9 } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, px / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), hgt = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = hgt;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, hgt);
    g.drawImage(img, 0, 0, w, hgt);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    if (!blob) throw new Error('picture');
    return { blob, width: w, height: hgt };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A file, or an address on our own site (a link's file, 2026-11-30) → { url, free }
const srcOf = (x) => (typeof x === 'string' ? { url: x, free: () => {} } : (() => { const url = URL.createObjectURL(x); return { url, free: () => URL.revokeObjectURL(url) }; })());
// A clip's or a sound's length, as the browser reads it. kind: 'audio' | 'video' (else the file's type says). → seconds, or null
export function mediaSeconds(file, kind = null) {
  return new Promise((resolve) => {
    const audio = kind ? kind === 'audio' : String(file?.type || '').startsWith('audio/');
    const el = document.createElement(audio ? 'audio' : 'video');
    const { url, free } = srcOf(file);
    let settled = false;
    const done = (v) => { if (settled) return; settled = true; free(); el.removeAttribute('src'); resolve(v); };
    el.preload = 'metadata';
    el.muted = true;
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    setTimeout(() => done(null), 15_000);
    el.src = url;
  });
}

// Three small frames of a clip (its start, middle and end), for the safety check. → [Blob]
export async function clipFrames(file, { n = 3, px = 512 } = {}) {
  const { url, free } = srcOf(file);
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = url;
  try {
    await new Promise((resolve, reject) => { v.onloadeddata = resolve; v.onerror = () => reject(new Error('video')); setTimeout(() => reject(new Error('video')), 20_000); });
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = Math.min(v.duration - 0.05, Math.max(0, (v.duration * (i + 0.5)) / n));
      await new Promise((resolve) => { v.onseeked = resolve; v.currentTime = t; setTimeout(resolve, 4000); });
      const scale = Math.min(1, px / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(v.videoWidth * scale));
      c.height = Math.max(1, Math.round(v.videoHeight * scale));
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
      if (blob) out.push(blob);
    }
    return out;
  } finally {
    free();
    v.removeAttribute('src');
  }
}
