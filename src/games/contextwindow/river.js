// Reed pen. The whole simulation, including the combo timer, advances only
// while ink is moving. A player can work on either end of the same sequence.
import { rng } from '../kit/fx.js';
import { DIRS, turn, update, frontRun, step } from './rules.js';

export function river(s) {
  s.river = {
    route: [], points: [], sailing: false, ink: 52, flips: 0, charge: 1,
    flippedThisCommit: false,
    brushMult: 1,
    seals: 0,
    lotusGauge: 0,
    lotusLeft: 0,
    lotusSurges: 0,
    lastSeal: null,
  };
  s.ready = 0;
  const { x, y } = s.head;
  // The first page teaches the color change with a single stroke.
  s.tokens = s.tokens.filter(t => t.y !== y);
  for (let i=1;i<=4;i++) s.tokens.push({x:x+i,y,c:i===4?1:0,kind:'color',age:1,max:30,life:30,id:s.nextId++});
  return s;
}

function simulate(s, route) {
  // Validation runs on private copies of the PRNG, map and moving pieces.
  // A cancelled stroke can never reroll a wild token or move a wall.
  const ghost = { ...s, head:{...s.head}, body:s.body.map(p=>({...p})), dir:{...s.dir},
    queue:[], stats:{...s.stats}, tides:s.tides && {...s.tides}, tokens:s.tokens.map(t=>({...t})),
    walls:new Set(s.walls), wallList:s.wallList.slice(), rnd:rng(s.rnd.state), events:[] };
  const points=[];
  for (const d of route) {
    const v=DIRS[d];
    if (ghost.body.length && ghost.dir.x===-v.x && ghost.dir.y===-v.y) return null;
    ghost.dir=v;
    const prev=ghost.stats.commits;
    step(ghost);
    if(ghost.over) return null;
    points.push({x:ghost.head.x,y:ghost.head.y, bloom:ghost.stats.commits>prev});
  }
  return points;
}
export function mark(s,d) {
  const r=s.river;
  if (!DIRS[d] || r.sailing || s.over || r.route.length>=12) return false;
  const route=[...r.route,d];
  const pts=simulate(s,route);
  if (!pts) return false;
  r.route=route; r.points=pts; return true;
}
export function unmark(s) {
  if(!s.river.sailing){s.river.route.pop();s.river.points.pop();}
}
export function sketch(s,x,y) {
  const r=s.river;
  if (r.sailing || s.over) return;
  const old=r.points.at(-2) || s.head;
  if (r.route.length && x===old.x && y===old.y) return unmark(s);
  for (let n=0;n<12;n++) {
    const p=r.points.at(-1)||s.head;
    if (p.x===x && p.y===y) return;
    const dx=x-p.x,dy=y-p.y;
    const d=Math.abs(dx)>=Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
    if (!mark(s,d)) break;
  }
}
export function sail(s) {
  if (s.river.route.length) s.river.sailing=true;
}
export function reverse(s) {
  const r=s.river;
  if(r.sailing || s.over || !s.body.length || !r.charge) return false;
  r.charge=0;r.flips++;
  r.flippedThisCommit=true;
  r.route=[];r.points=[];
  const oldHead = { x: s.head.x, y: s.head.y };
  const path=[s.head,...s.body].reverse().map(({x,y})=>({x,y,px:x,py:y}));
  s.head=path[0];s.body.reverse();
  s.body.forEach((p,i)=>Object.assign(p,path[i+1]));
  const axis=(a,b)=>Math.abs(a-b)>1?Math.sign(b-a):a-b;
  s.dir={x:axis(s.head.x,s.body[0].x),y:axis(s.head.y,s.body[0].y)};
  s.events.push({type:'tide',x:s.head.x,y:s.head.y,tailX:oldHead.x,tailY:oldHead.y,effect:'TURN',flipped:true});
  return true;
}

