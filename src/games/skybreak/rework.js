// The camera looks down a vertical shaft. Each shutter is a ring of
// truncated 3D prisms with one sector cut out. Our only rail is the orbit.
import { box, clamp, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

const IVORY = '#fff4ce', WHITE = '#f5ffff', GOLD = '#ffdb6f', MINT = '#51ffca', PINK = '#ff5578', INK = '#0a1232';
const TAU = 2 * Math.PI, COUNT = 30;
const ZONES = ['STRATOSPHERE','AFTERGLOW','THE CITADEL'];
const delta = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const info = {
  title:'Fall Through Heaven', genre:'3D freefall', line:'Dive through the spinning sky city', tags:['action','arcade','3d'],
  hint:'Steer your glider into the green openings', goal:'Hit four gold cores in one dive',
  steps:[
    ['Aim around the dial','Tap where you want to orbit. Keep the glider in the green opening when the shutter reaches the white ring.'],
    ['Ride the spin','The next shutters rotate faster. Hit a gold core for extra points and one flash cell. Three cells fill the phase drive.'],
    ['Slip through','Phase to pass the next wall unharmed. It resets your chain. Survive 30 shutters with at least one wing left.']
  ],
  keys:[['Left / Right','Orbit'],['Space','Phase through next shutter']],
  touch:[['Tap or drag','Orbit to that angle'],['Phase','Skip next shutter']],
  win:'one more floor and we would have needed a basement.', lose:'the city would like its skylight back.',
  bg:'#070d27',accent:MINT
};
export function create(seed) {
  const s = {seed, t:0, score:0, hp:4, fuel:2, a:Math.PI/2, dest:null, left:false, right:false,
    done:0, d:0, speed:0, chain:0, best:0, cores:0, phase:false, ready:false, trail:[], gates:[], flash:0};
  let angle = s.a + (roll(s)<.5 ? -.88 : .88);
  for (let i = 0; i < COUNT; i++) {
    if (i > 0) angle += (.48 + roll(s)*(1.35+i*.03))*(roll(s)<.5 ? 1 : -1);
    const spin = i < 2 ? 0 : (.18 + roll(s)*(.3+i*.032)) * (roll(s)<.5 ? 1 : -1);
    s.gates.push({angle, spin, gap:.76-.012*i});
  }
  return s;
}
export function input(s,e) {
  if (s.over) return;
  if (e.type === 'blur') { s.left = s.right = false; s.pointer = null; return; }
  if ((e.type === 'key' && e.key === ' ') || (e.type === 'down' && e.y > 511 && e.x >= 200)) {
    if (!s.phase && s.fuel >= 3) { s.phase = true; s.fuel = 0; s.sound = 'power'; }
    else if (!s.phase) { s.toast = 'Hit the gold core for charge'; s.sound = 'error'; }
    return;
  }
  if (e.type === 'up' || e.type === 'cancel') {
    if (e.id === s.pointer) s.pointer = null;
    return;
  }
  if (e.type === 'key' || e.type === 'release') {
    const side = ['arrowleft','a'].includes(e.key) ? 'left' : ['arrowright','d'].includes(e.key) ? 'right' : '';
    if (side) {
      s[side] = e.type === 'key'; s.dest = null; s.ready = true;
    }
  }
  if (e.type === 'down') s.pointer = e.id;
  if (e.type === 'down' || (e.type === 'move' && e.id === s.pointer)) {
    if (Math.hypot(e.x-200,e.y-290)<19) return;
    s.dest = Math.atan2(e.y-290,e.x-200); s.ready = true;
  }
}
function cross(s,g) {
  const error = Math.abs(delta(s.a,g.angle));
  const perfect = error < .155;
  s.flash = .46;
  if (s.phase || error > g.gap) {
    s.chain = 0;
    if (s.phase) { s.sound = 'whoosh'; s.message = 'PHASE'; s.ink = MINT; s.score += 60; }
    else { s.hp--; s.sound = 'hurt'; s.message = 'WING LOST'; s.ink = PINK; }
    s.phase = false;
  } else {
    s.chain++; s.best = Math.max(s.best,s.chain);
    if (perfect) {
      s.cores++;
      s.fuel = Math.min(3,s.fuel+1);
      if (s.cores >= 4) s.star = true;
    }
    const award = 100 + (perfect ? 200 : 0) + Math.min(10,s.chain)*30;
    s.score += award; s.sound = perfect ? 'coin' : 'bounce';
    s.pitch = 1 + Math.min(12,s.chain)*.05;
    s.message = (perfect ? 'CORE +' : '+') + award;
    s.ink = perfect ? GOLD : MINT;
  }
  s.done++;
  if (s.hp <= 0 || s.done === COUNT) {
    s.over = true; s.won = s.hp > 0;
    if (s.won) s.score += s.hp * 500;
    s.stats = [['Shutters',s.done],['Gold cores',s.cores],['Best chain',s.best]];
  }
}
export function tick(s,dt) {
  if (s.over || !s.ready) return;
  s.flash = Math.max(0,s.flash-dt);
  s.speed = s.done === 0 ? .56 : .71 + .024*s.done;
  const turn = 5.45*dt;
  s.a += s.dest === null ? (Number(s.right) - Number(s.left))*turn : clamp(delta(s.dest,s.a),-turn,turn);
  s.trail.unshift(s.a);
  if (s.trail.length>14) s.trail.pop();
  s.d += s.speed*dt;
  for (const g of s.gates) g.angle += g.spin*dt;
  if (s.d >= 1) { s.d--; cross(s,s.gates[s.done]); }
}
export function bot(s) {
  if (s.over || s.t < .18) return;
  const g = s.gates[s.done], a = g.angle + .22*Math.sin(s.t*3);
  input(s,{type:'down',x:200+140*Math.cos(a),y:290+140*Math.sin(a),id:1});
}
const vec = (a,r) => [Math.cos(a)*r,Math.sin(a)*r];
function arc(c,r,a,b,color,width) {
  c.beginPath(); c.arc(0,0,r,a,b);
  c.lineWidth = width; c.lineCap = 'butt'; c.strokeStyle = color; c.stroke();
}
function shutter(c,gate,z,next,t) {
  const {angle:a,gap} = gate;
  const scale = 1/(1+z*1.26);
  c.save(); c.scale(scale,scale);
  c.globalAlpha = next ? 1 : Math.max(.15, .65-.13*z);
  const r = 136;
  const near = r + 35, far = r - 34;
  const sweep = (TAU-2*gap)/20;
  const base = a+gap;
  for (let i=0; i<20; i++) {
    const u = base+sweep*i+.007, v = u+sweep-.014;
    // Extrude the inner wall into the shaft.
    path(c,[vec(u,far),vec(u,far-11),vec(v,far-11),vec(v,far)],'#142344','#1c3660');
    path(c,[vec(u,near),vec(v,near),vec(v,far),vec(u,far)],i%2 ? '#412048':'#302048','#ec547b',1.4);
    path(c,[vec(u,near-3),vec(u,far+3),vec(v,far+3)],'#ae3a6288');
    line(c,...vec(u,near-5),...vec(v,near-5),'#ff96a5',2);
    line(c,...vec(u,far+1),...vec(v,far+1),PINK,3);
    c.save(); c.rotate((u+v)/2);
    path(c,[[r+7,-8],[r-4,0],[r+7,8]],null,'#ff7698',3); c.restore();
  }
  for (const sign of [-1,1]) {
    const u = a+sign*gap;
    line(c,...vec(u,far-4),...vec(u,near+6),MINT,6);
    disc(c,...vec(u,near+6),6,WHITE,MINT,2);
  }
  arc(c,r,a-gap,a+gap,MINT+'33',69);
  arc(c,near,a-gap,a+gap,MINT,3);
  arc(c,far,a-gap,a+gap,MINT,3);
  const [cx,cy] = vec(a,r);
  glow(c,cx,cy,34,'#ffa533');
  disc(c,cx,cy,14,INK,GOLD,2);
  star(c,cx,cy,11,GOLD,4,t*1.5);
  if (next) {
    const arrow = a+gate.spin*.28;
    line(c,...vec(arrow,far-13),...vec(a,far-13),MINT,3);
    disc(c,...vec(arrow,far-13),4,WHITE);
  }
  c.restore();
}
function city(c,s,zone,reduced) {
  const hi = ['#165096','#843e89','#0e2343'][zone], low = ['#4eb8df','#ed866f','#311749'][zone];
  sky(c,hi,low);
  const t = reduced ? 0 : s.t;
  c.save(); c.translate(200,290); c.rotate(t*.024);
  glow(c,0,0,210,zone===2 ? '#60ddf4' : '#fff4cd');
  // Moving roof planes on four rings with shared perspective vanishing point.
  for (let layer=3; layer>=0; layer--) {
    const z = layer + (reduced ? .8 : 1-s.d);
    const f = 365/(1+z*.84);
    for (let i=0; i<18; i++) {
      const a = i*TAU/18 + (reduced ? layer : layer+s.done)*.16;
      const b = a+.08+(i*17%5)*.028;
      const h = f*(.73 + .45*Math.abs(Math.sin(i*3.96+1.5)));
      const w = h*1.19;
      path(c,[vec(a,h),vec(a,h*.57),vec(b,h*.57),vec(b,h)],'#172e5988');
      path(c,[vec(b,h),vec(b,h*.57),vec(b+.08,w*.57),vec(b+.08,w)],'#192646');
      path(c,[vec(a,h),vec(b,h),vec(b+.08,w),vec(a+.08,w)],'#234575','#6fa5e1',1);
      if (z<2) {
        for (let k=1;k<=5;k++) line(c,...vec(a+.02,h*(1-.07*k)),...vec(b-.02,h*(1-.07*k)),k%2 ? '#ffffff55' : '#62ecfc',1.3);
        line(c,...vec(a,h),...vec(a,.57*h),'#9ba7f6',1);
      }
    }
  }
  for (let i=0;i<48;i++) {
    const a = i*1.923, r = 30 + ((t*(85+i%12)+i*53)%330);
    line(c,...vec(a,r),...vec(a,r+r*.1),'#ffffff55',1);
  }
  c.restore();
}
function plane(c,s,reduced) {
  c.save();
  if (!reduced) s.trail.forEach((a,i)=>{
    disc(c,...vec(a,137+i*3),8-i*.48,'#59edff66');
  });
  c.rotate(s.a); c.translate(136,0); c.rotate(-Math.PI/2);
  if (s.phase) disc(c,0,0,37,'#5ae3ff36',WHITE,2);
  glow(c,0,20,27,'#62e8ff');
  for (const side of [-1,1]) {
    c.save(); c.scale(side,1);
    path(c,[[3,-12],[38,17],[35,23],[4,12]],'#ffb735',INK,2);
    path(c,[[3,-11],[27,14],[8,8]],IVORY);
    path(c,[[18,6],[22,17],[14,13]],'#e65a3a');
    line(c,10,14,10,reduced ? 24 : 28+Math.sin(35*s.t)*4,MINT,4);
    c.restore();
  }
  path(c,[[0,-28],[10,4],[6,18],[-6,18],[-10,4]],WHITE,INK,2.4);
  disc(c,0,-1,7,'#164279',INK,2);
  disc(c,-2,-4,3,MINT);
  c.restore();
}
export function draw(c,s,reduced) {
  const zone = Math.min(2,Math.floor(s.done/10));
  city(c,s,zone,reduced);
  c.save(); c.translate(200,290);
  for (let i=Math.min(s.done+3,COUNT-1);i>=s.done;i--) shutter(c,s.gates[i],i-s.done+1-s.d,i===s.done,reduced ? 0:s.t);
  c.setLineDash([3,5]); arc(c,136,0,TAU,WHITE,1.6); c.setLineDash([]);
  const gate = s.gates[s.done];
  if (gate) {
    arc(c,136,gate.angle-gate.gap,gate.angle+gate.gap,INK,9);
    arc(c,136,gate.angle-gate.gap,gate.angle+gate.gap,MINT,5);
    line(c,...vec(gate.angle,138),...vec(gate.angle,163),GOLD,2);
    star(c,...vec(gate.angle,164),11,GOLD,4);
  }
  plane(c,s,reduced);
  disc(c,0,0,31,INK,'#607bcf',2);
  text(c,String(COUNT-s.done),0,-5,21,WHITE);
  text(c,'LEFT',0,13,11,MINT);
  c.restore();
  box(c,12,12,376,57,13,INK+'f4');
  text(c,ZONES[zone],28,32,16,WHITE,'left');
  box(c,28,48,217,6,3,'#2f4168');
  box(c,28,48,217*(s.done+s.d)/COUNT,6,3,MINT);
  for (let i=0;i<4;i++) {
    const x = 274+i*27;
    path(c,[[x-6,30],[x+10,30],[x+5,44],[x-10,51]],i<s.hp ? PINK : '#46354d');
  }
  if (s.flash>0 || !s.ready) {
    box(c,76,451,248,35,16,INK);
    text(c,s.ready?s.message:'Tap the gold star to dive',200,469,16,s.ready?s.ink:GOLD);
  }
  box(c,12,515,376,72,15,INK);
  text(c,'CHAIN  '+s.chain+'x',30,539,17,WHITE,'left');
  text(c,'CORES  '+s.cores,30,565,14,GOLD,'left');
  const ready = s.fuel>=3 || s.phase;
  box(c,194,523,185,56,10,ready ? MINT : '#243155');
  text(c,s.phase ? 'PHASING' : ready ? 'PHASE  >>' : 'PHASE   '+s.fuel+'/3',286,545,17,ready ? INK : WHITE);
  for (let i=0;i<3;i++) box(c,218+i*48,562,39,5,2,s.phase ? INK : i<s.fuel ? GOLD : '#535799');
}
