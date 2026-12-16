import { drawVista } from './vista.js';
import { mix, noise, line, rect, poly, light, shade } from './paint.js';

const INK = '#050a18';
const districts = [
  { key:'#ff5939', cool:'#83efff', wash:'#ff825d7a', iron:'#42618b' },
  { key:'#ffa129', cool:'#ffdb90', wash:'#ffa02c7a', iron:'#844740' },
  { key:'#74fff6', cool:'#bb86ff', wash:'#47e6ff70', iron:'#4d5898' },
];

// The train itself is the one stationary surface. Bake its many panel seams,
// weathering, hot highlights and vanishing-point construction onto one layer.
function roof(c, { w, h, u, y }, { key, cool, iron }) {
  const a = w/2;
  c.save();
  c.translate(a,y);
  c.scale(u,u);
  const edge = a/u + .2;
  const rear = -.175, front = .193, wall = h/u;
  const project = (x,dy) => x * (1 + dy*1.04);
  rect(c,INK,-edge,rear,2*edge,wall);
  // Enamel siding. The window line rolls away beneath the front lip.
  rect(c,shade(c,.24,.85,'#08152e',iron,'#17233b',INK),-edge,.24,2*edge,.85);
  rect(c,key,-edge,.334,2*edge,.022);
  rect(c,'#ffffffb0',-edge,.334,2*edge,.004);
  rect(c,key,-edge,.37,2*edge,.005);
  const windows = Math.ceil(edge/1.46);
  for (let i=-windows; i<=windows; i++) {
    const x = i*1.46;
    for (const dx of [-.648,.041]) {
      c.save();
      c.translate(x+dx,.42);
      rect(c,'#080a16',0,0,.606,.39);
      rect(c,shade(c,.025,.38,'#0c2744',iron,'#111930'),.025,.025,.556,.344);
      rect(c,cool+'bd',.04,.048,.35,.01);
      rect(c,key+'52',.025,.075,.556,.012);
      rect(c,INK,.39,.025,.02,.35);
      rect(c,cool+'9a',.409,.026,.003,.342);
      // Straps, commuters and reflected lights in the saloon below.
      for (let j=0; j<3; j++) {
        const px = .058+j*.126;
        line(c,'#0f1834',.006,px,.078,px,.104,px-.015,.127,px+.015,.127,px,.104);
      }
      for (const j of [0,1,2]) {
        const k = x*3+j+dx, ly = .191+noise(k)*.092;
        const xx = .12+.18*j;
        if (noise(k+82)<.3) continue;
        c.save();
        c.translate(xx,ly);
        c.scale(j%2 ? -.091 : .091,.091);
        poly(c,'#0b1429',-.87,1,-.66,.72,-.26,.51,-.27,.28,-.43,.033,-.406,-.41,
          -.19,-.66,.128,-.68,.425,-.522,.36,-.236,.54,.032,.413,.051,.349,.348,.12,.349,
          .124,.558,.743,.69,.903,1.077,.952,(.37-ly)/.091,-.914,(.37-ly)/.091);
        line(c,key+'91',.029,-.375,-.43,-.18,-.664,.128,-.699,.416,-.519);
        c.restore();
      }
      poly(c,'#f0fcff12',.312,.025,.48,.025,.22,.365,.067,.365);
      poly(c,'#f0fcff14',.515,.025,.55,.025,.291,.365,.257,.365);
      rect(c,cool+'59',.015,.383,.574,.005);
      rect(c,INK,.02,.38,.568,.003);
      for (let k=0; k<3; k++) {
        rect(c,'#99c1d35e',.035+.036*k,.012,.021,.003);
      }
      c.restore();
    }
    rect(c,INK,x-.75,.37,.05,.68);
    rect(c,iron,x-.745,.39,.006,.63);
  }

  // Slatted central service walkway, projected flat towards the skyline.
  rect(c,shade(c,rear,front,iron,'#152942','#345478','#16233e','#091221'),-edge,rear,2*edge,front-rear);
  rect(c,'#090c1b7d',-edge,-.12,2*edge,.24);
  light(c,key+'c5',.14,-.05,1.26,.34);
  light(c,cool+'69',-.6,.025,1.18,.18);
  for (let i=0; i<810; i++) {
    const x = (noise(13+i*20)-.5)*edge*2, z = noise(i*9);
    const dy = mix(rear,front,z);
    const color = i%6 ? i%3 ? '#d1fbff29' : '#020719a0' : key+'6c';
    rect(c,color,x,dy,.012 + noise(i-16)*.17,.0008 + noise(i)*.005);
  }
  for (let i=-7; i<=7; i++) {
    const dy = i*.024;
    rect(c,'#0a1027a8',-edge,dy,2*edge,.0028);
    rect(c,'#b1edff2e',-edge,dy+.004,2*edge,.0023);
  }
  const seams = Math.ceil(edge/.64);
  for (let i=-seams; i<=seams; i++) {
    const x = (i+.5)*.75;
    for (const [dx,color,thickness] of [[0,INK,.014],[.014,'#a9daf966',.003],[-.014,'#03091197',.002]]) {
      line(c,color,thickness,project(x+dx,rear),rear,project(x+dx,front),front);
    }
    for (const z of [-.14,.14]) {
      rect(c,INK,project(x,z)-.074,z-.009,.148,.018);
      for (const dx of [-.059,.053]) rect(c,'#bddee2a8',project(x,z)+dx,z-.005,.01,.008);
    }
    const pos = project(x,front);
    rect(c,iron,pos-.165,.208,.33,.054);
    rect(c,INK,pos-.151,.215,.302,.043);
    rect(c,cool,pos-.112,.226,.224,.008);
    rect(c,'white',pos-.109,.227,.218,.004);
    light(c,cool+'88',pos,.23,.21,.05);
    rect(c,INK,pos-.03,.266,.06,.04);
    rect(c,iron,pos-.021,.268,.042,.009);
    for (let j=0; j<5; j++) {
      const k = pos+.206+j*.055;
      poly(c,'#efa443',k,.217,k+.033,.217,k+.012,.249,k-.021,.249);
    }
  }
  // Red rear rail and tie-downs, aluminium safety nosing, painted diagonal hatching.
  for (const [dy,color,thickness] of [
    [rear,INK,.019],[rear+.009,key,.008],[rear+.01,'#ffd6aa',.002],
    [front-.017,INK,.019],[front-.007,iron,.011],[front-.009,'#d5e8fc',.002],
    [.276,iron,.005],[.281,INK,.013],[.296,'#adcae88a',.005],
  ]) rect(c,color,-edge,dy,2*edge,thickness);
  for (let i=-seams;i<=seams;i++) {
    const k = i*1.22;
    rect(c,INK,k-.018,-.302,.036,.135);
    rect(c,key,k-.018,-.301,.008,.131);
    rect(c,INK,k-.05,-.222,.1,.055);
    rect(c,iron,k-.029,-.213,.058,.018);
    for (let j=0; j<4; j++) rect(c,INK,k+.087+j*.055,-.176,.04,.008);
  }
  rect(c,INK,-edge,-.306,2*edge,.029);
  rect(c,key,-edge,-.306,2*edge,.005);
  rect(c,key+'98',-edge,-.284,2*edge,.003);
  c.restore();
}

