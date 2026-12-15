import * as pc from 'playcanvas';
import { FLIGHT_SECONDS, GATE_RADIUS } from './flight.js';

// Build the feathers as faceted kites with a raised spine. Each pair shares
// two meshes, even on the distant flock. Only two sky gates are ever drawn.
function featherMesh(renderer, blades) {
  const positions = [], indices = [];
  for (const [x,y,z,dx,dy,dz,rise] of blades) {
    const base = positions.length / 3;
    positions.push(x,y,z, x+dx*.48,y+dy*.48+rise,z+dz*.48,
      x+dx,y+dy,z+dz, x+dx*.48,y+dy*.48-rise,z+dz*.48,
      x+dx*.48,y+dy*.48,z+dz*.48+rise*.63, x+dx*.48,y+dy*.48,z+dz*.48-rise*.63);
    for (let i=0;i<4;i++) {
      const a = base+i, b = base+(i+1)%4;
      indices.push(a,b,base+4, b,a,base+5);
    }
  }
  const geometry = new pc.Geometry();
  geometry.positions = positions;
  geometry.indices = indices;
  geometry.normals = pc.calculateNormals(positions,indices);
  return pc.Mesh.fromGeometry(renderer.scene.graphicsDevice,geometry);
}

function node(name, parent) {
  const n = new pc.Entity(name);
  parent.addChild(n);
  return n;
}
const tau = Math.PI*2, degrees = 360/tau;
function circle(radius, count, width, gap = .04, start = 0, skip = 1) {
  const parts = [];
  for (let i=start;i<count;i+=skip) {
    const a = i*tau/count;
    parts.push({x:Math.sin(a)*radius,y:Math.cos(a)*radius,
      sx:radius*tau/count-gap,sy:width,sz:width*.8,rz:-a*degrees});
  }
  return parts;
}
function shell(renderer) {
  const r = GATE_RADIUS;
  const outside = circle(r+.18,36,.13,.054);
  const inside = circle(r,48,.045,.013);
  const vanes = circle(r+.34,32,.28,.14,0,4);
  for (const side of [-1,1]) for (let i=0;i<3;i++) {
    vanes.push({x:side*(r+.69+i*.17),y:.39-i*.23,sx:.8-i*.12,sy:.105,sz:.13,rz:side*29});
  }
  // Chamfered, radial departure markings on the launch roof.
  const runway = [];
  for (let i=0;i<6;i++) for (const side of [-1,1]) {
    runway.push({x:side*(1.65-.07*i),y:.037,z:1.05-i*1.1,sx:.38,sy:.035,sz:.17,ry:side*27});
  }
  return { rim:renderer.merged(outside), laser:renderer.merged(inside),
    vanes:renderer.merged(vanes), strip:renderer.merged(runway) };
}

