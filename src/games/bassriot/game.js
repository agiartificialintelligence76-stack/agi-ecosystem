import { createShell, el } from '../kit/shell.js';
import { DEMO, SEED } from '../kit/env.js';
import { create, dailySeed, act, advance, isOverdrive, finalGrade, PARRY, PERFECT, MAX_OVERDRIVE, OVERDRIVE_BEATS } from './rules.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { loadTrack } from './track.js';
import { say, shareText } from './lines.js';
import mark from './mark.svg';
import './style.css';

const root = document.getElementById('ak-root');
const shell = createShell({
  game: 'bassriot', name: 'BASS RIOT', root,
  howTo: {
    intro: 'Clear the rooftop. Punch as the two cyan notes meet in the center diamond.',
    steps: [
      ['Find the beat', 'Tap Hit for a jab, hook and kick. The closest threat is picked for you. Hit on the beat for double damage. A perfect kick can catch a second dancer.'],
      ['Watch the rings', 'A red ring counts down to an incoming hit. Parry when it turns gold, or glide out with Moonwalk. Heavies ignore ordinary hits once they wind up.'],
      ['Drop the bass', 'Hits and counters fill both Spin and the golden Encore gauge. Press E when Encore is full to blast a room-wide Bass Drop shockwave and trigger 2× Encore Overdrive for 8 beats.'],
      ['Style Rank', 'Chain on-beat strikes, counters, and timed moonwalks to climb from D to SSS Style Rank.'],
      ['Stay on stage', 'Each new wave restores one heart. A crowned headliner joins every third wave. A long break or a hit ends your combo.'],
      ['Daily Run', 'Everyone gets the same starting seed and 120 BPM track until midnight UTC. Use My song to dance to your own music in a separate run.'],
    ],
    keys: [['Space / J / Click','Hit'],['K / Right click','Parry'],['Shift','Moonwalk'],['L','Spin'],['E','Bass Drop Overdrive'],['WASD / Arrows','Move and aim'],['Esc / P','Pause']],
    touch: [['Tap a rival','Aim a hit'],['Drag the floor','Move and aim'],['Buttons','Hit, parry, moonwalk, spin or drop']],
  },
  onPause: clearInput,
  onResume() { lastTime = performance.now(); },
  onRestart: () => start(mode),
  onQuit() { sound.stop(); clearInput(); },
});
const sound = createSound(shell.audio);
const box = (name, ...kids) => el('div', 'br-' + name, ...kids);
const word = (s) => el('span', null, s);
const button = (label, fn, cls='ak-btn ak-btn-sm') => el('button',{ type:'button',class:cls,onclick:fn },label);
const number = n => n.toLocaleString('en-US');
const set = (node,value) => {
  if(node.textContent!==String(value)) node.textContent=value;
};

const canvas = el('canvas',{ class:'br-stage', tabindex:-1, 'aria-label':'Rooftop dance floor. Space to hit, K to counter, Shift to moonwalk, L to spin, E for Bass Drop Overdrive.' });
const overlay = el('canvas',{ class:'br-effects', 'aria-hidden':'true' });
const stick = box('stick',el('i'));
const hearts = Array.from({length:6},()=>el('i'));
const score = el('strong'), combo = el('strong'), wave = el('b'), meter = el('i');
const odBar = el('progress', { class:'br-od-bar', max: MAX_OVERDRIVE, value: 0, 'aria-label':'Bass Drop Overdrive' });
const odLabel = el('span', 'br-od-label', 'ENCORE');
const odWrap = box('od', odLabel, odBar);
const rankLetter = el('b', null, 'D');
const rankWrap = box('rank', el('span', null, 'STYLE'), rankLetter);
const songName = el('span'), tempo = el('b'), prompt = el('strong');
const actions = [
  ['dodge','Shift','Moonwalk'],['parry','K','Parry'],['hit','Space','Hit'],['spin','L','Spin'],['drop','E','Encore'],
];
const pads = actions.map(([action,key,name]) => {
  const pad = el('button',{type:'button',class:'br-pad br-'+action,'aria-label':name},
    el('kbd',null,key),word(name));
  pad.addEventListener('pointerdown', e => {
    if(e.button!==0) return;
    e.preventDefault();
    input(action);
  });
  pad.addEventListener('click',e=>{ if (!e.detail) input(action); });
  return pad;
});
const hud = box('hud',
  box('left',box('wave',wave),box('life',...hearts),box('energy',meter),odWrap),
  box('right',rankWrap,score,combo),box('record',tempo,songName),box('prompt',prompt));
