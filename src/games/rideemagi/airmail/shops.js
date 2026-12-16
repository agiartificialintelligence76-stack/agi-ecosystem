// Rooftop shops, drawn in sign-painter's colors. A stop carries the same
// livery and trade from its bay window to the stalls on the street below.
import { box, curve, gradient, heart, INK, line, oval, PAPER, poly, RED, shine, SUN, TAU } from './paint.js';
import { STOPS } from './rules.js';
import portraits from './recipients.webp';

const trades = [
  //             painted wood, canvas,   light,     stucco
  ['gelato',     '#863955', '#ec7795', '#ffa5af', '#f6d7ae'],
  ['bakery',     '#224864', '#2c8694', '#84c0b6', '#ffd593'],
  ['fisher',     '#264572', '#437abd', '#71bdcf', '#fff0c8'],
  ['orchard',    '#38654b', '#8da43f', '#e4cd53', '#f2a572'],
  ['coffee',     '#783937', '#bc6039', '#eeac54', '#ffbe8c'],
  ['florist',    '#175565', '#289581', '#97d8a1', '#ffc5b6'],
].map(([trade,wood,cloth,trim,wall]) => ({ trade, wood, cloth, trim, wall }));
export function shop(id) {
  return trades[id % trades.length];
}
const honey = '#ffcb57', umber = '#73383a', cream = '#ffefbe';

// These little paintings work both as hung signs and behind the glass.
export function goods(c, trade) {
  if (trade === 'gelato') {
    poly(c,'#ffbb5e',[-11,-1,10,-1,0,22],INK,2);
    line(c,umber,1.4,-5,4,4,12,0,15);
    line(c,umber,1.4,5,4,-3,11);
    for (const j of [-1,1,0]) {
      const x=j*8, y=j?-4:-13;
      oval(c,j<0?'#ff8199':j?'#71d8b6':PAPER,x,y,8,8,INK,1.6);
      oval(c,'#fffbe685',x-3,y-3,3,2);
    }
    oval(c,RED,3,-19,4,4,umber,1.4);
  } else if (trade === 'fisher') {
    curve(c,'#9ee5ef','M-24 -12L-13 -4Q6 -20 24 -3Q19 13 -12 6L-21 15L-21 2Z',INK,2);
    curve(c,PAPER,'M-12 2Q4 7 22 -3Q16 11 -12 5Z');
    curve(c,null,'M9 -9Q3 -2 10 5',INK,1.9);
    line(c,'#3384af',1.7,-7,-3,-5,0,-3,-4,-1,-1,1,-6);
    oval(c,INK,15,-3,2.4);
    oval(c,PAPER,23,-17,3.2); oval(c,PAPER,19,-11,1.9);
  } else if (trade === 'coffee') {
    oval(c,null,15,1,7,6,PAPER,4);
    curve(c,PAPER,'M-16 -5H14Q13 14 0 14Q-16 13 -16 -5Z',INK,2);
    oval(c,'#773125',-1,-5,14,4,PAPER,2);
    oval(c,cream,0,-5,6,1.6);
    oval(c,honey,0,15,20,2.6);
    for (const x of [-5,1,7]) {
      c.save();c.translate(x,-10);curve(c,null,'M0 0Q-5 -4 0 -10',PAPER,1.7);c.restore();
    }
  } else if (trade === 'orchard') {
    curve(c,'#ff9635','M0 -10C-18 -20 -26 10 -2 17Q14 19 18 3Q20 -15 0 -10Z',INK,2);
    curve(c,'#ef5340','M6 -10Q24 1 4 14Q-10 20 -16 1Q2 16 6 -10Z');
    curve(c,'#a1da65','M-2 -10Q-6 -23 -20 -19Q-18 -8 -2 -10Z',INK,1.9);
    curve(c,null,'M7 -21Q-4 -15 0 -7M0 -7Q8 -4 2 7',INK,1.7);
    oval(c,cream,-9,-4,3,2.5);
  } else if (trade === 'florist') {
    for (let i=0; i<7; i++) {
      c.rotate(TAU/7);
      oval(c,i%2?'#ff91a7':'#ffd3bd',0,-11,7,10,INK,1.7);
    }
    oval(c,SUN,0,0,9,9,INK,1.8);oval(c,cream,-3,-3,3);
  } else {
    curve(c,'#dd6528','M-22 16Q-26 -12 -8 -15Q8 -19 19 -8Q25 3 21 16L9 5L-8 5Z',INK,2.4);
    curve(c,honey,'M-22 9C-23 -18 22 -25 22 10Q6 -8 -22 9Z');
    for (const d of [-1,1]) {
      c.save();c.scale(d,1);
      curve(c,'#ffab32','M3 3L9 -14Q19 -11 19 -6L9 6Z',umber,1.7);
      line(c,cream,2,11,-10,15,-7); c.restore();
    }
    curve(c,honey,'M-9 -15Q0 -20 9 -15L4 4H-4Z',umber,2.1);
    line(c,PAPER,2,-5,-12,1,-13);
  }
}

