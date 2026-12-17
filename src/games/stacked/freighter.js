import * as THREE from 'three';
import { cast } from '../kit/cast.js';
import { REDUCED } from '../kit/env.js';

const foreman = cast('stacked');

// Cantilever carrier with twin turbines, suspended slings and a stencilled chassis.
export function carrier(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const geometry = new THREE.BoxGeometry(1,1,1);
  const paints = new Map();
  function part(color,x,y,z,w,h,d) {
    if (!paints.has(color)) paints.set(color,new THREE.MeshBasicMaterial({color}));
    const mesh = new THREE.Mesh(geometry,paints.get(color));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    group.add(mesh);
    return mesh;
  }
  const coal = 0x211a45, sun = 0xffb610, light = 0xffe572, water = 0x67ffe6;
  part(coal,0,0,0,1.5,.23,.48);
  part(sun,0,.12,0,1.8,.11,.52);
  part(light,0,.195,0,1.8,.05,.52);
  // The pilot's hard hat and two black ears form the crane's silhouette.
  part(coal,0,.35,0,.77,.43,.61);
  part(0xffeee0,0,.29,.31,.36,.15,.025);
  part(0xfa685c,0,.342,.332,.075,.05,.024);
  part(sun,0,.57,0,.87,.125,.76);
  part(light,0,.59,.38,.87,.052,.035);
  part(sun,0,.67,0,.68,.16,.56);
  part(light,0,.746,0,.51,.048,.48);
  const flameMat = new THREE.MeshBasicMaterial({ color: water });
  const flames=[], slings=[], eyes=[], rotors=[];
  for (const s of [-1,1]) {
    part(coal,s*.372,.674,-.08,.13,.28,.22).rotation.z=s*.34;
    part(0xff847a,s*.376,.697,.041,.052,.14,.027).rotation.z=s*.34;
    eyes.push(part(water,s*.195,.416,.317,.083,.115,.033));
    const rotor=part(coal,s*.95,.325,0,.72,.031,.096);
    rotors.push(rotor);
    part(light,s*.95,.327,0,.1,.13,.1);
    part(coal,s*.95,.05,0,.37,.37,.64);
    part(sun,s*.95,.115,0,.42,.24,.7);
    part(light,s*.95,.24,0,.42,.05,.7);
    for (const a of [-1,1]) {
      part(coal,s*.95,.065,a*.29,.43,.09,.1);
      const rope=part(0xffebbc,0,0,0,.025,1,.025);
      slings.push({a,s,rope});
    }
    part(0x04bedf,s*.95,-.13,0,.28,.1,.5);
    const fl = new THREE.Mesh(geometry, flameMat);
    fl.position.set(s*.95,-.25,0); fl.scale.set(.18,.22,.37);
    group.add(fl);
    flames.push(fl);
    for (let k=0;k<3;k++) part(sun,s*(.45+.085*k),-.025,.255,.04,.08,.02).rotation.z=-.42;
  }
  const up = new THREE.Vector3(0,1,0), vector = new THREE.Vector3();
  return {
    hide(){ group.visible = false; },
    fly(rect,y,t,fall,brake,focused=false){
      group.visible = !fall;
      group.position.set(rect.x,y,rect.z);
      for (const {a,s,rope} of slings) {
        vector.set(s*(rect.w*.45-.46),-1.03,a*rect.d*.45);
        rope.position.copy(vector).multiplyScalar(.5);
        rope.position.x+=s*.46;
        rope.scale.y=vector.length();
        rope.quaternion.setFromUnitVectors(up,vector.normalize());
      }
      flameMat.color.setHex(focused ? 0xffe26a : water);
      for (const m of flames) m.scale.y=(focused ? .3 : .21)+.10*Math.sin(t*31);
      for (const eye of eyes) eye.scale.y=brake ? .042 : .115;
      rotors[0].rotation.y=t*19;
      rotors[1].rotation.y=-t*19;
    },
  };
}

export function landing(c,view,run,scene,y,demo) {
  const h=run.crane, m=run.moving, base=run.floors.at(-1);
  if (!m || !h) return;
  const at = { ...m, [run.axis]:base[run.axis]+h.predicted };
  const valid = h.landing;
  const near = Math.abs(h.predicted)<.18;
  const focused = Boolean(run.skyline?.active);
  const color = valid ? (near || focused) ? '#ffdd54' : '#46ffe0' : '#ff4269';
  c.save();
  if (h.fall) c.globalAlpha=.32;
  c.lineJoin='round';
  c.beginPath();
  for (const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
    const p=scene.project(at.x+i*at.w*.5,y,at.z+j*at.d*.5);
    c.lineTo(p.x,p.y);
  }
  c.closePath();
  c.fillStyle=color+'36'; c.fill();
  c.lineWidth=4; c.strokeStyle='#16142b'; c.stroke();
  c.lineWidth=2.5; c.strokeStyle=color; c.stroke();
  c.globalAlpha=1;
  const side=Math.min(98,view.h*.16,view.w*.19);
  const x=view.w/2+side*.43;
  const b=view.h-Math.max(63,view.h*.104);
  c.translate(x,b);
  const extent=Math.min(135,(view.w-side-28)/2);
  // Keep the brake and balance gauges visible during the drop.
  const mood=!valid ? 2 : near || h.brace && h.strain<.54 ? 1 : 0;
  const rise=REDUCED ? 0 : Math.sin(run.age*5)*2;
  foreman.draw(c,mood,-extent-side*.45,36-side*.5+rise,side);
  c.fillStyle='#18142fed'; c.beginPath(); c.roundRect(-extent-6,-18,extent*2+12,55,11); c.fill();
  c.fillStyle=focused ? '#ffe26a' : '#fff1cd'; c.textAlign='center'; c.font="900 13px 'AK Mono', monospace";
  const msg=h.fall ? 'DROPPING' : h.brake ? (h.charge>0?'RELEASE TO DROP':'BRAKE EMPTY') :
    focused ? 'HARMONIC FOCUS · 2x POINTS' :
    run.floors.length<3&&!demo ? 'HOLD TO SLOW  /  TAP TO DROP' : h.brace ? 'LOCK IN THE SKYBRIDGE' : 'BRIDGE IN  '+(5-m.n%5);
  c.fillText(msg,0,0,extent*2-9);
  for (let n=0;n<28;n++) {
    c.fillStyle = n<28*h.charge?'#ffbf38':'#695475';
    c.fillRect(-extent+n*extent/14,24,extent/14-2,4);
  }
  c.fillStyle='#68405d'; c.fillRect(-extent,11,extent*2,5);
  c.fillStyle='#217a85'; c.fillRect(-extent*.43,11,extent*.86,5);
  c.fillStyle='#ffdc5f'; c.fillRect(-extent*.065,11,extent*.13,5);
  c.fillStyle=color; c.fillRect(Math.max(-extent,Math.min(extent,h.predicted*extent/2.8))-3,7,6,13);
  c.restore();
}
