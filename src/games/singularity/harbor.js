// Astronomer's Cove. Paint the landscape once on an integer grid. The sky
// and the art use their own seeds so changing forms never rerolls a comet.
const TAU = Math.PI * 2;
const { round, floor, ceil, cos, sin, abs, min, max, sqrt } = Math;
const unit = n => max(0, min(1, n));
const mix = (a, b, t) => a + t * (b - a);
function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Ink, zenith, horizon, dust, nebula fringe. Each form has its own hour.
const nights = [
  ['0c1031','1c316e','e77caa','7a46bc','456ee5'],
  ['080f31','183363','f59699','7959cc','5eaff6'],
  ['10102e','23316b','d37ddb','5a60d2','4fd6f0'],
  ['100924','422474','fea486','af3e99','8551e2'],
  ['070f29','213e78','ea8acd','6a49da','4adbec'],
  ['180921','4a2464','ff909d','df358c','a272ff'],
].map(row => row.map(s => [0,2,4].map(i => parseInt(s.slice(i,i+2),16))));

// A new chart shifts the Milky Way, the star field and the light on
// the water. Keep the silhouette and the original palette of each form.
function laneHeight(u, seed) {
  if (seed & 1) u = 1 - u;
  return .57 - .64*u - .078*sin(5*u + (seed >>> 26)*.083);
}
function sky(c, w, h, stage, seed) {
  const rand = random(413 ^ seed);
  const noise = Float32Array.from({ length: 128 * 128 }, rand);
  const sample = (x,y) => noise[(x & 127) + ((y & 127) << 7)];
  function field(x,y) {
    const a = floor(x), b = floor(y), f = x-a;
    return mix(mix(sample(a,b), sample(a+1,b), f), mix(sample(a,b+1), sample(a+1,b+1), f), y-b);
  }
  const [ink, blue, rose, dust, edge] = nights[stage].map((base, j) => {
    if (!seed) return base;
    const next = nights[(seed >>> 6) % nights.length][j];
    return base.map((v,i) => mix(v,next[i],.53));
  });
  const skyH = max(1,ceil(.84*h));
  const img = c.createImageData(w,skyH), d = img.data;
  let p = 0;
  for(let y=0; y<skyH; y++) {
    const v = y/h;
    const twilight = unit((v-.49)*3.7);
    const line = ink.map((value,i) => mix(mix(value,blue[i],unit(v*1.8)),rose[i],twilight*twilight));
    for(let x=0; x<w; x++) {
      const u = x/w;
      // Diagonal galactic bar. Layer folded dust lanes with diffuse emission.
      const lane = v - laneHeight(u,seed);
      const r = abs(lane), fade = unit((.27-r)*4.6);
      let f = 0, g = 0;
      if(fade>0) {
        const a = u*9, b = lane*12;
        const cloud = field(a,b)*.57+field(a*2,b*2)*.26+field(a*5,b*5)*.12+field(a*13,b*13)*.05;
        const spine = abs(lane+(cloud-.5)*.33+.027*sin(a*3));
        const billow = unit(.45 + cloud*.75 - r*4);
        f = fade*unit(billow*.92 + cloud - .68)*(.33+.10*stage/5);
        g = fade*unit(.126-spine)*(.74+field(6*a,b*8)*2.06)*unit(1.4-billow*.65);
      }
      const bevel = 1-.24*unit((1-abs(2*u-1))*(1-abs(2*v-1))*2)*unit(1.75-v*2);
      const grain = (rand()-.5)*3 + ((x+y)%2 ? 1 : -1);
      for(let i=0; i<3; i++) d[p++] = (line[i]+dust[i]*f+edge[i]*g)*bevel+grain;
      d[p++] = 255;
    }
  }
  c.putImageData(img,0,0);
}