function signboard(c, p, night) {
  c.save();
  const metal=night?'#b68693':umber;
  // Bent brass bracket and two chains.
  curve(c,null,'M-27 -26Q-38 -37 -25 -37H25Q37 -37 28 -26',INK,5);
  line(c,honey,2,-25,-38,25,-38);
  for (const d of [-1,1]) {
    line(c,metal,4,16*d,-33,16*d,-20);
    oval(c,honey,16*d,-29,3.3,4,INK,1.5);
  }
  oval(c,'#48234566',3,6,37,31);
  oval(c,metal,0,2,36,31,INK,2.6);
  oval(c,p.wood,0,0,34,29,cream,2.4);
  oval(c,null,0,0,31,26,honey,1.4);
  if (night) oval(c,'#ffec7d38',0,-4,34,26);
  goods(c,p.trade);
  c.restore();
}

// Deep-set transom, turned columns and a scalloped serving ledge. Place
// the delivery recipient at the sill, rather than behind a glass pane.
export function hatch(c,x,p,night) {
  c.save();c.translate(x,114);
  const stone=night?'#ae9ab3':cream;
  box(c,'#4d1b365a',-60,-42,132,127,8);
  curve(c,p.wood,'M-61 63V-7C-61 -78 61 -78 61 -7V63Z',INK,2.4);
  curve(c,null,'M-54 28V-4C-54 -69 54 -69 54 -4V28',p.trim,4);
  curve(c,gradient(c,-36,88,'#352b44',night?'#d04b49':'#ad5239','#f9b653'),
    'M-45 38V-3C-45 -58 45 -58 45 -3V38Z',honey,3);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    curve(c,p.cloth,'M20 -37Q36 -32 44 -14V34H33L38 7Q26 0 20 -37Z',INK,1.5);
    line(c,p.trim,2,29,-24,38,2);line(c,honey,3,35,5,45,5);
    box(c,stone,47,-7,14,64,2,INK,1.6);
    box(c,p.cloth,48,-3,8,57,2);
    box(c,p.trim,49,-3,3,55,1);
    box(c,p.wood,43,-9,22,10,2,INK,1.6);
    line(c,honey,2,45,-7,63,-7);
    box(c,p.wood,45,24,18,9,2,INK,1.6);
    c.restore();
  }
  box(c,p.wood,-58,31,116,33,3,INK,2);
  box(c,null,-49,39,98,19,3,p.trim,1.8);
  for (const a of [-1,1]) {
    poly(c,honey,[a*7,48,a*18,45,a*39,48,a*19,51]);
  }
  shine(c,0,48,7,honey);
  box(c,stone,-66,28,132,9,3,INK,2);
  box(c,stone,-68,61,136,10,2,INK,2);
  line(c,p.cloth,3,-65,68,65,68);
  c.restore();
}

