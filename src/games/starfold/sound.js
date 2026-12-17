// A paper snap and a little glass orchestra. All notes use the kit's effects bus and clock.
const NOTES = [293.66, 329.63, 369.99, 440, 493.88]; // D major pentatonic
const pitch = (step) => NOTES[step % 5] * 2 ** Math.floor(step / 5);

export function createSound(audio) {
  // Don't queue tails while muted, even if the player unmutes mid-chord.
  function tone(options) { if (audio.settings.sound) audio.tone(options); }
  function noise(options) { if (audio.settings.sound) audio.noise(options); }

  // A short, slightly stretched upper partial makes the attack brighter than the tail.
  function bell(step, at, dur, vol) {
    const freq = pitch(step);
    tone({ freq, at, dur, vol, release: dur * 0.97 });
    tone({ freq: freq * 2.012, at, dur: dur * 0.29, vol: vol * 0.22, release: dur * 0.28 });
  }

  function paper(at, vol) {
    noise({ at, dur: 0.12, vol, type: 'bandpass', filter: 1600, slideFilter: 6700 });
    noise({ at: at + 0.036, dur: 0.047, vol: vol * 0.67, type: 'highpass', filter: 4500 });
  }

  return {
    start() {
      paper(0, 0.085);
      [0, 3, 6, 5].forEach((step, i) => bell(step, i * 0.079, 0.61, 0.095));
    },
    pick(kind) {
      paper(0, 0.063);
      bell([2, 3, 4, 6][kind], 0, 0.22, 0.105);
    },
    preview(count) {
      // Short enough to skim several possible creases without a wash of sound.
      tone({ freq: pitch(5 + Math.min(count, 6)), dur: 0.085, release: 0.08, vol: 0.05 });
    },
    release(count) {
      paper(0, 0.16);
      tone({ freq: 196, slide: 83, dur: 0.135, vol: 0.135, release: 0.125 });
      // A wider voicing for each extra pair. Keep even the biggest folds under half a second.
      const steps = [0, 3, 5, 7, 9, 10, 11, 12, 13, 14];
      const n = Math.min(count, steps.length);
      for (let i = 0; i < n; i++) {
        bell(steps[i], 0.042 + i * 0.043, 0.71, 0.16 / Math.sqrt(i + 1));
      }
      if (count >= 2 && audio.settings.sound) audio.comboChime?.(count + 1, { base: 440, vol: 0.13 });
    },
    constellation(streak = 1) {
      if (!audio.settings.sound) return;
      audio.comboChime?.(Math.min(10, 3 + streak), { base: 523.25, vol: 0.15 });
    },
    miss() {
      tone({ freq: 247, slide: 185, type: 'triangle', dur: 0.11, vol: 0.065 });
      paper(0.065, 0.052);
    },
    clear(sky, streak = 0) {
      const phrase = sky % 2 ? [5, 7, 8, 10] : [8, 6, 7, 10];
      phrase.forEach((step, i) => bell(step, 0.12 + i * 0.073, 0.82, 0.073));
      if (audio.settings.sound) audio.comboChime?.(Math.min(12, 4 + streak * 2), { base: 440, vol: 0.14 });
    },
    end(won) {
      const phrase = won ? [0, 3, 5, 7, 8, 10] : [7, 5, 3, 0];
      phrase.forEach((step, i) => bell(step, i * (won ? 0.1 : 0.145), 1.1, 0.11));
    },
  };
}
