import { INK, CREAM, RED, TEAL, rect, oval, path, guest, sparkle, food, shop, matcha } from './art.js';
import { wants, HZ, FOODS, REFILL } from './rules.js';
import { backdrop as loadBackdrop } from '../kit/backdrop.js';
import { REWORK } from '../kit/env.js';
import {
  Particles, Shake, FloatText, Flash, Callouts, AmbientMotes,
  drawGlow, drawStarburst, drawVignette, drawSpeedLines, fmt, rgba,
} from '../kit/fx.js';

const diningScene = loadBackdrop('/images/games/scenes/bentoshift.webp');
const seatX = i => 140 + 260 * i;

// Both hit testing and drawing follow the same rounded conveyor centerline.
// The reduced-motion belt keeps the same refill and guest clocks.
export function plateAt(run, i, reduced) {
  const d = ((reduced ? 0 : run.distance) + i * 167.2 + 9) % 1672;
  if (d < 610) return [145 + d * 510 / 610, 512];
  if (d >= 836 && d < 1446) return [655 - (d - 836) * 510 / 610, 648];
  const right = d < 836;
  const angle = Math.PI * ((d - (right ? 610 : 1446)) / 226 - .5);
  const dx = Math.cos(angle) * 68, dy = Math.sin(angle) * 68;
  return right ? [655 + dx, 580 + dy] : [145 - dx, 580 - dy];
}

export function hitTest(run, x, y, reduced) {
  return run.belt.findIndex((p, i) => {
    const [px, py] = plateAt(run, i, reduced);
    return !p.refill && Math.hypot(px - x, py - y) <= 65;
  });
}

function text(c, value, x, y, size, color = CREAM) {
  c.font = '900 ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(value, x, y);
}

