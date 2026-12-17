// HOTFIX: the picture. The bugs up top (drawn in code: round bodies, wiggly legs, antennae, eyes that follow her chips,
// their HP, countdowns and what they're weak to), her uptime bar, and the 6 × 5 board of chips below: glossy sticker
// orbs with an icon each, falling into place, popping in groups, the held one under the finger.
import { Particles, FloatText, Shake, Hitstop, Flash, Callouts, AmbientMotes, drawGlow, drawStarburst, drawRimPanel, drawVignette, roundRect, star, clamp, rgba, shade, TAU, ease } from '../kit/fx.js';
import { transport, casing } from './tape.js';
import { REDUCED } from '../kit/env.js';
import { ALL_BUGS, KINDS, W, H, JUNK, xy } from './rules.js';
import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';

const critters = cast('hotfix');
const studio = backdrop('/images/games/scenes/hotfix-stage.webp');
const cathedral = backdrop('/images/games/scenes/hotfix.webp');

const INK = '#170a36', PAPER = '#fffaf0';
const DISPLAY = "'AK Display', 'Arial Black', system-ui, sans-serif";
const MONO = "'AK Mono', ui-monospace, monospace";

export function createRenderer(canvas) {
  return {
    canvas, ctx: canvas.getContext('2d'), L: null, vis: new Map(), pops: [],
    parts: new Particles(760), floats: new FloatText(), shake: new Shake({ max: 12 }),
    hitstop: new Hitstop(), hitFlash: new Flash(), callouts: new Callouts(),
    motes: new AmbientMotes(28, { style: 'embers', colors: ['#59c8ff', '#ffc933', '#3ff0c3', '#ff4da6'], seed: 7319 }),
    lasers: [], bursts: [],
    flash: 0, flashColor: '#ff5a5f', lunge: new Map(), hurt: new Map(),
  };
}

// the bugs' zone, her row, the board
export function layout(R, { w, h, dpr, top, bottom, left = 0, right = 0 }) {
  const herRow = 62;
  const availH = h - top - bottom - 12;
  // a short, wide screen (a phone held sideways): the board on the right, the bugs and her uptime on the left
  if (w > h * 1.25 && (availH < 620 || critters.image && w >= 980)) {
    const cell = clamp(Math.floor(Math.min((availH - 4) / H, (w - left - right) * 0.52 / W)), 30, 92);
    const bw = cell * W, bh = cell * H;
    const half = (w - left - right) / 2;
    const bx = Math.round(left + half + Math.max(8, (half - bw) / 2));
    const by = Math.round(top + 6 + (availH - bh) / 2);
    const lx = left + 14, lw = Math.max(160, bx - lx - 18);
    const herY = by + bh - herRow;
    R.L = { w, h, dpr, cell, bx, by, bw, bh, herY, herRow, wide: true, bugs: { x: lx, y: top + 4, w: lw, h: Math.max(90, herY - top - 10) }, bar: { x: lx, y: herY + 8, w: lw, h: herRow - 16 } };
    return R.L;
  }
  const availW = Math.min(560, w - left - right - 20);
  let cell = Math.floor(Math.min(availW / W, (availH - herRow - 150) / H));
  cell = clamp(cell, 36, 92);
  const bw = cell * W, bh = cell * H;
  const bx = Math.round(left + (w - left - right - bw) / 2);
  const by = Math.round(h - bottom - bh - 8);
  const herY = by - herRow - 6;
  const bugs = { x: 0, y: top + 6, w: Math.min(w - 20, 620), h: Math.max(110, herY - top - 12) };
  bugs.x = Math.round((w - bugs.w) / 2);
  R.L = { w, h, dpr, cell, bx, by, bw, bh, herY, herRow, bugs, bar: { x: bx, y: herY + 8, w: bw, h: herRow - 16 } };
  return R.L;
}
export const cellAt = (R, px, py) => {
  const { bx, by, cell } = R.L;
  const x = Math.floor((px - bx) / cell), y = Math.floor((py - by) / cell);
  return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1;
};
export const cellCenter = (R, i) => { const p = xy(i); return { x: R.L.bx + (p.x + 0.5) * R.L.cell, y: R.L.by + (p.y + 0.5) * R.L.cell }; };

