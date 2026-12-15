// Midnight at the shrine. A brushstroke turns an invader into a friendly comet.
import { roll, clamp, sky, glow, box, line, text, disc, path, star } from '../kit/ink.js';

export const info = {
  title: 'Shrine of Ink', genre: 'Ricochet', line: 'Draw wards to bounce back the gremlins', tags: ['action','arcade'],
  goal: 'Deflect 12 gremlins in one night', hint: 'Swipe under red masks or tap for a flat ward',
  steps: [
    ['Parry', 'Draw below a red mask. The angle of your stroke aims the rebound. You get one glowing ward at a time.'],
    ['Bank', 'Ricochets can clear other masks. Parry close to the bells for extra points, but guard your five hearts.'],
    ['Ring the bell', 'Three parries charge the bell. Ring it to repel every mask on screen. Survive all six waves.'],
  ],
  keys: [['← / →','Move brush'], ['↑ / ↓','Tilt ward'], ['Space','Cast'], ['B','Ring bell']],
  touch: [['Drag or tap','Cast a ward'],['Tap bell','Repel every mask']],
  win: 'five hundred years of peace. or until tomorrow.', lose: 'next time i’m hiring a bigger paintbrush.',
  accent: '#ffcc7a', bg: '#081a39',
};
const ivory='#fff2c6', gold='#ffbc56', aqua='#5efff2', navy='#10132c', red='#f33a54';
const total=42;
export function create(seed) {
  return {seed,t:0,score:0,spawn:0,cool:.22,hearts:5,parries:0,banks:0,charge:0,echo:0,
    swarm:[],sparks:[],cx:200,angle:0,keys:{},preview:null,ward:null};
}
function stroke(x,y,dx,dy) {
  const d=Math.hypot(dx,dy);
  if (d<15) { x-=62; dx=124; dy=0; }
  if (dx<0) { x+=dx; y+=dy; dx*=-1; dy*=-1; }
  let cy=clamp(y+dy/2,95,473), cx=clamp(x+dx/2,0,400);
  const half=clamp(dx/2,62,106), rise=clamp(dy/2,-half*.61,half*.61);
  return {x:cx-half,y:cy-rise,dx:half*2,dy:rise*2,ttl:1.5};
}
function cast(s,w) { s.ward=w; s.sound='whoosh'; }
function ring(s) {
  if(s.charge<3){s.sound='error';return}
  s.echo=.55;s.charge=0;s.sound='power';
  for(const m of s.swarm) if(m.vy>0){m.vy=-490;m.vx=m.x-200;s.score+=80;}
}
function aim(s) { return stroke(s.cx-87,395-87*s.angle,174,174*s.angle); }
export function input(s,e) {
  if(s.over)return;
  const k=e.key;
  if(e.type==='blur'){s.preview=null;s.keys={}}
  if(e.type==='key'){
    s.keys[k]=true;s.cursor=true;
    if(k==='b')ring(s);
    if(k===' '||k==='enter')cast(s,aim(s));
  }
  if(e.type==='release') delete s.keys[k];
  if(e.type==='down') {
    s.cursor=false;
    if(e.y>525){ring(s);return}
    s.preview={x:e.x,y:e.y,id:e.id,w:stroke(e.x,e.y,0,0)};
  }
  const p=s.preview;
  if(!p || p.id!==e.id)return;
  if(e.type==='cancel'){s.preview=null;return;}
  if(e.type==='move'||e.type==='up'){
    p.w=stroke(p.x,p.y,e.x-p.x,e.y-p.y);
    if(e.type==='up'){ cast(s,p.w);s.preview=null; }
  }
}
function burst(s,m,col) {s.sparks.push({x:m.x,y:m.y,col,t:0});}
function bounce(s,m,w) {
  const dx=m.x-w.x;
  if(dx<-7||dx>w.dx+7)return;
  const slope=w.dy/w.dx, hit=w.y+slope*dx-14;
  if(m.y<hit||m.y>hit+20||hit>484)return;
  const a=2*Math.atan(slope);
  m.vx=430*Math.sin(a); m.vy=-430*Math.cos(a); m.y=hit;
  s.score+=m.y>397?180:100;
  s.parries++;s.charge=Math.min(3,s.charge+1);
  if(s.parries===12)s.star=true;
  burst(s,m,aqua);s.sound='bounce';s.pitch=1+s.charge*.2;
}
export function tick(s,dt){
  if(s.over)return;
  s.cx=clamp(s.cx+dt*350*((+!!s.keys.arrowright)-(+!!s.keys.arrowleft)),20,380);
  s.angle=clamp(s.angle+dt*1.8*((+!!s.keys.arrowdown)-(+!!s.keys.arrowup)),-.6,.6);
  s.echo=Math.max(0,s.echo-dt);
  if(s.ward && (s.ward.ttl-=dt)<=0)s.ward=null;
  s.sparks=s.sparks.filter(f=>(f.t+=dt)<.45);
  if(s.spawn<total&&(s.cool-=dt)<=0){
    const wave=Math.floor(s.spawn/7);
    s.swarm.push({x:32+roll(s)*336,y:36,vx:(roll(s)-.5)*(40+wave*16),vy:116+wave*23+roll(s)*24});
    s.spawn++;s.cool=s.spawn%7===0?1.7:1.12-wave*.115;
  }
  const ward=s.preview?.w||s.ward;
  for(const m of s.swarm){
    m.x+=m.vx*dt;m.y+=m.vy*dt;
    if(m.x<18||m.x>382){m.x=clamp(m.x,18,382);m.vx*=-1;}
    if(m.vy>0 && ward)bounce(s,m,ward);
    if(m.vy<0)for(const n of s.swarm){
      if(n.vy>0&&!n.dead&&Math.hypot(n.x-m.x,n.y-m.y)<35){n.dead=true;s.score+=300;s.banks++;s.sound='combo';burst(s,n,gold);}
    }
  }
  s.swarm=s.swarm.filter(m=>{
    if(m.dead||m.y<-24)return false;
    if(m.y>485){burst(s,m,red);s.hearts=Math.max(0,s.hearts-1);s.sound='hurt';return false;}
    return true;
  });
  if(!s.hearts||(s.spawn===total&&!s.swarm.length)){
    s.won=s.hearts>0;s.over=true;s.stats=[['Deflections',s.parries],['Bank hits',s.banks]];
    s.score+=s.hearts*500;
  }
}
export function bot(s) {
  const m=s.swarm.find(p=>p.vy>0&&p.y>310);
  if(!m||s.botId===s.spawn && s.ward?.ttl>1.1)return;
  s.botId=s.spawn;
  input(s,{type:'down',x:m.x-83,y:366,id:1});
  input(s,{type:'up',x:m.x+83,y:366+(200-m.x)*.27,id:1});
}
function pagoda(c,x,y,k){
  c.save();c.translate(x,y);c.scale(k,k);
  for(let i=0;i<4;i++){
    const w=17+i*7, v=i*23;
    box(c,-w*.6,v,w*1.2,35,0,navy);
    for(let j=-1;j<=1;j++)box(c,j*w*.32-2,v+9,4,8,1,'#ffc470');
    path(c,[[-w-6,v-6],[-w*.55,v-5],[0,v-20],[w*.55,v-5],[w+6,v-6],[w-1,v+3],[0,v+6],[-w+1,v+3]],navy);
    line(c,-w,v+3,w,v+3,'#ef7983');
  }
  c.restore();
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  sky(c,'#101338','#65509a');glow(c,200,169,235,'#f2a1ad');disc(c,200,166,90,'#ffe6b4');
  for(let i=0;i<51;i++){
    const x=(i*73+t*8)%467-43,y=56+(i*137)%269;
    if(i%6===0)box(c,x,y,92,6,4,'#ffe9ea61');
    else disc(c,x,y,1,ivory);
  }
  for(let i=0;i<3;i++){
    const m=252+65*i;
    path(c,[[0,560],...Array.from({length:13},(_,j)=>[j*34,m+42*Math.sin(j*.91+i*3)+17*Math.sin(j*5)]),[400,560]],['#764483','#38235f','#251a4c'][i]);
  }
  pagoda(c,47,239,.8);pagoda(c,361,312,1.4);pagoda(c,100,372,1.65);
  for(const x of [0,395])line(c,x,0,x,500,navy,13);
  for(let i=0;i<2;i++){box(c,0,501+i*19,400,14,1,navy); line(c,0,499+i*19,400,499+i*19,'#fd6758',4);}
  for(let i=0;i<10;i++){let x=21+i*40;box(c,x-7,485,14,44,4,'#af224a',navy,3);disc(c,x,485,6,gold);}
  const drawWard=(w,dim)=>{
    if(!w)return;
    c.save();c.globalAlpha=dim?.54:Math.min(1,w.ttl*3);
    const x=w.x+w.dx,y=w.y+w.dy;
    line(c,w.x,w.y,x,y,navy,15);line(c,w.x,w.y,x,y,aqua,9);line(c,w.x,w.y,x,y,'#ffffff',3);
    star(c,w.x,w.y,14,ivory,4);star(c,x,y,14,ivory,4);
    c.restore();
  };
  if(s.cursor)drawWard(aim(s),true);
  drawWard(s.preview?.w||s.ward,false);
  if(!s.ward&&!s.preview&&!s.cursor&&!s.parries&&s.t<3){
    drawWard(stroke(115,404,170,-38),true);
    text(c,'SWIPE  TO  DEFLECT',200,432,15,aqua);
  }
  for(const m of s.swarm){
    const col=m.vy>0?red:aqua;
    c.save();c.translate(m.x,m.y);c.rotate(-Math.atan(m.vx/m.vy));
    glow(c,0,0,45,col);
    path(c,[[-15,0],[0,m.vy>0?-43:54],[15,0]],col+'80');
    for(const d of [-1,1])path(c,[[d*17,1],[d*20,-23],[d*4,-13]],gold,navy,2);
    disc(c,0,0,17,col,navy,3);
    for(const d of [-1,1]){line(c,d*4,1,d*12,-4,navy,6);disc(c,d*7,0,2,ivory);}
    path(c,[[-5,8],[0,13],[5,8]],ivory);
    c.restore();
  }
  if(!reduced)for(const f of s.sparks)for(let j=0;j<9;j++)
    star(c,f.x+Math.sin(j*.7)*126*f.t,f.y+Math.cos(j*.7)*126*f.t,8-f.t*16,f.col,4);
  if(s.echo&&!reduced)disc(c,200,535,(.55-s.echo)*1200,null,gold,6);
  box(c,0,0,400,45,0,navy);
  text(c,'WAVE   '+(Math.floor(Math.max(0,s.spawn-1)/7)+1)+' / 6',17,24,16,ivory,'left');
  for(let i=0;i<5;i++)star(c,267+27*i,24,11,i<s.hearts?gold:'#4f4364',4);
  box(c,0,528,400,72,0,navy);
  const full=s.charge===3;
  box(c,14,536,372,53,15,full?gold:'#322954',gold,2);
  for(let i=0;i<3;i++)disc(c,47+i*20,562,7,i<s.charge?aqua:'#131934',navy,2);
  text(c,full?'RING BELL   •   B':'BELL    '+s.charge+' / 3',228,563,18,full?navy:ivory);
}
