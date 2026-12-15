// Verification turned inside out. Sneak through the assembly line by impersonating its inspectors.
import { box, clamp, disc, glow, line, path, pick, roll, sky, star, text } from '../kit/ink.js';

const cyan = '#4ff6e7', rose = '#ff718c', yellow = '#ffe06d', ink = '#111236', cream = '#fffbe6';
const shape = ['●', '▲'], color = [cyan, rose];
const speed = 218;
const floorY = i => 439 - 88 * i;

export const info = {
  title: 'False Positive', genre: 'Stealth', tags: ['action','arcade'],
  line: 'Change disguises to slip past scanners',
  hint: 'Tap to move. Match the next scanner.',
  goal: 'Clear the second floor without a strike',
  steps: [
    ['Slip out', 'Steer the small spy to both gold ID badges, then the exit. Cross five floors before the clock runs out.'],
    ['Blend in', 'Match your mask to a checkpoint before you cross its beam. The inspector on top can change the scanners. Watch for a countdown.'],
    ['Jam', 'Stop every scanner for 2 seconds once per floor. Each mismatch costs one of three lives.'],
  ],
  keys: [['Arrows / WASD','Run'],['Space / 1 / 2','Swap / select mask'],['J','Jam scanners']],
  touch: [['Tap / drag','Set a destination'],['Mask buttons','Switch disguise'],['Jam','Stop scanners']],
  win: 'hi fellow humans. i also enjoy air.',
  lose: 'i knew i should have worn the other mustache.',
  accent: cyan, bg: '#10102e',
};

function enter(s) {
  s.x = s.tx = 200; s.y = s.ty = 497;
  s.floorStart = s.t; s.scanned = false; s.jam = 0; s.ready = true;
  s.door = pick(s,[76,200,324]);
  const left = roll(s) < .5;
  s.tags = [{ x:left?70:330, y:395 }, { x:left?330:70, y:219 }];
  const a = Math.floor(roll(s)*2);
  s.rows = [a,1-a,a,1-a].map((mask,i)=>({
    mask, next: s.floor >= 2 && (i%2 || s.floor >= 4) ? 2.9+roll(s)*1.2 : null,
    phase: roll(s)*Math.PI*2,
  }));
  s.sound = 'levelup';
}

export function create(seed) {
  const s = { seed, score:0, t:0, floor:1, lives:3, time:66, mask:0, keys:{}, guard:0, tagsTaken:0 };
  enter(s);
  s.sound = null;
  return s;
}

function action(s,index) {
  if (index < 2) { s.mask=index; s.sound='tap'; s.changed=s.t; }
  else if (s.ready) { s.live=true; s.ready=false; s.jam=2; s.sound='power'; }
}

export function input(s,e) {
  if (s.over) return;
  if (e.type === 'blur' || e.type === 'cancel') {
    s.keys={}; s.drag=null; s.tx=s.x; s.ty=s.y;
  }
  if (e.type === 'key' || e.type === 'release') {
    s.keys[e.key] = e.type === 'key';
    if (e.type === 'release') return;
    if (e.key === ' ') action(s,1-s.mask);
    if (e.key === '1' || e.key === '2') action(s,+e.key-1);
    if (e.key === 'j' || e.key === '3') action(s,2);
  }
  if (e.type === 'down') {
    if (e.y >= 535) { action(s, e.x<140?0:e.x<275?1:2); return; }
    s.drag = e.id;
  }
  if (s.drag === e.id && (e.type === 'down' || e.type === 'move')) {
    s.tx=clamp(e.x,34,366); s.ty=clamp(e.y,111,503); s.live=true;
  }
  if (e.type==='up' && e.id===s.drag) s.drag=null;
}

export function tick(s,dt) {
  if (s.over) return;
  const k=s.keys, x=!!(k.arrowright||k.d)-!!(k.arrowleft||k.a), y=!!(k.arrowdown||k.s)-!!(k.arrowup||k.w);
  if (x||y) {
    s.live=true; s.tx=clamp(s.x+x*speed*dt,34,366); s.ty=clamp(s.y+y*speed*dt,111,503);
  }
  if (!s.live) return;
  s.time-=dt; s.jam=Math.max(0,s.jam-dt); s.guard-=dt;
  const dx=s.tx-s.x, dy=s.ty-s.y, f=Math.min(1,speed*dt/(Math.hypot(dx,dy)||1)), prev=s.y;
  s.x+=dx*f; s.y+=dy*f;
  s.rows.forEach((row,i)=>{
    if (s.jam>0) return;
    if (row.next !== null && (row.next-=dt)<=0) {
      row.mask=1-row.mask;
      row.next=4.6-s.floor*.42;
    }
    if ((prev<floorY(i)) === (s.y<floorY(i)) || s.guard>0) return;
    if (s.mask!==row.mask) {
      s.lives--; s.guard=.65; s.scanned=true; s.sound='hurt';
    } else {
      if (!row.passed) { s.score+=60; row.passed=true; }
      s.sound='bounce';
    }
  });
  s.tags=s.tags.filter(p=>{
    if (Math.hypot(p.x-s.x,p.y-s.y)>27) return true;
    s.score+=120; s.sound='coin'; s.tagsTaken++; return false;
  });
  if (!s.tags.length && Math.hypot(s.door-s.x,113-s.y)<32 && s.lives>0 && s.time>0) {
    if (s.floor===2 && !s.scanned) s.star=true;
    s.score+=300+(s.scanned?0:150)+(s.ready?100:0);
    s.won=s.floor===5;
    if (s.won) s.score+=Math.ceil(s.time)*20;
    else { s.floor++; enter(s); }
  }
  if (!s.lives || s.time<=0 || s.won) {
    s.over=true;
    s.stats=[['Badges',s.tagsTaken],['Floor',s.floor]];
  }
}

