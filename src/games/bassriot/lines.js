export const LINES = Object.freeze({
  down: [
    'i put your last punch on a loop. turns out you hit the snare.',
    'they asked for a dance break. you took it literally.',
    'somebody get that rabbit a juice box.',
    'our little rooftop gig got a noise complaint from the moon.',
    'i saved you a spot by the speakers.',
    'new rule. no stage dives without a crowd.',
    'there are footprints on the turntable again.',
    'i counted us in. the floor counted us out.',
  ],
  combo: [
    'that kick was in key. how did you do that?',
    'i was filming the whole thing. in selfie mode.',
    'did you just moonwalk out of an argument?',
    'the replay needs its own encore.',
    'your gloves are a percussion section.',
    'i lost count. the bass player did too.',
    'the front row just switched sides.',
    'save some rhythm for the rest of us.',
  ],
  boss: [
    'the big one brought his own speakers.',
    'you made a whole television see stars.',
    'i think the headliner wants a rematch.',
    'his crown is still spinning.',
    'we may have to reinforce the roof.',
    'the sound crew would like their speakers back.',
    'and that is how you change the channel.',
    'i came for the set. stayed for the footwork.',
  ],
  daily: [
    'same roof tomorrow? i packed snacks.',
    'i wrote that one on the back of the set list.',
    'the moon saw it. the moon is impressed.',
    'i think we scared the sunrise away.',
    'the city gets a new dance at midnight.',
    'your ears kept better time than my metronome.',
    'same beat for everyone. those moves were yours.',
    'you just put today on the highlight reel.',
  ],
});

export function say(key, seed) {
  const lines = LINES[key];
  return lines[(seed >>> 0) % lines.length];
}

export function shareText({ day, score, wave, bestCombo }) {
  return `BASS RIOT${day ? ' · Daily ' + day : ''} · ${score.toLocaleString('en-US')} points · Wave ${wave} · ${bestCombo} hit combo · AGI Games`;
}
