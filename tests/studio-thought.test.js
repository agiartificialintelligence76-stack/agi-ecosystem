import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun as hotfix, findGroups } from '../src/games/hotfix/rules.js';
import { spool, reel, bestReel, thread, power } from '../src/games/hotfix/deck.js';

test('Hotfix tape loops in both axes and bypasses padlocks', () => {
  const run = hotfix({ seed: 12 });
  const ids = cells => cells.map(c=>c.id);
  const orig = ids(run.cells);
  run.cells[1].lock = 1;
  assert.equal(reel(run.cells,0,false,1).cells[2].id, orig[0]);
  assert.deepEqual(ids(reel(run.cells,0,false,5).cells), orig);
  const a = reel(run.cells,7,true,-3);
  assert.equal(a.cells[1].id,orig[1]);
  assert.deepEqual(ids(reel(a.cells,7,true,3).cells), orig);
});

test('Hotfix simultaneous reels power the same hit, not separate waves', () => {
  const deck = { sockets: [1,13] };
  assert.equal(power(deck, []).mode, null);
  assert.equal(power(deck, [{ cells:[0,1,2] }]).mode, 'patch');
  assert.equal(power(deck, [{ cells:[1,7,13] }]).mode, 'power');
});

test('Hotfix tape commits only at the end of a program, including an early fire', () => {
  function play(seed) {
    const run = hotfix({seed, mode:'lab'});
    spool(run);
    while (!run.over) {
      const turn = run.turns;
      assert.equal(thread(run,null),null);
      assert.equal(thread(run,bestReel(run)), null);
      assert.equal(run.turns,turn);
      const shot = thread(run, turn%2 ? null : bestReel(run));
      assert.ok(shot.some(s=>s.kind==='hits'));
      assert.equal(run.turns,turn+1);
      assert.deepEqual(findGroups(run.cells),[]);
    }
    assert.equal(run.turns,10);
    assert.ok(run.damage>0);
    assert.equal(thread(run,null),null);
    return [run.damage,run.cells];
  }
  assert.deepEqual(play(42), play(42));
});

import {createRun as riverRun} from '../src/games/contextwindow/rules.js';
import {river,mark,sketch,unmark,reverse,sail,swim} from '../src/games/contextwindow/river.js';
test('Ink River, preview costs no ink or time and the first stroke blooms as shown', () => {
  const run=river(riverRun({seed:71,tides:true}));
  const { x,y }=run.head;
  const tokens=structuredClone(run.tokens);
  sketch(run,x+4,y);
  assert.equal(run.river.points.length,4);
  assert.equal(run.river.points.at(-1).bloom,true);
  unmark(run);
  assert.equal(mark(run,'right'),true);
  swim(run,1/60);
  assert.deepEqual(run.tokens,tokens);
  assert.equal(run.river.ink,52);
  sail(run);
  assert.equal(mark(run,'up'),false);
  for(let t=0;t<60;t++)swim(run,1/60);
  assert.equal(run.steps,4);
  assert.equal(run.stats.commits,1);
  assert.ok(run.river.ink>52);
  const tail={...run.body.at(-1)};
  assert.equal(reverse(run),true);
  assert.equal(run.head.x,tail.x);
  assert.equal(reverse(run),false);
});

test('Ink River stops a dry run while Zen is inexhaustible', () => {
  for(const mode of ['classic','zen']){
    const s=river(riverRun({seed:10,mode}));
    s.river.ink=1;
    mark(s,'right');
    sail(s);
    for(let i=0;i<20;i++)swim(s,1/60);
    assert.equal(!!s.over,mode==='classic');
  }
});

import { pinAt, pinScreen, snippet, stick } from '../src/games/hallucination/case.js';
import { createRun as evidence, startScene, tap } from '../src/games/hallucination/rules.js';
test('The Missing Prints, matching the wrong print is a miss even over another tear',()=>{
  const sc={diffs:Array.from({length:5},(_,i)=>({region:[i*50,40,i*50+22,62]}))};
  const run=evidence({mode:'daily',seed:75});
  startScene(run);
  const file={chosen:0,chain:0};
  assert.equal(tap(run,sc,62,50,4,file.chosen).type,'wrong');
  assert.ok(run.elapsed>0);
  for(let i=0;i<5;i++){
    assert.equal(pinAt(...pinScreen({x:0,y:0,w:400},i)),i);
    const x=i*50+11;
    assert.equal(tap(run,sc,x,50,4,file.chosen).type,'find');
    assert.equal(tap(run,sc,x,50,4,file.chosen),null);
    assert.equal(stick(file,run.sceneFound,3),i===2);
  }
  assert.equal(file.chosen,-1);
  assert.equal(run.cleared,true);
  assert.ok(snippet(sc.diffs[0].region,1).width>snippet(sc.diffs[0].region,10).width);
});

