import { W, H, OPP } from './mazes.js';

export const STEAM = Object.freeze({
  perStation: 0.55,
  perBit: 0.015,
  bulletDur: 4.5,
  wakeLife: 3.0,
  wakeRadius: 0.9,
  slowRadius: 1.85,
  stunDur: 1.4,
  deliveryMult: 2,
  bonusPts: 350,
  stunPts: 150,
});

export function stationSet(S,start){
  const stops=[];
  for(const [x,y] of [[2,2],[W-3,2],[W-3,H-3],[2,H-3]]){
    let best=Infinity, at;
    for(let i=0; i<S.bits.length; i++){
      if(!S.bits[i]) continue;
      const d=(i%W-x)**2+(Math.floor(i/W)-y)**2;
      if(d<best){best=d;at=i;}
    }
    stops.push({x:at%W,y:Math.floor(at/W),served:false});
  }
  return {stops,done:0,cars:0,units:0,rush:0,demoAt:2.8,
    steam:0,bullet:0,bulletCount:0,stuns:0,wake:[],lastWakeX:start.x,lastWakeY:start.y,
    history:[{x:start.x,y:start.y,dir:3}]};
}
export function whistle(S) {
  const f=S.express;
  if(!f || f.rush || !f.cars || S.phase!=='play') return false;
  f.cars--;
  if (f.steam >= 1) {
    f.steam = 0;
    f.bullet = STEAM.bulletDur;
    f.rush = 2.4;
    f.bulletCount++;
    f.lastWakeX = S.player.x;
    f.lastWakeY = S.player.y;
    S.score += STEAM.bonusPts;
    S.events.push({ type: 'bullet', x: S.player.x, y: S.player.y, pts: STEAM.bonusPts, count: f.bulletCount });
  } else {
    f.rush=1.25;
    S.events.push({type:'whistle',x:S.player.x,y:S.player.y});
  }
  return true;
}
export function railStep(S,dt){
  const p=S.player, f=S.express, h=f.history[0];
  f.rush=Math.max(0,f.rush-dt);
  if (f.bullet > 0) {
    f.bullet = Math.max(0, f.bullet - dt);
    if (f.bullet === 0) S.events.push({ type: 'bulletEnd' });
  }
  // Sample distance, not time. Cars stay coupled when the driver stops at a wall.
  if(Math.hypot(p.x-h.x,p.y-h.y)>=.16){
    f.history.unshift({x:p.x,y:p.y,dir:p.dir});
    if(f.history.length>40) f.history.pop();
  }
  // Lay down electrified neon rail wake behind the train during Bullet Express
  if (f.bullet > 0) {
    const tail = f.history[Math.min(f.history.length - 1, Math.max(1, f.cars * 4))] || p;
    if (Math.hypot(tail.x - f.lastWakeX, tail.y - f.lastWakeY) >= 0.42) {
      f.lastWakeX = tail.x;
      f.lastWakeY = tail.y;
      f.wake.push({ x: tail.x, y: tail.y, life: STEAM.wakeLife, max: STEAM.wakeLife });
      if (f.wake.length > 36) f.wake.shift();
    }
  }
  // Decay electric rail wake and shock/slow pursuing gremlins
  for (let i = f.wake.length - 1; i >= 0; i--) {
    f.wake[i].life -= dt;
    if (f.wake[i].life <= 0) f.wake.splice(i, 1);
  }
  for (const g of S.gremlins) {
    g.wakeSlowed = false;
    if (g.state !== 'roam' || g.scrambled || !f.wake.length) continue;
    for (let i = f.wake.length - 1; i >= 0; i--) {
      const w = f.wake[i];
      let dx = Math.abs(g.x - w.x);
      if (dx > W / 2) dx = W - dx;
      const d = Math.hypot(dx, g.y - w.y);
      if (d <= STEAM.wakeRadius) {
        g.state = 'stun';
        g.t = STEAM.stunDur;
        g.dir = OPP[g.dir];
        f.stuns++;
        S.score += STEAM.stunPts;
        f.wake.splice(i, 1);
        S.events.push({ type: 'wakeStun', kind: g.kind, x: g.x, y: g.y, pts: STEAM.stunPts, stuns: f.stuns });
        break;
      } else if (d <= STEAM.slowRadius) {
        g.wakeSlowed = true;
      }
    }
  }
  for(const st of f.stops){
    if(st.served || f.cars<2 || Math.round(p.x)!==st.x || Math.round(p.y)!==st.y) continue;
    const bullet = f.bullet > 0;
    const pts=(300+100*f.cars) * (bullet ? STEAM.deliveryMult : 1);
    S.score+=pts; f.cars-=2; st.served=true; f.done++;
    p.inv=Math.max(p.inv,1);
    const wasReady = f.steam >= 1;
    if (f.bullet > 0) {
      f.bullet = Math.min(STEAM.bulletDur, f.bullet + 1.5);
    } else {
      f.steam = Math.min(1, f.steam + STEAM.perStation);
    }
    S.events.push({type:'station',x:st.x,y:st.y,pts,bullet,steam:f.steam});
    if (!wasReady && f.steam >= 1) S.events.push({ type: 'steamReady', x: st.x, y: st.y });
  }
  if(S.bitsLeft<16){
    const airborne=new Set(S.flying.map(b=>b.ty*W+b.tx));
    for(let i=0; i<S.bits.length;i++){
      if(!S.maze.bits[i] || S.bits[i] || airborne.has(i))continue;
      if(Math.hypot((i%W)-p.x,Math.floor(i/W)-p.y)<5)continue;
      S.bits[i]=1; S.bitsLeft++;
    }
  }
}
