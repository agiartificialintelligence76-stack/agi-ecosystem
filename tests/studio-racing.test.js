import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun as taxi, stepRun as stepTaxi } from '../src/games/robotaxi/sim.js';
import { createAI } from '../src/games/robotaxi/ai.js';
import { dispatch, driveShift, dispatchStep } from '../src/games/robotaxi/dispatch.js';
import { HOLES } from '../src/games/gradient/holes.js';
import { buildHole } from '../src/games/gradient/course.js';
import { createBall, step as updateBall, inPit, PHYS } from '../src/games/gradient/physics.js';
import { tilt, CAPACITY, seedGarden } from '../src/games/gradient/bloom.js';
import { createRun as tower } from '../src/games/stacked/logic.js';
import { rig, release, support, advance } from '../src/games/stacked/crane.js';
import { createWorld } from '../src/games/jaywalk/world.js';
import { createRun as cross } from '../src/games/jaywalk/rules.js';
import { escort, whistle, follow, shelter } from '../src/games/jaywalk/flock.js';
import { createMatch, stepMatch } from '../src/games/airgap/match.js';
import { siege, breakIce, tether } from '../src/games/airgap/siege.js';
import { createSim, stepSim } from '../src/games/overclock/sim.js';
import { attack, invade } from '../src/games/overclock/swarm.js';

test('Bloom Drive seeds two accessible flower centres on every course', () => {
  for (const def of HOLES) {
    const hole = buildHole(def);
    const g = seedGarden(hole, hole.start);
    assert.equal(g.blooms.length, 2, def.id);
    for (const { x, z } of g.blooms) {
      assert.equal(inPit(hole, x, z, 1), -1);
      assert.ok(hole.posts.every(p => Math.hypot(p.x-x,p.z-z)>p.r+1));
    }
    assert.deepEqual(g, seedGarden(hole, hole.start));
  }
});

test('Bloom Drive spends charge on steering only and keeps the cup sealed until both blooms', () => {
  const h = buildHole(HOLES[0]), g = seedGarden(h,h.start);
  const b = createBall(...h.cup);
  assert.ok(tilt(g,b,h,1,0,.1).spend);
  assert.equal(g.charge,CAPACITY-.1);
  tilt(g,b,h,0,0,.1);
  assert.equal(g.charge,CAPACITY-.1);
  assert.notEqual(updateBall(b,h,PHYS.DT),'sink');
  for(const f of [...g.blooms].reverse()) {
    b.x=f.x; b.z=f.z;
    assert.ok(tilt(g,b,h,0,0,.02).petal);
    assert.equal(tilt(g,b,h,0,0,.02).petal, undefined);
  }
  assert.equal(b.sealed,false);
  b.x=h.cup[0]; b.z=h.cup[1]; b.vx=b.vz=0;
  assert.equal(updateBall(b,h,PHYS.DT),'sink');
});

test('Sky Crane checks load at lower joints even when the highest platform overlaps', () => {
  const r = tower(); rig(r);
  const block = x => ({ x,z:0,w:3,d:3 });
  assert.ok(support(r,block(1.2)).strain<1);
  r.floors.push(block(1.2));
  const edge=support(r,block(2.4));
  assert.equal(edge.joint,0);
  assert.ok(edge.strain>1);
  r.crane.anchor=1;
  assert.ok(support(r,block(2.4)).strain<1);
});

test('Sky Crane release commits one flight and locks a deck every five floors', () => {
  const r=tower(); rig(r);
  assert.equal(release(r),false);
  for (let n=1;n<=5;n++) {
    for(let j=0;j<300 && Math.abs(r.crane.predicted)>.06;j++) advance(r,1/120);
    assert.ok(release(r)); assert.ok(!release(r));
    const ev=advance(r,.22);
    assert.equal(ev.kind,'perfect');
    assert.equal(Boolean(ev.bridge),n===5);
  }
  assert.equal(r.crane.anchor,5);
});

test('Duck Crossing banks only surviving ducks and refills whistle once per gate', () => {
  const r=cross(createWorld(17)); escort(r);
  assert.ok(whistle(r)); assert.ok(!whistle(r));
  for(let t=0;t<182;t++) {r.t+=1/120; follow(r,1/120);}
  assert.ok(!whistle(r));
  r.flock.ducks[2].alive=false;
  r.row=r.flock.gate; shelter(r); shelter(r);
  assert.equal(r.hearts,4);
  assert.equal(r.flock.saved,2);
  assert.equal(r.flock.ducks.filter(d=>d.alive).length,3);
  assert.ok(r.flock.gate>=r.row+6);
  assert.equal(r.flock.power,1);
});