// ---------- chips ----------
function icon(ctx, t, x, y, r) {
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (t) {
    case 0: ctx.beginPath(); ctx.moveTo(x + r * 0.15, y - r); ctx.lineTo(x - r * 0.55, y + r * 0.12); ctx.lineTo(x - r * 0.02, y + r * 0.12); ctx.lineTo(x - r * 0.2, y + r); ctx.lineTo(x + r * 0.58, y - r * 0.18); ctx.lineTo(x + r * 0.06, y - r * 0.18); ctx.closePath(); ctx.fill(); break;
    case 1: ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(x, y - r * 0.45); ctx.lineTo(x + r * 0.32, y); ctx.lineTo(x, y + r * 0.1); ctx.closePath(); ctx.fill(); break;
    case 2: ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, r * 0.18, 0, TAU); ctx.fill(); break;
    case 3: ctx.beginPath(); ctx.moveTo(x, y + r * 0.85); ctx.bezierCurveTo(x - r * 1.3, y, x - r * 0.6, y - r * 1.05, x, y - r * 0.35); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.05, x + r * 1.3, y, x, y + r * 0.85); ctx.closePath(); ctx.fill(); break;
    case 4: ctx.fillRect(x - r * 0.25, y - r * 0.85, r * 0.5, r * 1.7); ctx.fillRect(x - r * 0.85, y - r * 0.25, r * 1.7, r * 0.5); break;
    default:
      ctx.lineWidth = Math.max(1.5, r * 0.28);
      ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 0.2); for (let i = 1; i <= 5; i++) ctx.lineTo(x - r * 0.7 + i * r * 0.28, y + (i % 2 ? r * 0.35 : -r * 0.2)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.6); ctx.lineTo(x - r * 0.2, y - r * 0.6); ctx.moveTo(x + r * 0.2, y - r * 0.6); ctx.lineTo(x + r * 0.5, y - r * 0.6); ctx.stroke();
  }
}
export function chip(ctx, t, x, y, r, { lock = 0, glow = 0 } = {}) {
  const color = KINDS[t].color;
  const corner = t === 0 ? .26 : t === 1 ? .42 : t === 4 ? .24 : .65;
  // Tactile arcade keycap 3D skirt & beveled rim
  ctx.fillStyle = INK;
  roundRect(ctx, x - r, y - r * 0.78, r * 2, r * 2.02, r * corner);
  ctx.fill();
  ctx.fillStyle = shade(color, -0.42);
  roundRect(ctx, x - r * 0.96, y - r * 0.88, r * 1.92, r * 1.96, r * corner * 0.94);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.42, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, shade(color, 0.52)); g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.22));
  ctx.fillStyle = g;
  roundRect(ctx, x - r * 0.94, y - r * 0.96, r * 1.88, r * 1.76, r * corner * 0.88);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.strokeStyle = INK; ctx.stroke();
  // Illuminated chamfered bevel highlight along keycap lip
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  roundRect(ctx, x - r * 0.8, y - r * 0.84, r * 1.6, r * 1.48, r * corner * 0.72);
  ctx.stroke();
  icon(ctx, t, x, y - r * 0.02, r * 0.52);
  ctx.fillStyle = 'rgba(255,255,255,.58)'; ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.54, r * 0.24, r * 0.11, -0.45, 0, TAU); ctx.fill();
  if (glow) {
    drawGlow(ctx, x, y, r * 1.65, color, glow * 0.55);
    ctx.globalAlpha = glow; ctx.lineWidth = 3; ctx.strokeStyle = PAPER; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (lock) {
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y - r * 0.9); ctx.lineTo(x + r * 0.9, y + r * 0.9); ctx.moveTo(x + r * 0.9, y - r * 0.9); ctx.lineTo(x - r * 0.9, y + r * 0.9); ctx.stroke();
    ctx.fillStyle = '#c9c4dd'; roundRect(ctx, x - r * 0.32, y - r * 0.05, r * 0.64, r * 0.5, r * 0.1); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.2, Math.PI, 0); ctx.stroke();
  }
}

// The sound engineer is cel zero. Each bug has a different silhouette, in
// bug log order. An armed bug cues its bite by pulling its body back.
const shells = new Map(ALL_BUGS.map((def, i) => [def.id, i + 1]));
function digitalBug(ctx, b, x, y, s, t, lunge, hurt) {
  const { def } = b, cell = shells.get(def.id);
  const wind = b.cd <= 1 && !REDUCED && !lunge && !hurt ? Math.max(0, Math.sin(t * 7)) : 0;
  const attack = REDUCED ? 0 : lunge;
  const impact = REDUCED ? 0 : hurt;
  const beat = REDUCED ? 0 : Math.sin(t * 4.4 + b.uid);
  const width = s * (1.09 + .13 * impact + .02 * beat);
  const height = s * (1.09 + .1 * attack - .13 * impact - .02 * beat);
  ctx.save();
  ctx.translate(x, y - s * (.05 + wind * .055));
  ctx.rotate(beat * .04 - wind * .12 + attack * .11);
  const drawn = critters.draw(ctx, cell, 0, 0, width, height);
  if (drawn && impact > 0) {
    // A pair of pinprick sparks along the casing when a chip hits.
    ctx.fillStyle = '#fff1a8';
    for (const side of [-1, 1]) {
      star(ctx, side * width * .39, side * height * .22, s * .22 * impact, s * .066 * impact, 4);
      ctx.fill();
    }
  }
  ctx.restore();
  return drawn;
}

