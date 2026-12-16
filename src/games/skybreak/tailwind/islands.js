// The four islands are built in local coordinates and painted directly into
// two vertex buffers. Only the mill's arms need a separate transform.
import * as THREE from 'three';

const TAU = 2 * Math.PI;
const { sin, cos, sqrt, PI } = Math;
const wall = 0xfff2da, plaster = 0xfffbec, ochre = 0xf6b85b, gold = 0xffc333;
const blue = 0x238ac9, ink = 0x273651, wood = 0x734244, shadow = 0x516078;
const roof = 0xdc4430, tile = 0xff7541, deep = 0x983344, grass = 0xaacd41;
const colors = new Map();

function batch() {
  const position = [], rgb = [];
  function face(color, a, b, c, brightness = 1) {
    let tint = colors.get(color);
    if (!tint) { tint = new THREE.Color(color); colors.set(color, tint); }
    const r = tint.r * brightness, g = tint.g * brightness, bl = tint.b * brightness;
    position.push(...a, ...b, ...c);
    rgb.push(r,g,bl, r,g,bl, r,g,bl);
  }
  function quad(color, a,b,c,d, shade = 1) {
    face(color, a,b,c,shade);
    face(color, a,c,d,shade);
  }
  function panel(color, x,y,z, w,h,d) {
    const l=x-w/2, r=x+w/2, a=z-d/2, b=z+d/2, t=y+h;
    quad(color, [l,y,b],[r,y,b],[r,t,b],[l,t,b]);
    quad(color, [r,y,a],[l,y,a],[l,t,a],[r,t,a]);
    quad(color, [l,y,a],[l,y,b],[l,t,b],[l,t,a]);
    quad(color, [r,y,b],[r,y,a],[r,t,a],[r,t,b]);
    quad(color, [l,t,b],[r,t,b],[r,t,a],[l,t,a]);
    quad(color, [r,y,b],[l,y,b],[l,y,a],[r,y,a],.72);
  }
  function mesh(name) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
      vertexColors:true, side:THREE.DoubleSide
    }));
    m.name=name;
    return m;
  }
  // A nested batch is useful for details that pivot around a local axis.
  function place(target,rotation,x,y,z) {
    const v=new THREE.Vector3();
    for(let i=0;i<position.length;i+=3) {
      v.fromArray(position,i).applyQuaternion(rotation);
      target.vertex(v.x+x,v.y+y,v.z+z,rgb[i],rgb[i+1],rgb[i+2]);
    }
  }
  function vertex(x,y,z,r,g,b) {
    position.push(x,y,z);
    rgb.push(r,g,b);
  }
  return {face,quad,panel,mesh,place,vertex};
}

// Revolve a stack of hand-selected profiles. Segments have flat lighting
// so even objects only a few pixels wide catch a streak of sunlight.
function lathe(p,x,y,z,n,profile,phase=0) {
  let last, lastRadius;
  for (const [h,r,tint,dx=0,dz=0] of profile) {
    const ring=[];
    for (let i=0;i<n;i++) {
      const a=i*TAU/n+phase;
      ring.push([x+dx+r*cos(a),y+h,z+dz+r*sin(a)]);
    }
    if (last) {
      for (let i=0;i<n;i++) {
        const j=(i+1)%n;
        if (lastRadius) p.face(tint,last[j],last[i],ring[i]);
        if (r) p.face(tint,ring[i],ring[j],last[j]);
      }
    }
    last=ring;
    lastRadius=r;
  }
}

function rope(p,a,b,r,c) {
  const dx=b[0]-a[0], dz=b[2]-a[2], len=Math.hypot(dx,dz);
  const u = len ? r*dz/len : r, v = len ? -r*dx/len : 0;
  p.quad(c,[a[0]+u,a[1],a[2]+v],[a[0]-u,a[1],a[2]-v],
    [b[0]-u,b[1],b[2]-v],[b[0]+u,b[1],b[2]+v]);
  p.quad(c,[a[0]-v,a[1]+r,a[2]+u],[a[0]+v,a[1]-r,a[2]-u],
    [b[0]+v,b[1]-r,b[2]-u],[b[0]-v,b[1]+r,b[2]+u]);
}

// The same direction of wind runs through every pennant and tree.
function pennant(p,x,y,z,h,c) {
  rope(p,[x,y,z],[x,y+h,z],.037,wood);
  const a=y+h-.09;
  p.quad(c,[x,a,z],[x+.74,a+.05,z-.12],[x+.72,a-.48,z-.11],[x,a-.62,z]);
  p.face(c,[x+.74,a+.05,z-.12],[x+1.68,a-.26,z+.09],[x+.72,a-.48,z-.11],.77);
  p.quad(plaster,[x+.21,a+.016,z-.026],[x+.33,a+.022,z-.05],
    [x+.33,a-.53,z-.048],[x+.21,a-.57,z-.02]);
}

function bunting(p,a,b,n) {
  const point=f=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-.47*sin(PI*f),a[2]+(b[2]-a[2])*f];
  const palette=[tile,plaster,gold,blue,plaster];
  for(let i=0;i<n;i++) {
    const q=point((i+.5)/n);
    q[1]-=.39;
    q[0]+=.16;
    rope(p,point(i/n),point((i+1)/n),.018,ink);
    p.face(palette[i%palette.length],point((i+.08)/n),point((i+.92)/n),q);
  }
}

