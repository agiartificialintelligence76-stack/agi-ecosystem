// Cages are chosen from the stage's existing reachable cells, with a preference
// for ordinary blocks so special blocks keep their own telegraphs.
export function cages(s) {
  const f=s.flock={ full:true, selected:0, jets:[], rescued:0 };
  if(s.boss) return f;
  const required=s.bricks.filter(k=>k.required);
  const plain=required.filter(k=>k.kind==='normal');
  const count=Math.min(required.length,3+Math.min(4,s.world-1));
  const pool=plain.length>=count ? plain : required;
  const goals=new Set();
  for(let i=0; i<count; i++){
    const at=Math.floor((i+.5)*pool.length/count);
    pool[at].captive=i+1;
    goals.add(pool[at]);
  }
  for(const k of required) k.required=goals.has(k);
  s.total=s.required=goals.size;
  return f;
}
function available(s){return s.bricks.filter(b=>b.alive&&b.captive);}
export function aim(s,x,y){
  const list=available(s);
  const dist=k=>Math.hypot(x-k.x-k.w/2,y-k.y-k.h/2);
  list.sort((a,b)=>dist(a)-dist(b));
  if(list.length) s.flock.selected=list[0].captive;
}
export function selectNext(s,dir){
  const list=available(s);
  if(!list.length) return;
  const i=list.indexOf(target(s));
  s.flock.selected=list[(i+dir+list.length)%list.length].captive;
}
export function target(s){
  const list=available(s);
  return list.find(k=>k.captive===s.flock.selected) || list.at(-1);
}
export function slingshot(s){
  const f=s.flock, b=s.balls.find(b=>!b.stuck);
  const goal=target(s);
  if(!f.full || !b || (!goal&&!s.boss)) return;
  const dx=(goal ? goal.x+goal.w/2 : s.boss.x)-b.x;
  const dy=(goal ? goal.y+goal.h/2 : s.boss.y)-b.y;
  const distance=Math.hypot(dx,dy);
  if(distance<1) return;
  const v=Math.max(630,Math.hypot(b.vx,b.vy));
  b.vx=v*dx/distance; b.vy=v*dy/distance;
  // Pierces the first few layers. Reflects from walls and locked gates as usual.
  s.fx.fire=Math.max(s.fx.fire,.1+distance/(s.baseSpeed+65));
  f.full=false;
  s.events.push({type:'dash',x:b.x,y:b.y});
}