// Rainy midnight Studio-Ghibli dining-car express. Painted backdrop behind wooden counter & windows.
function express(c, run, time) {
  c.save();
  c.beginPath();
  c.rect(0, 0, 800, 234);
  c.clip();
  const painted = REWORK && diningScene.draw(c, 0, 0, 800, 240, 0.5, 0.28);
  if (painted) {
    // Subtle nocturnal tint + warm lantern ambience over the painted express windows
    const wash = c.createLinearGradient(0, 0, 0, 234);
    wash.addColorStop(0, run.omakase?.active ? 'rgba(62, 26, 18, 0.22)' : 'rgba(18, 16, 46, 0.34)');
    wash.addColorStop(0.65, run.omakase?.active ? 'rgba(255, 196, 78, 0.16)' : 'rgba(42, 24, 62, 0.2)');
    wash.addColorStop(1, 'rgba(22, 12, 34, 0.42)');
    rect(c, 0, 0, 800, 234, 0, wash);
  } else {
    const sky = c.createLinearGradient(0,0,0,230);
    sky.addColorStop(0,'#191c57');
    sky.addColorStop(1,'#db5e95');
    rect(c,0,0,800,230,0,sky);
    oval(c,542,95,48,48,'#fff2bf');
    for (let layer=0;layer<2;layer++) {
      for (let j=0;j<18;j++) {
        const x = ((j * 53 + time * (layer ? 90 : 32)) % 954) - 78;
        const y = 46 + layer * 36 + j * 37 % 106;
        rect(c,x,y,52,240,1,layer ? '#252146' : '#604077');
        for (let k=0;k<8;k++) {
          rect(c,x+5+k%2*22,y+9+Math.floor(k/2)*22,13,9,1,(j+k)%4 ? '#f5a1c0' : '#88fcf2');
        }
        if (!(j%4)) rect(c,x+35,y-12,8,88,2, layer ? '#64eada' : '#ff7590');
      }
    }
  }
  // Soft drifting neon skyline light-streaks past the train windows
  for (let i = 0; i < 10; i++) {
    const sx = ((i * 117 + time * (96 + (i % 3) * 34)) % 920) - 60;
    const sy = 56 + (i * 31) % 130;
    const col = i % 3 === 0 ? '#ffd77a55' : i % 3 === 1 ? '#64f2e248' : '#ff7aa84a';
    rect(c, sx, sy, 34 + (i % 4) * 14, 5, 3, col);
  }
  for (let i=0;i<50;i++) {
    const x=(i*137+time*336)%860-40, y=(i*67+time*410)%280-24;
    path(c,[x,y,x+11,y+17],null,1.8,'#d4f7ff58');
  }
  // Warm lacquered dining-car window pillars and glowing paper lanterns
  for (const x of [10,268,532,790]) {
    rect(c,x-16,-4,32,240,0,INK);
    rect(c,x-10,-4,20,240,0,'#5d302b');
    rect(c,x-8,37,5,180,2,'#c7885a');
    drawGlow(c, x, 84, 56, run.omakase?.active ? '#ffda66' : '#ff9852', run.omakase?.active ? 0.5 : 0.34);
    rect(c,x-21,45,42,77,20,run.omakase?.active ? '#ffaa33' : '#ff6759',4);
    for(let j=0;j<4;j++) rect(c,x-17,58+j*14,34,5,2,'#ffe49e');
  }
  rect(c,0,-4,800,35,0,INK);
  for(let i=0;i<16;i++) rect(c,i*50+6,10,40,10,4, i%4 < run.tea ? '#99f9c4' : '#724567');
  c.restore();

  // Warm glossy lacquered hinoki wood counter with softly drifting neon skyline reflections
  if (REWORK) {
    const wood = c.createLinearGradient(0, 228, 0, 740);
    wood.addColorStop(0, run.omakase?.active ? '#f0aa54' : '#dfa161');
    wood.addColorStop(0.26, run.omakase?.active ? '#d8893f' : '#c77f45');
    wood.addColorStop(0.65, '#9b5834');
    wood.addColorStop(1, '#683629');
    rect(c, 0, 228, 800, 512, 0, wood);
    // Subtle hinoki wood grain planks + warm lacquer sheen
    for (let i = 0; i < 8; i++) {
      const y = 232 + i * 64;
      rect(c, 0, y, 800, 2, 0, 'rgba(66, 28, 22, 0.28)');
      rect(c, 0, y + 2, 800, 3, 0, 'rgba(255, 232, 184, 0.14)');
      for (let j = 0; j < 7; j++) {
        rect(c, (i * 113 + j * 139) % 760, y + 14 + (j * 9) % 34, 48 + (j % 3) * 28, 2.5, 2, 'rgba(110, 52, 26, 0.16)');
      }
    }
    // Softly drifting neon skyline reflections gliding across the lacquered hinoki surface
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let r = 0; r < 6; r++) {
      const rx = ((r * 168 + time * (42 + (r % 2) * 24)) % 920) - 60;
      const rw = 26 + (r % 3) * 18;
      const col = r % 3 === 0 ? 'rgba(255, 198, 92, 0.14)' : r % 3 === 1 ? 'rgba(98, 240, 222, 0.11)' : 'rgba(255, 118, 162, 0.11)';
      const refl = c.createLinearGradient(rx, 234, rx + rw, 444);
      refl.addColorStop(0, col);
      refl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = refl;
      c.fillRect(rx, 234, rw, 210);
    }
    c.restore();
    // Gilded brass counter edge trim
    rect(c, 0, 228, 800, 14, 0, '#7a3726');
    rect(c, 0, 231, 800, 5, 0, run.omakase?.active ? '#ffe88a' : '#f4bf6e');
    // Polished obsidian-and-brass conveyor track housing
    rect(c, 10, 451, 780, 280, 138, INK);
    rect(c, 10, 441, 780, 280, 138, run.omakase?.active ? '#c96f24' : '#a83e32', 6);
    rect(c, 21, 451, 758, 257, 128, run.omakase?.active ? '#ffe882' : '#fece73', 3);
    rect(c, 29, 458, 742, 243, 121, '#263447', 5);
    rect(c, 78, 502, 644, 155, 77, '#1b2638', 5);
    rect(c, 118, 568, 564, 24, 12, run.omakase?.active ? '#ffe67d' : '#ffcb71', 5);
    for (let i = 0; i < 22; i++) path(c, [138 + i * 25, 575, 133 + i * 25, 580, 138 + i * 25, 585], null, 3, '#a6412b');
  }
}