function metro(c, u, w, t, key, cool) {
  const segment = u*1.12;
  const x = w - ((t+2)*u*2.16) % (w+segment*9);
  if (x < -segment*8) return;
  c.save();
  c.translate(x,0);
  c.scale(u,u);
  const head = shade(c,-.158,0,'#627798','#171e3c','#111b35','#314567');
  poly(c,head,0,0,.115,-.132,.171,-.16,8.7,-.16,8.92,0);
  for (let i=0;i<8;i++) {
    const dx = i*1.08+.18;
    rect(c,INK,dx,-.145,.964,.104);
    rect(c,key,dx-.05,-.029,1.066,.009);
    for (let j=0; j<7; j++) {
      const lit = i*7+j;
      rect(c,lit%6 ? '#ffc176' : '#303251',dx+.009+j*.136,-.13,.115,.073);
      if (lit%6) rect(c,'#fff8bc',dx+.009+j*.136,-.13,.115,.018);
      rect(c,'#3121456b',dx+.06+j*.136,-.088,.032,.031);
    }
  }
  rect(c,cool,.021,-.049,.113,.018);
  line(c,'#d3f6ffab',.004,-.66,-.038,1.03,-.038);
  light(c,cool+'ad',.083,-.04,.5,.11);
  c.restore();
}

function girders(c, { w, u, y }, t, { key, cool }, district) {
  c.save();
  c.translate(0,y-u*.495);
  // The farther train goes by on a second elevated line.
  const step = u*1.82;
  c.globalAlpha = .68;
  for (let x=-(t*u*.54)%step; x<w+step; x+=step) {
    const z = x + step*.45;
    poly(c,INK,z-.29*u,0,z+.29*u,0,z+.045*u,.175*u,z+.044*u,.39*u,z-.067*u,.39*u,z-.067*u,.17*u);
    line(c,key+'70',.008*u,z-.29*u,0,z-.066*u,.17*u,z-.066*u,.36*u);
    rect(c,key,z-.133*u,.028*u,.014*u,.008*u);
  }
  if (district !== 2) metro(c,u,w,t,key,cool);
  rect(c,INK,0,0,w,.058*u);
  rect(c,'#d1f6ff8e',0,0,w,.005*u);
  rect(c,key+'89',0,.011*u,w,.004*u);
  // Catenaries droop between travelling masts. No foreground post crosses a fighter.
  c.globalAlpha = .8;
  const span = u*4.6;
  for (let x=-(t*u*1.38+u*.23)%span; x<w+span; x+=span) {
    c.save();
    c.translate(x,0);
    c.scale(u,u);
    for (const dy of [-.03,.01,.14]) {
      c.beginPath();
      c.moveTo(0,dy-.73);
      c.quadraticCurveTo(-2.3,dy-.29,-4.6,dy-.73);
      c.lineWidth = dy > 0 ? .004 : .009;
      c.strokeStyle = INK; c.stroke();
    }
    poly(c,INK,-.018,-.758,.018,-.758,.041,.38,-.047,.38);
    rect(c,INK,-.21,-.747,.394,.027);
    rect(c,INK,-.09,-.628,.275,.013);
    line(c,INK,.016,-.174,-.732,0,-.542,.178,-.728);
    rect(c,key,-.025,-.722,.004,.9);
    rect(c,key,-.076,-.56,.144,.026);
    rect(c,'#ffe4ca',-.049,-.552,.098,.009);
    light(c,key+'94',0,-.55,.2,.11);
    c.restore();
  }
  c.restore();
}

