// Each decoy is a spell. Eliminate all three in an order that outplays the challenger.
import { box, disc, glow, line, path, pick, roll, sky, star, text } from '../kit/ink.js';
import { drawBust } from '../alignment/art.js';
import { QUESTIONS } from './questions.js';

const gold='#ffdf72', rose='#ff81a9', aqua='#78fbe2', ink='#160e36', white='#fff9ef';
const spells=['Hit 3','Guard 2','Double','Drain 1'];
const colors=[gold,aqua,'#cdb2ff',rose];
const foes=['pip','nyx','glitch'];
const names=['Pip','Nyx','Glitch'];
const hp=[9,13,17];
export const info = {
  title:'Last Word', genre:'Trivia RPG', tags:['puzzle'],
  line:'Cast spells by banishing wrong answers',
  goal:'Defeat two challengers',
  hint:'Tap WRONG answers. Leave the truth.',
  steps:[
    ['Banish decoys', 'Tap a false answer to cast its spell. Leave the truth alone. Tapping it costs 3 health and ends the question. Beat three rivals.'],
    ['Think ahead', 'Rivals hit every two spells. Guard blocks 2 points on the next hit. Double boosts your next damaging spell, even on a later question. Drain steals health.'],
    ['Finish strong', 'Leaving only the truth deals 2 bonus damage. Recover 4 health between rivals. Ask for a hint twice per run.'],
  ],
  keys:[['1–4 / A–D','Cast a decoy'],['H','Hint'],['Enter','Next question']],
  touch:[['Tap a wrong answer','Cast its spell'],['Hint','Reveal a clue']],
  win:'i hereby crown you professor of wrong answers.',
  lose:'we lost but we did learn some extremely specific facts.',
  accent:gold,bg:'#180b3d',
};