function steamWisp(c, x, y, phase, alpha = 0.55) {
  c.save();
  c.strokeStyle = rgba('#f7fff3', alpha);
  c.lineWidth = 4.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let s = 0; s <= 12; s++) {
    const f = s / 12;
    const wx = x + Math.sin(phase * 2.6 + f * 5.2) * (6 + f * 7);
    const wy = y - f * 56;
    if (s === 0) c.moveTo(wx, wy);
    else c.lineTo(wx, wy);
  }
  c.stroke();
  c.restore();
}

function diner(c, g, i, time, run) {
  const x = seatX(i), left = g.left / g.max;
  const mood = g.rest ? (g.happy ? 'happy' : 'sad') : left < .3 ? 'urgent' : '';
  const bob = time ? Math.sin(time * (mood === 'happy' ? 16 : 3) + i) * (g.rest ? 7 : 3) : 0;
  guest(c, i, x, 166 + bob, 1.08, mood, time && (time + i * 1.3) % 4 > 3.87);
  if (run.tea===4 && !g.rest && !g.course) {
    const y = 96 + 5*Math.sin(time*4+i);
    oval(c,x+73,y,28,28,'#94fbb8',5,INK);
    path(c,[x+58,y-5,x+87,y-5,x+79,y-13],null,5,INK);
    path(c,[x+87,y+6,x+58,y+6,x+66,y+14],null,5,INK);
  }
  if (run.steam && !g.rest) {
    // Curling animated steam wisps rising over matcha cups
    for (let j = 0; j < 3; j++) {
      const lift = ((time * 1.15 + j * 0.33) % 1);
      steamWisp(c, x + 64 + j * 11, 208 - lift * 16, time + j * 1.9 + i, (1 - lift * 0.65) * 0.62);
    }
    matcha(c, x+75, 223);
  } else if (REWORK && !g.rest) {
    // Gentle warm teacup aroma steam on the counter edge
    steamWisp(c, x + 98, 248, time * 0.8 + i * 2.1, 0.24);
  }
  rect(c, x-118, 269, 236, 154, 26, '#9b2635', 6);
  rect(c, x-118, 262, 236, 151, 26, run.omakase?.active ? '#d45a2a' : RED, 6, run.omakase?.active ? '#ffe078' : INK);
  rect(c, x-108, 272, 216, 131, 19, '#562533', 4);
  if (g.rest) {
    rect(c,x-99,281,198,113,14,g.happy ? '#217068' : INK);
    text(c, g.happy ? 'YUM!' : 'OOF!', x, 340, 47);
    return;
  }
  if (run.domino) {
    const lit=g.order[0]===run.carry;
    for (let j=0;j<2;j++) {
      const dx=x+53*(j*2-1);
      rect(c,dx-46,281,92,91,16,lit && !j?'#63e3b6':CREAM,5,lit?'#ffce44':INK);
      food(c,g.order[j],dx,326,.89);
      if (lit && !j) {
        oval(c,dx-31,353,17,17,TEAL,3,INK);
        path(c,[dx-41,353,dx-33,361,dx-21,345],null,5,INK);
      }
      if (lit && j) sparkle(c,dx+32,294,15,'#ffd136');
    }
    oval(c,x,326,14,14,INK);
    path(c,[x-4,318,x+5,326,x-4,334],null,5,CREAM);
  } else {
  const px = g.course ? x : x - 43;
  rect(c,px-55,278,110,98,18,CREAM,5,'#ffbd35');
  food(c, wants(g), px, 327, 1.02);
  if (!g.course) {
    path(c,[x+22,316,x+32,327,x+22,338],null,6,'#fabb72');
    rect(c,x+40,294,62,66,11,'#e9a98b');
    food(c,g.order[1],x+71,327,.59);
  } else {
    path(c,[x-97,327,x-85,339,x-66,315],null,8,TEAL);
    sparkle(c,x+82,327,14,'#ffda6e');
  }
  }
  rect(c,x-99,384,198,12,6,INK);
  rect(c,x-99,384,198*left,12,6,run.steam ? '#8fffe0' : left < .3 ? '#ff6746' : '#60eab0');
}

