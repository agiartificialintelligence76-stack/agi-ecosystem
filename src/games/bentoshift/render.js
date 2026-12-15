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

function diner(c, g, i, time) {
  const x = seatX(i), left = g.left / g.max;
  const mood = g.rest ? (g.happy ? 'happy' : 'sad') : left < .3 ? 'urgent' : '';
  const bob = time ? Math.sin(time * (mood === 'happy' ? 16 : 3) + i) * (g.rest ? 7 : 3) : 0;
  guest(c, i, x, 166 + bob, 1.08, mood, time && (time + i * 1.3) % 4 > 3.87);
  rect(c, x-118, 269, 236, 154, 26, '#9b2635', 6);
  rect(c, x-118, 262, 236, 151, 26, RED, 6);
  rect(c, x-108, 272, 216, 131, 19, '#562533', 4);
  if (g.rest) {
    rect(c,x-99,281,198,113,14,g.happy ? '#217068' : INK);
    text(c, g.happy ? 'YUM!' : 'OOF!', x, 340, 47);
    return;
  }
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
  const label = !fx.points ? '−1 s' : (['','','DOUBLE ','TRIPLE '][fx.seats.length] + '+' + fx.points);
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
    demand.fill(0);
    run.guests.forEach((g,i) => {
      diner(c,g,i,t);
      if (!g.rest) demand[wants(g)]++;
    });
    run.belt.forEach((p,i) => plate(c,p,plateAt(run,i,reduced),
      !run.started && i===1 && (!t || t%2<1.5),keys,showOrders ? demand[p.kind] : null));
    if (!reduced) for (const fx of effects) flight(c,fx,(run.elapsed-fx.at)/HZ);
  };
}
