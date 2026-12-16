export const LINES = Object.freeze({
  miss: ['the koi took the scenic route.', 'i think the drummer missed his bus.', 'was that thunder or my stomach?', 'the bell is on silent.', 'the fox saw nothing. very professional.'],
  win: ['the whole shrine heard that one.', 'the koi just did a backflip.', 'another verse for the drum solo.', 'i felt that in my headphones.', 'eight of a kind. very organized.'],
  big: ['the neighbors are calling it weather.', 'okay, who gave him a second drumstick?', 'i can see the bass from here.', 'i need a bigger abacus.', 'the forecast says extremely loud.'],
  free: ['no sheet music. just thunder.', 'he’s been waiting all night for that solo.', 'the drums called an encore.', 'the fox is dancing on the roof.', 'i blinked and the whole sky lit up.'],
});

export function say(key, seed) {
  const lines = LINES[key];
  return lines[(seed >>> 0) % lines.length];
}

export function shareText({ day, score, best }) {
  return `THUNDER SCATTER${day ? ' · Daily ' + day : ''} ⚡ ${score.toLocaleString('en-US')} points · Best spin ${best.toLocaleString('en-US')} · AGI Games`;
}
