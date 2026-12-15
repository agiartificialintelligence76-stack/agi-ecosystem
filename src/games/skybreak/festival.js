import * as pc from 'playcanvas';
import { REDUCED, REWORK, TOUCH } from '../kit/env.js';
import { Dragon } from './dragon.js';
import './festival.css';

const { sin, cos, PI } = Math;
function child(parent, name) {
  const n = new pc.Entity(name);
  parent.addChild(n);
  return n;
}

// The procession is built as linked parade lanterns on a travelling sine
// wave. Reuse three meshes along the spine, even when the camera gets close.
function lantern(r, dragon, input) {
  const rig = child(r.scene.contentRoot, 'Lóng');
  const mat = (hex, emissive=.29) => r.solid(hex,{emissive,metalness:.31,gloss:.68});
  const vermilion = mat('#e92e14'), brass = mat('#ffaf19',.82), jade = mat('#067670');
  const ivory = mat('#fff6ce',.93), ink=mat('#180e25',.08), coral=mat('#ff7042',.64);
  const head = child(rig, 'New moon');
  const ball = (x,y,z,sx,sy,sz) => ({x,y,z,sx,sy,sz,shape:'sphere'});
  const mirrored = (...parts) => parts.flatMap(p=>[p,{...p,x:-p.x,rz:-(p.rz||0),ry:-(p.ry||0)}]);
  const fin = (x,y,z,sx,sy,sz,rx,rz)=>({shape:'cone',x,y,z,sx,sy,sz,rx,rz});
  const part = (name,m,...shapes) => r.addParts(name,shapes,m,head);
  part('Mask',vermilion,ball(0,0,0,1.75,1.36,1.5),ball(0,-.13,.8,1.05,.54,1.16),
    ball(0,-.55,.72,.98,.32,.96),...mirrored(fin(.8,.52,-.36,.48,1.3,.45,-56,-42)));
  part('Flaming mane',coral,...mirrored(...Array.from({length:5},(_,i)=>
    fin(.7+.27*sin(i*.61),.55-.27*i,-.3,.5,1.38,.6,-70+i*9,-23-21*i))));
  part('Ruff',jade,ball(0,.36,-.54,1.9,1.25,1),
    ...mirrored(fin(.68,.04,-.74,.76,1.82,.7,-107,-72),fin(.47,-.72,.66,.21,.83,.31,164,-13)),
    fin(0,-.83,.69,.44,1.12,.43,193,0),ball(0,-.05,1.24,1,.37,.29));
  part('Pearl',ivory,...mirrored(ball(.54,.11,.52,.59,.6,.57),
    fin(.36,-.41,1.04,.135,.42,.13,183,8)),ball(0,.69,.26,.31,.32,.31));
  part('Ink',ink,...mirrored(ball(.53,.09,.74,.33,.36,.19),ball(.26,.045,1.34,.17,.13,.09)),
    ball(0,-.42,.82,.89,.24,.83));
  part('Catchlights',ivory,...mirrored(ball(.47,.16,.82,.12,.12,.05)));
  const whiskers=[];
  for(let i=0;i<15;i++) {
    const a=i/14;
    whiskers.push({...ball(.33+1.26*a,-.15-.24*sin(a*PI*1.55),1.14-.78*a*a,.24-.06*a,.071-.045*a,.085),
      rz:-48*cos(a*PI*1.55),ry:33*a});
  }
  part('Filigree',brass,...mirrored(
    {...ball(.57,.43,.56,.92,.22,.45),rz:23},
    fin(.53,.91,-.17,.34,1.63,.29,-33,-14),fin(.86,1.02,-.37,.2,1,.19,-38,-60),
    {...ball(.69,-.22,.41,.64,.18,.7),rz:14},...whiskers));
  const core=r.merged([ball(0,0,0,1.13,1,1.24)]);
  const ribs=r.merged([ball(0,0,.06,1.18,1.04,.25),ball(0,-.3,0,.93,.53,1.09),
    ...mirrored(fin(.49,-.1,-.22,.13,.5,.41,-142,-44))]);
  const crest=r.merged([fin(0,.49,-.11,.53,.83,.64,-34,0)]);
  const segments=Array.from({length:16},(_,i)=>{
    const joint=child(rig,'Scale');
    r.meshEntity('Lacquer',core,i%3===2 ? jade : vermilion,joint);
    r.meshEntity('Gold bands',ribs,brass,joint);
    r.meshEntity('Crest',crest,i%3===2 ? coral : jade,joint);
    return joint;
  });
  const tail=segments.at(-1);
  r.addParts('Fan',[fin(0,.24,-1,.91,2.3,.46,-66,0),
    ...mirrored(fin(.53,0,-1,.69,2.6,.64,-94,29))],coral,tail);
  const trail = r.merged([{shape:'gem',sx:.17,sy:.32,sz:.17}]);
  const notes=Array.from({length:16},(_,i)=>r.meshEntity('Spark',trail,i%2 ? brass : ivory,r.scene.contentRoot));
  let load=0;
  return (p,menu,dt)=>{
    const t=REDUCED?0:r.time;
    const yaw=menu ? -.46 : input.yaw;
    const narrow=r.scene.graphicsDevice.canvas.clientWidth<500;
    const profile=menu ? narrow ? .49 : .57 : .88;
    load+=((dragon.ride ? 1 : 0)-load)*(1-Math.exp(-12*dt));
    rig.setPosition(p.x,p.y,p.z);
    rig.setEulerAngles(0,yaw*180/PI,0);
    rig.setLocalScale(profile,profile,profile);
    const phase=t*(2.9+load*1.25);
    function point(d) {
      if(menu) return new pc.Vec3((narrow ? 1.38 : 1.48)+.095*sin(t)-d*.61+.41*sin(d*.7),
        1.78+.15*sin(t*2-d)+2.18*sin(d*.35),-.95-d*.33);
      const wave=sin(phase*.73-d*.81);
      const side=(1-load)*((narrow?2.15:2.92)+.37*wave-d*.3);
      const y=(2.15+.22*sin(phase-d*.68)+d*.23)*(1-load)-load*(.43+d*.14);
      const forward=-1.43-d+load*(1.36*d-.16);
      return new pc.Vec3(side+wave*d*.15,y+.41*sin(d*.75)*sin(phase),forward);
    }
    head.setLocalPosition(point(0));
    head.setLocalEulerAngles(9+6*cos(phase),-39-119*load,8*sin(phase));
    let previous=point(.2);
    for(const [i,joint] of segments.entries()) {
      const ratio=1-i*.033;
      const pos=point(.86+i*(.69-.009*i));
      const l=pos.distance(previous);
      joint.setLocalPosition(pos);
      joint.setLocalScale(ratio,ratio,Math.max(l*1.34,.71));
      const dir=previous.clone().sub(pos);
      joint.setLocalEulerAngles(-Math.atan2(dir.y,Math.hypot(dir.x,dir.z))*180/PI,Math.atan2(dir.x,dir.z)*180/PI,0);
      previous=pos;
    }
    const target=dragon.ride?.target || (dragon.down && dragon.aim(p,dragon.beat.skip));
    for(let i=0;i<notes.length;i++) {
      const n=notes[i], u=(i/notes.length+t*.22)%1;
      n.enabled=!!target && !menu;
      if(!n.enabled) continue;
      n.setPosition(p.x+(target.x-p.x)*u,p.y+.58+(target.y-p.y)*u+9*u*(1-u),
        p.z+(target.z-p.z)*u);
      n.setEulerAngles(0,t*170+i*38,20);
    }
  };
}

