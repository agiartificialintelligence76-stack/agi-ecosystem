import { preview, radius } from './whiplash.js';
import { fitCanvas } from '../kit/canvas.js';
import { REDUCED, DEMO } from '../kit/env.js';
import { cast } from '../kit/cast.js';
import { R, GOLD as BONUS_RADIUS, DOCK, HZ, position, aim, stop, relayCenter, atRelay } from './rules.js';

const TAU = 2 * Math.PI;
const post = cast('skyhook');
const MINT = '#53ffcd', GOLD = '#ffcf4c', INK = '#10152e', PAPER = '#fff9de';
const planets = [
  ['#ffeb9d', '#ff8873', '#c33a6e', '#763a92'],
  ['#b5ffe1', '#46ccdc', '#2681cf', '#3237a5'],
  ['#e6d5ff', '#c097ff', '#8d53d8', '#55349e'],
  ['#ffef9e', '#ffb543', '#ed654f', '#a62d68'],
  ['#daffd5', '#78e1b9', '#1b99a2', '#265587'],
];

function ellipse(c, x, y, rx, ry, fill, line, width = 2) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.lineWidth = width; c.strokeStyle = line; c.stroke(); }
}

function shape(c, fill, ...xy) {
  c.beginPath();
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function star(c, x, y, r, fill) {
  shape(c, fill, x, y - r, x + r * .23, y - r * .2, x + r * .78, y,
    x + r * .23, y + r * .2, x, y + r, x - r * .23, y + r * .2, x - r * .78, y, x - r * .23, y - r * .2);
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// Paint the sky once per resize. The pink clouds are star nurseries behind
// the cool blue limb of the planet below the postal route.
function background(c, w, h) {
  const k = Math.max(w, h);
  c.fillStyle = '#090e29';
  c.fillRect(0, 0, w, h);
  glow(c, w * .63, h * .54, k * .65, '#1a527bb5');
  glow(c, w * .14, h * .8, k * .56, '#752d7a80');
  glow(c, w * .84, h * .22, k * .38, '#48399099');
  let seed = 1652;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 540; i++) {
    const x = rand() * w, y = rand() * h;
    if (i % 27 === 0) star(c, x, y, 2 + rand() * 4, i % 2 ? '#ffc8ab' : '#a6edff');
    else {
      c.fillStyle = i % 4 === 0 ? '#f0ffffbd' : '#cfeaff61';
      c.fillRect(x, y, 1.3, 1.3);
    }
  }
  c.save();
  c.translate(w * .7, h * .93);
  c.rotate(-.1);
  for (const [y, color] of [[-20, '#499fec13'], [-11, '#8affff24'], [-6, '#53e6fd59'],
    [-3, '#a5ffff'], [0, '#30b9e2'], [4, '#3173ba'], [11, '#23428a'], [20, '#182762'], [36, '#11193e']]) {
    ellipse(c, 0, y + k * 1.52, k * 1.52, k * 1.52, color);
  }
  c.restore();
}

function planet(c, p) {
  const [light, main, dark, deep] = planets[p.kind];
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.radius / 50, p.radius / 50);
  c.rotate(Math.sin(p.phase) * .58);
  glow(c, 0, 0, 82, main + '6a');
  if (post.draw(c, 6 + p.kind, 0, 0, 104)) {
    c.restore();
    return;
  }
  ellipse(c, 0, 0, 50, 50, main, light, 1.5);
  c.save();
  c.clip();
  ellipse(c, 0, -51, 76, 33, light + 'b2');
  for (let i = 0; i < 11; i++) {
    const y = (i * 13) % 81 - 40;
    const x = Math.sin(i * 11 + p.phase) * 48;
    c.fillStyle = i % 2 ? dark + '70' : light + 'a0';
    c.beginPath();
    c.roundRect(x - 28, y, 42 + (i % 3) * 12, 4 + (i % 4) * 2, 6);
    c.fill();
  }
  const shade = c.createRadialGradient(-13, -19, 11, -12, -18, 72);
  shade.addColorStop(0, '#ffffff00');
  shade.addColorStop(.55, dark + '40');
  shade.addColorStop(.56, deep + '90');
  shade.addColorStop(.92, INK + 'bb');
  shade.addColorStop(1, main);
  c.fillStyle = shade;
  c.fillRect(-51, -51, 102, 102);
  c.restore();
  c.beginPath();
  c.arc(0, 0, 47, -2.53, -1.7);
  c.strokeStyle = '#ffffffae'; c.lineWidth = 3; c.stroke();
  if (p.kind % 2 === 0) {
    c.beginPath();
    c.ellipse(0, 0, 69, 12, 0, -.64, Math.PI + .64);
    c.strokeStyle = light; c.lineWidth = 4; c.stroke();
    ellipse(c, 61, 8, 5, 5, '#fff5ca');
  }
  c.restore();
}

