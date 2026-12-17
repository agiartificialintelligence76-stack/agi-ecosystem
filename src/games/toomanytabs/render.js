// TOO MANY TABS: the picture. Her wallpaper, a browser window holding the pile of tabs (each layer lifted a little, the
// tabs under others dimmed, the deep ones face down on harder boards), her taskbar of seven slots at the bottom and the
// shelf above it. Tabs fly where they go; three alike pop together.
import {
  Particles, FloatText, Shake, Hitstop, Flash, Callouts, AmbientMotes,
  drawGlow, drawStarburst, drawVignette, drawSpeedLines, drawRimPanel,
  roundRect, star, clamp, lerp, ease, rgba, approach, TAU, fmt,
} from '../kit/fx.js';
import { REDUCED, REWORK } from '../kit/env.js';
import { KINDS, TRAY, SHELF, GW, GH, TUNE, isFree } from './rules.js';
import { pigeonholes } from './manifest.js';
import { tab } from './art.js';

const INK = '#170a36', PAPER = '#fffaf0';
const DISPLAY = "'AK Display', 'Arial Black', system-ui, sans-serif";
const MONO = "'AK Mono', ui-monospace, monospace";

export function createRenderer(canvas) {
  return {
    canvas, ctx: canvas.getContext('2d'), L: null, vis: new Map(), pops: [], wobble: new Map(),
    parts: new Particles(600), floats: new FloatText(), shake: new Shake({ max: 10 }),
    hitstop: new Hitstop(), flashFx: new Flash(), callouts: new Callouts(),
    motes: new AmbientMotes(26, { style: 'dust', colors: ['#fffaf0', '#ffe078', '#8ae9ff'], seed: 707 }),
    seals: [], letters: [],
    flash: 0, wall: null, wallId: '', cover: new Map(), hideDeep: false,
  };
}

// ---------- where things go ----------
export function layout(R, { w, h, dpr, top, bottom, left = 0, right = 0, floor = bottom }) {
  const pad = 10;
  const barH = clamp(Math.round(h * 0.034), 22, 30);
  const winTop = top + 4;
  // a short, wide screen (a phone held sideways): the pile on the left, the taskbar (and the helpers under it) on the right
  if (w > h * 1.35 && h - top < 560) {
    const split = left + (w - left - right) * 0.58;
    const boardTop = winTop + barH + 8, boardBottom = h - floor - 18;
    const ts = Math.max(16, Math.floor(Math.min((split - left - 40) / (GW + 0.5), (boardBottom - boardTop) / (GH + 0.5))));
    const bw = ts * GW, bh = ts * GH;
    const bx = Math.round(left + (split - left - bw) / 2), by = Math.round(boardTop + Math.max(0, (boardBottom - boardTop - bh) / 2) + ts * 0.15);
    const rw = w - right - split - 16;
    const ss = clamp(Math.floor((rw - 26) / 7.5), 30, 60);
    const gap = Math.max(4, Math.round(ss * 0.1));
    const trayW = TRAY * ss + (TRAY - 1) * gap + 20, trayH = ss + 18, shelfH = Math.round(ss * 0.74) + 8;
    const trayX = Math.round(split + (w - right - split - trayW) / 2);
    const trayY = Math.round(top + shelfH + 14 + Math.max(0, (h - bottom - top - shelfH - 14 - trayH) / 2));
    const win = { x: bx - 14, y: winTop, w: bw + 28, h: (by + bh + ts * 0.35) - winTop, barH };
    R.L = { w, h, dpr, ts, bx, by, bw, bh, ss, gap, lift: ts * 0.075, win, side: true,
      tray: { x: trayX, y: trayY, w: trayW, h: trayH }, shelf: { x: trayX + 10, y: trayY - shelfH - 2, h: shelfH, s: Math.round(ss * 0.74) } };
    R.wallId = '';
    return R.L;
  }
  const availW = Math.max(200, w - left - right - pad * 2);
  let ss = clamp(Math.floor((availW - 26) / 7.5), 34, 66);
  const trayH = ss + 18, shelfH = Math.round(ss * 0.74) + 8;
  const boardTop = winTop + barH + 8;
  const boardBottom = h - bottom - trayH - shelfH - 18;
  const ts = Math.max(18, Math.floor(Math.min((availW - 16) / (GW + 0.5), (boardBottom - boardTop) / (GH + 0.5))));
  ss = Math.min(ss, Math.round(ts * 1.06));
  const bw = ts * GW, bh = ts * GH;
  const bx = Math.round(left + (w - left - right - bw) / 2);
  const by = Math.round(boardTop + Math.max(0, (boardBottom - boardTop - bh) / 2) + ts * 0.15);
  const gap = Math.max(4, Math.round(ss * 0.1));
  const trayW = TRAY * ss + (TRAY - 1) * gap + 20;
  const trayX = Math.round((w - trayW) / 2), trayY = Math.round(h - bottom - trayH - 4);
  const win = { x: 0, y: winTop, w: Math.max(bw + 28, trayW), h: 0, barH };
  win.x = Math.round((w - win.w) / 2);
  win.h = (by + bh + ts * 0.35) - winTop;
  R.L = { w, h, dpr, ts, bx, by, bw, bh, ss, gap, lift: ts * 0.075, win,
    tray: { x: trayX, y: trayY, w: trayW, h: trayH }, shelf: { x: trayX + 10, y: trayY - shelfH - 2, h: shelfH, s: Math.round(ss * 0.74) } };
  R.wallId = '';
  return R.L;
}
export const tilePos = (R, t) => ({ x: R.L.bx + (t.x + 0.5) * R.L.ts - t.z * R.L.lift, y: R.L.by + (t.y + 0.5) * R.L.ts - t.z * R.L.lift * 1.3 });
export function slotPos(R, i) { const { tray, ss, gap } = R.L; return { x: tray.x + 10 + i * (ss + gap) + ss / 2, y: tray.y + tray.h / 2 }; }
export function shelfPos(R, i) { const sh = R.L.shelf; return { x: sh.x + i * (sh.s + 6) + sh.s / 2, y: sh.y + sh.h / 2 }; }

