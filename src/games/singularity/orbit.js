// Polar billiards. Impact offset changes angular momentum. A graze
// sends the next pass around in a tight curve, the centre sends it straight.
const TAU=Math.PI*2;
export const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const ARC=.62;
export function orbit() {
  return {angle:-1.57,aim:-1.57,turn:0,keys:0,travel:.05,spin:.74,t:0,chain:0,
    laps:0,lit:[],active:false,trail:[],ripples:[],flash:0};
}
export function launch(o) {
  if(o.active)return;
  o.active=true;
  o.angle=o.aim;
  o.travel=.05;
}
export function crystal(o,k){
  return k*TAU/5-.088*o.t;
}
export function drift(o,dt,auto=false) {
  o.t+=dt;
  o.trail=o.trail.filter(p=>(p.age+=dt)<.32);
  o.ripples=o.ripples.filter(p=>(p.age+=dt)<.39);
  if(auto){
    launch(o);o.aim=o.angle+Math.cos(o.t*4)*.24;
  }
  if(o.keys){
    o.aim+=o.keys*dt*4.3;launch(o);
  }
  o.turn+=delta(o.aim,o.turn)*Math.min(1,15*dt);
  o.flash=Math.max(0,o.flash-dt);
  if(!o.active)return;
  const pace=1+Math.min(.65,o.chain*.042);
  o.angle+=o.spin*(1+1.4*Math.pow(1-o.travel,2))*dt*pace;
  o.travel+=dt*pace*.92;
  if(!o.trail.length||o.trail.at(-1).age>.014)o.trail.push({angle:o.angle,r:o.travel,age:0});
  if(o.travel<1)return;
  const offset=delta(o.angle,o.turn);
  const caught=Math.abs(offset)<=ARC;
  const j=(Math.round((o.angle-crystal(o,0))*5/TAU)%5+5)%5;
  o.ripples.push({angle:o.angle,age:0,caught});
  if(caught){
    o.lit[j]=true;o.flash=.26;o.chain++;
    o.spin=Math.max(-1.16,Math.min(1.16,offset*2.18));
    o.angle+=Math.PI+offset*.88;
  } else{
    o.chain=0;o.spin=-.65*Math.sign(o.spin||1);
    o.angle+=1.73;
  }
  o.laps++;o.travel=0;
  const full=o.lit.filter(Boolean).length===5;
  if(full)o.lit=[];
  return {caught,full,j,power:!caught?1:full?48:5+Math.min(12,o.chain)};
}

const teal='#6afbed',honey='#ffcb58',pink='#ff628a',paper='#fff5d4',ink='#150f32';
export function orbitRadius(core){
  return Math.max(16,Math.min(core.view.w*.44,core.cy-core.view.y-11,core.view.y+core.low-core.cy-9));
}
export function drawOrbit(c,o,core,reduced){
  const R=orbitRadius(core);
  const pos=(a,r=1)=>[r*Math.cos(a),r*Math.sin(a)];
  function arc(a,b,r,w,col) {
    c.beginPath();c.arc(0,0,r,a,b);
    c.lineWidth=w;c.strokeStyle=col;c.stroke();
  }
  c.save();c.translate(core.cx,core.cy);c.scale(R,R);c.lineCap='round';
  // Five segmented glass arcs are the collecting surface.
  for(let i=0;i<5;i++){
    const a=crystal(o,i);
    arc(a-.58,a+.58,.98,.069,ink);
    arc(a-.58,a+.58,.98,.027,o.lit[i]?honey:'#a491d1');
    c.save();c.translate(...pos(a,.98));c.rotate(a+Math.PI/2);
    c.beginPath();c.moveTo(0,-.12);c.lineTo(.078,0);c.lineTo(0,.105);c.lineTo(-.078,0);c.closePath();
    c.fillStyle=o.lit[i]?honey:'#493875';c.fill();c.strokeStyle=paper;c.lineWidth=.018;c.stroke();
    c.beginPath();c.moveTo(0,-.08);c.lineTo(-.052,0);c.lineTo(.05,0);c.fillStyle=o.lit[i]?paper:'#ac82ff';c.fill();
    c.restore();
  }
  for(const [r,w,col] of [[1,.154,ink],[1,.108,teal],[.98,.03,paper]])
    arc(o.turn-ARC,o.turn+ARC,r,w,o.flash>0&&col===teal?honey:col);
  for(const x of [-1,1]){
    const a=o.turn+x*ARC;
    c.save();c.rotate(a);c.translate(1,0);c.rotate(x*.7);
    c.fillStyle=pink;c.strokeStyle=ink;c.lineWidth=.018;
    c.beginPath();c.roundRect(-.103,-.057,.21,.115,.036);c.fill();c.stroke();c.restore();
  }
  const range=t=>core.R/R*.62+(1-core.R/R*.62)*t;
  const draw=(r,a,s,col)=>{
    c.beginPath();c.arc(...pos(a,r),s,0,TAU);c.fillStyle=col;c.fill();
  };
  if(!reduced)for(const p of o.ripples){
    c.save();c.translate(...pos(p.angle));c.globalAlpha=1-p.age/.39;
    arc(0,TAU,.04+p.age*.8,.032,p.caught?honey:pink);
    c.restore();
  }
  if(!o.active||o.travel<.92) {
    const angle=o.angle+o.spin*(1-o.travel+1.4*Math.pow(1-o.travel,3)/3)/.92;
    for(let i=0;i<4;i++)draw(.83-i*.053,angle,.018,paper);
  }
  if(!reduced)for(const p of o.trail) {
    draw(range(p.r),p.angle,.058*(1-p.age/.33),p.age>.12?pink:honey);
  }
  draw(range(o.travel),o.angle,.105,ink);draw(range(o.travel),o.angle,.088,honey);
  draw(range(o.travel),o.angle,.055,paper);
  c.restore();
}
