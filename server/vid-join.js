// AGI Studio's Canvas (2026-12-01): a board's timeline joined into one MP4, free. Three steps:
//   1. POST /api/launch { action: 'vid-join-open', session, clips: [video ids, in order] } (server/vid-api.js → openJoin): the
//      wallet's own finished videos, 24 at most, 3 minutes and 230 MB together at most; 20 joins a wallet a day, one at a time
//      → { id, ticket (10 minutes), seconds }
//   2. POST /api/feed?vid-join { ticket } (api/feed.js → joinPost, the one function that ships ffmpeg, and may run 5 minutes):
//      the videos read from our storage into /tmp, then joined: as they are when they're alike (the same codec, size, frames a
//      second and sound: a few seconds), else made alike first (scaled into the first one's frame at 1080p at most, 24/25/30
//      frames a second; AAC sound with silence where a clip has none, or no sound at all when none has any). Its file kept in
//      parts like a video (vjoin/<id>/v<n>.mp4), 2 days (the clock's tidy-up). How it's going is in the database
//      (vid-join-look shows it to the page)
//   3. GET /api/launch?vid-join-file=<id>.mp4 (HTTP ranges, from its parts) and ?vid-join-dl=<id>[~<name>].mp4 (one part: a
//      signed link saved under its board's name): its maker's page puts it together and saves it
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { rpc } from './limits.js';
import { VID_ID } from '../src/video-studio/catalog.js';
import { BOARD } from '../src/video-studio/canvas/doc.js';

export const JOIN = {
  PER_DAY: 20,
  SITE_DAY: 400,
  TICKET_MS: 10 * 60_000,
  PART: 32 * 1024 * 1024,             // its stored parts, like a video's (the bucket takes 40 MB a file)
  RUN_MS: 270_000,                    // the work stops by then (api/feed.js may run 300 s)
  MAX_W: 1920, MAX_H: 1080,           // a joined film made alike: 1080p at most
  MOST_PARTS: 12,                     // a film's parts, at most (230 MB of clips: 8 parts as they are)
};
export const joinPath = (id, n) => `vjoin/${id}/v${n}.mp4`;

// ---------- its ticket (this join, this wallet, its clips) ----------
const sig = (secret, payload) => createHmac('sha256', String(secret)).update(`vid-join:${payload}`).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function joinTicket(secret, data, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ ...data, exp: now + JOIN.TICKET_MS })).toString('base64url');
  return `${payload}.${sig(secret, payload)}`;
}
export function readJoinTicket(secret, ticket, now = Date.now()) {
  if (typeof ticket !== 'string' || ticket.length > 4000) return null;
  const [payload, s, extra] = ticket.split('.');
  if (!payload || !s || extra !== undefined || !same(s, sig(secret, payload))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return d && d.exp > now && VID_ID.test(String(d.i)) && Array.isArray(d.c) && d.c.every((x) => VID_ID.test(String(x))) ? d : null;
  } catch {
    return null;
  }
}

