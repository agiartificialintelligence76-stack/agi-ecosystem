import { mirror } from './inside.js';
import { hot, x, y, legal, canLeap, SIZE } from './rules.js';
import {
  rng, Particles, Shake, FloatText, Flash, Callouts, AmbientMotes,
  drawGlow, drawStarburst, drawVignette, drawSpeedLines, drawRimPanel, rgba, fmt,
} from '../kit/fx.js';
import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';
import { REWORK } from '../kit/env.js';

const thieves = cast('catburglar');
const museum = backdrop('/images/games/scenes/catburglar.webp');

const ink = '#141329', black = '#0b0a1b', gold = '#ffbd45', cream = '#fff2c8', coral = '#ff4549';
const TAU = Math.PI * 2;
const coord = i => 68 + i * 96;

function rect(c, color, u, v, w, h, radius = 0) {
  c.fillStyle = color;
  if (!radius) c.fillRect(u, v, w, h);
  else {
    c.beginPath();
    c.roundRect(u, v, w, h, radius);
    c.fill();
  }
}
function oval(c, color, u, v, a, b = a, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(u, v, a, b, angle, 0, TAU);
  c.fill();
}
function shape(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
  c.closePath();
  c.fill();
}
function stripe(c, color, width, ...points) {
  c.lineCap = 'round';
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
  c.stroke();
}
function spark(c, u, v, d, color = cream) {
  shape(c, color, u-d*.72,v, u-d*.18,v-d*.16, u,v-d, u+d*.18,v-d*.16, u+d*.72,v, u+d*.18,v+d*.16, u,v+d, u-d*.18,v+d*.16);
}

function skyline(c, w, h, title, portrait, hx, hy, size) {
  const r = rng(391);
  const dusk = c.createLinearGradient(0, 0, 0, h);
  if (title) {
    dusk.addColorStop(0, '#b62c46');
    dusk.addColorStop(.58, '#ff7545');
    dusk.addColorStop(1, '#ffbf51');
  } else {
    dusk.addColorStop(0, '#191730');
    dusk.addColorStop(.55, '#67304d');
    dusk.addColorStop(1, '#ec6746');
  }
  rect(c, dusk, 0, 0, w, h);
  if (title) {
    oval(c, '#ffb74e', hx, hy, size * .516);
    oval(c, '#ffdf84', hx, hy, size * .493);
    for (let i = 0; i < 16; i++) {
      const d = r.range(-.45, .45);
      const side = r.sign(), u = hx + size * side * Math.sqrt(.25 - d*d);
      rect(c, '#ffaf52', u-size*.085, hy+size*d, size*r.range(.09,.23), r.int(1,5));
    }
  }
  const space = Math.min(w,h);
  for (let i = 0; i < 88; i++) spark(c, r.range(0,w), r.range(0,h*.68), r.range(1,4), '#ffe7aa99');
  for (let j = 0; j < 6; j++) {
    const px = r.range(0,w), py = r.range(.05,.5)*h;
    shape(c, '#ffcc9830', px-space*.28,py, px+space*.19,py, px+space*.11,py-space*.021, px,py-space*.016);
  }
  // Two layers of mansard roofs, aerials, chimneys and lit attic windows.
  for (let k = 0; k < 2; k++) {
    const body = k ? '#1e1b38' : '#75304c', roof = k ? '#15142d' : '#582642';
    for (let u = -20; u < w;) {
      const width = r.range(.09,.2) * space;
      const v = h * r.range(.51,.84) + (k ? .105 : 0) * h;
      rect(c,body,u,v,width+1,h-v);
      const top = v - width * .34;
      rect(c,roof,u+width*.2,top-20,width*.14,40);
      rect(c,roof,u+width*.17,top-21,width*.2,5);
      if (r.chance(.5)) {
        stripe(c,roof,2,u+width*.8,v,u+width*.8,top-33);
        stripe(c,roof,2,u+width*.68,top-26,u+width*.97,top-32);
      }
      shape(c,roof,u-3,v, u+width*.19,top, u+width*.86,top, u+width+4,v);
      for (let i = 0; i < 3; i++) {
        for (let row = v+width*.09; row<h; row+=width*.28) {
          const a = u+(i*.28+.13)*width;
          rect(c,r.chance(.42)?'#ffbe60':roof,a,row,width*.13,width*.18,1);
          rect(c,body,a+width*.052,row,width*.022,width*.18);
        }
      }
      u += width;
    }
  }
  if (title) {
    if (portrait) {
      const wash = c.createLinearGradient(0,h*.28,0,h*.88);
      wash.addColorStop(0,'#150d2800');
      wash.addColorStop(.42,'#19142bcd');
      wash.addColorStop(1,'#0d0b21');
      rect(c,wash,0,0,w,h);
    } else {
      shape(c,ink,0,0, w*.47,0,w*.555,h,0,h);
      stripe(c,gold,3,w*.47+7,0,w*.555+7,h);
      for (let u = 2; u < w*.42; u+=10) for (let v = 3; v < h; v+=10) {
        const strength = Math.max(0,1-Math.abs(u/w)*3);
        if (strength>0) oval(c,'#ffffff10',u,v,1.6*strength);
      }
    }
  }
}