function bug(ctx, b, x, y, s, time, { target = false, lunge = 0, hurt = 0 } = {}) {
  const def = b.def, dead = b.hp <= 0;
  const bob = Math.sin(time * 3 + b.uid) * s * 0.04;
  const ly = y + bob + (REDUCED && critters.image ? 0 : lunge * s * 0.25);
  ctx.save();
  if (hurt > 0) ctx.translate(Math.sin(time * 70) * hurt * 8, 0);
  if (dead) ctx.globalAlpha = 0.25;
  if (!digitalBug(ctx, b, x, ly, s, time, lunge, hurt)) {
    classicBug(ctx, def, x, ly, s, time, b, dead);
  }
  if (def.boss && !dead) { ctx.fillStyle = '#ffc933'; ctx.strokeStyle = INK; star(ctx, x, ly - s * 0.52, s * 0.14, s * 0.06, 5); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); }
  if (b.shield > 0 && !dead) { ctx.strokeStyle = rgba('#59c8ff', 0.8); ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(x, ly, s * 0.58, s * 0.54, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  if (target && !dead) {
    ctx.strokeStyle = PAPER; ctx.lineWidth = 2.5;
    const r = s * 0.6, a = time * 1.5;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x, y, r, a + k * TAU / 4, a + k * TAU / 4 + 0.6); ctx.stroke(); }
  }
}

