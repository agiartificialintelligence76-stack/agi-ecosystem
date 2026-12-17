import { cast } from '../kit/cast.js';
import { drawGlow, ease, rgba } from '../kit/fx.js';
import { BUGS } from './swarm.js';
import { MID } from './table.js';

const villains = cast('overclock');

// Four cels per chassis. Cover, wind-up and recoil are telegraphs, driven
// by the salvo and collision timers rather than a looping animation.
function invader(c, g, t, bug) {
  const action = g.blink ? 3 : g.next <= .26 ? 2 : g.next <= .66 ? 1 : 0;
  const side = [[151,119,145,146], [132,115,139,131], [164,129,143,152]][g.stage][action];
  c.save();
  if (action === 2) {
    c.strokeStyle = bug.accent;
    c.lineWidth = 4;
    c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.stroke();
  }
  c.rotate(t ? Math.sin(t * 5) * .055 : 0);
  const shown = villains.draw(c, g.stage * 4 + action, 0, 0, side);
  c.restore();
  return shown;
}

const ink='#1e0c32';
const paper='#fff6c5';
const TAU=Math.PI*2;
function poly(c,fill,p,w=5) {
  c.beginPath();
  for(let i=0;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath();
  c.lineWidth=w; c.strokeStyle=ink; c.stroke(); c.fillStyle=fill; c.fill();
}
function dot(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
}
function fallback(c,g,t,tone,hi) {
  for (const s of [-1,1]) {
    c.save();
    c.scale(s,1);
    if (g.stage===1) {
      for(let i=0;i<3;i++) {
        c.beginPath(); c.moveTo(10+i*10,14);
        c.bezierCurveTo(i*24,47,29+18*i,36,15+i*21+Math.cos(t*9+i)*9,61-i*8);
        c.lineWidth=13-i; c.strokeStyle=ink; c.stroke();
        c.lineWidth=7-i; c.strokeStyle=tone; c.stroke();
      }
    } else if (g.stage===2) {
      c.save(); c.rotate(Math.sin(t*13)*.15);
      poly(c,tone,[16,2,45,-41,87,-52,63,8,71,35,26,26]);
      poly(c,hi,[27,-6,52,-28,69,-37,57,-12,28,4],3);
      poly(c,hi,[33,15,52,9,57,23,36,19],3);
      c.restore();
    } else {
      c.save();
      c.translate(36,0); c.rotate(Math.sin(t*5)*.14);
      poly(c,'#6b459c',[0,-8,27,-7,38,23,28,30,-3,18]);
      poly(c,tone,[14,-6,10,-33,27,-45,27,-22,40,-33,45,-19,38,2,25,8]);
      poly(c,hi,[14,-19,14,-31,24,-39,22,-27],1);
      c.restore();
    }
    const wig=Math.sin(t*6)*5;
    c.strokeStyle=ink; c.lineWidth=10;
    c.beginPath(); c.moveTo(16,-26); c.lineTo(37+wig,-49); c.stroke();
    dot(c,37+wig,-49,8,ink); dot(c,37+wig,-49,5,hi);
    c.restore();
  }
  poly(c,tone,[-44,-17,-26,-37,25,-37,44,-17,44,18,22,37,-22,37,-44,18],7);
  poly(c,ink,[-35,-12,-21,-20,21,-20,35,-12,32,11,17,16,-17,16,-33,11],3);
  for (const s of [-1,1]) {
    c.save(); c.scale(s,1);
    poly(c,g.blink?'#ff416a':hi,[5,-1,27,-9,23,5,10,7],1);
    c.fillStyle=paper; c.fillRect(9,-1,6,5); c.fillRect(8,-34,16,5);
    if(g.stage===2) poly(c,hi,[5,23,18,21,9,41],3);
    c.restore();
  }
  for(let i=-1;i<=1;i++) {
    c.fillStyle=ink; c.fillRect(i*7-2,22,4,9);
  }
}
function bot(c, g, t, bug) {
  const tone = g.blink ? paper : bug.tone;
  const dmgRatio = 1 - g.hp / Math.max(1, bug.hp);
  c.save(); c.translate(g.x, g.y);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // Dynamic boss core aura & fracture glow scaling with missing HP
  drawGlow(c, 0, 0, 92 + dmgRatio * 48, g.stagger > 0 ? '#ffc933' : bug.tone, 0.28 + dmgRatio * 0.28);
  if (g.stagger > 0) {
    c.save();
    c.strokeStyle = '#ffc933'; c.lineWidth = 4; c.setLineDash([12, 10]);
    c.rotate(t * 5);
    c.beginPath(); c.arc(0, 0, 68, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.restore();
  }
  if (!invader(c, g, t, bug)) fallback(c, g, t, tone, bug.accent);
  // Glowing boss core fracture seams when damaged
  if (dmgRatio > 0.05) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = g.stagger > 0 ? '#fff5a8' : '#ffc933';
    c.lineWidth = 2.5 + dmgRatio * 2.5;
    const rays = Math.min(6, 2 + Math.ceil(dmgRatio * 4));
    for (let i = 0; i < rays; i++) {
      const a = i * (TAU / rays) + 0.4;
      const len = 18 + dmgRatio * 28;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a - 0.15) * len * 0.55, Math.sin(a - 0.15) * len * 0.55);
      c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      c.stroke();
    }
    drawGlow(c, 0, 0, 26 + dmgRatio * 20, '#fff5b8', 0.45 + dmgRatio * 0.3);
    c.restore();
  }
  c.translate(0, -85);
  c.fillStyle = ink; c.beginPath(); c.roundRect(-68, -18, 136, 37, 10); c.fill();
  c.strokeStyle = g.stagger > 0 ? '#ffc933' : bug.accent; c.lineWidth = 2; c.stroke();
  c.fillStyle = paper; c.textAlign = 'center'; c.font = "900 15px 'AK Mono',monospace";
  c.fillText(g.stagger > 0 ? 'STAGGERED!' : bug.name, 0, 0);
  for (let i = 0; i < bug.hp; i++) {
    c.fillStyle = i < g.hp ? tone : '#41305c';
    c.fillRect(-56 + (i * 112) / bug.hp, 6, 112 / bug.hp - 2, 6);
  }
  c.restore();
}
export function insects(c, S, reduced) {
  const g = S.swarm, bug = BUGS[g.stage], t = reduced ? 0 : S.t;
  c.save();
  // Boss shockwave rings
  for (const w of g.waves || []) {
    const k = Math.min(1, w.t / w.life), e = ease.outCubic(k);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(w.color, (1 - k) * 0.85);
    c.lineWidth = 10 * (1 - k) + 2;
    c.beginPath(); c.arc(w.x, w.y, 24 + w.max * e, 0, TAU); c.stroke();
    c.restore();
  }
  if (g.hp) bot(c, g, t, bug);
  else if (g.wait > .42) {
    const k = (1.12 - g.wait) / .7;
    c.save(); c.translate(g.x, g.y);
    c.globalAlpha = 1 - k;
    if (!reduced) {
      c.translate(0, k * (268 * k - 140));
      c.rotate(k * .95);
    }
    villains.draw(c, 4 * g.stage + 3, 0, 0, 150);
    c.restore();
  }
  for (const shot of g.slots) {
    const color=shot.back?'#62ffd1':shot.y>865?paper:bug.tone;
    if(!shot.back) {
      c.fillStyle='#100a32ab';
      const x=MID+shot.side*78;
      c.fillRect(x-21,866,42,112);
      c.strokeStyle=color; c.lineWidth=4;
      c.strokeRect(x-21,866,42,112);
      for (let k=0;k<3;k++) {
        const y=888+k*34;
        c.beginPath(); c.moveTo(x-13,y+10); c.lineTo(x,y); c.lineTo(x+13,y+10); c.stroke();
      }
    }
    c.save(); c.translate(shot.x,shot.y);
    c.scale(1,shot.back?-1:1);
    poly(c,color,[0,20,-16,5,-18,-32,-5,-12,0,-50,7,-13,16,-28,15,6]);
    dot(c,0,0,9,paper); dot(c,1,2,5,ink);
    c.restore();
  }
  for (const b of S.balls) if (b.live && (b.bolt > 0 || b.phantom)) {
    drawGlow(c, b.x, b.y, b.phantom ? 44 : 32, b.phantom ? '#ffc933' : '#68fff1', 0.52);
    c.strokeStyle = b.phantom ? '#ffc933' : '#68fff1'; c.lineWidth = 4;
    c.beginPath(); c.arc(b.x, b.y, b.phantom ? 20 : 18, 0, TAU); c.stroke();
  }
  if (g.hp) {
    c.translate(MID,795);
    c.fillStyle='#1b1139f0'; c.beginPath(); c.roundRect(-111,-18,222,37,11); c.fill();
    c.fillStyle=g.pulse>0?'#ffc05e':'#42ffd3';
    c.font="900 16px 'AK Mono',monospace"; c.textAlign='center';
    c.fillText(g.pulse>0?'PULSE  '+g.pulse.toFixed(1):'BOTH FLIPS = PULSE',0,2);
    c.fillRect(-95,8,190*(1-g.pulse/4),4);
  }
  c.restore();
}