// Raised city skylines and revolving docks give each stop a silhouette.
function station(c, p, t) {
  c.save();
  c.translate(p.x,p.y);
  c.rotate(p.phase + t*.025*p.spin);
  const accent = planets[p.kind][0];
  for (let i=0;i<21;i++) {
    c.rotate(TAU/21);
    if ((i+p.kind)%5<2) continue;
    const h = 7 + ((i*41+p.id*7)%14);
    c.fillStyle = '#182142';
    c.fillRect(-5,-p.radius-h,10,h+5);
    c.fillStyle = planets[p.kind][2];
    c.fillRect(-5,-p.radius-h,4,h);
    c.fillStyle = accent;
    for (let j=0;j<h/6;j++) c.fillRect(-2,-p.radius-h+2+5*j,5,2);
    if (i%3===0) {
      c.fillRect(0,-p.radius-h-6,1,7);
      ellipse(c,0,-p.radius-h-6,1.8,1.8,'#ff87a3');
    }
  }
  c.rotate(t*.26*p.spin);
  ellipse(c,0,0,81,81,null,accent+'47',.8);
  c.translate(81,0);
  if (post.draw(c, 5, 0, 0, 30)) {
    c.restore();
    return;
  }
  c.fillStyle = '#a7c9ff';
  c.fillRect(-2,-13,4,26);
  for (const y of [-10,5]) {
    c.fillStyle = '#5186cc';
    c.fillRect(-5,y,10,6);
    c.fillStyle = '#d3edff';
    c.fillRect(-3,y,2,6);
  }
  ellipse(c,0,0,4,4,PAPER);
  c.restore();
}

function relayGate(c,s,path,t) {
  const d = path.length * relayCenter(s);
  const active = atRelay(s);
  const tint = path.boost ? '#fff576' : path.boost === false ? '#8c7397' : '#ff60bb';
  c.save();
  c.translate(path.x+d*path.vx,path.y+d*path.vy);
  c.rotate(Math.atan2(path.vy,path.vx));
  c.globalAlpha = active || s.flight ? 1 : .8;
  glow(c,0,0,64, tint+'72');
  for (const side of [-1,1]) {
    c.save();
    c.scale(1,side);
    const y = active ? 41 : 34;
    shape(c, INK, -22,y+4,-14,y-10,14,y-10,22,y+4,0,y+10);
    shape(c, tint, -19,y+3,-12,y-7,12,y-7,19,y+3,0,y+7);
    shape(c, PAPER, -7,y-3,7,y-3,0,y+3);
    c.restore();
  }
  ellipse(c,0,0,14,32, tint+'30',tint,4);
  ellipse(c,0,0,11,31,null,PAPER,1.3);
  for(let j=0;j<8;j++) {
    const a = j*TAU/8+t*3;
    star(c,Math.cos(a)*15,Math.sin(a)*31,3.5,PAPER);
  }
  if (active) ellipse(c,0,0,44,44,null,'#fffacd',3);
  c.restore();
}

function parcel(c, x, y, t) {
  c.save();
  c.translate(x, y);
  c.rotate(.14 * Math.sin(3 * t) - .15);
  glow(c, 0, 0, 46, '#ffdf6590');
  ellipse(c, 0, 0, BONUS_RADIUS, BONUS_RADIUS, '#362143dd', GOLD, 2);
  if (post.draw(c, 3, 0, 0, 37)) {
    star(c, 16, -14, 7 + 1.2 * Math.sin(t * 5), PAPER);
    c.restore();
    return;
  }
  ellipse(c, -5, -10, 5, 4, null, PAPER, 2);
  ellipse(c, 5, -10, 5, 4, null, PAPER, 2);
  c.fillStyle = '#ff953d'; c.fillRect(-12, -6, 24, 19);
  c.fillStyle = GOLD; c.fillRect(-14, -8, 28, 7);
  c.fillStyle = PAPER; c.fillRect(-3, -8, 6, 21);
  star(c, 16, -14, 7 + 1.2 * Math.sin(t * 5), PAPER);
  c.restore();
}

