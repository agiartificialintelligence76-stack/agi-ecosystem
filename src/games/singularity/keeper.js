// Reading the orbit never drives it. These records, portraits and meters
// can disappear without affecting the next bounce or the saved economy.
import { el } from '../kit/shell.js';
import { STAGES } from './data.js';
import { canAscend, stageOf, stageProgress, toNextInsight } from './econ.js';
import { flops, need } from './format.js';
import { drawSpirit, kitten } from './spirit.js';
import { wordmark } from './lettering.js';
import { pixelIcon } from './machines.js';
import { observe, readAtlas, resumeLights, saveAtlas } from './atlas.js';
import { createChart } from './chart.js';
import { celestialRank } from './orbit.js';

const write=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
const number=n=>n.toLocaleString('en-US');

export function titleArt(root){
  const title=root.querySelector('.ak-title');
  title.classList.remove('is-illustrated');
  title.querySelector('.ak-marquee')?.remove();
  const logo=title.querySelector('.ak-logo');
  logo.setAttribute('aria-label','Singularity');
  logo.replaceChildren(wordmark());
  const keeper=title.querySelector('.ak-kicker b');
  title.querySelector('.ak-kicker').replaceChildren(keeper);
}

function portrait(i){
  const canvas=el('canvas',{width:100,height:100,'aria-hidden':true,class:'sg-portrait'});
  const ctx=canvas.getContext('2d');
  const paint=()=>{
    ctx.clearRect(0,0,100,100);
    drawSpirit(ctx,{x:50,y:50,size:98,stage:i,t:0,mood:'idle',reduced:true});
  };
  paint();
  if(!kitten.image?.naturalWidth)kitten.ready.then(ok=>{if(ok)paint();});
  return canvas;
}
const tag=(label)=>el('span','sg-stat-name',label);

