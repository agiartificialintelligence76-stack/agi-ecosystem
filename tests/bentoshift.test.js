import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, dailySeed, HZ, DAILY_TICKS, FOODS, countMatches, wants, multiplier, plan, serve, tick, tea } from '../src/games/bentoshift/rules.js';
import { counter, plate, rush, planTrain, GOLDEN_BONUS } from '../src/games/bentoshift/domino.js';
import { hitTest, plateAt } from '../src/games/bentoshift/render.js';
import { LINES, say, shareText } from '../src/games/bentoshift/lines.js';
import { checkLines } from './helpers/agi1-lines.js';

const advance = (s,n) => { for (let i=0;i<n;i++) tick(s); };

function replay(seed) {
  const run = createRun({mode:'daily',seed,day:'2026-01-01'});
  for (let i=0;i<DAILY_TICKS;i++) {
    if (i%72===0) serve(run,plan(run));
    tick(run);
  }
  return run;
}

test('BENTO SHIFT • UTC midnight, repeatable shifts and exactly one minute in daily play', () => {
  const a = dailySeed(new Date('2026-01-01T00:00:00Z'));
  assert.deepEqual(dailySeed(new Date('2026-01-02T07:59:59+08:00')),a);
  assert.notEqual(dailySeed(new Date('2026-01-02T00:00:00Z')).seed,a.seed);
  const run = replay(a.seed);
  assert.deepEqual(replay(a.seed),run);
  assert.notDeepEqual(replay(91).guests,run.guests);
  assert.equal(run.elapsed,60*HZ);
  assert.ok(run.over && run.won && run.served>30);
  assert.equal(multiplier(run),5);
  const final = structuredClone(run);
  assert.equal(serve(run,0),null);
  advance(run,HZ);
  assert.deepEqual(run,final);
  const text = shareText(run);
  assert.match(text,/BENTO SHIFT.*Daily Run.*2026-01-01/);
  assert.ok(text.includes(String(run.served)+' bentos'));
});

test('BENTO SHIFT • every opening offers a double or a prepared triple, with a heart cap', () => {
  for (let seed=0;seed<128;seed++) {
    const s = createRun({seed});
    assert.equal(new Set(s.belt.map(p=>p.kind)).size,FOODS.length);
    assert.equal(s.belt.length,FOODS.length*2);
    assert.equal(countMatches(s,s.belt[0].kind),2);
    assert.equal(serve(createRun({seed}),0).points,100);
    s.lives=seed%2 ? 2 : 3;
    assert.equal(plan(s),1);
    assert.equal(serve(s,1).points,25);
    const hit=serve(s,0);
    assert.deepEqual(hit.seats,[0,1,2]);
    assert.equal(hit.points,225+60);
    assert.equal(s.served,1);
    assert.equal(s.triples,1);
    assert.equal(s.lives,3);
    assert.equal(wants(s.guests[1]),-1);
    serve(s,2);
    serve(s,3);
    assert.equal(s.served,3);
    assert.equal(serve(s,4),null);
    advance(s,HZ*2);
    assert.ok(s.guests.every(g=>!g.rest && g.order[0]!==g.order[1]));
  }
});

test('BENTO SHIFT • gentle opening, invalid inputs, penalties, refills and simultaneous timeouts', () => {
  const s = createRun();
  const fresh = structuredClone(s);
  advance(s,2*DAILY_TICKS);
  for (const i of [null,10,-1,1.1,'1',NaN]) assert.equal(serve(s,i),null);
  assert.deepEqual(s,fresh);
  serve(s,0);
  assert.equal(serve(s,0),null);
  assert.equal(s.streak,1);
  const before = s.guests[0].left;
  assert.equal(serve(s,4).points,0);
  assert.equal(s.guests[0].left,before-HZ);
  assert.equal(s.streak,0);
  advance(s,HZ);
  assert.equal(s.belt[0].refill,0);
  for (const g of s.guests) g.left=1;
  assert.equal(tick(s),3);
  assert.equal(s.lives,0);
  assert.ok(s.over && !s.won);
});

