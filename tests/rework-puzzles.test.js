import test from 'node:test';
import assert from 'node:assert/strict';
import * as merge from '../src/games/mergeagi/rework.js';
import * as chain from '../src/games/blockchain/rework.js';
import * as epochs from '../src/games/epochs/rework.js';
import * as song from '../src/games/synapse/rework.js';
import * as bubbles from '../src/games/bubblesort/rework.js';
import * as bake from '../src/games/cookies/rework.js';
import * as court from '../src/games/beattheagi/rework.js';

const key = key => ({ type:'key', key });
const point = (type,x,y) => ({type,x,y,id:5});
function advance(game,s,frames=1,demo=false) {
  for(let f=0;f<frames && !s.over;f++) {
    s.t+=1/60;
    if(demo) game.bot(s);
    if(!s.over) game.tick(s,1/60);
  }
}

for(const g of [merge,chain,epochs,song,bubbles,bake,court]) {
  test(g.info.title+' can finish a seeded run reproducibly using its player controls',()=>{
    const a=g.create(7),b=g.create(7);
    advance(g,a,60*110,true);
    advance(g,b,60*110,true);
    assert.deepEqual(a,b);
    assert.equal(a.over,true);
    assert.equal(a.won,true);
    assert.equal(a.star,true);
    assert.ok(Number.isInteger(a.score) && a.score>0);
    assert.notDeepEqual(g.create(7),g.create(18));
    const before=structuredClone(a);
    g.input(a,key(' '));
    g.input(a,point('down',200,250));
    assert.deepEqual(a,before);
  });
}

