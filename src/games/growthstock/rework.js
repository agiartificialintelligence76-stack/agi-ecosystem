// A harvest is a route. Each stock's pollen rewrites the bee's next movement.
import { box, clamp, disc, line, path, pick, sky, star, text } from '../kit/ink.js';
import { drawCoin, drawBull } from './art.js';
import { CROPS } from './crops.js';

export const info = {
  title:'Pollen Express', genre:'Route puzzle', tags:['puzzle','chill'],
  line:'Route one bee through 26 stock crops',
  goal:'Harvest 20 crops with no wild flights',
  hint:'Hop to a glowing crop. It sets your next move.',
  steps:[
    ['Make a trail', 'Harvest 26 stock crops. Each landing changes how your bee moves. A spent plot never blooms twice.'],
    ['Read the pollen', 'NVDA moves along rows or columns. GME travels diagonally. TSLA jumps in an L. MSFT visits any neighbor. You can fly over spent plots.'],
    ['Special delivery', 'The requested crop gives triple points. Two wild flights let you reach any fresh plot. Save them for dead ends.'],
  ],
  keys:[['Arrows','Aim'],['Enter / Space','Harvest'],['W','Toggle wild flight']],
  touch:[['Tap a glowing crop','Harvest it'],['Wild flight','Choose any crop']],
  win:'i asked for a growth chart. you brought me an entire orchard.',
  lose:'the bee is taking a very small personal day.',
  accent:'#ffdf66',bg:'#103d3a',
};
const crops=['nvda','gme','tsla','msft'];
const names=['Row or column','Any diagonal','L jump (2 + 1)','One neighbor'];
const ink='#362240',honey='#ffe65e',cream='#fffae3';
const cells=Array.from({length:36},(_,i)=>i);
const col=i=>i%6,row=i=>Math.floor(i/6);
const X=i=>50+60*col(i),Y=i=>150+60*row(i);

function reaches(a,b,k) {
  const dx=Math.abs(col(a)-col(b)), dy=Math.abs(row(a)-row(b));
  return a!==b && [dx*dy===0,dx===dy,dx*dy===2,Math.max(dx,dy)===1][k];
}
function options(s,at=s.at,wild=s.wild) {
  return cells.filter(i=>!s.spent[i] && (wild||reaches(at,i,s.types[at])));
}

// Lay a complete legal tour first. Filling in the unused plots cannot break it.
export function create(seed) {
  const s={t:0,score:0,seed,at:14,cursor:14,spent:cells.map(()=>false),flights:2,taken:0,orders:0,path:[]};
  let trail;
  do {
    trail=[s.at];
    s.types=[];
    while (trail.length<27) {
      const a=trail.at(-1);
      const next=cells.filter(i=>!trail.includes(i) && crops.some((_,k)=>reaches(a,i,k)));
      if (!next.length) break;
      const b=pick(s,next);
      s.types[a]=pick(s,[0,1,2,3].filter(k=>reaches(a,b,k)));
      trail.push(b);
    }
  } while(trail.length<27);
  for(const i of cells) s.types[i]??=pick(s,[0,1,2,3]);
  s.spent[s.at]=true;
  s.want=pick(s,options(s).map(i=>s.types[i]));
  return s;
}
function harvest(s,i) {
  if(!options(s).includes(i)) {s.sound='error';s.invalid=i;s.warn=s.t;return;}
  if(s.wild) s.flights--;
  s.wild=false;s.taken++;
  const match=s.types[i]===s.want;
  if(match) s.orders++;
  s.gain=match?300:100;
  s.score+=s.gain;
  s.sound=match?'coin':'pop';s.pitch=1+s.types[i]*.13;
  s.path.push(s.at);s.at=s.cursor=i;s.spent[i]=true;s.last=s.t;
  if(s.taken>=20&&s.flights===2)s.star=true;
  if(match||!cells.some(j=>!s.spent[j]&&s.types[j]===s.want)) {
    s.want=pick(s,cells.filter(i=>!s.spent[i]).map(i=>s.types[i]));
  }
  if(s.taken===26||!options(s).length) {
    if(s.taken===26||!s.flights) {
      s.over=true;s.won=s.taken===26;
      if(s.won) s.score+=s.flights*500;
      s.stats=[['Harvest',s.taken+'/26'],['Orders',s.orders]];
    } else {s.wild=true;s.toast='Wild flight ready';}
  }
}

