import { CAN_FULLSCREEN, CAN_VIBRATE, DEMO, QUERY, REDUCED, SEED, TOUCH } from '../../kit/env.js';
import { cast } from '../../kit/cast.js';
import { settings, gameStore } from '../../kit/store.js';
import { award } from '../../trophies.js';
import { clamp, dailySeed, FINISH, LEG, pilot, start, STEP, update, zone, ZONES, FLOOR, CEILING, WIDTH } from './rules.js';
import { createView } from './render.js';
import { createSound } from './sound.js';
import { commentary, shareText } from './lines.js';
import './style.css';

const el=name=>document.getElementById('tw-'+name);
const root=document.getElementById('tw');
root.hidden=false;
const canvas=el('sky');
const draw=createView(canvas,REDUCED);
const sound=createSound();
// Rider and dragon share a lap portrait. Pose changes follow the last ring
// and the active boost. Pause and retry never rely on a wall-clock timer.
const crew=cast('skybreak');
const portrait=document.createElement('canvas');
portrait.width=420;
portrait.height=294;
portrait.className=DEMO?'tw-crew tw-film':'tw-crew';
portrait.setAttribute('aria-hidden','true');
portrait.hidden=true;
if(DEMO) root.append(portrait);
else document.querySelector('.tw-stats').prepend(portrait);
let previousPose=-1;
function paintCrew(s) {
  if(!crew.image?.complete || !crew.image.naturalHeight)return;
  const recent=s.last && (s.tick-s.last.at)*STEP<.72;
  const cheers=recent && (s.last.center || s.last.gold || s.last.rescued);
  const rider=s.hurt || s.burst ? 2 : cheers ? 1 : 0;
  const dragon=s.hurt || s.health===1 && !cheers ? 5 : cheers || s.burst ? 4 : 3;
  const pose=rider*6+dragon;
  if(previousPose===pose)return;
  const ctx=portrait.getContext('2d');
  ctx.clearRect(0,0,420,294);
  crew.draw(ctx,rider,147,147,292);
  crew.draw(ctx,dragon,322,196,196);
  previousPose=pose;
  if (!REDUCED && !DEMO && (cheers || s.hurt)) {
    portrait.classList.remove('tw-bounce');
    void portrait.offsetWidth;
    portrait.classList.add('tw-bounce');
  }
}
const save=gameStore('skybreak:tailwind');
const modes={rally:'Rally',daily:'Daily Run',roam:'Free Flight'};
const format=n=>n.toLocaleString('en-US');
const held=new Set();
let screen='title', previous='title', flight=null, drag=null, target=null, roll=false;
let last=performance.now(), clock=0, elapsed=0, dirty=true, popUntil=0;
const label=(name,str)=>{
  const node=el(name);
  if(node.textContent!==str) node.textContent=str;
};
const pref=options=>{
  sound.mute(!options.sound || DEMO);
  sound.music(options.music && !DEMO);
  el('mute').setAttribute('aria-pressed',String(options.sound));
  el('music').setAttribute('aria-pressed',String(options.music));
  label('music',options.music?'Music on':'Music off');
};
pref(settings.get());
settings.on(pref);