const controls = box('pads',...pads);
shell.stage.append(box('city'), canvas, overlay, hud, stick, controls);
const keys=new Set();
let mode='endless', run, art, song, opened=false, drag, day='', beat, lastTime=0, nextTap=0, death=0;
let hz=2;
const ready = createRenderer(canvas,overlay,controls).then(renderer => {
  art=renderer;
  // Compile the skin shader and upload the turntable before the count-in.
  art.frame(create(1),-4,0,0,0);
});

function customSong() {
  if(opened) return;
  opened=true;
  let selection=song;
  const status=el('p',{role:'status',class:'br-filename'});
  const file=el('input',{type:'file',accept:'audio/*','aria-label':'Choose a local song'});
  const bpm=el('input',{type:'number',min:60,max:200,step:.01});
  const offset=el('input',{type:'number',min:0,step:.001});
  const fields=box('fields',el('label',null,'BPM',bpm),el('label',null,'First beat (s)',offset));
  const play=button('Start set',()=>{
    if(!selection || !bpm.value || !offset.value || !bpm.checkValidity() || !offset.checkValidity()) {
      status.textContent='Choose 60–200 BPM and a first beat within your song.';
      return;
    }
    song={ ...selection, bpm:bpm.valueAsNumber, offset:offset.valueAsNumber };
    opened=false;
    shell.closeCard();
    start('own');
  },'ak-btn ak-btn-primary');
  const back=button('Back',closeTrack);
  function display() {
    play.disabled=!selection;
    fields.hidden=!selection;
    if(!selection) return;
    status.textContent='Selected · '+selection.name;
    bpm.value=selection.bpm;
    offset.max=String(selection.buffer.duration-4);
    offset.value=selection.offset;
  }
  display();
  file.addEventListener('change',async()=>{
    const chosen=file.files[0];
    if(!chosen) return;
    file.disabled=true; play.disabled=true; fields.hidden=true;
    status.textContent='Listening for the first beat…';
    try {
      selection=await loadTrack(chosen,shell.audio);
      display();
    } catch(error) {
      status.textContent=error.message;
    } finally { file.disabled=false; }
  });
  shell.card(el('section','ak-card br-track',
    el('h2','ak-card-title','My song'),
    el('p',null,'Pick a track on this device. It stays in this tab. Use an MP3 or WAV between 8 seconds and 8 minutes, up to 25 MB.'),
    file,status,fields,el('p',null,'Steady beats work best. Adjust the tempo or first beat if the hits drift.'),
    box('row',back,play)), {label:'Play your own song'});
}

function closeTrack() { opened=false; shell.closeCard(); }

function title() {
  clearInput();
  sound.stop();
  const logo=el('h1','br-logo',el('img',{src:mark,alt:'Bass Riot',draggable:'false'}));
  shell.title({
    logo, art:box('poster'), tagline:'Hit on the beat. Own the rooftop.',
    play:'Fight', onPlay:()=>start('endless'),
    modes:[{label:'Daily Run',onClick:()=>start('daily')},{label:'My song',onClick:customSong}],
    best:shell.store.best('endless')||null, bestLabel:'Best', keysHint:false,
    fine:'AFTER HOURS   /   120 BPM',
  });
}

async function start(which) {
  sound.stop();
  mode=which;
  clearInput();
  shell.started({count:!DEMO});
  lastTime=0;
  const daily=dailySeed();
  day=mode==='daily'?daily.day:'';
  const track=mode==='own'?song:null;
  const current = create(day ? daily.seed : SEED || crypto.getRandomValues(new Uint32Array(1))[0]);
  run = current;
  hz=(track?.bpm || 120)/60;
  nextTap=death=0;
  beat=DEMO?0:-4;
  songName.textContent=track?.name || 'After Hours';
  tempo.textContent=(track?.bpm || 120)+' BPM';
  canvas.focus({preventScroll:true});
  hudUpdate();
  await ready;
  if (run !== current || shell.state === 'title') return;
  art.reset?.();
  art.frame(run,beat,0,0,0);
  sound.start(track);
  lastTime=performance.now();
}

