// A walking bass line that only advances when you do.
const bass = [110, 131, 147, 156, 165, 196, 165, 123];
const riff = {
  start: [220, 261, 330, 311], fish: [330, 493, 659], gem: [587, 880, 1175],
  leap: [220, 440, 740], escape: [220, 330, 440, 523, 659, 880], wait: [196, 147], hint: [493, 587],
  cloak: [311, 466, 622], dodge: [523, 784, 1047, 1319],
};

export function createSound(audio) {
  return (name, turn = 0, streak = 1) => {
    if (!audio.settings.sound) return;
    if (name === 'caught' || name === 'timeout') {
      audio.tone({ type: 'triangle', freq: 410, slide: 790, dur: .08, vol: .19 });
      audio.tone({ type: 'triangle', freq: 770, slide: 196, at: .07, dur: .28, vol: .2 });
      audio.impact(0.75);
      return;
    }
    if (name === 'cloak') {
      audio.sfx('dash', { pitch: 0.85 });
      audio.sfx('shimmer', { pitch: 0.92 });
      return;
    }
    if (name === 'dodge') {
      audio.sfx('parry', { pitch: 1.08 });
      audio.comboChime(Math.max(2, streak + 1), { base: 440, vol: 0.16 });
      return;
    }
    if (name === 'gem') {
      audio.sfx('shimmer', { pitch: 1.15 });
    }
    if (name === 'escape') {
      audio.comboChime(Math.max(1, streak), { base: 392, vol: 0.18 });
      if (streak >= 3) audio.fever(true);
    }
    const notes = riff[name] || [bass[turn % bass.length]];
    notes.forEach((freq, i) => {
      audio.tone({ freq, at: i * .067, dur: .22, vol: .22, release: .21, type: 'triangle' });
      audio.tone({ freq: freq * 2, at: i * .067, dur: .075, vol: .07, release: .07 });
    });
  };
}
