// Silk can steal anything inside a loop, even before the aperture grows.
const tau = Math.PI * 2;
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const pos = ({x,y}) => ({x,y});
export function spin(S) {
  S.silk = {
    trail:[pos(S.me)], radius: 5, loops:0, gems:0, burst:0, charge:0, speed:0,
    nodes:[[48,43.5],[66,54],[67,30],[41,22],[29,42],[37,63],[60,75],[80,62]]
      .map(([x,y],i) => ({x:x+(i?S.rnd.range(-4,4):0),y:y+(i?S.rnd.range(-4,4):0),taken:false})),
  };
}
export function inside(points,p) {
  let yes=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a.y>p.y)!==(b.y>p.y) && p.x < a.x + (p.y-a.y)*(b.x-a.x)/(b.y-a.y))yes=!yes;
  }
  return yes;
}
export function closest(S) {
  let best=null;
  for(const p of S.silk.nodes)if(!p.taken&&(!best||dist(p,S.me)<dist(best,S.me)))best=p;
  return best;
}
export function trail(S,h,dt) {
  const w=S.silk;
  w.burst=Math.max(0,w.burst-dt);
  w.charge=Math.max(0,w.charge-dt);
  if(h.dead){w.trail=[];return [];}
  const t=w.trail;
  if(t.length&&dist(h,t.at(-1))<.33)return [];
  // No reward for a tight turn back along a straight road.
  let area=0;
  for(let i=t.length-1;i>=0;i--){
    if(i<t.length-1) area+=(t[i].x-h.x)*(t[i+1].y-h.y)-(t[i+1].x-h.x)*(t[i].y-h.y);
    if(Math.abs(area)<7||dist(h,t[i])>.96)continue;
    const loop=t.slice(i).concat(pos(h));
    w.trail=[pos(h)]; w.last=loop; w.burst=.69; w.loops++;
    let n=0;
    for(const p of w.nodes)if(!p.taken&&inside(loop,p)){
      p.taken=true;w.gems++;n++;w.charge=3.2;
    }
    for(const r of S.holes) if(r!==h&&r.dead<=0&&inside(loop,r)){
      r.webbed=3;h.score+=220;
    }
    const caught=S.items.filter(it=>!it.gone&&inside(loop,it));
    h.score+=n*1000;
    S.events.push({type:'silk',n,count:caught.length});
    return caught;
  }
  t.push(pos(h));
  if(t.length>138)t.shift();
  return [];
}
export function hunt(S,dt) {
  const w=S.silk, h=S.me, goal=closest(S);
  if(!goal)return null;
  if(goal!==w.goal){w.goal=goal;w.angle=Math.atan2(h.y-goal.y,h.x-goal.x);}
  const a=w.angle;
  let x=goal.x+4.5*Math.cos(a)-h.x,y=goal.y+4.5*Math.sin(a)-h.y;
  if(Math.hypot(x,y)<.87)w.angle+=.23;
  return {x,y};
}

