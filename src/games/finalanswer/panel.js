// Each guest has two cards. Exactly two guests have the answer on
// their cards. Crossing the remaining two hands identifies a single answer.
import { cast as sheet } from '../kit/cast.js';

const cast=['Dot','Otto','June'];
const guests = sheet('finalanswer');
export function hands(q) {
  let s=Array.from(q.id+':'+q.options.join('/')).reduce((a,c)=>(Math.imul(a,31)^c.charCodeAt(0))>>>0,222);
  const next=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(n*s/4294967296)};
  const deck=[0,1,2,3].filter(x=>x!==q.correct);
  deck.splice(next(3),1);
  deck.push(q.correct);
  for(let j=2;j>0;j--){
    const i=next(j+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return deck.map((answer,k)=>({name:cast[k],answer,pair:deck.filter(x=>x!==answer).sort()}));
}

const black='#1f1134';
function portrait(cv,id) {
  cv.width=176;cv.height=168;
  const c=cv.getContext('2d');
  c.scale(2,2);c.translate(44,45);
  const skin=['#e89568','#ffe1aa','#965347'][id],coat=['#ff8268','#9ad6ee','#ffce5b'][id];
  const ellipse=(x,y,w,h,col,line=2,r=0)=>{
    c.beginPath();c.ellipse(x,y,w,h,r,0,Math.PI*2);c.fillStyle=col;c.fill();
    if(line){c.lineWidth=line;c.strokeStyle=black;c.stroke()}
  };
  const path=(pts,col,line=2)=>{
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
    if(col){c.closePath();c.fillStyle=col;c.fill()}
    c.strokeStyle=black;c.lineCap='round';c.lineJoin='round';c.lineWidth=line;c.stroke();
  };
  if(id===2)for(let i=0;i<=12;i++)ellipse(Math.sin(i*.48)*26,-9+Math.cos(i*.48)*20,13,14,'#52284e');
  ellipse(0,46,37,25,coat);
  path([[-18,24],[-10,40],[0,31],[9,40],[19,24]],'#ffefc5');
  for(const a of [-1,1])ellipse(a*24,0,7,8,skin);
  ellipse(0,-1,24,28,skin);
  if(id===0){
    ellipse(-5,-25,27,12,'#ec3a5b',2,-.34);
    ellipse(17,-23,12,8,'#ec3a5b',2,.78);
    ellipse(-26,-30,9,9,'#ffcf48');
  }
  if(id===1){
    path([[-24,-15],[-23,-33],[-18,-24],[-9,-38],[-8,-24],[9,-41],[12,-25],[24,-34],[23,-15]],'#efffe5');
  }
  for(const a of [-1,1]){
    if(id===2)ellipse(a*13,-3,13,12,'#b5ede0');
    ellipse(a*10,-3,5,6,'#fff7e8',1.7);
    ellipse(a*10+1,-2,2,4,black,0);
    path([[a*5,-11],[a*15,-14]],null,3);
    ellipse(a*16,8,5,3,'#ef705c',0);
    if(id===1)ellipse(a*9,11,12,5,'#fff4cc',2,a*.32);
  }
  path([[0,-4],[-3,5],[2,5]],null,1.6);
  if(id!==1)path([[-7,13],[-2,16],[5,15],[8,12]],null);
  // Desk microphones
  path([[26,40],[29,25],[24,20]],null,4);
  ellipse(23,18,6,7,'#eed5f9');
}

export function seat(stage,tap){
  const strip=document.createElement('div');
  strip.className='fa-guest-row';
  const seats=cast.map((name,i)=>{
    const btn=document.createElement('button');
    btn.type='button';btn.className='fa-guest';
    const cv=document.createElement('canvas');
    portrait(cv,i);
    const c = cv.getContext('2d');
    function reaction() {
      if (!guests.image?.naturalHeight) return;
      const stance = btn.dataset.stance;
      // No tells while the vote is open. Only the reveal changes the face.
      const frame = 3 * (i + 1) + (stance === 'bluff' ? 1 : stance === 'true' ? 2 : 0);
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,cv.width,cv.height);
      guests.draw(c,frame,88,86,172);
    }
    guests.ready.then(reaction);
    const words=document.createElement('strong');
    const caption=document.createElement('span');
    btn.append(cv,words,caption);
    btn.addEventListener('click',()=>tap(i));
    strip.append(btn);
    return {btn,words,caption,reaction};
  });
  stage.querySelector('.fa-answers').before(strip);
  return (run,phase)=>{
    if(!run?.panel)return;
    seats.forEach(({btn,words,caption,reaction},i)=>{
      const p=run.panel[i],liar=run.deck[run.index].correct===p.answer;
      const selected=run.armed===p.answer;
      const state=phase==='reveal'?(liar?'bluff':'true'):selected?'accused':'live';
      if (btn.dataset.stance !== state) {
        btn.dataset.stance=state;
        reaction();
      }
      btn.disabled=phase!=='ask'||run.eliminated.includes(p.answer);
      words.textContent=p.pair.map(x=>'ABCD'[x]).join(' or ');
      caption.textContent=(state==='bluff'?'LIAR':state==='true'?'HONEST':selected?'LOCK':(i+1)+' '+p.name);
      btn.setAttribute('aria-label',p.name+' says '+words.textContent+'. '+(selected?'Lock accusation':'Accuse'));
    });
    for(const [i,b] of Array.from(stage.querySelectorAll('.fa-opt')).entries()){
      b.disabled=true;
      b.classList.toggle('fa-dead',!run.panel.some(p=>p.answer===i));
      if(run.armed===i && phase==='ask')b.querySelector('.fa-opt-tag').textContent='OVERLAP';
    }
  };
}