// Painted contact shadows work on floating islands without a shadow pass.
function shade(p,x,y,z,rx,rz) {
  const at=(i,f)=>[x+rx*f*cos(i*TAU/8),y+.006+f*.002,z+rz*f*sin(i*TAU/8)];
  for(let i=0;i<8;i++) {
    p.face(0x678638,at(i,.74),at(i+1,.74),[x,y+.005,z]);
    p.quad(0x91ad39,at(i,.74),at(i,1),at(i+1,1),at(i+1,.74));
  }
}

function cypress(p,x,y,z,h) {
  const r=.128*h;
  shade(p,x+.16*r,y,z,r*.94,r*.72);
  lathe(p,x,y,z,6,[[0,.14*r],[.23*h,.14*r,wood],[.14*h,.6*r,0x104354],
    [.37*h,r,0x0f6056],[.69*h,.63*r,0x18845a,.21*r],[h,0,0x52a93f,.85*r]]);
}

function bushes(p,x,y,z,r,color) {
  lathe(p,x,y,z,6,[[-.2*r,r],[.39*r,.88*r,0x43893d],[.88*r,.33*r,color,.14*r],
    [.97*r,0,color,.11*r]],x);
}

// Each spire narrows to its own hanging tip. Offset rings break up the
// strata and tilt the exposed polygon faces toward the sky.
function crag(p,rand,x,top,z,rx,rz,cap=grass,base=-4,n=13) {
  const angles=Array.from({length:n},(_,i)=>TAU*(i+rand()*.33)/n);
  const radial=angles.map(()=>.92+rand()*.15);
  const noise=angles.map(()=>rand()*2-1);
  const height=top-base;
  const layers=[
    [0,0,0,0x163c55], [.18,.42,.08,0x1b4e61], [.32,.62,.06,0x2f6170],
    [.37,.67,.04,0x75a9a4], [.56,.83,.08,0x558f9c], [.59,.9,.08,0xc0b196],
    [.68,.85,.08,0x8c9ca5], [.86,.94,.03,0xb6a999], [.9,1.01,.026,0xf3d8ad],
    [.96,.97,.016,0xd2c2ac], [.984,1,.006,0x899745], [1,.971,0,cap],
  ];
  let prev;
  for (const [level,width,rough,color] of layers) {
    const ring=angles.map((a,i)=>{
      const r=radial[i]*width*(1+(level<.98?(rand()-.5)*.13:0));
      return [x+rx*(cos(a)*r+.12*(1-level)),base+height*(level+noise[i]*rough),z+rz*r*sin(a)];
    });
    if (prev) {
      for (let i=0;i<n;i++) {
        const j=(i+1)%n, shade=.79+rand()*.29;
        if (level>.18) p.face(color,prev[j],prev[i],ring[i],shade);
        p.face(color,ring[i],ring[j],prev[j],shade*(.86+rand()*.22));
      }
    }
    prev=ring;
  }
  for(let i=0;i<n;i++) p.face(cap,prev[i], [x,top,z],prev[(i+1)%n],.96+rand()*.05);

  // Broken chalk seams and trailing plants follow the edge of the cap.
  for(let i=0;i<n;i++) {
    const v=prev[i], j=prev[(i+1)%n];
    // Buttresses peel away from the soft limestone. Each follows the same
    // local stratum, even where cliffs meet on different terraces.
    if (i%4===0 && rx>2.7) {
      const px=(v[0]*.68+j[0]*.32-x)*.91, pz=(v[2]*.68+j[2]*.32-z)*.91;
      const w=(.299+.085*sin(3*i+z))*Math.min(rx,rz), tip=.59+.24*(.5+.5*cos(i*7+x));
      lathe(p,x,base,z,5,[
        [.082*height,.1*w,0,.2*px,.2*pz],
        [.29*height,.88*w,0x1f5365,.59*px,.59*pz],
        [.39*height,1.09*w,0x32727b,.77*px,.77*pz],
        [.51*height,1.19*w,0x538694,.86*px,.91*pz],
        [(tip-.053)*height,.99*w,0x9da2a6,.89*px,.91*pz],
        [tip*height,.84*w,0xd6c2a6,.97*px,.92*pz],
        [(tip+.018)*height,.85*w,i%8?0x8aa13d:0xeecea8,.97*px,.92*pz],
        [(tip+.025)*height,0,i%8?0x93ab36:0xffe6b9,.93*px,.88*pz],
      ],angles[i]);
    }
    const a=[v[0],top+.002,v[2]], b=[j[0],top+.002,j[2]];
    const q=rand()*.35+.62;
    p.face(0xd1da58,a,b,[x+(a[0]-x)*q,top+.004,z+(a[2]-z)*q]);
    if (rand()>.67) continue;
    for(let k=0;k<3;k++) {
      const u=rand()*.72;
      const at=(s,level)=>[x+((1-s)*a[0]+s*b[0]-x)*1.06,top+level,z+((1-s)*a[2]+s*b[2]-z)*1.06];
      p.face(k===0?0x477e39:0x6da434,at(u,.034),at(u+.21,.034),at(u+.1,-height*(.025+rand()*.105)));
    }
  }
}

