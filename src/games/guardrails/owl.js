// Night watch. A pass reaches the whole segment, including fast turns on a
// spiral. A hoot instead reaches ground around a single perch.
export function watch(S) {
  const [x,y] = S.map.def.paths[0][3];
  S.owl = {
    x:x+.5, y:y+.5, flight:null, cd:0, casts:0, caught:0, streak:0, arrivals:0, bright:false,
    chains:0, overcharge:0, overclockT:0, overclocks:0,
  };
}

export function moonlit(S,c) {
  // Only natural arrivals wear a veil. Children and bosses have their own rules.
  c.veil = !c.def.boss && !c.def.child && S.owl.arrivals++ % Math.max(4,8-Math.floor(c.wave/5))===0;
}

export function order(S,x,y) {
  const o=S.owl;
  if (!o || S.over || o.cd>0 || !Number.isFinite(x+y)) return false;
  const a=o.x,b=o.y;
  const hoot=Math.hypot(x-a,y-b)<.8;
  o.flight={a,b,x,y,t:0,hoot,bright:o.bright,hit:new Set()};
  o.casts++;
  o.cd = !S.started ? 0 : hoot ? 3.3 : 2.15;
  o.bright=false;
  S.events.push({type:'swoop',hoot});
  return true;
}

export function predict(o,x,y,c) {
  const vx=x-o.x,vy=y-o.y;
  const k=vx*vx+vy*vy;
  const t=k===0?0:Math.min(1,Math.max(0,((c.x-o.x)*vx+(c.y-o.y)*vy)/k));
  return {t, distance:Math.hypot(c.x-o.x-vx*t,c.y-o.y-vy*t)};
}

export function pass(S,dt,hurt) {
  const o=S.owl;
  o.cd=Math.max(0,o.cd-dt);
  if (o.overclockT > 0) o.overclockT = Math.max(0, o.overclockT - dt);
  const f=o.flight;
  if(!f)return;
  f.t+=dt;
  const q=Math.min(1,f.t/.36);
  o.x=f.a+(f.x-f.a)*q;o.y=f.b+(f.y-f.b)*q;
  if (!f.done) {
    const n=S.creatures.length;
    for(let j=0;j<n;j++) {
      const c=S.creatures[j];
      if (c.dead || c.out || f.hit.has(c.id)) continue;
      const gap=predict({x:f.a,y:f.b},f.x,f.y,c);
      const range=f.hoot ? 2.35*q : (f.bright ? .94 : .52);
      if (gap.distance>range+c.def.r || (!f.hoot && gap.t>q)) continue;
      f.hit.add(c.id);
      if (c.veil) {
        c.veil=false;o.caught++;
        S.events.push({type:'unveil',x:c.x,y:c.y});
      }
      c.revealed=true;
      c.markT=2.4;
      if (f.hoot || f.bright) {
        c.slowT=2.8;c.slowLK=.65;
        c.stunT=c.def.boss ? .15 : .58;
      }
      hurt(c, (f.bright ? 2 : 1) * (f.hoot ? 8 : 19) * (1+Math.max(0,S.wave-1)*.085), 'splash');
    }
    if(q===1) {
      o.streak=f.hit.size ? o.streak+f.hit.size : 0;
      if (o.streak>=5) {
        o.bright=true;o.streak=0;
        S.events.push({type:'moon'});
      }
      if (f.hit.size >= 2) {
        o.chains++;
        // Talon Chain: hitting 2+ enemies in a single flight cuts cooldown and charges Moonlight Overcharge
        const cdTrim = Math.min(1.15, 0.35 + (f.hit.size - 2) * 0.22);
        o.cd = Math.max(0, +(o.cd - cdTrim).toFixed(3));
        if (o.overclockT > 0) {
          o.overclockT = Math.min(10, +(o.overclockT + 1.5).toFixed(3));
        } else {
          const gain = 0.34 + Math.min(0.32, (f.hit.size - 2) * 0.14);
          o.overcharge = Math.min(1, +(o.overcharge + gain).toFixed(3));
        }
        S.events.push({ type: 'talonchain', count: f.hit.size, x: o.x, y: o.y, charge: o.overcharge });
        if (o.overcharge >= 1 && o.overclockT <= 0) {
          o.overcharge = 0;
          o.overclockT = 8.0;
          o.overclocks++;
          S.events.push({ type: 'overclock', x: o.x, y: o.y, dur: 8.0 });
        }
      }
      f.done=true;
    }
  }
  if(f.t>1.1)o.flight=null;
}

export function autoOrder(S) {
  const o=S.owl;
  if(o.cd>0)return;
  let top = 0, target;
  for (const c of S.creatures) {
    if(c.dead||c.out||c.d<2)continue;
    const score=(c.veil?1000:0) + S.creatures.reduce((n,t)=> n+Number(predict(o,c.x,c.y,t).distance<.6),0)*10 + c.d;
    if(score>top){target=c;top=score;}
  }
  if(target)order(S,target.x,target.y);
}
