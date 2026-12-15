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

export function invade(front,path) {
  front.turn++;
  for (const i of path) front.map[i]=BLUE;
  const block = front.alert.some(i=>path.includes(i));
  let side = connected(front.map,BLUE) ? BLUE : 0;
  if (!side && block) front.blocks++;
  else if (!side) {
    for (const i of front.alert) front.map[i]=RED;
    if (connected(front.map,RED)) side=RED;
  }
  const bonus = side===BLUE ? 150+front.wins*25 : block ? 12 : 0;
  if (side) {
    if (side===BLUE) front.wins++; else front.losses++;
    front.map = borders();
  }
  return {side,bonus,block};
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
  const ink = side===BLUE ? '#116fea' : '#da3053';
  if (side) {
    g.beginPath(); g.roundRect(-.47,-.47,.94,.94,.175);
    g.fillStyle=ink+'39'; g.fill();
    g.strokeStyle=ink; g.lineWidth=.075; g.stroke();
    g.save();
    if (side===RED) g.rotate(Math.PI);
    g.fillStyle=ink; g.beginPath();
    g.moveTo(-.234,.45); g.lineTo(-.118,.36); g.lineTo(.118,.36); g.lineTo(.234,.45); g.fill();
    g.restore();
  }
  if (danger) {
    g.translate(.342,-.335); g.rotate(.19);
    const r=.145+.016*Math.sin(t*5-i);
    g.beginPath(); g.moveTo(0,-r*1.53);
    g.quadraticCurveTo(-r*1.8,r*.51,0,r);
    g.quadraticCurveTo(r*1.8,r*.51,0,-r*1.53);
    g.fillStyle='#d4144a'; g.strokeStyle='#fff0c3'; g.lineWidth=.03; g.fill(); g.stroke();
    g.beginPath(); g.arc(-.033,-.012,.027,0,2*Math.PI); g.fillStyle='white'; g.fill();
  }
  g.restore();
}
