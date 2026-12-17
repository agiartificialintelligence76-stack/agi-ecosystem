// The map can rotate on a phone. All sprites face the player, while
// feathers, the attack preview and the wake follow map-space positions.
import { cast } from '../kit/cast.js';
import { COLS } from './data.js';
import { TAU, clamp, drawGlow } from '../kit/fx.js';
import { DEMO, REDUCED } from '../kit/env.js';

const kernel = cast('guardrails');

const ink='#201536', sun='#ffcc58', ivory='#fff6dc', plum='#7749a6', mint='#66ffe1';

function oval(g,x,y,w,h,c,stroke=0) {
  g.beginPath();
  g.ellipse(x,y,w,h,0,0,TAU);
  g.fillStyle=c;g.fill();
  if(stroke){g.strokeStyle=ink;g.lineWidth=stroke;g.stroke();}
}
function shape(g,color,points) {
  g.beginPath();
  for (const [x,y] of points) g.lineTo(x,y);
  g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=ink;g.lineWidth=1.4;g.stroke();
}
function spirit(g,time,flying,charged) {
  const gold=charged?mint:sun;
  const flap=Math.sin(time*(flying?25:8));
  g.save();g.lineJoin='round';
  // Layered flight feathers and the two curved ear tufts.
  for(const side of [-1,1]) {
    g.save();g.scale(side,1);
    g.translate(8,0);
    g.rotate(flying ? -.6 + flap*.45 : .25 + flap*.18);
    for(let i=0;i<3;i++) {
      g.save();g.rotate(i*.42);
      g.scale(flying?1.22:.73,1);
      shape(g,[ivory,'#d1b7ed',plum][i],[[0,-4],[12,-4],[23,-9],[17,0],[10,4],[0,4]]);
      g.restore();
    }
    g.restore();
  }
  oval(g,-5,11,4,2.7,gold,1.6);oval(g,5,11,4,2.7,gold,1.6);
  oval(g,0,1,13,11.8,plum,2);
  oval(g,0,4,10,7,'#ddbaf4');
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    shape(g,plum,[[1,-9],[10,-11],[15,-16],[13,-3],[8,1]]);
    oval(g,5,-3,7.4,7.4,ivory,1.6);
    oval(g,5,-3,4.9,4.9,gold);
    const blink=time%4.7>4.5;
    oval(g,4,-3,3.8,blink?1:4.25,ink);
    if(!blink)oval(g,5,-5,1.55,1.55,'#fff');
    g.restore();
  }
  shape(g,gold,[[0,-1],[3,1],[0,5],[-3,1]]);
  shape(g,gold,[[-4,-9],[0,-14],[4,-9],[0,-5]]);
  g.restore();
}

export function moonlight(ctx,sim,V,bx,by,t) {
  ctx.save();
  const s=V.S;
  const overclock = Boolean(sim.owl?.overclockT > 0);
  ctx.fillStyle = overclock ? 'rgba(28, 20, 62, 0.14)' : 'rgba(14, 16, 48, 0.16)';
  ctx.fillRect(-V.ox,-V.oy,V.w,V.h);
  const time=REDUCED ? 0 : t;
  for(let j=0;j<32;j++){
    const x=(j*13.514+1)%16,y=(j*5.21+1.2)%10;
    const a=.45+Math.sin(j+time*2.2)*.35;
    const px = bx(x,y), py = by(x,y)+Math.sin(time*1.3+j)*s*.14;
    ctx.globalAlpha=a;
    oval(ctx, px, py, s*.04, s*.045, overclock || j % 3 === 0 ? '#ffe788' : '#73ffe9');
  }
  ctx.restore();
}

