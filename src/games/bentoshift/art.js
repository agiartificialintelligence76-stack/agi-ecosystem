// A little lacquer counter, painted in canvas paths. All coordinates for
// ingredients and faces are relative to their own centers.
import { cast } from '../kit/cast.js';

const diningCar = cast('bentoshift');
export const INK = '#392034', CREAM = '#fff3cd', RED = '#ec4935', TEAL = '#37c5af';
const OCEAN = '#174857', WHITE = '#fffdf1', GOLD = '#ffca52';
const PI = Math.PI;

function paint(c, fill, lw = 0, edge = INK) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = edge; c.stroke(); }
}

export function rect(c, x, y, w, h, r, fill, lw, edge) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(c, fill, lw, edge);
}

export function oval(c, x, y, w, h, fill, lw, edge) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, PI * 2);
  paint(c, fill, lw, edge);
}

export function path(c, points, fill, lw, edge) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) c.closePath();
  paint(c, fill, lw, edge);
}

function arc(c, x, y, r, a, b, color, w) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  paint(c, null, w, color);
}

export function sparkle(c, x, y, r, color = CREAM) {
  path(c, [x, y-r, x+r*.24, y-r*.25, x+r*.8, y, x+r*.24, y+r*.25,
    x, y+r, x-r*.24, y+r*.25, x-r*.8, y, x-r*.24, y-r*.25], color);
}

function rice(c) {
  rect(c, -38, -14, 76, 47, 20, '#ebbba0', 4);
  rect(c, -36, -14, 72, 38, 20, WHITE);
  for (let i = 0; i < 5; i++) oval(c, i * 12 - 24, i % 2 ? 21 : 15, 3, 2, '#ecc8a0');
}

export function food(c, kind, x, y, size = 1) {
  if (diningCar.draw(c, 9 + kind, x, y, (kind === 4 ? 98 : 88) * size)) return;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  if (kind === 0) {
    c.rotate(-.13);
    rice(c);
    rect(c, -47, -30, 94, 40, 17, '#ec5440', 5);
    rect(c, -44, -28, 88, 29, 15, '#ff8560');
    for (let j = -30; j < 29; j += 19) {
      c.beginPath();
      c.moveTo(j, -27);
      c.quadraticCurveTo(j+3, -8, j+15, 6);
      paint(c, null, 5, '#ffdfae');
    }
    rect(c, -32, -24, 21, 5, 3, WHITE);
  } else if (kind === 1) {
    c.rotate(.1);
    rect(c, -38, -31, 76, 72, 24, OCEAN, 5);
    rect(c, -31, -13, 8, 41, 4, '#54878c');
    rect(c, -36, -36, 72, 59, 22, '#fcf6dd', 6);
    rect(c, -19, -22, 38, 31, 10, '#f66053', 4);
    rect(c, -15, -17, 15, 22, 4, '#72c561');
    rect(c, 3, -17, 12, 9, 3, GOLD);
  } else if (kind === 2) {
    c.beginPath();
    c.moveTo(-19, -30);
    c.quadraticCurveTo(0, -54, 19, -30);
    c.bezierCurveTo(53, 12, 54, 36, 28, 37);
    c.lineTo(-28, 37);
    c.bezierCurveTo(-54, 36, -53, 12, -19, -30);
    paint(c, WHITE, 5);
    path(c, [-39, 17, -26, 34, 28, 34, 40, 17, 25, 23, -30, 25], '#efcda6');
    rect(c, -17, 2, 34, 36, 5, OCEAN, 4);
    rect(c, -12, 7, 6, 23, 3, '#478279');
    for (let i = -1; i < 2; i++) oval(c, i * 11, i * i * 8 - 20, 2.6, 3.9, INK);
  } else if (kind === 3) {
    c.rotate(.12);
    rice(c);
    rect(c, -45, -30, 90, 39, 12, '#ed811c', 5);
    rect(c, -42, -28, 84, 27, 10, '#ffd73a');
    rect(c, -34, -23, 62, 8, 4, '#fff08b');
    rect(c, -10, -32, 20, 65, 5, OCEAN, 4);
    rect(c, -6, -25, 6, 20, 3, '#54878c');
  } else {
    c.rotate(.88);
    rect(c, -4, -50, 8, 108, 4, '#db823e', 3);
    for (const [i, shade] of ['#ec76a4', WHITE, '#89ce61'].entries()) {
      const py = i * 30 - 35;
      oval(c, 0, py, 22, 20, shade, 4);
      arc(c, 0, py, 15, .35, PI * .91, '#b241462e', 5);
      oval(c, -7, py-8, 6, 4, '#ffffffbd');
    }
  }
  c.restore();
}