function resetInput(){
  held.clear();roll=false;target=null;drag=null;
  el('stick').hidden=true;
}
function show(next){
  resetInput();
  previous=screen;
  screen=next;
  portrait.hidden=next!=='run';
  const modal=['hold','result','help'].includes(screen);
  el('scrim').hidden=!modal;
  el('scrim').classList.toggle('tw-finale',next==='result' && flight.won);
  el('options').hidden=DEMO || next==='run';
  for(const id of ['title','hud','hold','result','help']) {
    el(id).hidden=DEMO || (id==='hud'?next!=='run':next!==id);
  }
  if(modal) el('scrim').scrollTop=0;
  if(!DEMO) sound.scene(next==='result'?(flight.won?'win':'over'):modal?'pause':next);
  dirty=true;
  last=performance.now();
  if(document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function nameOf(s) {return modes[s.mode]+(s.day?' / '+s.day:'');}
function title(){
  flight=null;
  const best=save.best('rally');
  label('invite',best?'Rally best  \u00b7  '+format(best):'Find six hatchlings. Lead them home.');
  show('title');
}
function begin(mode,retry=false){
  // Retrying reuses the exact course, including a daily that ran past midnight.
  const options=retry?{seed:flight.seed,day:flight.day}
    :mode==='daily'?dailySeed():{seed:SEED || (DEMO?7:crypto.getRandomValues(new Uint32Array(1))[0])};
  flight=start({mode,...options});
  elapsed=0;
  popUntil=0;
  label('pop','');label('mode',nameOf(flight));
  label('quit',mode==='roam'?'Finish flight':'Return to title');
  show('run');
  if(!DEMO) {
    document.dispatchEvent(new CustomEvent('skybreak:run'));
    sound.cue('start');
  }
}
function result(){
  const s=flight;
  if(DEMO){begin('rally');return;}
  const key=s.mode==='daily'?'day-'+s.day:s.mode;
  const {best,isBest}=save.recordBest(key,s.score);
  label('label',nameOf(s));
  label('finish',s.mode==='roam'?'Touchdown':s.won?(s.home===6?'All home!':'Finish!'):'Wings down');
  label('total',format(s.score));
  label('best',isBest?'New local best':'Local best  \u00b7  '+format(best));
  label('count',s.home+(s.mode==='roam'?'':' / 6'));
  label('center',String(s.perfect));
  label('streak',String(s.best));
  label('line','AGI-1  /  '+commentary(s));
  label('share','Share');
  label('again',s.mode==='daily'?'Retry daily':'Fly again');
  el('copy').hidden=true;
  show('result');
}
async function share(){
  const text=shareText(flight);
  try {
    if(navigator.share) {await navigator.share({text});return;}
    await navigator.clipboard.writeText(text);
    label('share','Copied!');
  } catch(error) {
    if(error.name==='AbortError')return;
    el('copy').value=text;el('copy').hidden=false;el('copy').select();
  }
}

function pop(message,loss=false) {
  const node=el('pop');
  node.classList.toggle('tw-loss',loss);
  node.classList.remove('tw-show');
  void node.offsetWidth;
  node.textContent=message;
  node.classList.add('tw-show');
  popUntil=flight.t+1;
}
function signal(e) {
  const s=flight;
  sound.cue(e.kind,s.combo);
  if(e.gold) sound.cue('feather');
  if(e.rescued && s.home>=3 && s.mode!=='roam') award('skybreak');
  if(e.kind==='hit') pop(s.mode==='roam'?'MISS':'MISS  -1',true);
  else if(e.kind==='flare') pop('SKYBREAK  \u00d72');
  else if(e.kind==='skip') pop('SEA SKIP  +75');
  else if(e.points) {
    const phrase=e.rescued?e.rescued+' HOME':e.gold?'HATCHLING!':e.kind==='checkpoint'?'SANCTUARY':
      e.save?'SAVED':e.center?'PERFECT':s.combo>=3?s.combo+' STREAK':'RING';
    pop(phrase+'  +'+e.points);
  }
  if(CAN_VIBRATE && !REDUCED && ['hit','flare','checkpoint'].includes(e.kind) && settings.get().haptics)
    navigator.vibrate(e.kind==='hit'?45:22);
}
const route=[...document.querySelectorAll('.tw-route i')];
const fuel=document.querySelector('.tw-fuel i');
function instruments(s,hint){
  const endless=s.mode==='roam';
  label('region',ZONES[zone(s)]);
  label('track',endless?'Free  /  '+s.hit+' rings':(s.mode==='daily'?'Daily':'Ring')+'  '+Math.min(FINISH,s.index+1)+' / '+FINISH);
  label('score',format(s.score));
  label('hearts',endless?'\u221e':'\u2665'.repeat(s.health));
  label('chain',s.combo>1?s.combo+' in a row':'');
  label('pace',String(Math.round(s.speed*3.6)));
  label('rescues',s.home+(endless?'':' / 6')+' home'+(s.escorts.length?'   +'+s.escorts.length+' flying':''));
  const ready=s.charge===1;
  label('boost',s.burst?'\u00d72   '+s.burst.toFixed(1):ready?(TOUCH?'Roll!':'Space!'):'Boost');
  el('roll').classList.toggle('tw-ready',ready);
  fuel.style.setProperty('--level',String(s.burst?s.burst/3.6:s.charge));
  const row=s.course[s.index];
  const lastD=s.course[s.index-1]?.d || s.last?.d || 0;
  const progress=(s.index+(s.d-lastD)/(row.d-lastD))/LEG;
  route.forEach((node,i)=>node.style.setProperty('--level',String(clamp(progress-i,0,1))));
  const tip=s.index<2?(TOUCH?'Drag to steer':'Drag or use arrow keys')+'  \u00b7  Aim for the star'
    :row.gold?'Gold ring  \u00b7  Pick up a hatchling'
    :row.beacon?'Pink ring  \u00b7  Bring them home'
    :s.skimming?'Skimming  \u00b7  Pull up for speed'
    :ready && !s.breaks?(TOUCH?'Tap the wing':'Press Space')+'  \u00b7  Roll for double points'
    :s.index===2?'Dive low to charge your boost':'';
  label('tip',tip);
  if(s.t>=popUntil) label('pop','');
  const way=el('way');
  way.hidden=!hint || (Math.abs(hint.x)<.88 && Math.abs(hint.y)<.84);
  if(!way.hidden) {
    way.style.setProperty('left',clamp(50+hint.x*50,7,93)+'%');
    way.style.setProperty('top',clamp(50-hint.y*50,12,87)+'%');
    way.style.setProperty('--dir',(Math.atan2(-hint.y,hint.x*canvas.clientWidth/canvas.clientHeight)-Math.PI/4)+'rad');
  }
}

function pause(){
  if(screen==='run' && !DEMO) show('hold');
}
function resume(){show('run');}
function back() {
  if(screen==='help') show(previous);
  else if(screen==='hold') resume();
  else if(screen==='result') title();
  else pause();
}
const click=(name,fn)=>el(name).addEventListener('click',()=>{
  sound.unlock();
  sound.cue('select');
  fn();
});
const set=key=>settings.set({[key]:!settings.get()[key]});
const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS','KeyA','KeyD'];
function controls() {
  for(const mode of Object.keys(modes))click(mode,()=>begin(mode));
  click('mute',()=>set('sound'));
  click('music',()=>set('music'));
  el('full').hidden=!CAN_FULLSCREEN;
  click('full',async()=>{
    try {
      if(document.fullscreenElement || document.webkitFullscreenElement)
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch {el('full').hidden=true;}
  });
  click('guide',()=>show('help'));
  click('how',()=>show('help'));
  click('understood',back);
  click('pause',pause);
  click('resume',resume);
  click('restart',()=>begin(flight.mode,true));
  click('quit',()=>flight.mode==='roam'?result():title());
  click('again',()=>begin(flight.mode,flight.mode==='daily'));
  click('share',share);
  click('menu',title);
  click('roll',()=>{if(flight.charge===1)roll=true;});
  addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || e.target===el('copy')) return;
    if(e.code==='Escape' || e.code==='KeyP'){
      e.preventDefault(); if(!e.repeat)back();return;
    }
    if(e.code==='KeyM' && !e.repeat){sound.unlock();set('sound');return;}
    if(e.target.closest?.('button,a') && (e.code==='Enter' || e.code==='Space'))return;
    if(screen==='run' && arrows.includes(e.code)){
      e.preventDefault();held.add(e.code);target=null;
    } else if(e.code==='Enter' || e.code==='Space') {
      e.preventDefault();
      if(e.repeat)return;
      sound.unlock();
      if(screen==='title') begin('rally');
      else if(screen==='run')roll=true;
      else if(screen==='result')begin(flight.mode,flight.mode==='daily');
      else back();
    }
  });
  addEventListener('keyup',e=>held.delete(e.code));
  canvas.addEventListener('pointerdown',e=>{
    if(screen!=='run' || drag || e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY};
    target={x:flight.x,y:flight.y};
    const stick=el('stick');
    stick.hidden=e.pointerType==='mouse';
    stick.style.setProperty('left',e.clientX+'px');
    stick.style.setProperty('top',e.clientY+'px');
    stick.firstElementChild.style.setProperty('translate','0px 0px');
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    if(!target)target={x:flight.x,y:flight.y};
    const scale=34/Math.min(innerWidth,innerHeight,720);
    target.x=clamp(target.x+(e.clientX-drag.x)*scale,-WIDTH,WIDTH);
    target.y=clamp(target.y-(e.clientY-drag.y)*scale,FLOOR,CEILING);
    drag.x=e.clientX;drag.y=e.clientY;
    const x=drag.x-drag.x0,y=drag.y-drag.y0;
    const f=Math.min(1,36/Math.hypot(x,y));
    el('stick').firstElementChild.style.setProperty('translate',x*f+'px '+y*f+'px');
  });
  const release=e=>{
    if(e.pointerId===drag?.id) {drag=null;el('stick').hidden=true;}
  };
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('pointercancel',release);
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {pause();sound.scene('pause');}
    else {
      last=performance.now();
      if(screen==='title') sound.scene('title');
      if(screen==='result') sound.scene(flight.won?'win':'over');
    }
  });
  addEventListener('pagehide',e=>{if(!e.persisted)sound.dispose();});
}