// A flat strip of sun-bleached stone.
function path(p,y,points,w,c=0xecd090) {
  for(let i=1;i<points.length;i++) {
    const [x,z]=points[i-1], [a,b]=points[i];
    const len=Math.hypot(x-a,z-b), u=(b-z)*w/len, v=(x-a)*w/len;
    p.quad(c,[x-u,y,z-v],[x+u,y,z+v],[a+u,y,b+v],[a-u,y,b-v]);
  }
}

// Draw a painted opening tangent to a wall. The cill and open shutters
// are wide enough to read while passing the island at full speed.
function arch(p,x,y,z,w,h,yaw,c,shutters=false) {
  const at=(u,v)=>[x+cos(yaw)*u,y+v,z-sin(yaw)*u];
  const r=w/2, top=h-r;
  p.quad(c,at(-r,0),at(r,0),at(r,top),at(-r,top));
  for(let i=0;i<5;i++) {
    const a=i*PI/5, b=(i+1)*PI/5;
    p.face(c,at(0,top),at(cos(a)*r,top+sin(a)*r),at(cos(b)*r,top+sin(b)*r));
  }
  if (shutters) {
    p.quad(blue,at(-r,0),at(-r*1.78,0),at(-r*1.78,top),at(-r,top));
    p.quad(blue,at(r,0),at(r*1.78,0),at(r*1.78,top),at(r,top));
    p.quad(shadow,at(-r*1.35,-.08),at(r*1.35,-.08),at(r*1.35,0),at(-r*1.35,0));
  }
}

// Vines are built around the bend in a wall. Their sun-facing crowns
// carry the pink bracts, leaving a dark strip of leaves at the base.
function vine(p,x,y,z,r) {
  lathe(p,x,y,z,6,[[-4.1*r,.17*r],[-2.2*r,.78*r,0x428839],[-r,.99*r,0x74a735],[0,.54*r,0x568619]]);
  for(let i=0;i<9;i++) {
    const a=i*2.4+x, w=r*(1-i*.055), u=x+r*.64*sin(a), v=z+r*.64*cos(a);
    const b=y-r*i*.4;
    lathe(p,u,b,v,5,[[-.62*w,0],[.06*w,.83*w,0x497f24],[.41*w,.82*w,i%3===2?0x77ae38:0xd9255b],
      [.8*w,0,i%3===2?0x9bca35:0xff668c,.17*w]],a);
  }
}

function house(p,x,y,z,w,d,floors,angle=0,c=wall) {
  const a=w/2,b=d/2,h=floors*1.27+.12;
  shade(p,x+.16,y,z,a*1.36,b*1.26);
  const at=(u,v,l)=>[x+cos(angle)*u+sin(angle)*l,y+v,z-sin(angle)*u+cos(angle)*l];
  for(const s of [-1,1]) {
    const front=(u,v)=>at(s*u,v,s*b);
    const side=(u,v)=>at(s*a,v,-s*u);
    for(const [point,span] of [[front,a],[side,b]]) {
      p.quad(c,point(-span,.15),point(span,.15),point(span,h-.21),point(-span,h-.21));
      p.quad(c,point(-span,0),point(span,0),point(span,.15),point(-span,.15),.71);
      p.quad(c,point(-span,h-.21),point(span,h-.21),point(span,h),point(-span,h),.68);
      p.quad(shadow,point(-span,-.08),point(span,-.08),point(span,0),point(-span,0));
    }
    p.face(c,side(-b,h),side(b,h),side(0,h+.56));
    const awning=(u,v,offset)=>at(u,h+v,s*(b+.14)*offset);
    p.quad(deep,awning(-a-.14,.52,0),awning(a+.14,.52,0),awning(a+.14,-.14,1),awning(-a-.14,-.14,1));
    for (let j=0;j<4;j++) {
      const atTile=(i,u)=>awning(u*(a+.14),.63-i*.16875,i/4);
      p.quad(roof,atTile(j,-1),atTile(j,1),atTile(j+1,1),atTile(j+1,-1),1.14-j*.075);
    }
    p.quad(deep,awning(-a-.14,-.14,1),awning(a+.14,-.14,1),awning(a+.14,-.045,1),awning(-a-.14,-.045,1));
    for (const j of [-1,1]) {
      const u=(a+.14)*j;
      p.quad(tile,awning(u,.52,0),awning(u,.63,0),awning(u,-.045,1),awning(u,-.14,1));
    }
    for (let i=0;i<floors;i++) {
      const door=s===1 && i===0;
      if(door) {
        arch(p,...at(-a*.34,0,b+.024),.63,1.09,angle,ink);
        arch(p,...at(-a*.34,0,b+.043),.49,.95,angle,blue);
        const atDoor=(u,v,l)=>at(-a*.34+u,v,b+l);
        p.quad(ochre,atDoor(-.36,.035,.01),atDoor(.36,.035,.01),atDoor(.4,.035,.36),atDoor(-.4,.035,.36));
      }
      else arch(p,...at(-s*a*.4,i*1.27+.35,s*(b+.025)),.31,.56,angle,ink,true);
      arch(p,...at(s*a*.4,i*1.27+.35,s*(b+.025)),.31,.56,angle,ink,true);
      arch(p,...at(s*(a+.025),i*1.27+.35,0),.38,.58,angle+PI/2,ink,true);
    }
  }
  if (floors>1 || w>2.4) vine(p,...at(a-.09,h-.41,b-.08),.29);
  rope(p,at(-a-.17,h+.66,0),at(a+.17,h+.66,0),.042,tile);
  const [u,v,l]=at(a*.61,h+.22,-.15);
  p.panel(c,u,v,l,.31,.78,.31);
  p.panel(deep,u,v+.78,l,.43,.13,.43);
}

