import * as T from 'three';
import { createHatchling } from './flock.js';
import { createDragon } from './dragon.js';
import { createIsland } from './islands.js';
import { createWhale, createAirship } from './voyagers.js';
import { weather } from './weather.js';
import { gates } from './gates.js';
import { lanterns } from './lanterns.js';
import { clamp, mix, LEG, random, STEP } from './rules.js';

const {sin,cos,PI}=Math;
const smooth=t=>t*t*(3-2*t);
const loop=(d,offset,length)=>(d-offset+length-30)%length-length+30;

// Use identical art on the title screen and the course. Travel is relative
// to the rider so even an endless run has a small, bounded world.
function archipelago(scene) {
  const islands=['mill','harbor','garden','beacon','harbor','garden','beacon','mill'].map((kind,i)=>{
    const item=createIsland(kind,907+i*5);
    scene.add(item.root);
    return item;
  });
  const whale=createWhale(),ship=createAirship();
  scene.add(whale.root,ship.root);
  const stages=[
    [-18,-3,-30,1.05], [18,-6,-29,1.12], [-44,4,-84,1.44], [41,4,-80,1.65],
    [-69,10,-153,1.4],[77,-7,-103,1.93],[-95,-6,-130,2.4],[73,3,-148,1.85]
  ];
  const offsets=[22,57,95,134,169,210,247,285];
  return function draw(t,d,title,aspect,reduced){
    const portrait=aspect<.88;
    islands.forEach(({root,animate},i)=>{
      const sign=i%2?1:-1;
      let [x,y,z,scale]=stages[i];
      if(title){
        y=Math.max(y,-2.3*scale);
        x*=clamp(aspect*.72,.5,1.14);
        if(portrait && i<=1) {z-=14;y+=1;scale*=.78;}
        if(i===0 && !portrait) {x-=14;z-=13;}
        if(i===0 && portrait) x-=2;
        if(i===1 && portrait) x+=3;
        if(i>1) x*=1.39;
      } else {
        z=loop(d,offsets[i],302);
        const lap=Math.round((d-z-offsets[i])/302);
        const drift=sin(i*31+lap*7);
        scale=1.03+.31*drift;
        x=sign*(26+6*cos(i*27+lap*46)+.1*Math.abs(z));
        y=(i+lap)%4===0?12+2*drift:-2.3*scale;
        if(y>0) x+=sign*11;
      }
      root.position.set(x,y+(y>0 ? .8*sin(t*.7+i):0),z);
      root.scale.setScalar(scale);
      root.rotation.y=sign*-.57+i*.22;
      animate(t,reduced);
    });
    const sail=(object,x,y,z,yaw,scale)=>{
      const {root,animate}=object;
      root.position.set(x,y,z);root.rotation.y=yaw;
      root.scale.setScalar(scale);animate(t,reduced);
    };
    if(title) {
      sail(ship,portrait?-8:-37+sin(t*.1)*4,portrait?21:28+sin(t*.55),-78,2.24,.57);
      sail(whale,portrait?10:125,portrait?21:25+sin(t*.32),-78,-1.93,.66);
    } else {
      const z=loop(d,146,435),w=loop(d,319,489);
      sail(ship,19+.25*z,26+sin(t*.6),z,-1.94,1);
      sail(whale,-19-.21*w,29+1.8*sin(t*.45),w,2.12,1.52);
    }
  };
}