export function watchman(g,S,V,bx,by,t,ui) {
  const s=V.S, o=S.owl, f=o.flight, t0=REDUCED ? .2 : t;
  const overclock = o.overclockT > 0;
  const x=bx(o.x,o.y), y=by(o.x,o.y);
  g.save();
  g.lineCap='round';
  const aim=ui.cursor || ui.hover;
  if (aim && !ui.armed && S.map.pathD.has(aim.ty*COLS+aim.tx)) {
    const ax=bx(aim.tx+.5,aim.ty+.5),ay=by(aim.tx+.5,aim.ty+.5);
    const isHoot = Math.hypot(ax-x,ay-y)<s*.8;
    const ringCol = o.cd ? '#f5a5ab' : overclock ? '#ffc933' : '#66ffe1';
    g.save();
    drawGlow(g, ax, ay, s * (isHoot ? 1.4 : 0.9), ringCol, o.cd ? 0.18 : 0.34);
    g.setLineDash([s*.1,s*.14]); g.lineDashOffset=-t0*s*.7;
    g.beginPath();
    if(isHoot) g.arc(x,y,s*2.35,0,TAU);
    else { g.moveTo(x,y); g.lineTo(ax,ay); }
    g.lineWidth=Math.max(2.5, s*.075); g.strokeStyle=ringCol; g.stroke();
    g.setLineDash([]);
    // Glowing arcane target ring on the path tile
    if (!isHoot) {
      g.save(); g.translate(ax, ay); g.rotate(t0 * 1.4);
      g.strokeStyle = ringCol; g.lineWidth = Math.max(2, s * .06);
      g.beginPath(); g.arc(0, 0, s * .42, 0, TAU); g.stroke();
      g.strokeStyle = ivory; g.lineWidth = Math.max(1.5, s * .035);
      for (let k = 0; k < 4; k++) {
        g.rotate(TAU / 4);
        g.beginPath(); g.moveTo(s * .32, 0); g.lineTo(s * .52, 0); g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  if(f) {
    const ax=bx(f.a,f.b),ay=by(f.a,f.b);
    const k=Math.min(1,f.t/.36);
    const alpha = Math.min(1, Math.max(0, 1.05 - f.t));
    const slashCol = overclock ? '#ffc933' : f.bright ? mint : '#66ffe1';
    g.save(); g.globalAlpha = alpha;
    if (f.hoot) {
      // Expanding arcane moonlit shockwave ring
      drawGlow(g, ax, ay, k * 2.5 * s, slashCol, alpha * 0.35);
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = [ink, slashCol, ivory][i];
        g.lineWidth = [.36, .24, .08][i] * s;
        g.beginPath(); g.arc(ax, ay, k * 2.35 * s, 0, TAU); g.stroke();
      }
    } else {
      // Dramatic luminous crescent wind-slash ribbon behind Kernel's swoop
      const dx = x - ax, dy = y - ay, len = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = slashCol; g.lineWidth = s * (f.bright || overclock ? 0.56 : 0.42);
      g.globalAlpha = alpha * 0.42;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke();
      g.restore();
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = [ink, slashCol, '#fffbe6'][i];
        g.lineWidth = [.34, .22, .08][i] * s;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke();
      }
      // Sweeping luminous crescent wind-blades along the swoop wake
      if (!REDUCED) {
        for (let m = 0; m < 3; m++) {
          const frac = clamp(k - m * 0.22, 0.08, 1);
          const cx = ax + dx * frac, cy = ay + dy * frac;
          const cr = s * (0.48 + m * 0.14);
          g.save();
          g.translate(cx, cy); g.rotate(ang);
          g.globalAlpha = alpha * (0.85 - m * 0.22);
          g.strokeStyle = m === 0 ? '#fffbe6' : slashCol;
          g.lineWidth = Math.max(2, s * (0.11 - m * 0.024));
          g.beginPath(); g.arc(-cr * 0.35, 0, cr, -0.78, 0.78); g.stroke();
          g.restore();
        }
        for (let j = 0; j < 12; j++) {
          const q = (j + 1) / 14;
          g.save(); g.translate(ax + dx * q, ay + dy * q + s * Math.sin(j * 26) * f.t * 0.8);
          g.rotate(5 * q + t * 4); oval(g, 0, 0, .035 * s, .11 * s, j % 2 ? ivory : slashCol); g.restore();
        }
      }
    }
    g.restore();
  }
  // Purple eclipse with a visible gold crescent distinguishes immune foes.
  for(const c of S.creatures) if(c.veil) {
    const cx=bx(c.x,c.y),cy=by(c.x,c.y);
    g.save();g.translate(cx,cy);
    const r=s*(c.def.r+.12);
    g.strokeStyle=ink;g.lineWidth=s*.14;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();
    g.strokeStyle='#eab3ff';g.lineWidth=s*.065;g.stroke();
    oval(g,0,-r,r*.43,r*.43,sun,s*.035);oval(g,r*.12,-r*1.12,r*.35,r*.35,ink);
    g.restore();
  }
  const lift=s*(.67+.08*Math.sin(t0*4)+(f&&!f.done&&!REDUCED ? .69*Math.sin(f.t*Math.PI/.36):0));
  g.translate(x,y);
  oval(g,0,0,.4*s,.12*s,'#27133a66');
  g.beginPath();g.arc(0,0,s*.4,0,TAU);g.strokeStyle=ink;g.lineWidth=s*.14;g.stroke();
  g.beginPath();g.arc(0,0,s*.4,-TAU/4,TAU*(.75-o.cd/3.31));
  g.lineWidth=s*.083;g.strokeStyle=o.cd?ivory:o.bright?mint:sun;g.stroke();
  // On the upper lane, perch under the path to keep the crown and
  // combo lights clear of the top bar.
  const turn = Math.min(1, Math.max(0, 2.35 - y / s));
  const space = (DEMO ? 48 : 0) - (V.oy + y) + s * 1.08;
  const offset = Math.max(space, lift * (turn * 2 - 1));
  g.translate(0, offset);
  g.scale(s/32,s/32);
  // Anticipate, stretch, strike, then brake with open wings.
  let pose = 0;
  if (f && !f.done) {
    pose = REDUCED ? 3 : f.t < .085 ? 1 : f.t < .20 ? 2 : 3;
  } else if (f && f.t < .58 && !REDUCED) {
    pose = f.t < .49 ? 2 : 1;
  } else if (o.bright) {
    pose = 3;
  } else if (t0 % 3.6 > 3.1) {
    pose = t0 % 3.6 < 3.33 ? 1 : 2;
  }
  const size = [37, 48, 65, 52][pose];
  if (!kernel.draw(g, pose, 0, -4, size)) spirit(g,t0,f&&!f.done,o.bright);
  for(let i=0;i<5;i++)oval(g,(i-2)*5,offset > 0 ? 24 : -30,1.85,1.85,o.bright?mint:i<o.streak?sun:'#604e87',.8);
  g.restore();
}