// No subpixel coverage on the silhouettes, even along a shallow slope.
function tools(c) {
  const box = (x,y,w,h,color) => {
    c.fillStyle=color;
    c.fillRect(round(x),round(y),max(1,round(w)),max(1,round(h)));
  };
  const dot = (x,y,color) => box(x,y,1,1,color);
  const line = (x,y,X,Y,color) => {
    const n = max(1,ceil(max(abs(X-x),abs(Y-y))));
    c.fillStyle=color;
    for(let i=0;i<=n;i++) c.fillRect(round(mix(x,X,i/n)),round(mix(y,Y,i/n)),1,1);
  };
  const oval = (x,y,w,h,color) => {
    for(let i=-floor(h);i<=floor(h);i++) {
      const span=round(w*sqrt(max(0,1-i*i/(h*h))));
      box(x-span,y+i,span*2+1,1,color);
    }
  };
  const poly = (pairs,color) => {
    let top=Infinity,base=-Infinity;
    for(let i=1;i<pairs.length;i+=2) {
      top=min(pairs[i],top);base=max(pairs[i],base);
    }
    for(let y=ceil(top);y<=base;y++) {
      const row=[];
      for(let j=0,k=pairs.length-2;j<pairs.length;k=j,j+=2) {
        const a=pairs[j+1],b=pairs[k+1];
        if((a>y)!==(b>y)) row.push(round(mix(pairs[j],pairs[k],(y-a)/(b-a))));
      }
      row.sort((a,b)=>a-b);
      for(let i=0;i<row.length;i+=2) box(row[i],y,row[i+1]-row[i]+1,1,color);
    }
  };
  return {box,dot,line,oval,poly};
}

function heavens(c,w,h,moon,stage,rand,sparks,seed) {
  const {dot,box,oval}=tools(c);
  sky(c,w,h,stage,seed);
  const count=round(w*h*.006);
  for(let i=0;i<count;i++) {
    const u=rand(), x=u*w;
    const v=i%2?rand()*.76:laneHeight(u,seed)+(rand()+rand()-1)*.14;
    const y=v*h;
    const bright=rand(), tone=rand()>.64?'#8be5ff':rand()>.45?'#fabbfc':'#fff7d8';
    c.globalAlpha=.13+.7*bright**4;
    dot(x,y,tone);
    if(bright>.926) {
      c.globalAlpha=.23;
      if(i%4===0) {box(x-1,y,3,1,tone);box(x,y-1,1,3,tone);}
      else dot(x+1,y,'#70b1ff');
      if(i%2===0) sparks.push([round(x),round(y),tone,i]);
    }
  }
  c.globalAlpha=1;
  for(const [u,v] of [[.058,.293],[.167,.14],[.289,.335],[.663,.097],[.924,.221],[.898,.436]]) {
    const x=round(u*w), y=round(v*h);
    for(let j=4;j>0;j--) oval(x,y,j,j,'#a7bcff0b');
    box(x-2,y,5,1,'#97ccffb0');box(x,y-3,1,7,'#96d9ff90');
    box(x,y-1,1,3,'#fff6d6');
    sparks.push([x,y,'#ffffff',x]);
  }
  const {x,y,r}=moon;
  for(let i=6;i>0;i--) oval(x,y,r+i*r*.52,r+i*r*.52,'#ffa09d0c');
  oval(x,y,r+1,r+1,'#ffbd9966');
  for(let j=-r;j<=r;j++) {
    const half=round(sqrt(r*r-j*j));
    const bite=sqrt(r*r-(j+r*.31)**2);
    const right=Number.isNaN(bite)?half:min(half,round(r*.55-bite));
    if(right>=-half) box(x-half,y+j,right+half+1,1,j>r*.55?'#ffca8e':'#ffefd0');
  }
  dot(x+r*.64,y-1,'#fff6c9');
  box(x+r*.64,y-2,1,3,'#ffd39b');
  box(x+r*.64-1,y-1,3,1,'#fffadd');
}

