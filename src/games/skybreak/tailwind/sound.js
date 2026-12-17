// Tailwind, in 6/8. Each bar names a chord, then six eighth notes for the
// soloist. Lower case starts at middle C, upper case an octave higher.
// Dashes sustain the preceding note and dots leave room to breathe.
const pitches = { c:60, d:62, e:64, f:66, g:67, a:69, b:71, C:72, D:74, E:76, F:78, G:79, A:81 };
const harmony = {
  G: [43, 50, 55, 59, 62],  C: [36, 48, 55, 59, 64],  D: [38, 50, 57, 62, 66],
  E: [40, 47, 55, 59, 64],  A: [45, 52, 55, 60, 64],  B: [35, 47, 54, 62, 69],
  H: [35, 50, 55, 59, 62],  S: [38, 48, 55, 60, 64],  F: [41, 48, 53, 57, 64],
};
const harbor = [
  'G......', 'Cd--...', 'G...dga', 'Db--a--', 'E......', 'C...ed-', 'Aa--g--', 'Sf---..',
];
const flight = [
  'Gd--g-a', 'Hb--D-b', 'Ca--g-e', 'Dd----.', 'Ee-gb--', 'B...a-f', 'Cg--e--', 'Sd--.ga',
  'Gb--D--', 'HD-Cb-a', 'Cg--.ed', 'Ee----.', 'Ae-gC-b', 'Ca--g-e', 'Dd--a--', 'Gg----.',
];
const sun = [
  'CD--E-D', 'Gb--g-a', 'DC--b-a', 'Ee----.', 'Cb--D-E', 'BD--a--', 'AE-D.C-', 'Da----.',
  'EG--F-E', 'BD--b-D', 'CE--.DE', 'GG----.', 'AC--b-g', 'Sa--g-e', 'Df--d--', 'D...def',
];
const tide = [
  'Ee--.db', 'Bg--f-d', 'Ce--g--', 'Gd----.', 'Aa-Cb-a', 'Ee--.de', 'Fg--a-g', 'Se--d--',
  'Ce--.DE', 'Hb--.ag', 'AC--b-a', 'Eg----.', 'Fa-g.e-', 'Ce--d-c', 'Sd----.', 'D......',
];
const home = [
  'CG--E-D', 'Gb--a-g', 'Aa-Cb-g', 'Dd--.ga', 'CE--D-b', 'Da--f--', 'Gg----.', 'G......',
];
// The route visits the opening theme again with a bowed countermelody.
const route = [flight, sun, harbor, tide, sun, flight, home].flat();
const pattern = [[1,2,4,3,2,4], [2,4,3,1,3,4], [1,3,2,4,3,2]];
const hz = key => 440 * 2 ** ((key - 69) / 12);
const unit = n => Math.min(1, Math.max(0, n || 0));

// Keep the attack and sympathetic vibration of each string in the same
// sample. Two small synthesized buffers serve the entire harp and bell set.
function resonator(ctx, root, partials) {
  const sample = ctx.createBuffer(1, 48000, 24000);
  const data = sample.getChannelData(0);
  for (const [ratio, level, decay] of partials) {
    const phase = 2 * Math.PI * ratio * root / sample.sampleRate;
    const damp = Math.exp(-decay / sample.sampleRate);
    const a = 2 * Math.cos(phase) * damp, b = damp * damp;
    let y = Math.sin(phase) * level, prev = 0;
    for (let i = 0; i < data.length; i++) {
      data[i] += y;
      const next = a * y - b * prev;
      prev = y;
      y = next;
    }
  }
  return sample;
}

