// Each video is a tiny photo shoot. Focus is earned by following the cast,
// rather than by tapping on a still. All coordinates are fractions of the set.
import { bustSprite, petSprite, droneSprite, botSprite, emoteSprite } from './pixel.js';
import { backdrop } from '../kit/backdrop.js';
import { drawCast } from './camera.js';
import { REDUCED } from '../kit/env.js';
import { Hitstop, Flash, Callouts, AmbientMotes, Particles, drawGlow, drawStarburst, drawVignette, drawSpeedLines, roundRect } from '../kit/fx.js';

const clamp = n => Math.max(0, Math.min(1, n));
const CAST = ['AGI-1','Mochi','the drone'];
const REACT_WORDS = ['SO SHARP!', 'CINEMA!', 'LOCKED IN!', 'HYPE RAID!', 'VIRAL REEL!'];

export function shoot(idea, count, { carryHype = 0 } = {}) {
  const seed = Array.from(idea.title).reduce((n,c) => n + c.charCodeAt(0), count);
  const lead = count === 0 ? 0 : seed % 3;
  const partner = (lead + 1 + seed % 2) % 3;
  const startHype = clamp(carryHype, 0, 0.5);
  return {
    seed, idea, count, reel: [[lead],[partner],[lead,partner]], t:0, elapsed:0,
    x:.5, y:.5, wide:false, focus:0, hold:0, takes:[], redo:1, keys:new Set(),
    sharpChain: 0, closeUpChain: 0, viralRaid: false, hype: startHype,
    slowMo: startHype >= 0.4 ? 1.4 : 0, raidMult: 1,
  };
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
  if(d.hold || d.done)return null;
  const {ready}=frameState(d);
  const grade=!ready?0:d.focus<.83?1:d.wide?2:3;
  d.takes.push(grade);
  let slowMoGranted = false;
  if (grade >= 2) {
    d.sharpChain = (d.sharpChain || 0) + 1;
    if (grade === 3) d.closeUpChain = (d.closeUpChain || 0) + 1;
    d.hype = clamp((d.hype || 0) + (grade === 3 ? 0.36 : 0.34), 0, 1);
    if (d.sharpChain === 2 && d.takes.length < 3) {
      d.slowMo = Math.max(d.slowMo || 0, 2.2);
      slowMoGranted = true;
    }
    if (d.sharpChain >= 3) {
      d.viralRaid = true;
      d.raidMult = 2;
      d.hype = 1;
    }
  } else {
    d.sharpChain = 0;
    d.closeUpChain = 0;
    d.hype = clamp((d.hype || 0) - 0.18, 0, 1);
  }
  d.hold = d.viralRaid ? 0.92 : 0.62;
  d.focus = 0;
  d.t = 0;
  return { grade, sharpChain: d.sharpChain, viralRaid: d.viralRaid, slowMoGranted, hype: d.hype };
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
  const slowActive = (d.slowMo || 0) > 0;
  if (slowActive) d.slowMo = Math.max(0, d.slowMo - dt);
  const worldScale = slowActive ? 0.46 : 1;
  d.t += dt * (slowActive ? 0.68 : 1);
  d.elapsed += dt * worldScale;
  const k=d.keys;
  d.x=clamp(d.x + dt*.65*(k.has('arrowright')-k.has('arrowleft')));
  d.y=clamp(d.y + dt*.65*(k.has('arrowdown')-k.has('arrowup')));
  if(auto){
    const {pair,bodies}=frameState(d);
    for(const [i,a] of ['x','y'].entries())d[a]+=(pair.reduce((n,p)=>n+bodies[p][i],0)/pair.length-d[a])*Math.min(1,dt*9);
  }
  const {ready}=frameState(d);
  d.focus=clamp(d.focus+dt*(ready?(slowActive?2.85:2.35):(slowActive?-3.6:-5)));
  if(d.t>6.5||(auto&&d.t>1.3&&(d.focus===1||d.t>2.2)))expose(d);
}
export function publish(d,u){
  const pts=d.takes.reduce((a,b)=>a+b,0);
  const raidBoost = d.viralRaid ? 2 : 1;
  u.views=Math.max(1,Math.round(u.views*(.65+.22*pts)*raidBoost));
  u.followers=Math.max(1,Math.round(u.followers*(.7+.17*pts)*(d.viralRaid?1.5:1)));
  u.cut=pts>=7?'perfect':pts>=4?'clean':'rough';
  u.viralRaid=Boolean(d.viralRaid);
  u.dur=Math.max(.46,u.dur*.34);
  return pts;
}
export function reelHype(d) {
  if (!d) return { ratio: 0, hot: false, text: 'Hype' };
  if (d.viralRaid) return { ratio: 1, hot: true, text: 'RAID 2×!' };
  if (d.slowMo > 0) return { ratio: Math.max(0.68, d.hype || 0), hot: true, text: 'SLOW-MO' };
  if (d.sharpChain >= 2) return { ratio: Math.max(0.66, d.hype || 0), hot: true, text: `CHAIN ×${d.sharpChain}` };
  return { ratio: d.hype || 0, hot: false, text: d.sharpChain ? `HYPE ×${d.sharpChain}` : 'Hype' };
}