export function createKeeper(shell,ui,g,old){
  const score=el('b',null,'0'),best=el('b',null,'0'),rankVal=el('b',null,'C');
  const chain=el('div','sg-tally',pixelIcon('chain'),score,tag('chain'));
  const record=el('div','sg-record',tag('Best'),best);
  const rankChip=el('div','sg-rank',tag('Rank'),rankVal);
  const lit=STAGES.slice(1).map(()=>pixelIcon('crystal'));
  const series=el('span','sg-series','0/5');
  const crystals=el('button',{class:'sg-crystals',type:'button'},...lit,series);
  shell.root.querySelector('.ak-hud').prepend(chain,record,rankChip,crystals);

  const name=el('b'),goal=el('span','sg-target'),fill=el('i');
  const current=el('div','sg-form-name',name,goal);
  const meter=el('span','sg-form-meter',fill);
  const progress=el('button',{class:'sg-evolution',type:'button',title:'Open your collection in Log'},
    el('span','sg-form-id'),el('span','sg-evo-body',current,meter),el('span','sg-evo-link','Forms'));
  progress.addEventListener('click',()=>{g.act.sfx('select');g.act.tab('log');ui.root.querySelector('.sg-pane-log').scrollTop=ui.root.querySelector('.sg-atlas').offsetHeight+12;});
  ui.view.append(progress);
  const caption=el('b','sg-collection-name'),status=el('span');
  const pages=STAGES.map((st,i)=>el('button',{class:'sg-form-page',type:'button',onclick:()=>select(i)},portrait(i)));
  const catches=el('b'),recordTotal=el('b'),sets=el('b');
  const stat=(node,label)=>el('div',null,node,tag(label));
  ui.root.querySelector('.sg-pane-log').prepend(el('section','sg-collection',
    el('div','sg-collection-head',caption,status),
    el('div','sg-form-pages',...pages),
    el('div','sg-totals',stat(catches,'Catches'),stat(recordTotal,'Best chain'),stat(sets,'Full sets'))));
  const burst=el('span',{class:'sg-award',hidden:true,role:'status'});
  ui.view.append(burst);

  let form=-1,high=-1,lastCount=-1,lastChain=-1,lastTick=-1,display=0,curRank='C';
  const sky=createChart(ui,g,crystals);
  let memory=read(old), atlas=readAtlas(old);
  function restore(o) {
    resumeLights(atlas,o);
    lastChain=lastCount=-1;
    sky.refresh(atlas);
  }
  restore(g.comet);
  function read(data) {
    const clean=key=>Number.isSafeInteger(data?.[key]) && data[key]>=0?data[key]:0;
    return {best:clean('best'),hits:clean('hits')};
  }
  function select(i){
    pages.forEach((p,k)=>p.setAttribute('aria-pressed',String(k===i)));
    write(caption,i<=high?STAGES[i].name:'Unknown form');
    write(status,i===form?'Current form':i<=high?'Discovered':'At '+need(STAGES[i].at)+' FLOPs');
  }
  function progressAt(s){
    const i=stageOf(s.run),next=STAGES[i+1];
    if(i!==form || high!==(s.sing?STAGES.length-1:i)){
      form=i;high=s.sing?STAGES.length-1:i;
      write(name,STAGES[i].name);
      ui.root.dataset.form=String(i);
      progress.firstElementChild.replaceChildren(portrait(i));
      pages.forEach((p,k)=>{
        p.classList.toggle('is-locked',k>high);
        p.setAttribute('aria-label',k<=high?STAGES[k].name:'Undiscovered form '+(k+1));
      });
      select(i);
    }
    if (next) write(goal,flops(s.run)+' / '+need(next.at));
    else write(goal,canAscend(s) ? 'Singularity ready' : need(toNextInsight(s)) + ' to Insight');
    fill.style.setProperty('--growth',stageProgress(s.run).toFixed(4));
    write(catches,number(memory.hits));write(recordTotal,number(memory.best));write(sets,number(atlas.sets));
    write(best,number(memory.best));
    const nextRank=celestialRank({...g.comet,chain:Math.max(g.comet.chain,memory.best)},atlas.sets);
    if(nextRank!==curRank){
      curRank=nextRank;
      write(rankVal,curRank);
      rankChip.dataset.rank=curRank;
    }
  }
  function impact(o,info){
    const completed=observe(atlas,o,info);
    sky.refresh(atlas);
    lastTick=-1;
    if(!info.caught)return;
    memory.hits++;
    const isRecord=o.chain>memory.best;
    memory.best=Math.max(o.chain,memory.best);
    const milestone=[3,5,10,15].includes(o.chain)||o.chain%25===0;
    if(info.full || info.syzygyTriggered || info.starComet || milestone){
      burst.hidden=false;
      burst.textContent=completed?(completed.gold?'★ ':'')+sky.nameAt(completed.finished)+'  ×48':info.syzygyTriggered?'SYZYGY OVERDRIVE  ×2':info.starComet?'STAR-COMET  ×'+info.syzygyMult:isRecord?'NEW BEST  '+o.chain:o.chain+' IN A ROW';
      burst.classList.toggle('is-full',info.full || info.syzygyTriggered || info.starComet);
      display=o.t+.95;
    }
  }
  function frame(o,s){
    if(o.chain!==lastChain || lastCount!==o.laps){
      write(score,number(o.chain));write(best,number(memory.best));
      chain.classList.toggle('is-hot',o.chain>=5);
      chain.classList.toggle('is-long',o.chain>=100);
      if(o.chain>0 && lastChain<o.chain){
        chain.classList.remove('is-pop');
        void chain.offsetWidth;
        chain.classList.add('is-pop');
      }
      lit.forEach((icon,i)=>icon.classList.toggle('lit',!!o.lit[i]));
      write(series,o.lit.filter(Boolean).length+'/5');
      lastCount=o.laps;lastChain=o.chain;
    }
    if(o.t>=display || !o.active)burst.hidden=true;
    if(o.t-lastTick>=.16 || o.t<lastTick || form!==s.stage){
      progressAt(s);lastTick=o.t;
    }
  }
  function reset(){
    memory=read(null);
    atlas=readAtlas();
    restore(g.comet);
    form=lastChain=lastCount=lastTick=-1;
    display=0;
  }
  return {impact,frame,reset,restore,get rank(){return curRank;},get skySeed(){return sky.seed;},snapshot:()=>({...memory,...saveAtlas(atlas)})};
}
