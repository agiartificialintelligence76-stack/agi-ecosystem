// A rooftop sound system. Static ink is painted once, then only the
// turntable lights, dancers, speaker cones and crowd move with the song.
import * as T from 'three';
import { createFighter } from './fighters.js';
import { REDUCED } from '../kit/env.js';

import { vinyl, speaker, crowd } from './prints.js';

const { sin, cos, min, max } = Math;
const mint = '#42ffec', pink = '#ff2985';

function texture(w, h, draw) {
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  draw(layer.getContext('2d'), w, h);
  const map = new T.CanvasTexture(layer);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function venue(scene) {
  const plane = new T.PlaneGeometry(1,1), cube = new T.BoxGeometry(1,1,1);
  const unlit = options => new T.MeshBasicMaterial(options);
  const prop = (geometry, material, x=0, y=0, z=0, parent=scene) => {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  };
  const box = (material,x,y,z,w,h,d,parent) => {
    const obj = prop(cube,material,x,y,z,parent);
    obj.scale.set(w,h,d);
    return obj;
  };
  const dark = unlit({color:0x170e35}), blue = unlit({color:0x412a75});
  const pulse = unlit({color:mint}), stripe = unlit({color:pink});
  const goldGlow = unlit({color:0xffce26, transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false});
  const beatRingMat = unlit({color:0x36fff1, transparent:true, opacity:.45, blending:T.AdditiveBlending, depthWrite:false});
  box(dark,0,-.69,0,22,.72,14);
  prop(new T.CylinderGeometry(5.48,5.51,.32,96),blue,0,-.17);
  const disc = prop(new T.CircleGeometry(5.48,120),unlit({map:texture(1536,1536,vinyl)}));
  disc.rotation.x = -Math.PI/2;
  // Orient the print upright as seen from +Z.
  for (const [r,w,m] of [[5.45,.035,stripe],[4.94,.025,pulse],[1.48,.018,stripe]]) {
    const light = prop(new T.RingGeometry(r-w,r+w,128),m,0,.008);
    light.rotation.x = -Math.PI/2;
  }
  // Beat-reactive expanding floor glow ring + Encore Overdrive golden aura ring
  const beatRing = prop(new T.RingGeometry(4.65,5.38,96),beatRingMat,0,.014);
  beatRing.rotation.x = -Math.PI/2;
  const encoreRing = prop(new T.RingGeometry(2.1,5.58,96),goldGlow,0,.016);
  encoreRing.rotation.x = -Math.PI/2;
  // Sweeping rooftop stage spotlights
  const beamGeo = new T.ConeGeometry(1.75, 11.5, 24, 1, true);
  beamGeo.translate(0, -5.75, 0);
  const spotMats = [
    unlit({color:0x2ffafa, transparent:true, opacity:.11, side:T.DoubleSide, blending:T.AdditiveBlending, depthWrite:false}),
    unlit({color:0xff2c7c, transparent:true, opacity:.11, side:T.DoubleSide, blending:T.AdditiveBlending, depthWrite:false}),
  ];
  const spots = [-1, 1].map((side, idx) => {
    const beam = prop(beamGeo, spotMats[idx], side * 6.4, 7.6, -4.6);
    beam.rotation.z = side * .46;
    beam.rotation.x = .28;
    return beam;
  });
  const speakers = unlit({ map:texture(384,768,speaker) });
  const towers = [];
  for(const side of [-1,1]) {
    for (let k=0;k<3;k++) {
      const group = new T.Group();
      group.position.set(side*[4.62,6.2,6.52][k],-.32,[-4.7,-4.16,-1.65][k]);
      group.rotation.y = -side * [.42,.44,.95][k];
      scene.add(group);
      const size = [1.48,1.86,1.3][k];
      box(blue,0,size,-.54,size,2*size,1.1,group);
      const front = prop(plane,speakers,0,size,.025,group);
      front.scale.set(size,size*2,1);
      box(stripe,0,size*2.02,-.5,size,.06,1,group);
      towers.push(group);
    }
  }
  const fans = prop(plane,unlit({map:texture(2048,160,crowd),alphaTest:.45}),0,.47,-6.5);
  fans.scale.set(21,1.65,1);
  box(dark,0,-.11,-5.8,22,.86,.38);
  box(stripe,0,.28,-5.51,22,.07,.15);
  box(pulse,0,-.02,-5.51,22,.04,.15);
  const meters = new T.InstancedMesh(cube,pulse,42);
  scene.add(meters);
  const temp = new T.Object3D();
  return (beat, encore = false) => {
    const frac = beat - Math.floor(beat);
    const kick = REDUCED ? 0 : Math.exp(-7*frac);
    fans.position.y = .45 + kick*(encore ? .26 : .19);
    if (encore) {
      pulse.color.setRGB(.95+kick*.05, .74+kick*.22, .12+kick*.26);
      stripe.color.setRGB(.96, .14+kick*.28, .44+kick*.25);
    } else {
      pulse.color.setRGB(.06+kick*.4,.52+kick*.48,.68+kick*.32);
      stripe.color.setRGB(.72+kick*.28,.02+kick*.17,.18+kick*.19);
    }
    const ringScale = REDUCED ? 1 : .76 + frac*.32;
    beatRing.scale.set(ringScale, ringScale, 1);
    beatRingMat.opacity = REDUCED ? .16 : (1 - frac) * (encore ? .52 : .34);
    beatRingMat.color.setHex(encore ? 0xffce26 : 0x36fff1);
    goldGlow.opacity = encore ? .22 + kick * .28 : 0;
    encoreRing.rotation.z = REDUCED ? 0 : beat * .45;
    spots.forEach((beam, idx) => {
      const side = idx ? 1 : -1;
      const sweep = REDUCED ? 0 : sin(beat * .65 + idx * 1.9) * .28;
      beam.rotation.z = side * .44 + sweep;
      beam.rotation.x = .26 + (REDUCED ? 0 : cos(beat * .48 + idx) * .12);
      spotMats[idx].opacity = (encore ? .17 : .09) + kick * .07;
      spotMats[idx].color.setHex(encore ? (idx ? 0xffce26 : 0xff2c7c) : (idx ? 0xff2c7c : 0x2ffafa));
    });
    towers.forEach(group=>{group.scale.y=1+kick*(encore ? .04 : .023);});
    const t = REDUCED ? 0 : beat;
    for (let i=0;i<42;i++) {
      const h = .08 + .14*(1+sin(t*4+i*.48)*cos(i*11-t*3)) + kick*(encore ? .46 : .33);
      temp.position.set((i-20.5)*.177,.3+h*.5,-5.75);
      temp.scale.set(.12,h,.065); temp.updateMatrix();
      meters.setMatrixAt(i,temp.matrix);
    }
    meters.instanceMatrix.needsUpdate = true;
  };
}

export function createStage(canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha:true, antialias:true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(43,1,.1,60);
  const lightShow = venue(scene);
  const v = new T.Vector3(), aim = new T.Vector3(0,.83,0);
  const actors = new Map(), spare = [];
  const shadow = new T.MeshBasicMaterial({ color:0x09031b, transparent:true, opacity:.62, depthWrite:false });
  const circle = new T.CircleGeometry(1,24);
  let w=0, h=0, zoom=0, shake=0;
  function acquire(kind) {
    const index = spare.findIndex(f => f.kind===kind);
    if(index!==-1) return spare.splice(index,1)[0];
    const model = createFighter(kind);
    const ground = new T.Mesh(circle,shadow);
    ground.rotation.x = -Math.PI/2;
    const scale = kind==='boss' ? .95 : kind==='heavy' ? .77 : .58;
    ground.scale.set(scale,scale*.72,1);
    return {kind,model,ground};
  }
  function animate(f,beat) {
    if(!actors.has(f.id)) {
      const slot = acquire(f.kind);
      actors.set(f.id,slot);
      scene.add(slot.model.root,slot.ground);
    }
    const { model,ground } = actors.get(f.id);
    const p = min(1,max(0,(beat-f.since)/f.duration));
    const scale = f.action==='ko' && f.kind!=='hero' ? min(1, (1-p)*4) : 1;
    model.root.scale.setScalar(scale);
    model.root.position.set(f.x,.018,f.z);
    model.root.rotation.y = f.angle;
    ground.position.set(f.x,.024,f.z);
    ground.visible = scale>.3;
    model.pose(f.action,p,beat,f.kind==='hero' ? Math.round(f.since) : f.id);
  }
  function frame(state,beat,dt) {
    if(w!==canvas.clientWidth || h!==canvas.clientHeight) {
      w=canvas.clientWidth; h=canvas.clientHeight;
      renderer.setPixelRatio(min(devicePixelRatio,1.7,1720/max(w,h)));
      renderer.setSize(w,h,false);
      camera.aspect = w/h;
    }
    const aspect = camera.aspect, tall = aspect<.9;
    const follow = tall ? .77 : .51;
    const ease = 1 - Math.exp(-max(dt,.001)*7);
    aim.x += (state.hero.x*follow-aim.x)*ease;
    aim.z += (state.hero.z*follow-aim.z)*ease;
    // At the lip of the stage, keep the whole dancer in frame.
    const swell = REDUCED ? 0 : sin(beat*.34)*.18;
    const tilt = REDUCED ? 0 : sin(beat*.23)*.46;
    camera.fov = (tall ? min(69,44 + (.9-aspect)*50) : 42) - zoom;
    camera.position.set(aim.x+tilt+shake*sin(beat*93), (tall ? 8.8 : 6.2)+swell+shake*cos(beat*79), aim.z+(tall ? 12.5 : 10.5));
    camera.lookAt(aim.x,tall ? .35 : .95,aim.z);
    camera.updateProjectionMatrix();
    zoom *= Math.exp(-dt*8);
    shake *= Math.exp(-dt*15);
    const encore = state.overdriveUntil > 0 && state.beat < state.overdriveUntil;
    lightShow(beat, encore);
    for(const [id,actor] of actors) {
      if (actor.kind==='hero' || state.enemies.some(e=>e.id===id && e.kind===actor.kind)) continue;
      scene.remove(actor.model.root, actor.ground);
      actors.delete(id);
      spare.push(actor);
    }
    animate(state.hero,beat);
    for (const e of state.enemies) animate(e,beat);
    renderer.render(scene,camera);
  }
  return {
    frame,
    reset() { aim.set(0,.83,0); zoom=shake=0; },
    impact(power) {
      if(REDUCED) return;
      zoom = max(zoom,power*1.5);
      shake = max(shake,power*.074);
    },
    project(x,y,z) {
      v.set(x,y,z).project(camera);
      return { x:(v.x+1)*w*.5, y:(1-v.y)*h*.5 };
    },
  };
}