export function swim(s,dt,auto) {
  const r=s.river;
  if(s.over || !r.sailing && !auto)return;
  const prev=s.stats.commits, steps=s.steps, evStart=s.events.length;
  const forward=auto ? dt : dt*1.9;
  update(s,forward,auto || (()=>{const d=r.route.shift();r.points.shift(); if(d)turn(s,d);}));
  if (s.steps===steps)return;
  if(!r.route.length && !auto)r.sailing=false;
  if(s.mode!=='zen') r.ink-=s.steps-steps;
  if (s.stats.commits>prev) {
    r.charge=1;
    if(s.mode!=='zen') r.ink+=Math.max(15,26-s.stats.commits);
    const freshCommits = s.events.slice(evStart).filter(e => e.type === 'commit');
    for (const ev of freshCommits) {
      const surgeActive = r.lotusLeft > 0;
      const tailMastery = Boolean(r.flippedThisCommit && ev.n >= 5);
      const isSeal = ev.n >= 5;
      let lotusIgnited = false;
      let bonusPts = 0;
      if (surgeActive) {
        bonusPts += ev.pts;
        r.lotusLeft = Math.max(0, r.lotusLeft - 1);
      }
      if (isSeal) {
        r.seals++;
        const inc = tailMastery ? 0.5 : 0.25;
        r.brushMult = Math.min(3, Math.round((r.brushMult + inc) * 100) / 100);
        const inkBonus = tailMastery ? 10 : 6;
        if (s.mode !== 'zen') r.ink += inkBonus;
        const flourish = Math.round(ev.pts * (r.brushMult - 1) + (tailMastery ? 150 : 75) * r.brushMult);
        bonusPts += flourish;
        if (tailMastery) {
          r.lotusGauge = 0;
          r.lotusLeft = Math.min(4, r.lotusLeft + 2);
          r.lotusSurges++;
          lotusIgnited = true;
        } else {
          r.lotusGauge = Math.min(1, r.lotusGauge + 0.65);
          if (r.lotusGauge >= 1) {
            r.lotusGauge = 0;
            r.lotusLeft = Math.min(4, r.lotusLeft + 2);
            r.lotusSurges++;
            lotusIgnited = true;
          }
        }
        r.lastSeal = { n: ev.n, pts: bonusPts, mult: r.brushMult, flipped: tailMastery, lotus: lotusIgnited, inkBonus };
        s.events.push({
          type: 'seal', n: ev.n, pts: bonusPts, mult: r.brushMult, flipped: tailMastery,
          lotus: lotusIgnited, inkBonus, x: s.head.x, y: s.head.y,
        });
      } else {
        r.lotusGauge = Math.min(1, r.lotusGauge + (r.flippedThisCommit ? 0.45 : 0.25));
        if (r.lotusGauge >= 1) {
          r.lotusGauge = 0;
          r.lotusLeft = Math.min(4, r.lotusLeft + 2);
          r.lotusSurges++;
          lotusIgnited = true;
        }
        if (surgeActive || lotusIgnited) {
          s.events.push({ type: 'lotus', pts: bonusPts, ignited: lotusIgnited, left: r.lotusLeft, x: s.head.x, y: s.head.y });
        }
      }
      if (bonusPts > 0) s.score += bonusPts;
    }
    r.flippedThisCommit = false;
    if(s.stats.commits%3===0)s.events.push({type:'page',page:1+s.stats.commits/3});
  }
  if (!s.over && s.mode!=='zen' && (s.stats.commits>=12||r.ink<=0)) {
    s.over=true;
    s.cause=s.stats.commits>=12?'dawn':'dry';
    if(s.cause==='dawn')s.score+=Math.max(0,r.ink)*10;
    s.events.push({type:'over',cause:s.cause,score:s.score});
  }
}
export function progress(s) {
  const r=s.river;
  const tag = r.lotusLeft > 0 ? ` · LOTUS ×2 (${r.lotusLeft})` : r.brushMult > 1 ? ` · ×${r.brushMult} brush` : '';
  if(s.mode==='zen')return frontRun(s)+' held · endless ink'+tag;
  return s.stats.commits+' / 12 blooms  ·  '+r.ink+' ink'+tag;
}
