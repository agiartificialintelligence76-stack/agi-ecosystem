import { SIZE, COLS, NEIGHBORS, adjacent, stepPath } from './solver.js';

export const BLUE = 1, RED = 2;
const floor = SIZE-COLS;

function borders() {
  const map = new Uint8Array(SIZE);
  map.fill(RED,0,COLS); map.fill(BLUE,floor);
  return map;
}

export function newFront() {
  return { map:borders(), alert:[], wins:0, losses:0, blocks:0, turn:0 };
}

// A diagonal counts as touching, even between two different words.
// A letter can be taken back by either side, including on a home row.
export function connected(map,side) {
  const first = side === RED ? 0 : floor;
  const known = new Set();
  for (let i=first;i<first+COLS;i++) if (map[i]===side) known.add(i);
  let reach = -1;
  for (const i of known) {
    reach = Math.max(reach,Math.floor(i/COLS));
    for (const j of NEIGHBORS[i]) if (map[j]===side) known.add(j);
  }
  if (side===BLUE) return [...known].some(i=>i<COLS);
  return reach===floor/COLS;
}

// Pick a real reply from the solver, showing all threatened cells in advance.
// Her network reaches for longer paths and steals territory as she levels up.
export function plan(front,words,seed) {
  let rating=-Infinity, best=[];
  for (const {path} of words.values()) {
    if (path.length<2) continue;
    const forward = path.some(i=>i<COLS || NEIGHBORS[i].some(j=>front.map[j]===RED));
    const cap = Math.min(6,3+front.wins);
    const roll = path.reduce((n,i)=>Math.imul(n^i,16777619),seed+front.turn);
    const strength = path.reduce((v,i)=>v+(front.map[i]===RED ? -2 : front.map[i]===BLUE ? 3 : 1),0);
    const score = strength + (forward?9:0) - Math.max(0,path.length-cap)*12 + (roll>>>0)/4294967296*3;
    if (score>rating) { best=path; rating=score; }
  }
  front.alert = best.slice();
}

export function invade(front,path,opts={}) {
  front.turn++;
  let flippedRed = 0;
  for (const i of path) {
    if (front.map[i] === RED) flippedRed++;
    front.map[i] = BLUE;
  }
  const wordLen = opts.wordLen || 0;
  const triggerSurge = wordLen >= 5 || (Boolean(opts.surge) && flippedRed > 0);
  const block = front.alert.some(i=>path.includes(i));
  let side = connected(front.map,BLUE) ? BLUE : 0;
  const splashed = [];
  if (!side && triggerSurge) {
    // Poet's Ink-Wave: deterministically splash up to 2 adjacent non-blue tiles into BLUE territory
    const candidates = new Set();
    for (const i of path) {
      for (const n of NEIGHBORS[i]) {
        if (front.map[n] !== BLUE && n >= COLS) candidates.add(n);
      }
    }
    const ordered = [...candidates].sort((a, b) => {
      const aScore = (front.map[a] === RED ? 0 : 1) * 100 + a;
      const bScore = (front.map[b] === RED ? 0 : 1) * 100 + b;
      return aScore - bScore;
    });
    const maxSplash = wordLen >= 6 || flippedRed >= 2 ? 2 : 1;
    for (const c of ordered.slice(0, maxSplash)) {
      front.map[c] = BLUE;
      splashed.push(c);
    }
    if (connected(front.map, BLUE)) side = BLUE;
  }
  if (!side && block) front.blocks++;
  else if (!side) {
    for (const i of front.alert) front.map[i]=RED;
    if (connected(front.map,RED)) side=RED;
  }
  const surgeBonus = triggerSurge ? (wordLen >= 5 ? 25 : 0) + flippedRed * 20 + splashed.length * 10 : 0;
  const bonus = (side===BLUE ? 150+front.wins*25 : block ? 12 : 0) + surgeBonus;
  if (side) {
    if (side===BLUE) front.wins++; else front.losses++;
    front.map = borders();
  }
  return {side,bonus,block,flippedRed,splashed,surge:triggerSurge,surgeBonus};
}

export const jumped = path => path.some((i,k)=>k && !adjacent(i,path[k-1]));
export function courier(path,i) {
  const r = stepPath(path,i);
  if (r.action==='add' || r.action==='undo') return r;
  if (!path.includes(i) && i>=0 && i<SIZE && !jumped(path)) return {action:'add',path:[...path,i]};
  return r;
}

export function printInk(g,x,y,size,i,front,t) {
  const side=front.map[i], danger=front.alert.includes(i);
  if (!side && !danger) return;
  g.save(); g.translate(x,y); g.scale(size,size);
  const ink = side===BLUE ? '#1f9bff' : '#e62e5c';
  const glow = side===BLUE ? '#5fe2ff' : '#ff6b98';
  if (side) {
    // Luminous sumi-e lacquer ink border & soft corner wash
    g.shadowColor = glow;
    g.shadowBlur = size * 0.14;
    g.beginPath(); g.roundRect(-.47,-.47,.94,.94,.175);
    g.fillStyle = side === BLUE ? 'rgba(24, 134, 240, 0.24)' : 'rgba(224, 46, 92, 0.24)'; g.fill();
    g.strokeStyle = ink; g.lineWidth = .072; g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = glow; g.globalAlpha = 0.55; g.lineWidth = .024;
    g.beginPath(); g.roundRect(-.41,-.41,.82,.82,.13); g.stroke();
    g.globalAlpha = 1;
    g.save();
    if (side===RED) g.rotate(Math.PI);
    g.fillStyle=ink; g.beginPath();
    g.moveTo(-.24,.45); g.lineTo(-.12,.35); g.lineTo(.12,.35); g.lineTo(.24,.45); g.fill();
    g.restore();
  }
  if (danger) {
    g.translate(.342,-.335); g.rotate(.19);
    const r=.145+.018*Math.sin(t*5-i);
    g.shadowColor = '#ff3868';
    g.shadowBlur = size * 0.12;
    g.beginPath(); g.moveTo(0,-r*1.55);
    g.quadraticCurveTo(-r*1.8,r*.51,0,r);
    g.quadraticCurveTo(r*1.8,r*.51,0,-r*1.55);
    g.fillStyle='#e01a52'; g.strokeStyle='#ffe7a0'; g.lineWidth=.032; g.fill(); g.stroke();
    g.shadowBlur = 0;
    g.beginPath(); g.arc(-.033,-.012,.028,0,2*Math.PI); g.fillStyle='white'; g.fill();
  }
  g.restore();
}