import {createLevel,postOffice,pick,settle,retrieve} from '../src/games/toomanytabs/rules.js';
import {pigeonholes} from '../src/games/toomanytabs/manifest.js';
test('Puppy Post manifests have three distinct destinations and a zero-backlog solution',()=>{
  for(const level of [1,4,8,16,24]){
    const run=postOffice(createLevel({seed:140,level}));
    const clone=postOffice(createLevel({seed:140,level}));
    assert.deepEqual(run.mail,clone.mail);
    assert.ok(run.mail.jobs.every(job=>new Set(job).size===3));
    for(const id of run.solution){
      assert.ok(pick(run,id));
      settle(run);
      assert.equal(pigeonholes(run).overflow.length,0);
    }
    assert.ok(run.won);
    assert.equal(run.mail.perfect,run.mail.jobs.length);
  }
});
test('Puppy Post pup can retrieve a specific missing stamp once per charge',()=>{
  const run=postOffice(createLevel({seed:151,level:9}));
  assert.ok(!retrieve(run,8));
  assert.ok(retrieve(run,1));
  settle(run);
  assert.equal(pigeonholes(run).slots[1],run.fetchId);
  assert.equal(run.treats,0);
  assert.ok(!retrieve(run,2));
});

import { createSim as watch } from '../src/games/guardrails/sim.js';
import { order,autoOrder } from '../src/games/guardrails/owl.js';
test('Night Watch eclipses protect an enemy until a swoop, then a cooldown takes effect',()=>{
  const sim=watch({seed:1,night:true});
  sim.sendWave();
  const c=sim._spawn('blob',0,1,4);
  assert.ok(c.veil);
  assert.equal(sim._hurt(c,100,'splash'),0);
  assert.ok(order(sim,c.x,c.y));
  assert.ok(!order(sim,c.x,c.y));
  for(let i=0;i<30;i++)sim.update(1/60);
  assert.equal(c.veil,false);
  assert.ok(c.hp<c.max);
  assert.ok(sim.owl.caught>=1);
  assert.ok(!watch({seed:1}).owl);
});
test('Night Watch auto flight is deterministic across many waves',()=>{
  function fly(){
    const sim=watch({seed:191,night:true});
    sim.sendWave();
    for(let i=0;i<3600;i++){
      autoOrder(sim);
      sim.update(1/60);
    }
    assert.ok(sim.owl.casts>2);
    return [sim.owl.casts,sim.owl.caught,sim.hearts,sim.kills];
  }
  assert.deepEqual(fly(),fly());
});

import { createSim as dreams, step, STEP } from '../src/games/overthinking/sim.js';
import { makeConfig } from '../src/games/overthinking/nights.js';
import { moonrise,point,shoot,trajectory,lullaby } from '../src/games/overthinking/moon.js';
test('Moon Billiards previews cost no progress, redirects are limited and wishes split',()=>{
  const s=dreams({...makeConfig({mode:'night',night:1}),constellations:true},115);
  moonrise(s);
  const m=s.moon;
  point(s,2,2);
  const path=trajectory(s);
  assert.ok(path.length>=3);
  assert.equal(m.casts,0);
  m.ready=true;
  assert.ok(shoot(s));
  assert.equal(m.balls.length,3);
  assert.equal(m.ready,false);
  step(s,STEP);
  assert.ok(point(s,2,7));
  assert.ok(shoot(s));
  assert.ok(!point(s,2,8));
  for(let i=0;i<110;i++)step(s,STEP);
  assert.equal(m.balls.length,0);
});
test('Moon Billiards can clear real thoughts and earn journal progress without a drawn loop',()=>{
  function play(){
    const s=dreams({...makeConfig({mode:'night',night:1}),constellations:true},120);
    moonrise(s);
    for(let frame=0;frame<1200;frame++){
      lullaby(s,STEP);
      step(s,STEP);
    }
    assert.ok(s.stats.sorted>=3);
    assert.ok(s.stats.biggest>=3);
    assert.equal(s.pen.down,false);
    return [s.score,s.stats];
  }
  assert.deepEqual(play(),play());
});

test('Ink River previews of a wild first token never mutate or reroll a live draw',()=>{
  const s=river(riverRun({seed:123,tides:true}));
  const draw=s.tokens.find(t=>t.y===s.head.y&&t.x===s.head.x+1);
  draw.kind='wild';
  const snapshot=s.rnd.state;
  for(let i=0;i<5;i++){
    assert.ok(mark(s,'right'));
    unmark(s);
  }
  assert.equal(s.rnd.state,snapshot);
  assert.equal(s.body.length,0);
  assert.equal(s.stats.eaten,0);
});

test('Puppy Post jams on four surplus tabs even if several are identical',()=>{
  const s=postOffice(createLevel({seed:55,level:3}));
  const job=new Set(s.mail.jobs[0]);
  const spare=s.tiles.find(t=>!job.has(t.kind)).kind;
  for(let i=0;i<4;i++) {
    const id=s.solution[i];
    s.tiles[id-1].kind=spare;
    assert.ok(pick(s,id));
    settle(s);
    assert.equal(s.over,i===3);
  }
  assert.equal(s.cause,'full');
  assert.equal(s.closed,0);
});

test('A hoot freezes a crowd and earns the next moon charge exactly once',()=>{
  const s=watch({seed:21,night:true});
  s.sendWave();
  const crowd=Array.from({length:5},()=>s._spawn('blob',0,1,13));
  const a=crowd[0];
  s.owl.x=a.x;s.owl.y=a.y;
  assert.ok(order(s,a.x,a.y));
  for(let i=0;i<25;i++)s.update(1/60);
  assert.ok(crowd.every(c=>c.slowT>0 && !c.veil));
  assert.equal(s.owl.bright,true);
  assert.equal(s.owl.streak,0);
  assert.equal(s.drain().filter(e=>e.type==='moon').length,1);
});
