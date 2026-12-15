// Two-ended word chains. A word must complete its left neighbour *and*
// start the next phrase. Accept any connected permutation of the pieces.
import { sky, text, line, box, disc, star, path, roll } from '../kit/ink.js';

export const info = {
  title:'Crossed Wires',genre:'Word chains',line:'Repair a telegram from both ends',tags:['puzzle','chill'],
  goal:'Send four perfect telegrams in a row',hint:'Join words in pairs • SUN + FLOWER + POT',
  steps:[
    ['Connect both ends', 'Build a chain of compounds or common pairs. SUN → FLOWER → POT makes sunflower and flowerpot. Spaces are fine.'],
    ['Work backwards too', 'Tap a blank to pick the slot. Choose a stamp from the tray. Tap a filled slot to lift it out.'],
    ['Send nine messages', 'A bad pair costs one of five fuses. Ask the operator to fix a word for free, but your perfect streak resets.'],
  ],
  keys:[['1 – 6','Place a stamp'],['Arrows','Select a slot'],['Backspace','Lift it'],['Enter / H','Send / help']],
  touch:[['Tap slot, then stamp','Place a word'],['Tap filled stamp','Return to tray']],
  win:'i got all nine. the pigeons have filed a complaint.',lose:'the last word was very moving. it moved to the wrong slot.',
  accent:'#ffe383',bg:'#261633',
};
const chains = [
  'sun flower pot hole punch line dance floor plan',
  'snow ball park bench press play list',
  'book shelf life time zone out side walk',
  'moon light house boat yard sale',
  'ice cream cheese cake pop star fish tank top',
  'air port hole in one way street light',
  'rain bow tie break fast food court house',
  'bed room mate ship shape up town hall',
  'fire fly paper clip board game night sky',
  'high school bus stop sign post card trick',
  'day dream team work shop window seat belt',
  'foot ball room service dog house plant life',
  'hand bag pipe dream catcher',
  'coffee table cloth pin wheel chair lift',
  'hot dog food chain reaction time machine',
  'water fall out door bell tower bridge',
  'green house key board walk way side',
  'sand castle wall paper plane ticket office',
  'note book mark down town square dance',
  'home work day light bulb',
  'blue bird bath room key ring road trip',
  'space ship yard work book case study group',
  'gold fish bowl game show time table tennis',
  'tea cup cake shop keeper',
  'black board game plan ahead',
  'play ground floor plan b side',
  'finger nail polish remover',
  'star light year book club house party',
  'head light show business card game',
  'jelly bean bag chair leg room',
  'school bell pepper spray paint brush stroke',
  'tooth brush fire place mat',
  'eye lash out back pack animal crossing',
  'news paper back stage door handle',
  'apple pie chart paper bag lunch box',
  'book club sandwich board meeting room',
  'night owl eye ball game day',
  'mountain bike ride home run way',
  'sound wave pool table top hat trick',
  'ear ring tone deaf',
].map(row => row.toUpperCase().split(' '));
const links = new Set(chains.flatMap(row => row.slice(1).map((v,i)=>row[i]+' '+v)));
export function joins(a,b) { return links.has(a+' '+b); }
function shuffled(s,a) {
  const out=a.slice();
  for(let i=a.length-1;i>0;i--){
    const k=Math.floor(roll(s)*(i+1));
    [out[i],out[k]]=[out[k],out[i]];
  }
  return out;
}
function deal(s) {
  const n=2+Math.floor(s.round/3);
  const options=chains.filter(row=>row.length>=n+2&&!s.sent.includes(row[0]));
  const row=shuffled(s,options)[0];
  s.sent.push(row[0]);
  const start=Math.floor(roll(s)*(row.length-n-1));
  s.route=row.slice(start,start+n+2);
  s.slots=Array(n).fill(null);
  const middle=s.route.slice(1,-1);
  const decoys=shuffled(s,[...new Set(chains.flat().filter(w=>!s.route.includes(w)&&w.length>2))]);
  // One false lead shares an endpoint whenever possible.
  decoys.sort((a,b)=>Number(joins(s.route[0],b)||joins(b,s.route.at(-1))) - Number(joins(s.route[0],a)||joins(a,s.route.at(-1))));
  s.tray=shuffled(s,middle.concat(decoys.slice(0,Math.min(2,1+Math.floor(s.round/2)))));
  s.cursor=0;s.clean=true;s.wrong=[];s.delay=0;s.sending=false;
}
export function create(seed) {
  const s={seed,t:0,score:0,streak:0,round:0,fuses:5,sent:[],best:0};
  deal(s);
  return s;
}
function check(s) {
  if(s.slots.includes(null)) {s.toast='Fill the open slots';return;}
  const words=[s.route[0],...s.slots,s.route.at(-1)];
  s.wrong=[];
  for(let i=0;i<words.length-1;i++)if(!joins(words[i],words[i+1]))s.wrong.push(i);
  if(s.wrong.length) {
    s.sound='error';s.clean=false;s.streak=0;
    s.toast='Check the broken links';s.fuses--;s.delay=.54;
  }else{
    s.streak=s.clean?s.streak+1:0;
    s.best=Math.max(s.best,s.streak);
    if (s.best>=4)s.star=true;
    s.score+=s.slots.length*120+80*s.streak;
    s.sending=true;s.sound='clear';s.delay=.88;
  }
}
function use(s,index) {
  const w=s.tray[index];
  if(!w||s.slots.includes(w))return;
  s.slots[s.cursor]=w;
  const next=s.slots.indexOf(null);
  if(next!==-1)s.cursor=next;
  s.wrong=[];s.sound='tap';s.pitch=1+index*.1;
}
function help(s) {
  const miss=s.slots.findIndex((w,i)=>w!==s.route[i+1]);
  if(miss<0) return;
  const answer=s.route[miss+1];
  const was=s.slots.indexOf(answer);
  if(was!==-1)s.slots[was]=null;
  s.clean=false;s.streak=0;s.cursor=miss;
  use(s,s.tray.indexOf(answer));s.sound='select';s.toast='Operator placed '+answer;
}
const place=(i,n)=>[i%2===0?104:296,151+i*(n===4?53:64)];
const stamp=i=>[78+i%3*122,407+Math.floor(i/3)*60];
export function input(s,e) {
  if(s.delay||s.over)return;
  const n=s.slots.length;
  function lift(i){s.cursor=i;s.slots[i]=null;s.sound='drop';s.wrong=[];}
  if(e.type==='key'){
    if(e.key.startsWith('arrow'))s.cursor=(s.cursor+(['arrowup','arrowleft'].includes(e.key)?-1:1)+n)%n;
    else if(e.key==='enter'||e.key===' ')check(s);
    else if(e.key==='backspace')lift(s.cursor);
    else if(e.key==='h')help(s);
    else if(/^[1-6]$/.test(e.key))use(s,Number(e.key)-1);
  }
  if(e.type!=='down')return;
  const hit=([x,y],r)=>Math.abs(x-e.x)<r&&Math.abs(y-e.y)<26;
  for(let i=0;i<n;i++)if(hit(place(i,n),82))return lift(i);
  for(let i=0;i<s.tray.length;i++)if(hit(stamp(i),57))return use(s,i);
  if(e.y>=513&&e.y<582) { if(e.x<158)help(s);else check(s); }
}
export function tick(s,dt) {
  if(!s.delay||s.over)return;
  s.delay=Math.max(0,s.delay-dt);
  if(s.delay)return;
  if(s.sending)s.round++;
  if(s.round===9||!s.fuses){
    s.over=true;s.won=s.round===9;
    s.stats=[['Delivered',s.round+'/9'],['Best streak',s.best]];
  } else if(s.sending)deal(s);
}
export function bot(s) {
  if(s.delay||s.over)return;
  s.wait=(s.wait||0)+1;
  if(s.wait<42)return;
  s.wait=0;
  if(!s.slots.includes(null))input(s,{type:'key',key:'enter'});
  else input(s,{type:'key',key:String(1+s.tray.indexOf(s.route[1+s.cursor]))});
}