export function network(c,S,toS,z,t,still,show,L,weaver) {
  const w=S.silk, h=S.me, p=toS(h.x,h.y);
  c.save();
  const pt=u=>{const v=toS(u.x,u.y);return [v.x,v.y];};
  const line=(pts,color,lw,fill)=>{
    c.beginPath();for(const u of pts)c.lineTo(...pt(u));
    if(fill){c.fillStyle=fill;c.fill();}
    c.strokeStyle=color;c.lineWidth=lw;c.lineJoin='round';c.stroke();
  };
  if(w.burst){
    c.globalAlpha=w.burst/.69;
    line(w.last,'#fff093',3,'#ffb5106b');
    for(let j=0;j<w.last.length;j+=4)line([w.last[j],h],'#ffe080',.8);
    c.globalAlpha=1;
  }
  const thread=w.trail.concat(h);
  line(thread,'#321650ba',8);
  line(thread,'#f17dea',5);
  c.setLineDash([7,6]);c.lineDashOffset=still?0:-t*20;
  line(thread,'#fff7cc',2);c.setLineDash([]);
  const nearest=closest(S);
  for(const u of w.nodes){
    if(u.taken)continue;
    const [x,y]=pt(u);
    if(x< -60||x>L.w+60||y< -60||y>L.h+60)continue;
    c.save();c.translate(x,y);
    const k=Math.min(1.8,Math.max(.82,z/25));
    c.scale(k,k);
    if(show&&nearest===u&&w.gems===0){
      c.strokeStyle='#fffdd092';c.lineWidth=2/k;c.setLineDash([9,8]);
      c.beginPath();c.arc(0,0,4.5*z/k,0,tau);c.stroke();c.setLineDash([]);
    }
    const g=c.createRadialGradient(0,0,1,0,0,55);g.addColorStop(0,'#fff169');g.addColorStop(1,'#ff792000');
    c.fillStyle=g;c.fillRect(-55,-55,110,110);
    c.rotate(still?0:t*.8);
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);c.fillStyle='#ff9f3a';c.beginPath();c.moveTo(0,-21);c.lineTo(18,-10.5);c.lineTo(0,0);c.fill();
      c.strokeStyle='#fffde3';c.lineWidth=1.5;c.stroke();
    }
    c.fillStyle='#281632';c.beginPath();c.arc(0,0,13,0,tau);c.fill();
    c.fillStyle='#ffdf49';c.beginPath();c.moveTo(2,-11);c.lineTo(-7,1);c.lineTo(-2,1);c.lineTo(-3,10);c.lineTo(7,-2);c.lineTo(2,-2);c.fill();c.restore();
  }
  if(!h.dead){
    // Thread follows the point under the spider. Keep the actual radius visible
    // at its feet, even as the city zooms out.
    const speed = Math.hypot(h.vx,h.vy);
    const walking = !still && speed > .2 && Math.floor(t * 8) % 2;
    const pose = w.burst > .35 ? 2 : w.charge ? 3 : walking ? 1 : 0;
    const size = Math.max(68, h.r * z * 3.13);
    c.save();
    c.translate(p.x, p.y - size * .09);
    if (!still) c.rotate(Math.max(-.22, Math.min(.22, h.vx * .025)));
    if (h.vx < 0) c.scale(-1, 1);
    const painted = weaver?.draw(c, pose, 0, 0, size);
    c.restore();
    if (painted && w.charge) {
      c.beginPath();
      c.arc(p.x, p.y, size * .48, -Math.PI / 2, tau * w.charge / 3.2 - Math.PI / 2);
      c.lineWidth = 3; c.strokeStyle = '#ffe256'; c.stroke();
    }
    if (!painted) drawShell(c, h, p, w, z, still, t);
  }
  if(nearest&&!h.dead){
    const a=Math.atan2(nearest.y-h.y,nearest.x-h.x),r=Math.max(46,h.r*z*1.57+14);
    c.save();c.translate(p.x,p.y);c.rotate(a);c.translate(r,0);
    c.beginPath();c.moveTo(9,0);c.lineTo(-6,-8);c.lineTo(-3,0);c.lineTo(-6,8);c.closePath();
    c.fillStyle='#ffe754';c.strokeStyle='#281632';c.lineWidth=2;c.fill();c.stroke();c.restore();
  }
  c.restore();
}

// Compact fallback while the atlas decodes.
function drawShell(c, h, p, w, z, still, t) {
    const r=Math.max(18,h.r*z);
    c.save();c.translate(p.x,p.y);c.lineCap='round';
    for(const sign of [-1,1])for(let j=0;j<4;j++){
      const y=(j-1.5)*.57,bend=still?0:Math.sin(t*16+j*2)*Math.min(1,Math.hypot(h.vx,h.vy))*.13;
      c.beginPath();c.moveTo(sign*r*.73,r*y*.67);c.lineTo(sign*r*(1.18+bend),r*y);
      c.lineTo(sign*r*(1.43-.5*y*y),r*(1.5*y+.31+bend));
      c.strokeStyle='#130c2c';c.lineWidth=6;c.stroke();c.strokeStyle=w.charge?'#ffd055':'#8fffe1';c.lineWidth=2.5;c.stroke();
    }
    const armor=w.charge?'#ffcc39':'#5bffdb';
    c.scale(r/20,r/20);
    const shell=c.createLinearGradient(0,-20,0,20);
    shell.addColorStop(0,'#9651e9');shell.addColorStop(.65,'#431c80');shell.addColorStop(1,'#201440');
    c.beginPath();c.ellipse(0,0,19,20,0,0,tau);c.fillStyle=shell;c.fill();
    c.strokeStyle='#201440';c.lineWidth=5;c.stroke();
    c.strokeStyle=armor;c.lineWidth=2.4;c.stroke();
    c.beginPath();c.ellipse(0,1,16,10,0,0,tau);c.fillStyle='#1f1433';c.fill();
    c.beginPath();c.moveTo(0,-18);c.lineTo(4,-14);c.lineTo(0,-10);c.lineTo(-4,-14);
    c.fillStyle='#ffcb46';c.fill();
    for(const side of [-1,1]){
      c.fillStyle='#fff8de';c.beginPath();c.ellipse(side*6,0,3.2,5,side*-.23,0,tau);c.fill();
      c.fillStyle=armor;c.beginPath();c.ellipse(side*10,6,2.4,1.2,0,0,tau);c.fill();
      c.fillStyle='#efe4ff';c.beginPath();c.moveTo(side*8,12);c.lineTo(side*4,11);c.lineTo(side*5,17);c.fill();
    }
    c.restore();
}