export function createAerie(renderer, flight) {
  const root = node('Skyway',renderer.scene.contentRoot);
  const solid = (color, brightness=.55) => renderer.solid(color,{emissive:brightness,metalness:.42,gloss:.76});
  const ice = solid('#52fff3',1.17), gold = solid('#ffad45',.94);
  const sea = solid('#1475bd',.28), violet = solid('#5944ca',.28);
  const satin = solid('#faf9cd',.95);
  const pieces = shell(renderer);
  renderer.meshEntity('Runway',pieces.strip,ice,root);
  const rings = [0,1].map(() => {
    const pivot = node('Sky gate',root);
    const rim = renderer.meshEntity('Iris',pieces.rim,sea,pivot);
    renderer.meshEntity('Flight path',pieces.laser,ice,pivot);
    const vanes = renderer.meshEntity('Vaned links',pieces.vanes,gold,pivot);
    return {pivot,rim,vanes};
  });
  const feathers = featherMesh(renderer,[
    [0,0,0,2.12,.59,.44,.18],[.06,-.07,.06,1.75,.16,.52,.19],
    [.11,-.14,.03,1.33,-.18,.47,.16],[.18,-.16,.13,.85,-.43,.36,.13],
  ]);
  const tips = featherMesh(renderer,[
    [0,.03,.07,2.15,.64,.45,.054],[.25,.035,.19,1.54,.095,.44,.057],
    [.15,-.14,.14,1.31,-.18,.44,.04],[.44,-.16,.33,.61,-.42,.21,.042],
  ]);
  function wings(name, body, edge) {
    const pivot = node(name,root);
    const sides = [-1,1].map(side => {
      const wing = node('Wing',pivot);
      renderer.meshEntity('Foils',feathers,body,wing);
      renderer.meshEntity('Spines',tips,edge,wing);
      wing.setLocalScale(side,1,1);
      return wing;
    });
    return {pivot,sides};
  }
  const glider = wings('Sunwing',sea,ice);
  const brooch = renderer.mesh('Clasp','box',gold,glider.pivot);
  brooch.setLocalPosition(0,0,.1); brooch.setLocalScale(.2,.2,.13); brooch.setLocalEulerAngles(0,0,45);
  // A pair of roaming, solar-powered kites as a visual cue for the new wings.
  const flock = [wings('Day kite',violet,gold),wings('Night kite',sea,satin)];
  for (const bird of flock) {
    const tail = featherMesh(renderer,[
      [0,.03,-1,.03,.1,2.6,.3],[-.035,.03,.38,-.17,.29,2.2,.057],[.035,.03,.38,.17,.29,2.2,.057],
    ]);
    renderer.meshEntity('Forked train',tail,gold,bird.pivot);
  }
  const sparks = node('Sky confetti', root);
  const shards = Array.from({length:12}, (_,i) => renderer.mesh('Prism','box',i%2 ? gold : ice,sparks));
  let lastCount = 0, lastPass = -1;
  const badge = document.getElementById('flight');
  const status = document.getElementById('flight-label');
  const count = document.getElementById('flight-count');
  const jump = document.querySelector('#touch-jump span');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const label = (el,v) => { if (el.textContent!==v) el.textContent=v; };
  let span = .38;
  return function update(p, playing, menu, dt) {
    root.enabled = !menu;
    if (menu) return;
    const t = calm.matches ? 0 : renderer.time;
    if (flight.taken.size > lastCount) {
      lastPass = t;
      sparks.setPosition(p.x,p.y+1,p.z);
    }
    lastCount = flight.taken.size;
    const age = t-lastPass;
    sparks.enabled = !calm.matches && age < .62;
    if (sparks.enabled) for (const [n,shard] of shards.entries()) {
      const a = n*tau/shards.length, r = .9+age*3.5;
      shard.setLocalPosition(Math.sin(a)*r, Math.cos(a)*r + .6*age,Math.sin(n)*.4);
      shard.setLocalScale(.08,.36*(1-age/.62),.06);
      shard.setLocalEulerAngles(0,n*63+age*340,n*30-age*123);
    }
    let index = 0;
    for (const gate of flight.gates) {
      if (gate.y < p.y-4 || gate.y > p.y+15 || flight.taken.has(gate.id)) continue;
      const {pivot,rim,vanes} = rings[index++];
      pivot.enabled = true;
      pivot.setPosition(gate.x,gate.y,gate.z);
      pivot.setEulerAngles(0,Math.atan2(gate.nx,gate.nz)*degrees,0);
      rim.setLocalEulerAngles(0,0,t*17);
      const pulse = 1+.035*Math.sin(t*3);
      vanes.setLocalScale(pulse,pulse,1);
      if (index===rings.length) break;
    }
    for (;index<rings.length;index++) rings[index].pivot.enabled = false;
    const desired = flight.open ? 1 : .41;
    span += (desired-span) * (calm.matches ? 1 : 1-Math.exp(-dt*19));
    glider.pivot.enabled = !p.grapple && p.state!=='roll' && p.state!=='mantle';
    glider.pivot.setPosition(p.x,p.y+1.16,p.z);
    glider.pivot.setEulerAngles(0,renderer.facing-90,0);
    glider.pivot.setLocalScale(span,span,span);
    for (const [i,side] of glider.sides.entries()) {
      const direction = i===0 ? -1 : 1;
      side.setLocalPosition(direction*.15,0,.32/span);
      side.setLocalEulerAngles(0,direction*(span-1)*34,direction*((span-1)*82+5*Math.sin(t*4)));
    }
    for (const [i,bird] of flock.entries()) {
      const a = t*(.13+i*.035)+i*.83-.37;
      bird.pivot.setPosition(24*Math.sin(a),p.y*.94+5.5+i*3+Math.sin(t*1.5)*1.2,-25*Math.cos(a));
      bird.pivot.setEulerAngles(0,-65-a*degrees,13*Math.cos(a));
      bird.pivot.setLocalScale(1.3,1.3,1.3);
      bird.sides[0].setLocalEulerAngles(0,0,-18*Math.sin(t*1.4+i));
      bird.sides[1].setLocalEulerAngles(0,0,18*Math.sin(t*1.4+i));
    }
    if (!playing) return;
    const ready = !p.grounded && !flight.used && flight.launched && !p.grapple && p.state!=='mantle';
    label(jump,flight.open ? 'FOLD' : ready ? 'GLIDE' : 'JUMP');
    label(status,flight.open ? 'GLIDING' : ready ? 'JUMP AGAIN' : flight.used && !p.grounded ? 'LAND' : 'JUMP x2');
    label(count,String(flight.taken.size));
    badge.classList.toggle('flying',flight.open);
    badge.style.setProperty('--fuel',Math.round(flight.fuel/FLIGHT_SECONDS*100)+'%');
  };
}
