const TAU = Math.PI * 2;
const { sin, cos } = Math;
const mint = '#42ffec', pink = '#ff2985', yellow = '#ffc833', ink = '#130d30';

function arc(c, x, y, r, color, width, a = 0, b = TAU) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function vinyl(c, w) {
  c.translate(w / 2, w / 2);
  c.scale(w / 1600, w / 1600);
  const vinyl = c.createLinearGradient(-440, -720, 440, 720);
  ['#181437','#47397a','#241744','#292058','#161330'].forEach((col, i) => vinyl.addColorStop(i / 4, col));
  c.fillStyle = vinyl;
  c.fillRect(-800,-800,1600,1600);
  const light = c.createConicGradient(0, 0, 0);
  for (let i = 0; i < 2; i++) {
    ['#f278ba00','#ff599c26','#40dfff46','#4eefff08','#c088ff04','#f278ba00'].forEach((color, j) =>
      light.addColorStop(i * .5 + j * .1, color));
  }
  c.fillStyle = light;
  c.fillRect(-800,-800,1600,1600);
  for (let r = 211; r < 717; r += 9) {
    arc(c, 0, 0, r, r % 45 === 31 ? '#120e3099' : '#120e3061', 3);
    arc(c, 0, 0, r + 3, '#aa9bff22', 1);
  }
  arc(c, 0, 0, 762, ink, 90);
  arc(c, 0, 0, 787, '#fa328b', 8);
  arc(c, 0, 0, 724, mint, 5);
  for (let i = 0; i < 120; i++) {
    const a = i * TAU / 120;
    arc(c, 0, 0, 757, i % 15 < 2 ? yellow : i % 15 === 2 ? '#792865' : '#7a56da', 24, a, a + .038);
    if (i % 5 === 0) arc(c, 0, 0, 685, '#b58aff93', 7, a, a + .17);
  }
  arc(c, 0, 0, 212, '#9f8bf5', 4);
  arc(c, 0, 0, 196, '#171130', 10);
  arc(c, 0, 0, 100, '#ae275f', 181);
  c.fillStyle = '#ee7ca0';
  c.rotate(-.19);
  const mark = new Path2D('M-90 20 L-36 6 L-94 -136 L-42 -143 L-1 -19 L55 -154 L103 -124 L34 6 L91 21 L78 88 L22 129 L-22 129 L-78 88 Z M-65 42 L-35 83 L-13 72 Z M65 42 L35 83 L13 72 Z');
  c.fill(mark, 'evenodd');
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    for (let j = 0; j < 3; j++) {
      const x = j * 43 - 58;
      c.fillStyle = '#9582ed92';
      c.beginPath();
      c.moveTo(x, 640); c.lineTo(x + 29, 640); c.lineTo(x + 45, 605); c.lineTo(x + 16, 605); c.fill();
    }
  }
}

export function speaker(c, w, h) {
  c.fillStyle = '#110b23'; c.fillRect(0,0,w,h);
  c.lineWidth = 18;
  c.strokeStyle = '#50377e'; c.strokeRect(13,13,w - 26,h - 26);
  c.strokeStyle = '#9560b9'; c.lineWidth = 4; c.strokeRect(6,6,w - 12,h - 12);
  for (const y of [w / 2,h - w / 2]) {
    const g = c.createRadialGradient(w/2, y, 1, w/2, y, w * .42);
    ['#fff','#ff1b73','#110b23','#201639','#604279','#141028','#291245'].forEach((col, i) => g.addColorStop(i / 6, col));
    c.beginPath(); c.arc(w/2, y, w*.42, 0, TAU); c.fillStyle = g; c.fill();
    for (const [r,col,d] of [[.41,'#6957a0',5],[.35,pink,7],[.28,'#b484db',3],[.149,'#ef1b94',6]]) {
      arc(c, w/2, y, r*w, col, d);
    }
    arc(c,w/2,y,w*.358,'#ffdaa6',5,3.5,5);
  }
  c.fillStyle = yellow;
  for(let i=0;i<5;i++) c.fillRect(w*.29+i*w*.09,h*.5-7,w*.06,14);
}

// Two layers of silhouettes. Inked hands and glow sticks stand clear of
// the parapet, below the fighters' outlines.
export function crowd(c,w,h) {
  for(let i = 0; i < 64; i++) {
    const x = (i+.5)*w/64, y = h*(.38+.14*sin(i*47));
    c.fillStyle = i % 2 ? '#271141' : '#160b30';
    c.strokeStyle = c.fillStyle;
    c.lineWidth = 10;
    c.beginPath(); c.ellipse(x,y,12,15,.15*sin(i),0,TAU); c.fill();
    c.beginPath(); c.moveTo(x-20,h); c.lineTo(x-15,y+15); c.lineTo(x+14,y+13); c.lineTo(x+20,h); c.fill();
    for(const side of [-1,1]) {
      const end = x + side*(30+15*cos(41*i+side)), top = y+3+sin(i*7+side)*32;
      c.beginPath(); c.moveTo(x,y+21); c.lineTo(x+side*21, y+30); c.lineTo(end,top); c.stroke();
      c.fillRect(end-7,top-9,13,12);
      if (i%4===1 && side===1) {
        c.save(); c.translate(end,top-10); c.rotate(sin(i)*.8);
        c.fillStyle = i%3 ? mint : yellow; c.fillRect(-2,-26,5,26); c.restore();
      }
    }
    arc(c,x,y,12,'#d44195',2,3.8,5.6);
  }
}