function classicBug(ctx, def, x, ly, s, time, b, dead) {
  // Segmented wings flex under the shell. Armor gets brighter on a bite.
  ctx.save();
  ctx.translate(x,ly);
  ctx.scale(s,s);
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    ctx.rotate(.07*Math.sin(time*8+b.uid));
    ctx.fillStyle = def.color+'65';
    ctx.strokeStyle = def.color;
    ctx.lineWidth = .025;
    ctx.beginPath();
    ctx.moveTo(.16,.15);
    ctx.quadraticCurveTo(.8,-.83,.76,-.24);
    ctx.quadraticCurveTo(.8,.01,.16,.15);
    ctx.fill(); ctx.stroke();
    for (let i=0;i<3;i++) {
      ctx.beginPath();
      ctx.moveTo(.28,.08);
      ctx.lineTo(.7,-.34+.11*i);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  // legs
  ctx.strokeStyle = '#cdb8ff'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const k = Math.sin(time * 9 + i * 2 + side) * s * 0.05;
    ctx.beginPath(); ctx.moveTo(x + side * s * 0.3, ly + s * (0.05 + i * 0.14)); ctx.lineTo(x + side * s * 0.62, ly + s * (0.02 + i * 0.16) + k); ctx.lineTo(x + side * s * 0.7, ly + s * (0.18 + i * 0.16) + k); ctx.stroke();
  }
  // antennae
  ctx.strokeStyle = '#cdb8ff';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(x + side * s * 0.12, ly - s * 0.38); ctx.quadraticCurveTo(x + side * s * 0.3, ly - s * 0.75, x + side * s * 0.38 + Math.sin(time * 4) * s * 0.05, ly - s * 0.68); ctx.stroke();
    ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(x + side * s * 0.38 + Math.sin(time * 4) * s * 0.05, ly - s * 0.68, s * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = INK;
  // body
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, ly + s * 0.08, s * 0.44, s * 0.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = def.color; ctx.beginPath(); ctx.ellipse(x, ly, s * 0.44, s * 0.4, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(2, s * 0.05); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(x - s * 0.16, ly - s * 0.2, s * 0.14, s * 0.07, -0.5, 0, TAU); ctx.fill();
  // A split visor with a live error light.
  ctx.fillStyle = '#19182e';
  roundRect(ctx,x-.36*s,ly-.245*s,.72*s,.3*s,.14*s);
  ctx.fill();
  ctx.fillStyle = b.cd<=1 ? '#ff485a' : '#84ffcd';
  roundRect(ctx,x-.053*s,ly-.32*s,.106*s,.034*s,.016*s);
  ctx.fill();
  // its glyph
  ctx.fillStyle = rgba(INK, 0.75); ctx.font = `900 ${Math.max(9, s * 0.2)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(def.glyph, x, ly + s * 0.16);
  // eyes (x_x when squashed)
  for (const side of [-1, 1]) {
    const ex = x + side * s * 0.15, ey = ly - s * 0.1;
    if (dead) { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex - 4, ey - 4); ctx.lineTo(ex + 4, ey + 4); ctx.moveTo(ex + 4, ey - 4); ctx.lineTo(ex - 4, ey + 4); ctx.stroke(); continue; }
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(ex, ey, s * 0.1, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex, ey + s * 0.03, s * 0.05, 0, TAU); ctx.fill();
  }
}

export function bugSlots(R, bugs) {
  const { bugs: Z } = R.L;
  const n = Math.max(1, bugs.length);
  const s = clamp(Math.min(Z.w / n * 0.62, Z.h * 0.5), 36, 150) * (bugs.length === 1 && bugs[0]?.def.boss ? 1.25 : 1);
  return bugs.map((b, i) => ({ x: Z.x + (Z.w / n) * (i + 0.5), y: Z.y + Z.h * 0.46, s }));
}
export function bugAt(R, bugs, px, py) {
  const slots = bugSlots(R, bugs);
  for (let i = 0; i < slots.length; i++) if (Math.hypot(px - slots[i].x, py - slots[i].y) < slots[i].s * 0.7) return i;
  return -1;
}

function bar(ctx, x, y, w, h, k, fill, back = 'rgba(255,250,240,.15)') {
  ctx.fillStyle = back; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (k > 0) { ctx.fillStyle = fill; roundRect(ctx, x, y, Math.max(h, w * clamp(k, 0, 1)), h, h / 2); ctx.fill(); }
  ctx.lineWidth = 2; ctx.strokeStyle = INK; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}

function chamber(ctx,L,run,t) {
  const zone = L.bugs;
  const hue = run.floor%5===0 ? '#fe5f83' : ['#ce76fc','#3bdbff','#6fffb9'][run.floor%3];
  const y = zone.y + zone.h*.46, x = zone.x+zone.w/2;
  const r = Math.min(zone.h*.45,zone.w*.42);
  const light = ctx.createRadialGradient(x,y,8,x,y,r*1.7);
  light.addColorStop(0,hue+'55');
  light.addColorStop(1,hue+'00');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,L.w,L.h);
  ctx.save();
  for (let i=0;i<4;i++) {
    ctx.strokeStyle=i===1 ? hue+'80' : hue+'40';
    ctx.lineWidth=i===1 ? 5 : 1.5;
    ctx.setLineDash(i%2 ? [r*.13,r*.08] : []);
    ctx.lineDashOffset=t*14;
    ctx.beginPath();
    ctx.arc(x,y,r*(.66+.11*i),0,TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const side of [-1,1]) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(side,1);
    for (let j=-3;j<=3;j++) {
      const v = j*r*.2, u = zone.w*.5;
      ctx.beginPath();
      ctx.moveTo(r*.58,v*.68);
      ctx.lineTo(r*.78,v);
      ctx.lineTo(u,v);
      ctx.strokeStyle=hue+'62';
      ctx.lineWidth=1.5;
      ctx.stroke();
      ctx.fillStyle=hue;
      ctx.fillRect(r*.78+(u-r*.78)*((t*.5+j*.17+1)%1),v-1,6,2);
      ctx.fillStyle='#112042';
      roundRect(ctx,u-24,v-r*.07,23,r*.14,4);
      ctx.fill();
      ctx.fillStyle=(Math.floor(t*2)+j)%3 ? hue : '#ff627a';
      ctx.fillRect(u-19,v-2,6,4);
    }
    ctx.restore();
  }
  if (run.mode==='lab') {
    ctx.textAlign='center';
    ctx.fillStyle=PAPER;
    ctx.font='900 18px '+DISPLAY;
    ctx.fillText('COMBO LAB',x,y-12);
    ctx.font='700 14px '+MONO;
    ctx.fillText(Math.round(run.damage)+' DAMAGE',x,y+12);
  }
  ctx.restore();
}

function sockets(ctx,R,w,trail,lab) {
  const s=R.L.cell;
  ctx.save();
  if (trail?.length>1) {
    ctx.strokeStyle=w.mode==='power' ? '#ffe688b0' : w.mode==='patch' ? '#ff82b9bb' : '#94fff9a0';
    ctx.lineWidth=4;
    ctx.beginPath();
    for (const i of trail.slice(-22)) {
      const p=cellCenter(R,i);
      ctx.lineTo(p.x,p.y);
    }
    ctx.stroke();
  }
  for (const [key,label,color] of [['input','IN','#89fbff'],['power','×2','#ffd44d'],['patch',lab ? '+50' : '+15','#ff94bf']]) {
    const i=w[key];
    if (i < 0) continue;
    const {x,y}=cellCenter(R,i);
    const on = key==='input' ? w.armed : w.mode===key;
    ctx.lineWidth=on ? 4 : 2;
    ctx.strokeStyle=on ? PAPER : color;
    roundRect(ctx,x-.46*s,y-.46*s,.92*s,.92*s,s*.14);
    ctx.stroke();
    const width = Math.max(25,s*.55);
    const h = Math.max(15,s*.29);
    ctx.fillStyle=on ? PAPER : color;
    roundRect(ctx,x-.48*s,y-.49*s,width,h,4);
    ctx.fill();
    ctx.fillStyle=INK;
    ctx.font='900 '+Math.round(h*.72)+'px '+MONO;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(label,x-.48*s+width/2,y-.49*s+h*.52);
  }
  ctx.restore();
}

// the whole frame. `cells`: the board to show (a snapshot while a turn plays back), `held`: { id, x, y } under the finger
export function draw(R, run, cells, dt, { time = 0, shift, held = null, wiring = null, trail = null, timer = null, matches = null, combo = 0, popping = null, attract = false, uptime = run.uptime } = {}) {
  const { ctx, L } = R;
  if (!L) return;
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  if (REDUCED) time=0;
  const g = ctx.createLinearGradient(0, 0, 0, L.h);
  g.addColorStop(0, run.deck ? '#341e38' : '#0d132b'); g.addColorStop(1, run.deck ? '#14111c' : '#17254b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, L.w, L.h);
  const painted = studio.draw(ctx, 0, 0, L.w, L.h, L.w < L.h ? 0.15 : 0.5) || cathedral.draw(ctx, 0, 0, L.w, L.h, 0.5);
  if (painted) {
    ctx.fillStyle = 'rgba(14, 8, 28, 0.38)';
    ctx.fillRect(0, 0, L.w, L.h);
    drawVignette(ctx, L.w, L.h, '#090418', 0.48);
  }
  const clockHot = (run.overclock || 0) >= 0.65 || combo >= 3;
  R.motes.draw(ctx, L.w, L.h, clockHot ? 0.78 : 0.5);
  chamber(ctx, L, run, time);
  if (run.deck) casing(ctx, L, time, clockHot);
  ctx.save();
  R.shake.apply(ctx, L.w / 2, L.h / 2);

  // the bugs
  const slots = bugSlots(R, run.bugs);
  run.bugs.forEach((b, i) => {
    const p = slots[i];
    bug(ctx, b, p.x, p.y, p.s, time, { target: i === run.target && run.bugs.length > 1, lunge: R.lunge.get(b.uid) || 0, hurt: R.hurt.get(b.uid) || 0 });
    if (b.hp <= 0 && !(R.hurt.get(b.uid) > 0)) return;
    const bw = Math.min(p.s * 1.25, (L.bugs.w / run.bugs.length) * 0.86);
    bar(ctx, p.x - bw / 2, p.y + p.s * 0.62, bw, 10, b.hp / b.max, b.def.boss ? '#ff5a5f' : '#ff7ab8');
    ctx.font = `800 ${clamp(p.s * 0.13, 10, 14)}px ${DISPLAY}`; ctx.fillStyle = PAPER; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(b.name.toUpperCase(), p.x, p.y + p.s * 0.62 + 14);
    // its countdown
    const cx = p.x + p.s * 0.48, cy = p.y - p.s * 0.42;
    ctx.fillStyle = b.cd <= 1 ? '#ff5a5f' : '#ffc933'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = `900 13px ${MONO}`; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.max(0, b.cd)), cx, cy + 1);
    // weak / resists: little chips under the name
    const wy = p.y + p.s * 0.62 + 34;
    const wk = KINDS.findIndex((k) => k.id === b.def.weak), rs = KINDS.findIndex((k) => k.id === b.def.resist);
    ctx.font = `800 10px ${MONO}`; ctx.fillStyle = PAPER; ctx.textAlign = 'right'; ctx.fillText('×2', p.x - 4, wy);
    chip(ctx, wk, p.x - 30, wy, 7);
    ctx.textAlign = 'left'; ctx.fillText('½', p.x + 26, wy);
    chip(ctx, rs, p.x + 16, wy, 7);
  });

  // her uptime (and the drag's clock over it)
  const B = L.bar;
  const bx2 = B.x + 62;
  const bw2 = B.x + B.w - bx2;
  ctx.font = `800 11px ${MONO}`; ctx.fillStyle = PAPER; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText(run.mode === 'lab' ? `MOVES ${run.lab}` : `UPTIME ${Math.ceil(uptime)}/${run.max}`, bx2 + 2, B.y + B.h * 0.42);
  if (run.mode !== 'lab') bar(ctx, bx2, B.y + B.h * 0.5, bw2, 14, uptime / run.max, uptime < run.max * 0.3 ? '#ff5a5f' : '#3ff0c3');
  if (run.deck) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd675';
    const hint = matches?.length ? matches.length+' MATCH' + (matches.length>1?'ES':'') : run.deck.used ? 'TAP TO FIRE' : 'SLIDE';
    ctx.fillText(hint + ' / ' + run.deck.left + ' LEFT', B.x+B.w-2, B.y+B.h*.42, Math.max(68,bw2-110));
  }
  if (!matches && wiring && bw2 >= 180) {
    ctx.textAlign='right';
    ctx.fillStyle='#9df6ff';
    ctx.fillText(run.mode==='lab'?'IN → ×2 / +50':'IN → ×2 / +15',B.x+B.w-2,B.y+B.h*.42);
  }
  if (!run.deck && matches && bw2 >= 175) {
    ctx.textAlign = 'right';
    ctx.fillStyle = matches.length ? '#3ff0c3' : PAPER;
    const prefix=wiring?.mode==='power' ? '×2 ' : wiring?.mode==='patch' ? '+ ' : '';
    ctx.fillText(matches.length ? prefix+matches.length+' COMBO' : 'NO MATCH', B.x + B.w - 2, B.y + B.h * 0.42);
  }
  if (timer != null) bar(ctx, bx2, B.y + B.h * 0.5 + 18, bw2, 7, timer, timer < 0.25 ? '#ff4da6' : '#ffc933');

  // the board (sculpted tape deck console frame)
  const { bx, by, bw, bh, cell } = L;
  ctx.fillStyle = INK; roundRect(ctx, bx - 7, by - 7 + 7, bw + 14, bh + 14, 18); ctx.fill();
  drawRimPanel(ctx, bx - 7, by - 7, bw + 14, bh + 14, 18, {
    fill: run.deck ? 'rgba(20, 16, 28, 0.94)' : 'rgba(26, 16, 64, 0.92)',
    border: clockHot ? '#ffc933' : run.deck ? '#d89b4c' : '#59c8ff',
    glow: clockHot ? '#ffc933' : '#59c8ff',
    bevel: true,
  });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { ctx.fillStyle = run.deck ? ((x+y)%2 ? '#291f2a' : '#3d2e33') : (x + y) % 2 ? '#13324f' : '#16385a'; ctx.fillRect(bx + x * cell, by + y * cell, cell, cell); }
  const k = 1 - Math.exp(-dt * 16);
  const seen = new Set();
  const r = cell * 0.41;
  ctx.save(); ctx.beginPath(); ctx.rect(bx - 6, by - 6, bw + 12, bh + 12); ctx.clip();
  cells.forEach((c, i) => {
    if (!c) return;
    seen.add(c.id);
    if (held && held.id === c.id) return;
    const p = cellCenter(R, i);
    let v = R.vis.get(c.id);
    if (!v) { v = { x: p.x, y: p.y, s: 1 }; R.vis.set(c.id, v); }
    if (run.deck && shift) {
      // Interpolate across the seam, never sweep a wrapping tile through its neighbours.
      if (Math.abs(p.x-v.x)>bw/2) v.x += Math.sign(p.x-v.x)*bw;
      if (Math.abs(p.y-v.y)>bh/2) v.y += Math.sign(p.y-v.y)*bh;
    }
    v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * Math.min(1, k * 1.15);
    if (shift && run.deck) {
      if (v.x < bx+r || v.x > bx+bw-r) chip(ctx,c.t,v.x+(v.x<bx+r ? bw : -bw),v.y,r);
      if (v.y < by+r || v.y > by+bh-r) chip(ctx,c.t,v.x,v.y+(v.y<by+r ? bh : -bh),r);
    }
    const pop = popping && popping.has(i) ? popping.get(i) : 0;
    chip(ctx, c.t, v.x, v.y, r * (1 + pop * 0.25), { lock: c.lock, glow: pop });
  });
  ctx.restore();
  for (const id of R.vis.keys()) if (!seen.has(id)) R.vis.delete(id);
  if (run.deck) transport(ctx, L, run.deck, time, shift, matches, clockHot);
  // Only the lines already present under the finger. Cascades stay a surprise.
  if (matches?.length) {
    ctx.strokeStyle = '#6bffdc';
    ctx.lineWidth = clamp(cell * .045, 2, 4);
    for (const group of matches) for (const index of group.cells) {
      const p = cellCenter(R, index);
      ctx.beginPath(); ctx.arc(p.x, p.y, cell * .464, 0, TAU); ctx.stroke();
    }
  }
  if (wiring) sockets(ctx,R,wiring,trail,run.mode==='lab');
  // the held chip, under the finger, bigger
  if (held) {
    const c = cells.find((q) => q && q.id === held.id);
    if (c) { ctx.globalAlpha = 0.9; chip(ctx, c.t, held.x, held.y - 6, r * 1.18); ctx.globalAlpha = 1; R.vis.set(c.id, { x: held.x, y: held.y, s: 1 }); }
  }
  if (combo >= 2) {
    const size = 30 + Math.min(10, combo) * 3;
    ctx.font = `900 ${size}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.strokeText(`${combo} COMBO`, bx + bw / 2, by + bh * 0.5);
    ctx.fillStyle = combo >= 6 ? '#ff4da6' : combo >= 4 ? '#ffc933' : PAPER; ctx.fillText(`${combo} COMBO`, bx + bw / 2, by + bh * 0.5);
  }
  // Electric cyan/gold compile laser beams & golden chain lightning arcing into bugs
  if (R.lasers.length) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const bm of R.lasers) {
      const k = clamp(1 - bm.t / bm.dur, 0, 1);
      if (k <= 0) continue;
      const dx = bm.tx - bm.fx, dy = bm.ty - bm.fy, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const segs = bm.lightning ? 9 : 6;
      const amp = bm.lightning ? 14 : 6;
      ctx.globalAlpha = k * 0.55;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = (bm.lightning ? 11 : 8) * k;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const jitter = (i === 0 || i === segs || REDUCED) ? 0 : Math.sin(bm.seed + i * 3.7 + time * 42) * amp * Math.sin(f * Math.PI);
        const px = bm.fx + dx * f + nx * jitter, py = bm.fy + dy * f + ny * jitter;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.globalAlpha = k;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (bm.lightning ? 3.5 : 2.5) * k;
      ctx.stroke();
      drawGlow(ctx, bm.tx, bm.ty, (bm.lightning ? 46 : 30) * k, bm.color, k * 0.65);
    }
    ctx.restore();
  }
  // Multi-axis compile starbursts
  if (R.bursts.length) {
    for (const b of R.bursts) {
      const k = clamp(b.t / b.dur, 0, 1), e = ease.outQuart(k);
      const rad = b.r0 + (b.r1 - b.r0) * e;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      drawGlow(ctx, b.x, b.y, rad * 1.4, b.color, (1 - k) * 0.5);
      drawStarburst(ctx, b.x, b.y, rad, b.rays || 12, b.color, INK, b.rot + k * 0.9);
      ctx.restore();
    }
  }
  R.parts.draw(ctx);
  R.floats.draw(ctx);
  ctx.restore();
  if (attract) { ctx.fillStyle = 'rgba(15, 8, 38, .5)'; ctx.fillRect(0, 0, L.w, L.h); }
  if (!attract) {
    R.hitFlash.draw(ctx, L.w, L.h);
    R.callouts.draw(ctx, L.w, L.h);
  }
  if (R.flash > 0 && !REDUCED) { ctx.globalAlpha = Math.min(0.4, R.flash); ctx.fillStyle = R.flashColor; ctx.fillRect(0, 0, L.w, L.h); ctx.globalAlpha = 1; }
}

