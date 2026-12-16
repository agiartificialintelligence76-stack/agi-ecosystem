import { el } from '../kit/shell.js';
import { chart, objective } from './atlas.js';
import { drawSign, SIGNS } from './signs.js';

const star = () => el('canvas',{class:'sg-sign',width:240,height:240,'aria-hidden':true});
const draw = (canvas, sign, lit) => {
  const c = canvas.getContext('2d');
  c.clearRect(0,0,240,240);
  drawSign(c,{...sign,x:120,y:120,size:226,lit});
};
const lookUp = n => {
  const sign = chart(n, SIGNS.length);
  sign.name = SIGNS[sign.index].name;
  return sign;
};

export function createChart(ui, g, crystals) {
  const mini = star(), picture = star();
  const title = el('b'), challenge = el('span');
  const beacon = el('button', {class:'sg-beacon',type:'button'},
    mini, title, challenge);
  ui.view.append(beacon);

  const label = el('span'), name = el('b'), goal = el('span');
  const arrow = (text,amount) => el('button',{
    class:'sg-page',type:'button','aria-label':amount < 0 ? 'Previous constellation' : 'Next constellation',
    onclick:()=>{g.act.sfx('select');page+=BigInt(amount);show();}
  },text);
  const prev=arrow('‹',-1), next=arrow('›',1);
  const now=el('button',{type:'button',class:'sg-current'},'Current sky');
  const total=el('span');
  const section = el('section',{class:'sg-atlas','aria-label':'Endless star atlas'},
    el('div','sg-atlas-head',el('b',null,'Star atlas'),total,now),
    el('div','sg-atlas-row',prev,picture,el('div','sg-atlas-page',label,name,goal),next));
  const log = ui.root.querySelector('.sg-pane-log');
  log.prepend(section);

  let a, page, seed;
  function show() {
    const sign=lookUp(page);
    const live=page===a.sets, q=objective(a);
    label.textContent='No. '+sign.number+' · '+(live?q.lit+'/5':'Mapped');
    name.textContent=sign.sky+' '+sign.name;
    const distance = Number(a.sets-page);
    const gilded = distance <= 12 && (a.marks & (1 << (distance-1)));
    goal.textContent=live
      ? q.done?'★ Gold secured. Light all five to finish.':'★ '+q.text+' · '+a.progress+'/'+q.goal
      : gilded?'★ Gold chart':'Five crystals lit';
    goal.classList.toggle('is-gold',!!(live?q.done:gilded));
    draw(picture, sign, live?q.lit:5);
    prev.disabled=page===0n;
    next.disabled=live;
    now.hidden=live;
  }
  function refresh(atlas) {
    const follow=!a || page===a.sets || page>atlas.sets;
    a={...atlas};
    if(follow)page=a.sets;
    const sign=lookUp(a.sets);
    seed=a.sets===0n?0:sign.variant;
    const q=objective(a);
    title.textContent='#'+sign.number+' '+sign.name;
    challenge.textContent=q.done?'★ Gold':'★ '+q.label+' '+a.progress+'/'+q.goal;
    challenge.classList.toggle('is-gold',q.done);
    total.textContent='★ '+a.gold.toLocaleString('en-US')+' gold';
    const hint='Open star atlas. '+sign.sky+' '+sign.name+', '+q.lit+' of 5. Bonus: '+q.text;
    beacon.setAttribute('aria-label',hint);
    crystals.setAttribute('aria-label',hint);
    beacon.title=crystals.title=hint;
    draw(mini,sign,q.lit);
    show();
  }
  function open() {
    g.act.sfx('select');
    page=a.sets;show();
    g.act.tab('log');
    log.scrollTop=0;
  }
  crystals.addEventListener('click',open);
  beacon.addEventListener('click',open);
  now.addEventListener('click',open);
  return {refresh, get seed(){return seed;}, nameAt:n=>lookUp(n).name};
}