function fish(c, u, v, scale, angle) {
  c.save();
  c.translate(u,v);
  c.scale(scale,scale);
  c.rotate(angle);
  if (thieves.draw(c, 6, 0, 0, 72)) {
    c.restore();
    return;
  }
  shape(c,'#e17a27',12,-1,36,-22,32,0,36,19);
  shape(c,gold,16,-1,36,-22,32,0);
  shape(c,'#ef8a2a',-14,-12,1,-25,12,-12,6,11,3,23,-14,12);
  oval(c,'#ec862a',-7,1,29,18);
  oval(c,'#ffcb37',-7,-2,29,16);
  oval(c,'#ffed8e',-11,-8,20,7);
  shape(c,'#ffb627',-4,-2,10,-9,10,8);
  oval(c,ink,-23,-3,4.8);
  oval(c,cream,-24,-5,1.6);
  stripe(c,'#da812f',1.8,-11,-10,-9,-4,-9,3,-12,9);
  c.restore();
}

// Draw the same little thief on the poster and the tiles.
function cat(c, u, v, scale, time, trophy, poster = false) {
  c.save();
  c.translate(u,v);
  c.scale(scale,scale);
  c.rotate(poster ? -.095 : .04*Math.sin(time*3));
  if (poster) {
    oval(c,black,0,148,125,124);
    c.save();
    c.clip();
    for (let i = 0; i < 6; i++) rect(c,cream,-130,78+32*i,260,15);
    c.restore();
  }
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    shape(c,black,44,-57,113,-119,106,-17,89,5);
    shape(c,'#dd5563',69,-59,101,-94,96,-33);
    c.restore();
  }
  oval(c,black,0,0,115,81);
  oval(c,'#23233a',0,-13,106,64);
  oval(c,black,0,9,114,56);
  for (const side of [-1,1]) {
    const look = poster ? 8*Math.sin(time*.7)-8 : 0;
    const blink = time%4.4 > 4.28 ? .12 : 1;
    oval(c,'#ffd560',side*46,-8,32,34*blink,side*.12);
    oval(c,cream,side*46,-12,29,28*blink);
    oval(c,black,side*46+look,-6,11,25*blink);
    oval(c,'#fff',side*46+look-3,-18,4*blink);
    for (let i=0; i<3; ++i) stripe(c,cream,poster?2.6:4,side*78,21+i*8,side*(141-i*4),4+i*31);
  }
  shape(c,'#ff7880',-13,18,13,18,0,29);
  stripe(c,cream,3,0,30,0,36,-11,42);
  stripe(c,cream,3,0,36,11,42);
  if (poster) {
    oval(c,'#8a1337',-18,-77,80,20,-.16);
    oval(c,coral,-23,-91,87,28,-.16);
    rect(c,black,-42,-128,12,17,4);
    oval(c,'#ff916f',-50,-102,36,6,-.2);
    fish(c,3,78,2.12,.14);
    for (const side of [-1,1]) {
      oval(c,black,side*89,110,35,28);
      for(let i=-1;i<=1;i++) oval(c,'#35304c',side*89+i*15,102,7,10);
    }
  } else if (trophy) fish(c,0,57,1.7,.12);
  c.restore();
}

