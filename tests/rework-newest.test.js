import test from 'node:test';
import assert from 'node:assert/strict';
import * as cat from '../src/games/catburglar/rework.js';
import * as picnic from '../src/games/bentoshift/rework.js';
import * as crane from '../src/games/skyhook/rework.js';
import * as lights from '../src/games/nightlight/rework.js';
import * as tide from '../src/games/twintide/rework.js';
import * as tabs from '../src/games/toomanytabs/rework.js';
import * as chip from '../src/games/hotfix/rework.js';

const dt = 1 / 60;
const key = key => ({type:'key', key});
const down = (x,y) => ({type:'down', x,y,id:1});
const lift = (x,y) => ({type:'up', x,y,id:1});
function play(game, s, frames, demo=false) {
  for(let i=0;i<frames && !s.over;i++) {
    s.t+=dt;
    if (demo) game.bot(s);
    game.tick(s,dt);
  }
  return s;
}

test('velvet heist uses actual collision distances and doubles back only in bank mode', () => {
  const s=cat.create(7);
  s.x=32; s.y=287; s.angle=0; s.items=[{x:90,y:287,type:'gem'}, {x:169,y:287,type:'eye'}, {x:350,y:287,type:'fish'}, {x:195,y:130,type:'gem'}];
  assert.equal(cat.trace(s).len,672);
  assert.deepEqual(cat.trace(s).hits.map(p=>p.at),[58,137,318]);
  cat.input(s,key('b'));
  assert.equal(cat.trace(s).len,336);
  cat.input(s,down(310,287)); cat.input(s,lift(310,287));
  play(cat,s,30);
  assert.equal(s.score,140);
  assert.equal(s.left,2);
  assert.equal(s.x,368);
  assert.equal(s.items.length,1);
  assert.equal(cat.trace(s,0).len,336,'aiming outside reflects back into the vault');
});

test('picnic clues cover each board exactly once, invalid placements do nothing, and chef assistance is optional', () => {
  for(let seed=1;seed<=24;seed++) {
    const s=picnic.create(seed);
    assert.equal(new Set(s.pieces.flatMap(p=>p.cut.map(([x,y])=>x+4*y))).size,16);
    for(const p of s.pieces) assert.ok(p.cut.some(([x,y])=>x===p.mark[0] && y===p.mark[1]));
    const p=s.pieces[0], q=s.pieces[1];
    picnic.input(s,down(80+q.mark[0]*64,112+q.mark[1]*64));
    assert.equal(p.placed,false);
    picnic.input(s,down(80+p.x*64,112+p.y*64));
    assert.equal(p.placed,true);
    picnic.input(s,down(80+p.mark[0]*64,112+p.mark[1]*64));
    assert.equal(p.placed,false);
    for(let i=0;i<6;i++) picnic.input(s,key('h'));
    assert.ok(s.finish);
    assert.equal(s.solo,0);
    assert.equal(s.score,600);
  }
});

test('picnic deals never need a seventh tray when long servings fence off single squares', () => {
  for(const seed of [326,495]) {
    const s=picnic.create(seed);
    for(let i=0;i<6;i++) {
      assert.ok(s.pieces.length <= 6);
      for(let j=0;j<6;j++) picnic.input(s,key('h'));
      play(picnic,s,70);
    }
    assert.ok(s.won);
  }
});

test('cloud freight brake cancels the actual pendulum and drop locks in its release velocity', () => {
  const s=crane.create(7);
  crane.input(s,down(267,233)); play(crane,s,18);
  assert.ok(s.v>0 && s.theta!==0);
  crane.input(s,key('b'));
  assert.deepEqual([s.v,s.omega,s.theta,s.fuel],[0,0,0,2]);
  s.mid=s.x;
  crane.input(s,key(' ')); crane.input(s,down(80,260));
  assert.equal(s.fall.vx,0);
  play(crane,s,45);
  assert.equal(s.perfect,1);
  assert.equal(s.sent,1);
  assert.equal(s.hearts,3);
  play(crane,s,70);
  s.mid=360; s.wind=0; s.amp=0;
  crane.input(s,key('b')); crane.input(s,key(' ')); play(crane,s,58);
  assert.equal(s.hearts,2);
  assert.equal(s.chain,0);
});

