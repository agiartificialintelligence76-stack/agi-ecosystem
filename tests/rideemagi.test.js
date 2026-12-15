import test from 'node:test';
import assert from 'node:assert/strict';
import { createPost, stepPost, postStats } from '../src/games/rideemagi/post.js';

const ground = 604;
function rider() {
  return { post:createPost(), x:0, t:0, v:650, seed:147, phase:'run', score:500,
    gaps:[], obs:[], springs:[], P:{ ground:true, y:ground } };
}
function carry(s) {
  s.x = s.post.letter;
  s.P.ground = false;
  s.P.y = ground-200;
  assert.equal(stepPost(s,ground),'catch');
  stepPost(s,ground);
  assert.equal(s.post.carried,true);
  assert.ok(s.post.box>s.x+1000);
}

test('Sky Post requires an airborne catch, then a duck or dive in range', () => {
  const s = rider();
  s.x = s.post.letter;
  assert.equal(stepPost(s,ground),undefined);
  carry(s);
  s.x = s.post.box;
  assert.equal(stepPost(s,ground),undefined);
  s.P.dive = true;
  assert.equal(stepPost(s,ground),'perfect');
  assert.equal(s.post.perfect,1);
  assert.equal(s.post.longest,1);
  stepPost(s,ground);
  assert.equal(s.post.total,1);
  assert.equal(s.score,500);
});

test('missed mailboxes keep your parcel and reset the chain, avoiding blocked stops', () => {
  const s = rider();
  s.obs = [{x:1750,w:150}];
  s.gaps = [[2000,2350]];
  carry(s);
  assert.ok(s.post.box>2350);
  s.post.chain = 2;
  s.x = s.post.box+220;
  stepPost(s,ground);
  assert.equal(s.post.chain,0);
  assert.equal(s.post.carried,true);
  assert.equal(s.post.box,null);
  stepPost(s,ground);
  s.x = s.post.box-150;
  s.P.duck = true;
  s.P.ground = true;
  s.P.y = ground;
  assert.equal(stepPost(s,ground),'post');
  assert.equal(s.post.perfect,0);
  assert.equal(s.post.longest,1);
});

test('the same route produces repeatable stops, without drawing course randomness', () => {
  function tour() {
    const s = rider();
    const log = [];
    for (let i=0;i<12;i++) {
      carry(s);
      log.push([s.post.letter,s.post.height,s.post.box]);
      s.x = s.post.box+15;
      s.P.duck = true;
      stepPost(s,ground);
      stepPost(s,ground);
      s.P.duck = false;
    }
    assert.equal(s.post.longest,12);
    assert.equal(s.seed,147);
    assert.doesNotMatch(postStats(s.post,{get:()=>'<img>'}),/img/);
    return log;
  }
  assert.deepEqual(tour(),tour());
});

test('menu, boss, paused and finished runs never create new pickups', () => {
  const s = rider();
  const before = { ...s.post };
  s.phase = 'finish'; s.x = 2200;
  stepPost(s,ground);
  assert.deepEqual(s.post,before);
  s.phase = 'run'; s.post = null;
  assert.equal(stepPost(s,ground),undefined);
});