function stairs(p,x,y,z,width,rise,depth,n,end) {
  for(let i=0;i<n;i++) {
    const level=y+rise*(i+1)/n, v=z-depth*(i+.5)/n;
    p.panel(i%2?wall:0xf4d69c,x,y,v,width,level-y,depth/n);
  }
  // Project a landing across the irregular rim instead of letting the
  // stairs disappear into the middle of the neighbouring cliff.
  const run=z-depth-end;
  p.panel(0xd8ba87,x,y,end+run/2,width,rise-.18,run);
  p.panel(wall,x,y+rise-.18,end+run/2,width+.1,.19,run);
  for (const s of [-1,1]) {
    const u=x+s*width*.52;
    p.panel(ochre,u,y+rise+.01,end+run/2,.136,.22,run);
    rope(p,[u,y+rise+.26,z-depth],[u,y+.26,z],.1,ochre);
    for (const f of [0,1]) p.panel(wall,u,y+f*rise,z-depth*f,.21,.42,.21);
  }
}

function viaduct(p,x1,x2,y,z,width,n) {
  const span=(x2-x1)/n, r=span*.395, top=y-.58;
  p.panel(ochre,(x1+x2)/2,y-.32,z,x2-x1,.32,width);
  p.panel(wall,(x1+x2)/2,y-.057,z,x2-x1,.064,width+.08);
  for(const s of [-1,1]) {
    p.panel(wall,(x1+x2)/2,y,z+s*(width*.5-.1),x2-x1,.25,.2);
    p.panel(deep,(x1+x2)/2,y+.25,z+s*(width*.5-.1),x2-x1,.085,.22);
    for(let i=0;i<=n*2;i++) {
      const x=x1+i*span*.5;
      p.panel(plaster,x,y,z+s*(width*.5-.1),.31,.44,.31);
      p.panel(ochre,x,y+.44,z+s*(width*.5-.1),.36,.12,.36);
    }
    vine(p,x1+span,y+.22,z+s*width*.44,.347);
  }
  for(let i=0;i<=n;i++) {
    const x=x1+i*span;
    // Only the centre pier stands free. Its stonework ends on a basalt
    // keel so the viaduct also reads correctly when flying beneath it.
    if(i>0 && i<n) {
      lathe(p,x,y,z,7,[[-10.46,0,ink,.29],[-8.72,.77,0x1b4e61,.19],[-6.98,1.06,0x376677,-.12],
        [-6.23,1.13,0x4c7587],[-5.22,.91,0x7d99a5],[-4.85,.83,0xc6b29e],[-4.78,0,0x9eab4d]]);
    }
    lathe(p,x,y,z,6,[[-5,.71],[-3.21,.56,shadow],[-2.75,.44,0xaeb5ad],[-1.41,.45,wall]]);
    p.panel(wall,x,top-r-1.1,z,span-2*r,1.1+r+.22,width);
    p.panel(ochre,x,top-r-.14,z,span-2*r+.14,.18,width+.12);
    if(i===n) continue;
    const point=(j,s,t)=>[x+span/2-r*cos(PI*j/10),t?top+.26:top-r+r*sin(PI*j/10),z+s*width*.5];
    for(let j=0;j<10;j++) {
      for (const s of [-1,1]) {
        p.quad(j%2?plaster:wall,point(j,s),point(j+1,s),point(j+1,s,true),point(j,s,true));
      }
      p.quad(0x95807d,point(j,-1),point(j,1),point(j+1,1),point(j+1,-1));
    }
  }
}

function windows(p,x,y,z,r,n,w,h) {
  for(let i=0;i<n;i++) {
    const a=i*TAU/n;
    arch(p,x+sin(a)*r,y,z+cos(a)*r,w,h,a,ink);
  }
}

function rail(p,x,y,z,r,n) {
  const at=(i,h)=>[x+r*sin(i*TAU/n),y+h,z+r*cos(i*TAU/n)];
  for(let i=0;i<n;i++) {
    rope(p,at(i,0),at(i,.55),.03,ink);
    rope(p,at(i,.54),at(i+1,.54),.033,ink);
  }
}

