// Rolling stock for the three stretches of the line. One car is two hundred
// drawing units wide. All detail is baked into the roof layer at resize time.
import { line, rect, poly, shade, light, noise, tech, lettering } from './paint.js';

const INK = '#080b1e';
function panel(c, fill, x, y, w, h, radius) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fillStyle = fill;
  c.fill();
}

function ink(c, fill, shape) {
  c.fillStyle = fill;
  c.fill(new Path2D(shape));
}

function bolt(c,x,y) {
  rect(c,INK,x-2,y-2,5,6);
  rect(c,'#8695ae',x-2,y-2,4,3);
  rect(c,'#d5ecfc',x-2,y-2,4,1);
}

// Profiles are kept in silhouette so the small faces read even at phone size.
const faces = [
  // Crooked brim, coat and ticket inspector's collar
  'M-21 39L-18 24-8 18-9 13-7 13-11 6-11 -5-14 -10-14 -14 6 -15 10 -12 9 -8 17 -5 9 -5 8 -1 12 3 9 4 8 10 4 11 4 15 10 15 9 20 16 26 18 42Z',
  // Bun, fringe, large scarf
  'M-21 40Q-20 26-12 21L-13 16-8 13Q-14 8-11 1C-24 -3-15 -17-7 -11Q1 -20 10 -9L12 -1 9 -4 9 1 12 4 9 5 8 10 4 11 5 14 14 14 13 21 21 28 19 42Z',
  // Commuter with headphones
  'M-21 42L-16 23-9 19-14 15-8 12-11 3-13 4Q-14 -13-3 -12L-5 -16Q7 -14 13 -9L9 -9 12 -4 8 -5 9 0 12 5 9 5 7 11 4 11 4 15Q18 20 20 42Z',
  // A sleepy cat at the window
  'M-14 36L-10 10-15 3-13 -11-5 -6 3 -6 11 -12 13 0 16 4 12 9 8 11 15 36Z',
];
function rider(c,x,y,person,flip) {
  c.save();
  c.translate(x,y);
  c.scale(flip ? -1 : 1,1);
  c.save(); c.translate(1.4,-1.1);
  ink(c,'#ffe59d',faces[person]);
  c.restore();
  ink(c,'#181530',faces[person]);
  if (person===0) {
    line(c,'#985844',1.6,-11,-6,8,-7);
    poly(c,'#784250',-3,13,5,17,1,28);
  } else if (person===1) {
    ink(c,'#852f3f','M-9 16 Q0 20 14 15L11 20 3 22-8 36-16 37-6 22Z');
    line(c,'#ffc177',1,-8,16,5,18,12,16);
  } else if (person===2) {
    ink(c,'#594555','M-8 -1 Q-6 -12-1 -11 Q-5 -6-4 -1C2 -1 2 8-4 8Q-11 8-8 -1Z');
    rect(c,'#9ce4ee',-6,2,3,2);
    line(c,'#ca8371',1,-6,8,-4,15,1,19,3,34);
  } else {
    line(c,'#f8c876',1.7,-7,2,-4,3,-2,2);
    line(c,'#f8c876',1.7,4,2,7,3,9,2);
    line(c,'#181530',1,6,6,22,3);
    line(c,'#181530',1,6,6,20,9);
    line(c,'#ed3c30',3,-10,13,9,13);
    rect(c,'#ffcc62',6,14,3,4);
  }
  c.restore();
}