function courier(c, t, pose = 0) {
  // Keep the visor over the route point during the wind-up and handoff.
  // The scarf, satchel and boots stream out behind it in the fast pose.
  if (post.draw(c, pose, pose === 1 ? -15 : -9, 1, pose === 1 ? 86 : 75)) return;
  // A tiny pressure suit, long signal scarf, two ears and a glass visor.
  c.save();
  const tail = Math.sin(t * 10) * 3;
  shape(c, '#ff5060', -9, 4, -25, 4, -41, tail, -53, tail + 3, -45, tail + 7,
    -54, tail + 11, -40, tail + 9, -29, 14, -9, 12);
  shape(c, '#ffbd5f', -13, 5, -25, 6, -41, tail + 2, -30, 10, -14, 9);
  ellipse(c, -18, 19, 7, 5, '#8fb1e5', INK);
  ellipse(c, -3, 20, 7, 5, PAPER, INK);
  ellipse(c, -12, 13, 15, 9, '#8bb5df', INK);
  ellipse(c, -7, 12, 10, 8, PAPER);
  ellipse(c, -5, 11, 14, 4, '#ff5665', INK, 1);
  ellipse(c, 11, 13, 7, 5, PAPER, INK, 1.5);
  ellipse(c, 0, -3, 23, 20, '#a9dcfa', INK);
  for (const sign of [-1, 1]) {
    c.save(); c.scale(sign, 1);
    shape(c, INK, 18, -9, 17, -30, 1, -18);
    shape(c, PAPER, 16, -10, 15, -26, 2, -16);
    shape(c, '#ff897f', 14, -16, 14, -22, 8, -17);
    c.restore();
  }
  ellipse(c, 1, -5, 21, 17, PAPER);
  ellipse(c, 4, -4, 17, 13, '#4976ab');
  ellipse(c, 4, -3, 16, 12, '#142341');
  ellipse(c, -21, 0, 4, 7, '#fd794f', INK, 1);
  ellipse(c, -21, -1, 2, 4, GOLD);
  const open = t % 4 > 3.85 ? .7 : 4;
  for (const x of [-1, 12]) ellipse(c, x, -3, 1.7, open, MINT);
  c.beginPath(); c.moveTo(3, 1); c.quadraticCurveTo(5, 4, 7, 1);
  c.strokeStyle = '#ffad91'; c.lineWidth = 1.2; c.stroke();
  ellipse(c, -6, -10, 3, 1.6, '#a0eaff95');
  c.restore();
}

