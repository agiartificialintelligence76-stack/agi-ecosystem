// Moving sets for the three districts. Keep the active lane clear from
// y=475 down. Light reflected on the road belongs below hazards and actors.
const ink = '#0d1128', paper = '#fff3cc', cyan = '#62f7ff', pink = '#ff578a';
const tau = Math.PI * 2;
const wrap = (x,n) => (x%n+n)%n;
const accents = [cyan,'#ffbf5c','#c79aff'];
function polygon(g, points, fill, stroke = ink, width = 4) {
  g.beginPath();
  for (let i=0;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
  g.closePath();
  g.fillStyle=fill; g.fill();
  if (stroke) { g.strokeStyle=stroke; g.lineWidth=width; g.stroke(); }
}
function oval(g,x,y,w,h,fill,stroke,width=2) {
  g.beginPath(); g.ellipse(x,y,w,h,0,0,tau);
  if (fill) {g.fillStyle=fill;g.fill();}
  if (stroke) {g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function label(g,text,x,y,size,fill,edge=3) {
  g.font='700 '+size+'px VRComic, sans-serif';
  g.lineWidth=edge; g.strokeStyle=ink; g.fillStyle=fill; g.textAlign='center'; g.textBaseline='middle';
  if (edge) g.strokeText(text,x,y);
  g.fillText(text,x,y);
}
function trace(g,x,y,u,v,c,width) {
  g.beginPath(); g.moveTo(x,y); g.lineTo(u,v);
  g.strokeStyle=c; g.lineWidth=width; g.stroke();
}
function flare(g,x,y,r,color) {
  const light = g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color+'94'); light.addColorStop(1,color+'00');
  g.fillStyle=light; g.fillRect(x-r,y-r,r*2,r*2);
}

function metro(g,camera,time) {
  g.save(); g.translate(0,197); g.transform(1,.046,0,1,0,0);
  g.fillStyle='#131531'; g.fillRect(0,2,1280,23);
  trace(g,0,10,1280,10,'#59395a',6);
  trace(g,0,17,1280,17,'#cf4b82',2);
  for (let j=0;j<3;j++) {
    const x = wrap(j*570-camera*.53+120,1710)-100;
    polygon(g,[x-54,24,x+54,24,x+11,74,x+12,176,x-11,176,x-11,74],ink,null);
    trace(g,x+6,75,x+6,176,'#97457a',3);
    for (let n=0;n<6;n++) trace(g,x-47+n*16,10,x-36+n*16,10,'#ff8da4',4);
  }
  // Several connected cars roll past, with independent passenger silhouettes.
  const head = 943+time*299-camera*.53;
  for (let j=0;j<4;j++) {
    const x=wrap(head-j*272+400,3250)-400;
    if (x<-90 || x>1590) continue;
    g.save(); g.translate(x,0);
    const nose = !j;
    polygon(g,[-267,-11,-267,-79,-251,-94,nose?-85:-19,-94,
      nose?15:-4,nose?-24:-80,nose?4:-4,-9,-247,-5],'#37255a',ink,6);
    polygon(g,[-260,-81,nose?-86:-9,-81,nose?-34:-9,-42,-260,-42],'#151431',null);
    for (let k=0;k<(nose?4:5);k++) {
      const xw=-251+k*48;
      g.fillStyle=k%2 ? '#7cf0f0' : '#47bfe6';
      g.fillRect(xw,-74,39,25);
      oval(g,xw+12,-60,5,6,ink);
      oval(g,xw+12,-50,9,7,ink);
      if ((k+j)%2) oval(g,xw+25,-53,6,11,'#392a50');
      g.fillStyle=paper; g.fillRect(xw,-74,39,3);
    }
    trace(g,-266,-29,nose?-8:-5,-29,pink,8);
    trace(g,-260,-17,-25,-17,'#936594',3);
    if (nose) {
      polygon(g,[-55,-74,-40,-68,-6,-38,-27,-38],cyan,ink,2);
      flare(g,4,-25,49,cyan); oval(g,5,-25,9,4,paper);
      polygon(g,[8,-30,155,-12,158,10,8,-21],'#81ffff30',null);
    }
    g.restore();
  }
  g.restore();
}

function turbines(g,camera,time) {
  for (let j=0;j<3;j++) {
    const x=wrap(j*530-camera*.39+437,1590)-150, y=172+(j%2)*52;
    g.save();g.translate(x,y);g.scale(j%2?.63:1,j%2?.63:1);
    polygon(g,[-9,0,9,0,16,255,-17,255],'#653442');
    g.rotate(time*.39+j);
    for (let k=0;k<3;k++) {
      polygon(g,[-6,0,-12,-63,9,-143,20,-146,13,-57,4,0],'#ffc977',ink,4);
      trace(g,2,-106,15,-106,'#e75b39',10);
      g.rotate(tau/3);
    }
    oval(g,0,0,17,17,ink,paper,4); oval(g,0,0,7,7,pink);
    g.restore();
  }
}
function observatory(g,camera,time) {
  const x=676-camera*.045;
  g.save();g.translate(x,220);
  flare(g,0,0,260,'#b778ff');
  for (let i=0;i<3;i++) {
    g.rotate(2.1);
    oval(g,0,0,235,71,null,'#bba9ff',3);
    const a=time*.65+i*2;
    oval(g,235*Math.cos(a),71*Math.sin(a),11,11,i%2 ? pink : cyan,ink);
  }
  oval(g,0,0,42,42,ink,'#ffe9ff',4);
  oval(g,0,0,29,29,cyan);
  oval(g,0,0,23,23,ink);
  g.restore();
}

export function districtSet(g,stage,camera,time) {
  g.save();
  const c=accents[stage];
  [metro,turbines,observatory][stage](g,camera,time);
  const drift=camera*.75;
  // District route signs and light pools move at a different depth to the train.
  for (let i=0;i<2;i++) {
    const x=wrap(98+i*987-drift+184,1974)-184;
    g.save(); g.translate(x,312);
    const name=['NIGHT LINE','DUST EAST','LIFT 09'][stage];
    const tone=i?pink:c;
    trace(g,0,-32,0,134,ink,14);
    polygon(g,[-78,-40,77,-40,105,-11,77,12,-78,12],ink,tone,4);
    label(g,name,-6,-12,21,tone,0);
    polygon(g,[61,-26,78,-13,61,0],paper,null);
    g.restore();
    g.save(); g.globalCompositeOperation='screen';
    flare(g,x,310,112,tone);
    for(let k=0;k<9;k++) {
      const y=496+k*17;
      const alpha=.2-k*.016;
      g.globalAlpha=alpha;
      g.fillStyle=tone;
      g.fillRect(x-61+Math.cos(time*3+k)*12,y,83+Math.cos(time+k)*37,8);
    }
    g.restore();
  }
  g.fillStyle='#0d0e2455';g.fillRect(0,461,1280,17);
  for (let x=-wrap(camera,166);x<1280;x+=166)
    trace(g,x,463,x+73,463,c,3);
  g.restore();
}

// A print border fills portrait and ultrawide gutters while the camera keeps
// the actual combat lane at the largest safe scale.
export function printBorder(g,width,height,x,y,w,h,stage,assets,player) {
  const accent=accents[stage], wide=x>3, strip=wide ? x : y;
  if (strip<=3) return;
  g.save();g.scale(width/1280,width/1280);
  const H=height/width*1280;
  const sky=g.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#1f1533'); sky.addColorStop(.38,'#384465'); sky.addColorStop(.7,'#392650'); sky.addColorStop(1,'#16112c');
  g.fillStyle=sky;g.fillRect(0,0,1280,H);
  g.fillStyle='#080e2244';
  for (let i=0;i<22;i++) {
    const a=tau*i/22, r=H*1.55;
    polygon(g,[640,H*.5,640+Math.cos(a)*r,H*.5+Math.sin(a)*r,
      640+Math.cos(a+.08)*r,H*.5+Math.sin(a+.08)*r],'#0d09253e',null);
  }
  if (!wide && y/width>.19) {
    const cut=y*1280/width, lower=(y+h)*1280/width;
    const portrait=player?.kind==='agi' ? assets.agiPortrait : assets.vladPortrait;
    const illustration=assets[['neon','orange','spire'][stage]];
    if(illustration?.naturalWidth) {
      const iw=illustration.naturalWidth, ih=illustration.naturalHeight;
      g.save();g.globalAlpha=.28;
      g.drawImage(illustration,iw*.32,0,iw*.46,ih*.48,0,0,1280,cut);
      g.globalAlpha=.21;
      g.drawImage(illustration,iw*.46,0,iw*.48,ih*.45,0,lower,1280,H-lower);
      g.restore();
    }
    if(portrait?.naturalWidth && cut>630) {
      g.save(); g.translate(0,cut-210);
      polygon(g,[-10,-80,515,-150,368,207,-15,203],accent,ink,24);
      g.clip();
      g.drawImage(portrait,-57,-129,515,515);
      g.restore();
    }
    for(let i=0;i<27;i++) {
      trace(g,1260-i*37,lower+5,1280-i*37,lower+51,'#1b102e',18);
    }
    for(const top of [cut,lower]) {
      trace(g,0,top,1280,top,ink,42);
      trace(g,0,top,1280,top,paper,14);
    }
    for (let i=0;i<14;i++) {
      polygon(g,[i*42,lower+20,i*42+21,lower+20,i*42+5,lower+55,i*42-16,lower+55],accent,null);
    }
  }
  g.restore();
}

// Charged trail, the actor left behind, then the two poses snapping together.
export function echoPath(g,p,camera,hero,time,quiet) {
  const a = p.echo || (p.attack && !p.attack.impacted && p.attack.echo);
  if (!a || p.dead) return;
  const color = a.kind==='agi' ? '#ff93f0' : cyan;
  const strength = p.echo ? Math.min(1,a.remaining/.28) : 1;
  const x=a.x-camera, y=a.y-a.z, dx=p.x-a.x, dy=p.y-p.z-y;
  g.save(); g.globalAlpha=strength;
  polygon(g,[x,y-107,x+dx,y+dy-144,x+dx,y+dy-11,x,y-16],color+'39',null);
  trace(g,x,y-7,x+dx,y+dy-7,color,4);
  oval(g,x,y-5,55,15,color+'4d',color,3);
  g.globalCompositeOperation='screen';
  for(let n=0;n<(quiet?1:3);n++) {
    const k=n*.25;
    g.globalAlpha=(.52-k*.6)*strength;
    hero({kind:a.kind,x:a.x+dx*k,y:a.y+(p.y-a.y)*k,z:a.z+(p.z-a.z)*k,
      face:p.face,pose:'run',moveSpeed:320,runCycle:n*1.2+time*4,attack:p.attack},camera);
  }
  g.restore();
}

export function echoImpact(g,e,camera,quiet) {
  const f=Math.max(0,e.life/e.maxLife), a=e.origin;
  const x=a.x-camera, y=a.y-a.z-85, u=e.x-camera, v=e.y-e.z-104;
  const tone=a.kind==='agi' ? '#ffa0ea' : cyan;
  g.save();g.globalAlpha=Math.min(1,f*2);
  for (let j=0;j<6;j++) {
    const spread=(j-2.5)*(quiet ? 14 : 35-26*f);
    g.beginPath();g.moveTo(x,y+spread);g.quadraticCurveTo((x+u)/2,(y+v)/2-70+spread*1.5,u,v+spread);
    g.lineCap='round';g.strokeStyle=j%2?paper:tone;g.lineWidth=2+f*(j%2 ? 5 : 14);g.stroke();
  }
  oval(g,x,y+65,140-72*f,40-17*f,null,tone,f*10);
  g.restore();
}

export function impactLettering(g,e,camera,quiet) {
  const f=e.life/e.maxLife, x=e.x-camera, y=e.y-e.z-177;
  if (e.kind!=='hit' || e.strength!=='heavy') return;
  g.save(); g.translate(x,y-(quiet?0:45*(1-f))); g.rotate(-.16*e.face);
  g.globalAlpha=Math.min(1,f*2.2);
  const points=[];
  for(let i=0;i<24;i++) {
    const angle=tau*i/24, r=i%2 ? 47 : 68+12*Math.sin(i*7);
    points.push(Math.cos(angle)*r*1.35,Math.sin(angle)*r*.79);
  }
  polygon(g,points,'#ffcc66',ink,5);
  label(g,['KRAK!','WHAM!','POW!'][e.id%3],0,0,34,'#ff7973',5);
  g.restore();
}