const paper='#fff2cc',ink='#32203d',red='#b52e48',blue='#2953a1',mint='#68f9c5';
function ticket(c,x,y,w,color,word,number) {
  box(c,x-w/2,y-21,w,47,6,'#130d23');
  box(c,x-w/2,y-24,w,47,6,color);
  for(const side of [-1,1])for(let i=-1;i<=1;i++)disc(c,x+w/2*side,y+i*14,3.5,ink);
  if(number)text(c,number,x-w/2+13,y-12,11,red);
  text(c,word,x,y+1,18,ink,'center',900,w-28);
}
export function draw(c,s,reduced) {
  sky(c,'#995657','#432348');
  box(c,13,12,374,347,16,paper);
  for(let i=0;i<26;i++) {
    const x=22+i*14;
    path(c,[[x,14],[x+9,14],[x+2,24],[x-7,24]],i%2?blue:red);
  }
  text(c,'AIR MAIL   /   0'+Math.min(9,s.round+1),30,48,16,red,'left');
  text(c,'FUSES',259,48,13,ink,'right');
  for(let i=0;i<5;i++)disc(c,279+i*20,48,7,i<s.fuses?red:'#d5c5ae');
  const n=s.slots.length,points=[[296,97],...s.slots.map((_,i)=>place(i,n)),[n%2?296:104,333]];
  const words=[s.route[0],...s.slots,s.route.at(-1)];
  for(let i=0;i<points.length-1;i++){
    const [x,y]=points[i],[X,Y]=points[i+1];
    const color=s.wrong.includes(i)?red:s.sending?'#238266':blue;
    line(c,x,y,X,Y,color,3);
    const u=reduced?.5:.46+.08*Math.sin(s.t*4);
    const a=x+(X-x)*u,b=y+(Y-y)*u;
    disc(c,a,b,11,color); text(c,s.wrong.includes(i)?'×':X>x?'›':'‹',a,b-1,21,paper);
  }
  points.forEach(([x,y],i)=>{
    if(!i||i===n+1){
      box(c,x-67,y-20,134,40,20,ink);
      text(c,words[i],x,y,17,paper,'center',800,116);
    }else{
      const active=i-1===s.cursor&&!s.sending;
      box(c,x-74,y-23,148,46,8,active?'#ffdb72':s.sending?mint:'#f4dfb9',active?red:ink,active?3:1.5);
      text(c,words[i]||'·  ·  ·',x,y,18,ink,'center',850,130);
    }
  });
  text(c,'START',104,94,15,blue);
  text(c,'END',n%2?104:296,331,15,blue);
  box(c,0,367,400,240,0,ink);
  for(let i=0;i<6;i++){
    const [x,y]=stamp(i),w=s.tray[i];
    if(w&&!s.slots.includes(w))ticket(c,x,y,112,paper,w,i+1);
    else {box(c,x-56,y-24,112,47,6,'#21162e');star(c,x,y,9,'#ffffff24',4);}
  }
  box(c,16,517,132,60,14,'#65406a');
  text(c,'Operator',82,539,16,paper);
  text(c,'Breaks streak',82,560,13,'#fdd2dd');
  box(c,159,517,226,60,14,s.sending?mint:info.accent);
  text(c,s.sending?'Sent!':'Send   ×'+(s.clean?s.streak+1:0),272,547,21,ink);
}