function arc(c, p, a, color, width, radius = R) {
  c.beginPath();
  c.arc(p.x, p.y, radius, a.from, a.to, p.spin < 0);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function title(c, w, h, t) {
  const tall = h >= w;
  const size = tall ? Math.min(w * .95, h * .53) : Math.min(w * .47, h * .77);
  c.save();
  c.translate(w * (tall ? .5 : .735), h * (tall ? .225 : .49));
  c.scale(size / 280, size / 280);
  c.rotate(-.28);
  glow(c, 0, 0, 165, '#42e5fe65');
  ellipse(c, 0, 0, 141, 77, null, '#8bdff270', 1);
  ellipse(c, 0, 0, 153, 89, null, '#8bdff24a', 1);
  planet(c, { x: -42, y: 6, kind: 0, radius: 64, phase: 0 });
  planet(c, { x: 83, y: 58, kind: 1, radius: 24, phase: 2 });
  parcel(c, 126, -36 + 4 * Math.sin(2 * t), t);
  c.translate(32, 3 + Math.sin(t * 2.3) * 5);
  c.scale(2.35, 2.35);
  courier(c, t);
  c.restore();
}

export function createRenderer(canvas, field) {
  const view = fitCanvas(canvas, { maxDpr: 2, alpha: false });
  const sky = document.createElement('canvas');
  let box;
  const measure = () => { box = field.getBoundingClientRect(); };
  new ResizeObserver(measure).observe(field);
  measure();

  return function render(s, time, event) {
    const c = view.begin(false), { w, h, dpr } = view;
    const t = REDUCED ? 0 : time;
    if (sky.width !== canvas.width || sky.height !== canvas.height) {
      sky.width = canvas.width;
      sky.height = canvas.height;
      const b = sky.getContext('2d');
      b.scale(dpr, dpr);
      background(b, w, h);
    }
    c.drawImage(sky, 0, 0, w, h);
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 7; i++) {
      const x = ((i * .397 + .18 + t * .025) % 1) * w;
      const y = ((i * .71 + .65) % 1) * h - (x - w * .5) * .21;
      star(c, x, y, 5 + 2 * Math.sin(t * 2 + i), i % 2 ? '#9adfff' : '#ffe599');
    }
    if (!s) return title(c, w, h, t);
    if (s.express) return express(c,s,box,t,event);

    const tall = box.height > box.width;
    const angle = tall ? -Math.PI / 2 : 0;
    let height = Math.max(309, 249 + Math.abs(s.goal.y - s.anchor.y));
    const { anchor, goal } = s;
    let cx = (anchor.x + goal.x) / 2, cy = (anchor.y + goal.y) / 2;
    const age = event ? (s.time - event.at) / HZ : Infinity;
    if (s.phase === 'dock' && event?.hit && !REDUCED) {
      const prev = stop(s.seed, s.delivered - 1);
      const u = s.elapsed / DOCK;
      const k = 1 - u * u * (3 - 2 * u);
      cx += (prev.x - goal.x) / 2 * k;
      cy += (prev.y - goal.y) / 2 * k;
      height += (Math.max(309, 249 + Math.abs(prev.y - anchor.y)) - height) * k;
    }
    const scale = tall ? Math.min(box.height / 575, box.width / height)
      : Math.min(box.width / (DEMO ? 550 : 575), box.height / height);
    c.save();
    c.translate(box.left + box.width / 2, box.top + box.height / 2);
    c.scale(scale, scale);
    c.rotate(angle);
    c.translate(-cx, -cy);
    if (s.phase === 'dock' && event?.hit && !REDUCED) planet(c, stop(s.seed, s.delivered - 1));

    const p = position(s), shot = s.flight || aim(s);
    const color = shot.perfect ? GOLD : shot.hit ? MINT : '#a0c9ff';
    station(c,anchor,t);
    station(c,goal,t);
    planet(c, anchor);
    planet(c, goal);
    ellipse(c, anchor.x, anchor.y, R, R, null, '#b3e4ff9e', 2);
    c.setLineDash([6, 8]);
    c.lineDashOffset = -t * 14;
    ellipse(c, goal.x, goal.y, R, R, '#53ffcd0e', shot.hit ? color : '#79ffe0ad', shot.hit ? 4 : 2);
    c.setLineDash([]);
    arc(c, anchor, s.arc, '#42ffbf3d', 24);
    arc(c, anchor, s.arc, MINT, 10);
    arc(c, anchor, s.gold, '#7a4e18', 14);
    arc(c, anchor, s.gold, GOLD, 11);

    // The aiming line is the actual tangent, extended through the parcel.
    if (s.phase !== 'dock') {
      const end = shot.hit ? Math.hypot(goal.x - shot.x, goal.y - shot.y) : 117;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(shot.x + end * shot.vx, shot.y + end * shot.vy);
      c.strokeStyle = color;
      c.setLineDash([2, 9]); c.lineDashOffset = -t * 22;
      c.lineWidth = shot.hit ? 4 : 2; c.stroke();
      c.setLineDash([]);
    }
    if (s.phase !== 'dock' && (shot.hit || !s.flight)) {
      relayGate(c,s,shot.hit ? shot : aim(s,s.gold.center),t);
    }
    if (!s.flight) {
      c.beginPath(); c.moveTo(anchor.x, anchor.y); c.lineTo(p.x, p.y);
      c.strokeStyle = '#ffdb9d'; c.lineWidth = 2.2; c.stroke();
      ellipse(c, anchor.x, anchor.y, 7, 7, INK, '#ffe5a8');
      ellipse(c, anchor.x, anchor.y, 3, 3, GOLD);
      for (let i = 0; i < 2; i++) {
        c.save();
        c.translate(anchor.x, anchor.y);
        c.rotate(s.angle + anchor.spin * (.48 + .14 * i));
        c.translate(R, 0);
        c.scale(1, anchor.spin);
        shape(c, PAPER, 0, 6, -6, -4, 0, -1, 6, -4);
        c.restore();
      }
    } else if (!REDUCED) {
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.vy, p.vx));
      if (shot.boost) {
        glow(c,0,0,67,'#ff60bbb5');
        for(let i=0;i<22;i++) {
          const dx = (t*370 + i*17)%125;
          star(c,-dx,Math.sin(i*54)*dx*.32,6-dx*.04,i%2 ? '#ff8ce0' : GOLD);
        }
      }
      shape(c, '#ff765ec0', -10, 11, -93, 0, -10, -11);
      shape(c, '#ffe89a', -11, 6, -62, 0, -11, -6);
      c.restore();
    }
    c.save(); c.translate(s.parcel.x, s.parcel.y); c.rotate(-angle);
    parcel(c, 0, 0, t); c.restore();
    c.save(); c.translate(p.x, p.y); c.rotate(-angle);
    const dx = tall ? p.vy : p.vx, dy = tall ? -p.vx : p.vy;
    c.rotate(dy * .33 * (dx < 0 ? -1 : 1));
    c.scale(dx < 0 ? -.92 : .92, .92);
    courier(c, t);
    c.restore();

    // The helmet can cover the stripe. Keep a second sight just inside
    // the orbit so the precise release window remains visible.
    if (s.phase === 'swing' && shot.hit) {
      const r = R - 33;
      arc(c, anchor, s.arc, INK, 9, r);
      arc(c, anchor, s.arc, MINT, 5, r);
      arc(c, anchor, s.gold, GOLD, 6, r);
      ellipse(c, anchor.x + r * Math.cos(s.angle), anchor.y + r * Math.sin(s.angle), 4, 4, PAPER, INK, 1.8);
    }

    if (age < .83) {
      c.save();
      c.translate(event.hit ? anchor.x : goal.x, event.hit ? anchor.y : goal.y);
      c.rotate(-angle);
      c.globalAlpha = Math.min(1, (.83 - age) * 4);
      const ink = event.perfect ? GOLD : event.hit ? MINT : '#ff9398';
      if (!REDUCED && event.hit) {
        for (let i = 0; i < 20; i++) {
          const r = 36 + Math.sqrt(age) * (85 + i % 5 * 19);
          star(c, Math.cos(i * 7) * r, Math.sin(i * 7) * r, (1 - age) * 7, i % 2 ? PAPER : ink);
        }
      }
      c.font = '900 23px Anybody, sans-serif';
      c.textAlign = 'center'; c.lineWidth = 6;
      const label = event.hit ? (event.relay ? 'EXPRESS +' : '+') + event.points : '−1 STAMP';
      const y = 6 - (REDUCED ? 0 : age * 48);
      c.strokeStyle = INK; c.strokeText(label, 0, y);
      c.fillStyle = ink; c.fillText(label, 0, y);
      c.restore();
    }
    c.restore();
  };
}