function plate(c, p, [x,y], guide, keys, count, golden = false, t = 0) {
  if (golden && !p.refill) {
    drawGlow(c, x, y, 76, '#ffd84d', 0.55 + 0.15 * Math.sin(t * 7));
    drawStarburst(c, x, y, 66 + 4 * Math.sin(t * 6), 12, 'rgba(255, 224, 96, 0.34)', null, t * 0.9);
  }
  oval(c,x,y+7,58,56,'#180f26c9');
  // Gleaming gold-rimmed porcelain plate
  oval(c,x,y,57,56,p.refill ? '#68858a' : golden ? '#ffe26a' : '#f7d07a',5,golden ? '#fff7bd' : guide ? '#ffdc43' : INK);
  oval(c,x,y,51,50,p.refill ? '#456270' : golden ? '#fff6c7' : '#fffaf0',3,golden ? '#e08a1e' : guide ? RED : '#d6a447');
  if (!p.refill) {
    // Specular porcelain rim glint
    c.save();
    c.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, 47, -Math.PI * 0.82, -Math.PI * 0.35);
    c.stroke();
    c.restore();
  }
  if (p.refill) {
    if (count != null) {
      c.beginPath();
      c.arc(x,y,40,-Math.PI/2,Math.PI*(1.5-2*p.refill/REFILL));
      c.lineWidth = 6;
      c.strokeStyle = '#b8fcdf';
      c.stroke();
    }
    for (let n=-1;n<=1;n++) oval(c,x+n*17,y,5,5,'#9fbfbc');
    return;
  }
  food(c,p.kind,x,y-2,.94);
  if (keys) {
    oval(c,x+37,y+37,16,16,INK,3,CREAM);
    text(c,p.kind+1,x+37,y+37,22);
  }
  if (golden) {
    oval(c, x-36, y-36, 21, 21, '#ffd447', 4, INK);
    text(c, '★', x-36, y-35, 26, INK);
    sparkle(c, x+38, y-36, 15 + 4 * Math.sin(t * 7), '#fff7a8');
  } else if (count > 1) {
    oval(c, x-35, y-35, 21, 21, count === 3 ? '#ffd457' : '#6cf5c1', 4, INK);
    text(c, count, x-35, y-36, 29, INK);
  } else if (guide) sparkle(c,x-43,y-35,17,'#fff36c');
}

function flight(c, fx, age) {
  for (const i of fx.seats) {
    const dest = seatX(i), t = Math.min(1, age / .29);
    if (t < 1) {
      const y = fx.y + (323-fx.y)*t - Math.sin(t*Math.PI)*180;
      const x = fx.x + (dest-fx.x)*t;
      oval(c,x,y,56,56,'#ffeb8aef',4,INK);
      food(c,fx.kind,x,y,1.1);
    } else {
      for (let k=0;k<6;k++) {
        const a=k*Math.PI/3, r=60+age*90;
        sparkle(c,dest+r*Math.cos(a),320+r*.6*Math.sin(a),30*(.8-age),'#ffef67');
      }
    }
  }
  const label = !fx.points ? '−1 s' : (['','','DOUBLE ','TRIPLE '][fx.combo || fx.seats.length] + '+' + fx.points);
  const x = fx.points ? seatX(fx.seats[Math.floor(fx.seats.length/2)]) : fx.x;
  const y = (fx.points ? 258 : fx.y) - age * 40;
  const w = 16 * label.length + 38;
  rect(c,x-w/2,y-23,w,46,23,fx.points ? '#146d69' : '#b12337',4,INK);
  text(c,label,x,y,26);
}

