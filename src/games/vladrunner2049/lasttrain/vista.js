// Last Train. A painted horizon, a distant skyline and moving silhouettes.
// Draw the static ink on a 720-unit easel once per stop. The horizontal
// strips scroll at independent speeds while the roof stays in the foreground.
import { line, path, poly, rect as box, shade as ink } from './paint.js';

import { panoramas } from '../../duet/panorama.js';

const vistas = panoramas('vladrunner2049/lasttrain', ['neon','expanse','vault']);
const spireSky = typeof Image !== 'undefined' ? (() => {
  const img = new Image();
  img.decoding = 'async';
  img.src = '/images/vladrunner2049/lasttrain/spire-sky.webp';
  return img;
})() : null;
const spireReady = spireSky ? spireSky.decode().catch(() => {}) : Promise.resolve();
export const vistaReady = Promise.all([vistas.ready, spireReady]);
const TAU = Math.PI * 2;
const { cos, sin, min, max, floor, ceil, round, abs } = Math;
function random(n) {
  return () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296);
}
function disc(c,color,x,y,r) {
  c.beginPath();
  c.arc(x,y,r,0,TAU);
  c.fillStyle = color;
  c.fill();
}
function flare(c,color,x,y,w,h=w) {
  c.save();
  c.translate(x,y);
  c.scale(w,h);
  const g = c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  box(c,g,-1,-1,2,2);
  c.restore();
}

function layer(w,h,scale,draw) {
  const image = document.createElement('canvas');
  image.width = ceil(w*scale);
  image.height = ceil(h*scale);
  const c = image.getContext('2d');
  c.scale(image.width/w,image.height/h);
  draw(c);
  return image;
}

const scenes = [];
let plate;
function expose(w,density,district,art) {
  const portrait = min(1,max(0,(810-w)/480));
  const scene = {
    width:w, district, density, portrait, art,
    cx:w*(.57+.02*portrait), cy:192+14*portrait, radius:min(168,w*.33),
    strips:[], effects:[],
  };
  scene.back = layer(w,556,density,c=>{
    if (art) {
      // Pin the silhouette, ruined ring or light column inside the portrait crop.
      const ratio=art.naturalWidth/art.naturalHeight;
      const iw=max(w,556*ratio), ih=iw/ratio;
      const left=(w-iw)*[.536,.352,.544][district];
      const top=(556-ih)*[.34,.46,.43][district];
      c.drawImage(art,left,top,iw,ih);
      scene.tower={x:left+iw*.483,y:top+ih*.096};
      scene.beam=left+iw*.544;
    }
    scenes[district](c,scene);
  });
  return scene;
}
function strip(scene,top,period,speed,draw) {
  const image = layer(period,556-top,min(1.4,scene.density),c=>{
    c.translate(0,-top);
    draw(c,period);
  });
  scene.strips.push({ image, top, period, speed });
}

