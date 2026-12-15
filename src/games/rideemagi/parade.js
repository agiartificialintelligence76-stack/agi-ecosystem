// Sky Post festival. Separate layers for the far bunting, balloon flotilla,
// player's lane and satchel so the UI never moves with the jump camera.
const plum = '#38244c', paper = '#fff6db', rose = '#ff627d', mint = '#71ebcb', sun = '#ffd465';
const tau = Math.PI * 2;
const wrap = (x, w) => ((x % w) + w) % w;
const themes = [
  [rose, '#ffab80', '#ffdc95'], ['#7350b3','#bf81ff','#78faff'],
  ['#22708a','#46cec4',sun], ['#af73eb','#ffadd8',paper],
];
const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function paint(g, fill, edge = plum, width = 4) {
  g.fillStyle = fill; g.fill();
  if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(); }
}
function path(g, d, fill, edge = plum, width = 4) {
  const p = new Path2D(d);
  g.fillStyle = fill; g.fill(p);
  if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(p); }
}
function oval(g, x, y, rx, ry, fill, edge = null, width = 4) {
  g.beginPath(); g.ellipse(x,y,rx,ry,0,0,tau); paint(g,fill,edge,width);
}
function rect(g, x, y, w, h, radius, fill, stroke = plum, width = 4) {
  g.beginPath(); g.roundRect(x,y,w,h,radius); paint(g,fill,stroke,width);
}
function line(g, x, y, dx, dy, stroke = plum, width = 4) {
  g.beginPath(); g.moveTo(x,y); g.lineTo(dx,dy); g.strokeStyle = stroke; g.lineWidth = width; g.stroke();
}
function letter(g, x, y, size, t, wings = true) {
  g.save(); g.translate(x,y); g.scale(size,size);
  if (wings) for (const side of [-1,1]) {
    g.save(); g.scale(side,1); g.translate(22,0); g.rotate(Math.sin(12*t)*.32);
    path(g, 'M0 -9 Q30 -16 51 -37 Q60 -17 40 -7 Q51 -2 32 6 Q33 21 0 13Z',paper);
    g.restore();
  }
  rect(g,-36,-25,72,50,7,paper);
  path(g,'M-34 -22 L0 4 34 -22Z','#ffcbdb',plum,3);
  oval(g,0,5,10,10,rose,plum,3);
  oval(g,-2,3,3,3,paper);
  g.restore();
}

function balloon(g, x, y, s, theme, t) {
  const [deep, bright, light] = theme;
  g.save(); g.translate(x,y); g.scale(s,s); g.rotate(.045*Math.sin(t));
  for (const side of [-1,1]) {
    g.save(); g.scale(side,1);
    line(g,25,164,65,40,plum,5);
    line(g,17,164,26,40,plum,4);
    path(g,'M33 -75 Q81 -137 90 -112 Q103 -92 96 -22Z',deep,plum,7);
    path(g,'M55 -67 L82 -98 L86 -52Z',light,null);
    g.restore();
  }
  path(g,'M-110 -5 C-110 -134 110 -134 110 -5 C110 54 58 90 26 112 H-26 C-58 90 -110 54 -110 -5Z',deep,plum,7);
  path(g,'M-23 109 C-138 -42 -68 -99 0 -99 S138 -42 23 109Z',bright,null);
  path(g,'M-10 109 C-48 22 -30 -99 0 -99 S48 22 10 109Z',light,null);
  path(g,'M-98 25 Q-49 49 0 37 Q49 49 98 25 Q75 63 45 55 Q23 79 0 60 Q-28 77 -45 55 Q-75 64 -98 25Z',paper,plum,4);
  for (const a of [-1,1]) {
    oval(g,a*42,-16,9,16,plum);
    oval(g,a*42+2,-21,3,4,paper);
    oval(g,a*63,4,15,7,'#ed587c');
    for (const dy of [-7,7]) line(g,a*78,dy,a*118,dy*1.9,plum,4);
  }
  path(g,'M-14 2 Q-11 14 0 4 Q11 14 14 2 M-5 -3 L0 3 L5 -3Z',plum,plum,4);
  oval(g,-54,-63,18,6,'#ffffff99');
  rect(g,-31,101,62,15,6,plum);
  rect(g,-39,153,78,40,10,'#e89360',plum,6);
  rect(g,-44,147,88,14,6,sun);
  letter(g,0,168,.5,t,false);
  g.restore();
}