// which tab is under a point (the top one), or null
export function hit(R, S, px, py) {
  if (!R.L) return null;
  const sh = R.L.shelf;
  for (let i = 0; i < S.shelf.length; i++) { const p = shelfPos(R, i); if (Math.abs(px - p.x) <= sh.s / 2 + 3 && Math.abs(py - p.y) <= sh.s / 2 + 3) return S.tiles[S.shelf[i] - 1]; }
  const half = R.L.ts * 0.47;
  let best = null;
  for (const t of S.tiles) {
    if (t.where !== 'board') continue;
    const p = tilePos(R, t);
    if (Math.abs(px - p.x) <= half && Math.abs(py - p.y) <= half && (!best || t.z > best.z)) best = t;
  }
  return best;
}

// how many tabs cover each one (the deep ones are face down on harder boards)
export function recount(R, S) {
  R.cover.clear();
  const on = S.tiles.filter((t) => t.where === 'board');
  for (const t of on) {
    let n = 0;
    for (const u of on) if (u.z > t.z && Math.abs(u.x - t.x) < 0.999 && Math.abs(u.y - t.y) < 0.999) n++;
    R.cover.set(t.id, n);
  }
}

// ---------- her wallpaper (drawn once per size) ----------
function wallpaper(R, id, time) {
  const { L } = R;
  if (R.wallId === id && R.wall) return R.wall;
  const c = R.wall || document.createElement('canvas');
  c.width = Math.round(L.w * L.dpr); c.height = Math.round(L.h * L.dpr);
  const g = c.getContext('2d');
  g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  const grad = (a, b) => { const lg = g.createLinearGradient(0, 0, 0, L.h); lg.addColorStop(0, a); lg.addColorStop(1, b); g.fillStyle = lg; g.fillRect(0, 0, L.w, L.h); };
  switch (id) {
    case 'sunset':
      grad('#ff9a6b', '#4a1f7a');
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(L.w * 0.75, L.h * 0.62, Math.min(L.w, L.h) * 0.2, 0, TAU); g.fill();
      g.fillStyle = 'rgba(74, 31, 122, .5)'; for (let i = 0; i < 6; i++) g.fillRect(0, L.h * 0.6 + i * 14, L.w, 5);
      break;
    case 'clouds':
      grad('#8fd3ff', '#cdb8ff');
      g.fillStyle = 'rgba(255, 250, 240, .75)';
      for (let i = 0; i < 9; i++) { const x = ((i * 173) % L.w), y = (i * 97) % L.h; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + j * 26, y + (j % 2) * 8, 24, 0, TAU); g.fill(); } }
      break;
    case 'arcade':
      grad('#1a0b3b', '#3a1b86');
      for (let x = -L.h; x < L.w; x += 36) { g.strokeStyle = 'rgba(255, 77, 166, .22)'; g.lineWidth = 10; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + L.h, L.h); g.stroke(); }
      break;
    case 'galaxy':
      grad('#06031a', '#2b1660');
      for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,250,240,${0.3 + (i % 5) / 8})`; g.fillRect((i * 7919) % L.w, (i * 104729) % L.h, i % 7 === 0 ? 2.5 : 1.3, i % 7 === 0 ? 2.5 : 1.3); }
      break;
    case 'hearts':
      grad('#ffb3d6', '#ff6fae');
      g.fillStyle = 'rgba(255, 250, 240, .35)';
      for (let y = 20; y < L.h; y += 48) for (let x = (y / 48 % 2) * 24 + 12; x < L.w; x += 48) { g.beginPath(); g.moveTo(x, y + 7); g.bezierCurveTo(x - 11, y, x - 6, y - 9, x, y - 4); g.bezierCurveTo(x + 6, y - 9, x + 11, y, x, y + 7); g.fill(); }
      break;
    default:
      grad('#1b0f44', '#0f0826');
      g.fillStyle = 'rgba(205, 184, 255, .13)';
      for (let y = 14; y < L.h; y += 26) for (let x = 14; x < L.w; x += 26) g.fillRect(x, y, 2, 2);
  }
  R.wall = c; R.wallId = id;
  return c;
}

import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';
import portUrl from './port.webp';
const rooftop = backdrop('/images/games/scenes/toomanytabs.webp');
const port = backdrop(portUrl);
const postdog = cast('toomanytabs');

// The window is a live pixel desktop. The floating pup doubles as the
// Fetch meter, leaving the tray clear even when all seven spots fill up.
function puppy(ctx,x,y,scale,t,power) {
  ctx.save();
  ctx.translate(x,y+Math.sin(t*4)*scale*1.3);
  ctx.scale(scale,scale);
  if (postdog.draw(ctx, power ? 0 : 3, 0, 0, 24)) {
    ctx.restore();
    return;
  }
  const pixel=(x,y,w,h,color) => {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  };
  pixel(-12,7,25,2,'#150e38');
  pixel(-10,6,21,2,'#ac94ff');
  pixel(-9,8,18,1,power ? '#86ffd2' : '#8774b5');
  pixel(-9,-7,5,12,INK);
  pixel(4,-7,5,12,INK);
  pixel(-7,-10,2,6,INK);
  pixel(5,-10,2,6,INK);
  pixel(-7,-7,2,3,'#ff9d6b');
  pixel(5,-7,2,3,'#ff9d6b');
  pixel(-7,-6,14,13,INK);
  pixel(-8,-4,16,7,power ? '#ffb14f' : '#8b789e');
  pixel(-6,-5,12,10,power ? '#ffbf68' : '#8b789e');
  pixel(-6,1,12,5,PAPER);
  pixel(-3,-1,6,5,PAPER);
  for(const side of [-1,1]) {
    pixel(side*4-1,-3,2,Math.sin(t*2)>.95?1:3,INK);
    pixel(side*6-1,0,2,1,'#ff5789');
  }
  pixel(-2,0,4,2,INK);
  pixel(-1,2,2,1,INK);
  if (power) pixel(-1,3,2,2,'#ff6483');
  ctx.restore();
}

function desktop(c,L,t) {
  const a=L.win;
  const x=a.x+2, y=a.y+a.barH, w=a.w-4, h=a.h-a.barH-2;
  c.save();
  c.beginPath(); c.rect(x,y,w,h); c.clip();
  const hue=c.createLinearGradient(0,y,0,y+h);
  hue.addColorStop(0,'#3a2f70');
  hue.addColorStop(.72,'#965899');
  hue.addColorStop(1,'#37346d');
  c.fillStyle=hue;
  c.fillRect(x,y,w,h);
  const unit=Math.max(2,Math.min(w,h)/105);
  c.save();
  c.translate(x+w*.72,y+h*.69);
  c.fillStyle='#ffab99';
  c.beginPath(); c.arc(0,0,unit*15,0,TAU); c.fill();
  c.fillStyle='#724183';
  for(let j=0;j<5;j++) c.fillRect(-unit*15,j*3*unit,unit*30,unit*(j+1)*.35);
  c.restore();
  for (let i=0;i<55;i++) {
    const u=x+w*(i*59%61)/61,v=y+h*(i*93%67)/67;
    c.fillStyle=i%2 ? '#fff1b599' : '#cdbdff99';
    c.fillRect(u,v,unit*.6,unit*.6);
    if(i%11===0) {
      c.fillRect(u-unit,v,unit*2.7,unit*.6);
      c.fillRect(u,v-unit,unit*.6,unit*2.7);
    }
  }
  for (let i=0;i<7;i++) {
    const u=x+(i*83+t*8)%(w+96)-68;
    const v=y+h*(.12+(i*23%71)/100);
    c.fillStyle='#ffdfed25';
    c.fillRect(u,v,unit*19,unit*2);
    c.fillRect(u+unit*4,v-unit*2,unit*8,unit*2);
  }
  for (let i=0;i<32;i++) {
    const u=x+i*w/32, v=y+h*(.92-(i*31%13)/93);
    c.fillStyle='#28214cdc';
    c.fillRect(u,v,w/32+1,h*.24);
    c.fillStyle=i%4 ? '#eeb484' : '#52e6ff';
    for(let k=0;k<4;k++) c.fillRect(u+unit,v+unit*(2+k*3),unit,unit);
  }
  c.fillStyle='#26184c60';
  c.fillRect(x,y,w,h);
  c.restore();
}

// Pause at both ends of the dock. The pup watches her player pack the next delivery.
function dock(c, L, S, edge, t) {
  const width = Math.min(edge * .52, L.h * .24);
  const stride = Math.sin(t * 12);
  const route = (t * .27) % 2;
  const distance = Math.min(1, Math.max(0, (route % 1 - .19) * 1.65));
  const onDuty = distance > 0 && distance < 1;
  const x = edge * (.32 + .36 * (route < 1 ? distance : 1 - distance));
  const y = L.h * .96;
  c.save();
  c.translate(x, y);
  if (route > .89 && route < 1.89) c.scale(-1, 1);
  const lift = onDuty ? Math.max(0, stride) * width * .09 : 0;
  const frame = onDuty ? (stride > 0 ? 2 : 1) : S.tray.length || S.treats < 2 ? 3 : 0;
  c.fillStyle = '#16072770';
  c.beginPath();
  c.ellipse(0, 0, width * .4 - lift, width * .07, 0, 0, TAU);
  c.fill();
  const drawn = postdog.draw(c, frame, 0, -width * .47 - lift, width);
  c.restore();
  return drawn;
}
function courier(c,L,S,time) {
  const edge=Math.min(L.win.x,L.w-L.win.x-L.win.w);
  if (edge<125 || L.w<L.h) return;
  const t=REDUCED ? 0 : time;
  if (dock(c, L, S, edge, t)) return;
  const k=Math.min(5,edge/70);
  c.save();
  c.translate(Math.round(edge*.48),Math.round(L.h*.46+Math.sin(t*2)*k));
  c.scale(k,k);
  const red='#f14c60',orange='#ff9265',blue='#7ad2ed';
  function block(x,y,w,h,color){ c.fillStyle=color;c.fillRect(x,y,w,h); }
  for (let j=0;j<8;j++) {
    const n=(j*17+Math.floor(t*10))%22;
    block(-18-n,1+(j*11%9),4,1,j%2?blue:orange);
  }
  puppy(c,-1,-3,1,t,true);
  // Rudder, fuselage, wing struts and spinning propeller.
  block(-23,-4,5,10,INK);block(-22,-3,3,8,red);
  block(-22,2,37,6,INK);block(-15,5,29,6,INK);
  block(-22,3,33,4,red);block(-14,6,26,4,red);block(-11,4,20,1,orange);
  block(-15,-10,1,15,INK);block(10,-10,1,15,INK);
  block(-18,-13,35,4,INK);block(-17,-12,33,2,orange);
  block(-11,6,20,5,INK);block(-10,7,18,3,orange);block(-9,9,16,1,red);
  const spin=3+Math.round(Math.abs(Math.sin(t*24))*10);
  block(14,4-spin,2,spin*2,PAPER);block(12,2,6,5,INK);block(13,3,4,3,'#ffc044');
  for(const x of [-7,6]){
    block(x,11,1,4,INK);block(x-2,14,5,4,INK);block(x-1,15,3,2,'#9ba6d7');
  }
  c.restore();
  c.save();c.translate(L.w-edge*.5,L.h*.47);c.scale(k,k);
  for(let i=2;i>=0;i--){
    c.save();c.translate(0,i*7+Math.sin(t+i)*1.5);c.rotate((1-i)*.22);
    block(-19,-14,38,25,INK);block(-18,-13,36,23,[PAPER,blue,orange][i]);
    for(let j=0;j<16;j++) {
      const d=Math.floor(j*.68);
      block(j-17,d-12,2,2,'#986787');block(15-j,d-12,2,2,'#986787');
    }
    block(-3,-4,6,5,red);block(-2,1,4,1,red);block(10,-11,5,5,red);block(11,-10,3,3,PAPER);
    c.restore();
  }
  c.restore();
}

// Airmail sleeves, torn edges and the brass cancellation mark.
function postmark(ctx,R,mail,time,fever=false) {
  const {tray,ss,gap}=R.L;
  ctx.save();
  ctx.beginPath(); roundRect(ctx,tray.x,tray.y,tray.w,tray.h,17);ctx.clip();
  for(let j=-2;j<tray.w/14+2;j++){
    for(const y of [tray.y, tray.y+tray.h-6]){
      const x=tray.x+j*14;
      ctx.fillStyle=j%2?'#247bc9':'#e02b4f';
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+9,y);ctx.lineTo(x+5,y+6);ctx.lineTo(x-4,y+6);ctx.fill();
    }
  }
  const seam=tray.x+10+(ss+gap)*3-gap/2;
  ctx.strokeStyle=fever?'#e8a020':'#ad7663';ctx.lineWidth=2;ctx.setLineDash([3,3]);
  ctx.beginPath();ctx.moveTo(seam,tray.y);ctx.lineTo(seam,tray.y+tray.h);ctx.stroke();ctx.setLineDash([]);
  for(let j=0;j<3;j++) {
    const p=slotPos(R,j), kind=mail.order[j];
    if(kind==null||mail.slots[j]) continue;
    if (fever) {
      drawGlow(ctx, p.x, p.y, ss * 0.78, '#ffd84d', 0.42 + 0.14 * Math.sin(time * 6 + j));
    }
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(.05*Math.sin(time*4+j));
    const z=ss*.48;
    ctx.fillStyle=fever ? '#b56c18' : '#164f78';
    ctx.fillRect(-z,-z,2*z,2*z);
    for(let k=0;k<4;k++){
      ctx.rotate(Math.PI/2);
      for(let l=0;l<7;l++){
        ctx.fillStyle=PAPER;ctx.beginPath();ctx.arc(-z+(l+.5)*z/3.5,-z,z*.075,0,TAU);ctx.fill();
      }
    }
    tab(ctx,kind,0,0,ss*.79,{lift:0});
    ctx.restore();
  }
  ctx.restore();
}

function meter(ctx,L,S,t) {
  const bar = L.shelf;
  if (S.shelf.length) return;
  const x=L.tray.x+4, w=L.tray.w-8, y=bar.y + bar.h/2;
  const size=Math.min(14,bar.h*.38,w/20);
  ctx.save();
  ctx.fillStyle='#160e3aed';
  roundRect(ctx,x,y-size*1.25,w,size*2.4,size);ctx.fill();
  ctx.strokeStyle='#8870b7';
  ctx.lineWidth=1.5; ctx.stroke();
  puppy(ctx,x+size*2.1,y,Math.min(bar.h/21,size/7),t,S.treats===2);
  ctx.fillStyle=S.treats===2?'#8affd3':PAPER;
  ctx.font='800 '+Math.floor(size)+'px '+MONO;
  ctx.textBaseline='middle'; ctx.textAlign='center';
  ctx.fillText(S.mail ? S.treats===2?'TAP STAMP TO FETCH':'SHIP '+(2-S.treats)+' TO REFILL' : S.treats===2?'TAP A PAIR TO FETCH':'CLOSE '+(2-S.treats)+' TO REFILL',x+w*.51,y+1);
  for(let j=0;j<2;j++) {
    const px=x+w-size*(3.5-j*1.5);
    ctx.fillStyle=j<S.treats ? '#ffbe65' : '#533c72';
    roundRect(ctx,px,y-size*.5,size*1.1,size,size*.24);
    ctx.fill();
    ctx.fillStyle=INK;
    ctx.fillRect(px+size*.25,y-2,2,2);
    ctx.fillRect(px+size*.68,y+1,2,2);
  }
  ctx.restore();
}

export function draw(R, S, dt, { time = 0, wallpaperId = 'grid', hover = null, guides = false, attract = false, rush = null } = {}) {
  const { ctx, L } = R;
  if (!L) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(wallpaper(R, wallpaperId, time), 0, 0);
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  ctx.save();
  R.shake.apply(ctx, L.w / 2, L.h / 2);

  // the browser window / vintage airmail wooden sorting cabinet
  const { win } = L;
  const expressFever = Boolean(S.mail?.fever);
  if (S.mail) {
    if (wallpaperId === 'grid') {
      if (!rooftop.draw(ctx, 0, 0, L.w, L.h, 0.5, 0.45)) port.draw(ctx, 0, 0, L.w, L.h);
      drawVignette(ctx, L.w, L.h, '#1c1230', 0.34);
    }
    if (expressFever && !attract) drawSpeedLines(ctx, L.w, L.h, time, '#ffd859', 0.36);
    R.motes.draw(ctx, L.w, L.h, expressFever ? 0.72 : 0.46);
    courier(ctx,L,S,time);
  }
  if (S.mail) {
    // Charming warm vintage airmail wooden sorting cabinet
    drawRimPanel(ctx, win.x - 4, win.y - 3, win.w + 8, win.h + 8, 20, {
      fill: 'rgba(104, 58, 34, 0.94)',
      border: expressFever ? '#ffe066' : '#f3c57b',
      glow: expressFever ? '#ffc933' : '#b86832',
      bevel: true,
    });
    // Warm honey-cedar wood backing inside the cabinet
    const wood = ctx.createLinearGradient(win.x, win.y + win.barH, win.x, win.y + win.h);
    wood.addColorStop(0, '#784428');
    wood.addColorStop(0.5, '#5a321e');
    wood.addColorStop(1, '#3d2115');
    ctx.fillStyle = wood; roundRect(ctx, win.x + 2, win.y + win.barH, win.w - 4, win.h - win.barH - 2, 14); ctx.fill();
    // Subtle wooden cubby slats
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 226, 174, 0.1)';
    ctx.lineWidth = 1.5;
    for (let k = 1; k <= 5; k++) {
      const sy = win.y + win.barH + (win.h - win.barH) * (k / 6);
      ctx.beginPath(); ctx.moveTo(win.x + 10, sy); ctx.lineTo(win.x + win.w - 10, sy); ctx.stroke();
    }
    ctx.restore();
    // Cream airmail header band with red-white-blue stripes along the top lip
    ctx.fillStyle = '#fff5df'; roundRect(ctx, win.x, win.y, win.w, win.barH, 16); ctx.fill(); ctx.fillRect(win.x, win.y + win.barH - 10, win.w, 10);
    ctx.save();
    ctx.beginPath(); roundRect(ctx, win.x, win.y, win.w, 7, 14); ctx.clip();
    for (let sx = win.x - 16; sx < win.x + win.w + 16; sx += 16) {
      ctx.fillStyle = ((sx / 16) | 0) % 2 ? '#237bc9' : '#e02d4f';
      ctx.beginPath(); ctx.moveTo(sx, win.y); ctx.lineTo(sx + 10, win.y); ctx.lineTo(sx + 5, win.y + 7); ctx.lineTo(sx - 5, win.y + 7); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#3b1f12'; roundRect(ctx, win.x, win.y, win.w, win.h, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(win.x, win.y + win.barH); ctx.lineTo(win.x + win.w, win.y + win.barH); ctx.stroke();
  } else {
    ctx.fillStyle = INK; roundRect(ctx, win.x, win.y + 6, win.w, win.h, 18); ctx.fill();
    ctx.fillStyle = 'rgba(28, 16, 70, .94)'; roundRect(ctx, win.x, win.y, win.w, win.h, 18); ctx.fill();
    desktop(ctx,L,REDUCED?0:time);
    ctx.fillStyle = PAPER; roundRect(ctx, win.x, win.y, win.w, win.barH, 18); ctx.fill(); ctx.fillRect(win.x, win.y + win.barH - 10, win.w, 10);
    ctx.lineWidth = 3; ctx.strokeStyle = INK; roundRect(ctx, win.x, win.y, win.w, win.h, 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(win.x, win.y + win.barH); ctx.lineTo(win.x + win.w, win.y + win.barH); ctx.stroke();
  }
  ['#ff5a5f', '#ffc933', '#3ff0c3'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(win.x + 16 + i * 15, win.y + win.barH / 2, win.barH * 0.2, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); });
  if(S.mail && rush==null && win.w>255) {
    ctx.font='900 '+Math.round(win.barH*.47)+'px '+MONO;
    ctx.fillStyle='#184c79'; ctx.textAlign='left';ctx.textBaseline='middle';
    const next=S.mail.jobs[S.closed+1];
    if(next && win.w>=313) {
      ctx.fillText('NEXT',win.x+62,win.y+win.barH/2+1);
      next.forEach((kind,j)=>tab(ctx,kind,win.x+105+j*win.barH,win.y+win.barH*.47,win.barH*.79,{lift:1}));
    } else ctx.fillText('PUPPY POST',win.x+62,win.y+win.barH/2+1,win.w-192);
  }
  const open = S.tiles.filter((t) => t.where === 'board' || t.where === 'shelf').length + S.tray.length;
  ctx.fillStyle = INK; ctx.font = `800 ${Math.round(win.barH * 0.5)}px ${MONO}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(`${open} tab${open === 1 ? '' : 's'} open`, win.x + win.w - 14, win.y + win.barH / 2 + 1);
  if (rush != null) { ctx.textAlign = 'left'; ctx.fillStyle = rush < 15 && Math.floor(time * 3) % 2 ? '#d6124f' : INK; ctx.fillText(`⏱ ${Math.ceil(rush)}s`, win.x + 62, win.y + win.barH / 2 + 1); }

  if (guides && S.comboT > 0) {
    // Use the seam below the browser title for the four-second chain window.
    const width = (win.w - 6) * S.comboT / TUNE.comboWindow;
    ctx.fillStyle = '#ffcb35';
    ctx.fillRect(win.x + 3, win.y + win.barH - 2, width, 4);
  }

  const mail = S.mail ? pigeonholes(S) : null;
  const danger = mail ? mail.overflow.length>=3 : S.tray.length >= TRAY - 2;
  const pairs = new Set();
  if (mail && (S.level<=2 || S.closed<2 || danger || expressFever || attract)) mail.order.forEach((k,i)=>{if (!mail.slots[i]) pairs.add(k);});
  if (!mail && guides && danger && S.tray.length < TRAY) {
    const seen = new Set();
    for (const id of S.tray) {
      const kind = S.tiles[id - 1].kind;
      if (seen.has(kind)) pairs.add(kind);
      seen.add(kind);
    }
  }
  function check(x, y, size) {
    ctx.save();
    ctx.translate(x + size * .30, y - size * .30);
    ctx.scale(size / 48, size / 48);
    ctx.fillStyle = '#ffcb35'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-1, 4); ctx.lineTo(5, -4); ctx.stroke();
    ctx.restore();
  }

  // the pile
  const on = S.tiles.filter((t) => t.where === 'board').sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  const s = L.ts * 0.94;
  for (const t of on) {
    const p = tilePos(R, t);
    const free = isFree(S, t);
    const covered = R.cover.get(t.id) || 0;
    const state = free ? 'free' : R.hideDeep && covered >= 2 ? 'hidden' : 'blocked';
    const wob = R.wobble.get(t.id);
    const ox = wob ? Math.sin(wob * 40) * wob * 18 : 0;
    if (free && mail && expressFever && pairs.has(t.kind)) {
      drawGlow(ctx, p.x, p.y, s * 0.85, '#ffd854', 0.36 + 0.12 * Math.sin(time * 6 + t.id));
    }
    const glow = hover && hover.id === t.id && free ? 0.9 : 0;
    tab(ctx, t.kind, p.x + ox, p.y, s, { state, lift: Math.max(2, L.lift * 1.2), glow });
    if (free && pairs.has(t.kind)) check(p.x, p.y, s);
  }

  // the taskbar / airmail dispatch tray
  const { tray, ss, gap } = L;
  if (mail) {
    drawRimPanel(ctx, tray.x - 2, tray.y - 2, tray.w + 4, tray.h + 4, 18, {
      fill: danger ? '#ffe0ea' : expressFever ? '#fff6d6' : '#fff7e6',
      border: danger && (REDUCED || Math.floor(time * 4) % 2) ? '#ff4da6' : expressFever ? '#ffd24a' : '#4a2916',
      glow: expressFever ? '#ffcf38' : '#7a4522',
      bevel: true,
    });
  } else {
    ctx.fillStyle = INK; roundRect(ctx, tray.x, tray.y + 5, tray.w, tray.h, 18); ctx.fill();
    ctx.fillStyle = danger ? '#ffe0ea' : PAPER; roundRect(ctx, tray.x, tray.y, tray.w, tray.h, 18); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = danger && (REDUCED || Math.floor(time * 4) % 2) ? '#ff4da6' : INK; ctx.stroke();
  }
  for (let i = 0; i < TRAY; i++) {
    const p = slotPos(R, i);
    ctx.fillStyle = 'rgba(23, 10, 54, .08)'; roundRect(ctx, p.x - ss / 2, p.y - ss / 2, ss, ss, ss * 0.2); ctx.fill();
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(23, 10, 54, .3)'; ctx.stroke(); ctx.setLineDash([]);
  }
  if (mail) postmark(ctx,R,mail,REDUCED ? 0 : time,expressFever);
  if (guides) meter(ctx,L,S,REDUCED ? 0 : time);
  // the shelf (when tabs are parked on it)
  if (S.shelf.length) {
    const sh = L.shelf;
    ctx.fillStyle = 'rgba(255, 250, 240, .16)'; roundRect(ctx, sh.x - 6, sh.y - 2, SHELF * (sh.s + 6) + 6, sh.h + 4, 12); ctx.fill();
    ctx.fillStyle = PAPER; ctx.font = `800 10px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('SHELF', sh.x - 4, sh.y - 4);
  }
  // tabs on their way, in the taskbar, on the shelf
  const k = 1 - Math.exp(-dt * 18);
  const place = (id, tx, ty, ts) => {
    let v = R.vis.get(id);
    if (!v) { v = { x: tx, y: ty, s: ts }; R.vis.set(id, v); }
    v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; v.s += (ts - v.s) * k;
    return v;
  };
  S.shelf.forEach((id, i) => {
    const p = shelfPos(R, i), v = place(id, p.x, p.y, L.shelf.s);
    const kind = S.tiles[id - 1].kind;
    tab(ctx, kind, v.x, v.y, v.s, { lift: 3, glow: hover?.id === id ? .9 : 0 });
    if (pairs.has(kind)) check(v.x, v.y, v.s);
  });
  S.tray.forEach((id,i)=>{
    const pos = mail ? mail.all.indexOf(id) : i;
    const p = slotPos(R,pos), v=place(id,p.x,p.y,ss*.92);
    const kind = S.tiles[id-1].kind;
    tab(ctx,kind,v.x,v.y,v.s,{ lift:3 });
    if (mail && pos<3) {
      ctx.save();ctx.translate(v.x,v.y);ctx.rotate(-.35);
      ctx.lineWidth=ss*.063;ctx.strokeStyle='#f9fffd';
      ctx.beginPath();ctx.arc(0,0,.41*ss,0,TAU);ctx.stroke();
      ctx.strokeStyle='#0e714c';ctx.lineWidth=ss*.041;ctx.stroke();
      ctx.fillStyle='#0e714c';ctx.fillRect(-ss*.51,-ss*.15,ss*1.02,ss*.3);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 '+Math.round(ss*.223)+'px '+MONO; ctx.fillStyle=PAPER;ctx.fillText('OK',0,1);ctx.restore();
    }
    if (!mail && guides && S.treats===2 && S.tray.filter(k=>S.tiles[k-1].kind===kind).length===2) {
      ctx.strokeStyle='#0d886f';
      ctx.lineWidth=3;
      roundRect(ctx,v.x-ss/2,v.y-ss/2,ss,ss,ss*.2);ctx.stroke();
      const a=REDUCED ? 0 : Math.sin(time*6)*ss*.052;
      ctx.fillStyle='#0a6954';
      star(ctx,v.x+ss*.37,v.y+ss*.36+a,ss*.22,ss*.13,5);ctx.fill();
      ctx.fillStyle='#9affd1';
      star(ctx,v.x+ss*.37,v.y+ss*.36+a,ss*.15,ss*.08,5);ctx.fill();
    }
  });

  // three alike, coming together and popping
  for (let i = R.pops.length - 1; i >= 0; i--) {
    const pop = R.pops[i];
    pop.t += dt;
    const q = clamp(pop.t / 0.22, 0, 1);
    for (const m of pop.from) {
      const x = m.x + (pop.cx - m.x) * ease.inCubic(q), y = m.y + (pop.cy - m.y) * ease.inCubic(q);
      tab(ctx, m.kind ?? pop.kind, x, y, m.s * (1 + 0.25 * Math.sin(q * Math.PI)), { lift: 3 });
    }
    if (q >= 1 && !pop.burst) {
      pop.burst = true;
      const color = KINDS[pop.kind].color;
      R.parts.burst({ x: pop.cx, y: pop.cy, count: 26, speed: [100, 380], life: [0.4, 0.9], size: [4, 9], colors: [color, PAPER, '#ffc933'], shape: 'star', spin: 8, drag: 2.5 });
      R.parts.burst({ x: pop.cx, y: pop.cy, count: 1, speed: [0, 0], life: [0.4, 0.4], size: [ss * 0.6, ss * 0.6], colors: [PAPER], shape: 'ring', grow: ss * 3 });
      R.floats.add({ x: pop.cx, y: pop.cy - ss * 0.7, text: `+${pop.pts}${pop.combo > 1 ? ` x${pop.combo}` : ''}`, color, size: 24 + pop.combo * 2, life: 0.95, rise: 56, font: `900 1em ${DISPLAY}` });
      R.shake.kick(0.08 + pop.combo * 0.04);
      R.pops.splice(i, 1);
    }
  }

  if (R.fetch && R.fetch.age < .5 && !REDUCED) {
    const p=R.fetch.age/.5;
    const u=R.fetch.x+(tray.x+tray.w/2-R.fetch.x)*p;
    const v=R.fetch.y+(tray.y-R.fetch.y)*p-Math.sin(p*Math.PI)*60;
    drawGlow(ctx, u, v, ss * 0.9, '#8affd4', 0.45);
    if (S.mail) {
      ctx.save();
      ctx.translate(u, v);
      if (R.fetch.x > tray.x + tray.w / 2) ctx.scale(-1, 1);
      if (!postdog.draw(ctx, p > .12 && p < .84 ? 2 : 1, 0, 0, ss * 1.42)) puppy(ctx,0,0,ss/19,time,true);
      ctx.restore();
    } else puppy(ctx,u,v,ss/19,time,true);
    R.fetch.age += dt;
  }
  // Fluttering paper airmail letters soaring out on delivery
  for (const lt of R.letters) {
    const prog = 1 - lt.life / lt.max;
    const a = prog > 0.7 ? clamp(1 - (prog - 0.7) / 0.3, 0, 1) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(lt.x, lt.y);
    ctx.rotate(lt.rot + Math.sin(prog * 10 + lt.seed) * 0.28);
    const w = lt.s, h = lt.s * 0.68;
    ctx.fillStyle = '#fff9eb'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w / 2 + 2, -h / 2 + 2); ctx.lineTo(0, h * 0.08); ctx.lineTo(w / 2 - 2, -h / 2 + 2);
    ctx.strokeStyle = '#d43652'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#d43652'; ctx.beginPath(); ctx.arc(0, h * 0.08, 3.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Animated crimson & gold wax-seal stamp slams
  for (const sl of R.seals) {
    const prog = 1 - sl.life / sl.max;
    const sc = prog < 0.16 ? lerp(2.2, 0.94, ease.outCubic(prog / 0.16)) : prog < 0.28 ? lerp(0.94, 1, (prog - 0.16) / 0.12) : 1;
    const a = prog > 0.68 ? clamp(1 - (prog - 0.68) / 0.32, 0, 1) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(sl.x, sl.y);
    ctx.rotate(sl.rot);
    ctx.scale(sc, sc);
    drawStarburst(ctx, 0, 0, sl.r, 12, sl.gold ? '#e8a01a' : '#c9233e', '#4d0c1a', prog * 0.25);
    ctx.fillStyle = sl.gold ? '#ffd954' : '#e8344f';
    ctx.beginPath(); ctx.arc(0, 0, sl.r * 0.64, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff5db'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fffaf0';
    ctx.font = `900 ${Math.round(sl.r * 0.56)}px ${DISPLAY}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sl.gold ? '★' : '✓', 0, 1);
    ctx.restore();
  }
  R.parts.draw(ctx);
  R.floats.draw(ctx);
  ctx.restore();
  if (attract) { ctx.fillStyle = 'rgba(15, 8, 38, .45)'; ctx.fillRect(0, 0, L.w, L.h); }
  R.flashFx.draw(ctx, L.w, L.h);
  R.callouts.draw(ctx, L.w, L.h);
  if (R.flash > 0 && !REDUCED) { ctx.globalAlpha = Math.min(0.45, R.flash); ctx.fillStyle = '#ff4da6'; ctx.fillRect(0, 0, L.w, L.h); ctx.globalAlpha = 1; }
}

