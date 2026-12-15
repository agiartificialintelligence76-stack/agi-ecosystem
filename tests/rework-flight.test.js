import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAMES } from '../src/games/list.js';
import { SHELF } from '../src/games/shelf.js';
import { GOALS } from '../src/games/trophies.js';
import * as crane from '../src/games/starfold/rework.js';
import { pegs, plan } from '../src/games/starfold/rework-rules.js';
import * as train from '../src/games/overclock/rework.js';
import * as mail from '../src/games/autocomplete/rework.js';

function advance(g, s, frames, auto = false) {
  for (let f=0; f<frames && !s.over; f++) {
    s.t += 1/60;
    if (auto) g.bot(s);
    if (!s.over) g.tick(s,1/60);
  }
  return s;
}
function tap(g,s,p) {
  for (const type of ['down','up']) g.input(s,{...p,type,id:2});
}
const key = (g,s,key) => g.input(s,{type:'key',key});

test('43 separate default modules, Classic loaders, shelf descriptions and goals agree', async () => {
  const ids = Object.keys(GAMES).filter(id=>id!=='trenchingsimulator');
  assert.equal(ids.length,43);
  const titles = new Set();
  for (const id of ids) {
    const src = readFileSync(new URL('../src/games/'+id+'/page.js',import.meta.url),'utf8');
    const classic = GAMES[id].kit ? 'game' : 'classic';
    assert.ok(src.includes("launch('"+id+"', () => import('./rework.js'), () => import('./"+classic+".js'))"),id);
    const g = await import('../src/games/'+id+'/rework.js');
    const shelf = SHELF.find(r=>r.id===id);
    assert.equal(g.info.line,shelf.line,id);
    assert.equal(g.info.genre,shelf.genre,id);
    assert.deepEqual(g.info.tags,shelf.tags.filter(t=>t!=='new'),id);
    assert.equal(g.info.goal,GOALS[id],id);
    assert.ok(g.info.keys.length && g.info.touch.length && g.info.steps.length>=2,id);
    for (const line of [g.info.win,g.info.lose]) {
      assert.ok(line?.length>6,id);
      assert.equal(line,line.toLowerCase(),id);
    }
    assert.ok(!titles.has(g.info.title),id);
    titles.add(g.info.title);
    const a=advance(g,g.create(7391),480,true);
    const b=advance(g,g.create(7391),480,true);
    assert.deepEqual(a,b,id+' seeded demo');
    assert.ok(Number.isFinite(a.score),id);
  }
});

test('paper wings lights a crease on release, previews safely and can undo once', () => {
  const s=crane.create(7), peg=s.flight[1];
  assert.equal(plan(s,s.bird),null);
  assert.ok(plan(s,peg).lit.length>=2);
  crane.input(s,{type:'down',id:1,...pegs[peg]});
  assert.equal(s.target,peg);
  crane.input(s,{type:'cancel',id:1});
  assert.equal(s.move,null);
  tap(crane,s,pegs[peg]);
  advance(crane,s,37);
  assert.ok(s.score>=400);
  key(crane,s,'z');
  assert.deepEqual([s.left,s.score,s.bird,s.gathered],[4,0,16,0]);
  key(crane,s,'arrowleft');
  key(crane,s,' ');
  advance(crane,s,40);
  key(crane,s,'z');
  assert.equal(s.left,3);
});
test('paper wings keeps its promised route through black suns and linked stars', () => {
  for(let seed=1;seed<=96;seed++){
    const s=advance(crane,crane.create(seed),4200,true);
    assert.ok(s.won && s.star,seed);
    assert.equal(s.perfect,8);
    assert.equal(s.lives,3);
  }
});
test('redline express waits to start, vents heat and punishes a jammed throttle', () => {
  const s=advance(train,train.create(8),100);
  assert.equal(s.pos,0);
  key(train,s,' ');
  advance(train,s,100);
  const old=s.heat;
  key(train,s,'v');
  assert.equal(s.cans,0);
  assert.equal(s.heat,old-43);
  advance(train,s,250);
  assert.ok(s.locks>=1);
  train.input(s,{type:'blur'});
  assert.equal(s.held,false);
  advance(train,s,5000);
  assert.ok(s.over&&!s.won);
  const express=advance(train,train.create(8),5000,true);
  assert.ok(express.won&&express.star);
  assert.equal(express.locks,0);
});
test('crossed wires checks complete chains, resists repeated stamps and limits bad sends', () => {
  assert.ok(mail.joins('SUN','FLOWER')&&mail.joins('FLOWER','POT'));
  const s=mail.create(25);
  key(mail,s,'1');key(mail,s,'1');
  assert.equal(s.slots.filter(Boolean).length,1);
  key(mail,s,'enter');
  assert.equal(s.fuses,5);
  key(mail,s,'h');
  assert.equal(s.clean,false);
  s.slots.fill('IMPOSSIBLE');
  for(let i=0;i<5;i++){key(mail,s,'enter');advance(mail,s,40);}
  assert.ok(s.over&&!s.won);
  for(let seed=1;seed<=60;seed++){
    const run=advance(mail,mail.create(seed),3600,true);
    assert.ok(run.won&&run.star,seed);
    assert.equal(run.best,9);
  }
});
