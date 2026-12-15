// Dream billiards. Each cushion releases the moon's affinity, so a
// double bank can gather three different families in a single stroke.
const edge=1.02;
export function moonrise(S) {
  S.moon={ x:S.W*.5,y:S.H*.77,balls:[],ready:false,aim:null,casts:0,steer:0,wait:.7 };
}

function marble(x,y,angle) {
  return {x,y,vx:Math.cos(angle),vy:Math.sin(angle),banks:2,left:43,kind:null,trail:[]};
}

export function point(S,x,y) {
  const m=S.moon;
  if (S.over || !Number.isFinite(x+y) || (m.balls.length && !m.steer)) return false;
  m.aim={x,y};
  return true;
}

export function shoot(S) {
  const m=S.moon;
  if (S.over || !m.aim) return false;
  const b=m.balls[0] || m, {x,y}=m.aim;
  m.aim=null;
  if (Math.hypot(x-b.x,y-b.y)<.25) return false;
  const a=Math.atan2(y-b.y,x-b.x);
  if(m.balls.length) {
    if (!m.steer) return false;
    m.steer=0;
    b.vx=Math.cos(a); b.vy=Math.sin(a);
    b.kind=null;
    S.out.push({type:'bank',x:b.x,y:b.y});
    return true;
  }
  S.pen.loops=0;
  m.casts++;m.steer=1;
  m.balls=[marble(m.x,m.y,a)];
  if(m.ready) {
    m.ready=false;
    m.balls.push(marble(m.x,m.y,a-.55),marble(m.x,m.y,a+.55));
  }
  return true;
}

function roll(b,S,d) {
  let flip=false;
  for(const [k,v,n] of [['x','vx',S.W],['y','vy',S.H]]) {
    b[k]+=b[v]*d;
    if (b[k]<edge || b[k]>n-edge) {
      const side=b[k]<edge ? edge : n-edge;
      b[k]=2*side-b[k];
      b[v]*=-1;
      flip=true;
    }
  }
  b.left-=d;
  if(flip) {b.banks--;b.kind=null;if(b.banks<0)b.left=0;}
  return flip;
}

export function trajectory(S) {
  const m=S.moon;
  if(!m.aim)return [];
  const base=m.balls[0]||m, a=Math.atan2(m.aim.y-base.y,m.aim.x-base.x);
  const b=marble(base.x,base.y,a);
  b.left=base.left||43;
  b.banks=base.banks??2;
  const path=[{x:b.x,y:b.y}];
  while(b.left>0) if(roll(b,S,.15))path.push({x:b.x,y:b.y});
  path.push({x:b.x,y:b.y});
  return path;
}

function disk(x,y,r) {
  return Array.from({length:14},(_,i)=>({x:x+r*Math.cos(i*Math.PI/7),y:y+r*Math.sin(i*Math.PI/7)}));
}

function collide(S,b,resolve,lights) {
  const c=S.constellation;
  if (c?.nodes.some(n=>!n.lit && Math.hypot(n.u*S.W-b.x,n.v*S.H-b.y)<1.7)) {
    lights(S,disk(b.x,b.y,1.8));
    if(c!==S.constellation)S.moon.ready=true;
  }
  const ready=t=>t.born<=0 && t.age>=.18;
  const first=S.thoughts.find(t=>ready(t) && (!b.kind || b.kind===t.kind) && Math.hypot(t.x-b.x,t.y-b.y)<t.r+.79);
  if(!first)return;
  const group=S.thoughts.filter(t=>ready(t) && t.kind===first.kind && Math.hypot(t.x-first.x,t.y-first.y)<4.4);
  resolve(S,disk(first.x,first.y,2.3),'bank',group);
  b.kind=first.kind;
}

export function rollNight(S,dt,resolve,lights) {
  const m=S.moon;
  for(const b of m.balls) {
    b.trail.push({x:b.x,y:b.y});
    if(b.trail.length>16)b.trail.shift();
    let d=dt*(m.aim ? 5 : 27);
    while(b.left>0 && d>0) {
      const part=Math.min(d,.32);
      d-=part;
      if(roll(b,S,part))S.out.push({type:'bank',x:b.x,y:b.y});
      collide(S,b,resolve,lights);
    }
  }
  if (!m.balls.length)return;
  m.x=m.balls[0].x;m.y=m.balls[0].y;
  m.balls=m.balls.filter(b=>b.left>0);
  if (!m.balls.length && !S.pen.loops) { S.train=0;S.trainT=0; }
}

export function lullaby(S,dt) {
  const m=S.moon;
  m.wait-=dt;
  if(m.wait>0 || m.balls.length)return;
  if(m.aim) {shoot(S);m.wait=.24;return;}
  const t=S.thoughts.find(t=>t.born<=0);
  const lamp=S.constellation?.nodes.find(n=>!n.lit);
  const goal=(!t||m.casts%3===1)&&lamp ? {x:lamp.u*S.W,y:lamp.v*S.H} : t;
  if(goal) {point(S,goal.x,goal.y);m.wait=.36;}
}