function exhibit(c, i, t = 0) {
  oval(c,'#0d0a1e88',3,26,40,14);
  // Polished inlaid marble pedestal
  rect(c,'#19132d',-36,-28,72,63,8);
  const ped = c.createLinearGradient(-35, -35, 35, 22);
  ped.addColorStop(0, '#5a496f');
  ped.addColorStop(0.5, '#3b2e52');
  ped.addColorStop(1, '#261e38');
  rect(c, ped, -35, -35, 70, 56, 6);
  rect(c,'#241c38',-31,-30,62,47,4);
  // Gilded brass trim strip on pedestal
  rect(c,'#f0c46c',-28,22,56,3,1);
  // Crimson velvet rope barrier & brass stanchions along front edge
  for (const sx of [-35, 35]) {
    rect(c, '#8c6222', sx - 4, 10, 8, 22, 3);
    rect(c, '#ffd880', sx - 3, 9, 6, 18, 2);
    oval(c, '#fff3c4', sx, 8, 5, 5);
  }
  c.save();
  c.strokeStyle = '#6c0d24';
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-34, 15);
  c.quadraticCurveTo(0, 29 + Math.sin(t * 2 + i) * 1.2, 34, 15);
  c.stroke();
  c.strokeStyle = '#c81c42';
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(-34, 14);
  c.quadraticCurveTo(0, 28 + Math.sin(t * 2 + i) * 1.2, 34, 14);
  c.stroke();
  c.strokeStyle = '#ff6b8688';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-31, 13);
  c.quadraticCurveTo(0, 25 + Math.sin(t * 2 + i) * 1.2, 31, 13);
  c.stroke();
  c.restore();

  if (i%3) {
    // Art deco urn.
    if (thieves.draw(c, 8, 0, -16, 64)) return;
    oval(c,'#18142e',0,5,21,13);
    oval(c,'#a28fac',0,-9,18,22);
    oval(c,'#d5c5cf',-5,-11,12,17);
    rect(c,'#8d7e99',-10,-34,20,13,3);
    rect(c,'#d7bfac',-14,-37,28,6,3);
    rect(c,'#faca73',-17,-6,34,6,1);
    rect(c,'#a58086',-15,9,30,5);
  } else {
    for(let k=-2;k<=2;k++) oval(c,k%2?'#34a591':'#167b71',k*8,-21+Math.abs(k)*6,8,20,k*.55);
    shape(c,'#e17854',-19,-8,19,-8,12,14,-12,14);
    rect(c,'#fabc76',-21,-10,42,7,2);
  }
}

function jewel(c, t = 0) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 4.5);
  drawGlow(c, 0, 0, 44 * pulse, '#59e4ff', 0.42);
  if (thieves.draw(c, 7, 0, Math.sin(t * 3.4) * 2.5, 66)) {
    spark(c, 19, -19, 10 + 5 * Math.sin(t * 6.2), '#e8ffff');
    spark(c, -18, 12, 6 + 3 * Math.cos(t * 5.1), '#75f6ff');
    return;
  }
  c.save();
  c.translate(0, Math.sin(t * 3.4) * 2.5);
  shape(c,'#40d0ff',-29,-7,-14,-21,14,-21,29,-7,0,25);
  shape(c,'#4369dc',-29,-7,29,-7,0,25);
  shape(c,'#75f6ff',-14,-7,14,-7,0,25);
  shape(c,'#e8ffff',-14,-7,0,-21,14,-7);
  spark(c,19,-19,10 + 5 * Math.sin(t * 6.2),'#ffffff');
  spark(c,-17,11,6 + 3 * Math.cos(t * 5.3),'#8ff9ff');
  c.restore();
}

function door(c, open) {
  rect(c,'#102d35',-32,-36,64,72,10);
  rect(c,'#20c68f',-29,-33,58,64,8);
  rect(c,'#103442',-23,-27,46,52,5);
  if (open) {
    stripe(c,'#74ffb8',7,-14,0,13,0);
    stripe(c,'#74ffb8',7,2,-11,13,0,2,11);
  } else {
    oval(c,'#73efba',0,-6,12,14);
    oval(c,'#103442',0,-6,7,9);
    rect(c,'#73efba',-15,-5,30,22,3);
    oval(c,'#264349',0,5,4);
  }
}

function ginger(c,u,v,t) {
  c.save();
  c.translate(u,v);
  oval(c,ink,0,21,39,12);
  for (const d of [-1,1]) {
    shape(c,ink,9*d,-15,35*d,-41,32*d,-2);
    shape(c,'#f18a42',12*d,-14,32*d,-35,29*d,-3);
    shape(c,'#ad4538',19*d,-15,29*d,-29,28*d,-12);
  }
  oval(c,ink,0,1,38,29);
  oval(c,'#fc953d',0,0,35,26);
  for(const x of [-9,0,9]) oval(c,'#ba4938',x,-20,3,7);
  for(const d of [-1,1]) {
    oval(c,cream,d*9,11,14,10);
    oval(c,cream,d*16,-3,10,10);
    oval(c,ink,d*16,-3,5,(t+.4)%4<.14?1:8);
    oval(c,'#fff',d*16-2,-6,1.6);
    stripe(c,cream,2,d*20,10,d*41,7);
    stripe(c,cream,2,d*20,12,d*39,15);
  }
  shape(c,'#d65363',-5,6,5,6,0,11);
  stripe(c,ink,2,-5,14,0,11,5,14);
  rect(c,'#29ccbf',-18,21,36,6,3);
  oval(c,gold,0,27,5);
  c.restore();
}

