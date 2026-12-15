// Splice. Every step in a walk changes the rank that can be eaten next.
import { sky, text, box, disc, glow, star, line, path, roll, clamp } from '../kit/ink.js';

export const info = {
  title: 'Splice', genre: 'Gene puzzle', line: 'Splice growing chains to hatch a mind', tags: ['puzzle'],
  goal: 'Fuse 4 cells in a single swipe', hint: 'Drag matching twins, then climb the numbers',
  steps: [
    ['Start with twins', 'Drag through two touching copies of a number. Diagonals work too. Two 1s grow into a 2.'],
    ['Keep climbing', 'While holding, swing into a 2, then a 3 and so on. Trace back to undo. Stars mark your options.'],
    ['Hatch number 8', 'Release to plant the new cell at your last stop. You get 18 splices and two shuffles.'],
  ],
  keys: [['Arrows', 'Move cursor'], ['Space', 'Start or finish'], ['Z / X', 'Undo step / shuffle']],
  touch: [['Drag', 'Splice cells'], ['Release', 'Plant the result']],
  win: 'you made a tiny me. she wants her own phone.', lose: 'they grew on me. emotionally, at least.',
  accent: '#91ffe0', bg: '#100f2b',
};
const x = i => 56 + i % 5 * 72;
const y = i => 149 + Math.floor(i / 5) * 72;
function adjacent(a,b) {
  return a !== b && Math.abs(x(a)-x(b)) <= 72 && Math.abs(y(a)-y(b)) <= 72;
}
function pair(s) {
  return s.grid.findIndex((n,i)=>s.grid.some((v,j)=>v===n && adjacent(i,j)));
}
function populate(s) {
  // Seed each refill with early ranks, with a chance of a high donor in later rounds.
  for (let i=0;i<25;i++) if (!s.grid[i]) s.grid[i] = 1+Math.floor(roll(s)**1.5 * Math.max(3,s.best-1));
  // A dead board is repaired by swapping, never deleting a hard-earned cell.
  if (pair(s) === -1) {
    const i = s.grid.findIndex((n,i)=>s.grid.indexOf(n)!==i);
    const j = s.grid.indexOf(s.grid[i]);
    const k = j%5===4 ? j-1 : j+1;
    [s.grid[k],s.grid[i]] = [s.grid[i],s.grid[k]];
  }
}
export function create(seed) {
  const s = {seed, t:0, score:0, moves:18, mixes:2, best:3, cursor:0, trail:[], grid:Array(25).fill(0), age:10, longest:0};
  populate(s);
  // An opening tutorial chain that can turn either corner.
  const a = roll(s)<.5 ? [6,7,13,18] : [16,17,13,8];
  a.forEach((k,i)=>s.grid[k]=Math.max(1,i));
  s.cursor = a[0];
  return s;
}
function rank(s) { return s.grid[s.trail[0]] + s.trail.length-1; }
function snack(s,i) {
  return adjacent(s.trail.at(-1),i) && !s.trail.includes(i) && rank(s)===s.grid[i];
}
function visit(s,i) {
  if (s.trail.length>1 && i===s.trail.at(-2)) s.trail.pop();
  else if (!s.trail.length || snack(s,i)) s.trail.push(i);
  else return;
  s.cursor = i;
  s.pitch = .8 + s.trail.length*.13;
  s.sound = 'pop';
}
function plant(s) {
  const n = s.trail.length;
  if (n>=2) {
    const v = rank(s);
    const end = s.trail.at(-1);
    s.points = 5 * 2**v * (n-1);
    s.score += s.points;
    s.best = Math.max(v,s.best);
    s.trail.forEach(i=>s.grid[i]=0);
    s.grid[end] = v;
    populate(s);
    s.age=0; s.end=end; s.longest=Math.max(n,s.longest);
    if (n>=4) s.star=true;
    s.sound = n>2 ? 'combo' : 'merge';
    s.moves--;
    if (v>=8 || !s.moves) {
      s.won=v>=8;
      s.over=true;
      s.stats=[['Peak',v>=8?8:s.best],['Longest chain',s.longest]];
    }
  }
  s.trail=[];
}
export function input(s,e) {
  if (s.over) return;
  if (e.type==='blur' || e.type==='cancel') { s.trail=[]; s.drag=null; return; }
  if ((e.type==='down' && e.y>=516 && e.x>233) || (e.type==='key' && e.key==='x')) {
    if (!s.mixes || s.trail.length) return;
    for(let i=24;i>0;i--) {
      const j=Math.floor(roll(s)*(i+1));
      [s.grid[i],s.grid[j]]=[s.grid[j],s.grid[i]];
    }
    populate(s); s.mixes--; s.sound='whoosh'; s.age=10; return;
  }
  if (e.type==='key') {
    if (e.key==='z') { s.trail.pop(); s.cursor=s.trail.at(-1)??s.cursor; }
    else if (e.key===' ' || e.key==='enter') {
      if (!s.trail.length) visit(s,s.cursor);
      else if(snack(s,s.cursor)) visit(s,s.cursor);
      else plant(s);
    } else {
      const d={arrowleft:-1,arrowright:1,arrowup:-5,arrowdown:5}[e.key];
      const j=clamp(s.cursor+d,0,24);
      if(d && adjacent(s.cursor,j)) {
        s.cursor=j;
        if(s.trail.length && snack(s,j)) visit(s,j);
      }
    }
    return;
  }
  if(e.type==='down' && s.drag==null) { s.trail=[]; s.drag=e.id; }
  if(e.id!==s.drag) return;
  const i=s.grid.findIndex((_,i)=>Math.hypot(e.x-x(i),e.y-y(i))<34);
  if (i!==-1) visit(s,i);
  if(e.type==='up') { plant(s); s.drag=null; }
}
export function tick(s,dt) { s.age+=dt; }
export function bot(s) {
  if(s.t < (s.next??.18)) return;
  s.next=s.t+.29;
  if(!s.trail.length) {
    let best=[];
    const scan=()=>{
      if (s.trail.length>best.length) best=s.trail.slice();
      for(let i=0;i<25;i++) if(!s.trail.length || snack(s,i)) {
        s.trail.push(i); scan(); s.trail.pop();
      }
    };
    scan(); s.plan=best;
  }
  const i=s.plan.shift()??s.trail.at(-1);
  input(s,{type:s.trail.length ? (s.trail.at(-1)===i ? 'up':'move'):'down',x:x(i),y:y(i),id:1});
}
const colors=['','#81e3ff','#96ffd6','#efabff','#ffc276','#ff8595','#ccb2ff','#ffe174','#fffbd4'];
function cell(c,i,v,t,a) {
  c.save(); c.translate(x(i),y(i)+Math.sin(t*3+i)*1.3); c.scale(a,a);
  const col=colors[v];
  const r=23+v/1.9;
  if(v>3) glow(c,0,0,39,col);
  for(let j=0;j<v;j++) {
    const u=(j+.5)*Math.PI*2/v + t*.4;
    disc(c,Math.sin(u)*r,Math.cos(u)*r,5,col,'#182145',1.6);
  }
  disc(c,0,3,r,'#152646','#15162c',3);
  disc(c,0,0,r,col,'#fff9',2);
  disc(c,-8,-9,10,'#ffffff44');
  for(const u of [-1,1]) disc(c,u*6,-9,2.5,'#121337');
  text(c,v,0,7,19,'#181138');
  c.restore();
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#2c235b','#0a132b');
  for(let i=0;i<35;i++) {
    const j=20+i*11;
    disc(c,j,300+285*Math.sin(j+t*.16),3+(i%5)*4,'#8fffdd09','#abf7fe1e');
  }
  text(c,'CULTURE',24,29,13,'#bcabe8','left');
  text(c,s.moves+' splices',24,59,20,'#fff','left',800,111);
  for(let i=1;i<=8;i++) {
    const X=130+i*28;
    line(c,X-10,54,X+10,54,'#8971b6',2);
    disc(c,X,54,12,i<=s.best?colors[i]:'#43336b',colors[i]);
    text(c,i,X,54,14,i<=s.best?'#151536':colors[i]);
    if(i===8) star(c,X,30,10,colors[i]);
  }
  box(c,12,101,376,384,33,'#090c24','#a395cb99',3);
  const h=s.trail.length;
  s.grid.forEach((v,i)=>{
    const ok=h && snack(s,i);
    disc(c,x(i),y(i),33,ok?'#2b5e68':'#232345',ok?'#fff':'#8ca2ff26',ok?3:1);
    if(s.trail.includes(i) && h>1) return;
    if(h && !ok && i!==s.trail.at(-1)) c.globalAlpha=.5;
    const flash=!reduced && s.age<.45 && i===s.end;
    cell(c,i,i===s.trail.at(-1)?rank(s):v,t,flash?1+.35*Math.sin(12*s.age)*(1-s.age/.45):1);
    c.globalAlpha=1;
    if(ok) star(c,x(i)+21,y(i)-21,10,'#fff8a6');
  });
  if(h>1) {
    path(c,s.trail.map(i=>[x(i),y(i)]),null,'#86ffd8',10);
    path(c,s.trail.map(i=>[x(i),y(i)]),null,'#ecffef',4);
    cell(c,s.trail.at(-1),rank(s),t,1);
  }
  box(c,x(s.cursor)-33,y(s.cursor)-33,66,66,18,null,'#fefaca',2.4);
  if(s.age<.65 && !reduced) {
    c.globalAlpha=1-s.age/.65;
    const Y=y(s.end)-25-45*s.age;
    box(c,x(s.end)-36,Y-14,72,28,10,'#080e2b');
    text(c,'+'+s.points,x(s.end),Y,16,'#fff9a3'); c.globalAlpha=1;
  }
  text(c,h ? 'Splice  '+s.trail.map(i=>s.grid[i]).join(' + ') : '1 + 1   →   2 + 2   →   3',22,531,16,'#adfdec','left',800,202);
  text(c,h ? 'Result   '+rank(s) : 'Reach 8 to hatch AGI',22,557,15,'#d2d4ff','left');
  box(c,240,516,138,54,17,s.mixes?'#aaffdf':'#59667c');
  text(c,'Mix   × '+s.mixes,309,543,18,'#152749');
}
