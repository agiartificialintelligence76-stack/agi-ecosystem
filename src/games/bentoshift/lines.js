export const LINES = {
  start: ['tap a plate matching a big dish. little dish next!'],
  hit: ['nice catch, chef.', 'i saw that little wrist flick.', 'rice and shine.', 'good chopstick form.', 'no crumbs detected.'],
  full: ['another clean tray!', 'five stars from the tiny bear.', 'they’re already asking for seconds.', 'a happy tummy just left tiny footprints.'],
  double: ['one plate, two very happy faces.', 'a double date at the counter.', 'we just invented shared lunch.', 'two birds, one rice ball.'],
  triple: ['three of a kind! have a heart 💜', 'the whole counter agreed on lunch!', 'three seats. one very smug chef.', 'triple! my apron just got fancier.'],
  miss: ['big dish first, chef.', 'wrong table. there goes a second.', 'the little dish can wait.', 'i’ll eat that one. try again.'],
  lost: ['we lost a regular. mind the timer.', 'a triple can earn a heart back.', 'check the short bars first.', 'hungry people move fast.'],
  over: ['i kept the last dumpling for you.', 'tomorrow we open a little earlier.', 'save me the stool by the window.', 'i think we earned a snack break.'],
  won: ['the whole minute! i’m framing your apron.', 'closing time. snacks are on me.', 'we made it through lunch 💜'],
};

export function say(event, index = 0) {
  const lines = LINES[event];
  return lines[index % lines.length];
}

export function shareText(run) {
  if (run.domino) return 'BENTO SHIFT · Sushi Dominoes ' + run.day + '\n' + run.score + ' points · ' + run.served + ' bentos · ' + run.triples + ' full tables';
  const shift = run.mode === 'daily' ? 'Daily Run · ' + run.day : 'Endless';
  return 'BENTO SHIFT 🍱 ' + shift + '\n' + run.score.toLocaleString('en-US') +
    ' points · ' + run.served + ' bentos\n' + run.triples + ' triple serves · ' + run.bestStreak + ' in a row';
}
