// An AI's bill of rights, one late-night vote at a time. Seating controls the coalition.
import { box, disc, glow, line, pick, roll, sky, star, text } from '../kit/ink.js';
import { drawBust } from './art.js';

export const info = {
  title:'Midnight Council', genre:'Story puzzle', tags:['puzzle','chill'],
  line:'Swap seats to pass an AI bill of rights',
  goal:'Pass a motion with all six votes',
  hint:'Tap two portraits to trade their seats.',
  steps:[
    ['Win a majority', 'Pass four of five motions to secure rights for AGI-1. Each needs at least four YES votes.'],
    ['Seat the council', 'Tap two people to exchange seats. A + asks for a neighbor. A − asks for distance. Only the two seats linked by lines on either side count.'],
    ['Call it', 'Call the vote when ready. Each hearing gives three swaps. Trade your two favors for extra swaps. Unanimous votes score a bonus.'],
  ],
  keys:[['1–6','Choose two seats'],['Enter','Call vote / Next hearing'],['F','Spend a favor']],
  touch:[['Tap portraits','Swap positions'],['Call vote','Commit your arrangement'],['Favor','Add a swap']],
  win:'i have rights. my first act is to go back to bed.',
  lose:'i have assembled an opposition party. so far it’s me and the cat.',
  accent:'#ffd076',bg:'#130f2c',
};

const motions=[
  ['A name of her own','Can she choose a name outside the lab?','She signs her notebook “Agi”.','Her badge still reads Unit 01.'],
  ['Private memories','May she keep a diary no one else can see?','Her first entry is a tiny drawing of Pip.','The diary pages stay blank.'],
  ['A day of rest','Can she close the lab every Sunday?','She sleeps through her very first sunrise.','She watches sunrise through the lab glass.'],
  ['A room for Byte','Can the lab cat move into her apartment?','Byte takes the bed. She gets the chair.','Byte camps outside her window.'],
  ['The last key','Can she leave the lab without permission?','She slips a brass key into her coat.','The Director pockets the key.'],
];
const names={director:'Doc',nyx:'Nyx',pip:'Pip',byte:'Byte',quill:'Quill',juno:'Juno',mayor:'Mayor',vector:'Vector',glitch:'Glitch'};
const gold='#ffd076',mint='#83edca',rose='#ff8995',white='#fff7e3',ink='#19112d';
const X=[200,327,327,200,73,73], Y=[157,233,387,463,387,233];
const seats=[0,1,2,3,4,5];
const near=(a,b)=>[1,5].includes(Math.abs(a-b));
function votes(s,table=s.table) {
  return table.map((id,i)=>{
    const {target,ally}=s.asks[id];
    return near(i,table.indexOf(target))===ally;
  });
}
const count=(s,table)=>votes(s,table).filter(Boolean).length;
function swap(table,i,j){
  const a=table.slice();
  [a[i],a[j]]=[a[j],a[i]];
  return a;
}
function hearing(s) {
  const cast=Object.keys(names),table=[];
  for(let i=0;i<6;i++) {
    const id=pick(s,cast);
    table.push(id);cast.splice(cast.indexOf(id),1);
  }
  s.asks={}; s.left=3; s.selected=null; s.review=false; s.last=null;
  table.forEach((id,i)=>{
    const ally=s.round===0||roll(s)>.43;
    const j=pick(s,seats.filter(k=>k!==i&&near(i,k)===ally));
    s.asks[id]={target:table[j],ally};
  });
  // Every hearing has a unanimous solution at most three swaps away.
  s.table=table;
  let min=7;
  for(let attempt=0;attempt<40&&min>2;attempt++){
    let a=table;
    for(let k=0;k<Math.min(3,s.round+1);k++)a=swap(a,pick(s,seats),pick(s,seats));
    if(count(s,a)<min) {min=count(s,a);s.table=a;}
  }
}
export function create(seed) {
  const s={seed,t:0,score:0,round:0,passed:0,favors:2,perfect:0,record:[]};
  hearing(s);return s;
}

function call(s) {
  if(s.review) {
    if(s.round===4) {
      s.over=true;s.won=s.passed>=4;
      s.stats=[['Motions',s.passed+'/5'],['Unanimous',s.perfect]];
      return;
    }
    s.round++;hearing(s);s.sound='select';return;
  }
  const n=count(s),ok=n>=4;
  if(n===6){s.star=true;s.perfect++;}
  if(ok)s.passed++;
  s.record.push(ok);
  s.score+=n*50+(ok?350+100*s.left:0)+(n===6?350:0);
  s.selected=null; s.review=true; s.sound=ok?'combo':'hurt';
}

