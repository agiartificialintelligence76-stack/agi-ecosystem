export const LINES = {
  turn: [
    'the pink ones need a little sun.',
    'the moths and i have a theory.',
    'follow the light. i packed snacks.',
    'try tracing backward from a bud.',
    'this counts as gardening.',
    'one sun. several very picky tenants.',
    'i believe in your green thumbs.',
    'the light goes right through petals.',
  ],
  bloom: [
    'a tiny sunrise, just for us.',
    'you got a standing ovation from a fern.',
    'we have achieved petal.',
    'behold. a bouquet with a power source.',
    'even the shy one opened!',
    'i heard that one yawn.',
    'good morning, sleepyheads.',
    'a new personal best for the compost.',
    'look at those little solar panels go.',
    'midnight looks good in pink.',
  ],
  dark: [
    'that mirror is in shadow. lead the beam to it.',
    'no sun here yet. try turning a lit mirror.',
    'saving that angle for later. it needs a beam.',
  ],
  hint: [
    'i nudged one. your turn.',
    'a tiny favor from the night shift.',
    'this mirror needed a pep talk.',
    'we make a decent pair of gardeners.',
    'there. one turn closer.',
    'i consulted the bees.',
  ],
  finish: [
    'ten gardens awake. i should get some sleep.',
    'i took a cutting. for my desktop.',
    'you just gave midnight a day job.',
    'the moon asked for your autograph.',
    'the bees are going to be so confused.',
    'i think we just invented indoor dawn.',
    'you made the stars look down for once.',
    'those flowers will tell their grandseeds.',
  ],
};

export function say(key, index) {
  const pool = LINES[key];
  return pool[index % pool.length];
}
