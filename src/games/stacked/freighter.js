import * as THREE from 'three';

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
  part(coal,0,.28,0,.62,.21,.44);
  part(water,0,.3,.23,.38,.09,.03);
  part(0xff5168,0,.437,0,.18,.1,.15);
  const flames=[], slings=[];
  for (const s of [-1,1]) {
    part(coal,s*.95,.05,0,.37,.37,.64);
    part(sun,s*.95,.115,0,.42,.24,.7);
    part(light,s*.95,.24,0,.42,.05,.7);
    for (const a of [-1,1]) {
      part(coal,s*.95,.065,a*.29,.43,.09,.1);
      const rope=part(0xffebbc,0,0,0,.025,1,.025);
      slings.push({a,s,rope});
    }
    part(0x04bedf,s*.95,-.13,0,.28,.1,.5);
    flames.push(part(water,s*.95,-.25,0,.18,.22,.37));
    for (let k=0;k<3;k++) part(sun,s*(.45+.085*k),-.025,.255,.04,.08,.02).rotation.z=-.42;
  }
  const up = new THREE.Vector3(0,1,0), vector = new THREE.Vector3();
  return {
    hide(){ group.visible = false; },
    fly(rect,y,t,fall){
      group.visible = !fall;
      group.position.set(rect.x,y,rect.z);
      for (const {a,s,rope} of slings) {
        vector.set(s*(rect.w*.45-.46),-1.03,a*rect.d*.45);
        rope.position.copy(vector).multiplyScalar(.5);
        rope.position.x+=s*.46;
        rope.scale.y=vector.length();
        rope.quaternion.setFromUnitVectors(up,vector.normalize());
      }
      for (const m of flames) m.scale.y=.21+.10*Math.sin(t*31);
    },
  };
}

export function landing(c,view,run,scene,y,demo) {
  const h=run.crane, m=run.moving, base=run.floors.at(-1);
  if (!m || !h || h.fall) return;
  const at = { ...m, [run.axis]:base[run.axis]+h.predicted };
  const valid = h.landing;
  const near = Math.abs(h.predicted)<.18;
  const color = valid ? near ? '#ffdd54' : '#46ffe0' : '#ff4269';
  c.save();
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
  const x=view.w/2;
  const b=view.h-Math.max(63,view.h*.104);
  c.translate(x,b);
  const extent=Math.min(135,x-28);
  c.fillStyle='#18142fed'; c.beginPath(); c.roundRect(-extent-6,-18,extent*2+12,55,11); c.fill();
  c.fillStyle='#fff1cd'; c.textAlign='center'; c.font="900 13px 'AK Mono', monospace";
  const msg=h.brake ? (h.charge>0?'RELEASE TO DROP':'BRAKE EMPTY') :
    run.floors.length<3&&!demo ? 'HOLD TO SLOW  /  TAP TO DROP' : h.brace ? 'LOCK IN THE SKYBRIDGE' : 'BRIDGE IN  '+(5-m.n%5);
  c.fillText(msg,0,0);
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