export function createSound() {
  let ctx, master, fx, score, strings, bell, pipe, bow, noise;
  let mode = 'title', muted = false, musicOn = true, disposed = false;
  let next = 0, tick = 0, clock, air, gust, lastWind = -1, boost = 0;
  const lastCue = new Map();

  function fade(param, value, duration = .025) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + duration);
  }

  function gain(out, level = 1) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(out);
    return g;
  }

  function pan(out, position) {
    if (!ctx.createStereoPanner || !position) return out;
    const p = ctx.createStereoPanner();
    p.pan.value = position;
    p.connect(out);
    return p;
  }

  function airStream(position, offset) {
    const volume = gain(pan(master, position), 0);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .7;
    filter.connect(volume);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(filter);
    src.start(0, offset);
    return { level: volume.gain, pitch: filter.frequency };
  }

  function unlock() {
    if (disposed) return;
    if (!ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      try {
        ctx = new Audio({ latencyHint: 'interactive' });
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 10;
        limiter.ratio.value = 5;
        limiter.attack.value = .004;
        limiter.release.value = .16;
        master = gain(limiter, muted ? 0 : 1);
        limiter.connect(ctx.destination);
        fx = gain(master);

        // One shared air source with independent read heads for left and right.
        noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
        const data = noise.getChannelData(0);
        let seed = 9165;
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
        air = airStream(-.42, 0);
        gust = airStream(.42, 1.47);
        strings = resonator(ctx, 220, [[1,.62,2.2],[1.003,.21,3.6],[2.004,.26,4],[3.008,.15,6],[4.026,.1,11],[7.08,.075,22],[10.16,.06,41]]);
        bell = resonator(ctx, 660, [[1,.61,2.2],[1.004,.28,2.6],[2.003,.1,4],[2.98,.11,6],[4.2,.09,14],[6.71,.07,28]]);
        const wave = harmonics => ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics));
        pipe = wave([0,1,.19,.08,.035,.009]);
        bow = wave([0,1,.51,.29,.23,.08,.06,.04,.04]);
        syncScore();
      } catch {
        dispose();
        return;
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function pluck(out, key, t, level, chime = false) {
    const src = ctx.createBufferSource();
    src.buffer = chime ? bell : strings;
    src.playbackRate.value = hz(key) / (chime ? 660 : 220);
    const envelope = gain(out, 0);
    const end = t + Math.min(2.2, src.buffer.duration / src.playbackRate.value);
    const g = envelope.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(level, t + .003);
    g.setValueAtTime(level, end - .12);
    g.linearRampToValueAtTime(0, end);
    src.connect(envelope);
    src.start(t);
    src.stop(end);
  }

  // A held voice has a little pitch inflection on the tongue, followed
  // by a gentler vibrato. Percussive notes instead slide straight down.
  function tone(out, t, from, to, length, level, wave, attack = .006) {
    const osc = ctx.createOscillator();
    const volume = gain(out, 0);
    if (wave) osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + (wave ? attack : length));
    if (wave === pipe) {
      for (let i = 1; i * .104 < length; i++) {
        osc.detune.linearRampToValueAtTime(i % 2 ? 6 : -7, t + i * .104);
      }
    }
    const g = volume.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(level, t + attack);
    if (wave) {
      g.linearRampToValueAtTime(level * .83, t + length * .72);
      g.linearRampToValueAtTime(0, t + length);
    } else {
      g.exponentialRampToValueAtTime(.0001, t + length);
    }
    osc.connect(volume);
    osc.start(t);
    osc.stop(t + length);
  }

  function brush(out, t, length, level, from, to, attack = .01) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const envelope = gain(out, 0);
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = .78;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(level, t + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + length);
    src.connect(filter).connect(envelope);
    src.start(t, (t * .751) % 2);
    src.stop(t + length);
  }

  function pulse(t, dt) {
    const bar = Math.floor(tick / 6);
    const beat = tick % 6, down = beat === 0;
    const onRoute = mode === 'run';
    const section = onRoute ? route : harbor;
    const n = bar % section.length;
    const notes = section[n];
    const chord = harmony[notes[0]];
    const quiet = !onRoute || (n >= 32 && n < 40);
    const climb = onRoute && ((n >= 16 && n < 32) || n >= 56);
    const timing = beat % 3 === 1 ? .01 : 0;
    const finger = pattern[Math.floor(n / 2) % 3][beat];
    if (!quiet || beat !== 2 && beat !== 5) {
      pluck(score.harp, chord[finger], t + timing, [ .078,.045,.037,.066,.045,.028 ][beat]);
    }
    if (down) {
      pluck(score.dry, chord[0], t, quiet ? .09 : .132);
      // Swelling inner parts carry the phrase through rests in the lead.
      if (climb || quiet) {
        for (const k of [2, 3]) {
          const pitch = hz(chord[k]);
          tone(score.viol, t, pitch * .994, pitch, dt * 6.6, .024, bow, .29);
        }
      }
    }
    if (onRoute && n >= 4 && !quiet) {
      if (down || beat === 3 || (climb && beat === 5 && bar % 2)) {
        tone(score.dry, t, down ? 134 : 172, down ? 52 : 74, .29, down ? .101 : .057);
        brush(score.dry, t, .128, .056, 1420, 285);
      }
      if (climb || beat % 3 === 2) {
        brush(score.viol, t + timing, beat === 3 ? .15 : .08, beat === 3 ? .054 : .019, 5100, 2600);
      }
    }

    const key = pitches[notes[beat + 1]];
    if (!key) return;
    let hold = 1;
    while (notes[beat + 1 + hold] === '-') hold++;
    const length = (hold + .16) * dt, f = hz(key);
    tone(score.flute, t, f * .981, f, length, quiet ? .047 : .073, pipe, .039);
    brush(score.flute, t, .25, .012, 1700, 3100, .035);
    if (climb && hold > 1) {
      tone(score.viol, t + .012, f * .493, f / 2, length, .036, bow, .082);
    }
    if (boost > .35 && onRoute) {
      pluck(score.harp, key + 12, t + dt * .5, boost * .038, true);
    }
  }

  function schedule() {
    // The score follows the audio clock even when the renderer skips frames.
    const dt = mode === 'run' ? 2 / 9 : .31;
    const now = ctx.currentTime;
    if (next < now) next = now + .01;
    while (next < now + .33) {
      pulse(next, dt);
      tick++;
      next += dt;
    }
  }

  function syncScore() {
    if (!ctx) return;
    if (score) {
      clearInterval(clock);
      fade(score.output.gain, 0, .055);
      score = null;
    }
    if (muted || !musicOn || mode === 'pause') return;

    const output = gain(master, 0);
    fade(output.gain, mode === 'run' ? 1 : .68, .17);
    const dry = gain(output);
    const echo = ctx.createDelay(.5);
    echo.delayTime.value = .327;
    dry.connect(echo).connect(gain(output, .164));
    score = { output, dry, harp: pan(dry, -.34), flute: pan(dry, .12), viol: pan(dry, .37) };
    next = ctx.currentTime + (mode === 'over' || mode === 'win' ? 1.45 : .04);
    schedule();
    clock = setInterval(schedule, 95);
  }

  function update({ speed, altitude, dive, boost: thrust, time }) {
    if (!ctx || muted || mode !== 'run') return;
    const t = ctx.currentTime;
    if (t - lastWind < .04) return;
    lastWind = t;
    const v = unit(speed), a = unit(altitude), tuck = unit(dive);
    boost = unit(thrust);
    // Match the 1.5 Hz downstroke of the wings. Folding them leaves
    // a clean high whistle above a much deeper rush of air.
    const beat = (1 - tuck) * Math.max(0, Math.sin(3 * Math.PI * (time ?? t))) ** 2;
    air.level.setTargetAtTime(.036 + .081 * v + .091 * tuck + .039 * beat, t, .064);
    air.pitch.setTargetAtTime(170 + 275 * v + 128 * a - 88 * tuck, t, .13);
    gust.level.setTargetAtTime(.008 + .025 * v + .036 * boost + .014 * beat, t, .083);
    gust.pitch.setTargetAtTime(575 + 805 * a + 770 * tuck + 1370 * boost, t, .13);
  }

  function cue(name, streak = 0) {
    if (!ctx || muted || (mode === 'pause' && name !== 'select')) return;
    const now = ctx.currentTime;
    if (now - (lastCue.get(name) ?? -1) < (name === 'near' ? .18 : .052)) return;
    lastCue.set(name, now);
    const t = now + .006;
    const bells = (keys, volume, step) => keys.forEach((key, i) => pluck(fx, key, t + step * i, volume / (1 + i * .19), true));
    switch (name) {
      case 'select':
        pluck(fx, 74, t, .12);
        break;
      case 'start':
        brush(fx, t, .65, .22, 460, 3400, .14);
        bells([62, 67, 71, 74], .126, .071);
        break;
      case 'ring':
      case 'perfect': {
        const perfect = name === 'perfect';
        const notes = [67, 69, 71, 74, 76, 79, 81, 83, 86];
        const k = Math.max(0, Math.floor(streak) - 1) % 6;
        bells(perfect ? [notes[k], notes[k + 1], notes[k + 3]] : [notes[k], notes[k + 2]], .162, .056);
        brush(fx, t, .26, .082, 2400, 710);
        if (perfect) pluck(fx, 55, t, .156);
        break;
      }
      case 'dive':
        brush(fx, t, .48, .26, 2300, 145, .04);
        tone(fx, t, 198, 77, .36, .102);
        break;
      case 'flare':
        brush(fx, t, .52, .34, 340, 2520, .056);
        brush(fx, t + .093, .45, .099, 1200, 490);
        tone(fx, t + .038, 101, 42, .51, .139);
        bells([74, 79], .115, .075);
        break;
      case 'hit':
        brush(fx, t, .32, .29, 3100, 170);
        tone(fx, t, 155, 36, .5, .28);
        tone(fx, t + .031, 336, 75, .25, .132);
        break;
      case 'feather':
        brush(fx, t, .33, .077, 1530, 3910, .032);
        bells([83, 86], .082, .066);
        break;
      case 'charged':
        // Charge often fills on a clean pass. Answer its chime a beat later.
        [74, 79, 83].forEach((key, i) => pluck(fx, key, t + .209 + i * .066, .086, true));
        brush(fx, t + .14, .43, .06, 950, 3520, .08);
        break;
      case 'galeReady':
        bells([71, 74, 79, 83, 86], .11, .052);
        brush(fx, t, .35, .07, 1400, 4200, .06);
        break;
      case 'surge':
        brush(fx, t, .72, .36, 380, 4400, .05);
        tone(fx, t, 148, 56, .58, .18);
        bells([67, 71, 74, 79, 83, 86], .16, .052);
        tone(fx, t + .04, 293.66, 587.33, .62, .08, bow, .08);
        break;
      case 'checkpoint':
        bells([67, 71, 74, 79], .172, .091);
        tone(fx, t, 195, 196, .79, .092, bow, .052);
        break;
      case 'finish':
        bells([62, 67, 71, 74, 79], .174, .119);
        [43, 55, 59, 62, 67].forEach((key, i) => {
          const f = hz(key);
          tone(fx, t + .452 + .021 * i, f * .986, f, 1.58, .054, bow, .11);
        });
        break;
      case 'fall':
        brush(fx, t, .93, .194, 2000, 120, .11);
        [67, 62, 59, 52].forEach((key, i) => pluck(fx, key, t + .144 * i, .154));
        break;
      case 'near':
        brush(fx, t, .29, .15, 1980, 220, .052);
        break;
      case 'skip':
        tone(fx, t, 382, 770, .142, .095);
        tone(fx, t + .058, 610, 1230, .119, .063);
        brush(fx, t, .17, .085, 2180, 530);
        break;
    }
  }

  function quiet() {
    if (!ctx) return;
    fade(air.level, 0);
    fade(gust.level, 0);
    fade(fx.gain, 0);
    fx = gain(master);
    lastCue.clear();
    boost = 0;
    lastWind = -1;
  }

  function scene(name) {
    if (mode === name) return;
    if (name === 'pause' || name === 'title') quiet();
    if (name !== 'pause' && !(mode === 'pause' && name === 'run')) tick = 0;
    mode = name;
    if (ctx && (name === 'over' || name === 'win')) {
      fade(air.level, 0);
      fade(gust.level, 0);
    }
    syncScore();
  }

  function mute(value) {
    if (muted === value) return;
    muted = value;
    if (ctx) {
      fade(master.gain, muted ? 0 : 1, .014);
      if (muted) quiet();
    }
    syncScore();
  }

  function music(value) {
    if (musicOn === value) return;
    musicOn = value;
    syncScore();
  }

  function dispose() {
    disposed = true;
    clearInterval(clock);
    if (ctx && ctx.state !== 'closed') ctx.close?.()?.catch(() => {});
    ctx = master = fx = score = air = gust = null;
    strings = bell = pipe = bow = noise = null;
  }

  return { unlock, mute, music, scene, update, cue, dispose };
}