function finish() {
  clearInput();
  sound.stop();
  const {score,wave,kos,bestCombo,perfects,parries,bestStyleRank,drops}=run;
  const rank = finalGrade(run);
  if (!DEMO) shell.audio.fanfare(rank);
  shell.over({
    title:day?'Daily · '+day:'Set complete',
    bestKey:day?'daily:'+day:mode, score, label:'Points', rank,
    stats:[['Wave',wave],['KOs',kos],['Best combo',bestCombo],['Style',bestStyleRank],['Perfects',perfects],['Counters',parries],['Bass drops',drops]],
    line:say(day?'daily':wave>=3?'boss':bestCombo>=5?'combo':'down',run.rng),
    share:shareText({day,score,wave,bestCombo}),
    onAgain:()=>start(mode),onMenu:title,
  });
}

let lastShownRank = 'D';
function hudUpdate() {
  const {hero,combo:streak,charge,overdrive,styleRank}=run;
  const encore = isOverdrive(run);
  set(score,number(run.score));
  set(wave,(day?'Daily · ':'')+'Wave '+String(run.wave).padStart(2,'0'));
  set(combo,encore ? '2× ENCORE · ' + (streak>1?streak+' HIT':run.kos+' KO') : (streak>1?streak+' HIT COMBO':run.kos+' KO'));
  if (styleRank !== lastShownRank) {
    lastShownRank = styleRank;
    rankWrap.classList.remove('br-rank-pop');
    void rankWrap.offsetWidth;
    rankWrap.classList.add('br-rank-pop');
  }
  set(rankLetter, styleRank);
  rankWrap.dataset.rank = styleRank;
  hearts.forEach((heart,i)=>heart.classList.toggle('br-lost',i>=hero.hp));
  meter.style.setProperty('--energy',charge+'%');
  const odVal = encore ? Math.round(((run.overdriveUntil - run.beat) / OVERDRIVE_BEATS) * MAX_OVERDRIVE) : overdrive;
  odBar.value = Math.max(0, Math.min(MAX_OVERDRIVE, odVal));
  set(odLabel, encore ? 'ENCORE 2×' : overdrive >= MAX_OVERDRIVE ? 'DROP READY!' : 'ENCORE');
  odWrap.classList.toggle('br-od-hot', encore || overdrive >= MAX_OVERDRIVE);
  shell.stage.classList.toggle('br-is-overdrive', encore);
  pads[3].classList.toggle('br-ready',charge===100);
  pads[3].disabled=charge<100 || beat<0;
  pads[4].classList.toggle('br-od-ready', !encore && overdrive >= MAX_OVERDRIVE);
  pads[4].classList.toggle('br-od-live', encore);
  pads[4].disabled = (!encore && overdrive < MAX_OVERDRIVE) || encore || beat < 0;
  const incoming=run.enemies.some(e=>e.attackAt!==null && e.attackAt-run.beat<=PARRY);
  pads[0].classList.toggle('br-now',incoming && run.beat >= run.dodgeAt);
  pads[1].classList.toggle('br-now',incoming && run.beat >= run.parryAt);
  set(prompt,incoming?'Parry or moonwalk':encore?'Encore 2× active!':overdrive>=MAX_OVERDRIVE?'Press E · Bass Drop!':charge===100?'Spin ready':beat<0?'Get ready':beat<8?'Hit on the diamond':'');
}

function clearInput() {
  keys.clear();
  drag=null;
  stick.hidden=true;
}

function direction() {
  if(drag && drag.moved) return [drag.dx,drag.dz];
  const down = (key,arrow) => Number(keys.has(key)||keys.has(arrow));
  return [down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),down('KeyS','ArrowDown')-down('KeyW','ArrowUp')];
}

function active() { return shell.state==='play' && !!lastTime && !run.over; }

