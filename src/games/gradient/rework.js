// Perspective powder course. The same spline drives the snow mesh, the
// mountain's slalom and the physics coordinate system.
import { box, clamp, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

const INK = '#132049', AQUA = '#81fff4', PINK = '#ff4764', SUN = '#ffce57', WHITE = '#fffdf6';
const LENGTH = 960;
const curve = z => 4.3*Math.sin(z/43) + 1.2*Math.sin(z/19);
const height = z => Math.sin(z/25)*1.65 + Math.sin(z/13)*.36;
export const info = {
  title:'Alpenglow',genre:'3D snowboard',line:'Carve the ridge and land aerial spins',tags:['3d','action','arcade'],
  goal:'Land a double spin on the powder course',hint:'Steer onto yellow jumps, avoid red flags',
  steps:[
    ['Follow the powder','Drag across the slope to steer. Catch turquoise diamonds for speed, avoid red flags and survive to the gondola.'],
    ['Take flight','Cross yellow kickers to launch. Hold the slope or Space in midair to spin.'],
    ['Stick the landing','Release near a full turn. Face downhill when you touch snow or lose a heart. Chain jumps for bigger scores.']
  ],
  keys:[['Left / Right','Carve'],['Space','Spin in the air']],
  touch:[['Drag sideways','Carve'],['Hold in midair','Spin until released']],
  win:'i did warn the lift operator about the confetti.',lose:'the snow caught you. very enthusiastically.',
  accent:SUN,bg:'#14254b'
};
export function create(seed) {
  const s = {seed,t:0,score:0,hp:3,z:0,x:0,v:0,speed:24,objects:[],ready:false,combo:0,landed:0,
    turns:0,total:0,diamonds:0,flash:0,air:0,duration:1.14,spin:false,left:false,right:false,trail:[]};
  for(let i=0;i<22;i++) {
    const z=35+42*i;
    const x=i===0?0:(roll(s)-.5)*7.7;
    const kind=i%3===0?'jump':i%3===1?'ice':'flag';
    s.objects.push({z,x,kind});
    if(kind==='flag') {
      const side=x>0?-1:1;
      s.objects.push({z,x:x+side*3.4,kind:'ice'});
    } else if(i>6) s.objects.push({z,x:x+(x>0?-3.5:3.5),kind:'flag'});
  }
  return s;
}
export function input(s,e) {
  if(s.over) return;
  if(e.type==='blur' || e.type==='cancel'){
    s.pointer=null; s.spin=s.left=s.right=false; return;
  }
  if(e.type==='key'||e.type==='release'){
    const held=e.type==='key';
    if (e.key==='arrowleft' || e.key==='a') s.left=held;
    else if(e.key==='arrowright' || e.key==='d') s.right=held;
    else if (e.key===' ') s.spin=held;
    else return;
    if (held) s.ready=true;
  } else if(e.type==='down' || s.pointer===e.id) {
    if(e.type==='up') { s.pointer=null; return; }
    s.ready=true; s.pointer=e.id; s.target=clamp((e.x-200)/32,-5.45,5.45);
  }
}
function effect(s,msg,color,sound) {
  s.msg=msg; s.flash=.7; s.accent=color; s.sound=sound;
}
function crash(s) {
  s.hp--; s.combo=0; s.speed=19;
  effect(s,'WIPEOUT',PINK,'hurt');
}
function land(s) {
  const turns=Math.round(s.turns);
  if(Math.abs(s.turns-turns)>.155) crash(s);
  else {
    s.landed++; s.combo++; s.total+=turns;
    s.score+=(150+turns*320)*s.combo;
    if(turns>=2) s.star=true;
    effect(s,turns ? (360*turns)+'  /  '+s.combo+'x' : 'CLEAN AIR',SUN,turns?'combo':'bounce');
  }
  s.hint=info.hint;
}
export function tick(s,dt) {
  if(!s.ready || s.over) return;
  const before=s.z;
  s.flash=Math.max(0,s.flash-dt);
  s.speed=clamp(s.speed+.3*dt,18,36);
  const vx=s.pointer!=null ? clamp((s.target-s.x)*9,-12,12):(+s.right - +s.left)*9;
  s.v+=(vx-s.v)*Math.min(1,dt*(s.air?6:12));
  s.x=clamp(s.x+s.v*dt,-5.45,5.45);
  s.z+=s.speed*dt;
  if(!s.air) s.trail.unshift({z:s.z,x:s.x});
  while(s.trail.length && s.z-s.trail.at(-1).z>7) s.trail.pop();
  if(s.air) {
    if(s.pointer!=null || s.spin) s.turns+=dt*1.935;
    s.air=Math.max(0,s.air-dt);
    if(!s.air) land(s);
  }
  for(const o of s.objects) {
    if(o.z<=before || o.z>s.z || s.air || Math.abs(s.x-o.x)>(o.kind==='flag' ? 1 : 1.45)) continue;
    if(o.kind==='jump') {
      s.air=s.duration; s.turns=0; s.sound='whoosh';
      s.hint='Hold to spin, release near a full turn';
    } else if (o.kind==='ice') {
      s.speed=Math.min(36,s.speed+2); s.diamonds++; s.score+=120; effect(s,'SPEED +2',AQUA,'coin');
    } else crash(s);
  }
  s.score+=Math.floor(s.z)-Math.floor(before);
  if(s.z>=LENGTH || s.hp<=0) {
    s.won=s.hp>0; s.over=true; if(s.won) s.score+=500*s.hp;
    s.stats=[['Distance',Math.min(LENGTH,Math.floor(s.z))+' m'],['Landings',s.landed],['Spins',s.total]];
  }
}
export function bot(s) {
  if (s.t<.22) return;
  if (s.air) {
    if (s.turns>1.98 && s.pointer!=null) input(s,{type:'up',id:1});
    return;
  }
  const target=s.objects.find(o=>o.z>s.z && o.kind!=='flag');
  const x=200+32*(target?.x??0);
  input(s,{type:'down',x,id:1});
}
function summit(c,s,t) {
  sky(c,'#513987','#ff8c8b');
  const g=c.createLinearGradient(0,28,0,160);
  g.addColorStop(0,'#ff807400'); g.addColorStop(1,'#ffdb8f');
  box(c,0,0,400,208,0,g);
  const sx=286-curve(s.z)*2;
  glow(c,sx,108,105,'#ffd669'); disc(c,sx,109,38,'#ffefb5');
  for(let i=0;i<25;i++) {
    const x=(i*139+t*3)%500-55;
    line(c,x,48+i*4,x+16+i*1.8,48+i*4,'#ffc8a15c',1+i%3);
  }
  for (let j=0;j<3;j++) {
    const shade=['#9661a1','#695896','#384176'][j];
    for(let i=-1;i<=6;i++) {
      const x=i*82+j*24-curve(s.z)*(2+j);
      const y=111+j*27+Math.sin(i*2.7+5*j)*21;
      path(c,[[x-85,230],[x-20,y+33],[x,y],[x+25,y+37],[x+45,y+41],[x+114,230]],shade);
      path(c,[[x,y],[x+25,y+37],[x+45,y+41],[x+114,230],[x+20,201],[x+3,y+53]],'#211c4e55');
      path(c,[[x-22,y+34],[x,y],[x+22,y+31],[x+4,y+17],[x+7,y+28],[x-6,y+20]],['#ffd2bc','#efbacc','#bea7de'][j]);
    }
  }
  for(let i=0;i<5;i++) {
    const x=(i*115+12+t*8)%575-75, y=96+x*.167;
    line(c,0,96,400,163,INK,1.5);
    line(c,x,y,x,y+12,INK,1.6); box(c,x-9,y+10,18,14,4,PINK,INK,1.4);
    box(c,x-7,y+12,14,6,1,INK);
  }
}
function surface(c,s) {
  const cam=curve(s.z)+s.x*.23;
  const slope=(curve(s.z+35)-curve(s.z))/35;
  const h=height(s.z)+6.3;
  const project=(x,z,up=0)=>{
    const d=z-s.z;
    const k=308/(d+7.2);
    return [200+(x+curve(z)-cam-slope*d)*k,157+(h-height(z)-up)*k,k];
  };
  const at=(x,z) => project(x,z).slice(0,2);
  // A strip of triangles with distance-varying width. Draw far snow first,
  // then paint the trees, course rails, slope marks and airborne objects.
  box(c,0,192,400,408,0,'#7d80ba');
  const props=[];
  const floor=Math.floor(s.z/3)*3-3;
  for(let i=44;i>=0;i--) {
    const z=floor+i*3, near=z, far=z+3.09, stripe=(i+floor/3)%2;
    const band=(a,b,fill)=>path(c,[at(a,near),at(a,far),at(b,far),at(b,near)],fill);
    band(-24,24,stripe?'#bbc6ee':'#b7c0e6');
    band(-6.4,6.4,stripe?'#f8eefc':'#e6e5fc');
    for(const side of [-1,1]) {
      band(side*5.9,side*6.4,stripe?'#9b83da':'#9885d8');
      band(side*2.1,side*2.17,'#b4bcde');
      if(!stripe && z>=s.z-2) props.push({z,x:side*(7.8+2.2*Math.abs(Math.sin(z*17.3))),kind:'fir'});
    }
  }
  for(const p of s.trail) {
    if (s.z-p.z>2.4) break;
    disc(c,...at(p.x,p.z),5,'#c1c2ed');
  }
  for(const o of s.objects) if(o.z>s.z-2.5 && o.z<s.z+125) props.push(o);
  props.sort((a,b)=>b.z-a.z);
  for(const o of props) {
    const [x,y,k]=project(o.x,o.z);
    if(x<-k*4 || x>400+k*4) continue;
    c.save(); c.translate(x,y); c.scale(k,k);
    if(o.kind==='fir') {
      box(c,-.14,-2,.28,2,0,'#474378');
      for(let j=0;j<3;j++){
        const w=1.8-.38*j, y=-j*1.34-.52;
        path(c,[[-w,y],[0,y-2.95],[w,y]],'#364072');
        path(c,[[-w*.92,y-.32],[0,y-3.1],[w*.92,y-.32],[0,y-1]],j===2?'#ffeae7':'#a0afe4');
      }
    } else if(o.kind==='ice') {
      const y=-1.4;
      path(c,[[0,y-1.17],[.93,y],[0,y+1.1],[-.93,y]],'#41ffc9',INK,.09);
      path(c,[[0,y-1.17],[0,y+1.1],[-.93,y]],'#008eae');
      star(c,.2,y-.28,.32,WHITE,4);
    } else if(o.kind==='flag'){
      line(c,0,0,0,-3.55,INK,.18);
      box(c,-.96,-3.6,1.92,2.26,.11,PINK,INK,.1);
      for(const side of [-1,1]) line(c,.52*side,-3.02,-.52*side,-1.91,WHITE,.19);
    } else {
      path(c,[[-1.55,0],[-1.55,-1.35],[1.55,-1.35],[1.55,0]],SUN,INK,.09);
      path(c,[[-1.55,-1.35],[-1.15,-1.87],[1.15,-1.87],[1.55,-1.35]],'#ed9526',INK,.08);
      for(let i=-1;i<=1;i++) path(c,[[i-.29,-.4],[i,-.86],[i+.29,-.4]],null,INK,.13);
    }
    c.restore();
  }
  return project(s.x,s.z);
}
function boarder(c,s,x,y,reduced) {
  const lift=Math.sin(Math.PI*s.air/s.duration);
  c.fillStyle='#38467e77'; c.beginPath(); c.ellipse(x,y,37,10,0,0,6.29); c.fill();
  if (!reduced && !s.air && s.ready) {
    for(let i=0;i<21;i++) {
      const f=(s.t*2.4+i*.218)%1, side=i%2?1:-1;
      disc(c,x+(30+f*37)*side-s.v*f*2,y+f*(i*4)-10,1+f*5,'#ffffffde');
    }
  }
  c.save(); c.translate(x,y-113*lift);
  c.rotate(-.11+s.v*.026);
  const spin=s.turns*Math.PI*2;
  const width=1-.67*Math.abs(Math.sin(spin));
  c.scale(width,1-lift*.24);
  box(c,-46,-8,92,15,8,INK,INK,2);
  box(c,-44,-10,88,13,8,'#3ef9cf',INK,2);
  for (const side of [-1,1]) {
    line(c,-4,-37,side*16,-11,INK,17); line(c,-4,-37,side*16,-11,'#4b4170',11);
    line(c,side*14,-10,side*25,-10,INK,12);
    line(c,side*10,-55,side*39,-38+side*s.v,INK,16);
    line(c,side*10,-55,side*35,-42+side*s.v,SUN,11);
    disc(c,side*40,-39+side*s.v,6,INK);
  }
  box(c,-18,-63,36,36,10,SUN,INK,3);
  path(c,[[-17,-58],[17,-58],[15,-45],[0,-37],[-16,-46]],'#f58831');
  box(c,-20,-66,40,13,6,PINK,INK,2.5);
  const wave=reduced?1:Math.sin(s.t*18)*4;
  path(c,[[-9,-57],[-34,-41+wave],[-52,-45+wave],[-45,-35+wave],[-26,-31+wave],[-6,-53]],PINK,INK,2);
  disc(c,0,-77,20,INK);
  disc(c,-1,-80,18,'#474298');
  box(c,-21,-84,42,15,7,'#122442',INK,2);
  if(Math.cos(spin)<0) box(c,-17,-82,34,11,5,AQUA);
  else star(c,0,-75,9,WHITE,4);
  line(c,-12,-90,-6,-94,'#d8daff',3);
  c.restore();
}
export function draw(c,s,reduced) {
  summit(c,s,reduced?0:s.t);
  const [x,y]=surface(c,s);
  boarder(c,s,x,y,reduced);
  box(c,10,10,380,56,16,INK);
  text(c,Math.max(0,Math.ceil(LENGTH-s.z))+' m',26,30,17,WHITE,'left');
  text(c,Math.round(s.speed*3.6)+' km/h',186,30,15,AQUA);
  for(let i=0;i<3;i++) star(c,298+29*i,30,11,i<s.hp ? PINK:'#504c67');
  box(c,26,48,346,5,3,'#495882'); box(c,26,48,346*s.z/LENGTH,5,3,SUN);
  if(s.flash && !s.air) {
    box(c,104,215,192,36,18,INK); text(c,s.msg,200,233,17,s.accent);
  }
  box(c,26,525,348,60,18,INK);
  if(s.air) {
    const ok=Math.abs(s.turns-Math.round(s.turns))<=.155;
    text(c,Math.round(360*s.turns)+'°    '+(ok ? 'SAFE TO LAND':'KEEP SPINNING'),200,545,17,ok ? AQUA : SUN);
    box(c,59,562,282,8,4,'#4b4667');
    for(let i=0;i<3;i++) box(c,60+i*119,562,26,8,4,AQUA);
    disc(c,clamp(73+s.turns*119,59,341),566,7,WHITE,INK,2);
  } else {
    text(c,s.ready ? 'GEMS   '+s.diamonds+'      /      AIR   '+s.combo+'x':'TAP OR PRESS SPACE TO DROP',200,545,16,SUN);
    text(c,'Yellow jumps  •  Hold in air to spin',200,567,14,WHITE);
  }
}