// ---------- 1: open ----------
// → { ok, id, ticket, seconds } | { ok: false, why: 'bad' | 'join_empty' | 'join_many' | 'join_long' | 'join_big' | 'join_not_made'
// | 'too_many' | 'busy_day' | 'making' }
export async function openJoin(cfg, { code, clips, id, now = Date.now() }) {
  if (!Array.isArray(clips) || !clips.every((x) => typeof x === 'string' && VID_ID.test(x))) return { ok: false, why: 'bad' };
  if (!clips.length) return { ok: false, why: 'join_empty' };
  if (clips.length > BOARD.JOIN_CLIPS) return { ok: false, why: 'join_many' };
  const uniq = [...new Set(clips)];
  const list = await rpc(cfg, 'vid_some', { p_wallet: code, p_ids: uniq }, 'videos');
  const byId = new Map((Array.isArray(list) ? list : []).map((j) => [j.id, j]));
  for (const c of uniq) {
    const j = byId.get(c);
    if (!j || j.status !== 'done' || !(Number(j.bytes) > 0) || !(Number(j.parts) >= 1)) return { ok: false, why: 'join_not_made' };
  }
  const seconds = clips.reduce((t, c) => t + Number(byId.get(c).seconds || 0), 0);
  if (seconds > BOARD.JOIN_SECONDS) return { ok: false, why: 'join_long' };
  // the clips as the film has them (one used twice counts twice): what the function's /tmp (512 MB) holds twice at most
  if (clips.reduce((t, c) => t + Number(byId.get(c).bytes || 0), 0) > BOARD.JOIN_BYTES) return { ok: false, why: 'join_big' };
  const r = await rpc(cfg, 'vid_join_open', { p_id: id, p_wallet: code, p_clips: clips.length, p_seconds: Math.round(seconds * 100) / 100, p_per_day: JOIN.PER_DAY, p_site_day: JOIN.SITE_DAY }, 'videos');
  if (r?.ok !== true) return { ok: false, why: ['too_many', 'busy_day', 'making'].includes(r?.why) ? r.why : 'busy' };
  return { ok: true, id, ticket: joinTicket(cfg.passSecret, { i: id, w: code, c: clips }, now), seconds };
}
// How one is going (its maker's only). → { status, progress, bytes, parts, why } or null
export async function lookJoin(cfg, { code, id }) {
  if (!VID_ID.test(String(id))) return null;
  const j = await rpc(cfg, 'vid_join_get', { p_id: id }, 'videos');
  if (!j || j.wallet_code !== code) return null;
  return { id: j.id, status: j.status, progress: j.progress ?? null, bytes: j.status === 'done' ? Number(j.bytes) : null, parts: j.status === 'done' ? Number(j.parts) : null, seconds: Number(j.seconds), why: j.status === 'failed' ? j.why || 'failed' : null };
}

