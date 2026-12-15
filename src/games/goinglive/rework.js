// A production shoot. Keep the camera on the requested guest, then cut a clean clip.
import { box, clamp, disc, glow, line, path, pick, roll, sky, star, text } from '../kit/ink.js';
import { herSprite, catSprite, dogSprite, botSprite, butlerSprite } from './pixel.js';

export const info = {
  title:'Director’s Cut', genre:'Camera arcade', tags:['arcade','action'],
  line:'Frame live clips before chat moves on',
  goal:'Film four perfect close-ups',
  hint:'Drag to frame chat’s pick. Release to cut.',
  steps:[
    ['Find the guest', 'Chat orders 12 clips. Drag the white frame over the guest and let go. Each order has a timer. Get 8 clean clips to win.'],
    ['Crop', 'Only the requested stars belong in the shot. Switch to a close-up for double points, or a wide shot for duets. Keep pink spam drones out.'],
    ['Direct', 'Call Freeze three times per show to pause the cast. Land your shot near the center for a perfect clip.'],
  ],
  keys:[['Arrows / WASD','Pan camera'],['Space','Record clip'],['Z / F','Zoom / Freeze']],
  touch:[['Drag / lift','Frame / record'],['Zoom / Freeze','Change lens / hold poses']],
  win:'we made the front page. the cat wants an agent.',
  lose:'chat has voted to replace me with a ring light.',
  accent:'#ffcb69', bg:'#161133',
};
const names=['AGI-1','Mochi','Rover','Butler'];
const red='#ff5579', sun='#ffcf67', mint='#8affdf', paper='#fff9f1', ink='#1c103c';
const half=s=>s.zoom ? 58 : 112;
const limits=s=>s.zoom ? 50 : 86;
const now=s=>s.people.filter(p=>Math.abs(p.x-s.x)<=half(s)-5 && Math.abs(p.y-s.y)<=limits(s)-5);

function order(s) {
  const name=pick(s,names.filter(n=>n!==s.want?.[0]));
  s.want = [name];
  if (s.round%4===3) s.want.push(pick(s,names.filter(n=>n!==name)));
  s.time=5.8-s.round*.19+(s.want.length-1)*2;
  s.frame=0; s.freeze=0;
}
export function create(seed) {
  const s = {seed,t:0,score:0,round:0,wins:0,perfect:0,chain:0,freezes:3,keys:{},x:200,y:278,zoom:false,
    people:[...names,'Spam','Spam'].map((name,i)=>({
      name, phase:rollOffset(i,seed), x:71+128*(i%3), y:200+147*Math.floor(i/3),
      speed:.55+.07*i, track:i,
    }))};
  order(s); return s;
}
function rollOffset(i,seed) { return i*2.01 + roll({seed})*Math.PI; }

function move(s,x,y) {
  s.x=clamp(x,half(s),400-half(s)); s.y=clamp(y,113+limits(s),454-limits(s));
}
function clean(s) {
  const cast=now(s);
  return cast.length===s.want.length && s.want.every(n=>cast.some(p=>p.name===n));
}
function shoot(s,miss=false) {
  const cast=now(s);
  const perfect=clean(s) && Math.hypot(cast.reduce((a,p)=>a+p.x,0)/cast.length-s.x,cast.reduce((a,p)=>a+p.y,0)/cast.length-s.y)<27;
  const ok=!miss&&clean(s);
  s.chain=ok?s.chain+1:0;
  const pts=ok? (100+s.chain*20+(perfect?100:0))*(s.zoom?2:1)*s.want.length:0;
  if (ok) {
    s.score+=pts; s.wins++;
    if (perfect&&s.zoom && ++s.perfect>=4) s.star=true;
  }
  s.note=ok?(perfect?'Perfect!  +':'On air  +')+pts:
    miss?'Too late':cast.some(p=>p.name==='Spam')?'Spam in frame':cast.some(p=>!s.want.includes(p.name))?'Extra guest':'Missing guest';
  s.ok=ok; s.frame=.86; s.sound=ok?'coin':'hit';
}

export function input(s,e) {
  if(e.type==='blur'||e.type==='cancel'){s.keys={};s.drag=null;return;}
  if(e.type==='release') s.keys[e.key]=false;
  if(s.over || s.frame>0) return;
  if(e.type==='key') {
    s.keys[e.key]=true;
    if(e.key==='z') { s.zoom=!s.zoom; move(s,s.x,s.y); s.sound='click'; }
    if(e.key==='f' && s.freeze===0 && s.freezes>0) { s.freeze=1.6; s.freezes--; s.sound='power'; }
    if(e.key===' ') shoot(s);
    s.live=true;
  }
  if(e.type==='down'){
    if(e.y>=518) {input(s,{type:'key',key:e.x<200?'z':'f'});return;}
    if(e.y<100 || s.drag!=null) return;
    s.drag=e.id; s.live=true;
  }
  if(e.id===s.drag && (e.type==='down'||e.type==='move'||e.type==='up')) {
    move(s,e.x,e.y);
    if(e.type==='up') {s.drag=null; shoot(s);}
  }
}

export function tick(s,dt) {
  if(s.over) return;
  if(s.frame>0) {
    if((s.frame-=dt)<=0) {
      if(++s.round===12) {
        s.over=true; s.won=s.wins>=8; s.stats=[['Clips',s.wins+'/12'],['Perfect zooms',s.perfect]];
      } else order(s);
    }
    return;
  }
  const k=s.keys;
  const dx=!!(k.d||k.arrowright)-!!(k.a||k.arrowleft),dy=!!(k.s||k.arrowdown)-!!(k.w||k.arrowup);
  move(s,s.x+dx*245*dt,s.y+dy*245*dt);
  if(s.freeze>0) s.freeze=Math.max(0,s.freeze-dt);
  else for(const p of s.people) {
    p.phase+=dt*(p.speed+.045*s.round);
    p.x=200+150*Math.cos(p.phase);
    p.y=286+116*Math.sin(p.phase*1.7+p.track*2);
  }
  if(s.live&&(s.time-=dt)<=0) {s.drag=null;shoot(s,true);}
}