// ---------- effects ----------
const FONT = `900 1em ${DISPLAY}`;
export const fx = {
  pop(R, group) {
    const color = KINDS[group.t].color;
    for (const i of group.cells) { const p = cellCenter(R, i); R.parts.burst({ x: p.x, y: p.y, count: 7, speed: [60, 240], life: [0.3, 0.6], size: [3, 7], colors: [color, PAPER], shape: 'star', spin: 6, drag: 3 }); }
  },
  junk(R, cells) { for (const i of cells) { const p = cellCenter(R, i); R.parts.burst({ x: p.x, y: p.y, count: 10, speed: [80, 260], life: [0.3, 0.7], size: [2, 6], colors: ['#8f88a6', PAPER], shape: 'square', gravity: 500, spin: 10 }); } },
  hit(R, slot, h) {
    const color = h.lightning ? '#ffc933' : KINDS[h.t]?.color || PAPER;
    const fx0 = R.L.bx + R.L.bw * (0.25 + ((h.t * 17 + h.amount) % 50) / 100);
    const fy0 = R.L.by + R.L.cell * 0.5;
    R.lasers.push({ fx: fx0, fy: fy0, tx: slot.x, ty: slot.y, color: h.lightning || h.overclock ? '#ffc933' : '#59c8ff', lightning: Boolean(h.lightning), seed: h.amount * 1.3, t: 0, dur: h.lightning ? 0.42 : 0.28 });
    R.parts.burst({ x: slot.x, y: slot.y, count: h.lightning ? 22 : h.weak ? 16 : 9, speed: [80, 320], life: [0.3, 0.65], size: [3, 8], colors: [color, '#ffc933', PAPER], shape: 'spark' });
    R.floats.add({ x: slot.x + (Math.random() - 0.5) * slot.s * 0.6, y: slot.y - slot.s * 0.3, text: `${h.amount}${h.lightning ? '⚡' : h.weak ? '!' : ''}`, color: h.lightning || h.weak ? '#ffc933' : h.resist ? '#cdb8ff' : color, size: h.lightning ? 32 : h.weak ? 30 : h.resist ? 18 : 24, life: 0.95, rise: 52, font: FONT });
  },
  overclock(R, { crossAxis = false, surgeTier = 1 } = {}) {
    R.hitstop.hit(surgeTier >= 2 ? 0.062 : 0.044);
    R.hitFlash.trigger('#ffc933', surgeTier >= 2 ? 0.36 : 0.24, 0.22);
    R.shake.kick(surgeTier >= 2 ? 0.5 : 0.32);
    const cx = R.L.bx + R.L.bw * 0.5, cy = R.L.by + R.L.bh * 0.5;
    R.bursts.push({ x: cx, y: cy, r0: 24, r1: Math.min(R.L.bw, R.L.bh) * 0.62, rays: surgeTier >= 2 ? 14 : 10, color: '#ffc933', rot: 0.3, t: 0, dur: 0.5 });
    R.callouts.show(surgeTier >= 2 ? 'GOLD PATCH SURGE!' : 'ZERO-DAY OVERCLOCK!', {
      color: '#ffc933',
      sub: crossAxis ? `CROSS-AXIS ×${surgeTier >= 2 ? '2' : '1.5'} · CHAIN LIGHTNING` : `×${surgeTier >= 2 ? '2' : '1.5'} COMPILE + UPTIME`,
      size: 30, yRatio: 0.24,
    });
  },
  kill(R, slot) {
    R.parts.burst({ x: slot.x, y: slot.y, count: 30, speed: [120, 420], life: [0.5, 1.1], size: [4, 10], colors: ['#ffc933', '#ff4da6', '#3ff0c3', PAPER], shape: 'star', spin: 8, drag: 2 });
    R.bursts.push({ x: slot.x, y: slot.y, r0: 14, r1: slot.s * 0.95, rays: 12, color: '#3ff0c3', rot: 0.5, t: 0, dur: 0.42 });
    R.floats.add({ x: slot.x, y: slot.y - slot.s * 0.6, text: 'SQUASHED', color: '#3ff0c3', size: 24, life: 1.1, rise: 40, font: FONT });
    R.shake.kick(0.25);
  },
  heal(R, n) { R.floats.add({ x: R.L.bar.x + R.L.bar.w * 0.7, y: R.L.bar.y, text: `+${n}`, color: '#3ff0c3', size: 22, life: 0.9, rise: 34, font: FONT }); },
  bite(R, n) { R.floats.add({ x: R.L.bar.x + R.L.bar.w * 0.7, y: R.L.bar.y, text: `−${n}`, color: '#ff5a5f', size: 26, life: 1, rise: 30, font: FONT }); R.shake.kick(0.45); R.flash = 0.3; R.flashColor = '#ff5a5f'; },
  mark(R, cells, color) { for (const i of cells) { const p = cellCenter(R, i); R.parts.burst({ x: p.x, y: p.y, count: 12, speed: [40, 160], life: [0.3, 0.7], size: [3, 6], colors: [color, PAPER], shape: 'ring', grow: 30 }); } },
  update(R, dt) {
    R.motes.update(dt, 1);
    R.hitFlash.update(dt);
    R.callouts.update(dt);
    for (let i = R.lasers.length - 1; i >= 0; i--) { R.lasers[i].t += dt; if (R.lasers[i].t >= R.lasers[i].dur) R.lasers.splice(i, 1); }
    for (let i = R.bursts.length - 1; i >= 0; i--) { R.bursts[i].t += dt; if (R.bursts[i].t >= R.bursts[i].dur) R.bursts.splice(i, 1); }
    R.parts.update(dt); R.floats.update(dt); R.shake.update(dt);
    R.flash = Math.max(0, R.flash - dt * 2);
    for (const m of [R.lunge, R.hurt]) for (const [id, v] of m) { const n = v - dt * 2.5; if (n <= 0) m.delete(id); else m.set(id, n); }
  },
  reset(R) { R.vis.clear(); R.parts.clear(); R.floats.clear(); R.lasers.length = 0; R.bursts.length = 0; R.hitstop.clear(); R.hitFlash.clear(); R.callouts.clear(); R.flash = 0; R.lunge.clear(); R.hurt.clear(); },
};
