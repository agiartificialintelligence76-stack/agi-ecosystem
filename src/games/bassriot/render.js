import { REDUCED, DEMO } from '../kit/env.js';
import { Hitstop, Flash, AmbientMotes, drawSpeedLines, drawGlow, drawStarburst } from '../kit/fx.js';
import { target, isOverdrive, PERFECT, PARRY } from './rules.js';

const { PI, sin, cos, max, min, abs } = Math;
const tau = PI*2, cyan='#2ffafa', yellow='#ffce26', red='#ff3559', paper='#fffbe9', ink='#110823';
const clamp = (a,x,b) => max(a,min(x,b));
const palette = [paper, yellow, '#ff2c7c', cyan];

function ring(c,x,y,r,color,width,start=0,end=tau) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath(); c.arc(x,y,r,start,end); c.stroke();
}

function lettering(c, text, x,y, size, color=paper, tilt=0) {
  c.save();
  c.translate(x,y); c.rotate(tilt); c.transform(1,0,-.18,1,0,0);
  c.font = '900 ' + size + 'px "AK Display", sans-serif';
  c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
  c.lineWidth = max(3, size*.2); c.strokeStyle = ink;
  c.strokeText(text,0,size*.1); c.strokeText(text,0,0);
  c.fillStyle=color; c.fillText(text,0,0);
  c.restore();
}

function impact(c,x,y,size,p,perfect) {
  if(REDUCED) return;
  c.save(); c.translate(x,y);
  c.globalAlpha = 1 - p*p;
  for(let i=0;i<15;i++) {
    const a = i*2.4;
    const length = (.57+.25*sin(i*11.2))*size;
    const d = length*(1-(1-p)**3);
    c.rotate(a);
    c.fillStyle = palette[i%4];
    c.beginPath();
    c.moveTo(d*.89,-1);
    c.lineTo(d+length*.45,0);
    c.lineTo(d*.87,4);
    c.fill();
    c.rotate(-a);
  }
  if(p<.52) {
    c.rotate(-p*.35);
    c.scale(size*(1-p*1.75),size*(1-p*1.75));
    for(const [scale,col] of [[.96,perfect?yellow:red],[.72,paper]]) {
      c.fillStyle = col;
      c.beginPath();
      for(let i=0;i<24;i++) {
        const r = scale*(i%2 ? .22 : .53+.21*sin(i*11.2));
        c.lineTo(cos(i*tau/24)*r,sin(i*tau/24)*r);
      }
      c.fill();
    }
  }
  c.restore();
}

// Tapered brush trail along the arc of an attack or the retreating feet.
function trail(c,a,b,thick,color) {
  const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
  if(length < 1) return;
  c.save();
  c.translate(a.x,a.y); c.rotate(Math.atan2(dy,dx));
  for (let i=0;i<3;i++) {
    const k=i===0 ? 1 : i===1 ? .55 : .12;
    c.fillStyle=i===1?paper:color;
    c.beginPath();
    c.moveTo(0,0);
    c.quadraticCurveTo(.6*length,-thick*(2+k),length,-thick*k);
    c.lineTo(length,thick*k);
    c.quadraticCurveTo(.65*length,-thick,0,0);
    c.fill();
    c.translate(-length*.11,thick*.55);
  }
  c.restore();
}

