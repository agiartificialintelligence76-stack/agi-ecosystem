import test from 'node:test';
import assert from 'node:assert/strict';
import { nova, fuse, project, undo } from '../src/games/starfold/nova.js';
import { heist, sneak, solve } from '../src/games/catburglar/inside.js';
import { flight, guide, weave, back, nextBed } from '../src/games/nightlight/firefly.js';
import { counter, plate, rush, planTrain } from '../src/games/bentoshift/domino.js';
import { duet, swim } from '../src/games/twintide/duet.js';
import { startRoute, fly, aimBank, launchBank } from '../src/games/skyhook/whiplash.js';

const daily = { seed:7,mode:'daily',day:'2026-12-16' };
const mass = board => board.reduce((n,k)=>k==null?n:n+2**k,0);

test('Supernova preserves stellar mass, pins the crown and deals eight solvable skies',()=>{
  for(let seed=0;seed<24;seed++) {
    const s=nova({...daily,seed});
    for(let i=0;i<8;i++) {
      assert.equal(s.sky,i+1);
      const total=mass(s.board);
      assert.ok(s.moves.length>0);
      for(const [a,b] of s.moves) {
        assert.equal(project(s.board,s.nest,s.nest,a),null);
        const event=fuse(s,a,b);
        assert.ok(event);
        assert.equal(mass(event.after),total);
        assert.ok(event.after[event.nest]!=null);
      }
    }
    assert.ok(s.won);
    assert.equal(s.perfect,8);
    assert.equal(fuse(s,1,2),null);
  }
});
test('Supernova undo restores ink and score without refunding par',()=>{
  const s=nova(daily), before=s.board.slice();
  assert.deepEqual(s,nova(daily));
  assert.equal(undo(s),false);
  fuse(s,...s.moves[0]);
  assert.equal(undo(s),true);
  assert.deepEqual(s.board,before);
  assert.equal(s.score,0);
  assert.equal(s.used,1);
  for(const pair of s.moves) fuse(s,...pair);
  assert.equal(s.perfect,0);
});

test('Inside Job mirrors a kitten and verifies both escape routes in every gallery',()=>{
  for(const seed of [7,9,13,22]) {
    const s=heist({...daily,seed});
    assert.deepEqual(s,heist({...daily,seed}));
    assert.equal(sneak(s,-1),null);
    for(let j=0;j<6;j++) {
      assert.equal(solve(s.room).length,s.room.par);
      const route=solve(s.room,s,true);
      assert.ok(route.length<=s.room.limit);
      for (const move of route) {
        const event=sneak(s,move);
        assert.ok(event);
        if(j===0 && !event.turn) assert.equal(event.next-event.pal,event.from-event.to);
      }
      assert.equal(s.gems,j+1);
      assert.equal(s.hearts,3);
    }
    assert.ok(s.won);
  }
});

test('Firefly Thread is reversible across portals and each transformed bed is solvable',()=>{
  for(let seed=0;seed<256;seed+=32) {
    const s=flight({seed});
    for (let i=0;i<10;i++) {
      assert.equal(weave(s,s.board.end),false);
      for (let n=0;n<s.board.par;n++) {
        const next=guide(s);
        assert.ok(weave(s,next));
        if (s.light.segments.at(-1).jump!=null) {
          assert.ok(back(s));
          assert.equal(guide(s),next);
          assert.ok(weave(s,next));
        }
      }
      assert.equal(s.light.lit.length,s.board.buds.length);
      assert.ok(s.earned);
      nextBed(s);
    }
    assert.ok(s.done);
  }
  assert.deepEqual(flight(daily),flight({...daily,seed:19}));
});

test('Sushi Dominoes carries dishes, disallows taking an empty plate, and links three lunches in four picks',()=>{
  const s=counter(daily);
  assert.deepEqual(s,counter(daily));
  const first=planTrain(s);
  assert.ok(plate(s,first).starter);
  assert.equal(plate(s,first),null);
  for(let i=1;i<=3;i++) assert.equal(plate(s,planTrain(s)).combo,i);
  assert.equal(s.triples,1);
  assert.equal(s.served,3);
  assert.equal(plate(s,3),null);
  for(let t=0;t<7200;t++) {
    if(t%65===0) plate(s,planTrain(s));
    rush(s);
  }
  assert.ok(s.won && s.triples>=10);
  assert.equal(s.elapsed,7200);
});

test('Koi Waltz scores on contact, grants a one-use shield and ends after forty pairs',()=>{
  const s=duet(daily);
  assert.deepEqual(s,duet(daily));
  while(!s.over) swim(s,0,true);
  assert.deepEqual([s.pairs,s.suns,s.best,s.won],[40,10,40,true]);
  const miss=duet(daily);
  while(!miss.ward) swim(miss,0,true);
  for(let i=0;i<4;i++) {
    miss.aim=miss.target+Math.PI;
    let event;
    while(!event && !miss.over) event=swim(miss);
    assert.equal(event.saved,i===0);
  }
  assert.ok(miss.over && !miss.won);
});

test('Whiplash accepts one course correction and daily routes support perfect deliveries',()=>{
  for(let seed=1;seed<=35;seed++) {
    const s=startRoute({...daily,seed});
    for (let i=0;!s.over && i<10000;i++) fly(s,true);
    assert.ok(s.won);
    assert.equal(s.delivered,12);
    assert.ok(s.relays>0);
  }
  const s=startRoute(daily);
  assert.deepEqual(s,startRoute(daily));
  aimBank(s);
  launchBank(s);
  for(let i=0;i<60;i++) fly(s);
  aimBank(s);
  launchBank(s);
  assert.ok(s.bank);
  aimBank(s);
  assert.equal(s.aiming,false);
});
