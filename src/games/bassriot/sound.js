// AFTER HOURS — 120 BPM. Short instruments are printed once to mono PCM.
// The transport sends notes to the audio thread ahead of the renderer, so a
// long frame on the rooftop doesn't move the kick, the parry window or the UI.
import { DEMO } from '../kit/env.js';

const BEAT = .5, STEP = BEAT / 4;
const sin = cycles => Math.sin(2 * Math.PI * cycles);
const tail = (t, decay) => Math.exp(-t / decay);
const ratio = semitones => 2 ** (semitones / 12);

function instruments(ctx) {
  const bank = {};
  const rate = 24000;
  let seed = 2407, low = 0, mid = 0;
  function print(name, seconds, voice) {
    const b = bank[name] = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const out = b.getChannelData(0);
    low = mid = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      const noise = seed / 2147483648 - 1;
      low += .14 * (noise - low);
      mid += .51 * (noise - mid);
      out[i] = voice(t, noise - mid, mid - low) * Math.min(1, (out.length - i) / 240);
    }
  }
  // Kick and bass trade room in the same octave. The short pitch sweep
  // and the clipped upper harmonics keep the downbeat audible on phones.
  print('kick', .36, (t, hi) => {
    const p = 47 * t + 2.25 * (1 - tail(t, .02)) + .33 * (1 - tail(t, .0017));
    return Math.tanh(1.9 * sin(p) * tail(t, .09)) + hi * tail(t, .012);
  });
  print('clap', .36, (t, hi, band) => {
    const snaps = t < .028 ? tail(t % .011, .005) : .58 * tail(t - .028, .056);
    return snaps * (band * 2 + hi * .54) + .41 * sin(186 * t + .8 * (1 - tail(t, .011))) * tail(t, .052);
  });
  print('hat', .075, (t, hi, band) => (hi + band * .22) * tail(t, .014));
  print('open', .32, (t, hi, band) => (hi + band * .18 + .14 * sin(t * 6601)) * tail(t, .089));
  print('wash', 1.15, (t, hi, band) => (hi + band * .5) * tail(t, .29));
  print('stick', .11, (t, hi, band) => .6 * sin(980 * t) * tail(t, .021) + (hi + band) * tail(t, .016));
  print('bass', .55, (t, hi, band) => {
    const p = 55 * t + .14 * (1 - tail(t, .008));
    const pluck = sin(p + .46 * sin(2 * p) * tail(t, .088));
    const body = sin(p) + .49 * sin(2 * p) + .23 * sin(3 * p);
    return .44 * (Math.tanh(1.4 * body) + pluck) * tail(t, .38) + .38 * band * tail(t, .013);
  });
  // FM electric piano and a pitch-bent, double-tracked lead.
  print('keys', .62, t => {
    const p = 261.63 * t;
    return (.62 * sin(p + .27 * sin(4 * p) * tail(t, .05)) + .26 * sin(2.008 * p)) * tail(t, .16);
  });
  print('lead', .81, t => {
    const p = 440 * t - .49 * (1 - tail(t, .012)) + .072 * sin(5.3 * t);
    const horn = sin(p) + .64 * sin(2 * p) + .43 * sin(3.007 * p) + .24 * sin(4 * p);
    return Math.tanh(horn * 1.55) * tail(t, .43) * Math.min(1, t * 88);
  });
  print('bite', .43, t => {
    const p = 110 * t;
    return Math.tanh(2 * sin(p + .28 * sin(p * 4.02)) + 1.8 * sin(p * 1.498)) * tail(t, .26);
  });

  print('swish', .27, (t, hi, band) => (hi * .44 + band) * Math.min(1, t * 19) * tail(t, .074));
  print('slam', .34, (t, hi, band) => {
    const p = 82 * t + 2.6 * (1 - tail(t, .012));
    return Math.tanh(1.5 * sin(p) * tail(t, .066) + band * 2.7 * tail(t, .048))
      + .56 * hi * tail(t, .012) + low * tail(t, .14);
  });
  print('glass', .32, (t, hi) => (.56 * sin(1320 * t) + .34 * sin(2204 * t) +
    .23 * sin(3354 * t) + hi * tail(t, .04)) * tail(t, .077));
  print('blip', .28, t => (.65 * sin(880 * t) + .2 * sin(1760 * t)) * tail(t, .08));
  print('scratch', .38, (t, hi, band) => {
    const p = 354 * t + 8 * sin(4.5 * t);
    return (Math.tanh(2 * sin(p) + sin(p * 3.04) + sin(p * 2.01)) + band) *
      Math.abs(sin(4.5 * t + .19)) * tail(t, .21);
  });
  print('brake', .82, (t, hi, band) => {
    const p = 89 * (1 - tail(t, .24));
    return (sin(p) + sin(p * .5) + .4 * band) * .46 * tail(t, .34);
  });
  return bank;
}

