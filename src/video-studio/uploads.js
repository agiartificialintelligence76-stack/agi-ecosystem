// AGI Studio, the video studio (2026-11-29): a file attached to a shot, sent to our server (server/vid-uploads.js): opened
// (the human check, 18+ and "I may use this" first), its bytes in parts of at most 3.5 MB (Vercel takes 4.5 MB a request),
// a clip's three frames, then "done" for a clip or a sound. The safety check looks at it before it can be used.
import { UPLOADS } from './catalog.js';
import { pictureForUpload, mediaSeconds, clipFrames } from './media.js';

const API = '/api/launch';
export const kindOf = (file) => {
  const t = String(file?.type || '').toLowerCase();
  if (UPLOADS.image.types.includes(t)) return 'image';
  if (UPLOADS.video.types.includes(t)) return 'video';
  if (UPLOADS.audio.types.includes(t) || /\.(mp3|wav|m4a|ogg)$/i.test(file?.name || '')) return 'audio';
  return null;
};
// the type our server reads for a sound the browser gave no type (some give none for .m4a)
const audioType = (file) => file.type || ({ mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg' })[String(file.name).split('.').pop().toLowerCase()] || '';

async function sendBytes(url, blob) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: blob });
  } catch {
    return { ok: false, status: 0, data: { error: 'offline' } };
  }
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// file → { ok: true, id, kind, seconds, preview } or { ok: false, data } (data: our server's "no", for errorText)
// act: the app's action (with the human check), onStep(0…1, words)
export async function uploadFile(file, { act, human, onStep = () => {} }) {
  const kind = kindOf(file);
  if (!kind) return { ok: false, data: { error: 'type' } };
  const spec = UPLOADS[kind];
  let blob = file, seconds = null, frames = [];
  onStep(0.02, 'Preparing');
  if (kind === 'image') {
    try { blob = (await pictureForUpload(file)).blob; } catch { return { ok: false, data: { error: 'picture' } }; }
    if (blob.size > 4_000_000) return { ok: false, data: { error: 'size' } };
  } else {
    if (file.size > spec.maxBytes) return { ok: false, data: { error: 'size' } };
    seconds = await mediaSeconds(file);
    if (!(seconds >= spec.minSeconds - 0.25 && seconds <= spec.maxSeconds + 0.5)) return { ok: false, data: { error: seconds === null ? kind : 'length' } };
    if (kind === 'video') {
      try { frames = await clipFrames(file); } catch { return { ok: false, data: { error: 'video' } }; }
      if (!frames.length) return { ok: false, data: { error: 'video' } };
    }
  }
  const type = kind === 'image' ? 'image/jpeg' : kind === 'audio' ? audioType(file) : file.type;
  const open = await act('vid-up-open', { kind, type, bytes: blob.size, seconds, consent: true, adult: true }, { human });
  if (!open.ok || !open.data?.ticket) return { ok: false, data: open.data };
  const { ticket, part, parts } = open.data;
  for (let n = 0; n < parts; n++) {
    onStep(0.05 + (0.75 * n) / parts, kind === 'image' ? 'Checking' : 'Uploading');
    const piece = blob.slice(n * part, Math.min(blob.size, (n + 1) * part));
    let r = await sendBytes(`${API}?vid-up=${encodeURIComponent(ticket)}&part=${n}`, piece);
    if (!r.ok && r.data?.error === 'ai') r = await sendBytes(`${API}?vid-up=${encodeURIComponent(ticket)}&part=${n}`, piece);   // once more
    if (!r.ok) return { ok: false, data: r.data };
    if (kind === 'image') return { ok: true, id: r.data.id, kind, seconds: null, people: r.data.people || 0, real: r.data.real === true };
  }
  for (const [i, f] of frames.entries()) {
    const r = await sendBytes(`${API}?vid-up=${encodeURIComponent(ticket)}&frame=${i}`, f);
    if (!r.ok) return { ok: false, data: r.data };
  }
  onStep(0.88, 'Checking');
  let done = await act('vid-up-done', { ticket });
  if (!done.ok && done.data?.error === 'ai') done = await act('vid-up-done', { ticket });
  if (!done.ok) return { ok: false, data: done.data };
  return { ok: true, id: done.data.id, kind, seconds: done.data.seconds ?? (seconds ? Math.round(seconds * 10) / 10 : null) };
}

// (2026-11-30) A link instead of a file: our server fetches it (public https addresses only) and gives back a ticket. A
// picture is looked at there at once; a clip or a sound is measured (and a clip's three frames taken) here, from our own
// address (?vid-up-view: the site's CSP lets media come only from it), then looked at like an upload.
// → { ok: true, id, kind, seconds, preview } or { ok: false, data }
export async function uploadLink(url, kind, { act, human, onStep = () => {} }) {
  const spec = UPLOADS[kind];
  if (!spec) return { ok: false, data: { error: 'type' } };
  onStep(0.1, 'Fetching');
  const r = await act('vid-up-link', { kind, url, consent: true, adult: true }, { human });
  if (!r.ok || !r.data?.ticket) return { ok: false, data: r.data };
  const { id, ticket } = r.data;
  const view = `${API}?vid-up-view=${encodeURIComponent(ticket)}`;
  if (kind === 'image') return { ok: true, id, kind, seconds: null, preview: view, people: r.data.people || 0, real: r.data.real === true };
  onStep(0.5, 'Measuring');
  let seconds = Number(r.data.seconds) || null;
  if (!seconds) seconds = await mediaSeconds(view, kind);
  if (!(seconds >= spec.minSeconds - 0.25 && seconds <= spec.maxSeconds + 0.5)) return { ok: false, data: { error: seconds === null ? kind : 'length' } };
  if (kind === 'video') {
    let frames;
    try { frames = await clipFrames(view); } catch { return { ok: false, data: { error: 'video' } }; }
    if (!frames.length) return { ok: false, data: { error: 'video' } };
    for (const [i, f] of frames.entries()) {
      const x = await sendBytes(`${API}?vid-up=${encodeURIComponent(ticket)}&frame=${i}`, f);
      if (!x.ok) return { ok: false, data: x.data };
    }
  }
  onStep(0.88, 'Checking');
  let done = await act('vid-up-done', { ticket, seconds });
  if (!done.ok && done.data?.error === 'ai') done = await act('vid-up-done', { ticket, seconds });
  if (!done.ok) return { ok: false, data: done.data };
  return { ok: true, id: done.data.id, kind, seconds: done.data.seconds ?? Math.round(seconds * 10) / 10, preview: kind === 'video' ? view : null };
}
