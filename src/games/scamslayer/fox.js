import { bladeDown, bladeMove, bladeUp } from './engine.js';
export function summon(w) {
  w.fox = { x:w.W*.5, y:w.H*.71, side:1, focus:1, spirit:0, route:[], queue:[],
    aim:null, tail:[], cursor:{show:false,x:w.W*.5,y:w.H*.45}, think:0 };
}
const edible = o => o.role === 'scam' || o.role === 'power';
const dist = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
export function mark(w,id,x,y,end=false) {
  const f=w.fox;
  if (w.over || f.aim !== null && id !== f.aim) return;
  f.aim=id;
  const p={x,y}, last=f.route.at(-1);
  const target=w.objs.filter(o => !o.dead && edible(o) && dist(p,o)<o.r*1.24)
    .sort((a,b)=>dist(p,a)-dist(p,b))[0];
  // Pins follow the sticker during the dash. Empty waypoints can steer around a hazard.
  if (target && !f.route.some(q=>q.target===target)) {
    f.route.push({x,y,target});
  } else if (!last || !target && dist(last,p)>(end?12:60)) f.route.push(p);
}
export function dash(w) {
  const f=w.fox;
  if (!f.route.length || w.over) return;
  if (!f.queue.length) f.start=w.stats.slain;
  f.queue.push(...f.route.slice(0,50-f.queue.length));
  f.aim=null; f.route.length=0;
}
export function hunt(w) {
  const f=w.fox;
  if (w.clock<f.think || f.queue.length) return;
  const targets=w.objs.filter(o=>edible(o)&&!o.dead&&o.y < w.H*.79&&o.x>0&&o.x<w.W);
  if (!targets.length) return;
  if (!f.aim) f.wait=w.clock+.23;
  for(const t of targets) mark(w,'fox',t.x,t.y);
  if(w.clock>=f.wait) { dash(w); f.think=w.clock+.18; }
}
export function stalk(w,dt) {
  const f=w.fox;
  f.spirit=Math.max(0,f.spirit-dt);
  f.focus=Math.max(0,Math.min(1,f.focus+dt*(f.aim!==null?-.68:.54)));
  for(const p of f.tail) p.t-=dt;
  f.tail=f.tail.filter(p=>p.t>0);
  if (!f.queue.length || w.hitstop || w.over) return;
  if (!w.blades.has('fox')) bladeDown(w,'fox',f.x,f.y,w.clock*1000);
  let budget=dt*Math.max(3600,w.W*3.3);
  while(budget>0 && f.queue.length && !w.over) {
    const pin=f.queue[0], p=pin.target && !pin.target.dead ? pin.target : pin;
    const x=Math.min(w.W,Math.max(0,p.x)), y=Math.min(w.H,Math.max(0,p.y));
    const d=Math.hypot(x-f.x,y-f.y);
    f.tail.push({x:f.x,y:f.y,t:.16});
    if (Math.abs(x-f.x)>1) f.side=Math.sign(x-f.x);
    const a=Math.min(1,budget/Math.max(d,.00001));
    f.x+=(x-f.x)*a; f.y+=(y-f.y)*a;
    bladeMove(w,'fox',f.x,f.y,(w.clock+dt)*1000);
    budget-=d;
    if (a===1) f.queue.shift();
  }
  if (!f.queue.length) {
    bladeUp(w,'fox');
    if (!w.over && w.stats.slain-f.start>=3) {
      f.spirit=4; w.power.double=Math.max(w.power.double,4); w.festivals++;
      w.events.push({type:'foxfire'});
    }
  }
}
