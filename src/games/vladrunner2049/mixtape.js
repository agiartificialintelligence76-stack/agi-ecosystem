// The memory key is an indestructible cassette. Bat it out with Heavy.
// The outbound tape pierces the line, the return eats projectiles and
// offers a short volley window. Hit-stop pauses both sides of the deal.
const SEEK = 950;
const LIFE = 2.35;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lane=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.35);

export function loadTape(s) {
  s.tape={ x:0,y:0,z:0, mode:'held', owner:0, age:0, heat:0, trail:[], hit:[], flash:0,
    shots:0, rallies:0, best:0, broken:0, relay:null, ripples:[], window:0 };
  s.objective='Move right  •  Heavy sends the tape';
}

export function lockdown(s, gate) {
  const t=s.tape;
  const hp=2+Number(s.stage>0)+Number(s.stageWave===3);
  t.relay={x:gate+148,y:560,z:274, hp,max:hp,age:0,flash:0,
    pulse:3.8, period:3.65-.37*s.stage-.2*s.stageWave, origin:gate+148};
  t.ripples=[];
  t.heat=0;
  t.window=0;
  t.mode='held';
  t.trail=[];
  s.objective='K / HEAVY  •  Break the broadcast';
}

function hand(t,p) {
  t.x=p.x-68*p.face;
  t.y=p.y;
  t.z=p.z+119;
}

function shootTape(s,p,emit,rally) {
  const t=s.tape;
  if(rally) {
    t.rallies++;
    t.heat=Math.min(t.heat+1,6);
    t.best=Math.max(t.best,t.heat);
    s.duo=Math.min(100,s.duo+9*s.mods.duo);
    p.invuln=Math.max(p.invuln,.28);
    p.energy=Math.min(p.maxEnergy,p.energy+10);
    s.score+=140*t.heat;
    // A clean return cancels recovery, allowing an immediate counter.
    p.attack=null;
    p.cooldown=0;
    p.attackTime=0;
    p.hurtTime=0;
    p.dodgeCooldown=0;
    p.bufferAction=null;
    p.bufferTime=0;
  } else t.heat=0;
  const relay=t.relay?.hp>0 ? t.relay : null;
  const enemy=s.enemies.filter(e=>!e.dead).sort((a,b)=>lane(p,a)-lane(p,b))[0];
  const end=relay || enemy;
  const face=end ? Math.sign(end.x-p.x)||p.face : p.face;
  t.owner=p.index;
  t.age=0;
  t.hit=[];
  t.flash=.32;
  t.mode='out';
  t.window=0;
  t.shots++;
  t.slam=p.z-p.groundZ>20;
  t.start={x:p.x,y:p.y,z:p.z+100};
  t.end=relay || {x:clamp(enemy ? enemy.x+face*108 : p.x+face*490,
    s.arena.left,s.arena.right),y:enemy?.y??p.y,z:96};
  t.duration=clamp(lane(t.start,t.end)/(SEEK+56*t.heat),.29,.88);
  emit(s,rally?'volley':'throwTape',p,{amount:t.heat});
}

export function heavyImpact(s,p,emit) {
  if(s.tape.mode==='held')shootTape(s,p,emit,false);
}

// Only a fresh press counts. An early normal impact still plays out
// as a standard blow. Both human partners may volley the same return.
export function intercept(s,p,emit) {
  const t=s.tape;
  if(!t.window || p.dead || lane(p,t)>234)return false;
  shootTape(s,p,emit,true);
  return true;
}

function detonate(s,t,hooks) {
  const r=t.relay;
  if(!r||r.hp<=0||t.end!==r)return;
  r.hp=Math.max(0,r.hp-1-Number(t.heat>0));
  r.flash=.35;
  const owner=s.players[t.owner];
  s.score+=250;
  hooks.emit(s,'scratch',r,{amount:r.hp});
  if(r.hp>0)return;
  t.broken++;
  t.ripples=[];
  s.score+=400;
  s.cameraShake=.16;
  s.hitStop=.094;
  s.duo=Math.min(100,s.duo+15);
  s.objective=s.boss&&!s.boss.dead ? 'Defeat '+s.district.bossName : 'Signal cut  •  Clear the street';
  for(const e of s.enemies) {
    if(e.dead)continue;
    hooks.hitEnemy(s,e,owner,{kind:'bass',crush:true,damage:21,stun:.6,launch:315,knockback:112});
  }
}