// White canvas with two reef bands, dark spars and a lacquered boss.
function sails() {
  const p=batch();
  for(let i=0;i<6;i++) {
    const a=i*TAU/6;
    const at=(u,v,z=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),z];
    const cloth=(r,s)=>at(r,-(.17+.31*(r-.94))*s+.069,.082+.012*(r-1)*s);
    for (const [from,to,c] of [[.94,1.8,plaster],[1.8,1.85,ochre],[1.85,2.6,plaster],[2.6,2.65,ochre],
      [2.65,3.4,plaster],[3.4,3.45,ochre],[3.45,3.86,plaster],[3.86,4.1,roof],[4.1,4.28,plaster],[4.28,4.41,roof]]) {
      p.quad(c,cloth(from,0),cloth(to,0),cloth(to,1),cloth(from,1));
    }
    rope(p,at(.14,0,.025),cloth(4.41,1),.026,deep);
    p.quad(wood,at(.05,-.05,.093),at(4.56,-.05,.093),at(4.56,.09,.093),at(.05,.09,.093));
    p.face(deep,at(0,0,.32),at(.38,0,.18),at(.19,.33,.18));
    p.quad(gold,at(.38,0,.18),at(.19,.33,.18),at(.19,.33,-.13),at(.38,0,-.13));
  }
  return p.mesh('Reefed sails');
}

function windmill(p,x,y,z) {
  shade(p,x+.26,y,z,2.62,2.16);
  lathe(p,x,y,z,14,[[0,1.84],[.45,1.8,shadow],[.54,1.83,plaster],[.75,1.8,ochre],
    [3.44,1.57,plaster],[3.45,1.85,wood],[3.61,1.83,deep],[3.62,1.53,ochre],
    [5.93,1.34,wall],[6.09,1.57,deep],[6.31,1.57,roof],[6.96,1,tile],
    [7.83,.32,roof],[8.24,0,blue]]);
  windows(p,x,y+1.75,z,1.74,8,.48,.91);
  windows(p,x,y+4.05,z,1.53,8,.37,.75);
  arch(p,x,y+.03,z+1.83,.93,1.64,0,ink);
  arch(p,x,y+.03,z+1.85,.76,1.54,0,deep);
  p.panel(wall,x,y+.018,z+1.96,1.12,.14,.44);
  vine(p,x+1.38,y+3.02,z+.97,.35);
  rail(p,x,y+3.6,z,1.79,16);
  pennant(p,x,y+7.92,z,1.84,roof);
}

function lighthouse(p,x,y,z) {
  shade(p,x+.26,y,z,2.36,2.1);
  lathe(p,x,y,z,16,[[0,1.8],[1.45,1.58,shadow],[1.61,1.66,wall],[1.83,1.63,ochre],
    [3.47,1.44,plaster],[5.16,1.32,roof],[7.23,1.15,plaster],[8.98,1.06,roof],
    [10,1.01,plaster],[10.32,1.65,ink],[10.54,1.65,roof],[10.6,1.03,wall],
    [10.96,1.03,ink],[11.02,.9,gold],[12.24,.9,0xffec8c],
    [12.38,1.23,ink],[12.54,1.2,roof],[13.21,.28,tile],[13.5,0,gold]]);
  for(let i=0;i<10;i++) {
    const u=x+.93*sin(i*TAU/10),v=z+.93*cos(i*TAU/10);
    rope(p,[u,y+10.83,v],[u,y+12.4,v],.053,ink);
  }
  rail(p,x,y+10.6,z,1.58,18);
  windows(p,x,y+2.13,z,1.6,6,.42,.86);
  windows(p,x,y+5.69,z,1.31,5,.38,.82);
  windows(p,x,y+9.13,z,1.09,6,.3,.63);
  arch(p,x,y,z+1.8,.91,1.54,0,ink);
  arch(p,x,y,z+1.82,.74,1.43,0,deep);
  p.panel(ochre,x,y+.022,z+1.88,1.23,.16,.58);
  pennant(p,x,y+13.28,z,2.1,roof);
}

function belfry(p,x,y,z,h) {
  shade(p,x+.12,y,z,h*.77,h*.81);
  p.panel(wall,x,y,z,h,2.31*h,h);
  p.panel(ochre,x,y+2.31*h,z,h*1.12,h*.12,h*1.12);
  p.panel(blue,x,y+3.32*h,z,h*1.06,h*.14,h*1.06);
  // The bell hangs clear of all four stone arches so the open sky
  // flashes between the pillars when crossing the bridge.
  lathe(p,x,y,z,10,[[2.48*h,.023*h],[2.55*h,.055*h,wood],[2.6*h,.021*h,wood],
    [2.61*h,.23*h,deep],[2.68*h,.23*h,gold],[2.73*h,.18*h,ochre],
    [2.96*h,.127*h,gold],[3.03*h,.092*h,0xffec79],[3.04*h,.03*h,wood],[3.33*h,.03*h,wood]]);
  for(let i=0;i<4;i++) {
    const a=TAU*i/4, sn=sin(a), cs=cos(a);
    const at=(u,v,t=.5)=>[x+(sn*t+cs*u)*h,y+h*v,z+(cs*t-sn*u)*h];
    p.panel(plaster,...at(.392,2.43,.392),h*.216,h*.89,h*.216);
    p.panel(ochre,...at(.392,2.93,.392),h*.261,h*.068,h*.261);
    const archPoint=(j,t=.5,upper=false)=>at(.284*cos(j*PI/8),upper?3.32:2.93+.284*sin(j*PI/8),t);
    for(let j=0;j<8;j++) {
      p.quad(wall,archPoint(j),archPoint(j+1),archPoint(j+1,.5,true),archPoint(j,.5,true));
      p.quad(0xcbb9a5,archPoint(j),archPoint(j,.3),archPoint(j+1,.3),archPoint(j+1));
    }
    arch(p,...at(0,1.5,.514),h*.21,h*.46,a,ink);
    arch(p,...at(0,1.5,.526),h*.14,h*.39,a,blue);
    arch(p,...at(0,.021,.515),h*.28,h*.62,a,blue);
    rope(p,at(-.44,.04,.51),at(-.44,2.31,.51),h*.03,plaster);
    rope(p,at(.44,.04,.51),at(.44,2.31,.51),h*.03,plaster);
  }
  p.panel(ochre,x,y+1.1*h,z,1.04*h,.075*h,1.04*h);
  p.panel(wall,x,y,z,h*1.05,h*.086,h*1.05);
  lathe(p,x,y+3.45*h,z,12,[[0,.56*h],[.23*h,.54*h,0x3f8cd4],
    [.42*h,.45*h,0x458ce1],[.59*h,.27*h,0x60b6ee],[.71*h,0,0x77cdf4]]);
  pennant(p,x,y+4.13*h,z,1.58,roof);
  vine(p,x+.48*h,y+1.02*h,z+.48*h,.385);
}