test('BENTO SHIFT • pointer targets follow every plate around the bends, including reduced motion', () => {
  const s = createRun();
  for (s.distance=0;s.distance<1672;s.distance+=9) {
    for (const reduced of [true,false]) {
      for (let i=0;i<s.belt.length;i++) {
        const [x,y]=plateAt(s,i,reduced);
        assert.equal(hitTest(s,x,y,reduced),i);
        assert.ok(x>=57 && x<=743 && y>450 && y<685);
      }
    }
  }
  assert.equal(hitTest(s,400,170,false),-1);
});

test('BENTO SHIFT • AGI-1 keeps the diner friendly', () => {
  checkLines(LINES);
  const all = Object.values(LINES).flat();
  assert.equal(new Set(all).size,all.length);
  assert.ok(all.every(l=>l===l.toLowerCase()));
  for (const [event,bank] of Object.entries(LINES)) assert.equal(say(event,bank.length),bank[0]);
});

test('BENTO SHIFT · reverse the bunny’s ticket or slow the diners, not the shift', () => {
  const s = createRun({seed:31});
  assert.equal(tea(s,1),true);
  assert.equal(tea(s,0),false);
  assert.equal(serve(s,0).seats.length,3);
  assert.equal(s.tea,3);
  serve(s,2);
  assert.equal(s.tea,4);
  assert.equal(tea(s,2),false);
  assert.equal(tea(s),true);
  const left = s.guests[2].left;
  advance(s,5*HZ);
  assert.equal(s.guests[2].left,left);
  assert.equal(s.elapsed,5*HZ);
  tick(s);
  assert.equal(s.guests[2].left,left-1);
});

test('BENTO SHIFT · Sushi Dominoes 3-guest chain ignites Omakase Rush and Golden Toro Special', () => {
  const s = counter({ seed: 17 });
  assert.equal(s.omakase.active, false);
  assert.equal(s.omakase.mult, 1);
  // Chain all 3 guests cleanly using planTrain
  let ev = null;
  for (let step = 0; step < 4; step++) {
    const idx = planTrain(s);
    assert.ok(idx >= 0);
    ev = plate(s, idx);
    assert.ok(ev);
  }
  assert.equal(ev.combo, 3);
  assert.equal(ev.omakaseIgnited, true);
  assert.equal(s.omakase.active, true);
  assert.equal(s.omakase.mult, 2);
  assert.equal(s.omakase.rushes, 1);
  assert.ok(s.steam >= 3 * HZ, 'grants bonus patience freeze cushion');
  assert.ok(s.omakase.goldenSlot >= 0);
  // Advance past table arrival so a new table arrives under Omakase Rush
  for (let i = 0; i < HZ + 2; i++) rush(s);
  assert.equal(s.omakase.active, true);
  const gSlot = s.omakase.goldenSlot;
  assert.ok(gSlot >= 0 && gSlot < s.belt.length);
  // Find a route through the table that picks up the golden slot (as starter or finisher)
  const gKind = s.belt[gSlot].kind;
  const starterGuest = s.guests.find(g => !g.rest && g.order[0] === gKind);
  const finishGuest = s.guests.find(g => !g.rest && g.order[1] === gKind);
  const beforeScore = s.score;
  let goldenHit = null;
  if (finishGuest) {
    const startIdx = s.belt.findIndex((p, i) => i !== gSlot && !p.refill && p.kind === finishGuest.order[0]);
    plate(s, startIdx);
    goldenHit = plate(s, gSlot);
    assert.equal(goldenHit.golden, true);
    assert.ok(goldenHit.points >= GOLDEN_BONUS * 2 + 200);
  } else {
    assert.ok(starterGuest);
    goldenHit = plate(s, gSlot);
    assert.equal(goldenHit.golden, true);
    assert.equal(goldenHit.points, GOLDEN_BONUS);
  }
  assert.ok(s.score > beforeScore);
  assert.equal(s.omakase.goldenServed, 1);
  // Let fever expire cleanly
  while (s.omakase.active && !s.over) rush(s);
  assert.equal(s.omakase.active, false);
  assert.equal(s.omakase.mult, 1);
  assert.equal(s.omakase.goldenSlot, -1);
});