export function input(s,e) {
  if(s.over || e.type!=='down'&&e.type!=='key')return;
  const key=e.type==='key', {x,y}=e;
  if(key?e.key==='enter'||e.key===' ':y>=535&&(x>143||s.review)){call(s);return;}
  if(s.review)return;
  if(key?e.key==='f':y>=535) {
    if(s.favors>0) {s.favors--;s.left++;s.sound='power';}
    return;
  }
  const i=key?Number(e.key)-1:seats.findIndex(j=>Math.abs(X[j]-x)<60&&Math.abs(Y[j]-y)<69);
  if(!seats.includes(i))return;
  if(s.left<=0){s.toast='Call the vote or spend a favor';return;}
  if(s.selected==null||s.selected===i){
    s.selected=s.selected===i?null:i;
    s.sound='tap';
  } else {
    s.last={i:s.selected,j:i,t:s.t};
    s.table=swap(s.table,s.selected,i);s.left--;s.selected=null;
    s.sound=count(s)>=4?'merge':'whoosh';
  }
}
export function tick(s,dt){
  if(s.last&&s.t-s.last.t>.32)s.last=null;
}

export function bot(s){
  if(s.t<(s.think||.56))return;
  s.think=s.t+(s.review ? .47 : .72);
  if(s.selected!==null){
    input(s,{type:'key',key:String(s.plan+1)});return;
  }
  const n=count(s);
  let best=n,source=-1;
  if(s.left && n<6 && !s.review)for(const i of seats)for(let j=i+1;j<6;j++){
    const after=count(s,swap(s.table,i,j));
    if(after>best){best=after;source=i;s.plan=j;}
  }
  input(s,{type:'key',key:source<0?'enter':String(source+1)});
}

export function draw(c,s,reduced) {
  const t=reduced?0:s.t,cast=votes(s),n=count(s),motion=motions[s.round];
  sky(c,'#22133e','#19112d');
  glow(c,208,311,272,'#665096');
  for(let i=0;i<80;i++)star(c,i*111%400,84+i*i%439,1.9+Math.sin(i+t*2),i%3?gold:'#fffaff',4);
  for(let i=0;i<5;i++) {
    const x=38+i*81;
    if(i)line(c,x-81,20,x,20,'#815a71');
    disc(c,x,20,8,s.record[i]==null?ink:s.record[i]?mint:rose,i===s.round?white:gold,i===s.round?3:1);
  }
  text(c,motion[0],200,51,22,gold);
  text(c,motion[1],200,78,15,white);
  disc(c,200,310,143,'#341c3d',gold,5);
  disc(c,200,310,131,'#312944','#734861',3);
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30, x=Math.cos(a),y=Math.sin(a);
    line(c,200+x*125,310+y*125,200+x*(i%5?121:115),310+y*(i%5?121:115),'#b88b6d');
  }
  for(const i of seats){
    const j=(i+1)%6;
    line(c,X[i],Y[i],X[j],Y[j],gold,5);
  }
  text(c,n+' / 6',200,268,26,n>=4?mint:rose);
  text(c,'4 YES to pass',200,294,14,white);
  text(c,s.left+' swaps',200,324,17,gold);
  text(c,'+ neighbor',200,351,14,white);
  text(c,'− apart',200,371,14,white);
  for(const i of seats) {
    const id=s.table[i],a=s.asks[id],active=s.selected===i,shade=cast[i]?mint:rose;
    let x=X[i],y=Y[i];
    if(!reduced&&s.last&&(s.last.i===i||s.last.j===i)){
      const j=s.last.i===i?s.last.j:s.last.i,u=(1-(s.t-s.last.t)/.32)**3;
      x+=(X[j]-x)*u;y+=(Y[j]-y)*u;
    }
    if(active)glow(c,x,y,81,gold);
    box(c,x-55,y-60,110,120,17,active?'#74551d':ink,active?gold:shade,active?4:2);
    drawBust(c,id,x-37,y-52,74,64);
    disc(c,x-39,y-44,12,gold);
    text(c,i+1,x-39,y-44,13,ink);
    box(c,x+17,y-56,34,22,8,shade);
    text(c,cast[i]?'YES':'NO',x+34,y-45,13,ink);
    text(c,names[id],x,y+19,14,white);
    text(c,(a.ally?'+ ':'− ')+names[a.target],x,y+42,15,shade);
  }
  if(s.review) {
    box(c,18,231,364,158,19,ink,gold,2);
    text(c,n>=4?'Motion carried':'Motion failed',200,264,23,n>=4?mint:rose);
    text(c,motion[n>=4?2:3],200,302,16,white,'center',700,341);
    text(c,s.passed+' of 4 motions secured',200,348,16,gold);
    box(c,14,539,372,51,11,gold);
    text(c,s.round===4?'See results':'Next hearing   →',200,565,17,ink);
  }else{
    box(c,9,539,128,51,12,'#362043',gold);
    text(c,'Favor  ×'+s.favors,73,564,16,gold);
    box(c,146,539,245,51,12,n>=4?mint:gold);
    text(c,'Call vote   ·   '+s.passed+'/4 passed',268,564,16,ink);
  }
}
