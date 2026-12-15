import { box, clamp, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

const CREAM = '#fff5d7', RED = '#ff4969', GOLD = '#ffd569', INK = '#291742', MINT = '#85ffdf';
const GRAVITY = 1330, LAST = 18, STEP = 148;
export const info = {
  title:'The Mooncat Express', genre:'Aerial stunts', line:'Aim a mooncat leap and pounce on kites', tags:['arcade','action'],
  goal:'Pounce onto three kites in a row', hint:'Aim left or right and release to leap',
  steps:[
    ['Find your flight','Tap in line with a kite. The dotted arc shows the jump. Kites drift, so aim ahead. Miss three times and the ride ends.'],
    ['Pounce','Tap during flight to dive straight down. Pounce near the center for a perfect landing and chain bonuses.'],
    ['Catch the feast','Pick up flying fish. Red kites give the next leap extra height, so you can skip a kite. Reach the moon shrine in 18 leaps for a bonus.']
  ],
  keys:[['Left / Right','Adjust arc'],['Space','Leap / pounce']],
  touch:[['Drag and release','Aim and leap'],['Tap in flight','Pounce down']],
  win:'the moon is not cheese. he is furious.',lose:'he wants another go. he says he has six lives left.',
  accent:GOLD,bg:'#28123e'
};
const center = (k,t) => k.home + Math.sin(t*k.rate+k.phase)*k.drift;
const jump = s => Math.sqrt(2*GRAVITY*(s.kites[s.index].red ? 365 : 224));
const flightTime = (s,n=1) => (jump(s)+Math.sqrt(Math.max(0,jump(s)**2-2*GRAVITY*STEP*n)))/GRAVITY;
function suggest(s) {
  const n = s.kites[s.index].red && s.index+2<=LAST ? 2 : 1;
  return s.kites[s.index+n]?.home ?? 200;
}
export function create(seed) {
  const s = {seed,t:0,score:0,kites:[],hp:3,index:0,leaps:0,fish:0,chain:0,special:0,flight:false,
    x:200,z:0,cam:0,dive:false,left:false,right:false,trail:[],ripple:0};
  for (let i=0;i<=LAST;i++) {
    const home = i===0 || i===LAST ? 200 : (i%2 ? 99 : 301) + (roll(s)-.5)*72;
    const drift = i>1 && i<LAST ? 17 + i*1.56 : 0;
    const rate = 1.37 + roll(s)*1.55;
    s.kites.push({ home,drift,rate,phase:roll(s)*6,z:i*STEP,red:i>0 && i%4===3,
      width:i===LAST?80:61-i*.94, fish:roll(s)<.65 });
  }
  s.aim = suggest(s);
  return s;
}
function leap(s) {
  s.flight = true; s.dive = false;
  s.vz = jump(s);
  s.vx = (s.aim-s.x) / flightTime(s, s.kites[s.index].red && s.index+2<=LAST ? 2:1);
  s.leaps++; s.sound = s.kites[s.index].red ? 'power' : 'whoosh';
  s.hint = 'Tap or press Space to dive straight down';
}
function pounce(s) {
  if (s.dive) return;
  s.vx = 0; s.vz = -850; s.sound = 'slice'; s.dive = true;
}
export function input(s,e) {
  if (s.over) return;
  if (e.type==='blur' || e.type==='cancel') {
    s.pointer = null; s.left = s.right = false;
  } else if (e.type==='key' || e.type==='release') {
    if (e.key==='arrowleft' || e.key==='a') s.left = e.type==='key';
    if (e.key==='arrowright' || e.key==='d') s.right = e.type==='key';
    if (e.key===' ' && e.type==='key') {
      s.pointer = null;
      if (s.flight) pounce(s); else leap(s);
    }
  } else if (s.flight) {
    if (e.type==='down') pounce(s);
  } else if (e.type==='down' || (s.pointer===e.id && (e.type==='up'||e.type==='move'))) {
    s.aim = clamp(e.x,17,383);
    s.pointer = e.id;
    if (e.type==='up') { s.pointer = null; leap(s); }
  }
}
function reset(s,next) {
  const k = s.kites[next], cx = center(k,s.t);
  if (next===s.index) {
    s.hp--; s.chain = 0; s.sound = 'hurt';
    s.msg = 'MISSED!'; s.ribbon = RED;
  } else {
    const perfect = Math.abs(s.x-cx)<18;
    s.chain = s.dive ? s.chain+1 : 0;
    if (s.chain>=3) s.star = true;
    s.msg = perfect ? 'PERFECT' : s.dive ? 'POUNCE' : 'LANDED';
    s.ribbon = perfect ? GOLD : MINT;
    s.score += (next-s.index)*120 + 40*s.chain + (perfect ? 90 : 0) + (s.dive ? 50 : 0);
    if (next-s.index===2) { s.special++; s.msg = 'DOUBLE!'; }
    s.index = next; s.sound = perfect ? 'combo' : 'bounce';
  }
  s.ripple = .56; s.flight = false; s.trail = []; s.dive = false;
  s.x = cx; s.z = k.z; s.aim = suggest(s);
  s.hint = k.red ? 'Red kite! Leap two at once' : info.hint;
  if (!s.hp || next===LAST) {
    s.won = next===LAST; s.over = true;
    if (s.won) s.score += Math.max(0,LAST+1-s.leaps)*300 + s.hp*200;
    s.stats = [['Kites',s.index],['Fish',s.fish],['Double leaps',s.special]];
  }
}
export function tick(s,dt) {
  if (s.over) return;
  s.ripple = Math.max(0,s.ripple-dt);
  const base = s.kites[s.index].z;
  s.cam += ((base + Math.max(0,s.z-base-315)*.55)-s.cam)*Math.min(1,dt*9);
  if (!s.flight) {
    s.x = center(s.kites[s.index],s.t);
    s.aim = clamp(s.aim+(+s.right - +s.left)*248*dt,17,383);
    return;
  }
  s.trail.unshift([s.x,s.z]);
  if (s.trail.length>16) s.trail.pop();
  const before = s.z;
  s.x += dt*s.vx;
  s.z += dt*(s.vz-.5*GRAVITY*dt);
  s.vz -= GRAVITY*dt;
  if (s.x<15 || s.x>385) { s.vx *= -1; s.x = clamp(s.x,15,385); }
  for (let i=Math.min(s.index+2,LAST);i>s.index;i--) {
    const k = s.kites[i], dx = Math.abs(center(k,s.t)-s.x);
    if (k.fish && dx<36 && Math.abs(s.z-k.z-43)<32) {
      k.fish = false; s.score += 100; s.fish++; s.sound = 'coin';
    }
    if (s.vz<0 && before>=k.z && s.z<=k.z && dx<=k.width) return reset(s,i);
  }
  if (s.z<base-84) reset(s,s.index);
}
export function bot(s) {
  if (s.flight) {
    const next = s.kites[s.goal];
    if (s.vz<0 && s.z>next.z+13 && Math.abs(s.x-center(next,s.t+.04))<20) input(s,{type:'key',key:' '});
  } else if (s.t>.27 && s.ripple<.21 && !s.over) {
    const skip = s.kites[s.index].red && s.index+2<=LAST ? 2 : 1;
    s.goal = s.index+skip;
    const x = center(s.kites[s.goal],s.t+flightTime(s,skip));
    input(s,{type:'down',id:1,x}); input(s,{type:'up',id:1,x});
  }
}

function festival(c,s,t) {
  sky(c,'#281754','#da6596');
  const mx = 262, my = 114+s.cam*.019;
  glow(c,mx,my,170,'#ffb874'); disc(c,mx,my,56,CREAM);
  for (let i=0;i<40;i++) {
    star(c, (i*573+33)%400, (i*77+s.cam*.03)%359, i%3+1,CREAM+'aa',4);
  }
  for (let k=0;k<3;k++) {
    const y = 236+k*78 + s.cam*.041;
    for (let i=-1;i<8;i++) {
      const x = i*97 + k*34 - 115;
      const h = y + 41*Math.sin(i*3.68+k);
      c.fillStyle = ['#663c73','#522d62','#3b2352'][k];
      c.fillRect(x,h,104,610-h);
      if (i%2===0) {
        line(c,x+50,h-119,x+50,h,INK,3);
        for (let tier=0;tier<3;tier++) {
          const a = h-tier*30, w = 54-tier*8;
          box(c,x+50-w/2,a-30,w,47,1,'#3b2047');
          for (let j=0;j<4;j++) box(c,x+53-w/2+j*w/4,a-19,5,11,0,'#ffb27c');
          path(c,[[x+50-w,a-19],[x+50,a-55],[x+50+w,a-19],[x+50,a-23]],'#201837','#fe9d89',1);
          path(c,[[x+50-w,a-19],[x+50,a-24],[x+50+w,a-19]],null,GOLD,2);
        }
      }
    }
  }
  for (let i=0;i<12;i++) {
    const x = (i*113+16)%410, y = (i*97+s.cam*.36-t*21+900)%620;
    glow(c,x,y,24,'#ff7954'); box(c,x-6,y-9,12,16,4,'#ff7364');
    line(c,x,y-9,x,y+5,'#ffd487',3); line(c,x-5,y+7,x+5,y+7,INK,3);
  }
  for (let i=0;i<28;i++) {
    const x = (i*291+t*16)%400, y = (i*77+t*27+s.cam*.8)%600;
    c.save(); c.translate(x,y); c.rotate(t+i); c.fillStyle='#ffc4d1af';
    c.beginPath(); c.ellipse(0,0,4,1.8,0,0,6.3); c.fill(); c.restore();
  }
}
function kite(c,x,y,k,i,t) {
  const w = k.width;
  c.save(); c.translate(x,y);
  const face = k.red ? '#ff6779' : '#b9f7f8';
  for (let side of [-1,1]) {
    const points = Array.from({length:13},(_,j)=>[side*(w*.69+6*Math.sin(.7*j-t*3)),17+j*4]);
    path(c,points,null,INK,6);
    path(c,points,null,k.red ? GOLD : RED,3);
  }
  path(c,[[-w,0],[w,0],[0,40]],face,INK,3);
  path(c,[[-w,0],[0,30],[w,0],[0,15]],k.red ? '#c83467' : '#2986ad');
  box(c,-w-2,-3,2*w+4,6,3,CREAM,INK,1.5);
  disc(c,0,19,14,INK,GOLD,2);
  text(c,i===LAST ? 'M' : String(i),0,19,13,CREAM);
  if (k.red) for (let d of [-20,20]) path(c,[[d-5,12],[d,8],[d+5,12]],null,INK,2);
  if (k.fish && i) {
    c.translate(0,-42+Math.cos(t*4+i)*3);
    glow(c,0,0,27,'#ffcc4b');
    path(c,[[-18,-7],[-7,-1],[-18,8]],GOLD,INK,2);
    c.beginPath(); c.ellipse(1,0,12,7,0,0,6.3); c.fillStyle = GOLD; c.fill(); c.stroke();
    disc(c,7,-1,2,INK);
  }
  c.restore();
}
let sprite;
function rider(c,x,y,s,t) {
  if (typeof Image !== 'undefined' && !sprite) {
    sprite = new Image();
    sprite.src = new URL('./jump.webp', import.meta.url).href;
  }
  c.save(); c.translate(x,y);
  c.scale((s.flight ? s.vx : s.aim-s.x)<0 ? -1:1,1);
  const i = !s.flight ? 0 : clamp(Math.floor(11-s.vz/77),1,24);
  const foot = i===0 || i>=23 ? 456 : 516;
  if (sprite?.complete && sprite.naturalWidth) {
    c.drawImage(sprite,602*(i%6),524*Math.floor(i/6),602,524,-58,-foot*.184+Math.sin(t*6)*1.7,111,96);
  } else {
    disc(c,0,-24,22,CREAM,INK,3);
    for (let d of [-1,1]) {
      path(c,[[d*6,-39],[d*19,-53],[d*20,-30]],CREAM,INK,3);
      disc(c,d*8,-24,3,INK);
    }
  }
  c.restore();
}
export function draw(c,s,reduced) {
  const t = reduced ? 0:s.t;
  const y = z => 464+s.cam-z;
  festival(c,s,t);
  for (let i=Math.max(0,s.index-1);i<=Math.min(LAST,s.index+3);i++) {
    const k=s.kites[i];
    kite(c,center(k,s.t),y(k.z),k,i,t);
  }
  if (!s.flight) {
    const time = flightTime(s,s.kites[s.index].red&&s.index+2<=LAST ? 2:1);
    for (let j=1;j<=24;j++) {
      const x = s.x+(s.aim-s.x)*j/24, dt = time*j/24;
      const cy = y(s.z+jump(s)*dt-.5*GRAVITY*dt*dt);
      disc(c,x,cy,j===24 ? 9:3,CREAM,INK,1);
    }
  } else if (!reduced) {
    s.trail.forEach(([x,z],i)=>disc(c,x,y(z)-26,10-i*.56,i%2 ? GOLD+'aa':RED+'99'));
  }
  rider(c,s.x,y(s.z),s,t);
  if (s.ripple>0) {
    const h = y(s.kites[s.index].z);
    if (!reduced) disc(c,s.x,h,100*(.56-s.ripple),null,s.ribbon,3);
    box(c,145,73,110,28,14,INK); text(c,s.msg,200,87,15,s.ribbon);
  }
  box(c,12,12,376,48,16,INK+'f2');
  text(c,'KITE   '+s.index+' / 18',27,36,15,CREAM,'left');
  text(c,'FISH   '+s.fish,205,36,15,GOLD);
  for(let i=0;i<3;i++) star(c,302+i*30,36,12,i<s.hp ? RED:'#544159',5);
  box(c,39,536,322,49,20,INK,GOLD,1.5);
  text(c,s.flight ? s.dive ? 'POUNCING!' : 'TAP NOW TO POUNCE' : s.kites[s.index].red ?
    'SUPER LEAP    /    SKIP ONE' : 'AIM   +   RELEASE TO LEAP',200,560,16,CREAM);
}