// Bass roots and keyboard voicings. The hook trades two-bar calls and
// responses in F minor, then leaves space for a drum break and a turnaround.
const CHANGES = [
  [29, 60, 63, 67, 68], [27, 58, 60, 63, 67], [25, 60, 65, 68, 72], [27, 58, 62, 65, 67],
  [29, 60, 63, 67, 68], [32, 60, 63, 67, 70], [34, 61, 65, 68, 72], [36, 58, 62, 64, 67],
];
const HOOK = [
  [77, 0, 0, 72, 0, 75, 0, 77, 0, 0, 80, 0, 0, 79, 77, 0],
  [0, 75, 0, 72, 0, 0, 70, 0, 0, 0, 0, 0, 0, 0, 72, 75],
  [77, 0, 0, 72, 0, 75, 0, 77, 0, 0, 80, 0, 0, 84, 0, 0],
  [0, 0, 82, 0, 0, 0, 79, 0, 0, 75, 0, 0, 0, 70, 0, 0],
  [0, 0, 72, 0, 75, 0, 77, 0, 0, 0, 0, 80, 0, 0, 77, 0],
  [75, 0, 72, 0, 0, 0, 0, 68, 0, 0, 0, 0, 0, 0, 70, 72],
  [0, 0, 77, 0, 80, 0, 82, 0, 0, 0, 0, 84, 0, 0, 82, 0],
  [79, 0, 0, 76, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0, 75, 76],
];