// ---------- 2: the join itself ----------
// What ffmpeg says about a file ("Stream #0:0…: Video: h264 (High) (avc1 / …), yuv420p(tv, bt709), 1920x1080 …, 24 fps" and
// "Audio: aac (LC) …, 44100 Hz, stereo, fltp") → { seconds, video: { codec, pix, w, h, fps } | null, audio: { codec, rate,
// layout } | null }
export function readProbe(text) {
  const s = String(text || '');
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s);
  const seconds = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null;
  const vLine = /Stream #\d+:\d+[^:\n]*: Video: ([^\n]+)/.exec(s)?.[1] || null;
  const aLine = /Stream #\d+:\d+[^:\n]*: Audio: ([^\n]+)/.exec(s)?.[1] || null;
  let video = null, audio = null;
  if (vLine) {
    const size = /(?:^|[ ,])(\d{2,5})x(\d{2,5})(?:[ ,\[]|$)/.exec(vLine);
    const fps = /([\d.]+) fps/.exec(vLine) || /([\d.]+) tbr/.exec(vLine);
    const pix = /, (yuv[a-z0-9]+|nv12|gray)/.exec(vLine);
    video = { codec: vLine.split(/[ ,(]/)[0], pix: pix ? pix[1] : null, w: size ? Number(size[1]) : null, h: size ? Number(size[2]) : null, fps: fps ? Number(fps[1]) : null };
  }
  if (aLine) {
    const rate = /(\d{4,6}) Hz/.exec(aLine);
    const layout = /Hz, ([a-z0-9.()]+)/.exec(aLine);
    audio = { codec: aLine.split(/[ ,(]/)[0], rate: rate ? Number(rate[1]) : null, layout: layout ? layout[1] : null };
  }
  return { seconds, video, audio };
}
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
// How to join them: as they are (copy), or made alike first (w, h, fps). probes: readProbe's, one per clip in order, each with
// its file's own settings (entry: sampleEntries'), when they could be read
export function planJoin(probes) {
  if (!probes.length || probes.some((p) => !p.video?.w || !p.video?.h || !(p.seconds > 0))) return { ok: false };
  const a = probes[0];
  const key = (p) => JSON.stringify([p.video.codec, p.video.pix, p.video.w, p.video.h, Math.round((p.video.fps || 0) * 10), p.audio ? [p.audio.codec, p.audio.rate, p.audio.layout] : null, p.entry || null]);
  // as they are: the same pictures and sound, stored with the same settings byte for byte (else the second clip's pictures
  // would be read with the first one's)
  if (a.entry?.video && probes.every((p) => key(p) === key(a)) && ['h264', 'hevc'].includes(a.video.codec)) return { ok: true, copy: true, seconds: probes.reduce((t, p) => t + p.seconds, 0) };
  // made alike: the first clip's frame, fitted into 1080p (1920 × 1080, or 1080 × 1920 when it's taller than wide)
  const portrait = a.video.h > a.video.w;
  const maxW = portrait ? JOIN.MAX_H : JOIN.MAX_W, maxH = portrait ? JOIN.MAX_W : JOIN.MAX_H;
  const scale = Math.min(1, maxW / a.video.w, maxH / a.video.h);
  const fps = [24, 25, 30].reduce((b, f) => (Math.abs(f - (a.video.fps || 24)) < Math.abs(b - (a.video.fps || 24)) ? f : b), 24);
  return { ok: true, copy: false, w: even(a.video.w * scale), h: even(a.video.h * scale), fps, sound: probes.some((p) => p.audio), seconds: probes.reduce((t, p) => t + p.seconds, 0) };
}
// A file's own settings for its pictures and its sound, as its moov box keeps them (the sample entries: avc1/hvc1 with their
// avcC/hvcC, mp4a with its esds), each as a short fingerprint. moov: the moov box's contents. → { video, audio } (null where
// there's none)
export function sampleEntries(moov) {
  const out = { video: null, audio: null };
  if (!Buffer.isBuffer(moov)) return out;
  const each = (start, end, fn) => {
    let p = start;
    while (p + 8 <= end) {
      let size = moov.readUInt32BE(p), head = 8;
      const type = moov.toString('latin1', p + 4, p + 8);
      if (size === 1) { if (p + 16 > end) return; size = Number(moov.readBigUInt64BE(p + 8)); head = 16; }
      else if (size === 0) size = end - p;
      if (size < head || p + size > end) return;
      fn(type, p + head, p + size);
      p += size;
    }
  };
  const print = (kind, a, b) => `${kind}:${createHash('sha256').update(moov.subarray(a, b)).digest('base64url').slice(0, 22)}`;
  each(0, moov.length, (type, s, e) => {
    if (type !== 'trak') return;
    let handler = null, entry = null;
    const walk = (a, b) => each(a, b, (t, x, y) => {
      if (t === 'mdia' || t === 'minf' || t === 'stbl') walk(x, y);
      else if (t === 'hdlr' && y - x >= 12) handler = moov.toString('latin1', x + 8, x + 12);
      else if (t === 'stsd' && y - x >= 16 && !entry) {
        const at = x + 8, size = moov.readUInt32BE(at);
        if (size >= 8 && at + size <= y) entry = { kind: moov.toString('latin1', at + 4, at + 8), s: at, e: at + size };
      }
    });
    walk(s, e);
    if (!entry) return;
    if (handler === 'vide' && !out.video) {
      // a visual sample entry: its header (8), 8 bytes, 70 bytes of fields, then its boxes (avcC, hvcC, colr, pasp…)
      let cfg = null;
      each(entry.s + 86, entry.e, (t, x, y) => { if (!cfg && (t === 'avcC' || t === 'hvcC')) cfg = [t, x, y]; });
      out.video = cfg ? print(`${entry.kind}/${cfg[0]}`, cfg[1], cfg[2]) : `${entry.kind}:none`;
    } else if (handler === 'soun' && !out.audio) {
      // a sound sample entry: its header (8), 8 bytes, 20 bytes of fields (16 or 36 more in QuickTime's versions 1 and 2),
      // then its boxes (esds, sometimes inside a wave box)
      const version = entry.e - entry.s >= 18 ? moov.readUInt16BE(entry.s + 16) : 0;
      let cfg = null;
      const find = (a, b) => each(a, b, (t, x, y) => { if (cfg) return; if (t === 'esds') cfg = [x, y]; else if (t === 'wave') find(x, y); });
      find(entry.s + 36 + (version === 1 ? 16 : version === 2 ? 36 : 0), entry.e);
      // only what decoding needs (its object type and its AudioSpecificConfig): the esds also holds the clip's own bit rates
      const asc = cfg ? audioConfig(moov.subarray(cfg[0], cfg[1])) : null;
      out.audio = asc ? `${entry.kind}/${asc}` : cfg ? print(`${entry.kind}/esds`, cfg[0], cfg[1]) : `${entry.kind}:none`;
    }
  });
  return out;
}
// An esds box's contents → 'oti<object type>:<its AudioSpecificConfig in hex>' (null when it can't be read)
export function audioConfig(esds) {
  const b = esds;
  const desc = (p) => {
    if (p >= b.length) return null;
    const tag = b[p];
    let len = 0, q = p + 1;
    for (let i = 0; i < 4 && q < b.length; i++) { const x = b[q++]; len = (len << 7) | (x & 0x7f); if (!(x & 0x80)) break; }
    return q + len <= b.length ? { tag, start: q, end: q + len } : null;
  };
  try {
    const es = desc(4);                          // after its version and flags
    if (es?.tag !== 0x03) return null;
    const flags = b[es.start + 2];
    let p = es.start + 3;
    if (flags & 0x80) p += 2;                    // depends on another stream
    if (flags & 0x40) p += 1 + b[p];             // a URL
    if (flags & 0x20) p += 2;                    // an OCR stream
    const dc = desc(p);
    if (dc?.tag !== 0x04 || dc.end - dc.start < 13) return null;
    const info = desc(dc.start + 13);
    const oti = b[dc.start].toString(16).padStart(2, '0');
    return info?.tag === 0x05 ? `oti${oti}:${b.subarray(info.start, info.end).toString('hex')}` : `oti${oti}:none`;
  } catch {
    return null;
  }
}
// The moov box of a file on disk (its top-level boxes walked, 32 MB at most) → Buffer | null
export function readMoov(fs, file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const total = fs.fstatSync(fd).size;
    const head = Buffer.alloc(16);
    let p = 0;
    for (let n = 0; n < 64 && p + 8 <= total; n++) {
      fs.readSync(fd, head, 0, 16, p);
      let size = head.readUInt32BE(0), skip = 8;
      const type = head.toString('latin1', 4, 8);
      if (size === 1) { size = Number(head.readBigUInt64BE(8)); skip = 16; } else if (size === 0) size = total - p;
      if (size < skip || p + size > total) return null;
      if (type === 'moov') {
        if (size - skip > 32 * 1024 * 1024) return null;
        const b = Buffer.alloc(size - skip);
        fs.readSync(fd, b, 0, b.length, p + skip);
        return b;
      }
      p += size;
    }
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* closed */ }
  }
}
// ffmpeg's arguments to join files that are alike, as they are (list: a concat list of them, in order). first: the first
// one's probe
export function joinArgs(list, first, out) {
  return ['-hide_banner', '-nostdin', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-map', '0:v:0', ...(first?.audio ? ['-map', '0:a:0'] : []),
    '-c', 'copy', '-movflags', '+faststart', '-progress', 'pipe:2', '-nostats', '-y', out];
}
// ffmpeg's arguments to make one clip like the others (plan: planJoin's, made alike): its pictures into the plan's frame (black
// bars where its shape is another), its frames a second, H.264; its sound at 48 kHz stereo, or silence where it has none (only
// when some clip has sound); pictures and sound cut to the same whole frames, so they stay together once joined
export function normArgs(plan, file, probe, out) {
  const d = (Math.max(1, Math.round(probe.seconds * plan.fps)) / plan.fps).toFixed(3);
  const v = `[0:v:0]scale=${plan.w}:${plan.h}:force_original_aspect_ratio=decrease:flags=bicubic,pad=${plan.w}:${plan.h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${plan.fps},format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS[v]`;
  const a = !plan.sound ? null : probe.audio
    ? `[0:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=${d},asetpts=PTS-STARTPTS[a]`
    : `anullsrc=r=48000:cl=stereo,atrim=duration=${d},asetpts=PTS-STARTPTS[a]`;
  return ['-hide_banner', '-nostdin', '-v', 'error', '-i', file, '-filter_complex', a ? `${v};${a}` : v, '-map', '[v]', ...(a ? ['-map', '[a]'] : []),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-profile:v', 'high', '-level:v', '4.1', '-pix_fmt', 'yuv420p',
    ...(a ? ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'] : ['-an']), '-progress', 'pipe:2', '-nostats', '-y', out];
}

async function run(bin, args, { timeoutMs, onProgress = null }) {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '', buf = '', stopped = false;
    p.stderr.on('data', (d) => {
      const t = String(d);
      if (err.length < 4000) err += t;
      if (onProgress) {
        buf += t;
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const l of lines) {
          const m = /^out_time_(?:ms|us)=(\d+)/.exec(l.trim());
          if (m && onProgress(Number(m[1]) / 1e6) === 'stop' && !stopped) { stopped = true; p.kill('SIGKILL'); }
        }
      }
    });
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(Object.assign(new Error('join: ffmpeg ran out of time'), { why: 'timeout' })); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`join: ffmpeg didn't start (${e.code || e.message})`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (stopped) reject(Object.assign(new Error('join: too slow to finish in time'), { why: 'join_slow' }));
      else if (code === 0) resolve(err);
      else reject(new Error(`join: ffmpeg stopped (${code}): ${err.replace(/\/tmp\/\S+/g, '<file>').replace(/\s+/g, ' ').trim().slice(-300)}`));
    });
  });
}
async function probe(bin, file) {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', '-i', file], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { if (err.length < 20_000) err += d; });
    const timer = setTimeout(() => p.kill('SIGKILL'), 15_000);
    p.on('error', () => { clearTimeout(timer); resolve(readProbe('')); });
    p.on('close', () => { clearTimeout(timer); resolve(readProbe(err)); });
  });
}