const axis=(a,b)=>Number(held.has(a)||held.has(b));
function input(){
  return {...target,break:roll,horizontal:axis('ArrowRight','KeyD')-axis('ArrowLeft','KeyA'),
    vertical:axis('ArrowUp','KeyW')-axis('ArrowDown','KeyS')};
}
function frame(now) {
  const dt=clamp((now-last)/1000,0,.1);
  last=now;
  if(screen==='run') {
    elapsed+=dt;
    const keys=input();
    while(elapsed+1e-10>=STEP && !flight.over) {
      const events=update(flight,DEMO?pilot(flight):keys);
      if(!DEMO) for(const event of events)signal(event);
      keys.break=roll=false;
      elapsed-=STEP;
    }
    if(flight.over) result();
    else if(!DEMO) sound.update({time:flight.t,speed:flight.speed/46,dive:flight.dive,
      boost:flight.burst?1:0,altitude:flight.y/CEILING});
  }
  const pose=screen==='title' || (screen==='result' && flight.won);
  if(dirty || screen==='run' || (!REDUCED && pose)) {
    if(pose)clock+=dt;
    const hint=draw(flight,clock,!DEMO && screen==='run'?dt:0);
    if(screen==='run') paintCrew(flight);
    if(!DEMO && screen==='run')instruments(flight,hint);
    dirty=false;
  }
  requestAnimationFrame(frame);
}
new ResizeObserver(()=>{dirty=true;}).observe(canvas);
if(!DEMO)controls();
if(DEMO) begin('rally');
else if(QUERY.has('daily')) {
  title();
  el('daily').focus();
  label('invite','Today\'s course  \u00b7  '+dailySeed().day+' UTC');
} else title();
requestAnimationFrame(frame);