// ---------- effects ----------
export const fx = {
  fetch(R,from) {
    R.fetch={x:from.x,y:from.y,age:0};
    R.parts.burst({x:from.x,y:from.y,count:28,speed:[70,240],life:[.35,.7],size:[3,7],colors:['#6bfddd','#ffd954',PAPER],shape:'star',spin:5});
  },
  pick(R, S, e, from) {
    if (!R.vis.has(e.id) && from) R.vis.set(e.id, { x: from.x, y: from.y, s: R.L.ts * 0.94 });
    if (from) R.parts.burst({ x: from.x, y: from.y, count: 6, speed: [40, 140], life: [0.2, 0.45], size: [3, 6], colors: [KINDS[e.kind].color, PAPER], drag: 4 });
  },
  triple(R, e) {
    const from = e.ids.map((id) => R.vis.get(id) || { x: R.L.tray.x + R.L.tray.w / 2, y: R.L.tray.y, s: R.L.ss });
    for (const id of e.ids) R.vis.delete(id);
    const mid = from[1] || from[0];
    R.pops.push({ kind: e.kind, from: from.map((v,j) => ({ ...v, kind:e.kinds?.[j] })), cx: mid.x, cy: mid.y, t: 0, pts: e.pts, combo: e.combo });
    if (REWORK && e.kinds) {
      R.seals.push({ x: mid.x, y: mid.y, r: Math.max(24, R.L.ss * 0.56), rot: -0.18 + (e.combo % 3) * 0.14, gold: Boolean(e.expressFever), life: 0.95, max: 0.95 });
      for (let k = 0; k < (e.expressFever ? 4 : 2); k++) {
        R.letters.push({
          x: mid.x + (k - 1) * 18, y: mid.y - 8,
          vx: (k - 1.2) * 58 + (k % 2 ? 22 : -22), vy: -120 - k * 24,
          rot: (k - 1) * 0.3, s: Math.max(22, R.L.ss * 0.52), seed: k * 2.1, life: 1.05, max: 1.05,
        });
      }
      if (e.expressIgnited) {
        R.hitstop.hit(0.065);
        R.flashFx.trigger('#ffd954', 0.32, 0.24);
        R.shake.kick(0.35);
        R.callouts.show('EXPRESS DISPATCH!', { color: '#ffd954', sub: '2× PARCEL TIPS · INSTANT PUP FETCH!', life: 1.2, size: 32, yRatio: 0.22 });
      } else if (e.expressFever) {
        R.hitstop.hit(0.038);
        R.flashFx.trigger('#ffe27a', 0.16, 0.15);
        if (e.expressStreak >= 4) {
          R.callouts.show(`PRIORITY ×${e.expressStreak}!`, { color: '#ffe066', sub: `+${fmt(e.pts)} EXPRESS PARCEL`, life: 0.95, size: 28, yRatio: 0.24 });
        }
      }
    }
  },
  blocked(R, id) { R.wobble.set(id, 0.3); },
  full(R) { R.shake.kick(0.6); R.flash = 0.35; },
  clear(R) {
    const { L } = R;
    for (let i = 0; i < 4; i++) R.parts.burst({ x: L.w * (0.2 + i * 0.2), y: L.h * 0.35, count: 26, speed: [140, 460], life: [0.8, 1.6], size: [5, 10], colors: ['#ffc933', '#ff4da6', '#3ff0c3', '#59c8ff', PAPER], gravity: 420, shape: 'square', spin: 10, angle: [-Math.PI * 0.95, -Math.PI * 0.05] });
    R.floats.add({ x: L.w / 2, y: L.by + L.bh * 0.4, text: 'ALL CLOSED!', color: '#3ff0c3', size: 40, life: 1.6, rise: 30, font: `900 1em ${DISPLAY}` });
  },
  shuffle(R, S) { for (const t of S.tiles) if (t.where === 'board') R.wobble.set(t.id, 0.22); R.parts.burst({ x: R.L.bx + R.L.bw / 2, y: R.L.by + R.L.bh / 2, count: 30, speed: [100, 420], life: [0.4, 0.8], size: [3, 7], colors: ['#cdb8ff', PAPER], shape: 'spark' }); },
  update(R, dt) {
    R.parts.update(dt); R.floats.update(dt); R.shake.update(dt);
    R.flashFx.update(dt); R.callouts.update(dt); R.motes.update(dt, 1);
    for (let i = R.seals.length - 1; i >= 0; i--) {
      R.seals[i].life -= dt;
      if (R.seals[i].life <= 0) R.seals.splice(i, 1);
    }
    for (let i = R.letters.length - 1; i >= 0; i--) {
      const lt = R.letters[i];
      lt.life -= dt;
      lt.x += lt.vx * dt;
      lt.y += lt.vy * dt;
      lt.vy += 60 * dt;
      if (lt.life <= 0) R.letters.splice(i, 1);
    }
    R.flash = Math.max(0, R.flash - dt * 2);
    for (const [id, v] of R.wobble) { const n = v - dt; if (n <= 0) R.wobble.delete(id); else R.wobble.set(id, n); }
  },
  reset(R) {
    R.fetch=null; R.vis.clear(); R.pops.length = 0; R.parts.clear(); R.floats.clear();
    R.flashFx.clear(); R.callouts.clear(); R.hitstop.clear(); R.seals.length = 0; R.letters.length = 0;
    R.wobble.clear(); R.flash = 0;
  },
};
