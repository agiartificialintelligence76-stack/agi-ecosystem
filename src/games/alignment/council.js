import { METERS, METER_NAMES, WHO } from './cards.js';
import { delegate, drawBust, drawWindowBg } from './art.js';
import { veto, VETO_EVERY } from './engine.js';

const alliances={
  people:['mayor','fans','users'],
  safety:['nyx','quill','director'],
  compute:['juno','vector','glitch'],
  heart:['byte','pip','agi1']
};
const short=['People','Safety','Compute','Heart'];
export function house(seed){
  const bag=METERS.map((m,j)=>({meter:m,who:alliances[m][((seed>>>j)+j)%3],trust:3}));
  const waiting=bag.splice((seed>>>0)%4,1)[0];
  return {members:bag,waiting,cycles:0,ousted:0,proposal:null};
}

// The most helpful reading of each draft determines each delegate's vote.
// The chair can break a unanimous vote to keep both options available.
export function convene(h,card){
  h.proposal=null;
  const sides=h.members.map(({meter},j)=>{
    const d=(card.right.fx?.[meter]||0)-(card.left.fx?.[meter]||0);
    return d>0?'right':d<0?'left':(card.id.length+j+h.cycles)%2?'left':'right';
  });
  if(new Set(sides).size===1)sides[h.cycles%3]=sides[0]==='right'?'left':'right';
  h.members.forEach((m,j)=>m.vote=sides[j]);
}
export function cosign(h,card,i,meters){
  const m=h.members[i];
  if(!m)return null;
  const side=m.vote;
  if(h.proposal&&h.proposal!==side)return null;
  const base=card[side],fx={...base.fx},key=m.meter;
  // The sponsor spends influence to draw one meter toward the centre.
  const shelter=m.trust===4?12:5;
  const delta=50-meters[key]-(fx[key]||0);
  fx[key]=(fx[key]||0)+Math.sign(delta)*Math.min(shelter,Math.abs(delta));
  const replaced=[];
  h.members.forEach((p,k)=>{
    if(p===m)p.trust=Math.min(4,p.trust+1);
    else if(p.vote!==side)p.trust--;
    if(!p.trust){
      // A lost seat yanks its ministry toward the closer ending.
      const k0=p.meter;
      fx[k0]=(fx[k0]||0)+(meters[k0]<50?-12:12);
      p.trust=3;h.members[k]=h.waiting;h.waiting=p;
      replaced.push(p.who);h.ousted++;
    }
  });
  h.proposal=null;
  h.cycles++;
  return {side,replaced,amended:{...card,[side]:{...base,fx}}};
}

// Reject the active crisis card with an Emergency Council Veto and reconvene the chamber.
export function vetoDecree(h, run) {
  const res = veto(run);
  if (!res) return null;
  if (h) {
    h.vetosUsed = (h.vetosUsed || 0) + 1;
    convene(h, res.next);
  }
  return res;
}

export function harmonyState(run) {
  if (!run) return { ratio: 0, hot: false, text: 'Harmony' };
  if (run.vetos > 0) return { ratio: 1, hot: true, text: `Veto ×${run.vetos}` };
  if (run.goldenStreak > 0) {
    const step = run.goldenStreak % VETO_EVERY;
    return { ratio: step === 0 ? 1 : step / VETO_EVERY, hot: run.goldenStreak >= 2, text: `Era ×${run.goldenStreak}` };
  }
  return { ratio: 0, hot: false, text: 'Harmony' };
}

export function dais(stage,sign){
  const box=document.createElement('section'),heading=document.createElement('div');
  box.className='al-council';box.hidden=true;
  heading.className='al-roll';box.append(heading);
  const buttons=[0,1,2].map(i=>{
    const btn=document.createElement('button');
    btn.type='button';
    const cv=document.createElement('canvas');
    cv.width=cv.height=144;
    const title=document.createElement('b'),dots=document.createElement('span');
    btn.append(cv,title,dots);
    btn.addEventListener('click',()=>sign(i));
    box.append(btn);
    return {btn,cv,title,dots};
  });
  stage.append(box);
  return {
    hide(){box.hidden=true},
    resize(bottom,height){
      box.style.setProperty('bottom',bottom+'px');
      box.style.setProperty('height',height+'px');
    },
    show(h){
      box.hidden=false;
      heading.textContent=h.proposal?'Sign with a matching delegate or switch sides':'Pick a sponsor  /  their meter moves toward 50';
      buttons.forEach(({btn,cv,title,dots},i)=>{
        const p=h.members[i],who=WHO[p.who];
        const c=cv.getContext('2d');
        drawWindowBg(c,0,0,144,144,who.bg);
        if (!delegate(c,p.who,0,0,144,144)) drawBust(c,p.who,0,0,144,144,{zoom:1.08});
        title.textContent=(p.vote==='left'?'L ':'R ')+short[METERS.indexOf(p.meter)];
        dots.textContent='QWE'[i]+' '+Array.from({length:4},(_,k)=>k<p.trust?'*':'-').join('');
        btn.dataset.vote=p.vote;
        btn.dataset.risk=p.trust===1?'risk':p.trust===4?'full':'';
        btn.dataset.picked=String(h.proposal===p.vote);
        btn.setAttribute('aria-label',who.name+' backs '+p.vote+'. '+METER_NAMES[p.meter]+' trust '+p.trust+' of four.');
      });
    },
  };
}