function pane(c,p,night) {
  c.save();
  const pane = new Path2D('M-33 47V-4A33 33 0 1 1 33 -4V47Z');
  c.fillStyle=gradient(c,-40,86,night?'#ffba56':'#243358',night?'#fff280':'#7995bb',night?'#e87746':'#3a526d');
  c.fill(pane);c.strokeStyle=p.wood;c.lineWidth=10;c.stroke(pane);
  c.strokeStyle=p.trim;c.lineWidth=2;c.stroke(pane);
  c.clip(pane);
  line(c,p.wood,4,0,-37,0,38);
  for (const sign of [-1,1])line(c,p.wood,2.5,0,-4,sign*23,-27);
  line(c,p.wood,5,-34,-4,34,-4);
  oval(c,cream,0,-4,5,5,p.wood,2);
  poly(c,'#fff7da4d',[-34,15,26,-44,40,-44,-34,31]);
  poly(c,'#fff7da4d',[-34,35,39,-37,39,-28,-34,43]);
  c.restore();
}

// Fit the trade sign into one side bay and arched windows into the
// remaining space, even on the asymmetrical first and last houses.
export function sideBays(c,w,aw,p,night,flowers) {
  const right=w-aw;
  for (const side of [-1,1]) {
    const room=(side<0?aw:right)-92;
    if (room<46) continue;
    const hasSign=(side<0?aw>=right:aw<right);
    const n=Math.max(1,Math.floor(room/92));
    const step=room/n;
    for(let i=0;i<n;i++) {
      const x=aw+side*(68+(i+.5)*step), sign=hasSign&&i===0;
      const k=Math.min(1,step/(sign?80:94));
      c.save();c.translate(x,sign?112:122);c.scale(k,k);
      if(sign)signboard(c,p,night);
      else pane(c,p,night);
      if(!sign || k>.87)flowers(c,0,sign?66:47,sign?64:87);
      c.restore();
    }
  }
}

// Six neighbors in trade order. The atlas rows are the waiting pose,
// the letter pose, closed eyelids and a separate front paw. Its wrist
// stays pinned to the sleeve as the courier approaches from the left.
const CELL = 224;
const sheet = new Image();
sheet.src = portraits;
export const recipientsReady = sheet.decode();
const wrists = [
  [166,170], [165,171], [174,169], [181,172], [183,159], [174,167]
];

function cel(c, resident, row) {
  c.drawImage(sheet,resident*CELL,row*CELL,CELL,CELL,0,0,CELL,CELL);
}

export function guest(c,id,t,done) {
  const resident=id%trades.length;
  const beat=t ? Math.sin(t*3.7+id) : 0;
  const bounce=done ? 3+beat*2.5 : beat*1.2;
  c.save();
  c.translate(0,22-bounce);
  c.rotate(.024*beat);
  c.scale(-.4,.4);
  c.translate(-CELL/2,-220);
  cel(c,resident,done ? 1 : 0);
  if(!done) {
    if(t && (t+id*.73)%3.7>3.56) cel(c,resident,2);
    const [x,y]=wrists[resident];
    const wave=t ? Math.sin(t*8+id*2)*.14 : 0;
    c.translate(x,y);
    c.rotate(.05+wave);
    c.translate(-x,-y);
    cel(c,resident,3);
  }
  c.restore();
  if(done) {
    heart(c,42,-36+beat*4,19,RED);
    shine(c,52,-47+beat*2,5,PAPER);
  }
  // Leave the face clear and pin the final stop's rosette to the ledge.
  if(id>0 && id%STOPS===0) {
    c.save();
    c.translate(-48,19);
    poly(c,RED,[-7,3,-11,24,0,17,9,24,7,3],INK,1.8);
    oval(c,SUN,0,0,12,12,INK,2);
    oval(c,RED,0,0,8,8,cream,1);
    shine(c,0,0,7,PAPER);
    c.restore();
  }
}