export function createSound(audio) {
  let ctx, bank, music, effects, timer, zero, cursor, song, period;
  let hot, boss, charged, encore, playing = false;
  let lastSlam, lastKO;

  // One-shot samples, with a short release on gated notes. The two submixes
  // connect to the kit's buses so muting never restarts the transport.
  function note(bus, name, when, vol, pitch = 0, gate, pan = 0) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = bank[name];
    src.playbackRate.value = ratio(pitch);
    src.connect(gain);
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo).connect(bus);
    } else gain.connect(bus);
    gain.gain.value = vol;
    src.start(when);
    if (gate) {
      gain.gain.setValueAtTime(vol, when + gate);
      gain.gain.exponentialRampToValueAtTime(.0001, when + gate + .023);
      src.stop(when + gate + .03);
    }
  }

  function arrange(step, when) {
    const play = (name, vol, pitch = 0, gate, pan, delay = 0) =>
      note(music, name, when + delay, vol, pitch, gate, pan);
    const sixteenth = step % 4;
    if (step < 0) {
      if (!sixteenth) {
        play('stick', .4, step === -16 ? 4 : 0);
        play('kick', .18);
      }
      if (step >= -4) play('clap', .1 + (4 + step) * .05, 3 + step, .07);
      return;
    }
    const bar = Math.floor(step / 16) % 16, i = step % 16;
    const part = bar % 8, chord = CHANGES[part];
    const bridge = !boss && (bar === 10 || bar === 11);
    const fill = part === 7 && i >= 10;
    // The kick is the player's metronome. Only the backbeat and melody
    // change during the breakdown. The hats lean 12ms behind straight time.
    if (!sixteenth) play('kick', .63);
    if (i % 8 === 4) play('clap', .4);
    if (sixteenth === 2) play('open', .23, 0, .18, .18);
    else if (!sixteenth || hot || boss || encore) play('hat', sixteenth ? (encore ? .16 : .13) : .19, i % 3, null, -.19);
    if (!part && !i) play('wash', .23);
    if (fill) {
      play('clap', .21 + (i - 10) * .026, i - 9, .086, i % 2 ? .24 : -.24);
      if (i === 11) play('scratch', .15);
      return;
    }

    const root = chord[0];
    if (i === 1 || i === 6 || i === 9 || i === 14 || i === 3 && part % 2 || i === 11 && (hot || boss)) {
      const jump = i === 3 || i === 9 || i === 11;
      const key = i === 14 && part % 2 ? CHANGES[(part + 1) % 8][0] - 1 : root;
      play('bass', jump ? .37 : .48, key - 33 + (jump ? 12 : 0), jump ? .093 : i === 1 ? .23 : .185);
    }
    if (boss && (i === 0 || i === 7 || i === 12)) play('bite', .13, root - 33, .17, -.17);
    if (i === 2 || i === 7 || i === 10 || (i === 15 && !(bar % 2))) {
      for (let n = 1; n < chord.length; n++) {
        play('keys', i === 7 ? .077 : .119, chord[n] - 60, i === 2 ? .19 : .088, n % 2 ? -.38 : .38, n * .004);
      }
    }
    const key = HOOK[part][i];
    if (key && !bridge) {
      const pitch = key - 69 - (bar >= 8 && !boss ? 12 : 0);
      const length = HOOK[part][i + 1] ? .09 : .19;
      play('lead', .116, pitch, length, -.07);
      play('lead', .033, pitch + .11, .15, .57, STEP * 3);
      if (hot || boss || encore) play('keys', encore ? .14 : .114, key - 72, .18, -.47);
    }
    if ((charged || encore) && sixteenth === 3) play('blip', encore ? .095 : .067, chord[1 + (i >> 2)] - 69 + (encore ? 12 : 0), .09, i & 4 ? .54 : -.54);
  }

  function schedule() {
    const now = ctx.currentTime;
    // Skip stale notes on wake instead of replaying missed drums together.
    cursor = Math.max(cursor, Math.ceil((now - zero - .03) / STEP));
    while (zero + cursor * STEP < now + .21) {
      const when = zero + cursor * STEP + (cursor % 2 ? .012 : 0);
      if (audio.settings.music) arrange(cursor, Math.max(now, when));
      cursor++;
    }
  }

  function start(track = null) {
    stop();
    if (DEMO) return;
    audio.unlock();
    ctx = audio.ctx;
    if (!ctx) return;
    bank ??= instruments(ctx);
    music = ctx.createGain();
    music.connect(audio.musicBus());
    effects = ctx.createGain();
    effects.connect(audio.sfxBus());
    period = track ? 60 / track.bpm : BEAT;
    zero = ctx.currentTime + period * 4 + .025;
    cursor = -16;
    lastSlam = lastKO = -1;
    hot = boss = charged = encore = false;
    playing = true;
    if (track) {
      // A local song replaces every musical layer. Leave the native sound
      // effects on the other bus and wrap the music on a whole beat.
      for (let i = -4; i < 0; i++) note(music, 'stick', zero + i * period, .44, i === -4 ? 4 : 0);
      const offset = Math.max(0, Math.min(track.offset, track.buffer.duration - 4 * period));
      const beats = Math.floor((track.buffer.duration - offset) / period);
      song = ctx.createBufferSource();
      song.buffer = track.buffer;
      song.loop = true;
      song.loopStart = offset;
      song.loopEnd = offset + beats * period;
      song.connect(music);
      song.start(zero, offset);
    } else {
      schedule();
      timer = setInterval(schedule, 40);
    }
  }

  function stop() {
    if (!playing) return;
    playing = false;
    clearInterval(timer);
    song?.stop(ctx.currentTime + .08);
    song = null;
    for (const bus of [music, effects]) {
      bus.gain.setTargetAtTime(0, ctx.currentTime, .008);
      setTimeout(() => bus.disconnect(), 100);
    }
  }

  function beat() {
    if (!playing || !audio.running) return null;
    // Follow the sample being heard, including wireless output latency.
    const now = ctx.currentTime;
    const stamp = ctx.getOutputTimestamp?.();
    const sample = stamp?.contextTime > 0 ? stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000 : -1;
    const heard = sample > now - .6 && sample <= now + .04 ? sample : now - (ctx.outputLatency || ctx.baseLatency || 0);
    return Math.max(-4, (heard - zero) / period);
  }

  function mix(state) {
    hot = state.combo >= 6;
    boss = state.wave % 3 === 0;
    charged = state.charge >= 100;
    encore = state.overdriveUntil > 0 && state.beat < state.overdriveUntil;
  }

  function event(ev) {
    if (!playing || !audio.running || !audio.settings.sound) return;
    const now = ctx.currentTime;
    const side = Math.max(-.63, Math.min(.63, (ev.x || 0) * .15));
    const fx = (name, vol, pitch = 0, delay = 0, pan = 0) =>
      note(effects, name, now + delay, vol, pitch, null, pan);
    switch (ev.type) {
      case 'wave':
        if (ev.boss) {
          fx('scratch', .26, -6);
          fx('bite', .21, -4, .12);
          fx('bite', .21, -4, .37);
        } else if (ev.wave > 1) fx('wash', .14);
        break;
      case 'tell':
        // With headphones the double chirp locates the incoming attacker.
        fx('blip', .15, -4, 0, side);
        fx('blip', .145, 3, .084, side);
        break;
      case 'swing':
        fx('swish', .24, ev.action === 'kick' ? -5 : 4);
        break;
      case 'miss':
        fx('swish', .14, 8, .03);
        break;
      case 'hit':
        // A spin may hit the whole ring at once. Give it a single transient.
        if (now - lastSlam < .046) break;
        lastSlam = now;
        fx('slam', ev.perfect ? .46 : .29, ev.action === 'kick' ? -4 : (ev.combo % 3) * 2, .011, side * .38);
        if (ev.perfect) fx('clap', .27, 6, .022);
        break;
      case 'ko':
        if (now - lastKO < .09) break;
        lastKO = now;
        fx('scratch', .21, 5, .05, side);
        fx('wash', .1, -2, .065);
        break;
      case 'parry':
        fx('glass', .34, 0);
        fx('glass', .16, 7, .062);
        break;
      case 'dodge':
        fx('swish', .42, -8, 0, side);
        break;
      case 'evade':
        fx('scratch', .14, 7, 0, side);
        break;
      case 'ready':
        [0, 3, 7, 12].forEach((pitch, i) => fx('blip', .24, pitch - 4, .065 * i));
        break;
      case 'overdriveReady':
        audio.sfx('shimmer', { pitch: 1.05 });
        break;
      case 'rankUp':
        audio.comboChime(['D', 'C', 'B', 'A', 'S', 'SSS'].indexOf(ev.rank) + 2, { base: 440, vol: .15 });
        break;
      case 'drop':
        audio.sfx('fever');
        audio.impact(1.65);
        fx('scratch', .34, -2, 0, -.6);
        fx('scratch', .3, 5, .11, .6);
        break;
      case 'overdriveEnd':
        audio.fever(false);
        break;
      case 'spin':
        fx('scratch', .29, -4, 0, -.68);
        fx('scratch', .25, 1, .16, .68);
        fx('kick', .35, -3, .085);
        break;
      case 'hurt':
        fx('slam', .44, -9);
        fx('brake', .22, 10);
        break;
      case 'over':
        fx('brake', .42);
        break;
    }
  }
  return { start, stop, beat, mix, event };
}
