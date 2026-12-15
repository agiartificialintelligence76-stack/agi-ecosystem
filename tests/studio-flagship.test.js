import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/games/skybreak/world.js';
import {SkyPhysics, PHYSICS} from '../src/games/skybreak/physics.js';
import {beatAt, Dragon} from '../src/games/skybreak/dragon.js';

test('Dragon line distinguishes short leaps, alternating golden leaps and burnout',()=>{
  const perfect=(index,streak)=>beatAt(index,streak,beatAt(index,streak,0).perfect/(1.18+.06*streak));
  assert.equal(beatAt(1,0,0).skip,1);
  assert.equal(perfect(1,0).skip,2);
  assert.equal(perfect(3,2).skip,4);
  assert.equal(beatAt(7,0,1/1.18).skip,0);
  assert.ok(perfect(6,3).half<perfect(2,1).half);
});

test('Procession clears eight real Rapier platforms in three jumps, grapple cancels, bad roof ignored',async()=>{
  const world=createWorld(1);
  const ph=await SkyPhysics.create(world.platforms,{spawn:world.spawn});
  try{
    const d=new Dragon(world,ph.platforms),dt=PHYSICS.fixedStep;
    const jumps=[];
    for(let i=0;i<9/dt && d.streak<3;i++){
      const ev=d.step(ph,dt,{},true);
      if(!ev?.driven)ph.step(dt,{});
      if(ev?.kind==='launch')jumps.push(ev.distance);
    }
    assert.deepEqual(jumps,[2,2,4]);
    assert.equal(ph.player.supportId,world.route[8]);
    assert.equal(d.streak,3);
    d.route[10].active=false;
    assert.equal(d.aim(ph.player,2),d.route[9]);
    d.press();d.release();
    assert.ok(d.step(ph,dt,{}).driven);
    d.step(ph,dt,{grapplePressed:true});
    assert.equal(d.ride,null);
    d.reset();
    assert.equal(d.streak,0);
    assert.equal(d.spent,false);
  }finally{ph.world.free()}
});

import {createGame, stepGame} from '../src/games/vladrunner2049/engine.js';
import {makeKoi, kiteStep, kiteGravity, koiPilot} from '../src/games/rideemagi/koi.js';

function checkpoint() {
  const s=createGame({mixtape:true,mode:'daily',seed:544});
  s.players[0].x=500;
  stepGame(s);
  return s;
}

test('A radio keeps the lockdown active after the last foe, clean volleys destroy it',()=>{
  function play() {
    const s=checkpoint();
    assert.equal(s.arena.active,true);
    assert.equal(s.tape.relay.hp,2);
    s.enemies.length=0;
    for(let i=0;i<54;i++)stepGame(s);
    assert.equal(s.stageWave,0);
    stepGame(s,[{heavy:true}]);
    for(let i=0;i<125&&!s.tape.window;i++)stepGame(s);
    assert.ok(s.tape.window>0);
    assert.equal(s.tape.relay.hp,1);
    stepGame(s,[{attack:true}]);
    assert.equal(s.tape.rallies,1);
    assert.ok(s.players[0].invuln>0);
    for(let i=0;i<145;i++)stepGame(s);
    assert.equal(s.tape.broken,1);
    assert.equal(s.stageWave,1);
    return [s.score,s.stats,s.tape,s.events];
  }
  assert.deepEqual(play(),play());
  assert.equal(createGame().tape,undefined);
});

test('Holding a strike does not auto-return the cassette, and jumping clears a bass pulse',()=>{
  const s=checkpoint();
  s.enemies.length=0;
  for(let i=0;i<184;i++)stepGame(s,[{heavy:true}]);
  assert.equal(s.tape.rallies,0);
  assert.equal(s.tape.mode,'held');
  const hero=s.players[0];
  const wave=()=>({x:hero.x,face:1,vx:18,hit:[]});
  hero.z=75;
  s.tape.ripples=[wave()];
  stepGame(s);
  assert.equal(hero.hp,hero.maxHp);
  hero.z=0;
  stepGame(s);
  assert.ok(hero.hp<hero.maxHp);
});

function rider() {
  return {koi:makeKoi(5),x:0,finishX:Infinity,phase:'run',
    P:{ground:false,y:290,jumps:1,vy:0},pw:{}};
}

test('Koi opens on hold, glides on release and can dive to smash through a hazard',()=>{
  const s=rider(),k=s.koi,events=[];
  const input=(dt,keys)=>kiteStep(s,dt,keys,604,type=>events.push(type));
  input(.1,{jh:true});
  assert.equal(k.flying,false);
  input(.1,{jh:true});
  assert.ok(k.flying);
  assert.ok(kiteGravity(s,.01,{jh:true},604,0)<0);
  assert.ok(kiteGravity(s,.01,{jh:false},604,0)>0);
  assert.ok(k.fuel<1);
  input(.01,{dp:true});
  assert.ok(s.P.dive&&k.blast>0&&!k.flying);
  assert.deepEqual(events,['unfurl','plunge']);
  const low=k.fuel;
  s.P.ground=true;input(.2,{});
  assert.ok(k.fuel>low);
});

test('The aerial route is repeatable without advancing ground RNG, one bell per pass and three trigger High Tide',()=>{
  const s=rider(),k=s.koi,twin=rider(),events=[];
  function step(st) {kiteStep(st,.01,{},604,type=>events.push(type))}
  step(s);step(twin);
  assert.deepEqual(k.sky,twin.koi.sky);
  assert.deepEqual(koiPilot(s,604),koiPilot(twin,604));
  for(const o of k.sky.slice(0,3)) {
    s.x=o.x;
    s.P.y=604-o.h+69;
    step(s);step(s);
  }
  assert.equal(k.tides,1);
  assert.equal(k.count,3);
  assert.ok(k.burst>1);
  assert.deepEqual(events,['bell','bell','tide']);
});