// Two streams of notes converge exactly at each audible downbeat.
function beatRail(c,x,y,width,beat) {
  const near = abs(beat-Math.round(beat))<=PERFECT;
  const pulse = REDUCED ? 0 : Math.exp(-7*(beat-Math.floor(beat)));
  c.save(); c.translate(x,y);
  const half=width*.5, spacing=half/3;
  const fade=c.createLinearGradient(-half,0,half,0);
  for (const [p,col] of [[0,'#16082500'],[.18,'#160825cc'],[.5,'#160825'],[.82,'#160825cc'],[1,'#16082500']]) fade.addColorStop(p,col);
  c.fillStyle=fade; c.fillRect(-half,-10,width,20);
  c.fillStyle='#faf2dc8a'; c.fillRect(-half*.93,-1,width*.93,2);
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      const distance=i+Math.ceil(beat)-beat;
      c.save(); c.translate(distance*side*spacing,0);
      c.globalAlpha=clamp(0,3-distance,1);
      c.fillStyle=i===0?cyan:paper;
      c.transform(1,0,-.23,1,0,0);
      c.fillRect(-3,-7,6,14); c.restore();
    }
  }
  c.rotate(PI/4);
  const r=12+pulse*3;
  c.fillStyle=near?yellow:ink; c.strokeStyle=near?paper:cyan; c.lineWidth=3;
  c.fillRect(-r,-r,r*2,r*2); c.strokeRect(-r,-r,r*2,r*2);
  c.fillStyle=near?ink:cyan; c.fillRect(-4,-4,8,8);
  c.restore();
}