// Small billows overlap under a few tiers of long wind-sheared clouds.
function clouds(c,w,h,rand) {
  const {box,oval}=tools(c);
  function bank(u,v,size,far) {
    const x=round(w*u), y=round(h*v);
    const colors=far?['#f2a5bb','#b975b8','#905cb0','#8355a4']:['#c177b7','#8758ac','#594095','#473287'];
    const hills=[];
    // Settle the loose ends into wind-sheared fans rather than little circles.
    for(let i=0;i<8;i++) {
      const a=i/8;
      box(x-size*(1.07-.57*a),y+size*.006*i,2*size*(1.07-.57*a),2,colors[min(3,i)]);
    }
    for(let i=-7;i<=7;i++) {
      const r=size*(.077+.18*(1-abs(i/8))*(.48+.61*rand()));
      hills.push([x+size*i*.124, y, r, r*(.53+.64*rand())]);
    }
    for(let n=0;n<4;n++) for(const [a,b,r,k] of hills) {
      const radius=r*(1-.06*n);
      oval(a,b+n*k*.106,radius,k*(1-.07*n),colors[n]);
    }
    // Long flat lower edges catch the light below the cloud shelf.
    box(x-size*.95,y+1,size*1.9,1,colors[3]);
    box(x-size*1.04,y+4,size*2.04,1,colors[2]);
    for(let i=0;i<24;i++) {
      const m=(rand()-.5)*2.48;
      box(x+m*size,y+(rand()-.18)*size*.115,1+rand()*size*.19,1,colors[i%4]);
    }
  }
  c.save();
  c.beginPath();c.rect(0,0,w,h*.836);c.clip();
  c.globalAlpha=.85;
  for(let i=0;i<12;i++) bank(rand(),.75+rand()*.08,h*(.12+.2*rand()),true);
  bank(.98,.657,h*.36,false);
  bank(.044,.666,h*.41,false);
  bank(.18,.704,h*.14,true);
  bank(.748,.735,h*.24,true);
  for(let i=0;i<44;i++) {
    const x=w*rand(), y=h*(.60+rand()*.16);
    const l=.004*w+rand()*.063*w;
    box(x,y,l,1,i%3?'#db84ae85':'#ffdda771');
    if(i%4===0)box(x+l*.4,y+2,l*.31,1,'#ffc79977');
  }
  c.restore();
}

function bay(c,w,h,moon,rand,glints) {
  const {dot,box,line,poly}=tools(c);
  const water=round(.836*h);
  const shore=round(w*.5), base=.14*h;
  // A broken line of light walks down the bay.
  for(let y=water;y<h;y++) {
    const f=(y-water)/(h-water);
    const col=[mix(132,34,f),mix(82,41,f),mix(154,99,f)].map(round);
    box(0,y,w,1,'rgb('+col.join(',')+')');
    const n=1+round(rand()*w*.035);
    for(let i=0;i<n;i++) {
      const x=rand()*w;
      const size=rand()*(1+f*10);
      box(x,y,size,1,rand()<.45?'#171b5144':'#f699ca5e');
      if(i===0||rand()>.965) glints.push([round(x),y,round(size),'#caacfb']);
    }
    const size=moon.r*(.56+2*f);
    const len=.18+rand()*(1.36-f);
    const x=moon.x+(rand()-.5)*size;
    box(x-size*.95,y,size*1.9,1,'#fa8c993d');
    if(rand()>.13) {
      box(x-size*len*.5,y,size*len,1,f<.3?'#ffdd99':'#ef97ab');
      glints.push([round(x-size*.25),y,round(size*.46),'#fffcd1']);
    }
  }
  // Midpoint displacement keeps the crest jagged on long diagonals.
  function ridge(nodes,shade,lit,bottom=water) {
    const points=[];
    function split(x,y,X,Y) {
      if(X<=x+2) {points.push([x,min(bottom,y)]);return;}
      const a=(x+X)*.5, b=(y+Y)*.5+(rand()-.5)*(X-x)*.24;
      split(x,y,a,b);split(a,b,X,Y);
    }
    for(let j=2;j<nodes.length;j+=2)
      split(nodes[j-2]*w,nodes[j-1]*h,nodes[j]*w,nodes[j+1]*h);
    points.push([nodes.at(-2)*w,nodes.at(-1)*h]);
    const start=points[0][0], end=points.at(-1)[0];
    poly([...points.flat(),end,bottom,start,bottom],shade);
    for(let j=0;j<points.length-1;j++) {
      const [x,y]=points[j],[X,Y]=points[j+1];
      const slope = (y-Y)/(X-x);
      if(slope>-.15 || y>bottom-3)continue;
      const diff = min(bottom-max(y,Y),(.14 + rand()*.67)*min(base*.61, bottom-y));
      const tail = round(diff*(.34+.6*rand()));
      poly([x,y,X,Y,X+tail,min(Y+.83*diff,bottom),x+tail*.57,y+diff],lit);
      if(rand()<.5)line(x-1,y,x+tail*.64,y+diff*.85,lit);
    }
  }
  ridge([0,.71,.12,.746,.25,.668,.32,.755,.394,.72,.55,.798,.652,.725,.70,.741,.77,.683,.84,.783,.962,.693,1,.726],'#795199','#ffaab760');
  ridge([0,.82,.234,.752,.27,.783,.39,.744,.46,.799,.533,.808,.588,.78,.713,.816,.82,.78,.9,.724,1,.735],'#493879','#af67a55a');
  ridge([0,.75,.22,.798,.41,.83,.56,.841,.65,.822,.795,.838,.915,.765,1,.754],'#2c2860','#65538d6a');
  // Lights on the far shore and their broken reflections.
  for(let i=0;i<w*.23;i++) {
    const x=round(rand()*w), b=round(1+rand()**3*4);
    box(x,water-b,b+1,b,'#272458');
    if(abs(x-shore)<w*.15||rand()<.5)continue;
    dot(x,water-b+1,i%3?'#ffc996':'#f58980');
    if(rand()<.54) box(x,water+1,1,rand()*4,'#ffcd9470');
  }
  line(0,water,w,water,'#fba0af82');
  // A little catboat moored in the shelter of the eastern headland.
  const x=round(w*.72), y=round(h*.906);
  c.save();c.translate(x,y);
  const hull='#201d49';
  line(-7,0,7,0,hull);line(-5,1,6,1,hull);
  line(-3,2,3,2,'#ee8f8d');
  line(0,-11,0,0,hull);line(-3,-11,0,-11,'#ff9587');
  poly([-1,-10,-6,-2,-1,-2],'#ffc698');
  poly([-1,-8,-4,-2,-1,-3],'#b46f98');
  poly([1,-9,5,-3,1,-2],'#ef99a7');
  line(2,-3,4,-3,'#ffce88');
  box(3,-1,2,1,'#fff2bc');box(-7,3,12,1,'#cc7a9b');
  box(-4,5,3,1,'#c77299');dot(3,5,'#ffad99');
  c.restore();
  glints.push([x+1,y+4,4,'#ffd39a']);
}