// Brass refractor in a tiled rooftop observatory. Rotate the tube's own
// coordinate system toward open sky, with a deep recessed front lens.
function observatory(p,x,y,z) {
  shade(p,x,y,z,2.38,2.51);
  lathe(p,x,y,z,16,[[0,1.98],[.43,1.97,ochre],[.54,1.82,shadow],
    [3.6,1.82,plaster],[3.88,1.82,0xe9cfb2],[4.15,2.28,ochre],[4.34,2.29,wall],
    [4.37,1.65,ink],[5.72,1.65,plaster],[5.79,1.98,ink],[6.08,2.01,blue],
    [6.16,2,gold],[6.98,1.86,0x1c6bb2],[7.71,1.49,0x2581c5],
    [8.26,.88,0x4096e1],[8.51,.26,0x6ec9f6],[8.58,.22,gold],[9.17,0,ochre]]);
  windows(p,x,y+1.65,z,1.84,12,.52,1.19);
  windows(p,x,y+4.62,z,1.67,10,.41,.89);
  rail(p,x,y+4.34,z,2.21,20);
  for(let i=0;i<8;i++) {
    const a=i*TAU/8;
    const band=(r,v)=>[x+sin(a)*r,y+v,z+cos(a)*r];
    const strip=[band(2.02,6.15),band(1.88,6.98),band(1.52,7.71),band(.91,8.26),band(.26,8.55)];
    for(let j=1;j<strip.length;j++) rope(p,strip[j-1],strip[j],.046,gold);
  }
  const tube=batch();
  lathe(tube,0,0,0,16,[[0,1.01],[1.83,1.02,ink],[2.01,1.04,ochre],[2.22,1.04,gold],
    [2.25,.73,wood],[3.14,.73,0xb67239],[3.18,.77,ink],[3.42,.75,gold],[3.46,.62,ink],
    [4.21,.69,0xf9b443],[4.25,.87,wood],[4.68,.91,gold],[4.78,.9,0xffe484],[4.79,.71,ink],
    [4.64,.68,ink],[4.69,.47,0x23798d],[4.79,0,0x72fcfc]]);
  tube.face(plaster,[-.38,4.812,.19],[-.14,4.812,.36],[-.19,4.812,.12]);
  const rotation=new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0,1,0),new THREE.Vector3(.74,.58,.36).normalize());
  tube.place(p,rotation,x,y+6.57,z);
  pennant(p,x,y+8.45,z,2.13,roof);
}

function boatyard(p,y) {
  // This boat rides in a timber cradle on the outside of the village.
  // That keeps its hull attached even when the harbour floats aloft.
  const z=6.64;
  for (const x of [-3.71,-2.61,-1.51]) {
    p.panel(wood,x,y-2.54,z+.16,.15,2.8,.15);
    rope(p,[x,y-2.44,z-1.91],[x,y-.26,z+.94],.17,wood);
    p.panel(wall,x,y+.22,z+.16,.19,.15,.19);
  }
  for(let i=0;i<10;i++) p.panel(i%2?ochre:0xc78d56,-3.72+i*.31,y-.17,z+.29,.286,.16,1.52);
  p.panel(wood,-2.31,y-.34,z+1.01,3.24,.22,.15);
  const x=-1.56, v=z+.11;
  for(const s of [-1,1]) {
    const plank=(f,d,k)=>[x+f*1.87,y-.7+f*f*.32+k,v+d*s*(1-f*f)*.6];
    for(let i=0;i<10;i++) {
      const a=i/5-1,b=a+.2;
      p.quad(wood,plank(a,.1,0),plank(b,.1,0),plank(b,.96,.57),plank(a,.96,.57));
      p.quad(blue,plank(a,.96,.57),plank(b,.96,.57),plank(b,1,.81),plank(a,1,.81));
      p.quad(gold,plank(a,1,.81),plank(b,1,.81),plank(b,1,.91),plank(a,1,.91));
      p.quad(wood,plank(a,1,.91),plank(b,1,.91),plank(b,0,.88),plank(a,0,.88));
    }
  }
  pennant(p,x,y+.18,v,3.43,roof);
  for(const s of [-1,1]){
    const tip=s<0?2.93:2.45;
    const at=(i,f)=>[x+s*(.05+f*(1-i/6)*(s<0?1.44:1.66)),
      y+.41+(tip-.41)*(i/6),v+.33*sin(i*PI/6)*f];
    rope(p,[x+s*1.8,y+.56,v],[x,y+3.09,v],.023,wood);
    for(let i=0;i<6;i++) p.quad(i%2?wall:0x19b9d1,at(i,0),at(i,1),at(i+1,1),at(i+1,0));
  }
}