function commuter(c,index) {
  // Ivory enamel body with a vermilion express stripe.
  rect(c,shade(c,0,134,'#7f6e76','#fff2ca','#b9af9e','#645867'),-100,0,200,134);
  rect(c,'#0c1329',-100,3,200,6);
  rect(c,'#de5029',-100,4,200,3);
  rect(c,'#a42829',-100,93,200,24);
  rect(c,'#ff831e',-100,94,200,2);
  rect(c,'#fe5f39',-100,100,200,14);
  rect(c,'#fff598',-100,120,200,3);
  for (let i=0;i<40;i++) {
    const y = noise(i+300)*134;
    rect(c,i%2?'#12223e36':'#fff3df40',noise(i*3+index)*160-94,y,noise(i*4)*25,.9);
  }
  // One broad lit window and a smaller one in the sliding door.
  panel(c,'#f6e6c3',-94,13,129,73,6);
  panel(c,INK,-94,12,129,72,6);
  panel(c,'#30324a',-91,15,123,66,4);
  panel(c,INK,42,1,53,133,6);
  panel(c,shade(c,4,127,'#a5786b','#efe4c5','#64819a'),45,4,47,130,5);
  rect(c,'#922b30',45,93,47,24);
  rect(c,'#eb562a',45,95,47,19);
  rect(c,'#fff598',45,120,47,3);
  panel(c,INK,49,12,39,72,5);
  c.save();
  c.beginPath();
  c.rect(-88,18,117,60);
  c.rect(53,17,31,61);
  c.clip();
  rect(c,shade(c,17,78,'#ad503c','#ffe886','#ffb854','#e85e32','#7c3340'),-89,16,173,63);
  for (let i=0;i<5;i++){
    const x=i*40-87;
    rect(c,'#7c3d4a84',x,38,34,36);
    rect(c,'#f8853b',x+3,41,28,20);
    rect(c,'#ffc654',x+3,42,28,2);
  }
  rect(c,'#fff4b0',-89,21,175,4);
  rect(c,'#482438',-89,27,175,2);
  for (let i=0; i<8; i++){
    const x=i*22-77;
    line(c,'#5a3036',1.5,x,28,x,32,x-3,36,x+3,36,x,32);
  }
  const id = ((index%4)+4)%4;
  rider(c,-69,53,id,false);
  rider(c,-26,55,(id+1)%3,true);
  if (id%2===0) rider(c,12,59,(id+2)%3,true);
  else rider(c,68,52,id===1?0:1,true);
  if (index===0) rider(c,67,66,3,false);
  // Reflection in the moving glass.
  poly(c,'#fff3bb29',-41,16,-5,16,-55,79,-90,79);
  poly(c,'#fff3bb20',1,16,10,16,-39,79,-48,79);
  poly(c,'#fce1b92a',82,17,88,17,58,79,40,79);
  c.restore();
  rect(c,INK,-49,15,4,65);
  rect(c,'#cc734d',-48,17,1,62);
  rect(c,'#704536',81,85,7,3);
  for (const x of [-88,28]) bolt(c,x,88);
  lettering(c,tech(10),'Nº '+String(12+index).padStart(2,'0'),INK,-84,106);
  line(c,'#ffbd72',2,-36,102,4,102,12,108,24,108);
  line(c,'#ffbd72',2,-36,108,-3,108,4,113,24,113);
}

function freight(c,index) {
  // Sun-eaten paint on a corrugated freight car.
  rect(c,shade(c,0,134,'#472332','#f0973d','#b14421','#65312b'),-100,0,200,134);
  for (let i=-5;i<5;i++) {
    const x=i*18;
    rect(c,'#693337',x,8,13,116);
    rect(c,'#aa4724',x+3,10,10,113);
    rect(c,'#ffb558',x-2,9,2,113);
  }
  rect(c,'#58202a',-98,7,196,8);
  rect(c,'#e88238',-98,9,196,4);
  rect(c,'#ffce79',-98,8,196,1);
  for (const sign of [-1,1]) {
    c.save(); c.scale(sign,1);
    poly(c,'#461c27',17,96,89,10,94,10,94,28,17,117);
    poly(c,'#b44b25',13,95,89,12,93,14,92,22,11,115);
    line(c,'#fdca78',2,13,95,89,12);
    rect(c,'#511e27',82,12,14,113);
    rect(c,'#c3542d',84,15,9,112);
    rect(c,'#fda345',84,15,1.8,112);
    for (const y of [20,35,84,119]) bolt(c,88,y);
    c.restore();
  }
  // Scuffed oxide and brush marks.
  for (let j=1;j<=146;j++) {
    const x=noise(j+index)*172-86, y=noise(j*26)*112+14;
    rect(c,j%3?'#471f1e80':'#ffcc8c50',x,y,noise(j*13)*4+.5,noise(j*37)*noise(j)*21);
  }
  panel(c,'#552837',-46,15,91,50,5);
  panel(c,'#21223a',-43,17,86,45,3);
  for (let i=0;i<6;i++) poly(c,'#db7134',-42+i*15,19,-35+i*15,19,-39+i*15,24,-46+i*15,24);
  if (index%2===0) {
    lettering(c,tech(26),'F-'+String(27+index),'#fff2ae',0,44,'center');
  } else {
    for(let x=-28;x<23;x+=21) {
      poly(c,'#ffe4ac',x,30,x+8,30,x+19,41,x+8,52,x,52,x+11,41);
    }
  }
  for (let j=-3;j<=3;j++) rect(c,'#e1a356',j*9-3,86,7,2);
  rect(c,INK,-99,116,198,17);
  for (let i=-4;i<4;i++) poly(c,'#f8b947',i*22,118,i*22+11,118,i*22+5,128,i*22-6,128);
}