function landscape(w,h,stage,seed) {
  const bg=document.createElement('canvas');
  bg.width=w;bg.height=h;
  const c=bg.getContext('2d');
  const rand=random(913839 ^ seed);
  const sparks=[], glints=[], petals=[];
  const moon={x:round(.818*w),y:round(.565*h),r:max(6,round(.037*h))};
  heavens(c,w,h,moon,stage,rand,sparks,seed);
  clouds(c,w,h,rand);
  bay(c,w,h,moon,rand,glints);
  hillside(c,w,h,random(319),petals,stage);
  // Keep the twinkles behind the tree line and the reflections off the cliffs.
  const openWater=glints.filter(([x,y])=>x>w*.39 && x<w*(.87-unit((y/h-.85)/.15)*.13));
  return {bg,w,h,stage,seed,sparks:sparks.filter(([,y])=>y<h*.59),glints:openWater,petals};
}

function animate(c,map,t) {
  const {w,h,sparks,glints,petals}=map;
  for(const [x,y,color,phase] of sparks) {
    const power=cos(phase+2*t);
    if(power<.35)continue;
    c.fillStyle=color;c.globalAlpha=power*.8;
    c.fillRect(x,y,1,1);
    if(power>.97) {
      c.globalAlpha=.52;
      c.fillRect(x-1,y,3,1);c.fillRect(x,y-1,1,3);
    }
  }
  for(const [x,y,size,color] of glints) {
    const f=sin(1.9*t+x*y);
    if(f<.24)continue;
    c.fillStyle=color;c.globalAlpha=f*.67;
    c.fillRect(x+round(sin(y+t)*size*.24),y,round(size*f)+1,1);
  }
  for(const [x,y,span,shade] of petals) {
    const cycle=(t*.093+span)%1;
    c.globalAlpha=sin(cycle*Math.PI)*.85;
    c.fillStyle=shade;
    c.fillRect(round(x+sin(t*1.77+span)*3+cycle*h*.085),round(y+cycle*span),2,1);
  }
  const launch=floor(t/8), f=(t-launch*8)/1.28;
  if(f>=1)return;
  const sz=min(w,h);
  const u=((launch*37)%7)/8+.23;
  const v=.039+(launch%3)*.095;
  for(let j=0;j<sz*.135;j++) {
    const dx=f*.36*sz-j;
    const x=round(w*u-dx), y=round(h*v+dx*.47);
    c.fillStyle=j<2?'#fff9df':'#aadaff';
    c.globalAlpha=(1-j/(sz*.135))*sin(f*Math.PI);
    c.fillRect(x,y,1,1);
  }
}