export function input(s,e) {
  if(s.over) return;
  if(e.type==='down'||e.type==='key'){
    if(e.key==='w'||e.y>=522&&e.x>207) {
      if(s.flights && (!s.wild||options(s,s.at,false).length)) {s.wild=!s.wild;s.sound='select';}
      return;
    }
    if(e.type==='down') {
      const x=Math.floor((e.x-20)/60),y=Math.floor((e.y-120)/60);
      if(x>=0&&x<6&&y>=0&&y<6)harvest(s,y*6+x);
    } else {
      s.focus=true;
      const dx=(e.key==='arrowright')-(e.key==='arrowleft'),dy=(e.key==='arrowdown')-(e.key==='arrowup');
      s.cursor=clamp(row(s.cursor)+dy,0,5)*6+clamp(col(s.cursor)+dx,0,5);
      if(e.key===' '||e.key==='enter')harvest(s,s.cursor);
    }
  }
}
export function tick(s,dt) {
  if(s.t-s.warn>.4) s.invalid=null;
}
export function bot(s) {
  if(s.over||s.t-(s.last||0)<.53) return;
  const value=i=>{
    const n=options(s,i,false).length;
    return (n?10:0)+(s.types[i]===s.want?4:0)+Math.min(4,n);
  };
  const best=options(s).sort((a,b)=>value(b)-value(a))[0];
  input(s,{type:'down',x:X(best),y:Y(best)});
}

function bee(c,x,y,t) {
  for (const d of [-1,1]) {
    const a=y-14+Math.sin(22*t)*3;
    disc(c,x+d*11,a,10,'#dbfcff',ink,2);
    line(c,x+d*5,y-9,x+d*8,y-19,ink,2);
    disc(c,x+d*8,y-19,2,ink);
  }
  box(c,x-18,y-13,36,29,14,honey,ink,2);
  for(const d of [-1,1]){
    disc(c,x+d*7,y-3,2.5,ink);disc(c,x+d*10,y+2,2.7,'#ff9775');
  }
  line(c,x-12,y+9,x+12,y+9,ink,5);
  line(c,x-2,y+1,x+2,y+1,ink,2);
}

export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#6cd6ee','#fffbd5');
  disc(c,326,44,33,'#fff7c9');
  for(let i=0;i<6;i++) {
    const x=((i*112+t*4)%506)-60,y=44+i*i%5*10;
    for(const j of [-1,0,1])disc(c,x+j*17,y,19-6*Math.abs(j),'#fffef0c0');
  }
  disc(c,360,311,235,'#accf64');
  disc(c,98,368,292,'#67bf64');
  drawBull(c,329,90,53,t*.26);
  box(c,16,16,240,48,15,ink);
  text(c,'HARVEST   '+s.taken+' / 26',136,40,18,honey);
  box(c,11,111,378,379,17,'#683e3b',ink,3);
  const targets=options(s);
  for(const i of cells) {
    const x=X(i),y=Y(i),can=targets.includes(i),fresh=!s.spent[i],id=crops[s.types[i]];
    box(c,x-28,y-28,56,56,9,can?'#a2da56':fresh?'#598947':'#97644b',can?honey:'#59363c',can?3:1);
    if(fresh) {
      for(const d of [-1,1]) {
        disc(c,x+12*d,y+2,9,'#39944c',ink,1);
        line(c,x,y+7,x+d*14,y,'#aeed6c',2);
      }
      drawCoin(c,x,y-8,13,id);
      box(c,x-22,y+8,44,17,6,ink);
      text(c,CROPS[id].tick,x,y+17,13,cream);
      if(can)star(c,x+17,y-17,6+Math.sin(t*4),honey,4);
    } else {
      line(c,x-16,y-10,x+16,y-10,'#723e36',4);
      line(c,x-16,y+10,x+16,y+10,'#723e36',4);
    }
    if(s.invalid===i||s.focus&&s.cursor===i)
      box(c,x-29,y-29,58,58,10,null,s.invalid===i?'#ff5563':cream,4);
  }
  for(let i=1;i<s.path.length;i++){
    const a=s.path[i-1],b=s.path[i];
    line(c,X(a),Y(a),X(b),Y(b),'#ffed8640',3);
  }
  const f=reduced||!s.path.length?1:clamp((s.t-s.last)*5,0,1), prev=s.path.at(-1)??s.at;
  bee(c,X(prev)*(1-f)+X(s.at)*f,Y(prev)*(1-f)+Y(s.at)*f+Math.sin(t*5)*3-25*Math.sin(f*Math.PI),t);
  if(!reduced && s.t-s.last<.54) {
    text(c,'+'+s.gain,X(s.at),Y(s.at)-26-(s.t-s.last)*39,17,cream);
  }
  box(c,19,73,244,29,12,'#265c45');
  text(c,s.wild?'Fly to any crop':CROPS[crops[s.types[s.at]]].tick+'  ·  '+names[s.types[s.at]],141,87,15,cream);
  box(c,0,500,400,100,0,'#163a35');
  drawCoin(c,48,550,24,crops[s.want]);
  text(c,'Order  ×3',89,535,14,honey,'left');
  text(c,CROPS[crops[s.want]].tick,89,561,21,cream,'left');
  box(c,211,522,173,57,13,s.wild?honey:'#295344',honey,2);
  text(c,(s.wild?'Flying':'Wild flight')+'  ×'+s.flights,297,551,17,s.wild?ink:honey);
}
