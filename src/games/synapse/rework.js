// The chimes move between call and response. Identity follows the number and note.
import { sky, text, box, disc, glow, star, line, path, roll } from '../kit/ink.js';
export const info = {
  title:'The Singing Tree', genre:'Musical memory', line:'Play back melodies on migrating neurons', tags:['puzzle','chill'],
  goal:'Finish the first reversed melody', hint:'Listen, then tap the numbered chimes',
  steps:[
    ['Remember the song', 'Watch the lit chimes or listen to their notes. Tap the numbered leaves in order when the bough opens.'],
    ['Watch the branches', 'Numbers stay with their sounds even when the boughs trade places. The gold arrow asks for the melody in reverse.'],
    ['Grow the tree', 'Finish eight songs. You have three hearts and two free repeats. A wrong note restarts just this song.'],
  ],
  keys:[['1–5', 'Ring numbered chime'],['Space','Repeat song']], touch:[['Tap','Ring a chime or repeat']],
  win:'i can hear the whole forest from here.', lose:'a very small bird just called that jazz.',
  bg:'#081927', accent:'#93ffd8',
};
const tones=['#98ffe3','#ffdc84','#ff8eae','#9cbdff','#e8a5ff'];
const spots=[[59,336],[112,236],[200,180],[288,236],[341,336]];
const pitch=[392,440,493.88,587.33,659.26];
function play(s) {
  s.cursor=-1;
  s.wait=.52;
  s.stage='call';
  s.lit=-1;
  s.pos=0;
  s.from=[...s.order];
}
function phrase(s) {
  s.reverse=[3,6,8].includes(s.round);
  s.song=[];
  while(s.song.length<3+Math.floor(s.round/2)) {
    const n=Math.floor(roll(s)*5);
    if(n!==s.song.at(-1)) s.song.push(n);
  }
  play(s);
}
export function create(seed) {
  const s={seed,t:0,score:0,repeats:2,hp:3,round:1,order:[0,1,2,3,4]};
  phrase(s);
  return s;
}
function note(s,n) {
  s.lit=n;
  s.struck=s.t;
  s.tone=[
    {freq:pitch[n],dur:.48,vol:.24,type:'triangle'},
    {freq:pitch[n]*2,dur:.23,vol:.08},
    {freq:pitch[n]*.5,dur:.61,vol:.09,at:.035},
  ];
}
function next(s,i) { return s.song[s.reverse ? s.song.length-i-1 : i]; }
export function input(s,e) {
  if(s.over || s.stage!=='reply') return;
  if(e.type==='down' && e.y>=519 && e.x>=120 && e.x<=280 || e.type==='key' && e.key===' ') {
    if(s.repeats>0) { s.repeats--; play(s); }
    return;
  }
  let n;
  if(e.type==='key' && /^[1-5]$/.test(e.key)) n=+e.key-1;
  if(e.type==='down') n=s.order[spots.findIndex(([x,y])=>Math.hypot(e.x-x,e.y-y)<46)];
  if(n==null) return;
  note(s,n);
  if (n!==next(s,s.pos)) {
    s.hp--;
    s.tone=null; s.sound='error';
    s.stage='wrong'; s.wait=.92;
  } else if(++s.pos===s.song.length) {
    s.stage='clear'; s.wait=.95;
    s.score+=s.round*150 + 20*s.hp;
    if(s.reverse) s.star=true;
  }
}
export function tick(s,dt) {
  if(s.over || s.stage==='reply') return;
  s.wait-=dt;
  if(s.wait>0) return;
  if(s.stage==='call') {
    if(++s.cursor<s.song.length) {
      note(s,s.song[s.cursor]);
      s.wait=.62-.029*s.round;
    } else {
      s.lit=-1;
      if(s.round>=2) {
        const i=Math.floor(roll(s)*5), j=(i+1+Math.floor(roll(s)*4))%5;
        [s.order[i],s.order[j]]=[s.order[j],s.order[i]];
        s.sound='whoosh';
        s.stage='move'; s.wait=.76;
      } else s.stage='reply';
    }
  } else if (s.stage==='move') s.stage='reply';
  else if (s.hp===0 || s.stage==='clear' && s.round===8) {
    s.over=true; s.won=s.hp>0;
    s.stats=[['Songs',s.won?8:s.round-1],['Replays left',s.repeats]];
  } else if (s.stage==='clear') {
    s.round++; phrase(s);
  } else play(s);
}
export function bot(s) {
  if(s.stage!=='reply' || s.t<(s.after??0)) return;
  s.after=s.t+.37;
  input(s,{type:'key',key:String(next(s,s.pos)+1)});
}
function bough(c,x,y,v,t) {
  const p=[[200,516],[200+v*16,405],[x*.52+96+v*18,y+122],[x,y+30]];
  for(let j=0;j<3;j++) {
    const [a,b]=p[j], [u,w]=p[j+1];
    line(c,a,b,u,w,'#16505b',24-6*j);
    line(c,a-3,b,u-3,w,'#3a8886',6-j);
    line(c,a+2,b,u+2,w,'#7efce662',2);
    const k=((t*.4+j/3)%1);
    disc(c,a+k*(u-a),b+k*(w-b),2.3,'#a5fff0');
    if(j) for(const side of [-1,1]){
      c.save();c.translate(a,b);c.rotate(side*(.68+.23*j+Math.sin(t+v)*.08));
      path(c,[[0,0],[-10,-19],[0,-48],[10,-23]],'#358e76','#163c51',1);
      line(c,0,0,0,-35,'#beeeb7',1);
      c.restore();
    }
  }
}
function chime(c,n,x,y,power) {
  const col=tones[n];
  c.save(); c.translate(x,y);
  glow(c,0,0,44+power*26,col);
  if(power) disc(c,0,0,35+power*10,null,'#fffdd3',3);
  path(c,[[0,-45],[30,-14],[26,20],[0,42],[-26,20],[-30,-14]],power?'#fff':col,'#15243f',3);
  path(c,[[0,-45],[30,-14],[-30,-14]],'#ffffff6b');
  path(c,[[-26,20],[0,42],[26,20]],'#07134a37');
  line(c,-21,-9,-18,7,'#ffffe2',3);
  text(c,n+1,0,4,26,'#13163e');
  c.restore();
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#191636','#096269');
  glow(c,200,324,220,'#478c88');
  for(let i=0;i<54;i++){
    const x=(137*i)%400;
    const y=(79*i)%460+37+6*Math.sin(t+i);
    star(c,x,y,1+i%4,'#ffedb47a',4);
  }
  for(let i=0;i<3;i++){
    const y=462+26*i;
    for(let a=-100;a<500;a+=72) disc(c,a,y+Math.cos(a+i)*27,76,['#125857','#0b3e49','#0c2637'][i]);
  }
  box(c,0,540,400,60,0,'#0c2637');
  spots.forEach(([x,y],i)=>bough(c,x,y,i-2,t));
  for(let j=-1;j<=1;j+=2) {
    for(let k=0;k<4;k++) {
      const x=200+j*(48+40*k), y=596-8*Math.sin(t*.7+k);
      path(c,[[x,y],[x+j*8,y-21],[x+j*35,y-45],[x+j*28,y-12]],'#19635d');
      line(c,x,y,x+j*23,y-25,'#7cdbc155',2);
    }
  }
  for(let i=0;i<8;i++) {
    const X=39+i*46;
    const done=i<s.round-1 || i===s.round-1 && s.stage==='clear';
    if(done) star(c,X,484,13,'#ffe6aa');
    else disc(c,X,484,7,'#123b49',i===s.round-1?'#8bffd4':'#41626b',2);
  }
  text(c,'SONG   '+s.round+' / 8',21,28,15,'#d1fffe','left');
  for(let i=0;i<3;i++) {
    const x=305+i*30,col=i<s.hp?'#ff9ead':'#53617d';
    disc(c,x,24,6,col); disc(c,x+10,24,6,col);
    path(c,[[x-6,25],[x+16,25],[x+5,38]],col);
  }
  const mood={call:'Listen',move:'Watch the shift',reply:s.reverse?'Play backwards':'Your turn',clear:'Song complete',wrong:'One more listen'};
  text(c,mood[s.stage],200,69,26,s.reverse?'#ffe08d':'#fffbec');
  const len=s.song.length;
  for(let i=0;i<len;i++) {
    const X=200+(i-(len-1)*.5)*34;
    const j=s.reverse ? len-1-i : i;
    const hit=s.stage==='call'?s.cursor===i:j<s.pos;
    disc(c,X,107,11,hit?tones[s.song[i]]:'#1c243d','#eef6ff99');
    if(hit) text(c,s.song[i]+1,X,107,14,'#15163e');
  }
  if(s.reverse) text(c,'←',200-len*17-12,105,24,'#ffde78');
  s.order.forEach((n,i)=>{
    const [x,y]=spots[i], [a,b]=spots[s.from.indexOf(n)];
    const k=s.stage==='move'&&!reduced ? (1-Math.cos(Math.PI*s.wait/.76))/2 : 0;
    chime(c,n,x+(a-x)*k,y+(b-y)*k+Math.sin(i+t*2)*2,s.lit===n?Math.max(0,1-(s.t-s.struck)*2.85):0);
  });
  const active=s.stage==='reply'&&s.repeats;
  box(c,119,519,162,53,21,active?'#97ffda':'#163949','#90d0bc',1);
  text(c,'Repeat   × '+s.repeats,200,545,17,active?'#102d37':'#a9cbd8');
}