// Pin each silhouette at its paws when it crouches. Flips are local to the
// bounding tile, so a stationary accomplice stays put when blocked by a wall.
function thief(c, x, y, kitten, moving, left, reward, t, k) {
  c.save();
  c.translate(x, y);
  if (left) c.scale(-1, 1);
  const pose = moving ? 1 : reward ? 2 : 0;
  const size = moving ? 97 : 86;
  const h = size * (moving ? 1 : 1 + .027 * Math.sin(t * 4 + (kitten ? 1 : 0)));
  if (moving) c.rotate((k - .5) * .4);
  const painted = thieves.draw(c, (kitten ? 3 : 0) + pose, 0, (size-h)/2, size, h);
  c.restore();
  return painted;
}

function board(c, run, event, age, t, hint, hover, reduced) {
  const duration = event?.leap ? .26 : .13;
  const moving = event && age < duration && !reduced;
  const scene = event && (event.room !== run.room || event.type === 'caught' || event.type === 'timeout' || moving) ? event : run;
  const { room, turn, fish: stolen, gem } = scene;
  const catPos = event ? event.to : run.pos;
  const isCloaked = Boolean(run.cloaked || (moving && event?.cloaked));
  // Rich museum inlaid gilded ebony frame
  drawRimPanel(c, -6, -6, 628, 632, 24, {
    fill: 'rgba(13, 10, 28, 0.88)',
    border: isCloaked ? '#caa2ff' : '#ffd784',
    glow: isCloaked ? '#9f6bff' : '#d69738',
    bevel: true,
  });
  const [floor, glow] = [
    ['#1d3640','#2c4e59'],['#391f42','#57325c'],['#1b254a','#2d3d6d']
  ][(scene.level-1)%3];
  rect(c,'#7d4a2b',0,0,616,616,21);
  rect(c,'#f5c97a',0,0,616,610,21);
  rect(c,'#110f24',6,6,604,600,17);
  for (let i = 0; i < SIZE * SIZE; i++) {
    c.save();
    c.translate(coord(x(i)),coord(y(i)));
    const lit = hot(room,i,turn), pad = room.pads[i] !== null;
    const dark = (x(i)+y(i))%2;
    rect(c,lit?'#7c1230':'#161830',-46,-44,92,93,8);
    // Glossy inlaid slate-and-gold marble parquet base
    const tileGrad = c.createLinearGradient(-46, -46, 46, 46);
    if (lit) {
      tileGrad.addColorStop(0, isCloaked ? '#7c348c' : '#e0284e');
      tileGrad.addColorStop(1, isCloaked ? '#481a5c' : '#9c1434');
    } else {
      tileGrad.addColorStop(0, dark ? floor : glow);
      tileGrad.addColorStop(1, dark ? '#14232d' : '#1f2e3e');
    }
    rect(c,tileGrad,-46,-46,92,89,8);
    // Specular marble sheen + diagonal veining
    rect(c,lit?'#ff707c':dark?'#90a9c866':'#b8d0ec55',-38,-44,76,2.5);
    if (!lit && !pad) {
      c.save();
      c.strokeStyle = dark ? 'rgba(255,227,168,0.12)' : 'rgba(255,244,214,0.16)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-36, -24 + (i % 3) * 8);
      c.bezierCurveTo(-10, -8, 12, 16, 36, 22 - (i % 2) * 10);
      c.stroke();
      c.restore();
    }
    if (pad) {
      rect(c,lit?(isCloaked?'#9a5eff':'#ff5552'):'#21203d',-40,-36,80,70,5);
      for (let j = -1; j <= 1; j++) {
        const v = j * 23;
        stripe(c,lit?(isCloaked?'#55238c':'#a41a36'):'#3e2e52',12,-37,v,37,v);
        if (lit) stripe(c,isCloaked?'#e2caff':'#ffc8a3',3,-36,v,36,v);
        for(const u of [-36,36]) oval(c,lit?'#fff4bd':'#fc6f6d',u,v,4);
      }
      if (lit) {
        oval(c,isCloaked?'#5e2fa3':'#a21333',0,0,18);
        for (const k of [-1,1]) stripe(c,cream,5,-7,k*7,7,-k*7);
      }
    } else {
      // Gold inlaid parquet corner filigree
      for (let j=0;j<4;j++) {
        stripe(c,'#ffd98c6e',2,-31,-41,-41,-41,-41,-30);
        c.rotate(TAU/4);
      }
      shape(c,'#ffffff14',-34,0,0,-34,34,0,0,34);
      shape(c,'#06153226',-25,0,0,-25,25,0,0,25);
      if (room.walls.includes(i) && i!==room.camera) exhibit(c,i,t);
      if (room.key === i) {
        rect(c,'#004951',-39,-39,78,78,16);
        rect(c,'#239688',-36,-36,72,68,14);
        if (stolen) drawGlow(c, 0, 0, 42, '#5effd5', 0.32 + 0.14 * Math.sin(t * 5));
        oval(c,cream,0,9,19,13);
        for (let j=-1;j<2;j++) oval(c,cream,17*j,-14+5*Math.abs(j),6.7,9);
      }
      if (room.exit === i) {
        if (stolen) drawGlow(c, 0, 0, 46, '#5effb8', 0.35 + 0.16 * Math.sin(t * 5));
        door(c,stolen);
      }
      if (room.fish === i && !stolen) {
        drawGlow(c, 0, 0, 42, '#ffcf54', 0.35 + 0.12 * Math.sin(t * 4));
        oval(c,'#34172f66',0,19,33,11);
        fish(c,0,-2+Math.sin(t*3)*3,1.09,-.16);
        spark(c,26,-30,11+Math.sin(t*5)*3);
      }
      if (room.gem === i && !gem) jewel(c, t);
    }
    if (room.scan[(turn+1)%4].includes(i)) {
      for (let j=-1;j<=1;j++) oval(c,gold,j*14,-35,4);
    }
    if (lit && !pad) {
      oval(c,isCloaked?'#6c39b5':'#9c1c3b',0,0,20);
      for (const k of [-1,1]) stripe(c,cream,6,-9,k*9,9,-k*9);
    }
    if (!event && canLeap(run,i) && !lit) {
      c.save();
      c.strokeStyle = '#75ecff';
      c.lineWidth = hover === i ? 7 : 4;
      c.setLineDash([12,6]);
      c.beginPath(); c.roundRect(-41,-41,82,80,12); c.stroke();
      c.setLineDash([]);
      c.rotate(Math.atan2(y(i)-y(catPos),x(i)-x(catPos)));
      const dy = [room.exit,room.gem,room.fish].includes(i) ? 32 : 0;
      for(const j of [-9,7]) stripe(c,'#8af8ff',5,j-5,dy-8,j+4,dy,j-5,dy+8);
      c.restore();
    }
    const other = run.duo ? mirror(room,catPos,run.pal,i) : null;
    const stepSafe = !lit && (!run.duo || (other != null && !hot(room, other, turn)));
    const cloakWalk = isCloaked && run.duo && other != null && !stepSafe;
    if (!event && i !== catPos && legal(room, catPos, i) && (stepSafe || cloakWalk)) {
      c.lineWidth = hover === i ? 6 : 3;
      c.strokeStyle = cloakWalk ? (hover === i ? '#f4d9ff' : '#c08dffcc') : (hover === i ? '#fff4c5' : '#b2ffdfb0');
      if (cloakWalk) c.setLineDash([8, 5]);
      c.beginPath(); c.roundRect(-42,-42,84,81,8); c.stroke();
      c.setLineDash([]);
      if (i !== room.exit && (i !== room.gem || gem) && (i !== room.fish || stolen)) {
        c.rotate(Math.atan2(y(i)-y(catPos),x(i)-x(catPos)));
        stripe(c,cloakWalk?'#e8c7ff':'#c2ffe8',6,-7,-10,5,0,-7,10);
      }
    }
    c.restore();
  }
  // Volumetric sweeping crimson/gold camera spotlight cone with glowing dust motes
  c.save();
  c.translate(coord(x(room.camera)),coord(y(room.camera)));
  c.rotate(turn%4*TAU/4);
  const reach = room.scan[turn%4].length*96;
  if (reach) {
    const beam = c.createLinearGradient(20, 0, reach + 42, 0);
    beam.addColorStop(0, isCloaked ? 'rgba(182, 114, 255, 0.56)' : 'rgba(255, 210, 110, 0.62)');
    beam.addColorStop(0.45, isCloaked ? 'rgba(142, 72, 240, 0.36)' : 'rgba(255, 68, 86, 0.48)');
    beam.addColorStop(1, isCloaked ? 'rgba(104, 48, 200, 0.08)' : 'rgba(220, 26, 62, 0.14)');
    shape(c, beam, 20, -7, reach+40, -47, reach+40, 47, 20, 7);
    stripe(c, isCloaked ? '#dfbeff' : '#ffd29a', 2, 22, -5, reach+38, -45);
    stripe(c, isCloaked ? '#dfbeff' : '#ffd29a', 2, 22, 5, reach+38, 45);
    const sweep = (t*58)%74 - 37;
    stripe(c, '#fff6c2aa', 2.8, 22, 0, reach+38, sweep);
    // Glowing dust motes floating inside the spotlight beam
    for (let m = 0; m < 7; m++) {
      const f = ((m * 0.17 + t * 0.18) % 1);
      const mx = 28 + f * (reach + 6);
      const half = 8 + f * 34;
      const my = Math.sin(t * 2.3 + m * 2.1) * half * 0.78;
      oval(c, 'rgba(255, 246, 198, 0.72)', mx, my, 2.2 + (m % 2));
    }
  }
  oval(c,ink,0,0,37);
  if (thieves.draw(c, 9, 0, 2, 82)) {
    spark(c, 21, -6, 5 + 4 * Math.sin(t*5), '#ffcf88');
  } else {
    oval(c,'#6989ac',0,0,30);
    rect(c,ink,-28,-23,51,46,9);
    rect(c,'#ffbe75',-22,-17,39,34,6);
    shape(c,ink,16,-7,35,-20,35,20,16,7);
    oval(c,'#ff3956',27,0,6,10);
    oval(c,'#fff4b8',28,-3,4);
    stripe(c,ink,5,-13,-6,5,-6);
  }
  c.restore();
  const k = moving ? Math.min(1,age/duration) : 1;
  const fx = moving ? x(event.from)*(1-k)+x(catPos)*k : x(catPos);
  const fy = moving ? y(event.from)*(1-k)+y(catPos)*k : y(catPos);
  const u = coord(fx), v = coord(fy);
  oval(c,'#10112d70',u,v+26,39,14);
  const jump = Math.sin(k*Math.PI)*(event?.leap ? 53 : 16);
  if (moving && event.leap) {
    for (let i=0;i<9;i++) {
      const f = k*i/9;
      spark(c,coord(x(event.from)*(1-f)+x(catPos)*f),coord(y(event.from)*(1-f)+y(catPos)*f)-Math.sin(f*Math.PI)*53,6+i,'#87eaff');
    }
  }
  if (run.duo) {
    const before=event?.pal ?? run.pal, after=event?.next ?? run.pal;
    const gx=coord(x(before)*(1-k)+x(after)*k), gy=coord(y(before)*(1-k)+y(after)*k);
    if (!event && (hint!=null || hover!=null)) {
      const landing = mirror(room,catPos,after,hint ?? hover);
      if (landing!=null) {
        c.strokeStyle = hot(room,landing,turn) ? (isCloaked ? '#d7adff' : coral) : '#ffb762';
        c.lineWidth=6;
        c.beginPath(); c.roundRect(coord(x(landing))-42,coord(y(landing))-42,84,84,10); c.stroke();
      }
    }
    const stepping = moving && after !== before;
    oval(c,'#10112d70',gx,gy+29,37,11);
    if (isCloaked) {
      drawGlow(c, gx, gy - (stepping ? jump : 0), 54, '#a66bff', 0.45 + 0.14 * Math.sin(t * 7));
      c.save();
      c.globalAlpha = 0.78;
    }
    if (!thief(c, gx, gy-(stepping ? jump : 0), true, stepping, x(after) < x(before),
        after === room.key || event?.type === 'escape', t, k)) {
      ginger(c,gx,gy+1-jump,t);
    }
    if (isCloaked) c.restore();
    if (catPos===room.key || after===room.key) spark(c,coord(x(room.key))+32,coord(y(room.key))-31,16,'#99ffe6');
  }
  if (isCloaked) {
    drawGlow(c, u, v - jump, 58, '#b47bff', 0.5 + 0.15 * Math.sin(t * 7));
  }
  oval(c,isCloaked?'#d8b3ff':run.leap?'#87f6ff':cream,u,v+1-jump,44,41);
  const stepping = moving && event.from !== catPos;
  if (isCloaked) { c.save(); c.globalAlpha = 0.82; }
  if (!run.duo || !thief(c, u, v-jump, false, stepping, stepping && x(catPos) < x(event.from),
      stolen || event?.type === 'escape', t, k)) {
    cat(c,u,v+5-jump,.34,t,stolen);
  }
  if (isCloaked) c.restore();
  if (hint != null) {
    c.strokeStyle = gold;
    c.lineWidth = 6;
    c.beginPath(); c.roundRect(coord(x(hint))-44,coord(y(hint))-44,88,86,8); c.stroke();
    spark(c,coord(x(hint))+31,coord(y(hint))-31,17);
  }
  if (event && !reduced && ['gem','fish','escape'].includes(event.type)) {
    for (let n = 0; n < 9; n++) {
      const a = TAU * n / 9, d = 22 + age*160;
      spark(c,u+Math.cos(a)*d,v+Math.sin(a)*d,Math.max(0,12-age*22),n%2?gold:cream);
    }
  }
}