export async function createRenderer(canvas, overlay, controls) {
  const gl = canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'});
  const scene = gl ? (await import('./stage.js')).createStage(canvas, gl) : (await import('./fallback.js')).createFallback(canvas);
  const project=scene.project;
  const c=overlay.getContext('2d');
  let w=0,h=0,u=1;
  const effects=[];
  const hitstop = new Hitstop();
  const flash = new Flash();
  const motes = new AmbientMotes(26, { style: 'embers', colors: ['#ffce26', '#2ffafa', '#ff2c7c', '#fffbe9'], seed: 2049 });
  let call=null, counter=null, visualBeat=null;
  function reset() {
    call=counter=null;
    visualBeat=null;
    effects.length=0;
    hitstop.clear();
    flash.clear();
    scene.reset?.();
  }
  function event(e) {
    const line=(text,color,duration)=>({ text, color, start:e.beat, duration });
    if(e.type==='wave') {
      if(e.wave>1) call=line(e.boss?'HEADLINER':'WAVE '+e.wave,e.boss?yellow:paper,1.55);
    } else if(e.type==='ready') call=line('SPIN READY',cyan,1.44);
    else if(e.type==='overdriveReady') call=line('BASS DROP READY!',yellow,1.55);
    else if(e.type==='drop') {
      call=line('ENCORE OVERDRIVE · 2×',yellow,1.65);
      hitstop.hit(.072);
      flash.trigger('#ffce26', .42, .24);
    } else if(e.type==='rankUp') {
      call=line('STYLE ' + e.rank + '!', e.rank==='SSS'||e.rank==='S' ? yellow : cyan, 1.15);
      if (e.rank==='S'||e.rank==='SSS') flash.trigger('#ffce26', .2, .15);
    } else if(e.type==='spin') {
      call=line('BASS DROP!',yellow,1);
      hitstop.hit(.062);
      flash.trigger('#2ffafa', .3, .18);
    } else if(e.type==='parry') {
      call=line('COUNTER!',cyan,.88);
      hitstop.hit(.052);
      flash.trigger('#2ffafa', .26, .16);
    } else if(e.type==='evade') counter=e.perfect ? line('MOONWALK!',yellow,.93) : line('SLIPPED',cyan,.76);
    else if(e.type==='miss') counter=line(e.action==='parry'?'EARLY':'MISS',red,.69);
    else if(e.type==='hit' && e.action!=='spin') {
      counter=line(e.perfect?(e.encore?'ENCORE PERFECT!':'PERFECT!'):'HIT',e.perfect?yellow:paper,.82);
      if (e.perfect) hitstop.hit(.038);
    } else if(e.type==='hurt') {
      counter=line('OUCH!',red,.92);
      flash.trigger('#ff3559', .26, .18);
    } else if(e.type==='ko') {
      hitstop.hit(.048);
      flash.trigger('#ff2c7c', .18, .14);
    }
    if(e.type==='hurt'||e.type==='ko'||e.type==='spin'||e.type==='hit'||e.type==='drop') {
      scene.impact?.(e.type==='drop' ? 2.5 : e.type==='spin' ? 2 : e.type==='hit' ? (e.perfect ? .9 : .55) : 1);
    }
    if(['swing','dodge','hurt','hit','ko','spin','parry','drop'].includes(e.type)) effects.push(e);
  }

  function marker(e,beat,aimed) {
    const height=e.kind==='boss'?2.65:e.kind==='heavy'?2.17:1.93;
    const head=project(e.x,height,e.z);
    const base=project(e.x,0,e.z);
    if(e.attackAt!==null) {
      const t=e.attackAt-beat;
      const now=t<=PARRY;
      const color=now?yellow:red;
      const x=clamp(35,head.x,w-35), y=clamp(h*.135,head.y-26*u,h*.76);
      const r=(REDUCED?18:16+clamp(0,t,2)*6)*u;
      c.fillStyle=ink;
      c.beginPath(); c.arc(x,y,14*u,0,tau); c.fill();
      ring(c,x,y,r,ink,6*u);
      ring(c,x,y,r,color,3.8*u);
      lettering(c,'!',x,y,19*u,color);
      if(now || e.armor) lettering(c,now?'NOW!':e.followUp?'AGAIN':'GUARD',x,y-29*u,13*u,color,-.05);
    }
    if(aimed || e.attackAt!==null) {
      const r=clamp(16,(base.y-head.y)*.31,51);
      c.save(); c.translate(base.x,base.y); c.scale(1,.46);
      for(let i=0;i<4;i++) {
        const a=i*PI/2+(REDUCED?0:beat*.7);
        ring(c,0,0,r,ink,7,a,a+1.2);
        ring(c,0,0,r,e.attackAt!==null?red:yellow,4,a,a+1.2);
      }
      c.restore();
    }
    if(e.hp<e.maxHp || e.kind==='boss') {
      const length=(e.kind==='boss'?75:35)*u;
      c.fillStyle=ink;
      c.fillRect(head.x-length*.5-1,head.y-5*u,length+2,6*u);
      c.fillStyle=e.kind==='boss'?yellow:red;
      c.fillRect(head.x-length*.5,head.y-4*u,length*e.hp/e.maxHp,3*u);
    }
  }

  function frame(state,beat,dt,dx,dz) {
    if(w!==overlay.clientWidth || h!==overlay.clientHeight) {
      w=overlay.clientWidth; h=overlay.clientHeight;
      const ratio=min(2,devicePixelRatio,1920/max(w,h));
      u=clamp(.72,min(w/560,h/675),1.45);
      overlay.width=w*ratio; overlay.height=h*ratio;
      c.setTransform(ratio,0,0,ratio,0,0);
    }
    const frozen = hitstop.step(dt);
    if (!frozen || visualBeat === null) visualBeat = beat;
    const drawBeat = visualBeat;
    const encore = isOverdrive(state);
    flash.update(dt);
    motes.update(dt, encore ? 2.4 : 1);
    scene.frame(state,drawBeat,frozen ? 0 : dt);
    c.clearRect(0,0,w,h);
    motes.draw(c, w, h, encore ? .72 : .42);
    if (encore && !state.over) {
      const pulse = .55 + .45 * Math.exp(-6 * (beat - Math.floor(beat)));
      drawSpeedLines(c, w, h, beat * .5, yellow, .55 * pulse);
      drawSpeedLines(c, w, h, beat * .5 + .4, '#ff2c7c', .3 * pulse);
    }
    const hero=state.hero, chosen=target(state,dx,dz);
    const feet=project(hero.x,0,hero.z);
    const pos=project(hero.x,1.12,hero.z);
    const unit=clamp(25,feet.y-pos.y,105);
    if(!state.over) {
      if (encore) drawGlow(c, pos.x, pos.y, unit * 1.45, yellow, .42);
      c.save(); c.translate(feet.x,feet.y); c.scale(1,.46);
      ring(c,0,0,unit*.67,ink,5*u);
      ring(c,0,0,unit*.67,encore ? yellow : cyan,2.8*u);
      if (encore) ring(c,0,0,unit*(.92 + .18*sin(beat*6)),'#ff2c7c',2.4*u);
      c.restore();
    }
    for(const e of state.enemies) if(e.hp) marker(e,beat,chosen===e);
    for(let i=effects.length-1;i>=0;i--) {
      const e=effects[i], p=max(0,(beat-e.beat)/.82);
      if(p>=1) {effects.splice(i,1); continue;}
      const q=project(e.x,e.type==='dodge' ? .19 : 1.15,e.z);
      c.save();
      c.globalAlpha=clamp(0,2-2*p,1);
      if(!REDUCED && (e.type==='swing'||e.type==='dodge'||e.type==='parry')) {
        trail(c,q,e.type==='dodge'?feet:pos,unit*(1-p)*.17,cyan);
      } else if(e.type==='hit'||e.type==='hurt') {
        impact(c,q.x,q.y,unit*1.5,p,e.perfect);
        if(e.type==='hurt') {
          const shade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,max(w,h)*.64);
          shade.addColorStop(.22,'#ff265000'); shade.addColorStop(1,REDUCED?'#ff26505a':'#ff2650cc');
          c.fillStyle=shade;c.fillRect(0,0,w,h);
        } else {
          lettering(c,'+'+e.points,clamp(33,q.x+22*u,w-33),q.y-unit*(REDUCED ? .5 : .4+p*.84),16*u,e.perfect?yellow:paper,-.09);
        }
      } else if(e.type==='ko') {
        lettering(c,'KO!',clamp(40,q.x-24*u,w-40),q.y+unit*.45,24*u,yellow,-.15);
      } else if(e.type==='spin') {
        c.translate(q.x,q.y); c.scale(1,.48);
        const radius = (REDUCED?3:1+6*p)*unit;
        ring(c,0,0,radius,paper,10*(1-p));
        ring(c,0,0,radius*.87,cyan,24*(1-p));
        ring(c,0,0,radius*.7,yellow,6*(1-p));
      } else if(e.type==='drop') {
        if (!REDUCED && p < .45) drawStarburst(c, q.x, q.y, unit * (1.2 + p * 3.4), 14, yellow, ink, p * 2.4);
        c.translate(q.x,q.y); c.scale(1,.48);
        const radius = (REDUCED?3.6:1.2+8.2*p)*unit;
        ring(c,0,0,radius,paper,14*(1-p));
        ring(c,0,0,radius*.84,yellow,28*(1-p));
        ring(c,0,0,radius*.64,'#ff2c7c',12*(1-p));
        ring(c,0,0,radius*.48,cyan,7*(1-p));
      }
      c.restore();
    }
    flash.draw(c, w, h);
    if(state.over) return;
    const portrait = h>w;
    const railY = DEMO ? h-29 : controls.offsetTop - (h<550 ? 22 : 31);
    beatRail(c,w/2,railY,min(w*.78,410),beat);
    if (counter && beat<counter.start+counter.duration) {
      lettering(c,counter.text,w/2,railY-36*u,21*u,counter.color,-.07);
    }
    if (beat<0) {
      lettering(c,String(Math.ceil(-beat)),w/2,h*.38,78*u,yellow,-.08);
      lettering(c,'HIT ON THE BEAT',w/2,h*.38+57*u,20*u,paper,-.05);
    } else if (call && beat < call.start+call.duration) {
      lettering(c,call.text,w/2,h*(portrait ? .255 : .21),min(41*u,w*.075),call.color,-.07);
    }
  }
  return { frame, event, reset, project };
}