// The join, start to end. → { ok, id, bytes, parts, seconds } | { ok: false, why }
export async function runJoin(cfg, ticket, { now = Date.now(), bin = null, files = null } = {}) {
  const t = readJoinTicket(cfg.passSecret, ticket, now);
  if (!t) return { ok: false, why: 'ticket' };
  const row = await rpc(cfg, 'vid_join_get', { p_id: t.i }, 'videos');
  if (!row || row.wallet_code !== t.w) return { ok: false, why: 'gone' };
  if (row.status === 'done') return { ok: true, id: t.i, bytes: Number(row.bytes), parts: Number(row.parts), seconds: Number(row.seconds) };
  if (row.status !== 'open') return { ok: false, why: row.status === 'failed' ? row.why || 'failed' : 'making' };
  const set = (p) => rpc(cfg, 'vid_join_set', { p_id: t.i, p_status: p.status, p_progress: p.progress ?? null, p_why: p.why ?? null, p_bytes: p.bytes ?? null, p_parts: p.parts ?? null, p_part_size: p.part_size ?? null }, 'videos');
  // taken by this request only (one sent twice, or by two tabs, finds it taken)
  if ((await rpc(cfg, 'vid_join_claim', { p_id: t.i }, 'videos')) !== true) return { ok: false, why: 'making' };
  const started = Date.now();
  const left = () => JOIN.RUN_MS - (Date.now() - started);
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const F = files || await import('./studio-files.js');
  const { partPath, TAG } = await import('./vid-jobs.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vjoin-'));
  let stored = 0;
  const fail = async (why, err = null) => {
    if (err) console.warn(`[videos] a join (${t.i}): ${err.message}`);
    await set({ status: 'failed', why }).catch(() => {});
    return { ok: false, why };
  };
  try {
    const ffmpeg = bin || await (await import('./inf-mark.js')).ffmpegBin();
    if (!ffmpeg) return await fail('no_ffmpeg');
    // the videos, each read once from our storage (its parts one after another into one file)
    const uniq = [...new Set(t.c)];
    const list = await rpc(cfg, 'vid_some', { p_wallet: t.w, p_ids: uniq }, 'videos');
    const byId = new Map((Array.isArray(list) ? list : []).map((j) => [j.id, j]));
    const local = new Map();
    let n = 0;
    for (const id of uniq) {
      const j = byId.get(id);
      if (!j || j.status !== 'done' || !(Number(j.parts) >= 1)) return await fail('join_not_made');
      const file = path.join(dir, `in${n++}.mp4`);
      const fd = fs.openSync(file, 'w');
      try {
        for (let k = 0; k < Number(j.parts); k++) {
          if (left() < 60_000) return await fail('timeout');
          const b = await F.getFile(cfg, partPath(id, k), { max: JOIN.PART + TAG.length + 10, timeoutMs: 30_000 });
          if (!b) return await fail('join_not_made');
          fs.writeSync(fd, b);
        }
      } finally { fs.closeSync(fd); }
      local.set(id, file);
      await set({ status: 'making', progress: Math.round(5 + (15 * n) / uniq.length) }).catch(() => {});
    }
    const inputs = t.c.map((id) => local.get(id));
    const probes = [];
    for (const f of [...new Set(inputs)]) probes.push([f, { ...(await probe(ffmpeg, f)), entry: sampleEntries(readMoov(fs, f)) }]);
    const byFile = new Map(probes);
    const plan = planJoin(inputs.map((f) => byFile.get(f)));
    if (!plan.ok) return await fail('join_read');
    const out = path.join(dir, 'joined.mp4');
    const listOf = (names) => {
      const listFile = path.join(dir, 'list.txt');
      fs.writeFileSync(listFile, names.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
      return listFile;
    };
    let clips = inputs;
    if (!plan.copy) {
      // made alike: each clip on its own, one after another (one at a time: little memory, and each one's file deleted once
      // it's made), then those joined as they are. Too slow to finish in time: it stops at once and says so
      const each = [...new Set(inputs)];
      const total = each.reduce((sum, f) => sum + byFile.get(f).seconds, 0);
      const made = new Map();
      const t0 = Date.now();
      let done = 0, last = 0;
      for (const [k, f] of each.entries()) {
        const pr = byFile.get(f);
        const file = path.join(dir, `n${k}.mp4`);
        await run(ffmpeg, normArgs(plan, f, pr, file), {
          timeoutMs: Math.max(10_000, left() - 25_000),
          onProgress: (sec) => {
            const at = done + Math.min(Math.max(0, sec), pr.seconds);
            const p = Math.min(85, Math.round(20 + (65 * at) / Math.max(1, total)));
            if (p >= last + 5) { last = p; set({ status: 'making', progress: p }).catch(() => {}); }
            const spent = Date.now() - t0;
            if (spent > 15_000 && at > 0 && ((total - at) * spent) / at > left() - 30_000) return 'stop';
            return null;
          },
        });
        fs.rmSync(f, { force: true });
        made.set(f, file);
        done += pr.seconds;
      }
      clips = inputs.map((f) => made.get(f));
    }
    await run(ffmpeg, joinArgs(listOf(clips), plan.copy ? byFile.get(inputs[0]) : { audio: plan.sound }, out), { timeoutMs: Math.max(10_000, left() - 25_000) });
    await set({ status: 'making', progress: 92 }).catch(() => {});
    // its file, kept in parts
    const size = fs.statSync(out).size;
    if (!(size > 1000)) return await fail('join_read');
    const parts = Math.ceil(size / JOIN.PART);
    const fd = fs.openSync(out, 'r');
    try {
      for (let k = 0; k < parts; k++) {
        const len = Math.min(JOIN.PART, size - k * JOIN.PART);
        const b = Buffer.alloc(len);
        fs.readSync(fd, b, 0, len, k * JOIN.PART);
        await F.putFile(cfg, joinPath(t.i, k), b, 'video/mp4', { timeoutMs: 40_000 });
        stored = k + 1;
      }
    } finally { fs.closeSync(fd); }
    await set({ status: 'done', progress: 100, bytes: size, parts, part_size: JOIN.PART });
    return { ok: true, id: t.i, bytes: size, parts, seconds: plan.seconds, copy: plan.copy };
  } catch (err) {
    // (the parts kept before it failed: deleted now)
    if (stored) await removeJoin(cfg, t.i, stored, F).catch(() => {});
    return await fail(['timeout', 'join_slow'].includes(err?.why) ? err.why : 'failed', err);
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* the next run's /tmp */ }
  }
}
// POST /api/feed?vid-join { ticket } (api/feed.js)
export async function joinPost(cfg, request) {
  const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!cfg.supabaseUrl || !cfg.supabaseKey || cfg.passSecret.length < 32) return json(503, { error: 'not_ready' });
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json(415, { error: 'bad_request' });
  const raw = await request.text();
  if (raw.length > 6000) return json(413, { error: 'bad_request' });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { error: 'bad_request' }); }
  try {
    const r = await runJoin(cfg, body?.ticket);
    if (r.ok) return json(200, r);
    return json(r.why === 'ticket' ? 401 : r.why === 'gone' ? 404 : r.why === 'making' ? 409 : 422, { error: r.why });
  } catch (err) {
    console.warn(`[videos] a join: ${err.message}`);
    return json(503, { error: err?.code === 'PGRST202' ? 'not_ready' : 'busy' });
  }
}