export function createHarbor() {
  let map;
  return function draw(ctx,{x=0,y=0,w,h,t=0,stage=0,reduced=false,seed=0}) {
    if(!(w>0&&h>0))return;
    const scale=max(.05,w/660,h/398,min(w,h)/284,min(1,h/204,w/193));
    const W=max(1,round(w/scale)), H=max(1,round(h/scale));
    // Browser chrome and opening a drawer can resize the box by a few
    // pixels every frame. Reuse the painted terrain until its aspect changes.
    if(!map || abs(map.w-W)>6 || abs(map.h-H)>6 || stage!==map.stage || seed!==map.seed) map=landscape(W,H,stage,seed);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w/map.w,h/map.h);
    ctx.imageSmoothingEnabled=false;
    ctx.beginPath();ctx.rect(0,0,map.w,map.h);ctx.clip();
    ctx.drawImage(map.bg,0,0);
    if(!reduced) animate(ctx,map,t);
    ctx.restore();
  };
}

// The brass cap and the two halves of the copper shell sit on a rotating
// drum. Coordinates here are native sprite pixels about its centre footing.
function observatory(c,x,y,stage) {
  const {dot,box,line,poly}=tools(c);
  const outline='#11132f', amber='#ff985b', peach='#ffcc7b', frost='#ffeaa5';
  c.save(); c.translate(x,y);
  // Projecting library wing with gabled roof and a striped canopy.
  box(-34,-15,39,17,outline);
  box(-33,-14,34,14,'#2d2959');
  box(-33,-12,34,2,'#55417c');
  poly([-38,-14,-29,-22,-12,-22,-3,-14],outline);
  line(-36,-15,-29,-21,'#794a78');
  box(-29,-21,10,1,'#d5788b');
  for(let j=-30;j<-16;j+=4) {
    box(j,-9,3,6,outline);
    box(j,-8,2,4,amber);
    dot(j,-6,peach);
  }
  box(-28,-33,1,12,outline);
  line(-32,-23,-28,-30,outline);
  dot(-28,-34,'#ff6385');
  if(stage>1) {
    line(-32,-32,-24,-32,outline);
    box(-32,-31,1,2,outline);
    box(-24,-31,1,2,outline);
    dot(-32,-33,'#9eeaff');
  }
  // Lit drum, dark side towards the telescope footing.
  box(-18,-26,37,27,outline);
  box(-17,-24,34,25,'#302d62');
  box(-17,-24,5,25,'#211e4d');box(-12,-24,4,25,'#282859');
  box(0,-24,15,25,'#464580');box(11,-24,6,25,'#625080');
  box(16,-24,1,25,'#ed8e98');
  box(-18,-19,36,1,'#201c42');
  for(const u of [-15,-10,-4,4,10,14]) {
    const top=-15;
    const width=abs(u)>11?2:3;
    box(u-1,top,width+2,9,outline);
    box(u,top-1,width,10,outline);
    box(u,top,width,7,amber);box(u,top,width,2,'#b85664');
    box(u,top+4,width,2,peach);
    dot(u,top+4,frost);
    box(u,top+2,width,1,'#62436e');
    box(u-2,top+9,width+3,1,'#b4748c');
    box(u,top+10,width,1,'#543958');
  }
  box(-20,-4,41,5,outline);
  box(-20,-4,40,1,'#76578e');box(5,-4,15,1,'#d28190');
  box(-16,-2,27,2,'#362753');box(10,-2,7,2,'#744975');
  // Curved copper panels with inlaid trim, moonlight and a sliding shutter.
  const r=20,cy=-24;
  for(let v=0;v<=r;v++) {
    const d=round(sqrt(r*r-v*v));
    const q=cy-v;
    box(-d-1,q,2*d+3,1,outline);
    if(!d)continue;
    box(-d,q,2*d+1,1,'#363969');
    box(-d*.84,q,d*1.84,1,'#42558b');
    box(-d*.56,q,d*1.56,1,'#5b78a9');
    box(-d*.17,q,d*1.17,1,'#82a6c5');
    box(d*.39,q,d*.6,1,'#97adb9');
    box(d*.74,q,d*.27,1,'#d3b4bf');
    if(v<6)box(-d,q,d*2,1,'#22245942');
    if(v>14 && v<18)box(-d*.46,q,d,1,'#a5ccde66');
    dot(d,q,'#ffd0a9');
    if(d>5) {
      for(const k of [-.85,-.57,-.16]) {
        dot(d*k,q,'#292452');dot(d*k+1,q,'#b4cbe49c');
      }
      box(d*.2,q,d*.61,1,'#131333');
      dot(d*.79,q,'#51476a');
      dot(d*.16-1,q,'#ffe3bc');
    }
    if(v===1||v===15)box(-d,q,d*2,1,'#17143172');
    if(v===3)box(-d,q,d*2,1,'#f9d2de80');
  }
  box(-5,-45,10,2,outline);
  box(-4,-45,9,1,'#f29785');
  line(0,-45,0,-51,outline);
  dot(0,-52,peach);
  dot(0,-51,frost);
  // A thin gallery wraps around the dome.
  box(-22,-24,45,6,outline);
  box(-21,-23,43,2,'#584775');
  box(2,-23,20,2,'#916188');
  box(-20,-24,41,1,'#e38d83');
  box(-17,-20,36,1,'#846187');
  for(let i=-19;i<21;i+=4) {
    box(i,-24,1,5,outline);
    dot(i+1,-21,amber);
  }
  // Refractor, brass focuser, rings and lens separated in local coordinates.
  const p=(a,b)=>[10+.77*a+.64*b,-33-.64*a+.77*b];
  const band=(a,b,d,color)=>poly([...p(a,-d),...p(b,-d),...p(b,d),...p(a,d)],color);
  const trace=(a,b,d,color)=>line(...p(a,d),...p(b,d),color);
  band(-4,26,5,outline);band(0,25,4,'#30254d');
  band(1,25,2,'#69587b');
  trace(-1,25,-3,'#c88c90');trace(0,27,-1,'#897e9a');
  for(const a of [3,9,22]) {
    const k=a===22?5:3;
    band(a-1,a+k,6,outline);
    band(a,a+k-1,5,'#996077');
    band(a,a+k-1,3,'#e28469');
    trace(a,a+k,-4,peach);
    trace(a,a+k-1,-2,frost);
  }
  band(26,28,5,outline);
  trace(27,27,2,'#569ace');
  line(...p(27,-3),...p(27,1),'#74d8ff');
  line(...p(26,-3),...p(26,-1),'#faecaf');
  if(stage>=3) {
    line(...p(28,0),...p(34,0),'#bdf4ff80');
    dot(...p(32,0),'#c6e8ff');
  }
  c.restore();
}

