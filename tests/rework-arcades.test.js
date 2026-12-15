import test from 'node:test';
import assert from 'node:assert/strict';
import * as ward from '../src/games/guardrails/rework.js';
import * as packet from '../src/games/packetloss/rework.js';
import * as dreams from '../src/games/overthinking/rework.js';
import * as koi from '../src/games/contextwindow/rework.js';
import * as court from '../src/games/hallucination/rework.js';
import * as nova from '../src/games/scalinglaws/rework.js';
import * as web from '../src/games/webscraper/rework.js';

const dt = 1/60;
function play(game, s, frames, auto = false) {
  for (let i = 0; i < frames && !s.over; ++i) {
    s.t += dt;
    if (auto) game.bot(s);
    game.tick(s, dt);
  }
  return s;
}
const key = key => ({type:'key',key});
const down = (x,y) => ({type:'down',id:1,x,y});
const up = (x,y) => ({type:'up',id:1,x,y});
const games = [ward,packet,dreams,koi,court,nova,web];

for(const g of games) {
  test(g.info.title+' • seeded demo plays all the way to the last stage',()=>{
    const a = play(g,g.create(7),7200,true);
    const b = play(g,g.create(7),7200,true);
    assert.deepEqual(a,b);
    assert.ok(a.over && a.won && a.star);
    assert.ok(Number.isSafeInteger(a.score) && a.score > 0);
  });
}

test('GUARDRAILS • a sloping ward reflects into another mask and rewards a bank',()=>{
  const s=ward.create(13);
  s.swarm=[{x:200,y:385,vx:0,vy:120},{x:227,y:365,vx:0,vy:120}];
  ward.input(s,down(120,370)); ward.input(s,up(280,430));
  ward.tick(s,dt);
  assert.equal(s.parries,1);
  assert.ok(s.swarm[0].vx>0 && s.swarm[0].vy<0);
  assert.equal(s.banks,1);
  assert.equal(s.charge,1);
  ward.input(s,key('b'));
  assert.equal(s.charge,1);
  s.charge=3;
  ward.input(s,key('b'));
  assert.equal(s.charge,0);
  assert.ok(s.echo>0);
  const missed=play(ward,ward.create(3),1800);
  assert.ok(missed.over&&!missed.won);
});

test('PACKET LOSS • an entered switch is latched and buffer time slows every lane',()=>{
  const s=packet.create(8);
  s.mail=[{lane:0,y:130,to:1,row:0,from:0}];
  s.delay=10;
  packet.input(s,down(108,163));
  packet.tick(s,dt);
  assert.equal(s.mail[0].lane,1);
  packet.input(s,key('1'));
  packet.input(s,key(' '));
  assert.equal(s.charge,0);
  play(packet,s,60);
  assert.ok(s.mail[0].y<150);
  assert.equal(s.mail[0].lane,1);
  play(packet,s,510);
  assert.equal(s.done,1);
  assert.equal(s.chain,1);
  assert.equal(s.charge,1);
});

test('OVERTHINKING • dragging a waiting thought to its balancing hook fills the first mobile',()=>{
  const s=dreams.create(72);
  const j=s.board[6].home;
  dreams.input(s,down(56,443));
  dreams.input(s,up(j===1?98:302,259));
  assert.equal(s.moves,1);
  assert.ok(s.rest>0);
  play(dreams,s,100);
  assert.equal(s.night,2);
  const anchored=s.board.findIndex(a=>a?.fixed);
  const weight=s.board[anchored].w;
  dreams.input(s,key('h'));
  assert.equal(s.board[anchored].w,weight);
  assert.equal(s.hints,1);
});

test('CONTEXT WINDOW • bad scripts leave the pond intact, hint walks are always valid',()=>{
  const first=koi.create(8);
  for(const k of ['arrowup','arrowup',' '])koi.input(first,key(k));
  play(koi,first,400);
  assert.equal(first.level,1);
  assert.equal(first.p,first.start);
  assert.equal(first.cost,30);
  for(let seed=1;seed<=30;seed++){
    const s=koi.create(seed);
    for(let k=1;k<=10;k++){
      assert.equal(s.level,k);
      assert.equal(Object.keys(s.water).length,Number(k>=5)+Number(k>=8));
      for(let j=0;j<s.size;j++)koi.input(s,key('h'));
      koi.input(s,key(' '));
      play(koi,s,400);
    }
    assert.ok(s.won);
  }
});

test('HALLUCINATION • every case has precisely one possible set of liars',()=>{
  for(let seed=1;seed<100;seed++){
    const s=court.create(seed);
    for(let k=1;k<=8;k++){
      const possible=[];
      for(let i=0;i<(1<<s.n);i++){
        const marks=i.toString(2).split('1').length-1;
        if(marks===s.k && court.contradiction(s.claims,i)<0)possible.push(i);
      }
      assert.deepEqual(possible,[s.answer]);
      for(let i=0;i<s.n;i++)if(s.answer&(1<<i))court.input(s,key(String(i+1)));
      court.input(s,key(' '));
      play(court,s,90);
    }
    assert.ok(s.won);
  }
});

test('SCALING LAWS • a cancelled pulse costs nothing, a held pulse spends at most the reserve',()=>{
  const s=nova.create(33);s.fuel=2;
  nova.input(s,down(45,47));
  play(nova,s,120);
  nova.input(s,{type:'cancel',id:1});
  assert.equal(s.fuel,2);
  nova.input(s,key(' '));
  play(nova,s,120);
  nova.input(s,{type:'release',key:' '});
  assert.equal(s.waves.length,1);
  assert.equal(s.fuel,0);
  nova.input(s,key(' '));
  assert.equal(s.charge,null);
});

test('WEB SCRAPER • a held strand accelerates, releasing saves momentum and falling ends the climb',()=>{
  const s=web.create(24);
  play(web,s,240);
  assert.ok(!s.started);
  web.input(s,down(100,235));
  play(web,s,12);
  assert.ok(s.vy>100);
  const y=s.y;
  web.input(s,up(100,235));
  assert.equal(s.rope,null);
  play(web,s,5);
  assert.ok(s.y>y);
  web.input(s,key('arrowup'));
  assert.equal(s.charge,0);
  play(web,s,900);
  assert.ok(s.over&&!s.won);
});