function shuffled(s,a) {
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(roll(s)*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function question(s) {
  const tier=Math.min(4,s.foe+1+(s.round>2?1:0));
  let bank=QUESTIONS.filter(q=>q.tier===tier&&!s.used.includes(q.id));
  if (!bank.length) bank=QUESTIONS.filter(q=>q.tier===tier);
  const q=pick(s,bank);
  s.q=q; s.used.push(q.id);
  s.answers=shuffled(s,[0,1,2,3]);
  s.powers=shuffled(s,[0,1,2,3]);
  s.cast=[]; s.hinting=false; s.review=false;
}
export function create(seed) {
  const s={ seed,t:0,score:0,hp:12,foe:0,enemy:hp[0],beat:2,round:1,hints:2,guard:0,double:false,used:[],clean:0 };
  question(s);return s;
}
function next(s) {
  if(s.hp<=0 || s.enemy===0&&s.foe===2) {
    s.over=true; s.won=s.hp>0;
    s.stats=[['Rivals',s.foe+Number(!s.enemy)],['Perfect hands',s.clean]];
    if (s.won) s.score+=s.hp*100+s.hints*200;
  } else {
    if(!s.enemy) {
      s.foe++;s.enemy=hp[s.foe];s.beat=2;s.round=1;
      s.hp=Math.min(12,s.hp+4);
    } else s.round++;
    question(s);
    s.sound='select';
  }
}
const damage=s=>s.foe===2?3:2;
function cast(s,i) {
  if(s.cast.includes(i)) return;
  s.flash=s.t;s.hit=0;
  if(!s.answers[i]) {
    s.hit=3;s.hp=Math.max(0,s.hp-3);s.review=true;s.sound='hurt';s.miss=true;
    return;
  }
  s.miss=false;s.pulse=i;
  s.cast.push(i);
  const power=s.powers[i];
  if(power===1) s.guard+=2;
  if(power===2) s.double=true;
  if(power===0||power===3){
    const n=(power===0?3:1)*(s.double?2:1);
    s.double=false; s.enemy-=n;
    if(power===3) s.hp=Math.min(12,s.hp+n);
  }
  s.score+=100;s.sound=['hit','bounce','power','merge'][power];
  if(s.cast.length===3) {
    s.enemy-=2;s.clean++;s.score+=200;s.sound='combo';
  }
  s.enemy=Math.max(0,s.enemy);
  if(!s.enemy) {
    s.score+=500;
    if(s.foe===1) s.star=true;
    s.sound='win';
  } else if(--s.beat===0) {
    s.beat=2;s.hit=Math.max(0,damage(s)-s.guard);
    s.guard=0;s.hp=Math.max(0,s.hp-s.hit);
    if(s.hit) s.sound='hurt';
  }
  if(!s.hp||!s.enemy||s.cast.length===3) s.review=true;
}

export function input(s,e) {
  if(s.over || (e.type!=='key'&&e.type!=='down')) return;
  const key=e.type==='key', {x,y}=e;
  if(s.review){
    if(key?e.key==='enter'||e.key===' ':y>=510) next(s);
    return;
  }
  if(key?e.key==='h':y>=533) {
    if(!s.hinting&&s.hints>0){s.hints--;s.hinting=true;s.sound='tap';}
    else s.hinting=false;
    return;
  }
  const i=key?(e.key?.length===1?'1234abcd'.indexOf(e.key):-1):
    x>=11&&x<=389&&y>=278&&y<530?Math.floor((y-278)/63):-1;
  if(i>=0) cast(s,i%4);
}

export function tick(s,dt) {
  if(s.flash!=null && s.t-s.flash>1) s.flash=null;
}
export function bot(s) {
  if(s.t<(s.think||.56)) return;
  s.think=s.t+(s.review ? .58 : s.cast.length===2 ? 1.3 : .79);
  if(s.review) {input(s,{type:'key',key:'enter'});return;}
  const rank=s.double?[0,3,1,2]:s.beat===1?[1,2,0,3]:[2,0,1,3];
  const i=rank.map(power=>s.powers.indexOf(power)).find(i=>s.answers[i]&&!s.cast.includes(i));
  input(s,{type:'key',key:String(1+i)});
}

function wrap(c,str,x,y,size,color,n,w) {
  const words=str.split(' '),lines=[''];
  for(const word of words) {
    const l=lines.length-1;
    if(lines[l]&&lines[l].length+word.length+1>n) lines.push(word);
    else lines[l]+=(lines[l]?' ':'')+word;
  }
  lines.forEach((str,i)=>text(c,str,x,y+(i-(lines.length-1)/2)*(size+3),size,color,'center',700,w));
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#38186a','#120728');
  for(let n=0;n<27;n++) {
    const x=n*71%400;
    if(n%3===0) path(c,[[x-5,0],[x+5,0],[400-x,231]],'#ffbbff14');
    star(c,x,8+n*n*11%149,3+Math.sin(n+t*2),gold,4);
  }
  const d=s.flash===null||s.flash===undefined?1:s.t-s.flash;
  for(const [x,name,h,max,tint,who] of [[83,'You',s.hp,12,aqua,'byte'],[317,names[s.foe],s.enemy,hp[s.foe],rose,foes[s.foe]]]){
    glow(c,x,69,84,x<100?'#247bc0':'#b03372');
    const wobble=!reduced&&d<.35?5*Math.sin(d*40)*(1-d/.35):0;
    drawBust(c,who,x-57+wobble,9+Math.sin(t+x)*2,114,109);
    box(c,x-67,107,134,51,10,ink,tint);
    text(c,name+'    '+h+'/'+max,x,124,15,tint);
    box(c,x-52,139,104,8,4,'#452658');
    if(h) box(c,x-52,139,104*h/max,8,4,tint);
  }
  text(c,'DUEL '+(s.foe+1)+'/3',200,26,15,gold);
  disc(c,200,67,30,ink,rose,2);
  text(c,'−'+damage(s),200,66,22,rose);
  text(c,'in '+s.beat+' cast'+(s.beat===1?'':'s'),200,109,13,white);
  text(c,(s.double?'×2  ':'')+(s.guard?'◇'+s.guard:''),200,138,15,aqua);
  if(!reduced&&d<.41&&!s.miss) {
    const x=96+208*d/.41,y=65-18*Math.sin(d*7.6),col=colors[s.powers[s.pulse]];
    line(c,x-25,y,x,y,col,4);star(c,x,y,16,col);
  }
  box(c,10,169,380,101,15,'#fff6e6');
  wrap(c,s.q.q,200,219,16,ink,39,355);
  if(s.review) {
    box(c,10,281,380,216,17,ink,gold);
    text(c,!s.hp?'Out of health':!s.enemy?'Rival defeated':s.miss?'That was true!':'Truth preserved',200,311,21,s.miss?rose:gold);
    wrap(c,s.q.a[0],200,359,18,aqua,33,335);
    wrap(c,s.q.fact,200,436,14,white,45,347);
    box(c,13,516,374,68,14,gold);
    text(c,!s.hp||!s.enemy&&s.foe===2?'See results':!s.enemy?'Next duel   +4 health':'Next hand  →',200,550,18,ink);
    return;
  }
  for(let i=0;i<4;i++) {
    const y=280+i*63, used=s.cast.includes(i), p=s.powers[i],color=colors[p];
    box(c,11,y,378,57,12,used?'#240e3a':'#35215b',used?'#644774':color,1.6);
    disc(c,36,y+28,15,used?'#775888':color);
    text(c,used?'✓':'ABCD'[i],36,y+28,15,ink);
    wrap(c,s.q.a[s.answers[i]],168,y+28,15,used?'#9979a8':white,30,218);
    box(c,287,y+9,91,39,10,used?'#554466':color);
    text(c,used?'Cast':spells[p],333,y+29,15,ink);
  }
  box(c,11,536,378,53,13,'#211342','#9270b3');
  if(s.hinting) wrap(c,s.q.hint,200,562,13,gold,47,357);
  else text(c,s.hints?'Reveal a hint   •   '+s.hints+' left':'Eliminate decoys only',200,562,15,white);
}
