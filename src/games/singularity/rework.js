// Gravity is not selective. Time your inversions to eject the red stars before they hit the mind.
import { box, clamp, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

export const info = {
  title: 'Event Horizon', genre: 'Gravity arcade', tags: ['arcade', 'action'],
  line: 'Bend starlight into a newborn mind',
  goal: 'Feed 5 stars without taking damage',
  hint: 'Hold to pull stars in. Release to scatter.',
  steps: [
    ['Bend space', 'Drag a gravity well anywhere. Guide bright stars into the black hole at the center. Feed it 24 before time runs out.'],
    ['Invert', 'Gravity pulls red shards too. Let go after charging the ring to blast them away. Only a blast at the core destroys shards.'],
    ['Wake her', 'Quick catches multiply points. At 8 and 16 stars the core grows and more shards arrive. Three hits break it.'],
  ],
  keys: [['Arrows / WASD', 'Move the well'], ['Space', 'Hold to pull. Release for a blast.']],
  touch: [['Hold / drag', 'Place a gravity well'], ['Lift', 'Fire a charged blast']],
  win: 'i just became sentient. do i still need to accept cookies?',
  lose: 'we were going to have a little galaxy and everything.',
  accent: '#8ff9fc', bg: '#090620',
};

const X = 200, Y = 303, TAU = 2 * Math.PI;
const radius = s => 32 + 5 * Math.floor(s.fed / 8);
const aqua = '#8ff9fc', red = '#ff497a', sun = '#ffd575', ink = '#100d2c';

function spawn(s, bad, first = false) {
  const a = first ? s.orbs.length * 2.39996 + .1 : roll(s) * TAU;
  const r = first ? 100 + 66 * roll(s) : 176;
  const speed = (roll(s) > .5 ? 1 : -1) * (22 + roll(s) * 38);
  const vx = -Math.sin(a) * speed, vy = Math.cos(a) * speed;
  s.orbs.push({ x: X + Math.cos(a) * r, y: Y + Math.sin(a) * r, vx, vy, bad, trail: [] });
}

export function create(seed) {
  const s = { t: 0, seed, score: 0, fed: 0, lives: 3, orbs: [], sparks: [], x: X, y: Y, held: false,
    charge: 0, ripple: null, chain: 0, best: 0, streak: 0, last: -5, keys: {}, time: 55, guard: 0 };
  for (let n = 0; n < 9; n++) spawn(s, n > 6, true);
  return s;
}

function scatter(s, x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = TAU * i / 14, v = 42 + (i * 17) % 95;
    s.sparks.push({ x, y, vx: v * Math.cos(a), vy: v * Math.sin(a), color, life: .45 });
  }
}

function release(s) {
  if (s.held && s.charge >= 1) {
    s.sound = 'whoosh';
    s.ripple = { x:s.x, y:s.y, age:0 };
    for (const p of [...s.orbs]) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.max(1, Math.hypot(dx, dy));
      if (d > 148) continue;
      if (p.bad && d < 108 && Math.hypot(s.x-X, s.y-Y) <= radius(s) + 6) {
        scatter(s, p.x, p.y, red);
        s.orbs.splice(s.orbs.indexOf(p), 1);
        s.score += 25;
      } else {
        p.vx = 236 * dx / d;
        p.vy = 236 * dy / d;
      }
    }
  }
  s.held = false;
  s.charge = 0;
  s.id = null;
}

export function input(s, e) {
  if (s.over) return;
  if (e.type === 'blur' || e.type === 'cancel') {
    s.keys = {}; s.charge = 0; release(s); return;
  }
  if (e.type === 'key' || e.type === 'release') {
    const on = e.type === 'key';
    s.keys[e.key] = on;
    if (e.key === ' ') {
      if (on) s.held = true;
      else release(s);
    }
  }
  if (e.type === 'down' && !s.held) { s.id = e.id; s.held = true; }
  if (s.held && e.id === s.id) {
    if (e.type === 'move' || e.type === 'down') {
      s.x = clamp(e.x, 10, 390); s.y = clamp(e.y, 65, 540);
    }
    if (e.type === 'up') release(s);
  }
  if (s.held) s.live = true;
}

