// Each video is a tiny photo shoot. Focus is earned by following the cast,
// rather than by tapping on a still. All coordinates are fractions of the set.
import { bustSprite, petSprite, droneSprite, botSprite, emoteSprite } from './pixel.js';
import { backdrop } from '../kit/backdrop.js';
import { drawCast } from './camera.js';
import { REDUCED } from '../kit/env.js';

const clamp = n => Math.max(0, Math.min(1, n));
const CAST = ['AGI-1','Mochi','the drone'];
export function shoot(idea, count) {
  const seed = Array.from(idea.title).reduce((n,c) => n + c.charCodeAt(0), count);
  const lead = count === 0 ? 0 : seed % 3;
  const partner = (lead + 1 + seed % 2) % 3;
  return { seed, idea, count, reel: [[lead],[partner],[lead,partner]], t:0, elapsed:0,
    x:.5,y:.5,wide:false,focus:0,hold:0,takes:[],redo:1,keys:new Set() };
}
export function cast(d) {
  const t = d.elapsed * (1 + .07 * Math.min(7,d.count)) + d.seed, a = t*.76;
  return [
    [.49 + .254*Math.sin(a), .61+.064*Math.sin(t*1.8)],
    [.5 + .34*Math.cos(a*1.16), .68-.19*Math.max(0,Math.sin(t*1.95))],
    [.5 + .31*Math.cos(a+.7), .29+.135*Math.sin(t*1.2)],
    [.5 + .4*Math.sin(t*1.47), .4+.23*Math.sin(t*.72)],
  ];
}
export function frameState(d) {
  const pair=d.reel[d.takes.length] || [], bodies=cast(d);
  const w=d.wide?.60:.34,h=d.wide?.62:.36;
  const inside = i=>Math.abs(bodies[i][0]-d.x)<w/2 && Math.abs(bodies[i][1]-d.y)<h/2;
  const blocked = d.count>0 && inside(3);
  return { pair, bodies, w, h, blocked, ready: pair.every(inside) && !blocked };
}
export function expose(d) {
  if(d.hold || d.done)return;
  const {ready}=frameState(d);
  const grade=!ready?0:d.focus<.83?1:d.wide?2:3;
  d.takes.push(grade);
  d.hold=.62;d.focus=0;d.t=0;
}
export function rollFilm(d,dt,auto=false) {
  if(d.hold>0){
    d.hold=Math.max(0,d.hold-dt);
    if(!d.hold){
      if(d.takes.length===3)d.done=true;
      else d.wide=d.takes.length===2;
    }
    return;
  }
  if(d.done)return;
  d.t+=dt;d.elapsed+=dt;
  const k=d.keys;
  d.x=clamp(d.x + dt*.65*(k.has('arrowright')-k.has('arrowleft')));
  d.y=clamp(d.y + dt*.65*(k.has('arrowdown')-k.has('arrowup')));
  if(auto){
    const {pair,bodies}=frameState(d);
    for(const [i,a] of ['x','y'].entries())d[a]+=(pair.reduce((n,p)=>n+bodies[p][i],0)/pair.length-d[a])*Math.min(1,dt*9);
  }
  const {ready}=frameState(d);
  d.focus=clamp(d.focus+dt*(ready?2.35:-5));
  if(d.t>6.5||(auto&&d.t>1.3&&(d.focus===1||d.t>2.2)))expose(d);
}
export function publish(d,u){
  const pts=d.takes.reduce((a,b)=>a+b,0);
  u.views=Math.max(1,Math.round(u.views*(.65+.22*pts)));
  u.followers=Math.max(1,Math.round(u.followers*(.7+.17*pts)));
  u.cut=pts>=7?'perfect':pts>=4?'clean':'rough';
  u.dur=Math.max(.46,u.dur*.34);
  return pts;
}

