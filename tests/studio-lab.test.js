import test from 'node:test';
import assert from 'node:assert/strict';

import { binary, pin, unpin } from '../src/games/mergeagi/binary.js';
import { createGame, drop, step } from '../src/games/mergeagi/rules.js';
import { PIECES, PIECE, emptyBoard } from '../src/games/blockchain/rules.js';
import { createGame as blocks, play, stuck } from '../src/games/blockchain/run.js';
import { shaft, rotate, gravity } from '../src/games/blockchain/mine.js';
import { parseLevel, partner, playSolution } from '../src/games/epochs/engine.js';
import { paradox } from '../src/games/epochs/forks.js';
import { LEVELS } from '../src/games/cookies/levels.js';
import { simulate, World } from '../src/games/cookies/physics.js';
import { frosted, pastryLine } from '../src/games/cookies/icing.js';
import { PACKS, packSize, boardAt } from '../src/games/synapse/packs.js';
import { Organ } from '../src/games/synapse/organ.js';
import { shift, searchBelt } from '../src/games/beattheagi/belt.js';
import { Match } from '../src/games/beattheagi/match.js';
import { Game } from '../src/games/bubblesort/rules.js';
import { levelAt } from '../src/games/bubblesort/levels.js';
import { hatch, swim, relay } from '../src/games/bubblesort/nursery.js';
import { newFront, invade, plan, courier, jumped, BLUE, RED } from '../src/games/autocomplete/ink.js';
import { typedPath } from '../src/games/autocomplete/solver.js';

test('Binary Stars • reversible pin, twin contact, single event and deterministic ignition',()=>{
  const run = () => {
    const g = binary(createGame({seed:1}));
    const first = g.current;
    assert.ok(pin(g,-100));
    assert.ok(g.binary.pin.x>0);
    assert.equal(pin(g,40),false);
    assert.ok(unpin(g)); assert.equal(g.current,first);
    assert.ok(pin(g,200)); drop(g,200);
    assert.equal(g.drops,2); assert.equal(g.binary.pin,null);
    for (let i=0;i<240;i++) step(g);
    assert.equal(g.binary.ignitions,1);
    return [g.score,g.world.orbs.map(o=>[o.tier,o.x,o.y])];
  };
  assert.deepEqual(run(),run());
});

test('Deep Core • every shape rotates cleanly, even when rotation is the only move',()=>{
  for (let i=0;i<PIECES.length;i++) {
    const s = shaft(blocks({seed:i+5,tray:[i]}));
    for (let n=0;n<4;n++) rotate(s,0);
    assert.equal(s.tray[0],i);
  }
  const s = shaft(blocks({tray:[PIECE['i3-0']]}));
  s.board.fill(1);
  for (const p of [0,8,16]) s.board[p]=0;
  assert.equal(stuck(s),false);
  assert.equal(play(s,0,0,0),null);
  assert.equal(rotate(s,0),true);
});

test('Deep Core • a line can release another and excavate the next mine',()=>{
  const board = emptyBoard();
  for (let i=0;i<8;i++) board[i*8+i]=2;
  const mine={depth:1,offset:0,ore:[0],bank:0}, res={lines:1,cleared:[]};
  gravity(board,res,mine);
  assert.ok(res.next); assert.equal(mine.depth,2); assert.equal(mine.bank,1);
  assert.ok(mine.ore.every(i=>board[i]));
  const plain = emptyBoard();
  for (let i=0;i<8;i++) plain[i*8+i]=2;
  const cascade={lines:1,cleared:[]};
  gravity(plain,cascade,{depth:1,offset:0,ore:[],bank:0});
  assert.equal(cascade.lines,2);
  assert.equal(cascade.cleared.length,8);
});

test('Time Splice • all 30 exchanges solve their room, unlocked exit and rewind are real state',()=>{
  assert.equal(paradox.length,30);
  for (const d of paradox) {
    const L = parseLevel(d);
    const result=playSolution(L,d.sol);
    assert.equal(result.won,true,d.id);
    assert.equal(result.run.world.linked,true);
    assert.equal(result.run.stars(d.par),3);
    const plain = d.sol.map(m=>m.replace('B','W'));
    assert.equal(playSolution(L,plain).won,false);
    if (d.index===0) {
      const r=result.run;
      while (r.world.linked) r.undo();
      assert.ok(partner(L,r.world)>=0);
    }
  }
});

