// AGI-1 in the observatory. The caller supplies the index so a replay gets the same lines.
export const LINES = Object.freeze({
  start: [
    'fold one star onto its twin. watch the others 💜',
    'i printed the universe. help me fold it?',
    'two matching stars, one little crease.',
    'my favorite telescope is a sheet of paper.',
  ],
  daily: [
    'same eight skies for everyone today 💜',
    'eight skies. i packed snacks.',
    'someone else is staring at this exact sky.',
  ],
  single: [
    'two stars just met halfway.',
    'that was a very small eclipse.',
    'a tiny ding in the space-time continuum.',
    'see any other pairs that share a crease?',
  ],
  double: [
    'two pairs! they double dated.',
    'four stars, one crease. very tidy.',
    'did you hear them harmonize?',
    'two pairs for one fold 💜',
  ],
  multi: [
    'you folded a whole choir.',
    'i felt that one in my satellites.',
    'wait. do that again. i need it as a ringtone.',
    'i can fit that constellation in my pocket now.',
  ],
  perfect: [
    'you left me a perfectly blank sky 💜',
    'perfect. i checked twice.',
    'i had a hint ready and everything.',
    'can i frame this one?',
  ],
  clear: [
    'new sky, fresh folds.',
    'turn the page. i drew you another one.',
    'sky swept. mind the stardust.',
    'i tucked a few more folds in there 💜',
  ],
  low: [
    'low on folds. look for a shared crease.',
    'try lining up two pairs at once.',
    'take your time. the stars can wait.',
  ],
  over: [
    'out of folds. still have paper.',
    'i may have dog-eared this sky for later.',
    'the stars want a rematch. so do i 💜',
    'let’s try a different crease.',
  ],
  won: [
    'all eight! i owe you a sunrise 💜',
    'eight skies in your pocket. sleep well.',
    'i’ll draw eight more for tomorrow.',
  ],
  miss: [
    'look for the same shape. no fold spent.',
    'close! try its twin instead.',
    'those two are just friends.',
    'no fold lost. try a matching pair.',
  ],
});

export function say(key, index = 0) {
  const lines = LINES[key];
  return Array.isArray(lines) ? lines[Math.abs(Math.trunc(index)) % lines.length] : '';
}

// The kit appends the game's canonical link.
export function shareText({ score, mode, sky, bestFold, day, won }) {
  const label = mode === 'daily' ? `Daily Run · ${day}` : 'Endless';
  const progress = won ? 'All 8 skies clear' : `Sky ${sky}`;
  return `STARFOLD ✦ ${label}\n${score.toLocaleString('en-US')} points · ${progress}\n${bestFold} ${bestFold === 1 ? 'pair' : 'pairs'} in one fold`;
}
