export const LINES = {
  fish: [
    'fish acquired. green door, please.',
    'they put dinner in a museum. find the exit.',
    'take the fish to the green door before it gets ideas.',
    'our date with the green door starts now.',
  ],
  gem: [
    'a little something for the collar. +350 if we get out.',
    'that matches your eyes. keep it safe till the exit.',
    'the shiny thing counts if we escape. i checked.',
  ],
  wait: [
    'an excellent impression of a statue.',
    'one very strategic blink.',
    'you moved the whole floor by doing nothing.',
  ],
  escape: [
    'the frame was empty when we got here.',
    'they can keep the little plaque.',
    'just two art lovers going for a walk.',
    'one gallery down. paws still immaculate.',
  ],
  caught: [
    'red means stop. even if you have whiskers.',
    'the alarm is a very loud critic.',
    'avoid the red tiles. they switch every step.',
    'even standing still on red sets it off.',
  ],
  timeout: [
    'the sun came up. take a shorter route.',
    'less sightseeing this time.',
    'out of moves. tap hint if you need a paw.',
  ],
  over: [
    'you have the right to remain adorable.',
    'they asked for a paw print. i said no.',
    'we are now part of the permanent collection.',
    'i have shredded the visitor log.',
  ],
  won: [
    'six fish. zero witnesses. one very full cat.',
    'you really understood the still life assignment.',
    'the museum opens in ten minutes. act natural.',
    'all six galleries. i am framing this.',
  ],
  hint: [
    'follow the gold star. no par bonus in this room.',
    'i marked one safe move. the par bonus can wait.',
    'try the star. this room loses its par bonus.',
  ],
};

export function say(key, n) {
  return LINES[key][n % LINES[key].length];
}

export function shareText(run) {
  const mode = run.mode === 'daily' ? 'Daily Run ' + run.day : 'Endless';
  return 'CAT BURGLAR / ' + (run.duo ? 'Inside Job / ' : '') + mode + '\n' + run.score + ' pts  ·  ' + run.cleared +
    ' fish  ·  ' + run.gems + (run.gems === 1 ? ' jewel' : ' jewels') + '  ·  ' + run.perfect + ' at par';
}