export function festival(g, st, view) {
  const t = motion() ? 0 : st.t, w = view.VW;
  const tall = view.offY > 430;
  const horizon = view.offY - st.camY*.12;
  const wi = st.wiAt(st.x);
  const band = tall ? view.offY*.49 : horizon + 130;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  // Rolling bands of light converge behind the hot-air balloons.
  const grad = g.createLinearGradient(0,band-440,0,band+355);
  grad.addColorStop(0,'#ff808100'); grad.addColorStop(.48,themes[wi][2]+'55'); grad.addColorStop(1,'#ffbe8300');
  g.fillStyle = grad; g.fillRect(0,band-440,w,795);
  if (tall) {
    g.save(); g.translate(w*.68,band-75);
    for (let i=0;i<20;i++) {
      g.rotate(tau/20);
      g.beginPath(); g.moveTo(0,0); g.lineTo(1700,-91); g.lineTo(1700,91); paint(g,'#ffefb610',null);
    }
    oval(g,0,0,153,153,'#fff4cbaa');
    oval(g,0,0,131,131,'#fff7da');
    g.restore();
  }
  for (let j=0;j<3;j++) {
    const space = w+640;
    const x = wrap(w*[.69,.24,1.16][j]+320-st.x*[.051,.092,.132][j],space)-320;
    const size = (tall ? 1.65 : .94)*[1,.57,.42][j];
    const y = band + [0,-76,43][j]*(tall ? 2.2 : 1)+Math.sin(t*1.2+j*5)*11;
    g.globalAlpha = j ? .7 : .94;
    balloon(g,x,y,size,themes[(wi+j)%4],t+j);
  }
  g.globalAlpha = .88;
  const festoonY = tall ? band + view.offY*.24 : horizon - 67;
  const span = 684, drift = wrap(st.x*.18,span);
  for (let x=-drift;x<w;x+=span) {
    g.beginPath(); g.moveTo(x,festoonY); g.quadraticCurveTo(x+span/2,festoonY+189,x+span,festoonY);
    g.strokeStyle = plum; g.lineWidth = 4; g.stroke();
    for (let i=0;i<12;i++) {
      const k = (i+.5)/12, y = festoonY+378*k*(1-k);
      g.save(); g.translate(x+k*span,y); g.rotate(.5-k);
      g.beginPath(); g.moveTo(-21,0); g.lineTo(21,0); g.lineTo(-5+7*Math.sin(t*4+i),40);
      g.closePath(); paint(g,[paper,rose,sun,mint][i%4],plum,3); g.restore();
    }
  }
  g.restore();
}

export function postLane(g, st, view, groundY, cameraX) {
  const m = st.post;
  if (!m) return;
  const t = motion() ? 0 : st.t;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  if (m.carried) {
    // The courier scarf unrolls into a three-colour trail on a chain.
    const py = st.P.y + groundY - 604;
    for (let i=0;i<(m.chain >= 2 ? 3 : 1);i++) {
      const y = py - 110 + 13*i;
      g.beginPath(); g.moveTo(view.PX-22,y);
      g.bezierCurveTo(view.PX-100,y-60,view.PX-155,y+Math.sin(t*8)*84,view.PX-293,y-30);
      g.lineWidth = 13; g.strokeStyle = [rose,sun,mint][i]; g.stroke();
    }
    letter(g,view.PX-104,py-117 + Math.sin(t*6)*7,.91,t);
    if (m.box != null) {
      const x = m.box-cameraX, hot = Math.abs(m.box-st.x)<216;
      const ink = hot ? mint : sun;
      rect(g,x-216,groundY+7,432,21,9,ink,plum,4);
      rect(g,x-60,groundY+9,120,16,7,rose,null);
      rect(g,x-10,groundY-75,20,78,5,paper);
      rect(g,x-58,groundY-135,116,99,[34,34,12,12],ink,plum,6);
      rect(g,x-40,groundY-106,80,14,6,plum);
      letter(g,x,groundY-66,.52,t,false);
      const y = groundY-174 + Math.sin(t*7)*7;
      g.beginPath(); g.moveTo(x-26,y-9); g.lineTo(x,y+14); g.lineTo(x+26,y-9);
      paint(g,ink,plum,6);
    }
  } else if (m.letter != null && m.letter-cameraX < view.VW+130) {
    const x = m.letter-cameraX, y = groundY-m.height;
    oval(g,x,y,69,69,'#ffdf9055',paper,4);
    oval(g,x,y,57,57,'#ffca6655',sun,5);
    letter(g,x,y+8*Math.sin(5*t),1.23,t);
  }
  if (m.delivery && st.t-m.delivery.start < .48) {
    const age = (st.t-m.delivery.start)/.48;
    g.globalAlpha = 1-age;
    letter(g,m.delivery.x-cameraX+age*251,groundY-95-age*216,1+age,t);
  }
  g.restore();
}

export function postHud(g, st, view, inkText) {
  const m = st.post;
  if (!m || st.phase !== 'run') return;
  const tall = view.offY > 430;
  const hot = m.box != null && Math.abs(m.box-st.x)<216;
  const prompt = st.t<m.until ? m.message : !m.carried ? 'Jump for mail' : hot ? 'Duck now!' : 'Duck at the box';
  g.save(); g.translate(tall ? view.VW/2 : 164+view.padL, tall ? 106 : 166*view.hudS+view.hudY);
  const scale = tall ? 2.24 : 1;
  g.scale(scale,scale);
  rect(g,-144,-33,288,66,32,hot ? mint : '#29193cef',paper,4);
  letter(g,-106,0,.61,0,false);
  inkText(g, String(m.total),-62,0,23,hot ? plum : sun,{stroke:0,shadow:false});
  inkText(g, prompt,44,0,prompt.length>12 ? 17 : 21,hot ? plum : paper,{stroke:0,shadow:false});
  g.restore();
}