test('Splice consumes matching ranks along a growing path, and supports backtracking',()=>{
  const s=merge.create(31);
  s.grid.splice(0,5,1,1,2,3,8);
  const send=(type,i)=>merge.input(s,point(type,56+i*72,149));
  send('down',0); send('move',2); // cannot reach
  assert.deepEqual(s.trail,[0]);
  send('move',1);send('move',2);send('move',1);
  assert.deepEqual(s.trail,[0,1]);
  send('move',2);send('move',3);send('move',4); // wrong rank
  send('up',3);
  assert.equal(s.grid[3],4);
  assert.equal(s.moves,17);
  assert.ok(s.star);
  assert.ok(s.grid.every(n=>Number.isInteger(n)&&n>0));
});
test('Splice cancels a partial chain on pause and does not create free shuffles',()=>{
  const s=merge.create(7);
  merge.input(s,point('down',56,149));
  merge.input(s,{type:'blur'});
  merge.input(s,point('up',128,149));
  assert.equal(s.moves,18);
  for(let n=0;n<3;n++) merge.input(s,key('x'));
  assert.equal(s.mixes,0);
  assert.ok(s.grid.some((v,i)=>s.grid.some((u,j)=>u===v&&i!==j&&Math.abs(i%5-j%5)<2&&Math.abs(i-j)<7)));
});
test('Flywheel starts on gesture, retracts to a faster orbit, and loses a shield only once per spike',()=>{
  const a=chain.create(37),b=chain.create(37);
  advance(chain,a,100);
  assert.equal(a.angle,0);
  chain.input(a,key(' ')); chain.input(b,key(' ')); chain.input(b,{type:'release',key:' '});
  advance(chain,a,54); advance(chain,b,54);
  assert.ok(a.radius<b.radius && a.angle>b.angle);
  a.bolts=[{a:a.angle+.01,r:a.radius,spike:true},{a:4,r:163,spike:false}];
  advance(chain,a,8);
  assert.equal(a.hp,3);
  chain.input(a,{type:'blur'});
  assert.equal(a.held,false);
});
test('Flywheel closes the vault after three wasted laps',()=>{
  const s=chain.create(7);
  chain.input(s,point('down',50,350));
  chain.input(s,point('up',50,350));
  advance(chain,s,60*24);
  assert.equal(s.over,true);
  assert.equal(s.won,false);
});
test('Borrowed Time spends sand in either direction and locks time in flight',()=>{
  const s=epochs.create(7);
  epochs.input(s,point('down',200,267));
  epochs.input(s,point('move',291,267));
  epochs.input(s,point('move',200,267));
  assert.equal(s.clock,0);
  assert.equal(s.sand,24);
  epochs.input(s,key(' '));
  epochs.input(s,point('move',250,267));
  assert.equal(s.clock,0);
  advance(epochs,s,30);
  assert.equal(s.hp,2);
  assert.equal(s.index,0);
});
test('All 15 time crossings can be lined up on a variety of daily seeds',()=>{
  for(let seed=0;seed<32;seed++){
    const s=epochs.create(seed);
    advance(epochs,s,60*60,true);
    assert.equal(s.index,15);
    assert.ok(s.sand>0);
  }
});
test('A reversed song follows chime identity after a branch move',()=>{
  const s=song.create(8);
  s.round=3; s.reverse=true; s.song=[0,4,1];
  song.input(s,key('5'));
  assert.equal(s.pos,0);
  advance(song,s,200);
  assert.equal(s.stage,'reply');
  assert.notDeepEqual(s.order,[0,1,2,3,4]);
  const notes=[[59,336],[112,236],[200,180],[288,236],[341,336]];
  for(const n of [1,4,0]) song.input(s,point('down',...notes[s.order.indexOf(n)]));
  assert.equal(s.star,true);
  assert.equal(s.stage,'clear');
});
test('A wrong chime replays the phrase without consuming a manual repeat',()=>{
  const s=song.create(4), sequence=s.song.slice();
  advance(song,s,180);
  song.input(s,key(String(1+(s.song[0]+1)%5)));
  assert.equal(s.hp,2);
  assert.equal(s.stage,'wrong');
  advance(song,s,265);
  assert.deepEqual(s.song,sequence);
  song.input(s,key(' '));
  assert.equal(s.repeats,1);
});
test('Pearl Divers separates currents, slows vertical travel only, and scores by receiver',()=>{
  const s=bubbles.create(79);
  const [a,b]=s.people;
  bubbles.input(s,point('down',200,123));
  bubbles.input(s,point('down',70,347));
  const fast=structuredClone(s);
  bubbles.input(s,key(' ')); bubbles.input(s,key(' '));
  assert.equal(s.ink,1);
  assert.deepEqual(s.tides,[1,0]);
  advance(bubbles,s,22); advance(bubbles,fast,22);
  assert.equal(a.x,fast.people[0].x);
  assert.ok(a.y>fast.people[0].y);
  a.x=200; a.y=99; a.kind=1;
  b.x=350; b.y=99; b.kind=0;
  advance(bubbles,s);
  assert.equal(s.saved,1);
  assert.equal(s.hp,3);
});
test('The bakery rejects overlap and overhang, and rotation changes a tight fit',()=>{
  const s=bake.create(41);
  s.queue=[2,2,2];
  bake.input(s,point('down',60,260));
  bake.input(s,point('up',60,260));
  bake.input(s,key(' '));
  assert.equal(s.baked,0);
  bake.input(s,key('r'));
  bake.input(s,key(' '));
  assert.equal(s.baked,1);
  bake.input(s,key('r')); bake.input(s,key(' '));
  assert.equal(s.baked,1);
  assert.equal(s.cuts.length,3);
});
test('Three scraps end a shift and never count as a clean tray',()=>{
  const s=bake.create(14);
  for(let i=0;i<3;i++) bake.input(s,point('down',325,550));
  assert.equal(s.hp,0);
  assert.equal(s.won,false);
  assert.equal(s.baked,0);
  assert.ok(!s.star);
});
test('Mirror Court commits before player selection, disallows a free Mirror, then reflects a beam',()=>{
  const s=court.create(17);
  assert.notEqual(s.secret.lane,s.closed);
  const prior=structuredClone(s.secret);
  for(const button of ['3','1','2']) court.input(s,key(button));
  assert.deepEqual(s.secret,prior);
  court.input(s,key('d'));
  assert.equal(s.reveal,0);
  s.secret={move:0,lane:1}; s.player.energy=2; s.bonus=2;
  court.input(s,point('down',345,516));
  assert.equal(s.player.energy,0);
  assert.equal(s.rival.hp,6);
  assert.equal(s.player.hp,9);
  assert.equal(s.star,true);
  court.input(s,key('a'));
  assert.equal(s.history.length,1);
});
test('Mirror Court resolves simultaneous hits before adjudicating, even on a tie',()=>{
  const s=court.create(99);
  s.secret={move:1,lane:2}; s.player.hp=2; s.rival.hp=2;
  court.input(s,key('s'));
  advance(court,s,80);
  assert.equal(s.rival.hp,0);
  assert.equal(s.player.hp,0);
  assert.equal(s.won,false);
});