export function viewfinder(shell, finish) {
  const cv=document.createElement('canvas');
  cv.className='gl-finder';cv.hidden=true;cv.setAttribute('aria-label','Camera. Follow the marked cast. Release to take the shot.');
  shell.stage.append(cv);
  const c=cv.getContext('2d'), thumbnails=[], reactions=[];
  const studio = backdrop('/images/games/scenes/goinglive.webp');
  const hitstop = new Hitstop();
  const flash = new Flash();
  const callouts = new Callouts();
  const motes = new AmbientMotes(26, { style: 'dust', colors: ['#ff67c4', '#6bffe1', '#ffd666', '#b79cff'], seed: 2049 });
  const fxParts = new Particles(220);
  let d, W, H, r, buttons=[], drag=null, vTime=0, rainbowT=0;
  function cancel(){
    d=null; drag=null; cv.hidden=true; thumbnails.length=0; reactions.length=0;
    hitstop.clear(); flash.clear(); callouts.clear(); fxParts.clear(); rainbowT=0;
  }
  function start(data){ cancel(); d=data; cv.hidden=false; }
  function spawnReactions(grade, viral) {
    const count = viral ? 8 : grade >= 2 ? 4 : 1;
    for (let i = 0; i < count; i++) {
      reactions.push({
        x: 0.72 + ((i * 0.09 + vTime * 0.37) % 0.24),
        y: 0.86 - (i % 3) * 0.06,
        vy: 0.19 + (i % 4) * 0.045,
        life: 1.15 + (i % 3) * 0.22,
        max: 1.35,
        kind: i % 2 === 0 ? 'heart' : 'pill',
        text: viral ? 'VIRAL 2×!' : REACT_WORDS[(d.takes.length + i) % REACT_WORDS.length],
        color: ['#ff5eb8', '#6bffe1', '#ffd666', '#9b7dff'][i % 4],
      });
    }
  }
  function retake(){
    if (!d.redo||!d.takes.length||d.hold||d.done)return;
    d.redo--;
    const popped = d.takes.pop();
    thumbnails.pop();
    if (popped >= 2 && d.sharpChain > 0) d.sharpChain--;
    d.viralRaid = false; d.raidMult = 1;
    d.t=0; d.focus=0; d.wide=false;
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
    light.addColorStop(0,'#fd937814');light.addColorStop(.58,'#4b1d5224');light.addColorStop(1,'#180720a6');
    rect(r.x,r.y,w,h,light);
    if (d.slowMo > 0) {
      drawGlow(c, X(.5), Y(.5), k * 0.65, '#6bffe1', 0.22);
      drawVignette(c, W, H, '#105c70', 0.34);
    } else if (d.viralRaid || rainbowT > 0) {
      drawSpeedLines(c, W, H, vTime, '#ffc933', 0.72);
    }
    motes.draw(c, W, H, d.viralRaid ? 0.8 : 0.45);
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
    const locked = ready && d.focus > 0.82 && !blocked;
    const focus = blocked ? pink : locked ? '#ffd858' : ready ? mint : cream;
    if(d.hold&&thumbnails.length<d.takes.length){
      const shot=document.createElement('canvas');
      const density=256/Math.max(a,b);
      shot.width=Math.round(a*density);shot.height=Math.round(b*density);
      shot.getContext('2d').drawImage(cv,left*scale,up*scale,a*scale,b*scale,0,0,shot.width,shot.height);
      thumbnails.push(shot);drag=null;
      const grade = d.takes.at(-1);
      if (grade >= 2) {
        hitstop.hit(d.viralRaid ? 0.065 : 0.038);
        shell.audio.comboChime(Math.max(1, d.sharpChain), { base: 523 });
        if (d.viralRaid) {
          rainbowT = 0.9;
          shell.audio.fever(true);
          flash.trigger('#ff63d2', 0.42, 0.28);
          callouts.show('VIRAL REEL!', { color: '#ffc933', sub: 'TRENDING HYPE RAID · 2× VIEWS!', size: 32, yRatio: 0.28 });
          fxParts.burst({ x: X(d.x), y: Y(d.y), count: 44, speed: [120, 420], life: [0.55, 1.1], size: [5, 10], colors: ['#ff5eb8', '#ffd858', '#6bffe1', '#9b7dff', '#fffaf0'], gravity: 240, shape: 'star', spin: 8, stroke: '#170a36' });
        } else {
          flash.trigger(grade === 3 ? '#ffd858' : '#6bffe1', 0.26, 0.16);
          if (d.sharpChain === 2 && d.takes.length < 3) {
            callouts.show('FOCUS SLOW-MO!', { color: '#6bffe1', sub: 'Clutch duet assist active', size: 26, yRatio: 0.26 });
          }
          fxParts.burst({ x: X(d.x), y: Y(d.y), count: 22, speed: [90, 290], life: [0.4, 0.85], size: [4, 8], colors: ['#ffd858', '#6bffe1', '#ff5eb8'], gravity: 180, shape: 'star', spin: 6, stroke: '#170a36' });
        }
        spawnReactions(grade, d.viralRaid);
      } else {
        shell.audio.sfx('click');
      }
      shell.haptic(d.viralRaid ? [14, 30, 18] : 10);
    }
    // Live smooth golden focus lock glow inside the viewfinder
    if (ready && d.focus > 0.2 && !blocked) {
      drawGlow(c, X(d.x), Y(d.y), Math.max(a, b) * (0.55 + d.focus * 0.35), locked ? '#ffd858' : '#6bffe1', 0.16 + d.focus * 0.28);
    }
    c.fillStyle='#160a2658';c.beginPath();c.rect(r.x,r.y,w,h);c.rect(left,up,a,b);c.fill('evenodd');
    // Luminous autofocus frame + sleek glowing corner brackets
    c.save();
    c.shadowColor = focus;
    c.shadowBlur = locked ? 18 : 10;
    c.strokeStyle = locked ? 'rgba(255, 224, 112, 0.85)' : 'rgba(255, 255, 255, 0.55)';
    c.lineWidth = locked ? 2.2 : 1.2;
    c.strokeRect(left, up, a, b);
    const arm = Math.max(16, Math.min(26, k * 0.065));
    c.strokeStyle = focus;
    c.lineWidth = locked ? 4.5 : 3.5;
    c.lineCap = 'round';
    for (const bx of [0, 1]) for (const by of [0, 1]) {
      const cx0 = left + bx * a, cy0 = up + by * b;
      const sx = bx ? -1 : 1, sy = by ? -1 : 1;
      c.beginPath();
      c.moveTo(cx0 + sx * arm, cy0);
      c.lineTo(cx0, cy0);
      c.lineTo(cx0, cy0 + sy * arm);
      c.stroke();
    }
    // Reticle ring pulsing smoothly when focus locks
    const rr = locked ? 16 + (REDUCED ? 0 : Math.sin(vTime * 14) * 2.5) : 13;
    c.beginPath(); c.arc(X(d.x), Y(d.y), rr, 0, Math.PI * 2);
    c.lineWidth = locked ? 2.4 : 1.5; c.stroke();
    c.restore();
    rect(X(d.x)-7,Y(d.y)-1,14,2,focus);rect(X(d.x)-1,Y(d.y)-7,2,14,focus);
    // Focus lock progress bar with golden shimmer when locked
    roundRect(c, X(.1), Y(.875), w*.8, 7, 4); c.fillStyle = 'rgba(22,10,38,0.85)'; c.fill();
    roundRect(c, X(.1), Y(.875), Math.max(4, w*.8*d.focus), 7, 4); c.fillStyle = focus; c.fill();
    if (locked) drawStarburst(c, X(.1) + w*.8*d.focus, Y(.875) + 3.5, 9, 6, '#fff8c8', '#170a36', vTime * 3);
    // Floating stream-chat heart/sparkle reactions on sharp takes
    for (const rx of reactions) {
      const a0 = clamp(rx.life / 0.35, 0, 1);
      const px = X(rx.x) + Math.sin(vTime * 4 + rx.y * 8) * 6, py = Y(rx.y);
      c.save();
      c.globalAlpha = a0;
      if (rx.kind === 'heart') {
        drawStarburst(c, px, py, 10, 6, rx.color, '#170a36', vTime * 2);
        c.fillStyle = '#fffaf0';
        c.font = '900 11px "AK Display",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('♥', px, py + 0.5);
      } else {
        c.font = '900 11px "AK Display",sans-serif';
        const tw = c.measureText(rx.text).width + 16;
        roundRect(c, px - tw / 2, py - 11, tw, 22, 11);
        c.fillStyle = 'rgba(20, 9, 44, 0.86)'; c.fill();
        c.strokeStyle = rx.color; c.lineWidth = 2; c.stroke();
        c.fillStyle = rx.color; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(rx.text, px, py + 0.5);
      }
      c.restore();
    }
    const status=d.hold?(d.viralRaid?'VIRAL REEL! 2× RAID!':['Missed','Soft focus','Wide shot','Perfect take'][d.takes.at(-1)]):blocked?'Lose the red bot':ready?(locked?'LOCKED! Release now!':'Hold steady...'):d.slowMo>0?'SLOW-MO · Frame the stars':'Frame the gold stars';
    label(status,X(.5),Y(.935),Math.min(18,h*.067),locked||d.viralRaid?'#ffd858':cream,w*.83);
    if(d.hold&&!REDUCED){
      if (d.viralRaid || rainbowT > 0) {
        const rg = c.createLinearGradient(r.x, r.y, r.x + w, r.y + h);
        rg.addColorStop(0, 'rgba(255, 94, 184, 0.34)');
        rg.addColorStop(0.5, 'rgba(255, 216, 88, 0.36)');
        rg.addColorStop(1, 'rgba(107, 255, 225, 0.34)');
        c.globalAlpha = clamp(rainbowT, 0, 1);
        rect(r.x, r.y, w, h, rg);
        c.globalAlpha = 1;
      } else {
        rect(r.x,r.y,w,h,'rgba(255,235,190,'+Math.max(0,d.hold-.44)*2+')');
      }
    }
    fxParts.draw(c);
    flash.draw(c, W, H);
    callouts.draw(c, W, H);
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
  return {start,paint,cancel,blur,get active(){return Boolean(d);},get data(){return d;},step(dt,auto){
    if(!d)return;
    vTime += dt;
    motes.update(dt, d.viralRaid ? 1.8 : 1);
    flash.update(dt);
    callouts.update(dt);
    fxParts.update(dt);
    if (rainbowT > 0) rainbowT = Math.max(0, rainbowT - dt * 1.1);
    for (let i = reactions.length - 1; i >= 0; i--) {
      reactions[i].y -= reactions[i].vy * dt;
      reactions[i].life -= dt;
      if (reactions[i].life <= 0) reactions.splice(i, 1);
    }
    const fdt = hitstop.step(dt) ? dt * 0.12 : dt;
    rollFilm(d, fdt, auto);
    if(d.done){const reel=d;cancel();finish(reel);}
  }};
}
