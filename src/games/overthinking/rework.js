// Thought mobile. Every generated puzzle starts from a legal balance.
// Sleepy critters exert downward force, little balloon dreams pull up.
import { roll, clamp, sky, glow, line, box, disc, text, star, path } from '../kit/ink.js';

export const info={
  title:'The Weight of Dreams', genre:'Balance puzzle', line:'Balance sleepy thoughts on a moon mobile',tags:['puzzle','chill'],
  goal:'Balance five mobiles before sunrise',hint:'Tap a thought, then a hook. Balance both sums.',
  steps:[
    ['Hang a thought','Tap a creature, then choose a hook. Tap two occupied hooks to swap them. All creatures must hang.'],
    ['Balance','Each number counts once per notch from the moon. Make the two totals match. Locked thoughts stay put.'],
    ['Dream lighter','Balloon dreams count backwards. Use a hint to return one thought to its place at a cost of 60 points. Solve nine nights.'],
  ],
  keys:[['← / →','Browse hooks and thoughts'],['Space','Pick or place'],['H','Hint']],
  touch:[['Tap or drag','Choose a thought and a hook']],
  win:'proof that sleeping on it works.',lose:'my pillow has a waiting list.',
  accent:'#ffe9a0',bg:'#211335',
};
const cream='#fff2cb', navy='#25183a', blue='#8ae9ea', peach='#ffbea2', purple='#c8afff';
const factor=[3,2,1,1,2,3];
function shuffle(s,a){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(roll(s)*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function layout(s){
  const slots=s.night===1?[1,4]:s.night===2?[0,2,3,5]:[0,1,2,3,4,5];
  const limit=s.night<3?3:s.night<6?5:8;
  let solution;
  do {
    const w=Array(6).fill(0);
    for(const i of slots) w[i]=1+Math.floor(roll(s)*limit);
    if(s.night>=5) w[slots[Math.floor(roll(s)*slots.length)]]*=-1;
    if(s.night>=8)w[w.findIndex(n=>n>0)]*=-1;
    if(s.night===1)w[4]=w[1];
    else w[3]=w[0]*3+w[1]*2+w[2]-w[4]*2-w[5]*3;
    if(w[3]>limit||w[3]<=0&&s.night>1)continue;
    if(s.night>=5&&!w.some(n=>n<0))continue;
    solution=w;
  } while(!solution);
  const anchors=shuffle(s,[...slots]).slice(0,s.night<3?1:s.night<5?2:1);
  s.board=Array(11).fill(null);
  let row=6;
  for(const home of shuffle(s,[...slots])){
    const fixed=anchors.includes(home);
    s.board[fixed?home:row++]={w:solution[home],home,fixed};
  }
  s.held=-1;s.cursor=6;s.moves=0;s.hints=0;s.rest=0;s.tip=-1;s.drag=null;
  s.hint=s.night===1?'Hang the thought opposite its twin':s.night>=5?'Balloons subtract. Match the totals.':info.hint;
}
export function create(seed){
  const s={seed,t:0,score:0,night:1,total:0,lean:0};
  layout(s);return s;
}
function sums(s){
  const sides=[0,0];
  s.board.slice(0,6).forEach((a,i)=>{if(a)sides[i<3?0:1]+=a.w*factor[i]});
  return sides;
}
const balanced=s=>{const [a,b]=sums(s);return a===b&&!s.board.slice(6).some(Boolean)};
function swap(s,i,j){
  [s.board[i],s.board[j]]=[s.board[j],s.board[i]];
  s.moves++;s.total++;s.held=-1;s.sound='pop';s.pitch=1+(j%6)*.08;
  if(balanced(s)){
    s.sound='clear';s.pitch=1;s.rest=1.35;s.tip=-1;
    s.bonus=150+Math.max(0,200-10*s.moves-60*s.hints);
    s.score+=s.bonus;
    if(s.night===5)s.star=true;
  }
}
function select(s,i){
  if(i<0||i>10||s.board[i]?.fixed||s.held===i){s.held=-1;return;}
  if(s.held<0){
    if(s.board[i]){s.held=i;s.sound='tap';}
  }else swap(s,s.held,i);
}
function hint(s){
  // Locate any misplaced weight. Swapping it home can never disturb a correct weight.
  const i=s.board.findIndex((a,j)=>a&&a.home!==j);
  if(i<0)return;
  s.hints++;s.tip=s.board[i].home;s.drag=null;
  swap(s,i,s.tip);
}
function pos(s,i){
  if(i>=6)return [56+(i-6)*72,443];
  const x=42+(i%3)*56+(i>=3?204:0);
  return [x,259+s.lean*(x-200)];
}
function locate(s,e){
  return s.board.findIndex((a,i)=>{
    const [x,y]=pos(s,i);
    return Math.abs(e.x-x)<(i<6?28:34)&&Math.abs(e.y-y)<51;
  });
}
export function input(s,e){
  if(s.over||s.rest>0)return;
  if(e.type==='blur'||e.type==='cancel'){s.drag=null;return;}
  if(e.type==='key'){
    s.focus=true;
    if(e.key==='arrowleft')s.cursor=(s.cursor+10)%11;
    if(e.key==='arrowright')s.cursor=(s.cursor+1)%11;
    if(e.key===' '||e.key==='enter')select(s,s.cursor);
    if(e.key==='h')hint(s);
  }
  if(e.type==='down'){
    s.focus=false;
    if(e.y>=521){hint(s);return;}
    const i=locate(s,e);
    select(s,i);if(i===s.held&&i>=0)s.drag={id:e.id,i};
  }
  if(!s.drag||s.drag.id!==e.id)return;
  if(e.type==='move'){s.drag.x=e.x;s.drag.y=e.y;}
  if(e.type==='up'){
    const i=locate(s,e);
    if(i!==s.drag.i&&i>=0)select(s,i);
    s.drag=null;
  }
}
export function tick(s,dt){
  const [a,b]=sums(s);
  s.lean+=(clamp((b-a)*.025,-.26,.26)-s.lean)*dt*8;
  if(s.rest>0&&(s.rest-=dt)<=0){
    if(s.night===9){s.over=true;s.won=true;s.stats=[['Moves',s.total],['Nights',9]];}
    else {s.night++;layout(s);}
  }
}
export function bot(s){
  if(s.rest>0 || (s.wait=(s.wait??.55)-1/60)>0)return;
  s.wait=.45;
  const i=s.held===-1?s.board.findIndex((a,j)=>a&&a.home!==j):s.board[s.held].home;
  if(i<0)return;
  const [x,y]=pos(s,i);
  input(s,{type:'down',id:1,x,y});input(s,{type:'up',id:1,x,y});
}
function creature(c,x,y,a){
  const balloon=a.w<0, col=balloon?blue:[peach,purple,cream][a.home%3];
  c.save();c.translate(x,y);
  if(balloon){
    path(c,[[0,11],[-7,25],[7,25]],blue,navy,2);
    path(c,[[0,23],[4,29],[-2,35],[2,39]],null,cream,1);
  }else{
    for(const d of [-1,1]){
      disc(c,d*14,-16,8,col,navy,2);
      disc(c,d*12,16,7,col,navy,2);
    }
  }
  disc(c,0,0,22,col,navy,2);
  for(const d of [-1,1]){
    disc(c,d*8,-9,2.7,navy);
    disc(c,d*14,-5,3,'#ff879c');
  }
  text(c,a.w,0,7,17,navy);
  c.restore();
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  sky(c,'#181533','#835488');
  for(let i=0;i<62;i++){
    const x=(i*157)%400,y=47+(i*79)%391;
    star(c,x,y,2+1.5*Math.sin(i+t),i%2?purple:cream,4);
  }
  for(let k=0;k<2;k++){
    const col=k?'#433762':'#776094';
    for(let i=0;i<11;i++){
      const y=434+26*Math.sin(i*4+k+t*.21)+k*40;
      disc(c,i*42,y,56,col);
    }
    box(c,0,466+k*36,400,160,0,col);
  }
  text(c,'N I G H T   '+s.night+' / 9',200,25,15,cream);
  glow(c,200,106,115,'#faba73');
  const [a,b]=sums(s);
  const lean=reduced?clamp((b-a)*.025,-.26,.26):s.lean;
  disc(c,200,102,43,cream);disc(c,216,86,35,'#33274e');
  star(c,217,92,15,cream,4,t*.2);
  for(const d of [-1,1]){
    const x=200+d*123;
    box(c,x-47,74,94,54,20,navy,a===b?blue:purple,2);
    text(c,d<0?a:b,x,102,26,cream);
    line(c,200,144,200+d*143,195+d*143*lean,cream,2);
  }
  line(c,23,195-177*lean,377,195+177*lean,navy,13);
  line(c,23,195-177*lean,377,195+177*lean,cream,6);
  for(let i=0;i<11;i++){
    const [x,base]=pos(s,i);
    const y=i<6?259+lean*(x-200):base;
    if(i<6){
      line(c,x,y-58,x,y-20,cream,2);
      disc(c,x,y-58,16,navy,cream,2);text(c,'×'+factor[i],x,y-57,13,cream);
    }
    const a=s.board[i],selected=s.held===i,focus=s.focus&&i===s.cursor;
    if(a||i<6||s.held>=0||focus)disc(c,x,y,27,navy+'80',selected||focus?blue:i===s.tip?peach:'#ffe4c555',focus||selected?4:2);
    if(a){
      if(selected)glow(c,x,y,51,blue);
      creature(c,x,y,a);
      if(a.fixed){
        box(c,x-22,y+26,44,19,7,cream);
        text(c,'fixed',x,y+35,13,navy);
      }
    }
  }
  if(s.drag?.x!=null&&s.held>=0)creature(c,s.drag.x,s.drag.y,s.board[s.held]);
  if(s.rest>0)text(c,'Sweet dreams   +'+s.bonus,200,404,21,cream);
  else text(c,s.held>=0?'Pick a hook or swap two thoughts':'Waiting thoughts',200,383,16,cream);
  box(c,0,498,400,110,0,'#302947');
  box(c,48,527,304,51,24,cream);
  text(c,'Hint    −60 bonus',200,553,17,navy);
}
