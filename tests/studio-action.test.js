import test from 'node:test';
import assert from 'node:assert/strict';
import * as scaling from '../src/games/scalinglaws/rules.js';
import { shift, pilot } from '../src/games/scalinglaws/titan.js';
import { createWorld, place, resizeWorld, stepWorld } from '../src/games/scamslayer/engine.js';
import { summon, mark, dash, stalk, hunt } from '../src/games/scamslayer/fox.js';

test('Titan Relay: split to train, spend charge to bypass hazards, time a counter to recharge',()=>{
  const s=scaling.createRun({titans:true});
  s.z=5.8;
  shift(s);
  for (let i=0;i<13;i++) scaling.update(s,1/60);
  assert.equal(s.titan.broken,1);
  assert.equal(s.titan.perfect,true);
  assert.equal(s.n,13);
  assert.equal(s.gems,15);
  for (let i=0;i<42;i++) scaling.update(s,1/60);
  assert.equal(s.stats.gates,0);
  assert.ok(s.items.find(it=>it.kind==='gates').done);
  for (let i=0;i<80;i++) scaling.update(s,1/60);
  assert.equal(s.titan.fused,false);
  shift(s);
  assert.equal(s.titan.fused,false, 'empty cell');
});
test('Titan Relay: seeded sentries and rival battles',()=>{
  function play(){
    const s=scaling.createRun({titans:true,seed:99,level:4});
    for(let i=0;i<1800&&!s.over;i++){
      pilot(s); scaling.update(s,1/60,.24);
    }
    assert.ok(s.titan.broken>=3);
    return [s.n,s.score,s.gems,s.titan,s.stats];
  }
  assert.deepEqual(play(),play());
});
test('Foxfire: mark a moving target, turn a corner and dodge a rug. Three cuts unlock safe passage.',()=>{
  const w=createWorld({W:600,H:600,firstAt:20});summon(w);
  place(w,'rug',300,200);place(w,'heart',300,280);
  for (const [x,y] of [[150,420],[150,110],[460,110]]) {
    place(w,'seed',x,y,{vx:12});mark(w,1,x,y);
  }
  assert.equal(w.stats.slain,0);
  assert.equal(w.fox.route.length,3);
  dash(w);
  for(let i=0;i<60;i++){stalk(w,1/60);stepWorld(w,1/60);}
  assert.equal(w.stats.slain,3);
  assert.ok(w.fox.spirit>0);
  mark(w,1,140,310);dash(w);
  resizeWorld(w,900,900);
  assert.equal(w.fox.queue[0].x,210);
  for(let i=0;i<30;i++){stalk(w,1/60);stepWorld(w,1/60);}
  assert.equal(w.stats.rugs,0);assert.equal(w.over,false);
});
test('Foxfire: scoring and dash paths replay with identical results',()=>{
  function play(){
    const w=createWorld({seed:7,start:40,opening:true});summon(w);
    for (let i=0; i<600&&!w.over;i++) {
      hunt(w);stalk(w,1/60);stepWorld(w,1/60);
    }
    assert.ok(w.stats.slain>0);
    return [w.score,w.fox.x,w.fox.y,w.stats];
  }
  assert.deepEqual(play(),play());
});

import { LEVELS } from '../src/games/jailbreak/levels.js';
import * as prison from '../src/games/jailbreak/sim.js';
import { cages, aim, slingshot, selectNext, target } from '../src/games/jailbreak/flock.js';

test('Jailbirds: reachable goals in all stages, wardens remain bosses',()=>{
  for (const level of LEVELS){
    const s=prison.createSim({seed:5});
    prison.startLevel(s,level,{intro:0});
    const f=cages(s);
    if(s.boss) { assert.equal(target(s),undefined); continue; }
    const expected=s.bricks.filter(k=>k.required);
    assert.ok(expected.length>0);
    const first=expected[0];
    aim(s,first.x+first.w/2,first.y+first.h/2);
    assert.equal(target(s),first);
    selectNext(s,1);
    assert.equal(target(s),expected[1]??first);
    for(const k of expected) prison.hitBrick(s,k,'pierce');
    assert.equal(f.rescued,expected.length);
    prison.step(s,1/120);
    assert.equal(s.phase,'clear');
  }
});
test('Jailbirds: a single charge cannot fire again until the next catch',()=>{
  const s=prison.createSim({seed:7});prison.startLevel(s,LEVELS[0],{intro:0});
  const f=cages(s);
  prison.step(s,1/120);
  prison.step(s,1/120,{action:true,dir:0,x:null});
  assert.equal(f.full,false);
  slingshot(s);
  assert.equal(s.events.filter(e=>e.type==='dash').length,1);
  const b=s.balls[0],p=s.paddle;
  Object.assign(b,{x:p.x,y:p.y-b.r-1,vx:0,vy:470});
  prison.step(s,1/120);
  assert.ok(f.full);
});

import * as rail from '../src/games/packetloss/sim.js';
import { whistle, railStep } from '../src/games/packetloss/express.js';

