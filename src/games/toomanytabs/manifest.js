// Deal three distinct destinations per parcel along a known legal
// topological order. The player is free to borrow from future parcels.
export const EXPRESS_STREAK_NEED = 3;

export function dispatch(S, allKinds) {
  const kinds = S.rnd.shuffle(allKinds.map((k,i)=>i)).slice(0, S.params.kinds);
  S.mail = {
    jobs: [],
    perfect: 0,
    expressStreak: 0,
    bestExpress: 0,
    fever: false,
    feverCount: 0,
    cleanPick: true,
  };
  for (let i=0;i<S.solution.length;i+=3) {
    const job=S.rnd.shuffle(kinds.slice()).slice(0,3);
    S.mail.jobs.push(job);
    for(let n=0;n<3;n++) S.tiles[S.solution[i+n]-1].kind=job[n];
  }
  return S;
}

export function pigeonholes(S) {
  const order=S.mail.jobs[S.closed] || [];
  const slots=order.map(kind => S.tray.find(id => S.tiles[id-1].kind===kind));
  const overflow=S.tray.filter(id=>!slots.includes(id));
  return {order,slots,overflow,all:[...slots,...overflow]};
}

export function breakExpress(S) {
  if (!S?.mail) return false;
  const had = S.mail.expressStreak > 0 || S.mail.fever;
  S.mail.expressStreak = 0;
  S.mail.fever = false;
  S.mail.cleanPick = false;
  return had;
}