test('Sugar Spring • all recipes have new three-star rebounds, rejected rails do not consume icing',()=>{
  for (const d of LEVELS) {
    const L=frosted(d);
    const {world,status,pixels}=simulate(L);
    assert.equal(status,'won',d.id); assert.equal(pixels,3);
    assert.equal(world.icing.bites,1);
    assert.notDeepEqual(L.cat,d.cat);
  }
  const w = new World(frosted(LEVELS[0]));
  assert.equal(w.apply(['pipe',8,100,600,100]),false);
  assert.equal(w.apply(['pipe',210,330,310,330]),false);
  assert.equal(w.apply(['pipe',...pastryLine({x:20,y:560},{x:540,y:560})]),true);
  assert.equal(w.icing.bites,0);
  assert.equal(w.apply(['pipe',30,620,110,630]),true);
  assert.equal(w.walls.length,1);
});

test('Clockwork Choir • all 144 instruments can be tuned to par, undo recovers both partners',()=>{
  let total=0, linked=0;
  for (const [p,pack] of PACKS.entries()) for(let i=0;i<packSize(pack);i++) {
    const b = new Organ(boardAt(p,i));
    assert.equal(b.solved(),false);
    const index=b.label.findIndex(Boolean);
    if (index>=0) {
      linked++;
      b.turn(index); assert.notEqual(b.mask[b.mate[index]],b.initial[b.mate[index]]);
      assert.ok(b.undo()); assert.deepEqual(b.mask,b.initial);
      b.restart();
    }
    for(let k=0;k<b.par && !b.solved();k++) b.turn(b.next());
    assert.ok(b.solved()); assert.ok(b.perfect);
    total++;
  }
  assert.equal(total,144); assert.ok(linked>0);
});

test('Slipstream • rolls wrap and supports collapse, search agrees with playback and undo',()=>{
  const a = Array(42).fill(0); a[6]=1; a[13]=2;
  const state = shift(a,0,1,1,true);
  assert.equal(a[6],2); assert.equal(a[0],1);
  assert.equal(state.from[6],13);
  const opening=Array(42).fill(0); opening.splice(0,3,1,1,1);
  const pick = searchBelt(null,opening,1,2,{seed:11});
  const m = new Match({mode:'pp',belt:true,cells:opening});
  m.start(); m.wind=pick.dir;
  assert.ok(m.tryDrop(pick.move)); m.advance(1.5);
  assert.equal(m.winner,1);
  const pp = new Match({mode:'pp',belt:true});
  pp.start(); pp.wind=-1; pp.tryDrop(0); pp.advance(1.5);
  assert.equal(pp.cells[6],1);
  assert.ok(pp.undo()); assert.deepEqual(pp.cells,Array(42).fill(0));
});

test('Squid Squad • the aiming ray and fired path share a moving relay, shells follow identity',()=>{
  const g = hatch(new Game({mode:'level',def:levelAt(1),seed:17}));
  const first = g.nest.eggs.slice();
  assert.ok(first.length>=3);
  swim(g,-12); assert.ok(relay(g).x>0);
  for(let k=0;k<7 && g.status==='play';k++) {
    swim(g,2+3*k);
    const path=g.path(Math.PI/2);
    assert.deepEqual(path.points[1],relay(g));
    const res=g.fire(Math.PI/2);
    assert.deepEqual(res.path,path);
    const left = new Set(); g.board.each(x=>left.add(x.id));
    assert.deepEqual(g.nest.eggs,first.filter(id=>left.has(id)));
  }
});

test('Ink Wars • intercepts a real reply, reconnects diagonals, then starts the next map',()=>{
  const f = newFront(), words=new Map([['hello',{path:[2,7,12,17,22]}]]);
  plan(f,words,1); assert.deepEqual(f.alert,[2,7,12,17,22]);
  assert.equal(invade(f,[27,22,18]).block,true);
  assert.equal(f.map[12],0);
  assert.equal(invade(f,[13,8,3]).side,BLUE);
  assert.equal(f.wins,1);
  assert.equal(invade(f,[29,24,19]).side,0);
  f.alert=[17,22,27];
  assert.equal(invade(f,[5,6,11]).side,RED);
  assert.equal(f.losses,1);
});

test('Ink Wars • a single long jump works on tap and keyboard, a second one is illegal',()=>{
  const path=courier([2,3],28).path;
  assert.ok(jumped(path)); assert.notEqual(courier(path,12).action,'add');
  const tiles=Array.from({length:30},()=>({s:'x'}));
  for(const [i,s] of [[2,'c'],[3,'a'],[28,'t']]) tiles[i]={s};
  assert.equal(typedPath(tiles,'cat'),null);
  assert.deepEqual(typedPath(tiles,'cat',[],null,true).path,path);
});
