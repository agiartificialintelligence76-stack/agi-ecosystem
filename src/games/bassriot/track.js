// The song stays in browser memory. Estimate a steady tempo and a first
// downbeat, leaving both editable for half-time grooves or loose intros.
const HZ = 200;

function attacks(pcm, sampleRate) {
  const count = Math.floor(Math.min(pcm.length / sampleRate, 90) * HZ);
  const flux = new Float32Array(count);
  const alpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
  let cursor = 0, low = 0, bass = 0, treble = 0;
  for (let frame = 0; frame < count; frame++) {
    const end = Math.floor((frame + 1) * sampleRate / HZ);
    let kick = 0, snap = 0;
    while (cursor < end) {
      const x = pcm[cursor++];
      low += alpha * (x - low);
      kick += Math.abs(low);
      snap += Math.abs(x - low);
    }
    // Positive changes in bass and treble against their own short averages.
    flux[frame] = Math.max(0, kick - bass) + .56 * Math.max(0, snap - treble);
    bass += .24 * (kick - bass);
    treble += .24 * (snap - treble);
  }

  // Keep the strongest transient within each 90 ms window. Compress the
  // strength so a loud intro chord cannot drown out the main groove.
  const peaks = [];
  let previous = -20;
  for (let i = 0; i < count; i++) {
    if (!flux[i] || flux[i] < flux[i - 1] || flux[i] <= flux[i + 1]) continue;
    if (i - previous < 18) {
      if (flux[i] <= flux[previous]) continue;
      peaks.pop();
    }
    peaks.push({ time: i / HZ, weight: flux[i] ** .7 });
    previous = i;
  }
  return peaks;
}

export function analyse(pcm, sampleRate) {
  const peaks = attacks(pcm, sampleRate);
  if (peaks.length < 6) return { bpm: 120, offset: 0 };

  // Fold the onsets into one quarter note at each candidate tempo and
  // find the tightest cluster. Weight for period to break double-time ties.
  const grid = new Float32Array(64);
  let bpm = 120, phase = 0, best = 0;
  function consider(candidate) {
    grid.fill(0);
    for (const peak of peaks) {
      const bin = Math.round(peak.time * candidate * 64 / 60) & 63;
      grid[bin] += peak.weight;
    }
    for (let i = 0; i < 64; i++) {
      const strength = grid[i] + .84 * (grid[(i + 63) & 63] + grid[(i + 1) & 63])
        + .43 * (grid[(i + 62) & 63] + grid[(i + 2) & 63]);
      const score = strength / candidate ** .60;
      if (score > best) {
        best = score;
        bpm = candidate;
        phase = i / 64;
      }
    }
  }
  for (let i = 600; i <= 2000; i++) consider(i / 10);
  const mid = Math.round(bpm * 100);
  for (let i = Math.max(mid - 9, 6000); i <= Math.min(mid + 9, 20000); i++) consider(i / 100);

  // Fit a line through the selected peaks to reduce drift over a long song.
  const mean = peaks.reduce((sum, p) => sum + p.weight, 0) / peaks.length;
  let total = 0, x = 0, y = 0, xx = 0, xy = 0, start;
  for (const p of peaks) {
    const position = p.time * bpm / 60 - phase;
    const beat = Math.round(position);
    if (Math.abs(position - beat) > .065 || p.weight < mean * .45) continue;
    start ??= beat;
    total += p.weight;
    x += p.weight * beat;
    y += p.weight * p.time;
    xx += p.weight * beat * beat;
    xy += p.weight * beat * p.time;
  }
  if (total * xx - x * x <= 1e-6) return { bpm: 120, offset: 0 };
  const period = (total * xy - x * y) / (total * xx - x * x);
  const fit = Math.max(60, Math.min(200, 60 / period));
  bpm = Math.abs(fit - Math.round(fit)) < .04 ? Math.round(fit) : Math.round(fit * 100) / 100;
  const first = y / total - (x / total - start) * 60 / bpm;
  return { bpm, offset: Math.max(0, Math.round((first - .003) * 1000) / 1000) };
}

export async function loadTrack(file, audio) {
  if (!file?.size || file.size > 25 * 1024 * 1024) throw new Error('Choose a song up to 25 MB.');
  const ctx = audio.ctx;
  if (!ctx) throw new Error('Audio is unavailable in this browser.');
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error('Could not read that song. Try an MP3 or WAV file.');
  }
  if (buffer.duration < 8 || buffer.duration > 480) throw new Error('Choose a song between 8 seconds and 8 minutes.');
  const { bpm, offset } = analyse(buffer.getChannelData(0), buffer.sampleRate);
  const name = file.name.replace(/\.[^.]+$/, '').trim() || 'Local track';
  return { name, buffer, bpm, offset: Math.min(buffer.duration - 4, offset) };
}
