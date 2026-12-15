export const LINES = Object.freeze({
  splash: [
    'two koi, one thumb. no pressure.',
    'i packed the river with pearls.',
    'the pond has a fast lane now.',
    'this is how i clear my cache.',
    'swimming lessons are going well.',
    'i trained on a lot of streams.',
  ],
  combo: [
    'you two finish each other’s ripples.',
    'save a pearl for me?',
    'my little synchronized swimmers.',
    'two tails. one very good idea.',
    'you’re fluent in current events.',
    'i could watch those fins all day.',
    'oh, that was beautifully timed.',
    'a perfect pair of pearl divers.',
  ],
  sun: [
    'you caught a tiny sunrise.',
    'the river just winked at you.',
    'i hid that one between the beats.',
    'keeping that glow for a rainy day.',
    'a little daylight for the twins.',
    'even the sun came for a swim.',
  ],
  heal: [
    'five suns and a second wind.',
    'warm water works wonders.',
    'one heart, freshly polished.',
  ],
  hit: [
    'the rocks are terrible at moving.',
    'hey, that pebble came out of nowhere.',
    'i’ll have a word with the geology.',
    'less stone, more flow.',
    'we can still swim this off.',
  ],
  over: [
    'well, that went swimmingly. mostly.',
    'one more run before the tide turns?',
    'i think the rocks were camping.',
    'i’ll put the kettle on. rematch?',
    'you left a very pretty wake.',
  ],
  won: [
    'forty gates. two happy tails. 💜',
    'we reached the source of the river.',
    'the twins are asking for a victory lap.',
    'you made a river feel like a duet.',
  ],
});

export function say(key, index = 0) {
  const group = LINES[key];
  return group[Math.abs(index | 0) % group.length];
}

export function shareText(run) {
  const name = run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless';
  if (run.duet) return 'TWIN TIDE · Koi Waltz · ' + name + '\n' + run.score + ' points · ' + run.pairs + ' pairs · ' + run.best + ' in a row';
  return 'TWIN TIDE 〰 ' + name + '\n' + run.score.toLocaleString('en-US') +
    ' points · ' + run.gates + ' gates\n' + run.best + ' in a row · ' + run.suns + ' sun pairs';
}
