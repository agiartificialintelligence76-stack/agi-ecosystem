// The koi only remembers one loop. Scripts are relative to the pond,
// and a current adds one extra step without consuming a memory slot.
import { roll, clamp, sky, glow, box, line, disc, text, star, path } from '../kit/ink.js';

export const info={
  title:'River Script',genre:'Code puzzle',line:'Program a koi with a tiny looping memory',tags:['puzzle','chill'],
  goal:'Collect the lotuses in six ponds',hint:'Build a loop. Collect pink blooms, end at gold.',
  steps:[
    ['Write a loop','Fill the memory slots with arrows, then press Swim. Your koi repeats the same instructions until it reaches the gold gate.'],
    ['Read the pond','Visit every pink lotus before entering the gate. Avoid rocks. Blue arrows slide you one extra square for free.'],
    ['Revise','Tap a slot to edit it, or clear the last arrow. Each failed swim takes 30 bonus points. Ask for a rune if stuck.'],
  ],
  keys:[['Arrows','Write moves'],['Space','Swim'],['Backspace','Erase'],['H','Hint']],
  touch:[['Tap direction','Write move'],['Tap a slot','Replace move'],['Tap Swim','Run the loop']],
  win:'all that wisdom in five little slots.',lose:'she needs a bigger pond.',
  accent:'#ffcc7b',bg:'#052634',
};
const dark='#063341', cream='#fff6d7', mint='#97ffed', gold='#ffd37c', pink='#ff9dbe';
const dirs=['arrowup','arrowright','arrowdown','arrowleft'], delta=[-6,1,6,-1];
const X=i=>65+54*(i%6), Y=i=>85+54*Math.floor(i/6);
const move=(i,d)=> (d===1&&i%6===5||d===3&&i%6===0)?-1:i+delta[d];
function pond(s){
  s.size=[2,2,3,3,4,4,4,5,5,5][s.level-1];
  // Wrap a solvable walk in rocks. Each square of the solution is unique,
  // so an added current cannot change a previous traversal.
  for(let tries=0;;tries++){
    const start=Math.floor(roll(s)*36);
    const code=Array.from({length:s.size},()=>Math.floor(roll(s)*4));
    if(new Set(code).size<2)continue;
    const route=[start], water={};
    let p=start;
    const steps=s.size*2+(s.level===2?2:0);
    for(let j=0;j<steps;j++){
      const q=move(p,code[j%s.size]);
      if(q<0||q>=36||route.includes(q))break;
      route.push(q);p=q;
      if(s.level>4 && j===s.size-1 || s.level>7 && j===2){
        const d=Math.floor(roll(s)*4), next=move(p,d);
        if(next<0||next>=36||route.includes(next))break;
        water[p]=d;p=next;route.push(next);
      }
    }
    const slides=Number(s.level>4)+Number(s.level>7);
    if(route.length<steps+1+slides) {
      // Known-good staircases bound generation even for a tricky seed.
      if(tries<550)continue;
      const easy=s.level>7?[1,1,2,3,2]:[1,2,1,2];
      code.splice(0,code.length,...easy.slice(0,s.size));
      for(const i of Object.keys(water))delete water[i];
      route.length=0;route.push(0);p=0;
      for(let j=0;j<steps;j++){
        p=move(p,code[j%s.size]);route.push(p);
        if(s.level>7&&j===2){water[p]=2;p+=6;route.push(p);}
        if(s.level>4&&j===s.size-1){water[p]=1;p+=1;route.push(p);}
      }
    }
    s.start=route[0];s.goal=route.at(-1);s.solution=code;s.water=water;
    s.flowers=route.slice(1,-1).filter(i=>water[i]==null).filter((i,j)=>j%3===0);
    s.rocks=[];
    for(let i=0;i<36;i++)if(!route.includes(i)&&roll(s)<.17+.025*s.level)s.rocks.push(i);
    break;
  }
  s.hint=s.level>4?'Blue arrows slide the koi one extra square.':info.hint;
  s.p=s.start;s.got=[];s.script=[];s.edit=-1;s.running=false;
  s.cool=0;s.turn=0;s.cost=0;s.sliding=null;s.error='';
}
export function create(seed){
  const s={seed,t:0,score:0,level:1,tries:0};pond(s);return s;
}
export function input(s,e){
  if(s.running||s.cool>0||s.over)return;
  let key;
  if(e.type==='key')key=e.key;
  if(e.type==='down'){
    if(e.y>=460&&e.y<526)key=dirs[Math.floor(e.x/100)];
    if(e.y>=528)key=e.x<105?'backspace':e.x<214?'h':' ';
    if(e.y>392&&e.y<453){
      const i=Math.floor((e.x-200)/58+s.size/2);
      if(i>=0&&i<s.script.length){s.edit=s.edit===i?-1:i;s.sound='tap';}
      return;
    }
  }
  if(!key)return;
  const d=dirs.indexOf(key);
  if(d>=0){
    if(s.edit>=0){s.script[s.edit]=d;s.edit=-1;}
    else if(s.script.length<s.size)s.script.push(d);
    else s.script[s.size-1]=d;
    s.sound='tap';s.pitch=.75+s.script.length/6;s.error='';
  }
  if(key==='backspace'){s.script.pop();s.edit=-1;s.sound='drop';s.error='';}
  if(key==='h'){
    const i=s.solution.findIndex((d,j)=>d!==s.script[j]);
    if(i<0){s.toast='That loop works. Try Swim!';return;}
    s.script[i]=s.solution[i];s.edit=-1;s.cost+=60;s.sound='select';s.error='';
  }
  if(key===' '||key==='enter'){
    if(s.script.length<s.size){s.sound='error';s.error='Fill every slot';return;}
    s.running=true;s.edit=-1;s.tries++;s.error='';s.next=.24;s.turn=0;
    s.got=[];s.p=s.start;s.sliding=null;s.trail=[s.start];s.sound='whoosh';
  }
}
function stop(s,reason){
  s.running=false;s.cool=1.15;s.error=reason;
  if(reason){s.sound='error';s.cost+=30;}
  else {
    s.points=150+Math.max(0,250-s.cost);s.score+=s.points;s.sound='clear';
    if(s.level===6)s.star=true;
  }
}
export function tick(s,dt){
  if(s.over)return;
  if(s.cool>0&&(s.cool-=dt)<=0){
    if(!s.error){
      if(s.level===10){s.over=true;s.won=true;s.stats=[['Swims',s.tries]];}
      else {s.level++;pond(s);}
    }else {s.p=s.start;s.got=[];s.turn=0;}
  }
  if(!s.running||(s.next-=dt)>0)return;
  const d=s.sliding??s.script[s.turn++%s.size], q=move(s.p,d);
  if(q<0||q>=36||s.rocks.includes(q)){stop(s,'Blocked at move '+s.turn);return;}
  s.p=q;s.trail.push(q);s.sliding=s.sliding==null?s.water[q]??null:null;
  s.next=s.sliding!=null ? .2 : .33;s.sound='bounce';s.pitch=.8+s.got.length*.18;
  if(s.flowers.includes(q)&&!s.got.includes(q)){s.got.push(q);s.sound='coin';}
  if(s.p===s.goal)stop(s,s.got.length===s.flowers.length?'':'Missed a lotus');
  else if(s.turn>=s.size*6)stop(s,'Stuck in a loop');
}
export function bot(s){
  if(s.running||s.cool>0||(s.delay=(s.delay??.4)-1/60)>0)return;
  s.delay=.39;
  input(s,{type:'key',key:dirs[s.solution[s.script.length]]??' '});
}
function arrow(c,x,y,d,col,k=1){
  c.save();c.translate(x,y);c.rotate(d*Math.PI/2);c.scale(k,k);
  path(c,[[0,-16],[15,-1],[8,-1],[8,14],[-8,14],[-8,-1],[-15,-1]],col);
  c.restore();
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  sky(c,'#0a3147','#198575');
  for(let i=0;i<52;i++){
    const x=(i*71)%400,y=(i*151+5*t)%518;
    disc(c,x,y,3+(i%7)*2,null,'#87e9e235',2);
  }
  text(c,'POND  '+s.level+' / 10',27,30,16,cream,'left');
  text(c,s.error||(s.cool>0?'Bloom!  +'+s.points:s.running?'Move '+s.turn:'Memory  '+s.script.length+' / '+s.size),372,30,16,s.error?pink:gold,'right');
  for(let i=0;i<36;i++){
    const x=X(i),y=Y(i);
    box(c,x-25,y-25,50,50,14,'#105568','#78d6c34a');
    if(i===s.goal){
      glow(c,x,y,43,gold);
      disc(c,x,y,20,dark,gold,3);star(c,x,y,13,gold,4,t*.5);
    }else if(s.rocks.includes(i)){
      path(c,[[x-22,y+7],[x-13,y-17],[x+11,y-19],[x+21,y+4],[x+10,y+18],[x-8,y+18]],'#475567',dark,3);
      path(c,[[x-19,y+1],[x-12,y-15],[x+10,y-17],[x+3,y-5]],'#8a9e9e');
      disc(c,x+10,y-11,6,'#80ba74');
    }else if(s.flowers.includes(i)){
      disc(c,x,y,20,'#279880',dark,2);
      if(!s.got.includes(i)){
        for(let j=0;j<6;j++)disc(c,x+9*Math.cos(j*1.047),y+9*Math.sin(j*1.047),8,pink,'#b14581');
        disc(c,x,y,7,gold);
      }else star(c,x,y,8,cream,4);
    }else if(s.water[i]!=null)arrow(c,x,y,s.water[i],'#79d6ff',.84);
  }
  if(s.running||s.cool>0)path(c,s.trail.map(i=>[X(i),Y(i)]),null,'#bdf9f685',6);
  c.save();c.translate(X(s.p),Y(s.p));
  if(s.running&&s.trail.length>1)c.rotate(Math.atan2(Y(s.p)-Y(s.trail.at(-2)),X(s.p)-X(s.trail.at(-2)))+Math.PI/2);
  path(c,[[0,5],[-14,21],[0,18],[13,21]],'#ff7255',dark,2);
  for(const d of [-1,1])disc(c,13*d,1,7,cream,dark,2);
  box(c,-13,-21,26,36,13,cream,dark,2);disc(c,0,-12,8,'#fa634c');
  for(const d of [-1,1])disc(c,8*d,-10,3,dark);
  c.restore();
  box(c,0,389,400,225,25,dark);
  for(let j=0;j<s.size;j++){
    const x=200+58*(j-(s.size-1)/2),focus=s.edit===j||s.running&&s.turn>0&&(s.turn-1)%s.size===j;
    box(c,x-24,400,48,48,13,focus?gold:'#155164',focus?cream:mint,2);
    if(j<s.script.length)arrow(c,x,424,s.script[j],focus?dark:cream,.8);
    else text(c,j+1,x,424,18,mint);
  }
  for(let j=0;j<4;j++){
    box(c,11+j*98,462,83,56,13,mint);
    arrow(c,52+j*98,490,j,dark);
  }
  for(const [x,w,label,col] of [[11,91,'Erase',cream],[112,94,'Hint −60',cream],[216,173,'SWIM',gold]]){
    box(c,x,531,w,55,15,col);text(c,label,x+w/2,559,16,dark);
  }
}
