export function commentary(s) {
  if(s.home===6 && s.won) return 'six out, six home. nobody tell the whale we borrowed its parking spot.';
  if(s.mode==='roam') return 'i stopped counting clouds. you kept counting rings.';
  if(s.won && s.hit===36) return 'the sky has thirty-six buttonholes. you threaded every one.';
  if(s.won && !s.home) return 'beautiful landing. the nursery just called about the empty seats.';
  if(s.won) return 'safe at last. now they all want to sit up front.';
  if(s.escorts.length) return 'the little ones are still following you. aim for pink next time.';
  if(s.skips>1) return 'lovely wake. the fish would like their roof back.';
  if(s.miss && s.hit<3) return 'try nudging the wing toward the star. tiny corrections, big dragon.';
  return 'we found the scenic route. the rings were on the other one.';
}

export function shareText(s) {
  const mode=s.mode==='daily'?'Daily Run '+s.day:s.mode==='roam'?'Free Flight':'Rally';
  const address='https://agi1.app/games/skybreak'+(s.mode==='daily'?'?daily':'');
  return ['SKYBREAK / Tailwind / '+mode,s.score.toLocaleString('en-US')+' points',
    s.home+' home, '+s.hit+' rings, '+s.best+' in a row',address].join('\n');
}