// ---------- 3: its file ----------
export async function joinFile(cfg, request, key, value) {
  const MEDIA = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" };
  // (its download may carry the name to save it under: <id>~<board's title, plain letters>.mp4)
  const m = (key === 'vid-join-dl' ? /^([A-Za-z0-9_-]{22})(?:~([A-Za-z0-9][A-Za-z0-9 _-]{0,59}))?\.mp4$/ : /^([A-Za-z0-9_-]{22})\.mp4$/).exec(value || '');
  if (!m) return Response.json({ error: 'bad_request' }, { status: 400 });
  const j = await rpc(cfg, 'vid_join_get', { p_id: m[1] }, 'videos');
  if (!j || j.status !== 'done') return Response.json({ error: 'gone' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const F = await import('./studio-files.js');
  const total = Number(j.bytes), ps = Number(j.part_size), parts = Number(j.parts);
  if (key === 'vid-join-dl') {
    if (parts !== 1) return Response.json({ error: 'parts', parts, bytes: total }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    const name = m[2]?.trim() || `AGI-Studio-film-${j.id.replace(/[-_]/g, '').slice(0, 8)}`;
    const url = await F.signedUrl(cfg, joinPath(j.id, 0), { expiresIn: 2 * 3600, download: `${name}.mp4` });
    if (!url) return Response.json({ error: 'gone' }, { status: 404 });
    return new Response(null, { status: 302, headers: { Location: url, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'private, max-age=300' } });
  }
  const r = F.byteRange(request.headers.get('range') || 'bytes=0-', total);
  if (r === 'bad') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}`, 'Cache-Control': 'no-store' } });
  const n = Math.min(parts - 1, Math.floor(r.start / ps));
  const partEnd = n === parts - 1 ? total - 1 : (n + 1) * ps - 1;
  const end = Math.min(r.end, partEnd, r.start + 4_000_000 - 1);
  const bytes = await F.getRange(cfg, joinPath(j.id, n), { start: r.start - n * ps, end: end - n * ps });
  if (!bytes) return Response.json({ error: 'gone' }, { status: 404 });
  return new Response(bytes, {
    status: 206,
    headers: { ...MEDIA, 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${r.start}-${end}/${total}`, 'Content-Length': String(bytes.length), 'Cache-Control': 'private, max-age=86400' },
  });
}
// The tidy-up's: a join's files deleted (its row already gone)
// (one that failed has no parts counted: as many as a join can have, the ones that aren't there are skipped)
export async function removeJoin(cfg, id, parts, F = null) {
  const files = F || await import('./studio-files.js');
  const names = Array.from({ length: Math.min(999, Math.max(Number(parts) || 0, JOIN.MOST_PARTS)) }, (_, n) => joinPath(id, n));
  return files.deleteFiles(cfg, names);
}
