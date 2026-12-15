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
  miss: [
    'that one is taking the scenic route.',
    'the void gets mail too.',
    'a slight detour of several light years.',
    'next orbit is free. take your time.',
    'the mint stripe is your launch pad.',
    'return to sender. that means us.',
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
