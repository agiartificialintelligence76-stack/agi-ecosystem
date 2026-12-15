export const LINES = {
  caught: [
    'signed for by a small moon.',
    'left it under the welcome asteroid.',
    'tracking says delivered. i saw it too.',
    'the mailbox just waved.',
    'a little dent adds character.',
    'gravity makes an excellent doorman.',
  ],
  perfect: [
    'right through the ribbon!',
    'that bow is still tied. how?',
    'you could thread a comet.',
    'i heard a tiny golden ding.',
    'the cat gets a gold star.',
    'please sign here with a paw print.',
  ],
  early: [
    'a little early. hold longer next time.',
    'early launch! wait for the mint stripe.',
    'too soon. wait for the mint stripe.',
  ],
  late: [
    'a little late. let go sooner on mint.',
    'past the stripe. release a touch sooner.',
    'late launch! try the start of the mint arc.',
  ],
  refund: [
    'three gold in a row. have a stamp!',
    'i found a spare stamp in my helmet.',
    'a little extra postage for the road.',
  ],
  won: [
    'all twelve! i am framing the receipt.',
    'the galaxy can sleep now.',
    'a whole constellation of happy mailboxes.',
    'twelve stops. one very sleepy cat.',
    'the last box was full of stars.',
  ],
  over: [
    'we ran out of stamps before we ran out of sky.',
    'i saved a box for the cat.',
    'one more lap around the neighborhood?',
    'the post office is closed for a nap.',
    'i am putting you on a commemorative stamp.',
    'the cat insists on a second shift.',
  ],
};

export function say(key, n) {
  return LINES[key][n % LINES[key].length];
}

export function shareText(run) {
  const mode = run.mode === 'daily' ? 'Daily Run ' + run.day : 'Endless';
  return 'SKYHOOK · ' + mode + '\n' + run.score + ' pts · ' + run.delivered +
    ' delivered · ' + run.perfect + ' gold · ' + run.bestChain + ' best chain';
}