function make(parent,tag,cls,txt='') {
  const el=document.createElement(tag); el.className=cls; el.textContent=txt; parent.append(el); return el;
}
export function createFestival({world,physics,renderer,input,sound,flight,toast,qa,award}) {
  const link=make(document.querySelector('.title-bar'),'a','exit-pill sb-edition',REWORK?'CLASSIC':'DRAGON LINE');
  link.href=REWORK?'?classic':location.pathname;
  if(!REWORK)return null;
  const dragon=new Dragon(world,physics.platforms);
  const draw=lantern(renderer,dragon,input);
  document.querySelector('.kicker b').textContent='DRAGON LINE';
  document.querySelector('.help-note').prepend('Hold DRAGON or F. Release on gold to leap two roofs. Chain three to vault up to four! Red misses. Aim again after you land. Jump or swing to break free. ');
  const button=make(document.body,'button','sb-dragon');
  const label=make(button,'span','sb-note');
  const track=make(button,'span','sb-tempo');
  const goal=make(track,'span','sb-gold');
  const cursor=make(track,'span','sb-pick');
  button.hidden=true;
  button.setAttribute('aria-label','Hold for dragon leap. Release on gold.');
  const press=()=>{if(input.active && !dragon.ride)dragon.press()};
  const release=()=>input.active ? dragon.release() : dragon.cancel();
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);press()};
  button.onpointerup=release;
  button.onpointercancel=()=>dragon.cancel();
  button.oncontextmenu=e=>e.preventDefault();
  addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat&&!e.metaKey&&!e.ctrlKey)press()});
  addEventListener('keyup',e=>{if(e.code==='KeyF')release()});
  return {
    report(){return ' · '+dragon.hits+' perfect leaps · best chain '+dragon.best},
    reset(recover=false) {
      const {hits,best}=dragon;
      dragon.reset();
      if (recover) {dragon.hits=hits; dragon.best=best;}
    },
    step(controls,dt,demo) {
      const p=physics.player;
      const cue=dragon.beat.good;
      const event=dragon.step(physics,dt,controls,demo);
      if (!cue && dragon.down && dragon.beat.good) sound.tone(854,.09,'sine',.05,988);
      if (dragon.ride || dragon.down) {
        const target=dragon.ride?.target || dragon.aim(p,2);
        if (target && Math.hypot(p.x-target.x,p.z-target.z)>1.75 && !input.drag) {
          const diff=Math.atan2(p.x-target.x,p.z-target.z)-input.yaw;
          input.yaw+=Math.atan2(sin(diff),cos(diff))*(1-Math.exp(-dt*(REDUCED?3:5.2)));
        }
      }
      switch(event?.kind) {
        case 'miss': toast(event.burnout?'TOO HOT!  TRY GOLD':'LAND TO RECHARGE');sound.play('crumble');break;
        case 'launch':
          flight.open=false;
          sound.tone(124,.47,'triangle',.064,event.perfect?1260:560);
          if(!REDUCED && renderer.quality!=='low')renderer.burst(p.x,p.y,p.z,'#ffac2e',.78,.63);
          break;
        case 'arrive':
          if(event.rose) {
            const note=[392,440,523,587,659][dragon.streak%5];
            sound.tone(note,.57,'triangle',.054,note);
            sound.tone(note*1.5,.52,'sine',.06,note*1.5,.055);
            if(dragon.streak===3 && !qa && !demo && !window.__auto)award('skybreak');
            if(!REDUCED && renderer.quality!=='low')renderer.burst(p.x,p.y,p.z,'#ff5135',.46,.27);
          }
          break;
      }
      return event?.driven;
    },
    draw(state,dt) {
      if(!input.active)dragon.cancel();
      button.hidden=state!=='playing';
      draw(physics.player,state==='menu',dt);
      if(button.hidden)return;
      const b=dragon.beat, ride=dragon.ride;
      const name=ride ? (ride.bonus?'PERFECT':'LEAP') : dragon.down ?
        b.good?'RELEASE!': b.skip===0?'HOT!':'HIT GOLD' : (TOUCH?'HOLD ':'F  ')+'DRAGON';
      const txt=name+(dragon.streak?'  ×'+dragon.streak:'');
      if(label.textContent!==txt)label.textContent=txt;
      button.classList.toggle('lit',b.good || !!ride?.bonus);
      goal.style.left=(b.perfect-b.half)*100+'%';
      goal.style.width=b.half*200+'%';
      cursor.style.left=b.marker*100+'%';
    }
  };
}