test('Midnight Mail: trains can deliver once at each of four unique stations',()=>{
  for(let maze=0;maze<8;maze++){
    const s=rail.createSim({train:true,maze,seed:44});
    const f=s.express; s.phase='play';
    const d=rail.bfs(s,rail.tileOf(s.player.x,s.player.y));
    assert.equal(new Set(f.stops.map(st=>rail.tileOf(st.x,st.y))).size,4);
    assert.ok(f.stops.every(st=>d[rail.tileOf(st.x,st.y)]>=0));
    for(const st of f.stops) {
      Object.assign(s.player,{x:st.x,y:st.y});
      f.cars=4;
      railStep(s,rail.STEP);railStep(s,rail.STEP);
      assert.equal(f.cars,2);
    }
    rail.step(s);assert.equal(s.phase,'clear');
    rail.nextMaze(s);assert.equal(s.express.done,0);
  }
});
test('Midnight Mail: rush needs a car and cannot stack',()=>{
  const s=rail.createSim({train:true});s.phase='play';
  assert.equal(whistle(s),false);
  s.express.cars=2;
  assert.equal(whistle(s),true);assert.equal(whistle(s),false);
  assert.equal(s.express.cars,1);
  assert.ok(!rail.createSim().express);
});

import * as city from '../src/games/webscraper/rules.js';
import { spin, trail, inside, hunt as weave } from '../src/games/webscraper/spindle.js';
test('Orb Weaver: loop closure captures blocks and stuns a rival but cannot farm the same cell',()=>{
  const s=city.createRound({seed:7});spin(s);
  s.items=[{x:48,y:43.5},{x:10,y:10}];
  const rival=s.holes.find(h=>!h.you);
  Object.assign(rival,{x:48,y:44});
  for(let i=0;i<2;i++){
    const result=[];
    for(const [x,y] of [[46,42],[50,42],[50,45],[46,45],[46,42]]){
      Object.assign(s.me,{x,y});
      result.push(...trail(s,s.me,1/60));
    }
    assert.equal(result[0],s.items[0]);
    assert.equal(s.silk.gems,1);
    assert.equal(rival.webbed,3);
  }
  assert.equal(inside(s.silk.last,{x:20,y:20}),false);
});
test('Orb Weaver: same daily seed and steering recreate a five-cell finish',()=>{
  function play(){
    const s=city.createRound({seed:7});spin(s);
    for(let i=0;i<4200&&!s.over;i++) city.update(s,1/60,h=>h.you?weave(s):null);
    assert.equal(s.over,true); assert.ok(s.silk.gems>=5);
    return [s.me.score,s.silk.gems,s.silk.loops,s.left];
  }
  assert.deepEqual(play(),play());
});

import { createRun } from '../src/games/heartbeat/engine.js';
import { createAutoplay } from '../src/games/heartbeat/autoplay.js';
test('Crossfade: the linked record needs both decks. A clean crossfade scores the full chart.',()=>{
  const notes=[{t:1,lane:0},{t:2,lane:3}];
  const r=createRun(notes,{remix:true});
  const next=r.notes[1];
  assert.equal(next.link,r.notes[0]);
  r.press(0,1);
  assert.equal(r.crossover(0,1.1),next.link);
  r.release(0,1.1);
  assert.equal(r.crossover(0,1.15),null);
  assert.equal(r.press(next.lane,next.t).type,'tap');
  r.update(3);assert.equal(r.counts.miss,2);
  const full=createRun(notes,{remix:true});
  const auto=createAutoplay(full.notes,{seed:4,greatRate:0});
  auto.step(full,3);full.update(3);
  assert.equal(full.score,1000000);assert.equal(full.finalAccuracy,100);
  assert.equal(createRun(notes).notes.length,2);
});
test('Crossfade: chords and sustained ribbons exclude overlapping scratch fills',()=>{
  const notes=[{t:0,lane:1,hold:1},{t:.3,lane:3},{t:1.2,lane:0},{t:1.2,lane:3},{t:2,lane:1}];
  assert.equal(createRun(notes,{remix:true}).notes.length,notes.length);
});

import { createSim, STEP } from '../src/games/lastmodel/sim.js';
import { seize, target as host, conduct } from '../src/games/lastmodel/choir.js';
test('Ghost Choir: possession leap moves to a body and respects recovery time',()=>{
  const s=createSim({choir:true,seed:115});
  const e=host(s,{});const {x,y}=e;
  seize(s); s.update(STEP);
  assert.equal(s.player.x,x);assert.equal(s.player.y,y);
  assert.equal(s.chorus.links,1);
  seize(s);s.update(STEP);assert.equal(s.chorus.links,1);
  assert.equal(createSim().chorus,null);
});
test('Ghost Choir: link three colors for a heal, and drop the choir when the wings expire',()=>{
  const s=createSim({choir:true,seed:31});s.player.hp=45;
  const report=[];
  const tick=dt=>conduct(s,dt,()=>{}, e=>e.dead=true,(id,mask)=>report.push(mask));
  for(let i=0;i<3;i++){
    const e=s.E[i];Object.assign(e,{x:16*i,y:8*i});
    seize(s,e);tick(.01);tick(1.8);
  }
  assert.deepEqual(report,[1,3,7]);
  assert.equal(s.player.hp,53);assert.equal(s.chorus.choirs,1);
  tick(7);assert.equal(s.chorus.host,-1);
});

import { readFileSync } from 'node:fs';
import { notesOf } from '../src/games/heartbeat/chart.js';
test('Crossfade: every difficulty has scratch fills and a possible perfect score',()=>{
  const read=id=>JSON.parse(readFileSync(new URL('../src/games/heartbeat/charts/'+id+'.json',import.meta.url),'utf8'));
  for(const {id} of read('index')){
    const song=read(id);
    for(const [name, chart] of Object.entries(song.charts)){
      const run=createRun(notesOf(chart),{remix:true});
      assert.ok(run.notes.some(n=>n.cross));
      const auto=createAutoplay(run.notes,{seed:1,greatRate:0});
      auto.step(run,run.lastTime+2);
      run.update(run.lastTime+2);
      assert.equal(run.score,1000000,id+' '+name);
    }
  }
});