test('Icebreakers holds a catch until release and fires a charged pass', () => {
  const m=createMatch();
  siege(m); m.phase='play';
  const p=m.pucks[0], a=m.mallets[0], f=m.ice[0];
  p.ghost=0; p.x=a.x; p.y=a.y-71;
  f.catch=true;
  for(let i=0;i<100;i++) tether(m,1/120);
  assert.equal(f.held,p);
  a.x+=90; f.catch=false; tether(m,1/120);
  assert.ok(p.hot && p.vx>0 && p.vy<0);
  assert.equal(f.held,null); assert.ok(f.cooldown>0);
});

test('Icebreakers scores once on wall collapse, even if all three blocks break in one rally', () => {
  const m=createMatch();
  siege(m); m.phase='play';
  const p=m.pucks[0];
  p.ghost=0;
  for(const b of m.ice[1].blocks.slice(0,2)) {
    p.x=b.x; p.y=68; p.vy=-820;
    assert.equal(breakIce(m,p),-1);
    assert.ok(p.vy>0);
  }
  p.x=m.ice[1].blocks[2].x; p.y=69; p.vy=-810;
  stepMatch(m,1/120);
  assert.deepEqual(m.score,[1,0]);
  assert.ok(m.ice[1].blocks.every(b=>b.hp===1));
});

test('Bug Hunt parries only on the matching rising edge', () => {
  const s=createSim({seed:777}); invade(s);
  s.phase='play';
  const shot={x:214,y:895,side:-1,back:false};
  s.swarm.slots.push(shot);
  s.input.right=true; attack(s,1/120,[]);
  assert.equal(shot.back,false);
  s.input.left=s.prev.left=true; attack(s,1/120,[]);
  assert.equal(shot.back,false);
  s.prev.left=false; attack(s,1/120,[]);
  assert.ok(shot.back);
  for(let i=0;i<80;++i) attack(s,1/120,[]);
  assert.equal(s.swarm.parries,1);
  assert.equal(s.swarm.hp,2);
  assert.ok(s.R.score>0);
});

test('Bug Hunt pulse redirects one live ball and exhausts charge', () => {
  const s=createSim({seed:99}); invade(s); s.phase='play';
  const b={live:true,x:275,y:940,vx:0,vy:590};
  s.input.left=s.input.right=true;
  attack(s,1/120,[b]);
  assert.ok(b.vy<0 && b.bolt>0 && s.swarm.pulse>0);
  b.vy=100;
  attack(s,1/120,[b]);
  assert.equal(b.vy,100);
  b.x=s.swarm.x; b.y=s.swarm.y;
  attack(s,1/120,[b]);
  assert.equal(s.swarm.hp,1);
});

test('Last Train boards only after a deliberate brake and expires unfinished shifts', () => {
  const r=taxi({seed:99});
  dispatch(r);
  r.dist=r.shift.stop; r.x=1500; r.speed=r.cruise*.44;
  dispatchStep(r,.5);
  assert.ok(!r.shift.drop);
  r.shift.brake=true;
  dispatchStep(r,.3);
  assert.ok(!r.shift.drop);
  dispatchStep(r,.05);
  assert.ok(r.shift.drop && r.shift.fast);
  dispatchStep(r,50);
  assert.ok(r.over && !r.shift.won);
});

test('Last Train has a reproducible, winnable three-passenger shift', () => {
  function shift() {
    const r=taxi({seed:7}), ai=createAI(), input={};
    dispatch(r);
    for(let i=0;i<3300 && !r.over;i++) {
      ai.drive(r,input,1/60);
      driveShift(r,input);
      stepTaxi(r,1/60,input);
      r.events.length=0;
    }
    assert.equal(r.shift.deliveries,3);
    assert.ok(r.shift.won);
    return [r.points,r.shift.time,r.x,r.dist];
  }
  assert.deepEqual(shift(),shift());
});


test('Bug Hunt reaches victory once and lets the ending timer expire', () => {
  const s=createSim({seed:100}); invade(s);
  s.swarm.stage=2; s.swarm.hp=1;
  s.phase='play';
  const b=s.balls[0];
  Object.assign(b,{x:s.swarm.x,y:s.swarm.y,mode:'play',live:true});
  for(let i=0;i<900;++i) stepSim(s,1/240);
  assert.ok(s.over && s.swarm.perfect);
  assert.equal(s.ev.filter(e=>e.type==='gameOver').length,1);
});

test('Icebreakers rewards each block once and keeps the rally live', () => {
  const m=createMatch();
  siege(m); m.phase='play';
  const p=m.pucks[0];
  p.ghost=0;
  for (const [i,x] of [203,203,300,397].entries()) {
    p.x=x; p.y=69; p.vy=-810;
    stepMatch(m,1/120);
    assert.equal(m.score[0],[1,1,2,3][i]);
    assert.equal(m.phase,i===3?'goal':'play');
  }
});
