// A single current moves two fish. The moon koi can turn against the current.
// Explore the actual joint state graph to deal reachable pools at known par.
import { roll, box, path, disc, line, text, star, glow, sky } from '../kit/ink.js';
export const info = {
  title:'Countercurrent', genre:'Tide puzzle', line:'Slide two koi home on opposing currents', tags:['puzzle','chill'],
  goal:'Solve two pools at par without a hint', hint:'Swipe a current. Match both koi to gates.',
  steps:[['Send a tide','Swipe to slide both koi until they reach rocks. The koi can cross under each other.'],
    ['Reverse','Toggle the blue koi to swim against the current. Switching takes one move.'],
    ['Bring them home','Stop both on matching gates at the same time. Find the shortest route through eight pools. A hint plays one move.']],
  keys:[['Arrows','Send tide'],['Space','Reverse blue'],['U / H','Undo / hint']],
  touch:[['Swipe','Send tide'],['Bottom buttons','Reverse, undo or hint']],
  accent:'#9ffff3',bg:'#09263d',
  win:'two koi, eight pools, and somehow no arguments.', lose:'the current seems to have other plans.',
};
const rose='#ff8363', blue='#84f6ff', gold='#ffe79c', deep='#0b3043', ivory='#fffbe1';
const x=i=>46+(i%6)*61, y=i=>126+Math.floor(i/6)*61;
const dirs=[1,6,-1,-6];
function slip(rocks,i,d) {
  const a=dirs[d]; let j=i;
  while (j+a>=0 && j+a<36 && (Math.abs(a)===6 || Math.floor((j+a)/6)===Math.floor(j/6)) && !rocks.includes(j+a)) j+=a;
  return j;
}
export function move(rocks,[r,b,back],d) {
  if (d===4) return [r,b,!back];
  return [slip(rocks,r,d),slip(rocks,b,back?(d+2)%4:d),back];
}
function explore(s,depth,seek=false) {
  const queue=[{pos:s.pos,moves:[]}], seen=new Set([s.pos.join()]), targets=new Set(), options=[];
  for(let i=0;i<queue.length;i++) {
    const {pos,moves}=queue[i];
    if (seek && s.goal[0]===pos[0] && s.goal[1]===pos[1]) return moves;
    if (moves.length>=depth) continue;
    for(let d=0;d<5;d++) {
      const p=move(s.rocks,pos,d);
      if(seen.has(p.join())) continue;
      seen.add(p.join());
      const step={pos:p,moves:[...moves,d]}; queue.push(step);
      const id=p[0]*36+p[1];
      if(!targets.has(id) && p[0]!==p[1] && p[0]!==s.pos[0] && p[1]!==s.pos[1]) options.push(step);
      targets.add(id);
    }
  }
  return seek?[]:options;
}
function pool(s) {
  let options;
  do {
    const cells=Array.from({length:36},(_,i)=>i);
    const take=()=>cells.splice(Math.floor(roll(s)*cells.length),1)[0];
    s.pos=[take(),take(),false]; s.rocks=Array.from({length:5+s.pool%4},take);
    options=explore(s,s.pool+2);
  } while(!options.length || options.at(-1).moves.length<Math.min(s.pool+2,5));
  const hard=options.filter(o=>o.moves.length===options.at(-1).moves.length);
  const chosen=hard[Math.floor(roll(s)*hard.length)];
  s.par=chosen.moves.length; s.goal=chosen.pos.slice(0,2);
  s.history=[]; s.help=false; s.old=null; s.touch=null; s.next=s.t+.5;
}
export function create(seed) {
  const s={seed,score:0,t:0,pool:1,perfect:0};
  pool(s); return s;
}
function act(s,d) {
  const after=move(s.rocks,s.pos,d);
  if(after.join()===s.pos.join()) { s.sound='tick'; return; }
  s.history.push(s.pos); s.old=s.pos; s.pos=after; s.at=s.t;
  s.sound=d===4?'power':'whoosh';
  if (s.goal.every((v,i)=>v===s.pos[i])) {
    const par=!s.help && s.history.length===s.par;
    s.score+=200+Math.max(0,300-20*(s.history.length-s.par))+(par?300:0);
    if(par) s.perfect++;
    s.star=s.perfect>=2; s.wait=s.t+1.05; s.sound='combo'; s.touch=null;
  }
}
function advice(s) {
  const solution=explore(s,Infinity,true);
  if(solution.length) return solution[0];
  // Sliding can trap both fish in a cul-de-sac. Backtrack to a solvable fork.
  return 5;
}
export function input(s,e) {
  if(s.over || s.wait) return;
  if (e.type==='cancel' || e.type==='blur') { s.touch=null; return; }
  let d=-1;
  if(e.type==='key') d=['arrowright','arrowdown','arrowleft','arrowup',' ','u','h'].indexOf(e.key);
  if(e.type==='down') {
    if (e.y>=497) d=e.x<101?5:e.x>=299?6:4;
    else s.touch=e;
  }
  if(e.type==='up' && s.touch?.id===e.id && s.touch) {
    const dx=e.x-s.touch.x, dy=e.y-s.touch.y; s.touch=null;
    if(Math.hypot(dx,dy)>18) d=Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);
  }
  if(d===6) { s.help=true; d=advice(s); }
  if(d===5) {
    if(s.history.length) { s.old=s.pos; s.pos=s.history.pop(); s.at=s.t; s.sound='back'; }
  } else if(d>=0) act(s,d);
}
export function tick(s) {
  if(!s.wait || s.over || s.t<s.wait) return;
  if(s.pool===8) { s.over=s.won=true; s.stats=[['Perfect pools',s.perfect],['Pools',8]]; return; }
  s.pool++; s.wait=0; pool(s);
}
export function bot(s) {
  if(s.over || s.wait || s.t<s.next) return;
  input(s,{type:'key',key:['arrowright','arrowdown','arrowleft','arrowup',' ','u'][advice(s)]}); s.next=s.t+.75;
}
function koi(c,a,b,color,rot,t) {
  c.save(); c.translate(a,b); c.rotate(rot);
  const tail=Math.sin(t*6)*4;
  path(c,[[-7,0],[-26,tail-9],[-22,tail],[-26,tail+9]],color,ivory,1);
  for(const d of [-1,1]) path(c,[[6,0],[-10,d*16],[-10,0]],color);
  c.beginPath(); c.ellipse(2,0,17,10,0,0,Math.PI*2); c.fillStyle=ivory; c.fill();
  disc(c,6,0,9,color); disc(c,-7,3,5,color);
  for(const d of [-1,1]) disc(c,12,d*5,2.7,deep);
  c.restore();
}
function gate(c,i,col) {
  const a=x(i), b=y(i);
  glow(c,a,b,29,col);
  for(const d of [-1,1]) line(c,a+d*15,b-16,a+d*17,b+20,col,5);
  line(c,a-21,b-6,a+21,b-6,col,4);
  path(c,[[a-25,b-21],[a-14,b-16],[a+14,b-16],[a+25,b-21]],null,col,6);
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#153c57','#0b2139');
  box(c,10,87,380,382,23,'#126481',gold,2);
  for(let i=0;i<36;i++) {
    const a=x(i), b=y(i);
    box(c,a-29,b-29,58,58,10,(i+Math.floor(i/6))%2?'#147387':'#166787');
    for(let j=0;j<3;j++) {
      const k=Math.sin(t*1.7+j+i)*5;
      line(c,a-11+j*3+k,b+j*9-15,a+8+j*3+k,b+j*9-15,'#c4f9ff25',2);
    }
    if(s.rocks.includes(i)) {
      path(c,[[a-26,b+9],[a-19,b-12],[a-2,b-23],[a+17,b-16],[a+25,b+10],[a-2,b+23]],'#163148',deep,2);
      path(c,[[a-20,b+3],[a-17,b-13],[a-2,b-23],[a+17,b-16],[a+18,b-5],[a,b+7]],'#437583');
      disc(c,a-8,b-10,10,'#9aca71'); disc(c,a-14,b-3,7,'#609769');
      star(c,a-10,b-13,6,ivory);
    }
  }
  for(let j=0;j<2;j++) gate(c,s.goal[j],j?blue:rose);
  for(let j=0;j<2;j++) {
    const p=s.pos[j], q=s.old?.[j]??p, u=reduced || !s.old?1:1-Math.pow(Math.max(0,1-(s.t-s.at)/.4),3);
    const a=x(q)+(x(p)-x(q))*u;
    const b=y(q)+(y(p)-y(q))*u+(s.pos[0]===s.pos[1]?(j?10:-10):0);
    const rot=p===q?(j && s.pos[2]?Math.PI:0):Math.atan2(y(p)-y(q),x(p)-x(q));
    if(!reduced && p!==q && u<1) line(c,x(q),y(q),a,b,'#bff6ff73',8);
    koi(c,a,b,j?blue:rose,rot,t+j);
  }
  text(c,'POOL  '+s.pool+'/8',19,26,16,ivory,'left');
  text(c,s.history.length+' MOVES   /   PAR '+s.par,381,26,15,gold,'right');
  koi(c,63,62,rose,0,t); koi(c,119,62,blue,s.pos[2]?Math.PI:0,t);
  text(c,s.wait?'BOTH HOME':s.pos[2]?'OPPOSITE TIDES':'SWIM TOGETHER',226,62,15,ivory);
  box(c,10,507,86,69,17,deep,blue,2); text(c,'UNDO',53,542,15,ivory);
  box(c,104,507,192,69,17,s.pos[2]?gold:blue);
  text(c,s.pos[2]?'SWIM TOGETHER':'REVERSE BLUE',200,542,17,deep);
  box(c,304,507,86,69,17,deep,gold,2); text(c,'HINT',347,542,15,ivory);
}
