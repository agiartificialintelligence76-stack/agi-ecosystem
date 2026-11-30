// AGI Studio, the video studio (2026-11-29): a finished video's first and last frames, read straight from the video
// service's signed address with ffmpeg (it asks only for the parts of the file it needs: its header and one frame's worth).
// The first frame is its poster when the service gives none; the last frame is what Extend starts the next shot from.
// ffmpeg is the @ffmpeg-installer package's Linux binary, which only /api/feed ships (vercel.json includeFiles), so only the
// clock (/api/feed?studio) grabs frames. Without it (a computer without the binary): no frames (no Extend for that video).
import { ffmpegBin } from './inf-mark.js';
import { isContentUrl } from './fh.js';

async function one(bin, url, { last, timeoutMs }) {
  const { spawn } = await import('node:child_process');
  const args = ['-hide_banner', '-v', 'error', '-nostdin', ...(last ? ['-sseof', '-0.25'] : []), '-i', url,
    '-frames:v', '1', '-vf', "scale='min(1920,iw)':-2:flags=bicubic,format=yuvj420p", '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'];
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
      if (code === 0 && jpeg.length > 1000 && jpeg[0] === 0xff && jpeg[1] === 0xd8) resolve(jpeg);
      else reject(new Error(`frames: ffmpeg stopped (${code}): ${err.replace(/https?:\/\/\S+/g, '<url>').replace(/\s+/g, ' ').trim().slice(0, 160)}`));
    });
  });
}

// → { first: JPEG | null, last: JPEG | null } · null when ffmpeg isn't here
export async function grabFrames(url, { first = true, timeoutMs = 8000, bin = null } = {}) {
  if (!isContentUrl(url) && !bin) throw new Error('frames: not the video service\'s address');
  const ffmpeg = bin || await ffmpegBin();
  if (!ffmpeg) return null;
  const started = Date.now();
  const left = () => Math.max(1500, timeoutMs - (Date.now() - started));
  const lastFrame = await one(ffmpeg, url, { last: true, timeoutMs: first ? Math.round(timeoutMs * 0.55) : timeoutMs }).catch((err) => { console.warn(`[videos] ${err.message}`); return null; });
  const firstFrame = first ? await one(ffmpeg, url, { last: false, timeoutMs: left() }).catch((err) => { console.warn(`[videos] ${err.message}`); return null; }) : null;
  return { first: firstFrame, last: lastFrame };
}
