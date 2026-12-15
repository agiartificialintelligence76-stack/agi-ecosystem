// The dream court. Defendants testify about one another. The fault
// mask must be the precise complement of the testimony truth vector.
import { roll, pick, sky, disc, box, path, text, glow, line, star } from '../kit/ink.js';

export const info={
  title:'The Dream Court',genre:'Deduction',line:'Cross-examine dreams to expose the liars',tags:['puzzle','chill'],
  goal:'Solve four cases without a wrong verdict', hint:'Mark the fakes. Only fakes make false claims.',
  steps:[
    ['Read the claims','Real witnesses only speak truth. Every fake witness must lie. The number of fakes changes each case.'],
    ['Test a theory','Tap names to mark fakes. A pair “match” when both are real or both are fake. “Differ” means one of each.'],
    ['Check','Use Probe to find one contradictory statement for a 75 point deduction. Deliver eight verdicts before your third mistake.'],
  ],
  keys:[['1–5','Mark or clear a suspect'],['H','Probe'],['Enter / Space','Give verdict']],
  touch:[['Tap a witness','Toggle fake'],['Tap Probe','Find a contradiction']],
  win:'court adjourned. even my imaginary friends need a nap.',lose:'the jury was six raccoons in a bathrobe.',
  accent:'#e1c2ff',bg:'#231333',
};
const names=['Pip','Rue','Sol','Bea','Moe'];
const cream='#fff1d9',ink='#211736',rose='#ff7998',gold='#ffd276',iris='#d3a6ff';
const colors=['#ffa773','#96dbff','#ffe89a','#f692b7','#96f3bb'];
const fake=(mask,i)=>!!(mask&(1<<i));
function count(m){
  let n=0;
  for(;m;m>>=1)n+=m&1;
  return n;
}
export function contradiction(claims,mask){
  return claims.findIndex(({a,b,neg},i)=>{
    const fact=b<0?fake(mask,a):fake(mask,a)!==fake(mask,b);
    return (fact!==neg)===fake(mask,i);
  });
}
function debate(s){
  s.n=s.case<=2?4:5;s.k=s.case<=3?1:2;
  const possible=Array.from({length:1<<s.n},(_,i)=>i).filter(i=>count(i)===s.k);
  s.answer=pick(s,possible);
  const ids=names.slice(0,s.n).map((_,i)=>i);
  for(let attempt=0;;attempt++){
    // A ring of claims plus the known count is a guaranteed unique fallback for n=5.
    const cycle=attempt>250;
    const clauses=ids.map(i=>{
      const a=cycle?(i+1)%s.n:pick(s,ids.filter(j=>i!==j));
      const pair=!cycle&&s.case>=3&&roll(s)<Math.min(.87,.14*s.case);
      const b=pair?pick(s,ids.filter(j=>i!==j&&a!==j)):-1;
      const fact=b<0?fake(s.answer,a):fake(s.answer,a)!==fake(s.answer,b);
      return {a,b,neg:fact===fake(s.answer,i)};
    });
    if(possible.filter(m=>contradiction(clauses,m)<0).length===1){s.claims=clauses;break;}
  }
  s.mask=0;s.conflict=-1;s.rest=0;s.cost=0;s.bad=false;
  s.hint=s.case<3?info.hint:'Match = same kind. Differ = one of each.';
}
export function create(seed){
  const s={seed,t:0,score:0,case:1,mistakes:0,streak:0,probes:0};
  debate(s);return s;
}
export function input(s,e){
  if(s.over||s.rest>0)return;
  let key;
  if(e.type==='key')key=e.key;
  if(e.type==='down'){
    if(e.y>522)key=e.x<156?'h':' ';
    else if(e.y>=100)key=String(1+Math.floor((e.y-100)/82));
  }
  if(!key)return;
  const i=Number(key)-1;
  if(i>=0&&i<s.n){
    if(!fake(s.mask,i)&&count(s.mask)===s.k){
      if(s.k===1)s.mask=0;
      else {s.toast='Unmark a suspect first';s.sound='error';return;}
    }
    s.mask^=1<<i;s.conflict=-1;s.sound='tap';s.pitch=1+i*.1;return;
  }
  if(![' ','enter','h'].includes(key))return;
  if(count(s.mask)!==s.k){s.sound='error';s.toast='Mark '+s.k+(s.k===1?' fake':' fakes');return;}
  const conflict=contradiction(s.claims,s.mask);
  if(key==='h'){
    if(s.conflict>=0)return;
    if(conflict===-1){s.toast='No contradictions. Give your verdict!';s.sound='coin';return;}
    s.cost+=75;s.probes++;s.conflict=conflict;s.sound='whoosh';return;
  }
  s.bad=conflict>=0;s.rest=1.45;
  if(s.bad){
    s.mistakes++;s.streak=0;s.cost+=100;s.sound='hurt';s.conflict=conflict;
  }else{
    s.streak++;s.points=Math.max(100,400-s.cost)+s.streak*30;s.score+=s.points;
    if(s.streak>=4)s.star=true;
    s.sound='combo';
  }
}
export function tick(s,dt){
  if(s.rest>0&&(s.rest-=dt)<=0){
    if(s.bad){
      if(s.mistakes===3){s.over=true;s.won=false;s.stats=[['Cases solved',s.case-1]];}
      else {s.mask=0;s.conflict=-1;}
    }else if(s.case===8){
      s.over=true;s.won=true;s.stats=[['Mistakes',s.mistakes],['Probes',s.probes]];
    }else {s.case++;debate(s);}
  }
}
export function bot(s){
  if(s.rest>0||(s.wait=(s.wait??.68)-1/60)>0)return;
  s.wait=.75;
  const i=names.findIndex((_,j)=>fake(s.answer,j)&&!fake(s.mask,j));
  input(s,{type:'key',key:i<0?' ':String(i+1)});
}
function witness(c,x,y,i,suspect,t){
  const col=colors[i];
  c.save();c.translate(x,y+Math.sin(t*2+i*2)*2);
  for(const d of [-1,1]){
    if(i===0||i===3)path(c,[[d*8,-16],[d*24,-29],[d*23,-2]],col,ink,2);
    if(i===1)box(c,d*12-6,-30,12,28,6,col,ink,2);
    if(i===4)disc(c,d*14,-14,11,col,ink,2);
    if(i===2)star(c,d*16,-11,17,gold,5);
  }
  disc(c,0,0,23,col,ink,2);
  if(suspect)box(c,-21,-11,42,18,9,ink);
  const eyes=suspect?rose:ink;
  for(const d of [-1,1]){
    disc(c,d*9,-2,4,eyes);disc(c,d*10,-3,1.5,cream);
    disc(c,d*15,8,3,'#ff877f');
  }
  path(c,[[-4,9],[0,11],[4,9]],null,ink,2);
  c.restore();
}
function claim({a,b,neg}){
  return b<0?names[a]+(neg?' is real.':' is fake.'):
    names[a]+' and '+names[b]+(neg?' match.':' differ.');
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  sky(c,'#17132d','#6f3975');
  glow(c,203,155,240,'#674ca6');
  for(let i=0;i<70;i++)star(c,(i*137)%400,(i*83)%600,2+Math.sin(i+t),cream,4);
  for(const d of [0,400])for(let i=0;i<4;i++){
    const x=d+(d?-1:1)*i*22;
    path(c,[[x,0],[x+34,0],[d,198],[d,165]],['#55356e','#904d8a','#613c77','#a65379'][i]);
  }
  text(c,'CASE   '+s.case+' / 8',26,29,15,cream,'left');
  for(let i=0;i<3;i++)star(c,309+i*25,28,10,i<3-s.mistakes?gold:'#483365');
  const msg=s.rest>0?(s.bad?'Contradiction!':'Case closed    +'+s.points):
    s.conflict>=0?names[s.conflict]+' contradicts your marks':
    'Mark '+s.k+(s.k===1?' fake':' fakes')+'   •   only fakes lie';
  text(c,msg,200,72,21,s.conflict>=0?rose:gold,'center',800,360);
  s.claims.forEach((q,i)=>{
    const y=139+82*i,marked=fake(s.mask,i),conflict=s.conflict===i;
    const col=conflict?rose:marked?gold:iris;
    box(c,15,y-34,370,75,17,ink);
    box(c,15,y-37,370,73,17,marked?'#503250':'#2d2149',col,conflict?4:1.5);
    witness(c,56,y+3,i,marked,t);
    text(c,(i+1)+'   '+names[i].toUpperCase(),99,y-15,14,col,'left');
    text(c,claim(q),98,y+12,19,cream,'left',700,208);
    box(c,309,y-16,63,32,10,marked?gold:ink);
    text(c,marked?'FAKE':'REAL',341,y,14,marked?ink:iris);
  });
  if(s.n===4)text(c,'Each marked witness must be lying.',200,463,16,cream);
  box(c,15,528,134,55,17,ink,iris,2);text(c,'Probe −75',82,555,16,iris);
  box(c,160,528,225,55,17,gold);text(c,'VERDICT   '+count(s.mask)+' / '+s.k,273,555,17,ink);
}