test('firefly choir waits for the first light and a release seats exactly three fireflies', () => {
  const s=lights.create(7), f=s.buds[0];
  play(lights,s,180);
  assert.equal(s.time,25);
  lights.input(s,down(f.x,f.y)); play(lights,s,128);
  assert.equal(f.n,0);
  lights.input(s,lift(f.x,f.y)); play(lights,s,1);
  assert.equal(f.n,3);
  assert.equal(s.score,185);
  assert.equal(s.bugs.filter(b=>b.home).length,3);
  play(lights,s,1500);
  assert.ok(s.over && !s.won);
});

test('countercurrent currents, reversals, undo and hints operate on the complete two-koi position', () => {
  assert.deepEqual(tide.move([4,11],[0,8,false],0),[3,10,false]);
  assert.deepEqual(tide.move([4,11],[0,8,true],0),[3,6,true]);
  for(let seed=0;seed<20;seed++) {
    const s=tide.create(seed), origin=s.pos;
    tide.input(s,key(' '));
    assert.equal(s.pos[2],true);
    tide.input(s,key('u'));
    assert.deepEqual(s.pos,origin);
    for(let i=0;i<s.par;i++) tide.input(s,key('h'));
    assert.deepEqual(s.pos.slice(0,2),s.goal);
    assert.equal(s.perfect,0);
    assert.equal(s.history.length,s.par);
  }
});

test('pup OS overload freezes processing until the fan recovers it and a suspended job resumes in place', () => {
  const s=tabs.create(7);
  play(tabs,s,300);
  assert.ok(s.tabs.every(p=>p.limit===p.remaining));
  for(let i=1;i<=4;i++) tabs.input(s,key(String(i)));
  for(let i=0;i<250&&!s.stuck;i++) play(tabs,s,1);
  assert.ok(s.stuck);
  const work=s.tabs[0].work;
  assert.ok(s.tabs.every(p=>!p.on));
  tabs.input(s,key(' '));
  assert.equal(s.stuck,0); assert.equal(s.fans,0);
  tabs.input(s,key('1')); play(tabs,s,6);
  assert.ok(Math.abs(s.tabs[0].work-work-.2)<1e-6);
  tabs.input(s,key('1')); play(tabs,s,900);
  assert.equal(s.missed,3);
  assert.ok(s.over && !s.won);
});

test('kernel panic ricochets gold bugs, purges only nearby bugs, and spends cells only on actual repairs', () => {
  const s=chip.create(7);
  s.active=true; s.next=8; s.bugs=[{r:99,a:s.a,speed:80,kind:2,drift:0}];
  play(chip,s,1);
  assert.equal(s.bugs[0].kind,0);
  assert.equal(s.bugs[0].r,153);
  assert.equal(s.cells,1);
  play(chip,s,40);
  assert.equal(s.cells,2); assert.equal(s.chain,1);
  s.cells=8; chip.input(s,key('h'));
  assert.equal(s.cells,8);
  s.bugs=[{r:122},{r:170}]; chip.input(s,key(' '));
  assert.equal(s.bugs.length,1); assert.equal(s.bugs[0].r,170);
  s.hp=2; chip.input(s,key('h'));
  assert.equal(s.cells,0); assert.equal(s.hp,3);
});

for (const game of [cat,picnic,crane,lights,tide,tabs,chip]) {
  test(game.info.title+' has a playable and reproducible route to victory',()=>{
    const run=()=>play(game,game.create(7),90*60,true);
    const result=run();
    assert.ok(result.over && result.won);
    assert.ok(Number.isInteger(result.score) && result.score>0);
    assert.ok(result.star);
    assert.deepEqual(result,run());
    assert.notDeepEqual(game.create(7),game.create(8));
    for (const line of [game.info.win,game.info.lose]) {
      assert.equal(line.toLowerCase(),line);
      assert.doesNotMatch(line,/\b(buy|sell|trade|invest|profit)\b/i);
    }
  });
}
