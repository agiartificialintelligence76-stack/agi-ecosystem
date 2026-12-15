import test from 'node:test';
import assert from 'node:assert/strict';
import * as council from '../src/games/alignment/rework.js';
import * as duel from '../src/games/finalanswer/rework.js';
import * as show from '../src/games/goinglive/rework.js';
import * as bees from '../src/games/growthstock/rework.js';
import * as film from '../src/games/realorai/rework.js';
import * as spy from '../src/games/notarobot/rework.js';
import * as well from '../src/games/singularity/rework.js';

const dt = 1/60;
const step = (game,s,n=1) => {
  for(let i=0; i<n&&!s.over; i++) { s.t+=dt;game.tick(s,dt); }
};
const key=(game,s,key)=>game.input(s,{type:'key',key});
const tap=(game,s,x,y)=>{
  for(const type of ['down','up']) game.input(s,{type,x,y,id:1});
};

for (const game of [council,duel,show,bees,film,spy,well]) {
  test(game.info.title + ' plays through from a seed and ignores actions after results',()=>{
    const run=()=>{
      const s=game.create(7);
      for(let i=0;i<5400&&!s.over;i++){
        s.t+=dt;
        game.bot(s);
        game.tick(s,dt);
      }
      return s;
    };
    const s=run();
    assert.ok(s.over&&s.won&&s.star);
    assert.ok(Number.isInteger(s.score)&&s.score>0);
    assert.notDeepEqual(game.create(2),game.create(7));
    tap(game,s,112,278); key(game,s,' ');
    assert.deepEqual(s,run());
  });
}

test('Council asks refer to seated people and a true coalition earns an extra reward',()=>{
  const s=council.create(8), before=s.table.slice();
  key(council,s,'1'); key(council,s,'2');
  assert.deepEqual(s.table.slice(0,2),[before[1],before[0]]);
  assert.equal(s.left,2);
  key(council,s,'f');assert.equal(s.left,3);assert.equal(s.favors,1);
  for (const id of s.table) {
    assert.notEqual(s.asks[id].target,id);
    assert.ok(s.table.includes(s.asks[id].target));
  }
  s.table.forEach((id,i)=>{s.asks[id]={target:s.table[(i+1)%6],ally:true};});
  key(council,s,'enter');
  assert.equal(s.perfect,1);
  assert.ok(s.star && s.record[0]);
  tap(council,s,200,565);
  assert.equal(s.round,1);
  assert.equal(s.favors,1);
});

test('Last Word doubles the next hit, respects guard, and punishes casting the truth',()=>{
  const s=duel.create(42);
  s.answers=[1,2,3,0]; s.powers=[2,0,1,3];
  key(duel,s,'1');key(duel,s,'1');
  assert.equal(s.cast.length,1);assert.equal(s.beat,1);
  key(duel,s,'2');assert.equal(s.enemy,3);assert.equal(s.hp,10);
  key(duel,s,'3');assert.equal(s.guard,2);assert.equal(s.enemy,1);
  key(duel,s,'enter');
  s.answers=[1,2,3,0]; s.powers=[2,0,1,3];s.beat=1;
  key(duel,s,'1');assert.equal(s.hp,10);assert.equal(s.guard,0);
  key(duel,s,'4');assert.ok(s.miss);assert.equal(s.hp,7);
});

test('A clean close-up scores more than a wide cut. Extra guests spoil a shot.',()=>{
  function shoot(zoom, intruder) {
    const s=show.create(34);
    s.want=['AGI-1'];
    s.people.forEach((p,i)=>{p.x=i?22:200;p.y=270;});
    if(intruder)s.people[1].x=218;
    if(zoom)key(show,s,'z');
    tap(show,s,200,270);return s;
  }
  assert.equal(shoot(true,false).score,2*shoot(false,false).score);
  assert.equal(shoot(true,true).wins,0);
  const s=show.create(7);key(show,s,'f');
  const saved=structuredClone(s.people);
  step(show,s,55);assert.deepEqual(s.people,saved);
  assert.equal(s.freezes,2);
  show.input(s,{type:'down',x:200,y:228,id:1});
  show.input(s,{type:'cancel',id:1});
  assert.equal(s.drag,null);assert.equal(s.frame,0);
});

test('Bee inherits the flower movement, may fly over spent plots, and cannot harvest twice',()=>{
  const s=bees.create(3);
  s.types[14]=0; // orthogonal
  s.types[12]=2; // L jump
  s.want=2;
  tap(bees,s,230,330);assert.equal(s.taken,0);
  tap(bees,s,50,270);assert.equal(s.at,12);assert.equal(s.score,300);
  tap(bees,s,170,270);assert.equal(s.at,12);
  tap(bees,s,170,330);assert.equal(s.at,20);
  key(bees,s,'w');tap(bees,s,350,150);
  assert.equal(s.taken,3);assert.equal(s.flights,1);
});

test('Darkroom uses AI patches on distinct real negatives and Compare never scores',()=>{
  const s=film.create(84);
  assert.equal(new Set(s.seen).size,8);
  for(const frame of s.roll){
    assert.equal(frame.pic.ai,false);
    for(const e of frame.edits){
      assert.ok(e.img.ai&&e.img.topic===frame.pic.topic);
      assert.ok(e.points.every(([x,y])=>x>=16&&x<=384&&y>=80&&y<=448));
    }
  }
  const p=s.roll[0].edits[0];
  key(film,s,'c');tap(film,s,p.x,p.y);
  assert.equal(s.cleared,0);assert.equal(s.compares,2);
  step(film,s,80);tap(film,s,p.x,p.y);assert.ok(s.review);assert.equal(s.perfect,1);
  key(film,s,'enter');
  for(let i=0;i<4;i++)tap(film,s,16,80);
  assert.ok(s.review);key(film,s,'enter');assert.equal(s.won,false);
});

test('Inspectors detect only mismatched masks, and jamming protects one crossing',()=>{
  for(const mode of ['wrong','right','jam']) {
    const s=spy.create(22);
    s.mask=mode==='right'?s.rows[0].mask:1-s.rows[0].mask;
    if(mode==='jam')key(spy,s,'j');
    tap(spy,s,200,390);step(spy,s,36);
    assert.equal(s.lives,mode==='wrong'?2:3);
    assert.equal(s.ready,mode!=='jam');
    assert.equal(s.floor,1);
  }
});

test('Gravity requires charge and a core-centered blast to shatter a red star',()=>{
  function check(x,charge) {
    const s=well.create(9);
    well.input(s,{type:'down',x,y:303,id:1});
    s.orbs=[{x:257,y:304,bad:true}];
    s.charge=charge;
    well.input(s,{type:'up',id:1});
    return s;
  }
  assert.equal(check(200,.99).score,0);
  assert.equal(check(267,1).orbs.length,1);
  assert.equal(check(200,1).orbs.length,0);
  const s=well.create(17);step(well,s,90);
  assert.equal(s.time,55);
  key(well,s,' ');step(well,s,10);well.input(s,{type:'blur'});
  assert.equal(s.held,false);
});