export function viewfinder(shell, finish) {
  const cv=document.createElement('canvas');
  cv.className='gl-finder';cv.hidden=true;cv.setAttribute('aria-label','Camera. Follow the marked cast. Release to take the shot.');
  shell.stage.append(cv);
  const c=cv.getContext('2d'), thumbnails=[];
  const studio = backdrop('/images/games/scenes/goinglive.webp');
  let d, W,H,r,buttons=[],drag=null;
  function cancel(){ d=null;drag=null;cv.hidden=true;thumbnails.length=0; }
  function start(data){ cancel();d=data;cv.hidden=false; }
  function retake(){
    if (!d.redo||!d.takes.length||d.hold||d.done)return;
    d.redo--; d.takes.pop();thumbnails.pop();d.t=0;d.focus=0;d.wide=false;
    shell.audio.sfx('back');
  }
  function shootNow(){if(d&&!d.hold) expose(d);}
  function aim(e){
    const b=cv.getBoundingClientRect();
    d.x=clamp((e.clientX-b.left-r.x)/r.w); d.y=clamp((e.clientY-b.top-r.y)/r.h);
  }
  cv.addEventListener('pointerdown',e=>{
    if(!d||d.hold||!r||drag!==null||e.button!==0)return;
    const b=cv.getBoundingClientRect();
    for(const [x,y,w,h,act] of buttons)if(e.clientX-b.left>=x&&e.clientX-b.left<x+w&&e.clientY-b.top>=y&&e.clientY-b.top<y+h){act();return;}
    if(e.clientY-b.top<r.y||e.clientY-b.top>r.y+r.h)return;
    drag=e.pointerId;cv.setPointerCapture(drag);aim(e);
  });
  cv.addEventListener('pointermove',e=>{if(d&&drag===e.pointerId)aim(e);});
  cv.addEventListener('pointerup',e=>{if(d&&drag===e.pointerId){aim(e);drag=null;shootNow();}});
  cv.addEventListener('pointercancel',()=>{drag=null;});
  addEventListener('keydown',e=>{
    if(!d||e.ctrlKey||e.metaKey||shell.state!=='play')return;
    const key=e.key.toLowerCase();
    if(!['arrowleft','arrowright','arrowup','arrowdown',' ','enter','z','r'].includes(key))return;
    e.preventDefault();
    if(e.repeat||d.hold)return;
    if(key==='r')retake();
    else if(key==='z')d.wide=!d.wide;
    else if(key===' '||key==='enter')shootNow();
    else d.keys.add(key);
  });
  addEventListener('keyup',e=>d?.keys.delete(e.key.toLowerCase()));
  const blur=()=>{d?.keys.clear();drag=null;};
  addEventListener('blur',blur);
  const tint='#21172e',cream='#fff4da',pink='#ff6778',mint='#6bffe1';
  const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
  function label(str,x,y,size,color=cream,max=W){
    c.fillStyle=color;c.font='800 '+size+'px "AK Mono",monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,max);
  }
  function paint(R,outfit,demo){
    if(!d||!R.buf)return;
    const top=demo?0:shell.bar.getBoundingClientRect().bottom+4;
    W=cv.clientWidth;H=cv.clientHeight;
    const scale=Math.min(devicePixelRatio||1,2);
    if(cv.width!==Math.round(W*scale)||cv.height!==Math.round(H*scale)){cv.width=Math.round(W*scale);cv.height=Math.round(H*scale);}
    if(!W||!H)return;
    c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=false;
    const wide=W>1.38*(H-top);
    const h=demo?H:Math.max(120,H-top-(wide?76:188)),w=Math.min(W-(wide&&!demo?147:0),h*1.74);
    r={x:(W-w-(wide&&!demo?140:0))/2,y:demo?0:top+42,w,h};
    const {pair,bodies,w:fw,h:fh,ready,blocked}=frameState(d);
    const X=u=>r.x+u*w,Y=v=>r.y+v*h;
    const k=Math.min(w,h);
    rect(0,0,W,H,tint);
    c.save();c.beginPath();c.rect(r.x,r.y,w,h);c.clip();
    const zoom=Math.max(w/R.bw,h/R.bh);
    c.imageSmoothingEnabled = true;
    const drift = REDUCED ? 0 : Math.sin(d.elapsed * .3) * .03;
    if (!studio.draw(c,r.x,r.y,w,h,.52+drift,.55)) {
      c.imageSmoothingEnabled = false;
      c.drawImage(R.buf,X(.5)-R.bw*zoom/2,Y(.5)-R.bh*zoom/2,R.bw*zoom,R.bh*zoom);
    }
    const light=c.createLinearGradient(0,r.y,0,r.y+h);
    light.addColorStop(0,'#fd93781d');light.addColorStop(.6,'#59285030');light.addColorStop(1,'#260822cc');
    rect(r.x,r.y,w,h,light);
    for(let i=0;i<10;i++){
      const x=X((i+.5)/10),y=Y(.06+.038*Math.sin(i*1.3));
      rect(x-1,r.y,2,y-r.y,'#433555');
      const g=c.createRadialGradient(x,y,0,x,y,27);g.addColorStop(0,'#ffd670');g.addColorStop(1,'#ffd67000');
      rect(x-27,y-27,54,54,g);rect(x-4,y,8,8,cream);
    }
    const face=d.focus>.82?'happy':!REDUCED&&Math.sin(d.elapsed*6)>.5?'talk':'idle';
    const pouncing = bodies[1][1] < .66;
    const beat = d.elapsed*(1 + .07*Math.min(7,d.count)) + d.seed;
    const frames = [
      d.focus>.82 ? 11 : !REDUCED && Math.cos(beat*.76)<-.45 ? 9 : 10,
      pouncing ? 4 : !REDUCED && Math.cos(beat*1.95)<-.68 ? 5 : 3,
      pair.includes(2) && ready ? 7 : 6, 8];
    const sprites=[bustSprite(face,outfit),petSprite('cat','walk'+(Math.floor(d.elapsed*5)%2)),droneSprite(Math.floor(d.elapsed*10)%2),botSprite(Math.floor(d.elapsed*8)%2)];
    sprites.forEach((s,i)=>{
      if(i===3&&!d.count)return;
      const x=X(bodies[i][0]),y=Y(bodies[i][1]),size=k*(i===0?.245:i===3?.105:.16);
      const height=size*(i===0 ? 1.24 : 1);
      c.save();
      c.imageSmoothingEnabled=true;
      const radius = size*.62;
      const spot=c.createRadialGradient(x,y,0,x,y,radius);
      spot.addColorStop(0,i===3?'#f22743':pair.includes(i)?'#ffd95a':'#613c72');
      spot.addColorStop(1,'#17102000');
      rect(x-radius,y-radius,2*radius,2*radius,spot);
      c.translate(x,y);
      if (!REDUCED && i>=2) c.rotate(.1*Math.sin(d.elapsed*5+i));
      if (frames[i] === 9) c.scale(-1,1); // Keep the mic in her right hand.
      if (!drawCast(c,frames[i],outfit,0,0,i===0 ? height : size*1.1)) {
        c.imageSmoothingEnabled=false;
        c.drawImage(s.canvas,-size/2,-height/2,size,height);
      }
      c.restore();
      if(pair.includes(i)){
        c.drawImage(emoteSprite('star').canvas,x-12,y-height/2-24,24,24);
        rect(x-2,y-2,4,4,'#fff');
      }
    });
    const left=X(d.x-fw/2),up=Y(d.y-fh/2),a=fw*w,b=fh*h;
    const focus=blocked?pink:ready?mint:cream;
    if(d.hold&&thumbnails.length<d.takes.length){
      const shot=document.createElement('canvas');
      const density=256/Math.max(a,b);
      shot.width=Math.round(a*density);shot.height=Math.round(b*density);
      shot.getContext('2d').drawImage(cv,left*scale,up*scale,a*scale,b*scale,0,0,shot.width,shot.height);
      thumbnails.push(shot);drag=null;
      shell.audio.sfx(d.takes.at(-1)>1?'coin':'click');shell.haptic();
    }
    c.fillStyle='#160a265e';c.beginPath();c.rect(r.x,r.y,w,h);c.rect(left,up,a,b);c.fill('evenodd');
    c.strokeStyle='#ffffff70';c.lineWidth=1;c.strokeRect(left,up,a,b);
    for(const x of [0,1])for(const y of [0,1]){
      rect(left+x*a-2,up+y*b-2,19*(1-x*2),4,focus);
      rect(left+x*a-2,up+y*b-2,4,19*(1-y*2),focus);
    }
    rect(X(d.x)-7,Y(d.y)-1,14,2,focus);rect(X(d.x)-1,Y(d.y)-7,2,14,focus);
    rect(X(.1),Y(.88),w*.8,5,tint);rect(X(.1),Y(.88),w*.8*d.focus,5,focus);
    const status=d.hold?['Missed','Soft focus','Wide shot','Perfect take'][d.takes.at(-1)]:blocked?'Lose the red bot':ready?(d.focus>.82?'Release now!':'Hold steady'):'Frame the gold stars';
    label(status,X(.5),Y(.93),Math.min(18,h*.067),cream,w*.83);
    if(d.hold&&!REDUCED)rect(r.x,r.y,w,h,'rgba(255,235,190,'+Math.max(0,d.hold-.44)*2+')');
    c.restore();
    if(demo)return;
    rect(r.x,top+4,55,27,pink);
    label('REC '+Math.min(3,d.takes.length+1),r.x+27,top+18,14,tint);
    label(pair.map(i=>CAST[i]).join(' + ')||'Publishing',X(.5),top+18,18,cream,w-127);
    label(Math.max(0,6.5-d.t).toFixed(1)+'s',r.x+w-28,top+18,16,mint);
    buttons=[];
    const x=wide?W-137:(W-Math.min(W,610))/2,y=wide?top+47:Y(1)+9,L=wide?128:Math.min(W,610);
    if(!wide)for(let i=0;i<3;i++){
      const sw=L/3-12,sx=x+6+i*L/3;
      rect(sx,y,sw,61,'#554461');
      const shot = thumbnails[i];
      if (shot) {
        const fit = Math.min(sw / shot.width, 61 / shot.height);
        const swatch = shot.width * fit, height = shot.height * fit;
        c.drawImage(shot,sx+(sw-swatch)/2,y+(61-height)/2,swatch,height);
      } else label('0'+(i+1),sx+sw/2,y+30,16,'#cea7df');
    }
    ['Lens '+(d.wide?'1×':'2×'),'Snap','Retake '+d.redo].forEach((txt,i)=>{
      const sx=wide?x:x+4+i*L/3,sy=wide?y+57*i:y+72,sw=wide?L:L/3-8;
      rect(sx,sy,sw,46,[mint,cream,d.redo?'#ffabaf':'#877a95'][i]);
      label(txt,sx+sw/2,sy+24,15,tint,sw-10);
      buttons.push([sx,sy,sw,46,[()=>{d.wide=!d.wide;},shootNow,retake][i]]);
    });
    label('Drag to aim  /  Release to snap',X(.5),wide?Y(1)+17:y+133,13,cream,w-8);
  }
  return {start,paint,cancel,blur,get active(){return Boolean(d);},step(dt,auto){
    if(!d)return;
    rollFilm(d,dt,auto);
    if(d.done){const reel=d;cancel();finish(reel);}
  }};
}
