import { ARC, crystal } from './orbit.js';
import { drawSpirit } from './spirit.js';
import { createHarbor } from './harbor.js';

const { PI, cos, sin }=Math;
const TAU=PI*2;
const ink='#100e32',gold='#ffc64c',ivory='#fffae0',mint='#48ffdf',pink='#ff637b';
const tints=['#64efff','#76ffa4','#fd8ece','#ffe577','#ba9dff'];
const limit=x=>Math.min(1,Math.max(0,x));

function circle(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function line(c,r,w,color,a=0,b=TAU) {
  c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function gleam(c,x,y,r,tint) {
  const s=Math.max(1,Math.round(r/4));
  c.fillStyle=tint;
  c.fillRect(x-r,y-s/2,2*r,s);
  c.fillRect(x-s/2,y-r,r/4,2*r);
  c.fillRect(x-s,y-s,2*s,2*s);
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

// A diamond cut across three planes. Keeping the stones on the outer
// lip makes all five visible even when the catcher covers a whole sector.
function gem(c,x,y,s,lit,i) {
  c.save();c.translate(x,y);c.scale(s/10,s/10);
  if(lit)glow(c,0,0,23,tints[i]+'c8');
  for(let y=-10;y<=10;y++){
    let w=8-Math.round(Math.abs(y)*.8);
    c.fillStyle=ink;c.fillRect(-w-2,y-1,5+w*2,3);
  }
  for(let y=-10;y<=10;y++){
    const w=8-Math.round(Math.abs(y)*.8);
    c.fillStyle=lit?(y<0?ivory:gold):(y<0?'#ddd4ff':'#978ddd');
    c.fillRect(-w,y,w*2+1,1);
    if(w<2)continue;
    c.fillStyle=lit?'#923461':'#242452';c.fillRect(-w+1,y,w*2-1,1);
    const a=w-2;
    c.fillStyle=lit?(y<0?'#fffbbd':tints[i]):(y<0?'#7370ad':'#433375');
    c.fillRect(-a,y,a+1,1);
    c.fillStyle=lit?(y<=0?tints[i]:'#ef633c'):(y<=0?'#41357d':'#262150');
    c.fillRect(0,y,a+1,1);
  }
  if(lit)gleam(c,-2,-3,4,'#fff');
  else {c.fillStyle='#bac9ff';c.fillRect(-3,-3,2,2);}
  c.restore();
}

function glass(c,stage){
  circle(c,0,0,100,'#090b31db');
  glow(c,0,0,101,['#403786','#0d647c','#5a339e','#923969','#673d98','#b93877'][stage]);
  for(const r of [55,76,88])line(c,r,.54,'#d2dcff27');
  for(let i=0;i<76;i++){
    const a=i*2.4,r=22+67*((i*13)%71)/71;
    if(i%9===0)gleam(c,cos(a)*r,sin(a)*r,1.8,'#bfcbff88');
    else {c.fillStyle='#a394f489';c.fillRect(cos(a)*r,sin(a)*r,i%2 ? .6 : 1,i%2 ? .6 : 1);}
  }
}

function bezel(c,o,t,full) {
  line(c,99,9,ink);line(c,99,5.5,'#392e62');
  for(let i=0;i<5;i++){
    const a=crystal(o,i),hot=o.lit[i]||full;
    const lo=a-PI/5+.019,hi=a+PI/5-.019;
    line(c,98.7,6,hot?'#cd603d':'#6b60ae',lo,hi);
    line(c,99.7,3.1,hot?gold:'#292258',lo,hi);
    line(c,101.7,.95,hot?ivory:'#e0caff',lo,hi);
    line(c,95.6,1,hot?'#ffd477':'#9d9be4',lo,hi);
    c.save();c.rotate(a);
    if(hot){
      glow(c,89,0,18,'#f6b14a55');
      for(let n=0;n<3;n++)gleam(c,89-n*3,sin(t*3+n*4)*9,1.8,'#ffef9b');
    }
    for(let j=-4;j<=4;j++){
      c.save();c.rotate(j*TAU/50);
      c.fillStyle=hot?'#ffdc72':'#c3c7ff66';
      c.fillRect(91,0,j%2===0?3.5:1.7,1);
      c.restore();
    }
    c.fillStyle=ink;c.fillRect(102,-2,8,4);
    c.fillStyle=hot?gold:'#b2adea';c.fillRect(102,-1,8,2);
    c.restore();
  }
}

function paddle(c,o,t){
  c.save();c.rotate(o.turn);
  // The luminous band ends precisely at the two accepted impact angles.
  const active=o.flash>0;
  const stroke=(r,w,color)=>line(c,r,w,color,-ARC,ARC);
  stroke(100,15,ink);stroke(100,11.5,'#18619e');
  stroke(99,9,active?gold:mint);stroke(97,3,ivory);
  stroke(103,1.3,active?'#e86c31':'#2ca6bd');
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      c.save();c.rotate((.18+.075*j)*side);
      c.fillStyle='#1f659c80';
      c.transform(1,side*-.5,0,1,0,0);c.fillRect(97.5,50*side,5,3);c.restore();
    }
    c.save();c.rotate(ARC*side);
    c.fillStyle=ink;c.fillRect(90,-4,19,8);
    c.fillStyle='#ee494a';c.fillRect(92,-2.4,15,4.8);
    c.fillStyle='#ffe594';c.fillRect(92,-2.4,11,2);
    c.restore();
  }
  circle(c,102,0,8,ink);circle(c,102,0,6,gold);circle(c,102,0,4,'#4c2d6c');
  gleam(c,102,0,4.2,ivory);
  c.restore();
}

function starball(c,x,y,r,t){
  glow(c,x,y,r*2.6,'#ffb534a8');
  circle(c,x,y,r+1.2,ink);circle(c,x,y,r,'#fa523a');circle(c,x,y-r*.16,r*.85,gold);
  circle(c,x,y-r*.17,r*.58,ivory);
  gleam(c,x,y,r*(1.12+.12*sin(t*12)),'#fff');
}

function comet(c,o,t,reduced,from){
  const range=r=>from+(100-from)*r;
  // Same integrated flight path as the original four-dot guide. Show
  // both the arrival bearing and the remaining curvature on approach.
  const aim=o.angle+o.spin*(1-o.travel+1.4*(1-o.travel)**3/3)/.92;
  c.save();c.rotate(aim);
  if(o.travel<.95){
    for(let i=0;i<4;i++){
      const r=84-i*5.4;
      circle(c,r,0,2.2,ink);circle(c,r,0,1.6,ivory);
    }
    c.beginPath();c.moveTo(94,0);c.lineTo(88,-4.5);c.lineTo(88,4.5);c.closePath();
    c.strokeStyle=ink;c.lineWidth=2.3;c.stroke();c.fillStyle='#fff';c.fill();
  }
  c.restore();
  if(!reduced){
    for(const p of o.trail){
      const k=limit(1-p.age/.32),r=range(Math.min(p.r,1));
      if(r<from || r>100)continue;
      const x=r*cos(p.angle),y=r*sin(p.angle);
      c.globalAlpha=k;
      circle(c,x,y,k*6.5,k>.75?'#ffe462':k>.45?'#ff8838':'#ff4081');
      if(k<.58)gleam(c,x+sin(r*11)*6,y+cos(r*7)*7,2.6,ivory);
    }
    c.globalAlpha=1;
    for(const p of o.ripples){
      const x=100*cos(p.angle),y=100*sin(p.angle),f=p.age/.39;
      c.save();c.translate(x,y);
      c.globalAlpha=1-f;
      line(c,5+25*f,1.8,p.caught?gold:pink);
      for(let i=0;i<9;i++){
        const r=8+f*(11+(i*7)%27);
        gleam(c,r*cos(i*2.4),r*sin(i*2.4),4-2*f,p.caught?ivory:pink);
      }
      c.restore();
    }
  }
  const r=range(o.travel);
  starball(c,r*cos(o.angle),r*sin(o.angle),7.3,t);
}

function titleScene(c,w,h,t,stage,reduced) {
  const portrait=w/h<=.95 || (w<=735 && w/h<=1.25);
  const x=portrait?w*.5:w*.743,y=portrait?h*.289:h*.474;
  const r=portrait?Math.min(w*.3,h*.182):Math.min(w*.184,h*.34);
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  glow(c,0,0,140,'#5742f5a0');
  for(const side of [-1,1]){
    c.save();c.rotate(-.44*side);c.scale(1,.45);
    line(c,111,1.8,'#ffeca844');
    c.restore();
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5-t*.084-.49;
    line(c,94,.95,'#fff1d580',a+.16,a+1.1);
    line(c,97,.7,'#c9ceff77',a+.25,a+.58);
    gem(c,cos(a)*94,sin(a)*94,10.7,true,i);
    gleam(c,cos(a+.46)*106,sin(a+.46)*106,4+1.4*sin(i+t*2),ivory);
  }
  c.restore();
  drawSpirit(c,{x,y:y+r*.025*sin(t*2),size:1.37*r,stage,t,mood:'idle',reduced});
  c.save();c.translate(x,y);c.scale(r/100,r/100);c.rotate(-.29);
  const a=1.29-t*.76;
  for(let i=16;i>0;i--){
    const u=a+i*.032;
    c.globalAlpha=1-i/17;
    circle(c,124*cos(u),84*sin(u),(17-i)*.31,i>8?pink:gold);
  }
  c.globalAlpha=1;starball(c,124*cos(a),84*sin(a),6,t);
  c.restore();
}

export function createObservatory(){
  const sky=createHarbor();
  let sparkAt=-10,joyAt=-10,missAt=-10;
  function hit(info,time) {
    if(info.full)sparkAt=time;
    if(info.caught)joyAt=time;
    else missAt=time;
  }
  function paint(c,core,o,world,title,photo){
    const {w,h,cx,cy,dial:R,reduced,fold}=core;
    const stage=fold>=1.6?core.foldTo:core.form;
    const t=reduced?0:core.t;
    const bgW=title?w:core.view.w+core.view.x;
    const bgH=title?h:core.sceneHeight;
    c.fillStyle='#111230';c.fillRect(0,0,w,h);
    sky(c,{x:0,y:0,w:bgW,h:bgH,t,stage,reduced,seed:world.skySeed});
    if(title){ titleScene(c,w,h,t,stage,reduced);return; }
    const age=core.t-sparkAt,hit=core.t-joyAt,miss=core.t-missAt;
    const full=age<.62;
    const mood=world.frenzy>0 || age<1?'frenzy':miss<.44?'oops':hit<.33?'joy':'idle';
    const squeeze=fold<0 || reduced?1:fold<1.32?1-limit(fold/1.32)**2:limit((fold-1.55)/.75);
    const scale=R*squeeze;
    if(scale<1)return;
    c.save();
    c.translate(cx,cy);c.scale(scale/100,scale/100);
    glow(c,0,0,133,full?'#ffac5480':'#6232b045');
    glass(c,stage);
    bezel(c,o,t,full);
    if(world.frenzy>0)line(c,52,2.4,pink,-PI/2,TAU*world.frenzy/world.frenzyMax-PI/2);
    c.restore();
    const growth=!reduced && core.formIn<1?1+sin(core.formIn*PI)*.19:1;
    drawSpirit(c,{x:cx,y:cy+scale*.017*sin(t*2.8),size:scale*(photo?1:.82)*growth*(reduced?1:1+core.pulse*.52),stage,t,mood,reduced});
    c.save();c.translate(cx,cy);c.scale(scale/100,scale/100);
    paddle(c,o,t);
    for(let i=0;i<5;i++){
      const a=crystal(o,i);
      gem(c,cos(a)*114,sin(a)*114,10,full || !!o.lit[i],i);
    }
    if(fold<0 || reduced)comet(c,o,t,reduced,photo?46:40);
    if(age<.85 && !reduced){
      c.globalAlpha=1-age/.85;
      for(let i=0;i<5;i++){
        const a=crystal(o,i);
        const r=114-72*limit(age*1.7);
        gleam(c,r*cos(a),r*sin(a),7,tints[i]);
      }
    }
    c.restore();
    core.drawEffects(c,world);
  }
  return {hit,paint};
}