export function createRenderer(canvas) {
  const c = canvas.getContext('2d', {alpha:false});
  const backdrop = document.createElement('canvas');
  backdrop.width = 1600;
  backdrop.height = 1480;
  const bg = backdrop.getContext('2d');
  bg.scale(2,2);
  bg.lineJoin = bg.lineCap = 'round';
  shop(bg);
  const parts = new Particles(420);
  const pops = new FloatText();
  const flash = new Flash();
  const callouts = new Callouts();
  const shake = new Shake({ max: 14, decay: 2.8 });
  const embers = new AmbientMotes(28, { style: 'embers', colors: ['#ffd86b', '#ff9b54', '#fff5cc'], seed: 912 });
  function layout() {
    const box = canvas.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio);
    canvas.width = Math.max(1, Math.round(d*box.width));
    canvas.height = Math.max(1, Math.round(d*box.height));
    c.setTransform(canvas.width/800,0,0,canvas.height/740,0,0);
    c.lineJoin = c.lineCap = 'round';
  }
  new ResizeObserver(layout).observe(canvas);
  const demand = new Uint8Array(FOODS.length);
  function draw(run, time, effects, reduced, keys, showOrders) {
    c.save();
    shake.apply(c, 400, 370);
    c.drawImage(backdrop,0,0,800,740);
    const t = reduced ? 0 : time;
    if (!run) {
      if (REWORK && diningScene.draw(c, 0, 0, 800, 740, 0.5, 0.45)) {
        drawVignette(c, 800, 740, '#1e0e22', 0.44);
      }
      embers.draw(c, 800, 740, 0.55);
      guest(c,0,400,285+6*Math.sin(t*3),2.54,'happy',false,true);
      oval(c,400,570,292,110,INK);
      oval(c,400,554,292,110,CREAM,9);
      oval(c,400,552,266,89,'#fffaf0',8,TEAL);
      food(c,1,254,510,1.76);
      food(c,4,540,502,1.74);
      food(c,0,394,555,2.35);
      for(const x of [104,696]) sparkle(c,x,311,40+7*Math.sin(t*3),'#fff086');
      c.restore();
      return;
    }
    express(c,run,t);
    // Warm golden Omakase Rush glow across the dining car
    if (run.omakase?.active) {
      drawGlow(c, 400, 290, 480, '#ffd452', 0.24 + 0.06 * Math.sin(t * 6));
      drawSpeedLines(c, 800, 740, t, '#ffdd66', 0.42);
    }
    // Inlaid rails on the belt carry the tea meter all the way around.
    for (let i=0;i<40;i++) {
      const [x,y] = plateAt(run,i/4,reduced);
      oval(c,x,y,9,9, run.omakase?.active ? (i%2 ? '#ffe066' : '#ffad45') : (i%4 < run.tea ? '#6adabd' : '#604661'));
    }
    demand.fill(0);
    run.guests.forEach((g,i) => {
      diner(c,g,i,t,run);
      if (!g.rest) demand[run.domino && g.order[0]===run.carry ? g.order[1] : wants(g)]++;
    });
    if (run.domino) {
      const partner = run.guests.find(g=>!g.rest && g.order[0]===run.carry);
      run.belt.forEach((p,i)=> {
        if (i===run.source) return;
        const isGolden = i === (run.omakase?.goldenSlot ?? -1);
        plate(c,p,plateAt(run,i,reduced),!p.refill && (partner ? partner.order[1]===p.kind : !!demand[p.kind]),keys,null,isGolden,t);
      });
      if (run.source>=0) {
        const [x,y]=plateAt(run,run.source,reduced);
        oval(c,x,y,58,56,INK,6,TEAL);
        oval(c,x,y,47,45,'#237365',3,CREAM);
        food(c,run.carry,x,y,.92);
        for(const dy of [-14,10]) {
          const handle=x>470?-116:116;
          const points=[x,y+dy,x+handle,y+84+dy*1.8];
          path(c,points,null,13,INK);
          path(c,points,null,7,'#ffd595');
        }
        if (run.bonus>0) {
          c.beginPath(); c.arc(x,y,60,-Math.PI/2,Math.PI*2*run.bonus/(3*HZ)-Math.PI/2);
          c.strokeStyle='#ffd534'; c.lineWidth=9; c.stroke();
        }
      }
    } else run.belt.forEach((p,i) => plate(c,p,plateAt(run,i,reduced),
      !run.started && i===1 && (!t || t%2<1.5),keys,showOrders ? demand[p.kind] : null,false,t));
    if (!reduced) for (const fx of effects) flight(c,fx,(run.elapsed-fx.at)/HZ);
    embers.draw(c, 800, 740, run.omakase?.active ? 0.72 : 0.42);
    parts.draw(c);
    pops.draw(c);
    c.restore();
    flash.draw(c, 800, 740);
    callouts.draw(c, 800, 740);
  }
  draw.updateFx = (dt, run) => {
    parts.update(dt);
    pops.update(dt);
    flash.update(dt);
    callouts.update(dt);
    shake.update(dt);
    embers.update(dt, run?.omakase?.active ? 1.85 : 1);
  };
  draw.clearFx = () => {
    parts.clear();
    pops.clear();
    flash.clear();
    callouts.clear();
  };
  draw.onServe = (ev, x, y) => {
    if (!ev) return;
    const n = ev.combo || ev.seats.length;
    if (ev.omakaseIgnited) {
      flash.trigger('#ffd954', 0.36, 0.25);
      shake.kick(0.38);
      for (const sx of [140, 400, 660]) {
        parts.burst({ x: sx, y: 270, count: 22, speed: [90, 270], life: [0.45, 0.95], size: [5, 11], colors: ['#ffe159', '#ff9b54', '#6cf5c1', '#fffaf0'], shape: 'star', gravity: 220, spin: 5 });
      }
      callouts.show('OMAKASE RUSH!', { color: '#ffd954', sub: '2× BONUS · GOLDEN TORO ON BELT!', life: 1.2, size: 36, yRatio: 0.26 });
    } else if (ev.golden) {
      flash.trigger('#ffe26a', 0.3, 0.2);
      shake.kick(0.28);
      parts.burst({ x, y, count: 26, speed: [85, 260], life: [0.4, 0.85], size: [5, 10], colors: ['#ffe26a', '#fffaf0', '#ffaa44'], shape: 'star', gravity: 180, spin: 5 });
      callouts.show('GOLDEN TORO!', { color: '#ffe26a', sub: `+${fmt(ev.points)} OMAKASE SPECIAL`, life: 1.0, size: 32, yRatio: 0.28 });
    } else if (n === 3) {
      flash.trigger('#ffe26a', 0.3, 0.22);
      shake.kick(0.32);
      for (const i of ev.seats) {
        parts.burst({ x: seatX(i), y: 280, count: 20, speed: [80, 240], life: [0.4, 0.8], size: [4, 9], colors: ['#ffe26a', '#6cf5c1', '#fffaf0'], shape: 'star', gravity: 200, spin: 4 });
      }
      callouts.show('TRIPLE CHAIN!', { color: '#ffd954', sub: `+${fmt(ev.points)} · HEART +1`, life: 1.05, size: 32, yRatio: 0.27 });
    } else if (n === 2) {
      parts.burst({ x, y, count: 16, speed: [60, 190], life: [0.35, 0.7], size: [4, 8], colors: ['#6cf5c1', '#ffd954', '#fffaf0'], shape: 'star', spin: 4 });
    } else if (!ev.finished && !ev.starter) {
      flash.trigger('#ff4d5a', 0.22, 0.16);
      shake.kick(0.28);
    }
  };
  draw.onLost = () => {
    flash.trigger('#ff3d52', 0.32, 0.2);
    shake.kick(0.45);
  };
  return draw;
}
