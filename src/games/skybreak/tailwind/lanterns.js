import * as T from 'three';
import { random, clamp } from './rules.js';

// A procession along the edges of Lantern Strait. Each lantern has a
// candle, a fluted rice-paper envelope, gilt trim and a small silk tail.
// Billboards share one atlas tile and one draw even from across the bay.
function paperLight() {
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const ctx=tile.getContext('2d');
  const glow=ctx.createRadialGradient(128,128,8,128,128,128);
  glow.addColorStop(0,'#ffffc4');
  glow.addColorStop(.28,'#ffcf33f0');
  glow.addColorStop(.45,'#ff9a2e92');
  glow.addColorStop(.65,'#ff711540');
  glow.addColorStop(1,'#ff4c1600');
  ctx.fillStyle=glow;ctx.fillRect(0,0,256,256);
  ctx.save();
  ctx.translate(128,122);
  const shape=(paint,x,y,w,h)=>{
    ctx.fillStyle=paint;ctx.fillRect(x,y,w,h);
  };
  shape('#f74c27',-2,48,4,20);
  shape('#ffdd53',-4,64,8,6);
  for(let i=-3;i<=3;i++) shape(i%2?'#ff5633':'#ff9d25',i*2,69,2,17+Math.cos(i)*4);
  const silk=ctx.createLinearGradient(0,-56,0,53);
  for(const [p,c] of [[0,'#b01631'],[.24,'#ff6c1f'],[.56,'#ffdc54'],[.8,'#fffcb7'],[1,'#ff6d21']])
    silk.addColorStop(p,c);
  ctx.fillStyle=silk;
  ctx.beginPath();
  ctx.moveTo(-22,49);ctx.bezierCurveTo(-44,18,-48,-52,-25,-55);
  ctx.lineTo(25,-55);ctx.bezierCurveTo(49,-52,43,18,22,49);
  ctx.fill();
  for(let i=-3;i<=3;i++) {
    ctx.strokeStyle='#ff652265';ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.moveTo(i*8,-54);
    ctx.bezierCurveTo(i*14,-48,i*13,25,i*7,49);
    ctx.stroke();
  }
  for(const y of [-55,47]){
    shape('#9b2d37',-24,y,48,6);
    shape('#ffb833',-24,y+1,48,2);
  }
  ctx.rotate(Math.PI/4);
  shape('#df4419',-13,-13,26,26);shape('#ffda35',-10,-10,20,20);
  shape('#fffce7',-6,-6,12,12);
  ctx.restore();
  const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function lanterns(scene) {
  const rng=random(763),n=110;
  const material=new T.MeshBasicMaterial({map:paperLight(),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const lights=new T.InstancedMesh(new T.PlaneGeometry(),material,n);
  lights.frustumCulled=false;
  scene.add(lights);
  const flame=new T.Object3D();
  const rows=Array.from({length:n},(_,i)=>({
    side:i%2?1:-1,x:13+rng()**2*47,y:2+38*rng(),z:202*rng(),size:2+rng()*3.8,phase:rng()*50
  }));
  return (phase,t,d,surge=0)=>{
    lights.visible=phase>1.12 || surge>0;
    if(!lights.visible) return;
    material.opacity=clamp(Math.max((phase-1.12)*1.4, surge*.75),0,1);
    let count=0;
    for(const r of rows){
      const a=t*.74+r.phase;
      const z=(r.z+d)%202-190;
      const twinkle = .86 + .24 * Math.sin(t * 5.2 + r.phase * 3);
      const size=clamp((z+190)/40,0,1)*r.size*twinkle*(1+surge*.28);
      flame.position.set(r.side*(r.x+2*Math.sin(a*.53)),r.y+Math.cos(a)*1.95,z);
      flame.rotation.z=.17*Math.sin(a);
      flame.scale.setScalar(size);flame.updateMatrix();
      lights.setMatrixAt(count++,flame.matrix);
    }
    lights.instanceMatrix.needsUpdate=true;
  };
}