function flightCamera(box,s) {
  const tall=box.height>box.width, angle=tall?-Math.PI/2:0;
  const scale=tall?Math.min(box.height/612,box.width/382):Math.min(box.width/612,box.height/382);
  const slide=s.phase==='dock'&&s.delivered>0&&s.arrived&&!REDUCED ? 402*(1-Math.cos(Math.PI*s.elapsed/62))/2:0;
  return { scale,angle,tall, x:box.left+box.width/2,y:box.top+box.height/2, center:s.anchor.x+201+slide };
}
export function worldPoint(field,s,x,y){
  const v=flightCamera(field.getBoundingClientRect(),s);
  return {x:v.center+(v.tall?v.y-y:x-v.x)/v.scale,y:(v.tall?x-v.x:y-v.y)/v.scale};
}
function express(c,s,box,t,event) {
  const v=flightCamera(box,s);
  c.save();
  c.translate(v.x,v.y);c.scale(v.scale,v.scale);c.rotate(v.angle);c.translate(-v.center,0);
  const p=s.p, plan=preview(s);
  // Distant meteor train. Layers advance at different rates between deliveries.
  for(let i=0;i<28;i++){
    const k=(113*i+t*(4+i%4)+v.center*(.13+.03*(i%5)))%960;
    const y=Math.sin(i*7.5)*225+i%4*8;
    const x=v.center+480-k;
    ellipse(c,x,y,2+i%5,1+i%4,'#99afff49');
    if(i%4===0) {c.beginPath();c.moveTo(x,y);c.lineTo(x+45,y-9);c.lineWidth=1.5;c.strokeStyle='#9cc4e65a';c.stroke();}
  }
  for(const moon of [s.anchor,s.goal]){
    glow(c,moon.x,moon.y,145,planets[moon.kind][1]+'50');
    station(c,moon,t);planet(c,moon);
  }
  const span=radius(s);
  const tint=plan.hit ? plan.get ? GOLD:MINT:'#adedff';
  const dock=s.dest;
  // A lit mail chute sticking out of the city. Its opening is the hit box.
  glow(c,dock.x,dock.y,75,tint+'45');
  for(const side of [-1,1]){
    const y=dock.y+side*span;
    shape(c,INK,dock.x-10,y,dock.x+16,y,dock.x+37,dock.y,dock.x+26,y+side*15,dock.x-9,y+side*15);
    shape(c,tint,dock.x-5,y,dock.x+19,y,dock.x+22,y+side*5,dock.x-5,y+side*5);
    ellipse(c,dock.x-7,y+side*3,5,5,PAPER,tint,3);
  }
  const flash=Math.sin(t*4)*5;
  for(let i=0;i<3;i++){
    const x=dock.x-27-i*9+flash;
    shape(c,tint,x,dock.y-7,x+6,dock.y,x,dock.y+7,x+2,dock.y);
  }
  if(s.rock){
    const {x,y,r}=s.rock;
    glow(c,x,y,r*2.4,'#ff3f466e');
    c.save();c.translate(x,y);c.rotate(t*.43);
    ellipse(c,0,0,r+2,r+2,'#251b39','#ff554c',2);
      if (!post.draw(c, 4, 0, 0, r*2.08)) {
        for(let j=0;j<9;j++){
          c.rotate(TAU/9);
          shape(c,j%2?'#623047':'#973d51',0,2,r-3,-r*.36,r*.94,r*.35);
          shape(c,'#ff805e',r-1,0,r*.68,-4,r*.5,1);
        }
        ellipse(c,0,0,r*.5,r*.5,'#241431','#ed586b',2);
    }
    c.restore();
  }
  if(!s.grabbed){
    c.save();c.translate(s.parcel.x,s.parcel.y);c.rotate(-v.angle);
    parcel(c,0,0,t); c.restore();
  }
  if(s.phase!=='dock'){
    for (let i=0;i<plan.points.length;i+=3) {
      const q=plan.points[i];
      ellipse(c,q.x,q.y,i%12?1.7:3,i%12?1.7:3,s.aiming?tint:'#c2dff878');
    }
    if(s.aiming){
      const q=plan.points.at(-1);
      if(q)ellipse(c,q.x,q.y,10,10,'#142440bb',plan.crash?'#ff765e':tint,2);
    }
  }
  if(!REDUCED) s.trail.forEach((q,i)=>{
    const k=(i+1)/36;
    ellipse(c,q.x,q.y,1+6*k,1+6*k,s.grabbed?GOLD+'88':'#78deff81');
    if(i%7===0)star(c,q.x,q.y+Math.sin(i+t)*13,k*7,PAPER);
  });
  if(s.aiming&&s.bank){
    glow(c,p.x,p.y,82,'#6efeff4d');
    ellipse(c,p.x,p.y,44,44,null,MINT,1.7);
    for(let j=0;j<5;j++)star(c,p.x+44*Math.sin(t+j*TAU/5),p.y+44*Math.cos(t+j*TAU/5),6,GOLD);
  }
  c.save();c.translate(p.x,p.y);c.rotate(-v.angle);
  const flying = s.phase === 'flight' && !s.aiming;
  if (s.grabbed && !post.image?.naturalHeight) {
    c.save(); c.translate(-21,20); c.scale(.61,.61); parcel(c,0,0,t); c.restore();
  }
  c.rotate(Math.atan(s.slope) * .46);
  if (flying && v.tall) c.rotate(-Math.PI / 3);
  c.scale(1.15,1.15);
  courier(c, t, s.grabbed ? 2 : flying ? 1 : 0);
  c.restore();
  if(s.phase==='dock'&&event){
    c.save();c.translate(p.x,p.y);c.rotate(-v.angle);
    const age=s.elapsed/62;
    if(!REDUCED)for(let i=0;i<18;i++){
      const d=Math.sqrt(age)*(62+i%4*12);
      star(c,d*Math.cos(4*i),d*Math.sin(4*i),8*(1-age),event.hit?GOLD:'#fa5676');
    }
    c.textAlign='center';c.font='900 24px "AK Display"';c.lineWidth=7;c.strokeStyle=INK;c.fillStyle=PAPER;
    const line=event.hit?'+'+event.points:event.crash?'CRASH':'MISSED';
    c.strokeText(line,0,-40);c.fillText(line,0,-40);c.restore();
  }
  c.restore();
}