function ears(c, animal, fur) {
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (animal === 0) {
      path(c, [23,-49, 66,-81, 73,-10, 28,-19], fur, 6);
      path(c, [36,-42, 60,-65, 64,-28], '#fa817a');
    } else if (animal === 1) {
      c.rotate(.2);
      rect(c, 12,-110, 45,93,22, fur,6);
      rect(c, 23,-97, 23,70,11, '#ff96a4');
    } else {
      oval(c, 56, -49, 28, 27, fur, 6);
      oval(c, 56, -49, 16, 16, '#ac5445');
    }
    c.restore();
  }
}

export function guest(c, animal, x, y, scale, mood, blink = false, chef = false) {
  // The conductor and his two fellow commuters react to the order clock.
  // Align their paws with the ticket rail even as they hold up a late order.
  const happy = mood === 'happy', late = mood === 'sad' || mood === 'urgent';
  const pose = animal * 3 + (happy ? 1 : late ? 2 : 0);
  if (diningCar.draw(c, pose, x, y - 5 * scale, 190 * scale)) {
    if (happy) {
      for (const side of [-1, 1]) sparkle(c, x + side * 84 * scale, y - 49 * scale, 13 * scale, '#ffec7a');
    }
    return;
  }
  const fur = ['#ffb750', '#fff0e3', '#bd704d'][animal];
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  ears(c, animal, fur);
  oval(c, 0, 67, 65, 48, [RED, '#74ab82', '#5787ad'][animal], 5);
  rect(c, -79,-57,158,121,56,fur,6);
  if (animal === 0) {
    for (const j of [-1, 0, 1]) rect(c, j*19-6, -54, 12, j ? 21 : 28, 6, '#df7137');
    oval(c, 0, 29, 53, 32, CREAM);
    for (const side of [-1,1]) for (const i of [-1,1])
      path(c, [side*64, 12+i*7, side*90, 10+i*15], null, 4, INK);
  } else if (animal === 2) {
    oval(c, 0, 22, 36, 27, '#ffcf85');
  }
  for (const side of [-1, 1]) {
    const ex = side * 34;
    oval(c, side*50, 22,14,8, animal === 2 ? '#ec8967' : '#ff9183');
    if (blink || mood === 'happy') {
      arc(c, ex, 7, 11, PI + .28, 2*PI - .28, INK, 6);
    } else {
      oval(c, ex, 2, 8, 12, INK);
      oval(c, ex-2, -3, 3, 4, WHITE);
    }
    if (mood === 'sad') path(c, [ex-side*8, -23, ex+side*10,-15], null,5, INK);
    if (mood === 'urgent') path(c, [ex-side*9, -14, ex+side*10, -25], null,5, INK);
  }
  if (mood === 'happy') {
    oval(c, 0, 25, 14, 16, INK);
    oval(c, 0, 32, 9, 6, '#ff8b79');
    for (const i of [-1,1]) sparkle(c, i*97, -32, 17, '#ffef80');
  } else if (mood === 'sad' || mood === 'urgent') {
    arc(c, 0, 34, 10, PI+.25, 2*PI-.25, INK, 5);
    oval(c, 60,-20, 6,10, '#8adee7', 3);
  } else {
    oval(c, 0, 14, animal === 2 ? 11 : 6, 5, INK);
    arc(c,-8,19,8,0,PI,INK,4);
    arc(c,8,19,8,0,PI,INK,4);
  }
  if (chef) {
    rect(c, -82,-51,164,28,11,WHITE,5);
    oval(c,0,-37,10,10,RED);
    path(c, [75,-39, 113,-70, 110,-45, 136,-32, 80,-29], RED, 5);
  }
  for (const side of [-1,1]) {
    oval(c, side*53, 69,20,15, animal === 0 ? CREAM : fur,5);
    for (const i of [-1,1]) path(c,[side*53+i*5,80,side*53+i*5,73],null,2.5,'#84433e');
  }
  c.restore();
}

