// Five glass notes and a little filtered water. The kit owns the mixer.
const scale = [293.66, 330, 392, 440, 493.88, 587.33, 659.26, 783.99];

export function createSound(audio) {
  const chime = (freq, at, volume = .105) => {
    audio.tone({ freq, at, dur: .56, vol: volume, release: .54 });
    audio.tone({ freq: freq * 2.015, at, dur: .15, vol: volume * .28, release: .14 });
  };
  return {
    start() {
      if (!audio.settings.sound) return;
      [0, 2, 4, 5].forEach((n, i) => chime(scale[n], i * .072));
    },
    move(wide) {
      if (!audio.settings.sound) return;
      audio.noise({ type: 'bandpass', filter: wide ? 850 : 2200, slideFilter: wide ? 2900 : 650, dur: .24, vol: .07 });
      audio.tone({ freq: wide ? 220 : 330, slide: wide ? 330 : 220, dur: .15, vol: .05 });
    },
    event(e, run) {
      if (!audio.settings.sound) return;
      if (e.hit) {
        audio.noise({ type: 'lowpass', filter: 1490, slideFilter: 190, dur: .32, vol: .25 });
        audio.tone({ type: 'triangle', freq: 150, slide: 66, dur: .28, vol: .18 });
      } else if (e.caught) {
        const index = e.row.gold ? 5 : (run.streak - 1) % 6;
        chime(scale[index], 0);
        chime(scale[index + 2], .062);
        if (e.row.gold) chime(scale[5] * 2, .128, .075);
      } else if (!e.row.gold) chime(220, 0, .06);
      if (run.over) {
        (run.won ? [2, 4, 5, 7] : [3, 2, 0]).forEach((n, i) => chime(scale[n], .2 + i * .15));
      }
    },
  };
}