function meadow(p,rand,x,y,z,rx,rz,n) {
  // Patchwork grain and little scarlet poppies.
  for(let i=0;i<n;i++) {
    const a=rand()*TAU, r=sqrt(rand());
    const u=x+rx*r*cos(a), v=z+rz*r*sin(a), h=rand()*.14+.15;
    const tint=i%4===0?0xffeca8:i%4===1?0xffaa16:0xffd930;
    p.face(tint,[u-h,y,v-h*.32],[u+h*.6,y,v+h*.32],[u+h*.88,y+h*1.52,v+.14]);
    p.face(i%3?gold:0xffdc5a,[u,y,v+h],[u+h*.6,y,v-h],[u+h*.88,y+h*1.52,v+.14]);
    if(i%5===0) {
      p.face(i%10?roof:plaster,[u,y+h,v],[u+.21,y+h*.87,v],[u+.15,y+h+.22,v]);
      p.face(i%10?tile:wall,[u+.06,y+h*1.15,v-.18],[u+.18,y+h*1.35,v+.23],[u+.15,y+h+.22,v]);
    }
  }
}

function olive(p,x,y,z,h) {
  const t=h*.66;
  shade(p,x+.11*h,y,z,h*.38,h*.29);
  lathe(p,x,y,z,5,[[0,.11*h],[t,.057*h,wood,.15*h],[h,0,wood,.29*h]]);
  bushes(p,x,y+t-.11*h,z,.42*h,0x77ac2a);
  bushes(p,x+.42*h,y+t-.04*h,z,.4*h,0x7fc33e);
  bushes(p,x+.22*h,y+t+.21*h,z,.33*h,0x91c13b);
}

