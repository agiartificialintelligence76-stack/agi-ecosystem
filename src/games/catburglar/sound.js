// A walking bass line that only advances when you do.
const bass = [110, 131, 147, 156, 165, 196, 165, 123];
const riff = {
  start: [220, 261, 330, 311], fish: [330, 493, 659], gem: [587, 880, 1175],
  leap: [220, 440, 740], escape: [220, 330, 440, 523, 659, 880], wait: [196, 147], hint: [493, 587],
};

export function createSound(audio) {
  return (name, turn = 0) => {
    if (!audio.settings.sound) return;
    if (name === 'caught' || name === 'timeout') {
      audio.tone({ type: 'triangle', freq: 410, slide: 790, dur: .08, vol: .19 });
      audio.tone({ type: 'triangle', freq: 770, slide: 196, at: .07, dur: .28, vol: .2 });
      return;
    }
    const notes = riff[name] || [bass[turn % bass.length]];
    notes.forEach((freq, i) => {
      audio.tone({ freq, at: i * .067, dur: .22, vol: .22, release: .21, type: 'triangle' });
      audio.tone({ freq: freq * 2, at: i * .067, dur: .075, vol: .07, release: .07 });
    });
  };
}
