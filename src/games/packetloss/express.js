import { W,H } from './mazes.js';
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
    history:[{x:start.x,y:start.y,dir:3}]};
}
export function whistle(S) {
  const f=S.express;
  if(!f || f.rush || !f.cars || S.phase!=='play') return false;
  f.cars--; f.rush=1.25;
  S.events.push({type:'whistle',x:S.player.x,y:S.player.y});
  return true;
}
export function railStep(S,dt){
  const p=S.player, f=S.express, h=f.history[0];
  f.rush=Math.max(0,f.rush-dt);
  // Sample distance, not time. Cars stay coupled when the driver stops at a wall.
  if(Math.hypot(p.x-h.x,p.y-h.y)>=.16){
    f.history.unshift({x:p.x,y:p.y,dir:p.dir});
    if(f.history.length>40) f.history.pop();
  }
  for(const st of f.stops){
    if(st.served || f.cars<2 || Math.round(p.x)!==st.x || Math.round(p.y)!==st.y) continue;
    const pts=300+100*f.cars;
    S.score+=pts; f.cars-=2; st.served=true; f.done++;
    p.inv=Math.max(p.inv,1);
    S.events.push({type:'station',x:st.x,y:st.y,pts});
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