function lantern(c,x,y,s) {
  c.save();
  c.translate(x,y);
  c.scale(s,s);
  rect(c,-18,-82,36,41,4,INK);
  rect(c,-32,-49,64,96,28,'#ba3036',5);
  rect(c,-28,-44,46,84,22,'#ff5736');
  rect(c,-21,-37,18,67,9,'#ffaf57');
  for (let i=-3;i<=3;i++) path(c, [-29,i*10,29,i*10], null, 2, '#8024328a');
  rect(c,-18,45,36,11,3,INK);
  rect(c,-3,56,6,18,2,'#ffb34e');
  rect(c,-8,71,16,20,4,RED,3);
  c.restore();
}

export function matcha(c, x, y) {
  if (diningCar.draw(c, 14, x, y, 78)) return;
  rect(c,x-35,y-13,70,51,14,'#68d9ab',5);
  oval(c,x,y-14,34,10,CREAM,4);
  oval(c,x,y-13,26,7,'#6b8f32');
  sparkle(c,x-2,y+14,11,CREAM);
}

// Painted once at the current pixel ratio, reused behind the moving dishes.
export function shop(c) {
  const sunset = c.createLinearGradient(0,0,0,235);
  sunset.addColorStop(0,'#b2496c');
  sunset.addColorStop(.7,'#ff9766');
  sunset.addColorStop(1,'#ffd37a');
  rect(c,0,0,800,740,0,sunset);
  oval(c,507,127,56,56,'#ffe6a6');
  for(let i=0;i<12;i++) rect(c, i*79-80, 85+(i*23)%78, 72+i%3*29, 6, 3, '#ffe4a590');
  path(c,[0,205,170,154,306,202,562,112,680,190,800,151,800,299,0,299], '#be5b66');
  path(c,[0,188,170,224,375,170,647,209,800,151,800,287,0,287], '#783d57');
  for (let i=0;i<32;i++) {
    const h=23+(i*37)%43;
    rect(c, i*26,232-h,25,h,1,'#522e49');
    for (let j=0;j<3;j++) rect(c,i*26+5+j*6,241-h,3,6,1,'#ffb771');
  }
  for (let x=0;x<809;x+=100) rect(c,x-5,0,10,241,0,'#6a3842');
  for (const x of [6,272,528,794]) rect(c,x-11,0,22,246,0,'#a44d37',5);
  for (let i=0;i<7;i++) {
    const x=i*115;
    rect(c,x,-18,115,72,13,i%2 ? '#af2e38':RED,5);
    rect(c,x+8,36,99,5,2,'#ffc888');
    for(let j=0;j<4;j++) arc(c,x+15+j*28,28,12,PI,PI*2,'#ffc888',3);
  }
  for(const x of [42,758]) lantern(c,x,82,.93);
  for(let i=0;i<9;i++){
    const y=227+i*63;
    rect(c,0,y,800,63,0,i%2 ? '#f59a52':'#ffb05e',3,'#b35434');
    for(let j=0;j<13;j++) rect(c,(i*97+j*121)%800,y+8+(j*11)%45,14+j*4,3,2,'#ac482736');
  }
  rect(c,0,230,800,18,0,'#dc6d39',4);
  rect(c,10,451,780,280,138,INK);
  rect(c,10,441,780,280,138,'#bd4633',6);
  rect(c,21,451,758,257,128,'#fece73',3);
  rect(c,29,458,742,243,121,'#304454',5);
  rect(c,78,502,644,155,77,'#243344',5);
  rect(c,118,568,564,24,12,'#ffcb71',5);
  for (let i=0;i<22;i++) path(c,[138+i*25,575,133+i*25,580,138+i*25,585], null,3,'#bd5039');
}
