// Koinobori. A second, seeded course in the air. The two courses share
// the rider, gravity, power-ups and camera but never consume each other's RNG.
export function makeKoi(seed=1) {
  return {
    seed:seed>>>0, number:0, next:635, sky:[], held:0, spread:0, flying:false,
    fuel:1, blast:0, burst:0, count:0, chain:0, best:0, tides:0, hit:0,
  };
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function rand(k) {
  k.seed=(Math.imul(k.seed,1664525)+1013904223)>>>0;
  return k.seed/4294967296;
}
const shoals=[
  [320,388,435,321,262], [279,341,451,421,299], [406,313,235,342,452],
  [452,343,277,301,408], [378,457,386,252,336]
];
function stream(st) {
  const k=st.koi;
  while(k.next<st.x+2350&&k.next<st.finishX-190) {
    const i=k.number%5;
    if(i===0)k.school=k.number?Math.floor(rand(k)*shoals.length):0;
    const h=shoals[k.school][i];
    const x=k.next;
    k.sky.push({x,h,id:k.number});
    // Pufferfish patrol the opposite bank. Ground play always remains viable.
    if(k.number>=3 && (i===1||i===3||st.x>12000&&i===4)) {
      k.sky.push({x,h:h>350?235:463,id:k.number,puffer:true});
    }
    k.next+=i===4?656:356+rand(k)*112;
    k.number++;
  }
  if(k.sky[0]?.x<st.x-290)k.sky=k.sky.filter(item=>item.x>st.x-290);
}

function dive(k,p) {
  k.flying=false;
  k.held=0;
  k.blast=.4;
  p.dive=true;
  p.vy=1460;
}

export function kiteStep(st,dt,input,ground,events) {
  const k=st.koi,p=st.P;
  for(const prop of ['blast','burst','hit']) k[prop]=Math.max(0,k[prop]-dt);
  stream(st);
  k.held=input.jh?k.held+dt:0;
  const live=st.phase==='run'&&!p.fly;
  if(p.ground||p.fly||!live||p.rescue>0) {
    k.flying=false;
    if(p.ground) k.fuel=Math.min(1,k.fuel+(k.blast ? .85 : .49)*dt);
  } else if(!p.dive) {
    if(k.flying&&input.dp) {
      dive(k,p);
      events('plunge');
    } else if(k.fuel>0 && k.held>=.17 && !k.flying) {
      k.flying=true;
      p.buf=0;
      p.flip=0;
      p.jumps=2;
      events('unfurl');
    }
  } else k.flying=false;
  if(k.flying) {
    if(k.burst<=0)k.fuel=Math.max(0,k.fuel-dt*(input.jh ? .39 : .225));
    if(k.fuel<=0)k.flying=false;
    p.buf=0;
  }
  k.spread+=((k.flying?1:0)-k.spread)*Math.min(1,dt*11);
  if(!live)return;
  const h=ground-p.y+69;
  for(const item of k.sky) {
    if(item.used)continue;
    const dx=item.x-st.x-32;
    if(dx>158)break;
    const dy=h-item.h;
    if(item.puffer) {
      if(Math.abs(dx)>81||Math.abs(dy)>63||!k.flying)continue;
      item.used=true;
      if(k.burst||p.inv||st.pw.zoomies||st.pw.shield) {
        events('pop',item);
        continue;
      }
      // A puncture is a forced dive. Save the rider through the landing.
      k.fuel=Math.max(.18,k.fuel-.35);
      k.chain=0;
      k.hit=.6;
      dive(k,p);
      events('prick',item);
    } else if(dx < -107) {
      item.used=true;k.chain=0;
    } else if(!p.ground && Math.abs(dx)<100 && Math.abs(dy)<(k.burst?123:78)) {
      item.used=true;
      k.count++;
      k.chain++;
      k.best=Math.max(k.best,k.chain);
      k.fuel=Math.min(1,k.fuel+.265);
      if(k.chain%3===0) {
        k.tides++;
        k.burst=1.72;
        k.fuel=1;
        events('tide',item);
      } else events('bell',item);
    }
  }
}

// Take over vertical acceleration while the sail is open. Releasing jump
// glides, holding it lifts. A soft ceiling keeps the route in view.
export function kiteGravity(st,dt,input,ground,g) {
  if(!st.koi.flying)return g;
  const p=st.P;
  const want=input.jh ? -Math.min(425,Math.max(-150,(p.y-ground+386)*9)) : 261;
  return (want-p.vy)*Math.min(10,1/Math.max(dt,.001));
}

export function koiPilot(st,ground) {
  const k=st.koi,p=st.P;
  const next=k.sky.find(o=>!o.puffer&&!o.used&&o.x>=st.x-24);
  const jh=p.ground||!k.flying||!!next && next.h>ground-p.y+65-p.vy*.085;
  const gap=k.sky.find(o=>!o.puffer && !o.used && o.x>st.x+100);
  const target=gap?gap.x-st.x:0;
  const dp=!!(k.flying&&k.chain>0&&k.chain%5===0&&target>646&&st.x>2000&&k.burst);
  return {jp:p.ground,jh:jh&&!dp,dp,dh:dp};
}

export function koiStats(k) {
  return '<span>Cat bells</span><b>'+k.count+'</b><span>High tides</span><b>'+k.tides+'</b>';
}