// The wake is a strip of previous wing positions in world space, enhanced
// into luminous golden/turquoise wind-stream vortex ribbons during Surge & Roll.
function wake(scene,side,rider) {
  const N=30;
  const geometry=new T.PlaneGeometry(1,1,1,N-1);
  const attr=geometry.attributes.position;
  const cloth=new T.MeshBasicMaterial({color:0xfff7cc,transparent:true,opacity:.58,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const strip=new T.Mesh(geometry,cloth);
  strip.frustumCulled=false;scene.add(strip);
  const past=[], tip=new T.Vector3();
  return s=>{
    if(!s || !s.tick || s.tick<past[0]?.tick) past.length=0;
    if (s && s.tick===past[0]?.tick) return;
    strip.visible=!!s;
    if(!s) return;
    rider.wingtip(side,tip);
    past.unshift({x:tip.x,y:tip.y,d:s.d-tip.z,tick:s.tick});
    const boost=s.burst>0, surge=s.surge>0;
    const length=surge ? .48 : boost ? .38 : .24;
    while((s.tick-past.at(-1).tick)*STEP>length || past.length>N) past.pop();
    cloth.color.set(surge ? (side > 0 ? 0xffd63a : 0x58fff2) : boost ? 0xffc830 : 0xfff8cf);
    cloth.opacity=surge ? .95 : boost ? .9 : s.skimming ? .82 : .52;
    for(let i=0;i<N;i++){
      const {x,y,d}=past[Math.min(i,past.length-1)];
      const k = i / Math.max(1, past.length);
      const spiral = (surge || boost) ? Math.sin(s.t * 18 - i * .55) * (.18 * k) : 0;
      const size=Math.max(0,1-k)*(surge ? .24 : boost ? .16 : .065);
      attr.setXYZ(i*2,x-size+spiral,y+size+spiral*.6,s.d-d);
      attr.setXYZ(i*2+1,x+size+spiral,y-size+spiral*.6,s.d-d);
    }
    attr.needsUpdate=true;
  };
}

// Glowing V-formation flock aura chevrons & golden vortex rings trailing the rider & escorts.
function flockAura(scene) {
  const mat = new T.MeshBasicMaterial({
    color: 0xffe25a, transparent: true, opacity: 0, depthWrite: false,
    side: T.DoubleSide, blending: T.AdditiveBlending,
  });
  const rings = Array.from({ length: 4 }, () => {
    const mesh = new T.Mesh(new T.RingGeometry(.72, .96, 32), mat.clone());
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  return (s, t, reduced) => {
    const active = Boolean(s && !reduced && (s.surge > 0 || s.burst > 0 || (s.escorts?.length > 0 && s.combo >= 3)));
    for (let i = 0; i < rings.length; i++) {
      const m = rings[i];
      m.visible = active;
      if (!active) continue;
      const phase = ((t * (s.surge > 0 ? 2.6 : 1.7) + i / rings.length) % 1);
      const radius = (.9 + phase * (s.surge > 0 ? 3.4 : 2.2));
      m.position.set(s.x, s.y, .5 + phase * 5.2);
      m.scale.setScalar(radius);
      m.rotation.z = t * 1.4 + i;
      m.material.color.set(s.surge > 0 ? (i % 2 ? 0x58fff2 : 0xffd842) : 0xffe36e);
      m.material.opacity = (1 - phase) * (s.surge > 0 ? .58 : .32);
    }
  };
}

function sparks(scene) {
  const seed=random(501),pool=[];
  const geo=new T.OctahedronGeometry(1);
  const mat=new T.MeshBasicMaterial();
  const batch=new T.InstancedMesh(geo,mat,128);
  batch.frustumCulled=false; scene.add(batch);
  const obj=new T.Object3D(),color=new T.Color();
  for(let i=0;i<128;i++) pool.push([seed(),seed(),seed()]);
  return function draw(s) {
    batch.visible=!!s;
    if(!s) return;
    let total=0;
    const dot=(x,y,z,size,len,tint)=>{
      obj.position.set(x,y,z);obj.scale.set(size,size,len);
      obj.updateMatrix();
      batch.setMatrixAt(total,obj.matrix);
      batch.setColorAt(total++,color.set(tint));
    };
    const last=s.last;
    const age=last?(s.tick-last.at)*STEP:1;
    for(let i=0;i<128;i++) {
      const [a,b,c]=pool[i];
      const theta=b*PI*2;
      if(i<52) {
        const z=(s.d+44*a)%44-37, r=4+c*12;
        const fast = s.surge > 0 || s.burst > 0;
        dot(s.x+r*cos(theta),s.y+r*sin(theta),z,.015+.018*a,s.surge > 0 ? .88 : fast ? .55 : .09,
          s.surge > 0 ? (i % 2 ? 0x62fff2 : 0xffdf4a) : 0xfffdda);
      } else if(i<96 && last?.points && age<.6){
        const r=(2+age*5)*(.45+c);
        const size=(.16+.05*a)*(1-age/.6);
        dot(last.x+cos(theta)*r,last.y+sin(theta)*r,age*5-2-a*4,size,size*1.92,i%3?0xffe36d:0xfffbee);
      } else if(s.skimming) {
        const f=(a+s.t*2.3)%1,side=i%2?1:-1;
        dot(s.x+side*(.36+2.9*f)*(.7+c),.05+sin(f*PI)*b*1.7,6*f,.06*(1-f),.24,0xe8ffff);
      }
    }
    batch.count=total;
    batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;
  };
}

// A hatchling calls from the gold fork, joins the rider on crossing,
// then peels off toward the islands only when a sanctuary is reached.
function formation(scene) {
  const flock=Array.from({length:6},(_,i)=>createHatchling(i));
  for(const bird of flock) scene.add(bird.root);
  const place=(index,t,reduced,x,y,z,yaw,bank,size)=>{
    const {root,animate}=flock[index];
    root.visible=true;
    root.position.set(x,y,z);
    root.rotation.set(0,yaw,bank,'YXZ');
    root.scale.setScalar(size);
    animate(t,reduced);
  };
  return (s,t,reduced,portrait)=>{
    for(const bird of flock) bird.root.visible=false;
    if(!s) {
      place(1,t,reduced,portrait?-.58 : -.93,12.45+.09*cos(t*2.1),1.36,3.74,.13,portrait ? .73 : .97);
      place(5,t,reduced,portrait ? .52 : .72,12.13+.11*sin(t*2.2),.64,2.38,-.18,portrait ? .66 : .85);
      return;
    }
    if(s.won) {
      // A finish photo with the actual flock that made it back.
      for(let i=0;i<s.home;i++) {
        const side=i%2?-1:1;
        const row=Math.floor(i/2);
        const x=side*[1.29,2.45,2.51][row];
        const y=13.8+[-1.48,1.82,-1.16][row]+.13*cos(t*2+i);
        place(i,t,reduced,x,y,1.25-row*.46,PI+side*.3,side*.12,1.1);
      }
      return;
    }
    const row=s.course[s.index];
    const fork=row?.gold?row:s.course[s.index+1];
    if(fork?.gold && s.escorts.length<6) {
      place(s.gold%6,t,reduced,fork.gold.x,fork.gold.y+.18*sin(t*4),s.d-fork.d,PI,.08*sin(t*3),2);
    }
    const follow=(bird,i,fly)=>{
      const side=i%2===0?-1:1, k=Math.floor(i/2);
      const join=smooth(clamp((s.tick-bird.at)*STEP*1.4,0,1));
      const wing=portrait?1.95 : 2.63;
      const x=s.x+side*((wing+k*.78)*join+fly*12)-s.vx*.05;
      const y=s.y+.29*sin(3*t+i)-.6+k*.76+fly*7;
      const z=join*(portrait?4.08 : 2.88)-fly*27;
      place(bird.color,t,reduced,x,y,z,PI*(1-join)+side*(.28-fly*1.46),s.bank*.53-side*.18,.71+.65*(1-join));
    };
    s.escorts.forEach((bird,i)=>follow(bird,i,0));
    if(!reduced && s.last?.rescued){
      const fly=clamp((s.tick-s.last.at)*STEP/1.15,0,1);
      if(fly<1) s.released.forEach((bird,i)=>follow(bird,i,smooth(fly)));
    }
  };
}

export function createView(canvas,reduced) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const scene=new T.Scene();
  const cam=new T.PerspectiveCamera(52,1,.12,550);
  const paint=weather(scene);
  const lights=lanterns(scene);
  const world=archipelago(scene);
  const drawGates=gates(scene);
  const rider=createDragon();
  const flight=formation(scene);
  const sparksFly=sparks(scene);
  const aura=flockAura(scene);
  const left=wake(scene,-1,rider),right=wake(scene,1,rider);
  scene.add(rider.root);
  let width=0,height=0,ratio=1,quality=1,sample=0,frames=0;
  // Only the 3D buffer scales down on a struggling GPU. Text, controls,
  // steering coordinates and simulation ticks stay at full precision.
  function pace(dt){
    if(dt<=0)return;
    sample+=dt;
    if(++frames<42)return;
    const fps=frames/sample;
    const next=fps<43?Math.max(.68,quality-.16):fps>57?Math.min(1,quality+.08):quality;
    sample=frames=0;
    if(next!==quality) {quality=next;resize();}
  }
  function resize(){
    width=canvas.clientWidth; height=canvas.clientHeight;
    ratio=width/Math.max(1,height);
    const scale=quality*Math.min(devicePixelRatio,1.65,Math.sqrt(2250000/Math.max(1,width*height)));
    renderer.setSize(Math.round(width*scale),Math.round(height*scale),false);
    cam.aspect=ratio;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  return function render(s,time,dt) {
    if(dt)pace(dt);
    const victory=s?.won;
    const t=reduced?0:s&&!victory?s.t:time, d=s?.d||0;
    const portrait=ratio<.88;
    const {root}=rider;
    let phase=0;
    cam.clearViewOffset();
    if(victory) {
      phase=2;
      const small=ratio<=1;
      const distance=small?Math.max(11.3/ratio,14):Math.max(8,21.5/ratio);
      cam.fov=42;
      cam.position.set(0,13.9+.1*distance,distance);
      cam.lookAt(0,13.9,0);
      cam.setViewOffset(width,height,width*(small?0:-.213),height*(small ? (height<710 ? .266 : .21) : 0),width,height);
      root.position.set(0,14+.12*sin(t*2),0);
      root.rotation.set(.05,PI-.12+.055*sin(t),.09*sin(t*1.5),'YXZ');
      rider.animate(t,{idle:true,reduced});
    } else if(!s) {
      cam.fov=42;
      const z=portrait?7.65/ratio:Math.max(7.2,12.4/ratio);
      const sky=portrait ? .294 : .458;
      cam.position.set(0,13.9+z*.076,z);
      cam.lookAt(0,13.9,0);
      cam.setViewOffset(width,height,width*(portrait?0:-.18),height*(.5-sky),width,height);
      root.position.set(0,13.9+.14*sin(t*1.6),0);
      root.rotation.set(.105,2.53+.053*sin(t*.8),.31+.13*sin(t*1.3),'YXZ');
      rider.animate(t,{idle:true,reduced});
    } else {
      for(let leg=1;leg<=2;leg++) phase+=smooth(clamp((d-s.course[leg*LEG-1].d+74)/162,0,1));
      const roll=s.burst?smooth(clamp((3.6-s.burst)/.84,0,1)):0;
      const boost=Math.min(1,s.burst*3,(3.6-s.burst)*5);
      const surgeAmt=s.surge>0 ? Math.min(1, s.surge*2.5, (4.2-s.surge)*4) : 0;
      const bank=s.bank*(reduced ? .48 : 1)+(reduced?0:roll*2*PI);
      root.position.set(s.x,s.y,0);
      root.rotation.set(Math.max(-.175,s.pitch),-s.vx*.009,bank,'YXZ');
      rider.animate(t,{bank:s.bank,pitch:s.pitch,dive:s.dive,boost:Math.max(boost,surgeAmt),hurt:s.hurt/.58,reduced});
      const mobile=clamp((1.19-ratio)*1.25,0,1);
      cam.fov=mix(55,69,mobile)+(reduced?0:boost*5 + surgeAmt*8.5);
      const back=Math.max(9.9+mobile*2.25,6.75/ratio);
      cam.position.set(s.x*(.8+mobile*.1),s.y+back*(.392+mobile*.016)+(8-s.y)*.082,back);
      cam.rotation.set(-.183,0,reduced?0:s.bank*.073);
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const surgeAmt = s && !victory && s.surge > 0 ? Math.min(1, s.surge * 2.5, (4.2 - s.surge) * 4) : 0;
    paint(phase,t,d,cam);
    lights(phase,t,d,surgeAmt);
    world(t,d,!s,ratio,reduced);
    flight(s,t,reduced,portrait);
    const hint=drawGates(victory?null:s,t,cam);
    const moving=reduced||victory?null:s;
    left(moving);right(moving);
    aura(moving,t,reduced);
    sparksFly(moving);
    renderer.render(scene,cam);
    return hint;
  };
}
