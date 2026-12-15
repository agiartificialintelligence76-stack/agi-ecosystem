import test from 'node:test';
import assert from 'node:assert/strict';
import * as league from '../src/games/airgap/rework.js';
import * as duel from '../src/games/vladrunner2049/rework.js';
import * as kite from '../src/games/rideemagi/rework.js';
import * as slope from '../src/games/gradient/rework.js';
import * as dive from '../src/games/skybreak/rework.js';

function advance(game, s, n, pilot = false) {
  for (let i=0; i<n && !s.over; i++) {
    s.t+=1/60;
    if (pilot) game.bot(s);
    game.tick(s,1/60);
  }
  return s;
}
const key = key => ({type:'key',key});
const touch = (type,x,y) => ({type,id:1,x,y});

for (const game of [duel, dive, kite, league, slope]) {
  test(game.info.title+' has a seeded, winnable run and stable results', () => {
    const run = seed => advance(game,game.create(seed),5000,true);
    const a = run(1);
    assert.deepEqual(a,run(1));
    assert.notDeepEqual(game.create(2),game.create(3));
    assert.equal(a.over,true);
    assert.equal(a.won,true);
    assert.ok(Number.isSafeInteger(a.score) && a.score > 0);
    assert.ok(a.stats.length);
    const frozen = structuredClone(a);
    game.input(a,key(' ')); game.tick(a,1/60);
    assert.deepEqual(a,frozen);
  });
}

test('a queued Tag uses forecast charge and both partners survive a clean counter strip', () => {
  const s=duel.create(7);
  duel.input(s,key('4'));
  assert.equal(s.queue.length,0);
  const counter = String(s.intent[0]+1);
  for (const k of [counter,'3','4']) duel.input(s,key(k));
  assert.equal(s.queue.length,3);
  assert.equal(s.lead,0);
  duel.input(s,key('backspace'));
  assert.equal(s.queue.length,2);
  duel.input(s,touch('down',360,457));
  duel.input(s,touch('down',246,555));
  duel.input(s,key('backspace'));
  assert.equal(s.queue.length,3);
  advance(duel,s,140);
  assert.deepEqual(s.hp,[12,12]);
  assert.equal(s.lead,1);
  assert.equal(s.bolts,1);
  assert.equal(s.streak,3);
  assert.equal(s.tags,1);
});

test('a fatal Crush cannot be undone after committing the strip', () => {
  const s=duel.create(11);
  s.hp[0]=5;
  s.intent=[3,2,2];
  for(const k of ['1','2','3','enter']) duel.input(s,key(k));
  advance(duel,s,200);
  assert.equal(s.over,true);
  assert.equal(s.won,false);
  assert.equal(s.beats,1);
});

test('Skybreak waits for steering. A paid phase bypasses just one shutter',()=>{
  const s=dive.create(2);
  advance(dive,s,150);
  assert.equal(s.d,0);
  dive.input(s,key(' '));
  assert.equal(s.phase,false);
  s.fuel=3;
  dive.input(s,touch('down',270,534));
  assert.equal(s.phase,true);
  assert.equal(s.fuel,0);
  dive.input(s,touch('down',200,154));
  advance(dive,s,108);
  assert.equal(s.done,1);
  assert.equal(s.hp,4);
  assert.equal(s.phase,false);
  assert.equal(s.chain,0);
  s.gates[1].angle=Math.PI/2;
  advance(dive,s,84);
  assert.equal(s.hp,3);
});

test('Skybreak wraps angles by the shortest arc and awards centered hits', () => {
  const s=dive.create(2);
  s.a=Math.PI-.001;
  s.gates[0].angle=-Math.PI+.001;
  dive.input(s,touch('down',40,289.85));
  advance(dive,s,108);
  assert.equal(s.cores,1);
  assert.equal(s.fuel,3);
  assert.ok(s.a>Math.PI);
});

test('Mooncat cancel never fires and pouncing turns a jump into a vertical dive', () => {
  const s=kite.create(5);
  kite.input(s,touch('down',133,240));
  kite.input(s,{type:'blur'});
  kite.input(s,touch('up',133,240));
  assert.equal(s.leaps,0);
  kite.input(s,key(' '));
  advance(kite,s,36);
  const x=s.x;
  kite.input(s,touch('down',40,350));
  assert.equal(s.vx,0);
  advance(kite,s,1);
  assert.equal(s.x,x);
  advance(kite,s,14);
  assert.equal(s.index,1);
  assert.equal(s.chain,1);
  assert.equal(s.hp,3);
});

test('Missing all three mooncat jumps stops at zero lives', () => {
  const s=kite.create(7);
  for(let i=0;i<3;i++) {
    kite.input(s,touch('down',383,100));
    kite.input(s,touch('up',383,100));
    advance(kite,s,100);
  }
  assert.equal(s.index,0);
  assert.equal(s.won,false);
  assert.equal(s.hp,0);
});

test('A double spin is safe. A half turn loses a heart and breaks the chain', () => {
  const s=slope.create(2);
  slope.input(s,key(' '));
  while(!s.air && s.z<60) advance(slope,s,1);
  assert.equal(s.air,s.duration);
  advance(slope,s,62);
  slope.input(s,{type:'release',key:' '});
  advance(slope,s,8);
  assert.equal(s.total,2);
  assert.equal(s.star,true);
  assert.equal(s.combo,1);
  s.turns=1.5; s.air=.01;
  advance(slope,s,1);
  assert.equal(s.hp,2);
  assert.equal(s.combo,0);
});

test('Drag steering, cancellation, and slope hazards use the same world space',()=>{
  const s=slope.create(11);
  slope.input(s,touch('down',337,445));
  advance(slope,s,32);
  assert.ok(s.x>3);
  slope.input(s,{type:'cancel'});
  assert.equal(s.pointer,null);
  s.objects=[{z:s.z+.1,kind:'flag',x:s.x}];
  advance(slope,s,1);
  assert.equal(s.hp,2);
});

test('A flat stone stops on target, earns five and leaves the rink for the rival turn',()=>{
  const s=league.create(14);
  league.input(s,touch('down',s.goal.x,s.goal.y));
  league.input(s,touch('up',s.goal.x,s.goal.y));
  assert.equal(s.charge[0],2);
  advance(league,s,89);
  assert.equal(s.turn,1);
  assert.equal(s.side,1);
  assert.equal(s.score,530);
  assert.ok(Math.hypot(s.goal.x-s.stones[0].x,s.goal.y-s.stones[0].y)<4);
  league.input(s,key(' '));
  assert.equal(s.stones.length,1);
});

test('Polar charges change nearby stones in opposite directions without spending past zero',()=>{
  for(const [keyCode,sign] of [['2',1],['3',-1]]) {
    const s=league.create(12);
    s.stones.push({x:s.goal.x+75,y:s.goal.y,vx:0,vy:0,side:1});
    league.input(s,key(keyCode)); league.input(s,key(' '));
    assert.equal(s.charge[0],0);
    advance(league,s,26);
    assert.equal(Math.sign(s.stones[0].vx),sign);
  }
  const s=league.create(2);
  s.charge[0]=0;
  league.input(s,key('2'));
  assert.equal(s.mode,0);
});
