import { mirror } from './inside.js';
import { hot, x, y, legal, canLeap, SIZE } from './rules.js';
import { rng } from '../kit/fx.js';
import { cast } from '../kit/cast.js';

const thieves = cast('catburglar');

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

function exhibit(c, i) {
  oval(c,'#15122b70',3,24,39,14);
  rect(c,'#19132d',-36,-28,72,63,8);
  rect(c,'#544361',-35,-35,70,56,6);
  rect(c,'#342949',-31,-30,62,47,4);
  rect(c,'#9381a0',-24,24,48,3);
  if (i%3) {
    // Art deco urn.
    if (thieves.draw(c, 8, 0, -14, 64)) return;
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

function jewel(c) {
  if (thieves.draw(c, 7, 0, 0, 65)) {
    spark(c, 19, -19, 11);
    return;
  }
  shape(c,'#40d0ff',-29,-7,-14,-21,14,-21,29,-7,0,25);
  shape(c,'#4369dc',-29,-7,29,-7,0,25);
  shape(c,'#75f6ff',-14,-7,14,-7,0,25);
  shape(c,'#e8ffff',-14,-7,0,-21,14,-7);
  spark(c,19,-19,11);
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
  rect(c,black,-4,-4,624,631,23);
  const [floor, glow] = [
    ['#2a494d','#406166'],['#4b294e','#754b66'],['#222f58','#3a5180']
  ][(scene.level-1)%3];
  rect(c,'#a46340',0,0,616,616,21);
  rect(c,'#ffd18a',0,0,616,610,21);
  rect(c,ink,6,6,604,600,17);
  for (let i = 0; i < SIZE * SIZE; i++) {
    c.save();
    c.translate(coord(x(i)),coord(y(i)));
    const lit = hot(room,i,turn), pad = room.pads[i] !== null;
    const dark = (x(i)+y(i))%2;
    rect(c,lit?'#8e1837':'#1e213f',-46,-44,92,93,8);
    rect(c,lit?'#d62446':dark?floor:glow,-46,-46,92,89,8);
    rect(c,lit?'#ff5761':dark?'#65799b':'#7388a9',-38,-44,76,2);
    if (pad) {
      rect(c,lit?'#ff5552':'#252644',-40,-36,80,70,5);
      for (let j = -1; j <= 1; j++) {
        const v = j * 23;
        stripe(c,lit?'#a41a36':'#433353',12,-37,v,37,v);
        if (lit) stripe(c,'#ffc8a3',3,-36,v,36,v);
        for(const u of [-36,36]) oval(c,lit?'#fff4bd':'#fc6f6d',u,v,4);
      }
      if (lit) {
        oval(c,'#a21333',0,0,18);
        for (const k of [-1,1]) stripe(c,cream,5,-7,k*7,7,-k*7);
      }
    } else {
      for (let j=0;j<4;j++) {
        stripe(c,'#ffe1b155',2,-31,-41,-41,-41,-41,-30);
        c.rotate(TAU/4);
      }
      shape(c,'#ffffff10',-34,0,0,-34,34,0,0,34);
      shape(c,'#06153224',-25,0,0,-25,25,0,0,25);
      if (room.walls.includes(i) && i!==room.camera) exhibit(c,i);
      if (room.key === i) {
        rect(c,'#004951',-39,-39,78,78,16);
        rect(c,'#239688',-36,-36,72,68,14);
        oval(c,cream,0,9,19,13);
        for (let j=-1;j<2;j++) oval(c,cream,17*j,-14+5*Math.abs(j),6.7,9);
      }
      if (room.exit === i) door(c,stolen);
      if (room.fish === i && !stolen) {
        oval(c,'#34172f66',0,19,33,11);
        fish(c,0,-2+Math.sin(t*3)*3,1.09,-.16);
        spark(c,26,-30,11+Math.sin(t*5)*3);
      }
      if (room.gem === i && !gem) jewel(c);
    }
    if (room.scan[(turn+1)%4].includes(i)) {
      for (let j=-1;j<=1;j++) oval(c,gold,j*14,-35,4);
    }
    if (lit && !pad) {
      oval(c,'#9c1c3b',0,0,20);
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
    if (!event && i !== catPos && legal(room, catPos, i) && !lit && (!run.duo || (other!=null && !hot(room,other,turn)))) {
      c.lineWidth = hover === i ? 6 : 3;
      c.strokeStyle = hover === i ? '#fff4c5' : '#b2ffdfb0';
      c.beginPath(); c.roundRect(-42,-42,84,81,8); c.stroke();
      if (i !== room.exit && (i !== room.gem || gem) && (i !== room.fish || stolen)) {
        c.rotate(Math.atan2(y(i)-y(catPos),x(i)-x(catPos)));
        stripe(c,'#c2ffe8',6,-7,-10,5,0,-7,10);
      }
    }
    c.restore();
  }
  c.save();
  c.translate(coord(x(room.camera)),coord(y(room.camera)));
  c.rotate(turn%4*TAU/4);
  const reach = room.scan[turn%4].length*96;
  if (reach) {
    shape(c,'#ff634878',20,-6,reach+38,-43,reach+38,43,20,6);
    stripe(c,'#ffbd96',2,22,-4,reach+38,-43);
    stripe(c,'#ffbd96',2,22,4,reach+38,43);
    const sweep = t*49%70-35;
    stripe(c,'#fff6af9a',3,22,0,reach+38,sweep);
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
        c.strokeStyle=hot(room,landing,turn)?coral:'#ffb762'; c.lineWidth=6;
        c.beginPath(); c.roundRect(coord(x(landing))-42,coord(y(landing))-42,84,84,10); c.stroke();
      }
    }
    const stepping = moving && after !== before;
    oval(c,'#10112d70',gx,gy+29,37,11);
    if (!thief(c, gx, gy-(stepping ? jump : 0), true, stepping, x(after) < x(before),
        after === room.key || event?.type === 'escape', t, k)) {
      ginger(c,gx,gy+1-jump,t);
    }
    if (catPos===room.key || after===room.key) spark(c,coord(x(room.key))+32,coord(y(room.key))-31,16,'#99ffe6');
  }
  oval(c,run.leap?'#87f6ff':cream,u,v+1-jump,44,41);
  const stepping = moving && event.from !== catPos;
  if (!run.duo || !thief(c, u, v-jump, false, stepping, stepping && x(catPos) < x(event.from),
      stolen || event?.type === 'escape', t, k)) {
    cat(c,u,v+5-jump,.34,t,stolen);
  }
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
  let w, h, dpr, box, title, hx, hy, size;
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
  function draw(run, event, age, t, hint, hover, reduced) {
    if (!w || !h) return;
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(back,0,0);
    c.scale(dpr,dpr);
    if (reduced) t = 1;
    if (title) {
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
      for (const s of [-1,1]) {
        const px = w*(s===1?.9:.1), end = px + Math.sin(t*.47+s)*w*.28;
        shape(c,'#ffdb9d1c',px,h,end-w*.145,0,end+w*.145,0);
        oval(c,'#f7ce9550',end,0,w*.145,12);
      }
      c.translate(box.left,box.top);
      c.scale(box.width/616,box.width/616);
      board(c,run,event,age,t,hint,hover,reduced);
    }
  }
  return { layout, at, draw };
}
