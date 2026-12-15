// Biscuit studio. Multipart cutters use exactly the same footprints for clipping and placement.
import {sky,box,text,disc,line,path,star,roll,clamp} from '../kit/ink.js';

export const info = {
  title:'Biscuit Studio', genre:'Packing puzzle', line:'Stamp a whole tray from one sheet of dough', tags:['puzzle','chill'],
  goal:'Bake a full tray with no scraps', hint:'Drag the cutter onto dough, then press Cut',
  steps:[
    ['Stamp the order', 'Drag anywhere on the pastry board to position your cutter. When the rim turns mint, press Cut to stamp the dough.'],
    ['Make it fit', 'Rotate for tight corners. Cut through sugar stars for extra points. Check the next cutter before committing.'],
    ['Three trays', 'A scrap skips one biscuit and costs a heart. You have three hearts for the entire shift.'],
  ],
  keys:[['Arrows','Move cutter'],['Space / Enter','Cut'],['R / X','Turn / scrap']],
  touch:[['Drag','Position the cutter'],['Tap','Turn, cut or scrap']],
  win:'all these cookies and not a crumb in my keyboard.',lose:'your intern just ate the evidence.',
  bg:'#302039',accent:'#ffcd89',
};
const shapes=[
  [[0,0,39],[-28,-28,17],[28,-28,17]],
  [[0,0,43]],
  [[-28,0,27],[0,0,27],[28,0,27]],
  [[0,14,35],[-18,-22,21],[18,-22,21]],
];
const flavours=['Bear','Moon','Finger','Paw'];
const rect=[22,144,378,489];
function footprint(k,x,y,a) {
  return shapes[k].map(([dx,dy,r])=>{
    for(let i=0;i<a;i++) [dx,dy]=[-dy,dx];
    return [dx+x,dy+y,r];
  });
}
function current(s) { return footprint(s.queue[0],s.x,s.y,s.turn); }
function fits(s,cells) {
  return cells.every(([x,y,r])=>
    x-r>=rect[0] && x+r<=rect[2] && y-r>=rect[1] && y+r<=rect[3] &&
    s.cuts.every(([u,v,q])=>(u-x)**2+(v-y)**2 >= (r+q+3)**2));
}
function tray(s) {
  s.queue=Array.from({length:s.round+7},()=>Math.floor(4*roll(s)));
  s.cuts=[]; s.turn=0; s.x=200; s.y=312; s.trash=0;
  s.sugar=Array.from({length:7},(_,i)=>[60+i%3*122+roll(s)*36,185+Math.floor(i/3)*113+roll(s)*52]);
}
export function create(seed) {
  const s={t:0,score:0,seed,hp:3,round:1,baked:0,stars:0,held:{}};
  tray(s);
  return s;
}
function stamp(s,scrap) {
  const cells=current(s);
  if(!scrap && !fits(s,cells)) { s.sound='error'; s.toast='Find a mint outline'; return; }
  if(scrap) {
    s.hp--; s.trash++; s.sound='hurt';
  } else {
    s.baked++; s.cuts.push(...cells);
    const n=s.sugar.length;
    s.sugar=s.sugar.filter(([x,y])=>!cells.some(([u,v,r])=>(u-x)**2+(v-y)**2<r*r));
    const bonus=n-s.sugar.length;
    s.stars+=bonus; s.score+=100+bonus*75;
    s.sound=bonus?'coin':'pop';
    s.cookie={k:s.queue[0],turn:s.turn,x:s.x,y:s.y,t:s.t};
  }
  s.turn=0;
  s.queue.shift();
  if(!s.queue.length && s.trash===0) { s.star=true; s.score+=350; }
  if(!s.hp || !s.queue.length && s.round===3) {
    s.over=true; s.won=!!s.hp;
    s.stats=[['Baked',s.baked],['Sugar stars',s.stars]];
    return;
  }
  if(!s.queue.length) {
    s.round++; tray(s); s.sound='levelup'; s.toast='Fresh dough';
  }
}
export function input(s,e) {
  if(s.over) return;
  if(e.type==='blur' || e.type==='cancel') { s.drag=null; s.held={}; return; }
  if(e.type==='release') delete s.held[e.key];
  if(e.type==='down' && e.y>=513 && e.y<=583) {
    if(e.x<110) e={type:'key',key:'r'};
    else if(e.x<=279) e={type:'key',key:' '};
    else e={type:'key',key:'x'};
  }
  if(e.type==='key') {
    if(e.key==='r') { s.turn=(s.turn+1)%4; s.sound='tap'; }
    else if([' ','enter','x'].includes(e.key)) stamp(s,e.key==='x');
    else if(e.key.startsWith('arrow')) s.held[e.key]=true;
    return;
  }
  if(e.type==='down' && e.y>127) s.drag=e.id;
  if(s.drag!=null && s.drag===e.id) {
    s.x=clamp(e.x,22,378); s.y=clamp(e.y,144,489);
    if(e.type==='up') s.drag=null;
  }
}
export function tick(s,dt) {
  const h=s.held;
  s.x=clamp(s.x+dt*155*((h.arrowright?1:0)-(h.arrowleft?1:0)),22,378);
  s.y=clamp(s.y+dt*155*((h.arrowdown?1:0)-(h.arrowup?1:0)),144,489);
}
export function bot(s) {
  if(!s.plan) {
    let best=Infinity;
    for(let a=0;a<4;a++) for(let y=171;y<=461;y+=7) for(let x=49;x<=351;x+=7) {
      const cells=footprint(s.queue[0],x,y,a);
      const cost=y*6+x;
      if(cost<best && fits(s,cells)) { s.plan={x,y,a,t:s.t,ox:s.x,oy:s.y}; best=cost; }
    }
    if(!s.plan) { input(s,{type:'key',key:'x'}); return; }
  }
  const p=s.plan, k=clamp((s.t-p.t)*2,0,1);
  if(p.a!==s.turn) input(s,{type:'key',key:'r'});
  input(s,{type:'down',x:p.ox+(p.x-p.ox)*k,y:p.oy+(p.y-p.oy)*k,id:0});
  if(s.t-p.t>.83) {
    input(s,{type:'up',x:p.x,y:p.y,id:0}); input(s,{type:'key',key:' '});
    s.plan=null;
  }
}
function biscuit(c,k,x,y,turn,scale,stroke,baked=true) {
  c.save(); c.translate(x,y); c.scale(scale,scale); c.rotate(turn*Math.PI/2);
  for(const [a,b,r] of shapes[k]) disc(c,a,b,r,'#8a4d2a',stroke,7);
  for(const [a,b,r] of shapes[k]) disc(c,a,b,r,baked?'#dc8440':'#f7c275');
  for(const [a,b,r] of shapes[k]) disc(c,a,b-3,r-2,baked?'#ffba66':'#ffe4a5');
  if(k===0) for(const i of [-1,1]) disc(c,i*28,-29,8,'#f79b77');
  if(k===1) star(c,0,-22,12,'#fffaed');
  if(k===3) for(let i=-1;i<=1;i++) disc(c,i*16,i? -14:-25,7,'#c76266');
  for(const i of [-1,1]) {
    disc(c,i*14,2,4,'#462539');
    disc(c,i*21,10,5,'#ef8a73');
  }
  path(c,[[-5,9],[0,13],[5,9]],null,'#462539',3);
  c.restore();
}
export function draw(c,s,reduced) {
  sky(c,'#c46968','#9b4146');
  for(let i=0;i<8;i++) {
    box(c,i*57-18,0,23,600,0,'#f7bd8844');
    box(c,0,i*90+9,400,32,0,'#ffdac138');
  }
  box(c,10,12,380,103,19,'#562d3d','#ffbe8a',2);
  text(c,'TRAY '+s.round+' / 3',27,39,16,'#ffdec3','left');
  text(c,s.queue.length+' left',27,68,21,'#fff','left');
  for(let j=0;j<3;j++) star(c,36+j*24,94,10,j<s.hp?'#ffd56f':'#8a5563');
  text(c,'NEXT',163,38,13,'#f6c6a4');
  s.queue.slice(1,4).forEach((k,i)=>biscuit(c,k,162+i*57,74,0,.44,'#3f1631'));
  for(const i of [-1,1]) path(c,[[340+i*17,67],[340+i*34,41],[340+i*36,79]],'#ffcd93','#4d2232',3);
  disc(c,340,86,38,'#ffcd93');
  for(const i of [-1,1]) {
    line(c,340+i*8,82,340+i*14,81,'#43263c',4);
    disc(c,340+i*21,89,4,'#ff9e92');
    disc(c,340+i*24,113,11,'#ffe6c1','#693140',2);
  }
  path(c,[[336,91],[340,95],[344,91]],null,'#402738',2);
  box(c,5,125,390,381,18,'#78423d','#422635',4);
  box(c,18,140,364,353,10,'#ffd491','#dd9049',6);
  for(let i=1;i<118;i++) {
    const x=32+i*83%337, y=154+i*i*11%323;
    disc(c,x,y,1+i%4,i%3?'#e8ac69':'#a95b42');
  }
  for(const [x,y] of s.sugar) star(c,x,y,14,'#fffdef',5,reduced?0:s.t*.7);
  for(const [x,y,r] of s.cuts) disc(c,x,y,r,'#8d4d39','#d3985a',4);
  if(s.queue.length) {
    const good=fits(s,current(s));
    c.globalAlpha=.9;
    biscuit(c,s.queue[0],s.x,s.y,s.turn,1,good?'#00997b':'#ee335c',false);
    c.globalAlpha=1;
  }
  if(!reduced && s.cookie && s.t-s.cookie.t<.5){
    const b=s.cookie,k=2*(s.t-b.t);
    biscuit(c,b.k,b.x+(339-b.x)*k,b.y+(90-b.y)*k,b.turn,1-.72*k,'#88423a');
  }
  for(const [x,w,col,t] of [[10,95,'#ffe5c4','Turn'],[114,161,'#8efdd2','Cut'],[284,106,'#ffc4be','Scrap']]) {
    box(c,x,522,w,60,15,'#60283d');
    box(c,x,517,w,60,15,col,'#462032',2);
    text(c,t==='Cut'?t+' '+(flavours[s.queue[0]]||''):t,x+w/2,547,18,'#4d2437');
  }
}