function pine(c,x,y,n,shade,light,rand) {
  const {box,line,dot}=tools(c);
  box(x,y-n,max(1,n*.03),n,shade);
  for(let i=2;i<n*.92;i++) {
    const width=max(1,floor(i*.215*(.53+.52*rand())));
    const drop=round(width*(.3+rand()*.4));
    for(const side of [-1,1]) {
      line(x,y-n+i,x+side*width,y-n+i+drop,shade);
      if(i>4)line(x,y-n+i+1,x+side*width*.65,y-n+i+drop+1,shade);
    }
    if(rand()<.28)dot(x+width+1,y-n+i+drop,light);
  }
}

function hillside(c,w,h,rand,petals,stage) {
  const {dot,box,line,poly,oval}=tools(c);
  const edge=round(h*.865), rock=round(min(.31*w,.473*h));
  const x=round(rock*.46);
  const dark='#0a1027', mid='#211a47', stone='#433060', sunlit='#8f4b71';
  // Far headland, forest and the staircase down to the water.
  const tip=round(rock*1.22);
  poly([0,edge-18,rock*.7,edge-6,rock,edge+3,tip,edge+16,0,edge+26],mid);
  for(let i=0;i<42;i++) {
    const z=i/42, a=round(rock*.84+z*rock*.36), b=round(edge+2+z*14);
    box(a,b,3,edge+17-b,mid);
    box(a,b,1,1,stone);
    if(i%4===0)line(a,b,a-1,b-1,mid);
  }
  line(rock*.84,edge+19,tip+4,edge+16,'#14163890');
  box(tip-8,edge+17,14,1,mid);box(tip+5,edge+17,4,1,'#ed9caa');
  for(let i=0;i<31;i++) {
    const f=rand();
    pine(c,rock*f,edge+6*f,8+(1-f)*24*rand(),mid,'#764c7c',rand);
  }
  const end=x+27;
  poly([0,edge-4,end-8,edge-3,end+1,edge+3,end+5,edge+18,rock*1.23,h,0,h],dark);
  for(let i=0;i<max(12,rock*.2);i++) {
    const u=rand()*end, height=5+rand()*16;
    poly([u,edge,u+6,edge+2,u-1,edge+height,u-4,edge+height*.5],mid);
    line(u+6,edge+3,u,edge+height,stone);
  }
  const leftStep=end;
  for(let j=0;j<11;j++) {
    const u=leftStep+j*2,v=edge+j;
    box(u,v,3,edge+17-v,mid);box(u,v,3,1,sunlit);dot(u+1,v+1,dark);
  }
  for(let i=0;i<5;i++) {
    const u=end+4*i;
    box(u,edge+i*2-4,1,6,dark);
    dot(u,edge+i*2-5,stage? '#fbb68c':stone);
  }
  line(end,edge-4,end+20,edge+6,dark);
  box(0,edge-2,end+1,4,dark);
  box(0,edge-2,end,1,sunlit);
  if(stage>=2) {
    // A little tracking array grows into the hillside with the neural seed.
    const u=end+8;
    line(u+2,edge,u+2,edge-15,dark);
    poly([u-7,edge-20,u+8,edge-11,u+2,edge-10,u-4,edge-12],dark);
    line(u-7,edge-21,u+8,edge-12,'#d397b0');
    line(u,edge-16,u+3,edge-21,dark);
    dot(u+3,edge-22,'#ffe5aa');
  }
  observatory(c,x,edge-3,stage);
  for(let i=0;i<7;i++) {
    const u=round(rand()*max(9,x-19));
    pine(c,u,edge+6,17+rand()*44,dark,'#57446a',rand);
  }
  // Near terraces. Tiny paths of pink rim light interrupt the silhouettes.
  const shore=round(h*.916);
  poly([0,shore-5,rock*.47,shore+2,rock*.89,shore+7,rock*1.3,h,0,h],dark);
  poly([w,shore-13,w*.857,shore+6,w*.74,h,w,h],dark);
  for(const side of [1,-1]) {
    const span=side===1?min(w*.48,h*.68):min(w*.29,h*.44);
    for(let i=0;i<76;i++) {
      const f=rand();
      const u=side===1?f*span:w-f*span;
      const v=shore+f*(h-shore)+3;
      const r=3+rand()*6;
      oval(u,v,r,r*.83,i%3?mid:stone);
      oval(u+1,v+1,r,r*.85,dark);
      if(i%4===0)box(u,v-r*.83,2,1,sunlit);
    }
  }
  const grove=min(w*.15,h*.25);
  for(let i=0;i<20;i++) {
    const f=rand();
    const base=shore-8+f*19;
    box(w-grove*f-1,base,4,max(1,h-base),dark);
    pine(c,w-grove*f,base,8+rand()*(1-f)*33,dark,stone,rand);
  }
  cherry(c,w,h,rand,petals,stage);
}

