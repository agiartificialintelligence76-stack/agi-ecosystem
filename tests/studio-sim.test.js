import test from 'node:test';
import assert from 'node:assert/strict';
import { shoot,cast,frameState,expose } from '../src/games/goinglive/director.js';
import { splice,slide,nextCut } from '../src/games/realorai/film.js';
import { hands } from '../src/games/finalanswer/panel.js';
import { orbit,drift,launch,delta } from '../src/games/singularity/orbit.js';
import { startHive,routeBee,fly } from '../src/games/growthstock/apiary.js';
import { createSim,step,STEP } from '../src/games/growthstock/sim.js';
import { makeConfig } from '../src/games/growthstock/seasons.js';

test('a sharp close-up takes time and the subject must actually be in shot',()=>{
  const idea={title:'the impossible duet'},d=shoot(idea,0);
  assert.deepEqual(cast(d),cast(shoot(idea,0)));
  d.x=d.y=0;d.focus=1;
  assert.equal(frameState(d).ready,false);
  [d.x,d.y]=cast(d)[0];
  assert.ok(frameState(d).ready);
  expose(d);
  assert.equal(d.takes.length,1);
  expose(d); // During shutter lock.
  assert.equal(d.takes.length,1);
});

test('all splice layouts are solvable at par and reject invalid positions',()=>{
  for(let i=0;i<80;i++){
    const f=splice('fern',i);
    assert.deepEqual(f,splice('fern',i));
    assert.equal(slide(f,-2),false);
    for(let j=0;j<f.swaps;j++){
      assert.equal(slide(f,nextCut(f)),false);
      assert.equal(slide(f,nextCut(f)),true);
    }
    assert.ok(f.done);
    assert.equal(slide(f,0),false);
    assert.equal(f.moves,f.swaps);
  }
});

test('the single bluff is identifiable and every pair of honest hands agrees',()=>{
  for(let i=0;i<64;i++){
    const q={id:String(i),options:['a','b','c','d'],correct:i%4};
    const p=hands(q);
    assert.deepEqual(p,hands(q));
    assert.equal(p.filter(g=>!g.pair.includes(q.correct)).length,1);
    for(const guest of p){
      const [x,y]=p.filter(g=>g!==guest);
      assert.deepEqual(x.pair.filter(i=>y.pair.includes(i)),[guest.answer]);
    }
  }
});

test('magnetic passes curve, clear crystals and reset streak on a miss',()=>{
  const a=orbit(),b=orbit();let full=false;
  for(let i=0;i<2000;i++){
    const hit=drift(a,1/60,true);
    if(hit?.full)full=true;
    drift(b,1/60,true);
  }
  assert.deepEqual(a,b);
  assert.ok(full);
  assert.ok(Math.abs(delta(.01,Math.PI*2-.01)-.02)<1e-6);
  const c=orbit();launch(c);c.travel=.999;c.angle=0;c.turn=c.aim=Math.PI;
  assert.equal(drift(c,.01).caught,false);
  assert.equal(c.chain,0);
});

test('programming the bee affects future plantings and closed stops cannot enter a loop',()=>{
  function run(){
    const s=createSim(makeConfig({mode:'season',season:'q1'}),4);
    const h=startHive(s);
    assert.equal(routeBee(h,s,0,s.sel),false);
    assert.equal(h.route.length,3);
    for(let i=0;i<300;i++){fly(h,s,STEP);step(s,STEP)}
    assert.ok(h.blooms>0);
    assert.ok(s.stats.harvested>0);
    routeBee(h,s,6,s.sel,'replace');
    assert.deepEqual(h.route,[{i:6,crop:s.sel}]);
    routeBee(h,s,6,s.sel,'toggle');
    assert.equal(h.route.length,0);
    return h;
  }
  assert.deepEqual(run(),run());
});

import { house,convene,cosign } from '../src/games/alignment/council.js';
import { Run } from '../src/games/notarobot/run.js';
import { detail,indexAt,inspection } from '../src/games/notarobot/lineup.js';

test('a council always offers both choices, protects the sponsor and replaces a lost seat',()=>{
  const h=house(12),card={id:'hello',left:{fx:{}},right:{fx:{}}};
  convene(h,card);
  const meters={people:19,safety:24,compute:23,heart:80};
  assert.equal(new Set(h.members.map(p=>p.vote)).size,2);
  const other=h.members.find(p=>p.vote!==h.members[0].vote);
  other.trust=1;
  h.proposal=other.vote;
  assert.equal(cosign(h,card,0,meters),null);
  h.proposal=null;
  const {side,amended,replaced}=cosign(h,card,0,meters);
  assert.deepEqual(replaced,[other.who]);
  assert.equal(Math.abs(amended[side].fx[h.members[0].meter]),5);
  assert.equal(h.ousted,1);
  assert.deepEqual(card[side].fx,{});
});

test('each lineup has a unique ID and touch regions cover the three slots',()=>{
  const lane=inspection(390,844,14);
  assert.equal(indexAt(lane,-1,844),-1);
  for(let k=0;k<3;k++)assert.equal(indexAt(lane,lane.x+lane.w*(.32+.68*(k+.5)/3),lane.y+12),k);
  for(let i=1;i<=32;i++){
    const a=detail(123,i);
    assert.deepEqual(a,detail(123,i));
    assert.equal(new Set(a.faces.map(f=>f[a.row])).size,3);
  }
});

test('both desks must clear and a late inspection costs one light',()=>{
  const checks=Array.from({length:5},(_,i)=>({id:String(i),setup:()=>({}),update:s=>s.done='pass'}));
  for(const action of ['first','last','late','wrong']){
    const r=new Run({seed:9,checks,split:true});
    r.next();r.setPhase('play');
    const i=r.cur.lineup.target;
    if(action==='first')assert.ok(r.inspect(i));
    r.update(.05);
    if(action!=='first')assert.equal(r.passed,0);
    if(action==='last')assert.ok(r.inspect(i));
    if(action==='late')r.update(2);
    if(action==='wrong')r.inspect((i+1)%3);
    assert.equal(r.phase,'result');
    assert.equal(r.sus,['late','wrong'].includes(action)?1:0);
    assert.equal(r.passed,1-r.sus);
  }
});
