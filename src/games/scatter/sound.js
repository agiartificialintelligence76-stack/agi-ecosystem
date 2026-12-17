// A brushed deck, woodblock taps, and festival drums under the dealer.
import { createAudio, createLoopMusic } from '../kit/audio.js';
import { DEMO } from '../kit/env.js';
import { settings } from '../kit/store.js';

// An offline-synthesized English dealer with short room reflections.
// The sprite has equal slots including the reverb tails. 2 says "Doubles!".
const VOICE = new URL('./voice/oni.mp3', import.meta.url).href;
const CALLS = ['diamond', 'club', 'heart', 'spade', 'jack', 'queen', 'king', 'ace',
  'lucky', 'scatter', 2, 3, 4, 5, 6, 10, 20];
const SLOT = .8;
const NOTES = [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 784, 880, 987.77, 1174.66];

export function createSound(a = createAudio()) {
  let muted = false, bank = null, voice = null, ticket = 0;
  let reel = 0, combo = 0;
  const enabled = () => !DEMO && !muted && a.settings.sound;
  // Two four-bar phrases. The second answers an octave up before the
  // turnaround. Leave gaps in the plucked part for card names to cut through.
  function bonusMusic(on) {
    if (!on) { a.stopMusic(); return; }
    const melody = Array(128).fill(null);
    for (const [step, note] of [
      [2, 74], [5, 76], [6, 78], [10, 81], [13, 78], [14, 76],
      [18, 74], [22, 71], [28, 69], [31, 71],
      [32, 74], [37, 71], [38, 74], [42, 76], [46, 78],
      [50, 76], [54, 69], [60, 71], [62, 73],
      [66, 74], [69, 76], [70, 78], [74, 81], [77, 83], [78, 86],
      [82, 83], [86, 81], [92, 78], [95, 76],
      [96, 74], [102, 71], [106, 74], [109, 76], [110, 78],
      [114, 76], [118, 69], [122, 73], [124, 74],
    ]) melody[step] = note;
    const bass = [38, 35, 31, 33, 38, 35, 31, 33].flatMap((root, bar) =>
      [root, null, null, null, null, null, root + 12, null, root + 7, null, null, null, root, null, bar % 2 ? root + 7 : null, null]);
    a.music(createLoopMusic({
      bpm: 124, bars: 8, steps: 16,
      tracks: [
        { type: 'triangle', notes: melody, dur: 1.65, vol: .054, filter: 2600 },
        { type: 'sine', notes: melody, octave: 1, dur: .52, vol: .023 },
        { type: 'sine', notes: melody.slice(-3).concat(melody.slice(0, -3)), dur: 2.2, vol: .019 },
        { type: 'triangle', notes: bass, dur: 2.8, vol: .109, filter: 380 },
      ],
      drums: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0] },
    }));
  }
  function preload() {
    if (!bank) bank = a.load(VOICE).catch(() => { bank = null; return null; });
    return bank;
  }
  function unlock() {
    if (!enabled()) return;
    a.unlock();
    preload();
  }
  // Begin decoding on touch-down, even if the player stops the very
  // first deal before the cards have reached the table.
  for (const event of ['pointerdown', 'keydown']) {
    addEventListener(event, unlock, { capture: true, once: true, passive: true });
  }
  function stop() {
    ticket++;
    voice?.stop();
    voice = null;
  }
  function setMuted(value) {
    muted = value;
    if (muted) stop();
  }
  settings.on(next => { if (!next.sound) stop(); });

  async function call(value, rate = 1) {
    const index = CALLS.indexOf(value);
    if (!enabled() || index < 0) return;
    stop();
    const current = ticket;
    const buffer = await preload();
    // An instant Stop can beat the very first AudioContext resume by a
    // frame. Wait for that gesture to take effect, without waking a paused tab.
    if (buffer && current === ticket && !a.running && a.ctx) {
      const ctx = a.ctx;
      await new Promise(resolve => {
        function done() {
          clearTimeout(timer);
          ctx.removeEventListener('statechange', done);
          resolve();
        }
        const timer = setTimeout(done, 300);
        ctx.addEventListener('statechange', done);
      });
    }
    // If a spin finished or the user muted while decoding, discard this cue.
    if (!buffer || ticket !== current || !enabled() || !a.running) return;
    // Fast mode uses the silence in each slot before shifting the pitch.
    rate = Math.min(rate, 1.12);
    voice = a.playBuffer(buffer, { offset: SLOT * index, rate });
    voice?.stop((SLOT - .015) / rate);
  }

  function drum(freq, at = 0, strength = 1) {
    a.tone({ freq: freq * 2.6, slide: freq, dur: .065, vol: .23 * strength, attack: .002, at });
    a.tone({ freq, slide: freq * .82, dur: .34, vol: .25 * strength, release: .32, at });
    a.noise({ filter: 1250, type: 'bandpass', dur: .12, vol: .24 * strength, at });
  }
  function bell(freq, at = 0, vol = .1) {
    a.tone({ freq, at, type: 'triangle', dur: .38, vol, release: .36 });
    a.tone({ freq: freq * 2.74, at, dur: .16, vol: vol * .42, release: .15 });
  }
  function brush(at, vol, rise) {
    a.noise({ filter: rise ? 1100 : 5400, slideFilter: rise ? 6600 : 920,
      type: 'bandpass', q: .83, dur: .145, at, vol });
    a.noise({ filter: 3500, type: 'highpass', dur: .046, at: at + .012, vol: vol * .43 });
  }
  function play(name) {
    if (!enabled() || !a.running) return;
    switch (name) {
      case 'spin':
        reel = combo = 0;
        drum(96, 0, .78);
        // A riffle accelerates as the deck releases.
        [.005, .056, .101, .136, .164, .185, .201].forEach((t, i) =>
          brush(t, .135 + i * .012, i < 4));
        break;
      case 'stop': {
        const freq = NOTES[reel++ % 5];
        a.tone({ freq, slide: freq * .83, type: 'triangle', dur: .071, vol: .135 });
        brush(0, .145, false);
        if (reel === 5) drum(116, 0, .5);
        break;
      }
      case 'flip':
        brush(0, .19, true);
        brush(.09, .15, false);
        a.sfx('crit', { pitch: 1.05 });
        bell(NOTES[8], .09, .067);
        bell(NOTES[10], .155, .06);
        break;
      case 'win':
        combo = Math.min(6, combo + 1);
        a.comboChime(combo, { base: 392, vol: .11 });
        bell(NOTES[combo], 0, .073);
        bell(NOTES[combo + 2], .062, .065);
        break;
      case 'seal':
        a.sfx('shimmer', { pitch: 1.08 });
        bell(NOTES[7], 0, .09);
        break;
      case 'storm':
        a.sfx('fever', { pitch: 1.02 });
        a.noise({ filter: 4200, slideFilter: 640, dur: .42, vol: .26 });
        drum(82, .02, .82);
        break;
      case 'pop':
        a.noise({ filter: 2600, slideFilter: 6000, dur: .18, vol: .15 });
        for (let i = 0; i < 4; i++) {
          const freq = NOTES[combo + i] * 2;
          a.tone({ freq, slide: freq * 1.25, at: i * .029, dur: .068, vol: .055 });
        }
        break;
      case 'drop':
        brush(0, .12, false);
        brush(.063, .105, false);
        drum(120, .11, .43);
        break;
      case 'thunder':
        a.noise({ filter: 5800, slideFilter: 800, dur: .11, vol: .14 });
        a.noise({ filter: 980, slideFilter: 110, dur: .76, vol: .38, at: .027 });
        drum(78, .02, .64);
        break;
      case 'bonus':
      case 'big':
        drum(96);
        drum(74, .19);
        [0, 2, 3, 5, 7, 8, 10].forEach((i, j) => bell(NOTES[i], .085 * j, .08));
        a.chord([293.66, 440, 587.33], { at: .51, dur: .66, release: .62, vol: .07 });
        break;
      case 'total':
        bell(NOTES[5]);
        bell(NOTES[8], .088);
        bell(NOTES[10], .15);
        break;
    }
  }
  return { unlock, setMuted, play, call, stop, bonusMusic };
}