export function createIsland(kind='mill',seed=1) {
  const root=new THREE.Group();
  root.name='Skybreak / '+kind;
  let state=seed>>>0;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const p=batch();
  const h=6.4+rand()*2, high=h+2.9;
  const grove=(x,y,z,scale,n)=>{
    for(let i=0;i<n;i++) {
      const a=i*2.4, r=i ? .8*rand()+.55 : 0;
      const u=x+r*cos(a),v=z+r*sin(a);
      const size=scale*(.58+.48*rand());
      if (i%3===2) bushes(p,u,y,v,size*.34,0x8caf2c);
      else cypress(p,u,y,v,size);
    }
  };
  const rock=(x,y,z,rx,rz,cap,base,n)=>crag(p,rand,x,y,z,rx,rz,cap,base,n);
  const homes=(y,rows)=>{
    for (const [x,z,w,d,stories,yaw,c] of rows) house(p,x,y,z,w,d,stories,yaw,c);
  };
  let rotor;
  if (kind==='mill') {
    rock(-2.2,high,-1.8,5.46,5.1,grass,-6.4,16);
    rock(.24,h,3.42,5.96,3.54,0xcadb51);
    rock(4.92,h-1.94,-.42,3.17,4.58,grass,-3);
    rock(6.57,h-3.61,3.18,2.47,2.81,grass,-2.9,10);
    rock(-6,h-3.27,4.21,1.89,2.12,grass,-2.7,9);
    windmill(p,-2.2,high,-1.8);
    rotor=sails();
    rotor.rotation.y=-.52+rand()*1.04;
    rotor.position.set(-2.2+sin(rotor.rotation.y)*1.87,high+5.76,-1.8+cos(rotor.rotation.y)*1.87);
    root.add(rotor);
    path(p,high+.014,[[-2.2,-.26],[-2.2,1.1],[.1,1.62]],.37);
    stairs(p,0,h,5.67,1.41,high-h,2.58,10,1.46);
    meadow(p,rand,-4.37,high,.21,1.64,1.24,52);
    grove(-5.2,high,-2.49,3.58,4);
    grove(.6,high,-3.44,4.8,3);
    homes(h,[[2.63,3.86,2.33,1.82,2,-.15],[4.22,3.38,1.83,1.53,1,.24,ochre]]);
    pennant(p,-.16,high,1.48,1.54,gold);
    bunting(p,[-.16,high+1.34,1.48],[3.34,h+3.47,3.92],8);
    olive(p,-3.33,h,3.99,2.65);
    grove(4.93,h-1.94,-2.22,5,4);
    meadow(p,rand,-2.24,h,5.34,1.41,.67,41);
    bushes(p,6.91,h-3.61,3.59,1.3,0x9fc83a);
    grove(-6.04,h-3.27,4.18,2.4,2);
  } else if (kind==='harbor') {
    rock(-5.2,high,-1.16,4.54,5.34,grass,-7,15);
    rock(-4.58,h,3.87,4.59,3.34,0xc1cf57);
    rock(7.11,h,.9,3.09,4.5,grass,-5);
    rock(6.31,h-3.16,-3.26,2.94,3.45,0xbdca50,-4,10);
    rock(-7.18,h-3.55,-5.24,1.49,1.61,grass,-2.7,9);
    viaduct(p,-2.5,6.92,h+.055,2.82,1.41,2);
    boatyard(p,h-.94);
    homes(high,[[-6.48,-.92,2.85,2.68,2,-.25],[-3.63,-2.09,2.1,2.35,3,.4],
      [-4.46,.72,2.22,2,2,.09,0xffbb89],[-6.52,1.76,2.11,1.74,1,-.14]]);
    homes(h,[[-6.63,4.03,2.15,2.03,2,-.31,ochre],[-3.73,4.7,2.42,1.62,1,.17]]);
    belfry(p,7.12,h,.25,1.9);
    grove(5.42,h,.42,3.5,2);
    grove(-6.63,high,-3.27,4.5,3);
    grove(-1.99,high,-1.03,3.32,2);
    olive(p,6.01,h-3.16,-3.12,3.2);
    bushes(p,-7.78,h-3.55,-5.45,.8,0x9ab939);
    pennant(p,-3.82,high+4.3,-2.14,1.84,roof);
    bunting(p,[-3.19,high+3.25,-1.31],[7.12,h+5.05,.01],15);
    path(p,h+.021,[[7.01,2.81],[7.05,.95]],.49);
  } else if (kind==='garden') {
    rock(1.88,high,-2.58,5.73,5.7,0xe9ce43,-6.13,15);
    rock(-4.58,h,-.44,4.67,4.77,grass,-4);
    rock(-.58,h-1.21,3.13,5.73,3.38,0xe7c939);
    rock(4.44,h-3.21,4.21,3.21,3.15,grass,-3);
    rock(-5.21,h-3.42,4.68,2.54,2.62,grass,-2.43,10);
    observatory(p,2.71,high,-3.81);
    homes(high,[[.43,-2.83,2.02,2.71,2,0],[3.64,-1.2,3.74,1.76,1,.12]]);
    grove(5.18,high,-4.76,4.5,4);
    grove(.08,high,-5.88,5.28,2);
    meadow(p,rand,.68,high,.37,2.1,1.17,79);
    stairs(p,-.84,h-1.21,5.99,1.44,high-h+1.21,2.96,14,-.23);
    for(let i=0;i<3;i++) {
      olive(p,-6.63+i*1.71,h,-2.24+rand()*.46,2.79+rand());
      meadow(p,rand,-6.63+i*1.71,h,.34,1.17,1.97,27);
      cypress(p,-2.63,h-1.21,3.01+i,2.65+i*.46);
    }
    meadow(p,rand,1.91,h-1.21,3.92,1.91,1.41,80);
    grove(4.25,h-3.21,4.6,3.21,3);
    olive(p,-5.61,h-3.42,5.35,2.52);
    meadow(p,rand,-5.09,h-3.42,6.39,1.28,.47,19);
    path(p,high+.013,[[-.84,-.23],[.52,-.48],[2.64,-.06]],.26);
  } else {
    rock(.92,high,-.84,5.38,5.45,grass,-6.81,15);
    rock(-4.27,h-1.58,1.91,4.02,4.56,grass,-3.75);
    rock(4.47,h-2.5,3.44,3.92,3.38,0xc4d945,-4);
    rock(4.66,h-3.52,-4.59,2.42,2.71,grass,-3.31,10);
    rock(-7.87,h-3.61,-.92,1.91,2.64,grass,-2.85,9);
    lighthouse(p,.52,high,-1.68);
    homes(high,[[2.68,1.07,2.66,2.16,1,.16]]);
    homes(h-1.58,[[-5.57,2.53,2.3,2.41,2,-.26],[-3.82,3.47,1.89,1.64,1,.24,ochre]]);
    path(p,high+.012,[[.52,.1],[.49,1.81],[2.6,2.47]],.38);
    grove(3.24,high,-3.21,4.3,3);
    cypress(p,4.72,h-3.52,-4.35,2.99);
    cypress(p,5.52,h-3.52,-5.1,3.88);
    bushes(p,-8.05,h-3.61,-1.8,1.2,0xb8d742);
    grove(-1.52,high,-.63,2.85,3);
    grove(-6.18,h-1.58,.32,3.65,3);
    meadow(p,rand,4.63,h-2.5,4.83,2.03,.81,42);
    olive(p,5.23,h-2.5,4.79,2.33);
    pennant(p,-4.04,h-.1,3.59,2.62,gold);
    pennant(p,-.21,high,3.21,1.98,roof);
    bunting(p,[-4.04,h+2.41,3.59],[-.21,high+1.91,3.21],9);
  }
  root.add(p.mesh('Chalk, orchard and plaster'));
  const phase=rand()*TAU;
  function animate(t,reduced=false) {
    if(rotor) rotor.rotation.z=phase+(reduced?0:t*.68);
  }
  animate(0);
  return {root,animate};
}