export function createRenderer(canvas) {
  const c = canvas.getContext('2d',{ alpha: false });
  const back = document.createElement('canvas');
  const parts = new Particles(420);
  const pops = new FloatText();
  const flash = new Flash();
  const callouts = new Callouts();
  const shake = new Shake({ max: 14, decay: 2.6 });
  const motes = new AmbientMotes(30, { style: 'dust', colors: ['#fff4cf', '#ffd36c', '#c69eff'], seed: 404 });
  let w, h, dpr, box, title, hx, hy, size;
  const tileToScreen = idx => ({
    x: (box?.left || 0) + (coord(x(idx)) * (box?.width || 616)) / 616,
    y: (box?.top || 0) + (coord(y(idx)) * (box?.width || 616)) / 616,
  });
  function layout(isTitle, rect) {
    box = rect;
    const ratio = Math.min(devicePixelRatio || 1,2,3000 / Math.max(canvas.clientWidth,1));
    if (w === canvas.clientWidth && h === canvas.clientHeight && ratio === dpr && title === isTitle) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    dpr = ratio;
    title = isTitle;
    canvas.width = back.width = Math.round(w*dpr);
    canvas.height = back.height = Math.round(h*dpr);
    const bg = back.getContext('2d');
    bg.scale(dpr,dpr);
    const portrait = w < h;
    hx = w*(portrait?.5:.74);
    hy = h*(portrait?.218:.445);
    size = portrait ? Math.min(w*.72,h*.33) : Math.min(w*.43,h*.69);
    skyline(bg,w,h,title,portrait,hx,hy,size);
  }
  function at(p) {
    const i = Math.floor(((p.x-box.left)*616/box.width-20)/96);
    const j = Math.floor(((p.y-box.top)*616/box.width-20)/96);
    return i<0 || j<0 || i>=SIZE || j>=SIZE ? -1 : i+SIZE*j;
  }
  function updateFx(dt, run) {
    parts.update(dt);
    pops.update(dt);
    flash.update(dt);
    callouts.update(dt);
    shake.update(dt);
    motes.update(dt, run?.cloaked ? 1.85 : 1);
  }
  function clearFx() {
    parts.clear();
    pops.clear();
    flash.clear();
    callouts.clear();
  }
  function onCloak(run) {
    if (!run || !box?.width) return;
    flash.trigger('#a976ff', 0.24, 0.2);
    const p1 = tileToScreen(run.pos);
    const p2 = tileToScreen(run.pal);
    for (const p of [p1, p2]) {
      parts.burst({ x: p.x, y: p.y, count: 16, speed: [55, 160], life: [0.35, 0.7], size: [3, 6], colors: ['#d6adff', '#9c6bff', '#ffe79c'], shape: 'spark' });
      parts.burst({ x: p.x, y: p.y, count: 2, speed: [0, 1], life: [0.32, 0.45], size: [26, 36], colors: ['#c89cff'], shape: 'ring' });
    }
    callouts.show('SHADOW CLOAK', { color: '#d7b2ff', sub: 'SLIP THROUGH ONE SPOTLIGHT', life: 0.95, size: 28, yRatio: 0.2 });
  }
  function onAction(ev, run) {
    if (!ev || !box?.width) return;
    const p1 = tileToScreen(ev.to);
    const p2 = ev.next != null ? tileToScreen(ev.next) : null;
    if (ev.cloakDodge) {
      flash.trigger('#c58eff', 0.36, 0.24);
      shake.kick(0.3);
      for (const p of [p1, p2].filter(Boolean)) {
        parts.burst({ x: p.x, y: p.y, count: 24, speed: [80, 240], life: [0.4, 0.85], size: [3, 7], colors: ['#e3c6ff', '#a86bff', '#ffd86b'], shape: 'star', spin: 4 });
      }
      pops.add({ x: p1.x, y: p1.y - 26, text: '+120 PHANTOM SLIP', color: '#e2c2ff', size: 22 });
      callouts.show('PHANTOM DODGE!', { color: '#d9b5ff', sub: '+120 SHADOW CLOAK', life: 1.05, size: 32, yRatio: 0.22 });
    }
    if (ev.type === 'gem') {
      flash.trigger('#59e4ff', 0.24, 0.18);
      parts.burst({ x: p1.x, y: p1.y, count: 22, speed: [70, 220], life: [0.4, 0.8], size: [3, 7], colors: ['#75f6ff', '#ffffff', '#ffd36c'], shape: 'star', spin: 5 });
      pops.add({ x: p1.x, y: p1.y - 18, text: ev.cloakEarned ? 'DIAMOND · CLOAK +1' : 'DIAMOND +350', color: '#8ef7ff', size: 22 });
    } else if (ev.type === 'fish') {
      parts.burst({ x: p1.x, y: p1.y, count: 16, speed: [60, 180], life: [0.35, 0.7], size: [3, 6], colors: ['#ffd36c', '#fff4cc', '#ff9b45'], shape: 'spark' });
      pops.add({ x: p1.x, y: p1.y - 18, text: ev.heistFlow ? 'HEIST FLOW FULL!' : 'FISH STOLEN!', color: '#ffd36c', size: 21 });
    } else if (ev.type === 'escape') {
      flash.trigger('#ffd466', 0.36, 0.26);
      shake.kick(0.36);
      for (const p of [p1, p2].filter(Boolean)) {
        parts.burst({ x: p.x, y: p.y, count: 28, speed: [90, 270], life: [0.45, 0.95], size: [4, 8], colors: ['#ffd466', '#5effc6', '#fffaf0', '#c89cff'], shape: 'star', gravity: 240, spin: 5 });
      }
      const multTag = ev.mult > 1 ? ` · ×${ev.mult.toFixed(2).replace(/\.00$/, '')}` : '';
      const label = ev.streak >= 3 ? 'MASTER THIEF!' : ev.streak >= 2 ? `PHANTOM STREAK ×${ev.streak}` : 'CLEAN GETAWAY!';
      callouts.show(label, { color: '#ffc933', sub: `+${fmt(ev.points)}${multTag}${ev.cloakEarned ? ' · CLOAK +1' : ''}`, life: 1.15, size: 32, yRatio: 0.22 });
    } else if (ev.type === 'caught' || ev.type === 'timeout') {
      flash.trigger('#ff3b5c', 0.36, 0.22);
      shake.kick(0.5);
      parts.burst({ x: p1.x, y: p1.y, count: 20, speed: [70, 210], life: [0.35, 0.7], size: [3, 6], colors: ['#ff4f6a', '#ffd36c', '#fff2c8'], shape: 'spark' });
    }
  }
  function draw(run, event, age, t, hint, hover, reduced) {
    if (!w || !h) return;
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(back,0,0);
    c.scale(dpr,dpr);
    if (reduced) t = 1;
    // Render the moonlit Grand Museum marble gallery backdrop in rework mode
    if (REWORK && museum.draw(c, 0, 0, w, h, 0.5, 0.5)) {
      const scrim = c.createLinearGradient(0, 0, 0, h);
      if (title) {
        scrim.addColorStop(0, 'rgba(12, 10, 26, 0.58)');
        scrim.addColorStop(0.55, 'rgba(18, 12, 36, 0.42)');
        scrim.addColorStop(1, 'rgba(10, 8, 22, 0.78)');
      } else {
        scrim.addColorStop(0, 'rgba(10, 8, 24, 0.48)');
        scrim.addColorStop(0.5, 'rgba(14, 10, 30, 0.32)');
        scrim.addColorStop(1, 'rgba(8, 6, 20, 0.56)');
      }
      rect(c, scrim, 0, 0, w, h);
      drawVignette(c, w, h, '#09061a', 0.54);
    }
    if (title) {
      motes.draw(c, w, h, 0.52);
      const scale = size/315;
      c.translate(hx,hy);
      c.scale(scale,scale);
      // On a phone the title sits directly beneath the windowsill.
      c.save();
      if (w < h) {
        c.beginPath();
        c.rect(-180,-170,360,320);
        c.clip();
      }
      if (thieves.draw(c, 5, 63, 30 + Math.sin(t*3.1)*2, 218)) {
        thieves.draw(c, 2, -53, 13 + Math.sin(t*2)*2, 266);
      } else cat(c,0,Math.sin(t*1.5)*3,1,t,true,true);
      c.restore();
      rect(c,ink,-158,143,318,25,4);
      rect(c,gold,-158,143,318,5,2);
      for (let j = 0; j < 5; j++) spark(c,[-142,122,142,-105,61][j],[-17,-107,67,95,-136][j],10+Math.sin(j+t*2)*4);
    } else if (run && box.width) {
      // Sweeping gallery spotlights across the moonlit hall
      for (const s of [-1,1]) {
        const px = w*(s===1?.88:.12), end = px + Math.sin(t*.47+s)*w*.26;
        const beamGrad = c.createLinearGradient(px, h, end, 0);
        beamGrad.addColorStop(0, run.cloaked ? 'rgba(164, 114, 255, 0.16)' : 'rgba(255, 215, 130, 0.14)');
        beamGrad.addColorStop(1, 'rgba(255, 224, 155, 0.02)');
        shape(c, beamGrad, px, h, end - w*.145, 0, end + w*.145, 0);
        oval(c, run.cloaked ? '#c498ff45' : '#f7ce9542', end, 0, w*.145, 12);
      }
      if (run.cloaked || (run.streak || 0) >= 3) {
        drawSpeedLines(c, w, h, t, run.cloaked ? '#c496ff' : '#ffd26a', run.cloaked ? 0.42 : 0.25);
      }
      motes.draw(c, w, h, 0.56);
      c.save();
      shake.apply(c, w * 0.5, h * 0.5);
      c.translate(box.left,box.top);
      c.scale(box.width/616,box.width/616);
      board(c,run,event,age,t,hint,hover,reduced);
      c.restore();
      parts.draw(c);
      pops.draw(c);
      flash.draw(c, w, h);
      callouts.draw(c, w, h);
    }
  }
  return { layout, at, draw, updateFx, clearFx, onAction, onCloak };
}
