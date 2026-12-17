import * as T from 'three';
import { opening, clamp, STEP } from './rules.js';

const TAU=Math.PI*2;

// Painted on both faces of the gate. The bevels, pennants and enamel
// settings keep their silhouettes right down to the last few pixels.
function enamel(kind) {
  const gold=kind==='gold', beacon=kind==='beacon';
  const ink='#152451', rim='#fff3ca', brass='#ffab20';
  const base=gold?'#dc370e':beacon?'#a11c73':'#026497';
  const gem=gold?'#ffcf02':beacon?'#ff6797':'#2cffe6';
  const tile=document.createElement('canvas');
  tile.width=tile.height=1024;
  const c=tile.getContext('2d');
  c.translate(512,512);
  const line=(radius,width,color,from=0,to=TAU)=>{
    c.beginPath();c.arc(0,0,radius,from,to);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  const shape=(fill,...p)=>{
    c.beginPath();
    for(let i=0;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
    c.closePath();c.fillStyle=fill;c.fill();
  };
  const glow=c.createRadialGradient(0,0,240,0,0,510);
  glow.addColorStop(0,gem+'00');glow.addColorStop(.44,gem+'b8');glow.addColorStop(.66,(gold?'#fff176':beacon?'#64f8ff':'#ffe46b')+'77');glow.addColorStop(.84,gem+'2a');glow.addColorStop(1,gem+'00');
  c.fillStyle=glow;c.fillRect(-512,-512,1024,1024);
  // Luminous prism shimmer aura ring around gate perimeter
  line(426,12,(gold?'#fff39c':beacon?'#ff98e8':'#68fff2')+'88');
  line(446,5,'#ffffff66');
  line(389,63,ink);line(389,49,rim);line(389,39,base);
  line(382,13,gem);line(370,7,'#ffffff');
  line(353,2,rim);
  for(let i=0;i<24;i++){
    c.save();c.rotate(i*TAU/24);
    line(396,6,i%2?brass:rim,.02,.218);
    shape(rim,345,0,358,-5,358,5);
    if(i%3===0) {
      shape(ink,346,0,390,-28,439,0,390,28);
      shape(brass,354,0,390,-23,430,0,390,23);
      shape(rim,354,0,390,-23,430,0,390,-9);
      shape(base,365,0,390,-15,414,0,390,15);
      shape(gem,376,0,390,-9,404,0,390,9);
    }
    c.restore();
  }
  for(const dir of [1,-1]){
    c.save();c.scale(dir,1);
    for(let i=0;i<3;i++){
      c.save();c.rotate(.096*i);
      const tip=508-i*15;
      shape(ink,388,0,tip,-57+i*7,tip-22,-2,394,28);
      shape(i===1?brass:rim,396,3,tip-9,-48+i*7,tip-26,-7,399,20);
      shape(i===1?base:gem,400,8,tip-19,-30+i*6,tip-27,-9,400,17);
      c.restore();
    }
    c.restore();
  }
  if(gold || beacon) {
    shape(ink,0,-496,51,-393,0,-328,-51,-393);
    shape(brass,0,-484,44,-393,0,-338,-44,-393);
    shape(rim,0,-484,0,-338,-44,-393);
    shape(base,0,-459,32,-393,0,-353,-32,-393);
    if(beacon) {
      c.fillStyle=rim;c.fillRect(-8,-432,16,57);c.fillRect(-23,-411,46,15);
    } else {
      shape('#fff4a3',0,-448,8,-408,26,-395,7,-389,0,-361,-7,-389,-26,-395,-8,-408);
    }
  }
  const tex=new T.CanvasTexture(tile);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function stamp(type) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.translate(64,64);
  c.lineJoin='round';
  c.beginPath();
  if(type==='star'){
    for(let i=0;i<8;i++){
      const r=i%2?15:54;
      c.lineTo(Math.cos(i*TAU/8)*r*.72,Math.sin(i*TAU/8)*r);
    }
  } else {
    c.moveTo(-55,-6);c.lineTo(-55,-25);c.lineTo(0,-5);c.lineTo(55,-25);c.lineTo(55,-6);
    c.lineTo(0,26);
  }
  c.closePath();c.lineWidth=11;c.strokeStyle='#12294f';c.stroke();
  c.fillStyle=type==='star'?'#fff6b9':'#fff';c.fill();
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export function gates(scene) {
  const maps={ring:enamel('ring'),gold:enamel('gold'),beacon:enamel('beacon')};
  const pool=[];
  const plane=new T.PlaneGeometry();
  const star=stamp('star');
  function face(map) {
    const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    scene.add(mesh);return mesh;
  }
  for(let i=0;i<8;i++) pool.push({rim:face(maps.ring),pin:face(star)});
  const sight=face(stamp('aim'));
  sight.renderOrder=8;
  const vector=new T.Vector3();

  return function draw(s,t,cam) {
    let n=0;
    let hint=null;
    if(s){
      const paint=(g,d,kind,active)=>{
        const {rim,pin}=pool[n++];
        rim.visible=true;
        rim.material.map=maps[kind];
        rim.position.set(g.x,g.y,-d);
        const pulse = active ? 1 + .035 * Math.sin(t * 6.5) : 1;
        rim.scale.setScalar((g.r*1024/370)*pulse);
        rim.rotation.z = active ? Math.sin(t * 1.4) * .09 : 0;
        rim.material.opacity=clamp((212-d)/145,.1,1)*(active?1:.66);
        pin.position.copy(rim.position);
        pin.visible=active && kind!=='gold';
        const size=kind==='gold'?2.4:1.85;
        pin.scale.setScalar(size*(1+.08*Math.sin(t*5)));
        pin.renderOrder=1;
        if(active) {
          const dist=Math.hypot(g.x-s.x,g.y-s.y)/g.r;
          const centered=dist<.37;
          pin.material.color.set(centered?0x6cffee:0xffffff);
          pin.material.opacity=clamp(d/6,.15,1);
          if(!hint || hint.dist>dist) {
            vector.copy(pin.position).project(cam);
            hint={dist,x:vector.x,y:vector.y,kind};
          }
        }
      };
      // Let the rim actually fly past the camera. Hide its aiming cue
      // immediately so the next target is already readable through it.
      if(s.last && s.d-s.last.d<cam.position.z) {
        const row=s.course[s.index-1], d=s.last.d-s.d;
        if(row) {
          paint(opening(row,s.last.at*STEP),d,row.beacon?'beacon':'ring',false);
          if(row.gold)paint(row.gold,d,'gold',false);
          for(let i=0;i<n;i++) pool[i].rim.material.opacity=clamp(1+d/cam.position.z,0,1);
        }
      }
      for(let i=s.index;i<Math.min(s.index+4,s.course.length);i++) {
        const row=s.course[i],d=row.d-s.d;
        paint(opening(row,s.t),d,row.beacon?'beacon':'ring',i===s.index);
        if(row.gold) paint(row.gold,d,'gold',i===s.index);
      }
      if(hint){
        // The wing sight is the projection of the dragon's body on
        // the gate, at precisely the depth where crossings are scored.
        const d=s.course[s.index].d-s.d;
        sight.position.set(s.x,s.y,-d+.12);
        sight.scale.setScalar(1.36+.029*d);
        sight.material.color.set(hint.dist<.37?0x49ffdc:hint.dist<1?0xffec56:0xffffff);
      }
    }
    sight.visible=!!hint;
    for(;n<pool.length;n++) pool[n].rim.visible=pool[n].pin.visible=false;
    return hint;
  };
}