function vault(c,index) {
  // Brushed ceramic panels house a suspended faceted memory prism.
  rect(c,shade(c,0,134,'#1f175d','#6f84bb','#2b2666','#252247'),-100,0,200,134);
  rect(c,INK,-99,8,198,6);
  rect(c,'#77fff1',-99,8,198,2);
  for(const sign of [-1,1]) {
    c.save();c.scale(sign,1);
    poly(c,INK,100,21,68,21,38,50,38,74,74,115,99,115);
    poly(c,'#6469bb',100,25,69,25,47,52,67,41,99,41);
    poly(c,'#383b88',100,109,76,109,48,76,70,92,99,92);
    line(c,'#e4daff',2.4,99,25,69,25,47,52);
    for(let i=0;i<4;i++) {
      const y=47+11*i;
      rect(c,'#404975',53,y,39,7);
      rect(c,'#111b3d',53,y+2,39,3);
      rect(c,'#87f8ff',56,y,37,1.7);
    }
    line(c,'#cd669c',2,96,95,70,95,57,87);
    for (const x of [72,86])bolt(c,x,34);
    c.restore();
  }
  panel(c,INK,-43,4,86,117,13);
  panel(c,'#385085',-39,7,78,110,11);
  panel(c,shade(c,12,109,'#170c36','#193367','#421561','#121934'),-37,10,74,103,10);
  const hue = index%2===0 ? '#52edf9' : '#e59aff';
  line(c,hue,2,-29,16,-7,16);
  line(c,hue,2,7,16,29,16);
  light(c,hue+'8a',0,57,42,51);
  poly(c,hue,0,20,19,55,0,89,-19,55);
  poly(c,'#ffffff',0,20,0,53,-19,55);
  poly(c,'#6d84e8',0,53,19,55,0,89);
  poly(c,'#292552',0,33,12,55,0,75,-12,55);
  poly(c,hue,0,44,5,55,0,64,-5,55);
  for(const dy of [0,6])line(c,'#d67cff',2,-32,89+dy,-20,100+dy,20,100+dy,32,89+dy);
  for (const x of [-31,29]) {
    for(let j=0;j<9;j++)rect(c,hue+'9c',x,24+j*7,4,j%4?1:3);
  }
  rect(c,INK,-100,123,200,11);
  rect(c,hue,-100,124,200,2);
}

function suspension(c,accent) {
  rect(c,INK,-100,133,200,10);
  rect(c,'#667ba2',-100,134,200,2);
  for (const x of [-62,62]) {
    for (const [r,col] of [[31,INK],[25,'#3d4d77'],[19,'#111936'],[9,'#485880']]) {
      c.beginPath(); c.arc(x,159,r,0,Math.PI*2); c.fillStyle=col; c.fill();
    }
    rect(c,'#060a21',x-34,142,68,14);
    rect(c,'#313852',x-31,142,62,3);
    bolt(c,x,159);
  }
  panel(c,'#10142b',-35,141,70,28,5);
  for(let j=0;j<3;j++)rect(c,'#293553',-33,144+j*6,64,3);
  rect(c,accent,-25,145,11,2);
  line(c,'#4d5d8c',3,-99,166,-62,166,-41,153,41,153,62,166,99,166);
}

const rollingStock = [commuter, freight, vault];
export function carriage(c,edge,district,key) {
  const count = Math.ceil(edge);
  c.save();
  c.scale(1/200,1/200);
  c.translate(0,57);
  for (let i=-count;i<=count;i++) {
    c.save(); c.translate(i*200,0);
    rollingStock[district](c,i);
    suspension(c,key);
    rect(c,INK,-102,2,5,132);
    rect(c,'#808ba3',-96,4,1,128);
    rect(c,shade(c,0,29,'#090822cf','#09082200'),-100,0,200,29);
    c.restore();
  }
  rect(c,'#203056',-edge*200,190,edge*400,12);
  rect(c,'#616a86',-edge*200,190,edge*400,3);
  c.restore();
}

// Only the moving glints are redrawn on each frame. The spacing matches the
// centre of each cached car, so highlights don't slide when the screen rotates.
export function glints(c,{w,h,u,y},district,t) {
  c.save();
  c.translate(w*.5,y+.285*u);
  c.scale(u/200,u/200);
  const extent = Math.ceil(w/(2*u));
  const wheels = h-y>u;
  const phase = t*17;
  const dx = 15*Math.cos(phase), dy = 15*Math.sin(phase);
  for (let i=-extent;i<=extent;i++) {
    const x = 200*i;
    if (district===0) {
      // A station lamp slides across the passenger windows.
      const position = ((t*.71+i*.17)%1+1)%1;
      const offset = 134-500*position;
      if (offset>-120 && offset<130) {
        c.save(); c.translate(x,0);
        c.beginPath();
        c.rect(-88,18,37,60); c.rect(-47,18,76,60); c.rect(53,17,31,61);
        c.clip();
        poly(c,'#fff9e32b',offset,17,offset+18,17,offset-33,78,offset-52,78);
        poly(c,'#fff9e336',offset+22,17,offset+26,17,offset-26,78,offset-30,78);
        c.restore();
      }
    } else if (district===2) {
      const pulse = 1+Math.cos(4*t-i);
      const col = i%2 ? '#ffb8ff' : '#7afffc';
      light(c,col+'8f',x,55,11+14*pulse,21+12*pulse);
      poly(c,'#fff9ff',x,55-4*pulse,x+3*pulse,55,x,55+4*pulse,x-3*pulse,55);
    }
    if (wheels) {
      for (const axle of [x-62,x+62]) {
        for (const sign of [-1,1]) {
          const cy = 159+dy*sign;
          if (cy>158) rect(c,'#778eac',axle+dx*sign-2,cy-2,4,4);
        }
      }
    }
  }
  c.restore();
}