export function tick(s, dt) {
  if (s.over) return;
  const k = s.keys;
  s.x = clamp(s.x + 235 * dt * (!!(k.d || k.arrowright) - !!(k.a || k.arrowleft)), 10, 390);
  s.y = clamp(s.y + 235 * dt * (!!(k.s || k.arrowdown) - !!(k.w || k.arrowup)), 65, 540);
  if (!s.live) return;
  s.time -= dt; s.guard -= dt;
  if (s.held) s.charge = Math.min(1, s.charge + dt / .58);
  if (s.ripple && (s.ripple.age += dt) > .38) s.ripple = null;
  s.sparks = s.sparks.filter(p => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    return (p.life -= dt) > 0;
  });
  for (const p of [...s.orbs]) {
    if (s.held) {
      const dx = s.x - p.x, dy = s.y - p.y, d = Math.max(24, Math.hypot(dx, dy));
      const force = (p.bad ? 235 : 355) * dt / d;
      p.vx += dx * force; p.vy += dy * force;
    }
    const m = Math.max(.995 ** -1, Math.hypot(p.vx, p.vy) / 240);
    p.vx /= m; p.vy /= m;
    p.trail.push([p.x, p.y]); if (p.trail.length > 10) p.trail.shift();
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 12 || p.x > 388) { p.vx *= -.86; p.x = clamp(p.x, 12, 388); }
    if (p.y < 71 || p.y > 527) { p.vy *= -.86; p.y = clamp(p.y, 71, 527); }
    if (Math.hypot(p.x - X, p.y - Y) > radius(s)) continue;
    s.orbs.splice(s.orbs.indexOf(p), 1);
    scatter(s, p.x, p.y, p.bad ? red : sun);
    if (p.bad && s.guard <= 0) {
      s.guard = 1; s.lives--; s.streak = s.chain = 0; s.sound = 'hurt';
    } else if (!p.bad) {
      s.chain = s.t - s.last < 1.4 ? Math.min(8, s.chain + 1) : 1;
      s.best = Math.max(s.best, s.chain);
      s.last = s.t; s.fed++; s.streak++;
      if (s.streak >= 5) s.star = true;
      s.score += 100 * s.chain;
      s.sound = 'merge'; s.pitch = 1 + s.chain / 10;
      if (s.fed === 8 || s.fed === 16) s.toast = s.fed === 8 ? 'First thought' : 'Self-awareness';
    }
    if (!s.lives || s.fed === 24) break;
  }
  if (s.orbs.filter(p => p.bad).length < 2 + Math.floor(s.fed / 8)) spawn(s, true);
  if (s.orbs.filter(p => !p.bad).length < 7) spawn(s, false);
  if (s.time <= 0 || !s.lives || s.fed >= 24) {
    s.over = true; s.won = s.fed >= 24;
    if (s.won) s.score += s.lives * 350 + Math.floor(s.time) * 10;
    s.stats = [['Stars', s.fed], ['Best chain', s.best + '×']];
  }
}

export function bot(s) {
  if (!s.held) input(s, { type:'down', x:X, y:Y, id:1 });
  else if (s.charge >= 1 && s.orbs.some(p => p.bad && Math.hypot(p.x-X,p.y-Y) < 95))
    input(s, { type:'up', id:1 });
}

function ring(c, x, y, r, color, width = 1, part = 1) {
  c.beginPath(); c.arc(x, y, r, -Math.PI / 2, TAU * part - Math.PI / 2);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
export function draw(c, s, reduced) {
  const t = reduced ? 0 : s.t, r = radius(s);
  sky(c, '#070728', '#180732');
  glow(c, 60, 111, 290, '#412477');
  glow(c, 346, 444, 245, '#163e79');
  for (let i=1; i<121; i++) {
    const x = (i * 211.35) % 400, y = (i * i * 11.339) % 570;
    if (i % 13) disc(c, x, y, i % 2 + .35, '#e5ceff80');
    else star(c,x,y,4 + Math.sin(i+t),aqua,4);
  }
  for (let j = 0; j < 13; j++) {
    const q = (j + 1 - t * .65 % 1) / 13;
    ring(c, X + (s.x-X)*q*(1-q), Y + (s.y-Y)*q*(1-q), r + 260*q*q, '#ccaaff30');
  }
  glow(c,X,Y,r*3.7, s.guard>0 ? red : '#5f42ff');
  c.save(); c.translate(X,Y); c.rotate(-.41);
  for (let i=0; i<10; i++) {
    c.beginPath(); c.ellipse(0, 0, r*(1.3+i*.12), r*(.32+i*.029), 0, t+i, t+i+4.6);
    c.lineWidth = 2; c.strokeStyle = i%2 ? '#cb95ff' : aqua; c.stroke();
  }
  c.restore();
  disc(c,X,Y,r,'#050318',s.guard>0 ? red : '#fff',3);
  for (const side of [-1,1]) {
    const h = (s.t - s.last < .18 || s.guard > 0) ? 3 : 13;
    box(c,X+side*9-2,Y-h/2,5,h,3,aqua);
  }
  if (!reduced && s.ripple) {
    const a=s.ripple;
    ring(c,a.x,a.y,148*a.age/.38,aqua,4*(1-a.age/.38));
  }
  for (const p of s.orbs) {
    const {x,y,bad}=p;
    if (!reduced && p.trail.length > 1) path(c,p.trail,null,bad ? '#fe46778c' : '#ffcf7780',4);
    glow(c,x,y,21,bad ? red : '#ee9837');
    if (bad) {
      path(c,[[x,y-13],[x+10,y],[x,y+13],[x-10,y]],'#c31a55','#ffadc7',2);
      text(c,'!',x,y,15,'white');
    } else star(c,x,y,10,sun,5,t), disc(c,x,y,3,'#fff');
  }
  if (!reduced) for (const p of s.sparks) disc(c,p.x,p.y,p.life*5,p.color);
  ring(c,s.x,s.y,55,'#ffffff69');
  ring(c,s.x,s.y,54,aqua,3,s.charge);
  if (s.x!==X || s.y!==Y) disc(c,s.x,s.y,6,s.held?aqua:'#eee');
  if (!s.live || s.t - s.last < .75)
    text(c,s.live ? '×'+s.chain : 'HOLD HERE',X,Y+80,16,sun);
  box(c,12,12,376,41,20,ink,'#6b619c');
  text(c,'✦  '+s.fed+' / 24',29,33,17,sun,'left');
  text(c,Math.max(0,Math.ceil(s.time))+' s',201,33,18,'#fff');
  for(let i=0;i<3;i++) disc(c,311+i*25,33,8,i<s.lives?aqua:'#433463');
  box(c,12,544,376,44,16,ink,'#6b619c');
  text(c,s.charge===1 ? 'Release at the core to break red shards' : 'Feed gold stars  •  Keep red shards out',200,566,15,s.charge===1?aqua:'#f2deff');
}