export function drawVista(ctx,w,h,district,time,reduced) {
  if (!(w>0 && h>0)) return;
  const width = 720*w/h;
  const density = min(1.9,1980/width,max(.88,ctx.canvas.width/width));
  const art = vistas.images[district];
  if (!plate || plate.art!==art || plate.width!==width || plate.density!==density || plate.district!==district) {
    plate = expose(width,density,district,art);
  }
  const t = reduced ? 0 : time;
  ctx.save();
  ctx.scale(h/720,h/720);
  box(ctx,'#10152a',0,554,width,166);
  ctx.drawImage(plate.back,0,0,width,556);
  // Layer the crimson-eclipse megacity spire sky panorama with smooth parallax & subtle crimson lightning flicker.
  if (spireSky?.complete && spireSky.naturalWidth) {
    const ratio = spireSky.naturalWidth / spireSky.naturalHeight;
    const skyH = 448;
    const skyW = max(width * 1.18, skyH * ratio);
    const drift = reduced ? 0 : (t * 9.5) % skyW;
    const flicker = reduced ? 0 : (sin(t * 2.3) * sin(t * 17.7) > .93 ? .22 : 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, 456);
    ctx.clip();
    ctx.globalCompositeOperation = district === 1 ? 'soft-light' : 'screen';
    ctx.globalAlpha = (district === 1 ? .42 : district === 2 ? .68 : .74) + flicker;
    for (let x = -drift; x < width; x += skyW) {
      ctx.drawImage(spireSky, x, -12, skyW + 1, skyH);
    }
    if (flicker > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 48, 92, ${flicker * .52})`;
      ctx.fillRect(0, 0, width, 456);
    }
    ctx.restore();
  }
  for (const fx of plate.effects) fx(ctx,t);
  for (const {image,top,period,speed} of plate.strips) {
    for (let x=-(t*speed)%period; x<width; x+=period) {
      ctx.drawImage(image,x,top,period+.35,556-top);
    }
  }
  ctx.restore();
}

// Broken, tapering strokes of light. The two ragged edges of a cloud
// share the same gust so the slender pieces look wind-torn.
function brush(c,x,y,span,depth,body,rim,rand) {
  const top=[], bottom=[];
  let offset=0;
  const gust=rand()*TAU;
  for (let i=0;i<=126;i++) {
    const p=i/126, u=x+p*span;
    const weight=sin(p*Math.PI)**.82;
    offset=offset*.84+(rand()-.5)*depth*.17;
    const swell=sin(p*17+gust)*.085+cos(p*32)*.066+sin(p*79)*.03;
    top.push(u,y+weight*(offset-depth*(.28+.11*rand()+swell)));
    bottom.unshift(u,y+weight*(offset+depth*(.17+.145*rand()+.075*cos(p*32+gust))));
  }
  poly(c,body,...top,...bottom);
  for (let i=0;i<18;i++) {
    const j=2*floor(rand()*123);
    const u=top[j],v=top[j+1];
    const a=span*(rand()-.62)*.22;
    poly(c,body,u,v+2,u+a*.67,v-1,u+a,v-2,u+a*.23,v-2.8,u-a*.16,v+1.8);
  }
  if (rim) {
    line(c,rim,.64,...bottom);
    for(let i=0;i<9;i++) {
      const j=2*floor(126*rand());
      const px=bottom[j],py=bottom[j+1];
      poly(c,rim,px,py,px+rand()*18,py-.8,px+rand()*35,py+.4);
    }
  }
}

function horizon(c,{width:w,cx,cy,radius},solar=false) {
  const r = radius*(solar?.61:1), y = cy+(solar?36:16);
  const rand=random(solar?174:807);
  const sky=solar
    ? ['#18234a','#59344c','#dc5a41','#ff9a48','#ffdc83','#ce5543']
    : ['#080f29','#131935','#522341','#c23341','#ff8660','#322445'];
  box(c,ink(c,-13,398,...sky),0,0,w,556);
  flare(c,solar?'#ff804ada':'#ff322250',cx,y,4.2*r,2.35*r);
  flare(c,solar?'#ffeb93da':'#ff653e6c',cx,y,1.86*r,1.55*r);
  const sun=solar
    ? ['#ff9438','#ffea80','#fffac6']
    : ['#ff1729','#ff3d13','#ff7318','#ffcc63'];
  disc(c,ink(c,y-r,y+r,...sun),cx,y,r);
  for (let j=0;j<26;j++) {
    const h=(rand()-.5)*r*1.8, l=Math.sqrt(r*r-h*h);
    line(c,'#ffd09221',rand()+.25,cx-l,y+h,cx-l+rand()*2*l,y+h);
  }
  // Rain shadows streak across the city. The desert has longer strokes
  // where the wind pulls the clouds out across the low sun.
  c.save();
  c.translate(cx,y);
  c.transform(1,solar?-.22:-.065,0,1,0,0);
  for (let j=0;j<round(w*.22);j++) {
    const px=(rand()-.5)*w*1.4, py=-240+rand()*345;
    poly(c,j%3?'#ff92722b':'#ffcf9342',px,py,px+rand()*180,py-1,px+20,py-rand()*2);
  }
  for (let row=0;row<5;row++) {
    let x=-.9*w;
    const body=solar
      ? ['#213052e6','#47314ddb','#93364cc4','#b64237aa','#fd6d3085'][row]
      : ['#10132fdf','#161c40ec','#462042e5','#882445cf','#aa2e44b7'][row];
    const rim=solar?'#ffce86b9':'#ff765c9e';
    while(x<.85*w) {
      const sw=110+rand()*280;
      const base=(row-3.5)*49;
      const sy=base+43*(rand()-.42)-20*sin(x*.01);
      const clear=abs(x+sw*.5)<r+sw*.5 && abs(sy)<r*1.13;
      const d=(clear?4:18+rand()*24)*(1-row*.08);
      if (!clear || rand()>.48) brush(c,x,sy,sw,d,body,rim,rand);
      for(let k=0;k<(clear?1:6);k++) {
        brush(c,x+sw*rand(),sy+d*(rand()-.5)*2.5,sw*(.09+rand()*.35),
          d*.22,k%2?body:rim,null,rand);
      }
      x+=sw*(.54+.52*rand());
    }
  }
  c.restore();
  // Tiny pools of hotter colour break up the flat cel fills.
  for(let j=0;j<w*9;j++) {
    const px=rand()*w,py=310*rand();
    box(c,j%4?'#ffb19b1c':'#030b2119',px,py,.55+1.2*rand(),.6);
  }
}

// An endless skyline deliberately built from individual silhouettes.
// Windows disappear into the blue haze, leaving the aerials sharply etched.
function towers(c,w,rand,y,range,base,unit,colors,lights) {
  for (let x=0;x<w;) {
    const width=(.4+rand()*.86)*unit;
    const h=(.14+rand()**2*.86)*range;
    const top=y-h;
    const ink=colors[floor(rand()*colors.length)];
    const shoulder=x+width*.24;
    const peak=top-h*(.03+.19*rand());
    const mast=peak-rand()*h*.52;
    box(c,ink,x,top,width,base-top);
    box(c,ink,shoulder,peak,width*.58,top-peak+.5);
    box(c,ink,x+width*.54,mast,max(.8,width*.053),peak-mast+.5);
    if (rand()>.68) {
      box(c,'#ff896d',x+width*.54-.5,mast-1,1.6,1.6);
      box(c,ink,x+width*.31,peak-h*.28,.64,h*.3);
    }
    if (rand()>.33) box(c,'#ff847957',x,top,1,h*.87);
    for(let j=0;j<h*.21;j++) {
      const dx=round(4*rand())*width*.182,dy=round(20*rand())*h*.064;
      box(c,lights[floor(rand()*lights.length)],x+dx+1,top+dy+2,width*.095,.7+rand());
    }
    x+=width*.88+rand()*unit*.32;
  }
  box(c,colors[0],0,y,w,base-y);
}

// A dark stepped ziggurat with a single sunlit seam running to its root.
function citadel(c,x,ground,k) {
  const rand=random(74171);
  c.save();
  c.translate(x,ground);
  c.scale(k,k);
  const black='#10152d';
  const blue=ink(c,-360,0,'#090e24','#192449','#332045','#55304b');
  for(const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    for(let j=3;j>=0;j--) {
      const dx=20+j*14;
      const height=135-j*28+rand()*83;
      const far='#322042';
      box(c,far,dx,-height,14,height+5);
      box(c,far,dx+1,-height-18,9,32);
      box(c,far,dx+3,-height-48,3,48);
      line(c,far,1,dx+4,-height-70,dx+4,-height-38);
      line(c,'#fa705775',.9,dx+11,-height,dx+11,-height*.22);
    }
    c.restore();
  }
  poly(c,blue,-54,0,-54,-53,-43,-58,-43,-140,-30,-171,-30,-262,
    -21,-270,-20,-311,-13,-318,-13,-336,-3,-336,-1,-359,5,-359,
    9,-330,16,-330,17,-278,24,-265,24,-222,31,-217,31,-156,
    39,-145,39,-86,51,-81,51,0);
  for(const [u,v] of [[-32,224],[-42,209],[12,359],[-9,348],[-17,319],[-20,277],[31,192]]) {
    line(c,black,1,u,-v,u,-65);
  }
  for(let j=0;j<200;j++) {
    const u=round(rand()*35)-18,v=-rand()*244-24;
    box(c,['#01091791','#41518f89','#40608348','#d578563e'][j%4],u,v,rand()*3,2+rand()*21);
  }
  for(const [u,v,l] of [[-19,258,146],[-6,312,42],[2,330,206],[10,277,181],[24,196,142],[29,137,18]]) {
    box(c,'#070d20',u-3,-v,5,l);
    box(c,u===10?'#ff7226':'#4760997b',u,-v,u===10?3:1,l);
  }
  flare(c,'#ff492cb4',11,-188,17,151);
  box(c,'#ffba71',11,-267,1.2,163);
  for(const y of [-294,-245,-194,-154,-103]) {
    box(c,'#131129',-24,y,48,2);
    box(c,'#ff8f56',12,y,2,1);
  }
  box(c,black,1,-412,1.4,80);
  flare(c,'#ff3525d9',1,-412,6);
  disc(c,'#ffb1a8',1,-412,1.5);
  c.restore();
}

function railBridge(c,w,y) {
  const dark='#141934';
  for (let x=0;x<w+137;x+=137) {
    box(c,dark,x,y,8,290);
    poly(c,dark,x,y+32,x,y,x+37,y,x+19,y+11,x+11,y+20,x+7,y+32);
    poly(c,dark,x,y+33,x,y,x-28,y,x-17,y+11,x-5,y+19);
    box(c,'#222950',x+2,y+6,2,117);
    box(c,'#f59b73',x+2,y-9,1.3,1.6);
  }
  box(c,dark,0,y-6,w,7);
  box(c,'#ed5d5289',0,y,w,1);
  for(let x=0;x<w;x+=14) {
    box(c,dark,x,y-10,.8,5);
    box(c,'#ffb47fbb',x+3,y-3,5,.86);
  }
  box(c,dark,0,y-10,w,.83);
}

function monolith(c,rand,x,y,w,side,angle) {
  c.save();
  c.translate(x,y);
  c.transform(side,0,angle,1,0,0);
  const dark='#080e23';
  const face=w*.72;
  box(c,dark,0,0,w,560);
  box(c,dark,w*.41,-15,w*.49,17);
  box(c,dark,w*.63,-35,2,41);
  box(c,dark,w*.2,-21,w*.12,31);
  for(let j=0;j<6;j++) {
    const yy=-(rand()*68+26),xx=rand()*w;
    box(c,dark,xx,yy,1,110);
    if (j===3) {
      disc(c,'#ff4370',xx,yy,2);
      flare(c,'#ff36548c',xx,yy,12);
    }
  }
  box(c,ink(c,0,330,'#131837','#273556','#101932'),face,2,w-face,560);
  poly(c,'#141935',0,4,w,4,w-18,-5,10,-5);
  box(c,'#fe947579',face,4,2,360);
  const rows=floor(w/7);
  for(let i=0;i<rows;i++) {
    const xx=3+i*7;
    const gain=rand();
    box(c,'#0006127a',xx,4,2+4*rand(),442);
    for(let j=0;j<40;j++) {
      if (rand()<.58) continue;
      const color=gain>.6?'#5ad3ff87':gain>.56?'#ff7b43ac':'#25497c9c';
      box(c,color,xx,9+j*8,3,1+rand()*3);
    }
  }
  for(let j=0;j<4;j++) {
    const yy=37+j*104;
    poly(c,'#0b122c',-7,yy+9,-9,yy-11,w+13,yy-11,w+8,yy+3,w-3,yy+12);
    box(c,'#30466e',-8,yy-10,w+21,1);
    box(c,'#030818',0,yy-7,w+10,6);
    for(let i=0;i<floor(w/6);i++) {
      const glow=i+j*3;
      box(c,glow%4?'#ff936289':'#2e3752',6+i*6,yy-7,3.5,3);
    }
  }
  // A snapped neon tube with repeating arrowheads on its return.
  const tube=side<0?'#ff3f75':'#38ddff';
  const post=w*.66;
  box(c,'#080f25',post,48,18,124);
  box(c,tube,post+16,45,1.2,107);
  for(let j=0;j<7;j++) {
    if(j===2) continue;
    const yy=51+j*15;
    line(c,tube,2,post+2,yy,post+9,yy+6,post+14,yy);
    line(c,tube,.8,post+2,yy+4,post+9,yy+10,post+14,yy+4);
  }
  flare(c,tube+'4f',post+8,91,35,132);
  c.restore();
}

scenes[0] = function metropolis(c,scene) {
  const {width:w,cx,radius:r,portrait:p} = scene;
  const rand=random(284);
  const k=1-.24*p;
  const tower=scene.tower ?? { x:cx-r*.62+k, y:367-19*p-412*k };
  if (!scene.art) {
    horizon(c,scene);
    towers(c,w,rand,293,86,556,12,['#90324b','#b63f4f','#953449'],['#fcb660']);
    citadel(c,cx-r*.62,367-19*p,k);
    towers(c,w,rand,322,118,556,23,['#412445','#462346','#602d4f'],['#ea8278','#ae6e6e','#ca6056']);
    flare(c,'#fb55488c',cx,284,w*.47,66);
  }
  // High suspended route. Distant traffic has individual amber lamps.
  c.save();
  c.translate(0,307);
  c.transform(1,-.054,0,1,0,w*.021);
  railBridge(c,w,0);
  c.restore();
  scene.effects.push((g,t)=>{
    const carX=w+28-(t*91+237)%(w+220),carY=307+w*.021-.054*carX;
    g.save();
    g.translate(carX,carY);
    g.transform(1,-.054,0,1,0,0);
    poly(g,'#131932',0,-6,11,-18,178,-18,188,-6);
    for(let k=0;k<26;k++) box(g,k%4?'#fdbc78':'#4b4658',11+k*6.5,-15,4,4);
    line(g,'#ef6049',1.3,3,-8,178,-8);
    box(g,'#e6fbff',5,-11,6,2);
    flare(g,'#ffbe63b9',7,-10,36,10);
    g.restore();
    // Navigation streaks and a blinking beacon on the spire.
    for(let i=0;i<4;i++) {
      const dx=(t*(20+i*14)+w*i*.317)%(w+115)-58;
      const x=i%2?dx:w-dx, y=205-i*32+dx*(i%2?.048:.022);
      const color=i%2?'#ffbc89':'#71dfff';
      const width=i===2?16:10;
      line(g,color+'ab',.8,x,y,x+width*2,y+1);
      poly(g,'#131329',x,y,x+2,y-2,x+width,y-3,x+width*.75,y+1,x,y+2);
      disc(g,color,x+2,y,1);
      flare(g,color+'aa',x,y,width,3);
    }
    if (sin(t*4)>0) flare(g,'#ff385ba0',tower.x,tower.y,14,6);
  });
  if (w>600) {
    monolith(c,rand,-4,69,66,1,-.047);
    monolith(c,rand,w+4,105,83,-1,.032);
  }
  strip(scene,223,1112,26,(g,width)=>{
    towers(g,width,rand,410,116,556,38,['#211e3b','#212445','#172342'],['#85ccff65','#8f73af','#f472659c']);
    monolith(g,rand,115,318,54,1,0);
    box(g,ink(g,256,433,'#7e466000','#a748601a','#3046818c'),0,256,width,280);
  });
  strip(scene,264,1370,68,(g,width)=>{
    railBridge(g,width,363);
    towers(g,width,rand,465,97,556,66,['#0f1730','#151d3a'],['#75d7ff6c','#ce786db4']);
    monolith(g,rand,440,367,81,-1,-.04);
  });
};

// Orange Expanse. The ruined solar collector is an ellipse with the
// upper-right arc torn out. Each plate has an exposed edge on the sun side.
function arc(c,color,weight,r,start=0,finish=TAU) {
  c.beginPath();
  c.arc(0,0,r,start,finish);
  c.lineWidth=weight;
  c.strokeStyle=color;
  c.stroke();
}
function collector(c,x,y,k,rand) {
  c.save();
  c.translate(x,y);
  c.rotate(.28);
  c.scale(k*.73,k);
  const dark='#321d39';
  const edge='#ffaf65';
  for(const s of [-1,1]) {
    const u=s*171;
    line(c,dark,16,u,22,u+s*55,291);
    line(c,dark,7,u,71,u-s*27,134,u-s*33,260);
    line(c,edge,1.7,u,22,u+s*55,291);
  }
  arc(c,'#88413b',33,177,-.58,4.98);
  c.save();
  c.translate(-17,2);
  arc(c,'#402038',30,176,-.71,4.85);
  for (let j=0;j<46;j++) {
    const a=-.67+j*.123;
    const size=j===45?.021:.108;
    arc(c,'#271934',19,176,a,a+size);
    arc(c,'#6c3246',1.4,172,a,a+size*.5);
    arc(c,'#ff8c46',1.8,166,a,a+size);
  }
  c.restore();
  arc(c,dark,34,176,-.51,4.88);
  arc(c,'#ffb458',1.2,193,-.51,4.88);
  arc(c,'#61283e',3,204,-.32,4.85);
  arc(c,dark,5,143,-.48,4.54);
  arc(c,edge,1.8,146,-.47,4.51);
  for (let j=0;j<38;j++) {
    const a=-.49+j*.143;
    arc(c,'#662a3b',15,178,a,a+.126);
    arc(c,'#492134',12,181,a,a+.12);
    arc(c,'#ff875d',1,185,a,a+.11);
    arc(c,'#eb5035',2.4,165,a,a+.102);
    c.save();
    c.rotate(a);
    box(c,dark,155,0,49,2);
    if (j%3===2) {
      poly(c,dark,133,1,141,-7,199,-7,213,0,213,6,180,10,138,7);
      box(c,'#6b3241',169,-5,38,8);
      box(c,edge,206,-3,6,6);
      box(c,'#ff7640',145,-3,25,3);
    }
    c.restore();
  }
  // Severed cables hang in the gaps between spars.
  c.save();
  c.transform(1,-.21,.39,1,0,0);
  for (const [u,v,z,b,slack] of [[-117,-94,58,-164,70],[-146,33,76,-144,116],
    [-152,64,-193,-40,78],[-148,65,77,-149,132],[105,-34,114,83,125]]) {
    c.beginPath();
    c.moveTo(u,v);
    c.quadraticCurveTo((z+u)*.5,(b+v)*.5+slack,z,b);
    c.strokeStyle=dark;
    c.lineWidth=1.5;
    c.stroke();
  }
  c.restore();
  for (let j=0;j<62;j++) {
    const a=4.78+rand()*.99,r=132+rand()*99;
    const u=cos(a)*r,v=sin(a)*r;
    const size=(j%5?3:10)*rand()+.6;
    poly(c,dark,u-size,v,u-size*.4,v-size*.84,u+size*1.4,v-size*.47,u,v+size);
    line(c,edge,.8,u+size*1.4,v-size*.38,u,v+size);
  }
  c.restore();
}

function mesas(c,w,rand,horizon,unit,range,body,glint,shadow) {
  for(let x=0;x<w;) {
    const width=(.37+rand())*unit;
    const height=range*(.13+.87*rand()**2);
    const peak=horizon-height;
    const cliff=x+width*.3, rim=x+width*.68;
    const points=[x-width*.1,horizon,x+width*.18,peak+height*.56,
      cliff,peak+height*.46,cliff+1,peak+5];
    for(let u=cliff+2;u<rim;u+=.029*width) {
      points.push(u,peak+rand()*min(6,height*.08));
    }
    points.push(rim,peak+2,rim+width*.04,peak+height*.32,
      rim+width*.13,peak+height*.38,rim+width*.14,peak+height*.62,
      x+width,peak+height*.87,x+width*.98,horizon);
    if(x+width>w || !x) {
      const shift=x?-w:w;
      const wrap=points.map((coord,i)=>i%2?coord:coord+shift);
      poly(c,body,...wrap);
      line(c,glint,.8,...wrap);
    }
    poly(c,body,...points);
    line(c,glint,.8,...points);
    c.save();
    path(c,...points);
    c.clip();
    poly(c,shadow,x,peak-1,cliff+width*.21,peak-1,cliff+width*.18,peak+height*.63,
      rim,peak+height*.67,x+width,horizon,x,horizon);
    for(let i=0;i<21;i++) {
      const u=x+width*rand(),v=peak+height*rand();
      const dx=rand()*width*.42;
      poly(c,i%4?shadow:glint,u,v,u+dx,v-2,u+dx,v+rand()*3);
      if(i%2) poly(c,shadow,u,peak,u+width*.052,peak,u-4,v);
    }
    c.restore();
    x+=width*.84;
  }
  box(c,body,0,horizon,w,556-horizon);
}

scenes[1] = function expanse(c,scene) {
  const {width:w,portrait:p} = scene;
  const rand=random(8014);
  const sx=w*(.74+.026*p);
  if (!scene.art) {
    horizon(c,{...scene,cx:sx,cy:153+13*p},true);
    mesas(c,w,rand,284,135,78,'#dc5b38','#ffbe6f','#c447336b');
    collector(c,w*(.305+.032*p),238,min(.96,w*.00196),rand);
    mesas(c,w,rand,317,161,114,'#953240','#ff8954','#67243986');
    flare(c,'#ffd463bc',sx,238,w*.6,53);
  }
  for (const [u,base,k] of [[.88,334,.62],[.81,337,.89],[.675,330,.54],[.64,322,.4]]) {
    const x=u*w;
    const size=k*(1-p*.4);
    const y=base-size*174;
    const iron='#512340';
    poly(c,iron,x-1.6,y,x+1.6,y,x+size*6,base,x-size*6,base);
    line(c,'#ff904f',1,x-1.6,y,x-size*6,base);
    scene.effects.push((g,t)=>{
      g.save();
      g.translate(x,y);
      g.scale(size*.78,size);
      g.rotate(t*.58+u*60);
      for(let i=0;i<3;i++) {
        poly(g,iron,0,-1,14,-4,90,1,30,4,16,4,11,2,0,2);
        g.rotate(TAU/3);
      }
      disc(g,iron,0,0,5);
      disc(g,'#ff9767',0,0,1.7);
      g.restore();
    });
  }
  // A little flock catches the thermal above the collector.
  scene.effects.push((g,t)=>{
    for(let j=0;j<8;j++) {
      const x=w+50-(t*32+w*.31+j*16)%(w+99), y=130+j*8+sin(j*11)*11+cos(t+j)*6;
      const wing=4+sin(t*3+j*2.1)*6;
      poly(g,'#571f31',x-10,y-wing,x-3,y-wing*.52,x,y,x+8,y-wing,x,y+2);
    }
  });
  strip(scene,224,1210,31,(g,width)=>{
    box(g,ink(g,287,359,'#91304300','#a6373cb9','#933042'),0,287,width,118);
    mesas(g,width,rand,376,238,135,'#51223b','#da684c','#341e3987');
    box(g,ink(g,262,391,'#ef704500','#d04a3652','#ff754d8d'),0,262,width,270);
  });
  strip(scene,272,1075,82,(g,width)=>{
    mesas(g,width,rand,419,122,91,'#241932','#783852','#13172d93');
    for(let j=-1;j<5;j++) {
      const x=68+j*215,y=347+sin(TAU*j/5)*21;
      const black='#231731';
      line(g,black,5,x,y,x+12,y+129);
      line(g,black,3,x-17,y+21,x+21,y+21,x+3,y+34,x-17,y+21);
      line(g,black,2,x-12,y+9,x+12,y+9);
      disc(g,'#ff8c48',x,y,2);
      for(let k=0;k<2;k++) {
        g.beginPath();
        g.moveTo(x-9,y+9+k*12);
        g.quadraticCurveTo(x+54,y+98-k*3,x+206,347+sin(TAU*(j+1)/5)*21+9+k*12);
        g.strokeStyle=black;
        g.lineWidth=1;
        g.stroke();
      }
    }
  });
};

// Memory Spire. Each tower narrows towards the hidden ceiling and catches
// light from the centre of the room. Face the broad plates away from the core.
function rack(c,rand,x,y,scale,side) {
  const edge='#050f2a';
  c.save();
  c.translate(x,y);
  c.transform(side*scale,0,-side*scale*.065,scale,0,0);
  const rim=rand()>.62?'#927bff':'#54eaff';
  const skin=ink(c,0,312,'#192351','#101b43','#080c26');
  poly(c,skin,-99,528,-99,46,-75,34,-75,14,-27,0,-13,5,-13,27,0,33,0,526);
  poly(c,'#253263',-21,0,-12,5,-12,33,1,39,1,370,-21,370);
  line(c,rim,1,-21,0,-12,5,-12,33,1,39,1,304);
  box(c,edge,-61,-18,17,146);
  box(c,edge,-37,-36,5,110);
  for(let j=0;j<9;j++) {
    const u=-90+9*j,v=9+rand()*55;
    box(c,edge,u,v,4,410);
    if (rand()>.64) box(c,rim+'a8',u,v,1.4,62+rand()*80);
    for(let k=0;k<54;k++) {
      if(rand()>.55) box(c,k%4?'#364887a9':rim+'b7',u+1,v+6*k,2+rand()*4,1.5);
    }
  }
  for(let j=0;j<6;j++) {
    const dy=47+j*81;
    poly(c,'#050b25',-99,dy+12,-99,dy-2,-12,dy-8,8,dy-5,8,dy+3,-12,dy+9);
    line(c,'#384583',1,-97,dy-3,-13,dy-9,7,dy-6);
    box(c,rim,-12,dy-4,14,2);
    box(c,edge,-15,dy+8,7,62);
    box(c,rim+'af',-15,dy+8,1.5,48);
    for(let i=0;i<5;i++) box(c,'#93d2fe82',-49+i*5,dy-1,3,1);
    if (j%2) flare(c,rim+'80',-7,dy-4,26,15);
  }
  c.restore();
}

// Elliptic paths pass both behind and across the globe. The same projection
// is used for each moving satellite so it glides along its own painted track.
const paths = [[2.32,.44,-.19],[1.58,.28,.52],[1.31,.24,-.83]];
function orbit(c,r,index,back) {
  const [a,b,angle] = paths[index];
  const hue=index===1?'#fe86fe':'#7ffff5';
  const start=back?Math.PI:0;
  c.save();
  c.rotate(angle);
  c.beginPath();
  c.ellipse(0,0,r*a,r*b,0,start,start+Math.PI);
  c.strokeStyle=hue+(index===0?'e3':'90');
  c.lineWidth=index?.95:1.45;
  c.stroke();
  for(let i=0;i<84;i++) {
    const f=i*Math.PI/84+start;
    const l=i%7===0?.065:.022;
    line(c,hue+'a7',.92,cos(f)*r*(a+.05),sin(f)*r*(b+.05),
      cos(f)*r*(a+.05+l),sin(f)*r*(b+.05+l));
  }
  c.restore();
}

function eye(c,scene,x,y,r,rand) {
  c.save();
  c.translate(x,y);
  flare(c,'#48f3ff79',0,0,r*3.2,r*1.62);
  flare(c,'#20ebffe5',0,0,r*1.39);
  for(let j=0;j<3;j++) orbit(c,r,j,true);
  const halo=c.createRadialGradient(0,0,0,0,0,r);
  for(const [p,col] of [[0,'#efffff'],[.055,'#94fefa'],[.19,'#20f6f8'],[.38,'#0c8ecf'],
    [.63,'#1041a5'],[.8,'#2050b7'],[.96,'#10cdee'],[1,'#adfff5']]) {
    halo.addColorStop(p,col);
  }
  disc(c,halo,0,0,r);
  arc(c,'#e2fffc',1.9,r);
  arc(c,'#35edd8cb',1,r*1.046);
  arc(c,'#99aaffe0',1,r*1.16,-1.33,1.04);
  arc(c,'#b9ccffc7',1,r*1.24,2.12,4.43);
  c.save();
  c.rotate(-.32);
  for(let j=1;j<16;j++) {
    const a=j*Math.PI/16;
    c.beginPath();
    c.ellipse(0,-cos(a)*r,sin(a)*r,sin(a)*r*.13,0,0,TAU);
    c.strokeStyle='#3cdffc73';
    c.lineWidth=.9;
    c.stroke();
    if(j<9) {
      c.beginPath();
      c.ellipse(0,0,sin(a)*r,r,0,0,TAU);
      c.strokeStyle='#6ae0f469';
      c.lineWidth=.75;
      c.stroke();
    }
  }
  c.restore();
  // A sparse point cloud with dense knots of interconnected stars.
  for(let j=0;j<570;j++) {
    const length=r*Math.sqrt(rand()), angle=rand()*TAU;
    const u=length*cos(angle),v=length*sin(angle);
    box(c,j%6?'#9effff91':'#ffffff',u,v,rand()*1.8,1);
    if(j>50) continue;
    line(c,'#72fffb70',.8,u,v,u*.6+12,v*.8-8);
    disc(c,'#a1f7ff',u,v,1.38);
    flare(c,'#37fffb72',u,v,8);
  }
  for(let j=0;j<3;j++) orbit(c,r,j,false);
  flare(c,'#f0ffffbb',0,0,r*.37);
  flare(c,'#69ffffac',0,0,3.8*r,13);
  poly(c,'#ffffff',-r,0,-6,-2,0,-r*.44,5,-2,r,0,4,2,0,r*.54,-4,3);
  c.restore();

  const diameter=3.06*r;
  const indexWheel=layer(diameter,diameter,scene.density,g=>{
    g.translate(diameter*.5,diameter*.5);
    for(let i=0;i<220;i++) {
      const angle=i/220*TAU, span=rand()*.018;
      const l=r*(i%9===0?1.31:1.115);
      arc(g,i%7?'#68f3ffc2':'#d87ffe',i%8===1?3:1,l,angle,angle+span);
      if(i%11===0) {
        arc(g,'#a6fff0bc',2,.81*r,angle,angle+.115);
        arc(g,'#efffff9a',3.3,.314*r,angle+.26,angle+.33);
        arc(g,'#85f3ffae',1.4,l+7,angle,angle+.14);
      }
    }
    for(let j=0;j<130;j++) {
      const amp=(1.15+rand()*.36)*r,theta=TAU*rand();
      const u=cos(theta)*amp,v=sin(theta)*amp;
      const l=.42+rand()**4*4;
      poly(g,j%5?'#a5f8fdcc':'#ff8beb',u,v-l,u-l,v+l,u+l,v);
    }
  });
  scene.effects.push((g,t)=>{
    g.save();
    g.translate(x,y);
    g.rotate(t*.21);
    g.drawImage(indexWheel,-diameter*.5,-diameter*.5,diameter,diameter);
    g.rotate(-t*.21);
    for(let j=0;j<3;j++) {
      const [a,b,angle]=paths[j],f=t*(.7+j*.28)+j*3.1+.23;
      const u=cos(f)*r*a,v=sin(f)*r*b;
      if(v<0 && u*u+v*v<r*r) continue;
      g.save();
      g.rotate(angle);
      const hue=j===1?'#ff6ff9':'#78fff7';
      flare(g,hue,u,v,19);
      poly(g,'#faffff',u-11,v,u-2,v-2,u,v-9,u+2,v-2,u+11,v,u+2,v+2,u,v+9,u-2,v+2);
      g.restore();
    }
    flare(g,'#cbfffdaa',0,0,r*(.4+sin(t*3)*.15),12);
    g.restore();
  });
}


scenes[2] = function spire(c,scene) {
  const {width:w,portrait:p} = scene;
  const rand=random(25104);
  const x=scene.beam ?? w*.51, y=181+26*p, r=min(109,w*.227);
  if (!scene.art) {
    box(c,ink(c,0,423,'#040d22','#0d1749','#3c2d7b','#5e3993','#121741'),0,0,w,556);
    // The upper stories radiate from a vanishing point just behind the core.
    for(const s of [-1,1]) {
      c.save();
      c.translate(x,y);
      c.scale(s,1);
      for(let j=0;j<14;j++) {
        const dy=j*27-y;
        const color=j%3?'#101a4a':'#141333';
        const d=dy*4.1;
        poly(c,color,0,dy*.53,0,dy*.53+3,w*.57+1,d+48,w*.57+1,d);
        line(c,j%2?'#4873bf':'#6054ae',1.6,0,dy*.53,w*.54,d);
        line(c,'#617ecca3',.9,0,dy*.53+5,w*.54,d+26);
      }
      for(let u=r*1.24;u<w*.56;u+=29+rand()*53) {
        const width=16+rand()*23;
        const low=-55+rand()*106;
        box(c,'#071535',u,-y,width,y+low);
        box(c,'#19356b',u+4,-y,width*.29,y+low);
        box(c,'#101d43',u-2,low-7,width+4,11);
        box(c,'#8caaff',u+1,low,width*.61,1);
        for(let j=0;j<14;j++) {
          const xx=u+rand()*width;
          const shade=j%3?'#368bf946':'#f1a3ff66';
          box(c,shade,xx,low+4,.95,rand()*172);
          box(c,shade,xx,low-9-rand()*80,1.4,rand()*17);
        }
        c.beginPath();
        c.moveTo(u,-y*.68);
        c.bezierCurveTo(u+16,23,u+142,63,u+199,-y-1);
        c.strokeStyle='#050e27';
        c.lineWidth=1.4;
        c.stroke();
      }
      c.restore();
    }
    towers(c,w,rand,356,123,556,14,['#202568','#282562','#213b84'],['#6dc9fc','#6082fa']);
    for(let u=0;u<w;u+=.047*w) {
      const dist=abs(u-x);
      if(dist<r*1.32) continue;
      rack(c,rand,u,274-rand()*101,.37+rand()*.18,u>x?-1:1);
    }
    flare(c,'#6d57ffe0',x,298,w*.65,133);
    for(const s of [-1,1]) {
      const margin=w*.49;
      rack(c,rand,x+s*margin*.69,104+58*p,.78,s===1?-1:1);
      rack(c,rand,x+s*margin*.85,79+59*p,.96,-s);
      rack(c,rand,x+s*margin*.966,3+80*p,1.24,-s);
    }
    flare(c,'#4095feb9',x,158,w*.42,299);
  }
  // Vertical light shaft from floor to ceiling.
  flare(c,'#91ffffb9',x,y,76,402);
  for(let j=0;j<57;j++) {
    const u=x+r*(rand()-.5)*1.55;
    const hue=j%4?'#36f6ff48':'#ecddff28';
    box(c,hue,u,0,j%4?.89:4,413);
    for(let k=0;k<4;k++) box(c,hue,u,rand()*322,1.5,rand()*23);
  }
  line(c,'#ccfcffb9',1.35,x,0,x,364);
  scene.effects.push((g,t)=>{
    for(let j=0;j<54;j++) {
      const u=(w*j*.618)%w,v=357-((t*(21+j%7*6)+j*49)%356);
      box(g,j%4?'#77d6fdac':'#f0c4ffab',u,v,1.5,j%3?2.7:8);
    }
  });
  eye(c,scene,x,y,r,rand);
  strip(scene,257,1178,49,(g,width)=>{
    towers(g,width,rand,385,62,556,44,['#071938','#141b44','#0e2047'],['#6fffe8bd','#7378ff']);
    for(let i=1;i<12;i++) {
      const u=i*91;
      if(rand()<.44)rack(g,rand,u,322+rand()*57,.61,1);
    }
    box(g,ink(g,303,459,'#4a8bee00','#4166da75','#131138d6'),0,303,width,256);
  });
  strip(scene,264,988,89,(g,width)=>{
    for(let i=0;i<4;i++) {
      const u=60+i*247,v=341+rand()*60;
      rack(g,rand,u,v,.53,1);
      rack(g,rand,u+2,v+27,.71,-1);
    }
    box(g,'#090e2f',0,374,width,182);
    for(let i=0;i<width;i+=19) {
      box(g,'#30245c',i,382,13,38);
      box(g,i%4?'#49adcf':'#df69fd',i,376,11,2);
    }
  });
};
