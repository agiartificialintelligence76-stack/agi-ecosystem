import { INK, CREAM, RED, TEAL, rect, oval, path, guest, sparkle, food, shop } from './art.js';
import { wants, HZ, FOODS, REFILL } from './rules.js';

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

// Rainy express. Each band of windows travels at a different speed.
function express(c, run, time) {
  c.save();
  c.beginPath();
  c.rect(0, 0, 800, 229);
  c.clip();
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
  for (let i=0;i<60;i++) {
    const x=(i*137+time*336)%860-40, y=(i*67+time*410)%280-24;
    path(c,[x,y,x+11,y+17],null,2,'#c4f5ff70');
  }
  for (const x of [10,268,532,790]) {
    rect(c,x-16,-4,32,240,0,INK);
    rect(c,x-10,-4,20,240,0,'#285567');
    rect(c,x-9,37,6,180,2,'#7ee5ce');
    rect(c,x-21,45,42,77,20,'#ff6759',4);
    for(let j=0;j<4;j++) rect(c,x-17,58+j*14,34,5,2,'#ffd183');
  }
  rect(c,0,-4,800,35,0,INK);
  for(let i=0;i<16;i++) rect(c,i*50+6,10,40,10,4, i%4 < run.tea ? '#99f9c4' : '#724567');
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
    for (let j=0;j<3;j++) {
      const y = (time*78+j*25)%75;
      oval(c,x+80+Math.sin(j+y*.09)*9,217-y,9,12,'#ebffeb90');
    }
    rect(c,x+40,210,70,51,14,'#68d9ab',5);
    oval(c,x+75,209,34,10,CREAM,4);
    oval(c,x+75,210,26,7,'#6b8f32');
    sparkle(c,x+73,237,11,CREAM);
  }
  rect(c, x-118, 269, 236, 154, 26, '#9b2635', 6);
  rect(c, x-118, 262, 236, 151, 26, RED, 6);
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
  rect(c,x-99,384,198*left,12,6,left < .3 ? '#ff6746' : '#60eab0');
}

function plate(c, p, [x,y], guide, keys, count) {
  oval(c,x,y+7,58,56,'#180f26c9');
  oval(c,x,y,57,56,p.refill ? '#68858a' : CREAM,5,guide ? '#ffdc43' : INK);
  oval(c,x,y,48,47,p.refill ? '#456270' : '#fff9e8',4,guide ? RED : TEAL);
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
  if (count > 1) {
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
  return function draw(run, time, effects, reduced, keys, showOrders) {
    c.drawImage(backdrop,0,0,800,740);
    const t = reduced ? 0 : time;
    if (!run) {
      guest(c,0,400,285+6*Math.sin(t*3),2.54,'happy',false,true);
      oval(c,400,570,292,110,INK);
      oval(c,400,554,292,110,CREAM,9);
      oval(c,400,552,266,89,'#fffaf0',8,TEAL);
      food(c,1,254,510,1.76);
      food(c,4,540,502,1.74);
      food(c,0,394,555,2.35);
      for(const x of [104,696]) sparkle(c,x,311,40+7*Math.sin(t*3),'#fff086');
      return;
    }
    express(c,run,t);
    // Inlaid rails on the belt carry the tea meter all the way around.
    for (let i=0;i<40;i++) {
      const [x,y] = plateAt(run,i/4,reduced);
      oval(c,x,y,9,9, i%4 < run.tea ? '#6adabd' : '#604661');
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
        plate(c,p,plateAt(run,i,reduced),!p.refill && (partner ? partner.order[1]===p.kind : !!demand[p.kind]),keys,null);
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
      !run.started && i===1 && (!t || t%2<1.5),keys,showOrders ? demand[p.kind] : null));
    if (!reduced) for (const fx of effects) flight(c,fx,(run.elapsed-fx.at)/HZ);
  };
}