function broadcast(s,t,dt,hooks) {
  const r=t.relay;
  if(!r)return;
  r.flash=Math.max(0,r.flash-dt);
  if(!r.hp)return;
  r.age+=dt;
  r.x=r.origin+Math.sin(1.9*r.age)*(65+s.stage*24);
  r.y=560+52*Math.sin(r.age*.96);
  r.z=266+23*Math.cos(r.age*2.5);
  r.pulse-=dt;
  if(r.pulse<=0) {
    r.pulse=r.period;
    hooks.emit(s,'subDrop',r);
    for(const direction of [-1,1])t.ripples.push({x:r.x,face:direction,vx:direction*(394+s.stage*34),hit:[]});
  }
  for(const wave of t.ripples) {
    wave.x+=wave.vx*dt;
    for(const p of s.players) {
      if(p.dead||p.z>37||wave.hit.includes(p.id)||Math.abs(p.x-wave.x)>31)continue;
      wave.hit.push(p.id);
      hooks.hitPlayer(s,p,s.difficulty==='story'?4:8,wave);
    }
  }
  t.ripples=t.ripples.filter(w=>w.x>s.arena.left-14&&w.x<s.arena.right+14);
}

function graze(s,t,p,hooks) {
  for(const e of s.enemies) {
    if(e.dead||t.hit.includes(e.id)||Math.abs(e.x-t.x)>46||
      Math.abs(e.y-t.y)>(t.slam?128:65))continue;
    if(hooks.hitEnemy(s,e,p,{damage:12+t.heat*6+(t.slam?8:0),kind:'mixtape',
      crush:t.heat>0||t.slam,stun:.18,knockback:52,launch:t.slam?280:0})) t.hit.push(e.id);
  }
  for(const shot of s.projectiles) {
    if(shot.life<=0||lane(t,shot)>76)continue;
    shot.life=0;
    s.duo=Math.min(100,s.duo+4);
    hooks.emit(s,'echoDeflect',p,{amount:1});
  }
}

export function updateTape(s,dt,hooks) {
  const t=s.tape;
  t.flash=Math.max(0,t.flash-dt);
  t.age+=dt;
  if(s.arena.active)broadcast(s,t,dt,hooks);
  if(s.players[t.owner].dead)t.owner=s.players.find(p=>!p.dead)?.index??0;
  const p=s.players[t.owner];
  if(t.mode==='held') {
    hand(t,p);
    t.trail.length=0;
    return;
  }
  t.trail.unshift({x:t.x,y:t.y-t.z});
  t.trail.length=Math.min(t.trail.length,16);
  if(t.mode==='out') {
    const f=Math.min(1,t.age/t.duration);
    for(const axis of ['x','y','z']) t[axis]=t.start[axis]+(t.end[axis]-t.start[axis])*f;
    t.z+=42*Math.sin(f*Math.PI);
    graze(s,t,p,hooks);
    if(f===1) {
      detonate(s,t,hooks);
      t.mode='back';t.hit=[];t.age=0;
    }
    return;
  }
  const d=lane(t,p);
  if(d<226&&!t.window) {
    t.window=.38;
    hooks.emit(s,'reel',p);
  }
  // Slow to a crawl over the last bit of tape. Closing the distance by
  // dashing in earns a faster return without shortening the rally window.
  const f=Math.min(1,dt*(t.window?478:829)/Math.max(d,1));
  t.x+=(p.x-t.x)*f;
  t.y+=(p.y-t.y)*f;
  t.z+=(p.z+110-t.z)*f;
  graze(s,t,p,hooks);
  if(t.window)t.window=Math.max(0,t.window-dt);
  if((!t.window&&d<226)||t.age>LIFE) {
    t.mode='held';t.heat=0;t.window=0;
  }
}