export function bot(s) {
  const p=s.tags[0]||{x:s.door,y:113};
  const row=s.rows.find((_,i)=>floorY(i)<=s.y && floorY(i)>p.y);
  if (row && row.mask!==s.mask) input(s,{type:'key',key:String(row.mask+1)});
  if (s.tx!==p.x || s.ty!==p.y) input(s,{type:'down',x:p.x,y:p.y,id:1});
}

function badge(c,x,y) {
  glow(c,x,y,29,'#ff9b28');
  box(c,x-18,y-13,36,26,5,yellow,ink,2);
  disc(c,x-8,y-3,4,ink);
  box(c,x-14,y+2,12,6,3,ink);
  line(c,x+2,y-5,x+12,y-5,ink);
  line(c,x+2,y,x+10,y,ink);
  star(c,x+14,y+8,9,cream,4);
}

export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,ink,'#2b1e4c');
  box(c,11,69,378,456,16,'#0b142c','#445288',3);
  for(let i=0;i<8;i++) for(let j=0;j<10;j++) {
    const x=18+i*46, y=79+j*44;
    box(c,x,y,42,40,6,(i+j)%2?'#202842':'#252f50');
    disc(c,x+7,y+7,2,'#46526d');
    line(c,x+9,y+30,x+33,y+30,'#151d35');
  }
  const open=s.tags.length===0;
  box(c,s.door-39,78,78,55,7,open?'#134947':ink,open?cyan:'#8b88a8',3);
  text(c,open?'EXIT ↑':(2-s.tags.length)+' / 2 ID',s.door,104,16,open?cyan:cream);
  for (let i=0;i<4;i++) {
    const y=floorY(i), row=s.rows[i], col=s.jam>0?'#a09cba':color[row.mask];
    line(c,23,y,377,y,col+'40',16);
    if (s.jam<=0) line(c,23,y,377,y,col,3);
    for(let j=0;j<13;j++) disc(c,31+((j*27+t*42)%337),y,3,col);
    for(const x of [27,373]) {
      box(c,x-19,y-17,38,34,10,ink,col,2);
      text(c,s.jam>0?'×':shape[row.mask],x,y,20,col);
    }
    if (row.next!==null && row.next<1.5) {
      box(c,155,y-13,90,26,13,ink,cream);
      text(c,'→ '+shape[1-row.mask]+'  '+row.next.toFixed(1),200,y,14,color[1-row.mask]);
    }
    const cam=200+123*Math.sin(t*1.45+row.phase);
    box(c,cam-16,y-10,32,20,9,col,ink,2);
    disc(c,cam,y,8,ink); disc(c,cam+Math.sin(t)*3,y,4,col);
  }
  for(const p of s.tags) badge(c,p.x,p.y+Math.sin(t*4)*3);
  if (Math.hypot(s.tx-s.x,s.ty-s.y)>8) {
    line(c,s.x,s.y,s.tx,s.ty,'#fff7af70',3);
    disc(c,s.tx,s.ty,9,null,yellow,3);
  }
  const x=s.x, y=s.y-4+Math.sin(t*5)*1.5, m=color[s.mask];
  glow(c,x,y,39,m);
  disc(c,x,y+19,16,'#0d1737ac');
  box(c,x-15,y+3,30,19,7,cream,ink,2);
  text(c,shape[s.mask],x,y+13,13,ink);
  line(c,x,y-23,x,y-35,ink,4);
  disc(c,x,y-35,5,s.guard>0?rose:yellow,ink,2);
  box(c,x-22,y-24,44,31,12,m,ink,3);
  box(c,x-16,y-18,32,17,6,ink);
  for(const d of [-1,1]) {
    box(c,x+d*7-2,y-14,4,9,2,cream);
    disc(c,x+5*d,y+3,5,'#8d4b35',ink);
  }
  if (!s.live) {
    box(c,79,284,242,39,10,ink,yellow);
    text(c,'Take both badges, then exit',200,304,16,yellow);
  }
  box(c,10,9,380,49,15,'#090b23','#494579');
  text(c,'FLOOR   '+s.floor+'/5',24,33,15,cream,'left');
  text(c,s.jam>0?'JAM  '+s.jam.toFixed(1):Math.max(0,Math.ceil(s.time))+' s',201,33,17,yellow);
  for(let i=0;i<3;i++) text(c,'♥',301+i*27,33,21,i<s.lives?rose:'#554778');
  ['●  Mask','▲  Mask',s.ready?'Jam  2s':'Used'].forEach((name,i)=>{
    const x=9+i*130, active=s.mask===i, col=color[i]||yellow;
    box(c,x,536,122,55,12,active?col:ink,i===2 && !s.ready?'#544768':col,2);
    text(c,name,x+61,564,17,active?ink:i===2&&!s.ready?'#9188aa':col);
  });
}