function weather(c, { w,h,y,u }, time, district) {
  for (let i=0; i<95; i++) {
    const z = noise(i*11);
    const x = w+u*.1-((noise(i-14)*(w+u*.2)+time*u*(z+1)*(district ? .52 : 3.2)) % (w+u*.2));
    const dy = noise(i+13)*(h+u*.2);
    if (!district) {
      const py = (dy+time*u*1.46*(z+1)) % (h+u*.2);
      const len = u*(i%9 ? .03 : .115);
      line(c,i%9 ? '#a3dcff6a' : '#ecfbff98',.5+z,x,py,x+len,py-len*.456);
    } else {
      const py = h - ((dy+time*u*.19*(z+1)) % (h+u*.2));
      if (district === 1) {
        const len = u * .029*z;
        poly(c,i%2 ? '#ffb35ea4' : '#fff5c276',x,py,x+len,py-len*.42,x+len*.19,py+.009*u);
      } else {
        rect(c,i%2 ? '#80fff690' : '#d5b8ff99',x,py,u*.012,u*.012);
        if (!(i%5)) rect(c,'#89fff533',x,py,u*.003,u*.18);
      }
    }
  }
  // Silver spray along the lip provides motion underneath the feet.
  for (let i=0;i<19;i++) {
    const p = (i*.37+time*3.45)%1;
    const x = noise(i*1.87+Math.floor(i*.37+time*3.45))*w, py = y+u*noise(i+3)*.165;
    const r = u*(.015+.038*noise(i));
    line(c,'#e8faff67',.9,x-p*r,py-r*Math.sin(p*3.14),x-p*r*.5,py);
  }
}

export function scenery() {
  const layer = document.createElement('canvas');
  let cache;
  return (c, s, layout, reduced) => {
    const { w,h,u,y } = layout, d = districts[s.district], t = reduced ? 0 : s.clock;
    drawVista(c,w,h,s.district,t,reduced);
    girders(c,layout,t,d,s.district);
    rect(c,shade(c,y-1.35*u,y,'#0f274900','#111d40aa','#050b1d'),0,y-u*1.35,w,1.35*u);
    light(c,d.wash,w*.5,y-u*.38,w*.82,.7*u);
    // Long lamps and slipstreams streak past just behind the safety rail.
    for (let i=0; i<22; i++) {
      const x = w-((noise(i)*w+t*u*(1.8+noise(i+1)*1.3)) % (w+u*1.3));
      const dy = y-u*(.21+noise(i*17)*.118);
      rect(c,i%4 ? '#9bf5ff87' : d.key,x,dy,u*(.2+noise(i-21)),u*(i%5 ? .003 : .012));
    }
    const resolution = Math.min(2, c.canvas.width/w, 2500/w);
    const id = [w,h,resolution,s.district].join('/');
    const roofY = y-u*.34;
    if (id !== cache) {
      cache = id;
      layer.width = Math.ceil(w*resolution);
      layer.height = Math.ceil((h-roofY)*resolution);
      const b = layer.getContext('2d');
      b.scale(resolution,resolution);
      b.translate(0,-roofY);
      roof(b,layout,d);
    }
    c.drawImage(layer,0,roofY,w,h-roofY);
    const sx = w+u-(t*3.1*u)%(w+u*3);
    light(c,d.cool+'4d',sx,y,.82*u,.19*u);
    // Passing pools of tunnel light trace the exterior below the battles.
    light(c,d.key+'39',sx,y+.582*u,.92*u,.37*u);
    for (let i=0; i<8; i++) {
      const left = w-((noise(i+33)*w+t*u*6) % (w+u*1.6));
      rect(c,i%3 ? d.key+'54' : d.cool+'5a',left,y+u*(.396+noise(i)*.41),u*noise(i*3),u*.006);
    }
    if (!reduced) weather(c,layout,t,s.district);
    rect(c,shade(c,h,h*.76,'#03071ad9','#0a112500'),0,h*.76,w,h*.24);
  };
}