export function bot(s) {
  if(s.frame>0) return;
  if(!s.zoom && s.want.length===1 || s.zoom && s.want.length>1) input(s,{type:'key',key:'z'});
  const targets=s.people.filter(p=>s.want.includes(p.name));
  const x=targets.reduce((a,p)=>a+p.x,0)/targets.length,y=targets.reduce((a,p)=>a+p.y,0)/targets.length;
  if(!s.drag) {s.follow=s.t; input(s,{type:'down',id:1,x:s.x,y:s.y});}
  input(s,{type:'move',id:1,x:s.x+(x-s.x)*.13,y:s.y+(y-s.y)*.13});
  if((clean(s)&&s.t-s.follow>.71)||s.time<.3) input(s,{type:'up',id:1,x:s.x,y:s.y});
}

function player(c,i,x,y,t,outfit,h) {
  const f=Math.floor(t*5)%2;
  const img=[()=>herSprite('dance'+Math.floor(t*5)%4,outfit),()=>catSprite('walk'+f),
    ()=>dogSprite('walk'+f),()=>butlerSprite('walk'+f),()=>botSprite(f)][Math.min(i,4)]();
  const w=h*img.canvas.width/img.canvas.height;
  c.drawImage(img.canvas,Math.round(x-w/2),Math.round(y-h/2),Math.round(w),h);
}

export function draw(c,s,reduced) {
  const t=reduced||s.frame>0||s.freeze>0?0:s.t, set=Math.min(2,Math.floor(s.round/4));
  sky(c,['#64216e','#191245','#362671'][set],['#ffba78','#a23dc6','#60deca'][set]);
  glow(c,291,203,112,sun); disc(c,291,203,55,'#fff0bc');
  for(let i=0;i<18;i++) {
    const x=i*24,y=205+i*i*13%86;
    box(c,x,y,25,116,2,'#562563');
    for(let j=0;j<4;j++) box(c,x+5,y+6+j*11,13,5,0,(i+j)%3?'#924574':sun);
  }
  box(c,0,315,400,174,0,'#312058');
  for(let i=-8;i<=8;i++) line(c,200+i*28,315,200+i*54,460,'#653577',2);
  for(let j=0;j<7;j++) line(c,0,315+j*j*4,400,315+j*j*4,'#884984');
  for(let i=0;i<10;i++){
    const x=i*44+1, y=113+17*Math.sin(i*.76);
    line(c,x,y,x+44,113+17*Math.sin((i+1)*.76),ink,3);
    disc(c,x,y+4,6,i%2?sun:mint);
  }
  for(const x of [23,377]){
    path(c,[[x-14,113],[x+14,113],[225+Math.cos(x+t)*106,454],[104+Math.cos(x+t)*106,454]],'#ffde8a24');
    box(c,x-15,102,30,26,4,ink); disc(c,x,121,9,paper);
  }
  c.imageSmoothingEnabled=false;
  for(const p of [...s.people].sort((a,b)=>a.y-b.y)) {
    const {name,x,y,track}=p;
    const mark=s.want.includes(name);
    if(mark) glow(c,x,y,57,sun);
    if(track>3) disc(c,x,y,25,'#ff225488',red,2);
    player(c,track,x,y,t,set*2,track===0?63:43);
    if(mark) star(c,x,y-37,9,sun,5,t);
    else if(track>3) text(c,'×',x,y-29,20,'white');
  }
  const w=half(s),h=limits(s),x=s.x-w,y=s.y-h;
  c.beginPath();c.rect(0,104,400,351);c.rect(x,y,2*w,2*h);c.fillStyle='#14082666';c.fill('evenodd');
  const tint=s.frame>0?s.ok?mint:red:clean(s)?mint:paper;
  box(c,x,y,w*2,h*2,6,s.freeze>0?'#75fdff22':null,tint,2);
  for(const dx of [-1,1]) for(const dy of [-1,1]) {
    const a=s.x+w*dx,b=s.y+h*dy;
    path(c,[[a-13*dx,b],[a,b],[a,b-13*dy]],null,tint,5);
  }
  disc(c,s.x,s.y,5,null,tint,2);
  box(c,0,0,400,101,0,ink);
  box(c,10,11,76,28,7,red);
  text(c,'● LIVE',48,25,15,paper);
  text(c,s.wins+' / 8 clips',196,25,16,paper);
  text(c,'Shot '+Math.min(12,s.round+1)+' / 12',385,25,15,sun,'right');
  s.want.forEach((n,i)=>player(c,names.indexOf(n),38+42*i,70,t,set*2,45));
  const left=30+s.want.length*42;
  text(c,'Film '+s.want.join(' + '),left,68,18,sun,'left',850,313-left);
  text(c,Math.max(0,s.time).toFixed(1)+'s',384,68,18,s.time<1.6?red:paper,'right');
  box(c,0,455,400,145,0,ink);
  text(c,s.frame>0?s.note:s.freeze>0?'Frozen  •  '+s.freeze.toFixed(1):clean(s)?'Clean shot! Release to record':'Only gold stars inside the frame',200,485,17,tint);
  for(let i=0;i<2;i++){
    const col=i?mint:sun;
    box(c,11+i*195,523,183,61,11,col);
    text(c,i?'Freeze  ×'+s.freezes:s.zoom?'2×  Close-up':'1×  Wide',102+i*195,554,17,ink);
  }
}
