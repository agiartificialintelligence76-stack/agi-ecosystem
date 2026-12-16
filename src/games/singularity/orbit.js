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
