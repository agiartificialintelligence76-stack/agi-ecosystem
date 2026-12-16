export const LINES = Object.freeze({
  miss: ['the king folded his laundry.', 'i think the drummer missed his bus.', 'was that thunder or my stomach?', 'the jack left early.', 'the queen took the last train.'],
  win: ['the whole shrine heard that one.', 'an ace up both sleeves.', 'another verse for the drum solo.', 'i felt that in my headphones.', 'the king just asked for a replay.'],
  big: ['the neighbors are calling it weather.', 'okay, who gave him a second drumstick?', 'i can see the bass from here.', 'i need a bigger abacus.', 'the forecast says extremely loud.'],
  free: ['no sheet music. just thunder.', "he's been waiting all night for that solo.", 'the drums called an encore.', 'even the joker took a bow.', 'i blinked and the whole sky lit up.'],
});

export function say(key, seed) {
  const lines = LINES[key];
  return lines[(seed >>> 0) % lines.length];
}

export function shareText({ day, score, best }) {
  return `THUNDER SCATTER${day ? ' · Daily ' + day : ''} ⚡ ${score.toLocaleString('en-US')} points · Best spin ${best.toLocaleString('en-US')} · AGI Games`;
}
