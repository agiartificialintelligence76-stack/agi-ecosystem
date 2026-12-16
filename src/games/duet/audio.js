// Both arrangements use the Kit's gesture, settings, demo guard and limiter.
// Instruments and seating are made once per performance.
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function studio(c, master) {
  const wave = (...partials) => c.createPeriodicWave(
    new Float32Array(partials.length + 1), Float32Array.of(0, ...partials));

  function seat(pan = 0, delay = 0, wet = .14) {
    const out = c.createGain();
    function route(node, side) {
      if (!side || !c.createStereoPanner) return node.connect(master);
      const stereo = c.createStereoPanner();
      stereo.pan.value = side;
      node.connect(stereo).connect(master);
    }
    route(out, pan);
    if (delay) {
      const tap = c.createDelay(), gain = c.createGain();
      tap.delayTime.value = delay;
      gain.gain.value = wet;
      out.connect(tap).connect(gain);
      route(gain, -.52 * Math.sign(pan));
    }
    return out;
  }

  const buffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function envelope(bus, t, len, vol, attack, hold) {
    const env = c.createGain();
    // BufferSource may round a fractional start down one sample. Keep
    // that sample silent before the first envelope automation point.
    env.gain.value = 0;
    const peak = t + Math.min(attack, len * .7);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, peak);
    if (hold) env.gain.linearRampToValueAtTime(.77 * vol, Math.max(peak, t + len * hold));
    env.gain.exponentialRampToValueAtTime(.00001, t + len);
    env.connect(bus);
    return env;
  }

  // Pitch in MIDI notes, fractional for detuning and portamento.
  function note(bus, shape, pitch, t, len, vol, { attack = .003, hold = 0, from, slide = .035, vibrato = 0 } = {}) {
    const osc = c.createOscillator();
    if (typeof shape === 'string') osc.type = shape;
    else osc.setPeriodicWave(shape);
    if (from != null) {
      osc.frequency.setValueAtTime(hz(from), t);
      osc.frequency.exponentialRampToValueAtTime(hz(pitch), t + Math.min(slide, len));
    } else osc.frequency.value = hz(pitch);
    if (vibrato) {
      osc.detune.setValueAtTime(0, t + .11);
      for (let i = 0; .15 + i * .045 < len; i++) {
        osc.detune.linearRampToValueAtTime(Math.sin(i * 1.5) * vibrato, t + .15 + i * .045);
      }
    }
    osc.connect(envelope(bus, t, len, vol, attack, hold));
    osc.start(t);
    osc.stop(t + len + .005);
  }

  function brush(bus, t, len, vol, hz0, hz1, type = 'bandpass', attack = .002, hold = 0) {
    const src = c.createBufferSource(), f = c.createBiquadFilter();
    src.buffer = buffer;
    src.loop = true;
    f.type = type;
    f.Q.value = .72;
    f.frequency.setValueAtTime(hz0, t);
    f.frequency.exponentialRampToValueAtTime(hz1, t + len);
    src.connect(f).connect(envelope(bus, t, len, vol, attack, hold));
    src.start(t, Math.random() * .6);
    src.stop(t + len + .005);
  }
  return { master, seat, wave, note, brush };
}

// A sixteenth-note clock. Swing delays offbeats without changing bar length.
// Keep time through mute. On pause fade even the notes already scheduled.
export function soundtrack(audio, { bpm, swing = 0, arrange, effects }) {
  const step = 15 / bpm;
  let percussion;
  const cues = effects(audio, (startHz, endHz, duration, level, at = 0, type = 'bandpass') => {
    percussion ??= studio(audio.ctx, audio.sfxBus());
    percussion.brush(percussion.master, audio.ctx.currentTime + at, duration, level, startHz, endHz, type, .001);
  });
  let run, tick = 0, timer, master;
  function stop() {
    clearTimeout(timer);
    if (!master) return;
    const old = master;
    master = null;
    old.gain.setTargetAtTime(0, old.context.currentTime, .008);
    setTimeout(() => old.disconnect(), 90);
  }
  function start() {
    stop();
    const c = audio.ctx;
    if (!c) return;
    master = c.createGain();
    master.connect(audio.musicBus());
    const play = arrange(studio(c, master), step);
    let next = c.currentTime + .032;
    function schedule() {
      if (!master || c.state === 'closed') return;
      if (c.state === 'running') {
        const t = c.currentTime;
        // A slow frame must not dump old notes into a single chord.
        if (next < t) {
          const missed = Math.ceil((t - next) / step);
          tick += missed;
          next += missed * step;
        }
        while (next < t + .18) {
          const beat = tick % 16;
          const sway = step * swing * [0, 1, 2, 1][beat % 4];
          if (audio.settings.music) play(Math.floor(tick / 16), beat, next + sway, run || {});
          tick++;
          next += step;
        }
      }
      timer = setTimeout(schedule, c.state === 'running' ? 48 : 150);
    }
    schedule();
  }
  return {
    start(s) {
      if (!s || s !== run) tick = 0;
      run = s;
      audio.music({ start, stop });
    },
    stop() { audio.stopMusic(); },
    event(e, s) {
      run = s;
      if (audio.running && audio.settings.sound) cues(e, s);
    },
    select() {
      if (audio.running && audio.settings.sound) cues({ type: 'select' }, {});
    },
  };
}