function cherry(c,w,h,rand,petals,stage) {
  const {box,line,dot,poly,oval}=tools(c);
  const trunk='#0c0e28', branch='#271640';
  const u=w-7,v=round(h*.826);
  const bright=stage===2?'#8daadd':'#e584a3';
  poly([w,h,w,v-22,u-4,v+3,u-20,v+24,u-17,h],trunk);
  line(u-3,v,u-21,v+26,'#58244e');
  for(let i=0;i<9;i++) {
    const x=round(w-4-rand()*min(w*.14,h*.2)), y=round(v-4-rand()*40+.31*(w-x));
    const knot=x+round((u-x)*.37);
    line(u,v+10,knot,y+7,branch);line(u,v+11,knot+1,y+7,trunk);
    line(knot+1,y+7,x+1,y,trunk);line(knot,y+7,x,y,branch);
    for(let j=0;j<6;j++) {
      const X=x+round(rand()*18)-10,Y=y-round(rand()*10);
      const size=4+rand()*8;
      oval(X,Y,size,size*.61,'#7b345e');
      oval(X+1,Y+1,size,size*.61,'#4d2558');
      oval(X+3,Y+3,size*.9,size*.5,'#261837');
      for(let k=0;k<18;k++) {
        const a=rand()*TAU, b=.6+.45*rand();
        const l=X+size*cos(a)*b,m=Y+size*.65*sin(a)*b;
        box(l,m,1+floor(2*rand()),rand()*2,sin(a)<-.5?(k%3?'#a24677':bright):k%2?branch:'#673064');
        if(k%5===0)dot(l-2,m+1,'#d45281');
      }
    }
    petals.push([x-9,y+.04*h,21.3+i*2.13,bright]);
  }
}
