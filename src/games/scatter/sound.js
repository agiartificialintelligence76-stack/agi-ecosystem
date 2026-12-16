// Thunder Scatter — a taiko hit under each roll, rising woodblocks as
// the columns land, and struck metal as winning groups clear.
import { createAudio, createLoopMusic } from '../kit/audio.js';
import { DEMO } from '../kit/env.js';
import { settings } from '../kit/store.js';

// One offline-synthesized English voice, doubled with a bass octave and
// short room reflections. Each 1.2s slot includes the tail of the call.
const VOICE = new URL('./voice/oni.mp3', import.meta.url).href;
const CALLS = [2, 3, 4, 5, 8, 10, 15, 20, 25, 50, 100, 'scatter'];
const SLOT = 1.2;
const NOTES = [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 784, 880, 987.77, 1174.66];

export function createSound(a = createAudio()) {
  let muted = false, bank = null, voice = null, ticket = 0;
  let reel = 0, combo = 0;
  const enabled = () => !DEMO && !muted && a.settings.sound;
  // A four-bar answer to the drum. Keep the plucked melody off the downbeat
  // so the spoken numbers have room, with a softer echo two steps later.
  function bonusMusic(on) {
    if (!on) { a.stopMusic(); return; }
    const melody = Array(64).fill(null);
    for (const [step, note] of [[2, 74], [5, 77], [6, 81], [10, 82], [14, 81],
      [19, 77], [22, 76], [28, 74], [34, 69], [37, 74], [38, 76], [42, 77],
      [46, 81], [51, 76], [54, 74], [60, 69]]) melody[step] = note;
    const bass = Array.from({ length: 64 }, (_, i) =>
      [0, 6, 12].includes(i % 16) ? [38, 34, 41, 33][i >> 4] : null);
    a.music(createLoopMusic({
      bpm: 112, bars: 4, steps: 16,
      tracks: [
        { type: 'triangle', notes: melody, dur: 1.55, vol: .045, filter: 2300 },
        { type: 'sine', notes: melody.map((_, i) => melody[(i + 62) % 64]), dur: 2.5, vol: .018 },
        { type: 'triangle', notes: bass, dur: 3.4, vol: .096, filter: 340 },
      ],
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
    // If a spin finished or the user muted while decoding, discard this cue.
    if (!buffer || ticket !== current || !enabled() || !a.running) return;
    voice = a.playBuffer(buffer, { offset: SLOT * index, rate, vol: 1.1 });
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
  function play(name) {
    if (!enabled() || !a.running) return;
    switch (name) {
      case 'spin':
        reel = combo = 0;
        drum(96);
        drum(144, .105, .65);
        a.noise({ filter: 470, slideFilter: 2700, type: 'bandpass', dur: .6, vol: .26 });
        break;
      case 'stop': {
        const freq = NOTES[reel++ % 6];
        a.tone({ freq, slide: freq * .83, type: 'triangle', dur: .075, vol: .145 });
        a.noise({ filter: 4100, type: 'bandpass', dur: .055, vol: .13 });
        if (reel === 6) drum(116, 0, .55);
        break;
      }
      case 'win':
        combo = Math.min(6, combo + 1);
        bell(NOTES[combo]);
        bell(NOTES[combo + 2], .062);
        break;
      case 'pop':
        a.noise({ filter: 2600, slideFilter: 6000, dur: .18, vol: .15 });
        for (let i = 0; i < 4; i++) {
          const freq = NOTES[combo + i] * 2;
          a.tone({ freq, slide: freq * 1.25, at: i * .029, dur: .068, vol: .055 });
        }
        break;
      case 'drop':
        drum(120, 0, .45);
        a.noise({ filter: 2800, slideFilter: 490, dur: .19, vol: .1 });
        break;
      case 'thunder':
        a.noise({ filter: 5800, slideFilter: 800, dur: .11, vol: .23 });
        a.noise({ filter: 980, slideFilter: 110, dur: .86, vol: .52, at: .027 });
        drum(78, .02);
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