function input(action,point) {
  if(!active() || DEMO) return;
  const [dx,dz]=direction();
  const now=sound.beat();
  if(now!=null) beat=Math.max(beat,now);
  if(beat< -PERFECT) return;
  advance(run,beat,dx,dz);
  let aim=[dx,dz];
  if(point && action==='hit') {
    let distance=Infinity;
    for(const e of run.enemies) {
      if(!e.hp) continue;
      const q=art.project(e.x,1,e.z);
      const dist=Math.hypot(q.x-point.clientX,q.y-point.clientY);
      if(dist<distance) {
        distance=dist; aim=[e.x-run.hero.x,e.z-run.hero.z];
      }
    }
  }
  if(act(run,action,...aim)) {
    const i=actions.findIndex(a=>a[0]===action);
    if(i!==-1) {
      pads[i].classList.add('br-press');
      setTimeout(()=>pads[i].classList.remove('br-press'),95);
    }
    dispatch();
  }
}

const moves = ['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
const shortcuts = {Space:'hit',KeyJ:'hit',KeyK:'parry',KeyL:'spin',KeyE:'drop',KeyQ:'drop',ShiftLeft:'dodge',ShiftRight:'dodge'};
addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||DEMO) return;
  if(opened && e.code==='Escape') {e.preventDefault();closeTrack();return;}
  if(!active()||e.target.closest?.('button,a,input')) return;
  if(moves.includes(e.code)) { e.preventDefault(); keys.add(e.code); }
  else if(shortcuts[e.code]) {
    e.preventDefault();
    if(!e.repeat) input(shortcuts[e.code]);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur', clearInput);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(!active()||DEMO) return;
  if(e.button===2) {input('parry');return;}
  if(e.button!==0) return;
  if(e.pointerType==='mouse' || drag) {input('hit',e);return;}
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.id) return;
  const dx=e.clientX-drag.x, dz=e.clientY-drag.y;
  const len=Math.hypot(dx,dz);
  if(len<9 && !drag.moved) return;
  drag.moved=true;
  drag.dx=dx/Math.max(len,39);
  drag.dz=dz/Math.max(len,39);
  stick.hidden=false;
  stick.style.setProperty('transform','translate('+drag.x+'px,'+drag.y+'px)');
  stick.firstChild.style.setProperty('transform','translate('+drag.dx*34+'px,'+drag.dz*34+'px)');
});
canvas.addEventListener('pointerup',e=>{
  if(e.pointerId!==drag?.id) return;
  if(!drag.moved) input('hit',e);
  clearInput();
});
canvas.addEventListener('lostpointercapture',e=>{ if(e.pointerId===drag?.id) clearInput(); });

function dispatch() {
  for(const e of run.events) {
    art.event(e);
    sound.event(e);
    if(!DEMO && e.type==='hurt') shell.haptic(39);
    if(!DEMO && e.type==='parry') shell.haptic([15,22,15]);
    if(!DEMO && e.type==='drop') shell.haptic([24,18,32]);
    if(!DEMO && e.type==='hit' && e.perfect && e.action!=='spin') shell.haptic(12);
  }
  run.events.length=0;
}

function demoUntil(t) {
  while(nextTap<=t && !run.over) {
    advance(run,nextTap);
    const incoming=run.enemies.some(e=>e.attackAt!==null && Math.abs(e.attackAt-nextTap)<PERFECT);
    act(run,incoming?'parry':run.overdrive>=MAX_OVERDRIVE&&!isOverdrive(run)?'drop':run.charge===100?'spin':'hit');
    nextTap++;
  }
}

// Poll the audio clock both here and during input. The fixed-tick rules
// consume the same elapsed beats on a 30 Hz mobile or a 144 Hz display.
function frame(time) {
  requestAnimationFrame(frame);
  if(shell.state!=='play' || !lastTime || !art) return;
  const dt=Math.max(0,Math.min(.1,(time-lastTime)/1000));
  lastTime=time;
  if(DEMO && document.getElementById('agi-intro')) return;
  if(run.over) {
    death+=dt;
    art.frame(run,run.beat+death*1.6,dt,0,0);
    if(death>.79) {
      if(DEMO) start('endless');
      else finish();
    }
    return;
  }
  beat=Math.max(beat,sound.beat() ?? beat+dt*hz);
  const [dx,dz]=direction();
  if(DEMO) demoUntil(beat);
  advance(run,beat,dx,dz);
  dispatch();
  sound.mix(run);
  hudUpdate();
  art.frame(run,beat,dt,dx,dz);
}

clearInput();
if(DEMO) start('endless');
else title();
requestAnimationFrame(frame);
