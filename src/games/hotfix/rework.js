// A rotating firewall, a vulnerable core and a choice: spend recovered
// power on a purge now, or keep enough in reserve to patch lost health.
import { roll, box, disc, line, text, sky, star, glow, path } from '../kit/ink.js';
export const info = {
  title:'Kernel Panic', genre:'Orbit defense', line:'Spin a firewall and purge incoming bugs', tags:['action','arcade'],
  goal:'Deflect 12 bugs without a breach', hint:'Point the firewall toward incoming bugs',
  steps:[['Guard the chip','Move your arc around the core. Face each bug as it reaches the bright ring. Block a swarm by sweeping through it.'],
    ['Power up','Each successful deflection recovers one cell. Spend three to purge all bugs inside the dashed ring or five to restore health.'],
    ['Hold out','Survive five waves. Pink bugs drift sideways. Armoured gold bugs need two hits.']],
  keys:[['Left / right','Spin firewall'],['Space','Purge'],['H','Repair']],
  touch:[['Drag or tap','Aim firewall'],['Tap buttons','Purge or repair']],
  accent:'#76ffd4',bg:'#0e1026',
  win:'i owe you a sticker and approximately one entire motherboard.',lose:'the bugs are calling it a feature.',
};
const mint='#64ffca', pink='#ff79c5', red='#ff626d', gold='#ffd457', white='#e6fff9', ink='#0a1422';
const tau=2*Math.PI, delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const cx=200,cy=279,R=87;
function spawn(s) {
  const final=s.left===1, kind=(s.wave>=3 && (final || s.left%5===0))?2:(s.wave>=2 && roll(s)<.42?1:0);
  s.source+=Math.PI*(.34+roll(s)*.7)*(roll(s)<.5?1:-1);
  s.bugs.push({r:179,a:s.source,speed:36+8*s.wave,kind,drift:kind===1?(roll(s)<.5?-.62:.62):0});
  s.left--; s.next=s.t+1.44-s.wave*.162;
}
function wave(s) {
  s.left=5+s.wave*2;
  s.shield=.56; s.next=s.t+.3; s.breakUntil=0;
  spawn(s);
}
export function create(seed) {
  const s={seed,t:0,score:0,wave:1,hp:5,cells:1,chain:0,best:0,source:0,bugs:[],anim:[],a:-Math.PI/2,aim:-Math.PI/2,spin:0,active:false};
  wave(s); return s;
}
function spark(s,b,color) { s.anim.push({at:s.t,r:b.r,a:b.a,color}); }
export function input(s,e) {
  if(s.over) return;
  if(e.type==='cancel'||e.type==='blur'||e.type==='release') { s.spin=0; s.drag=false; return; }
  if(e.type==='up') { s.drag=false; return; }
  if(e.type==='key') {
    if(e.key==='arrowleft' || e.key==='arrowright') {
      s.spin=e.key==='arrowleft'?-1:1; s.active=true;
      s.a+=s.spin*.07;
    }
  }
  if(e.type==='down' && e.y<498) s.drag=true;
  if(s.drag && (e.type==='down' || e.type==='move') && e.y<498) {
    s.spin=0; s.aim=Math.atan2(e.y-cy,e.x-cx); s.active=true; return;
  }
  const button=e.type==='down' && e.y>=498;
  if((button && e.x<200) || (e.type==='key' && e.key===' ')) {
    if(s.cells<3) { s.sound='error'; return; }
    s.cells-=3; s.pulse=s.t+.34; s.sound='power';
    s.bugs=s.bugs.filter(b=>{
      if(b.r>144) return true;
      spark(s,b,mint); s.score+=50; return false;
    });
  } else if((button && e.x>=200) || (e.type==='key' && e.key==='h')) {
    if(s.cells<5 || s.hp===5) { s.sound='error'; return; }
    s.cells-=5; s.hp++; s.sound='levelup'; s.repaired=s.t+.5;
  }
}
export function tick(s,dt) {
  if(!s.active || s.over) return;
  if(s.spin) s.aim=s.a+s.spin*dt*5.45;
  const dif=delta(s.aim,s.a);
  s.a+=Math.sign(dif)*Math.min(Math.abs(dif),dt*9.42);
  s.anim=s.anim.filter(a=>s.t-a.at<.45);
  if(s.breakUntil) {
    if(s.t>=s.breakUntil) { s.wave++; wave(s); }
    return;
  }
  if(s.left && s.t>=s.next) spawn(s);
  s.bugs=s.bugs.filter(b=>{
    b.r-=b.speed*dt; b.a+=b.drift*dt;
    if (b.r<=R+12 && b.r>=R-10 && Math.abs(delta(s.a,b.a))<s.shield+.1) {
      spark(s,b,gold); s.sound='hit';
      if (b.kind===2) { b.kind=0; b.r=153; b.speed*=1.28; return true; }
      s.cells=Math.min(8,s.cells+1); s.chain++; s.best=Math.max(s.best,s.chain); s.star=s.best>=12;
      s.score+=80+10*Math.min(10,s.chain);
      if(s.chain%5===0) s.sound='combo';
      return false;
    }
    if(b.r<44) {
      spark(s,b,red); s.hp=Math.max(0,s.hp-1); s.chain=0; s.sound='hurt'; s.hit=s.t+.28;
      return false;
    }
    return true;
  });
  if(!s.left && !s.bugs.length && s.hp) {
    if(s.wave===5) s.won=true;
    else { s.breakUntil=s.t+1.45; s.score+=150; s.sound='clear'; }
  }
  if(!s.hp || s.won) {
    s.over=true; s.stats=[['Wave',s.wave],['Best streak',s.best]];
  }
}
export function bot(s) {
  if(s.over || s.t<.45) return;
  const b=s.bugs.filter(b=>b.r>=R-10).sort((a,b)=>(a.r-R)/a.speed-(b.r-R)/b.speed)[0];
  if(b) input(s,{type:'down',x:cx+160*Math.cos(b.a),y:cy+160*Math.sin(b.a)});
  if(s.cells>=5 && s.hp<5) input(s,{type:'key',key:'h'});
  if(s.cells>=7 && s.bugs.filter(b=>b.r<=144).length>1) input(s,{type:'key',key:' '});
}
function ring(c,r,a,b,color,width) {
  c.beginPath(); c.arc(cx,cy,r,a,b); c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
export function draw(c,s,reduced) {
  const t=reduced?0:s.t;
  sky(c,'#0e1734','#17103a');
  for(let j=0;j<12;j++) {
    const x=j*38-12;
    path(c,[[x,0],[x,103],[x+18,121],[x+18,400],[x-8,426],[x-8,600]],null,'#52339255',1.5);
    disc(c,x+18,121,3,'#574c90');
  }
  disc(c,cx,cy,189,'#080d21','#272d62',5);
  for(let j=0;j<60;j++) {
    const a=j*tau/60, r=j%5===0?152:169;
    line(c,cx+Math.cos(a)*r,cy+Math.sin(a)*r,cx+Math.cos(a)*179,cy+Math.sin(a)*179,j%5===0?'#396c92':'#233458',2);
  }
  c.setLineDash([4,7]); ring(c,144,0,tau,s.cells>=3?mint:'#59618d',1.6); c.setLineDash([]);
  disc(c,cx,cy,R,'#261d48','#8991cb',2);
  for(let i=0;i<8;i++) ring(c,69,i*tau/8+t*.23,(i+1)*tau/8-.17+t*.23,'#333968',3);
  glow(c,cx,cy,70,s.hit>s.t?red:mint);
  box(c,cx-34,cy-34,68,68,17,ink,s.hit>s.t?red:mint,3);
  for(const j of [-11,11]) box(c,cx+j-3,cy-10,7,14,3,mint);
  line(c,cx-4,cy+12,cx+4,cy+12,mint,3);
  if (s.repaired>s.t) text(c,'+1',cx,cy-50,20,mint);
  for(const b of s.bugs) {
    const color=[red,pink,gold][b.kind], x=cx+Math.cos(b.a)*b.r, y=cy+Math.sin(b.a)*b.r;
    c.save(); c.translate(x,y); c.rotate(b.a+Math.PI/2);
    line(c,0,0,0,18,color,2);
    for(const d of [-1,1]) {
      for(let i=-1;i<2;i++) {
        const off=i*7+3*Math.sin(t*12+i);
        path(c,[[d*7,off],[d*14,off+2],[d*16,off-2]],null,color,2.5);
      }
    }
    disc(c,0,0,11,color,ink,2);
    for(const d of [-1,1]) disc(c,d*4,2,2.5,ink);
    if(b.kind===2) disc(c,0,0,18,null,gold,2);
    c.restore();
  }
  c.lineCap='round';
  ring(c,R,s.a-s.shield,s.a+s.shield,'#6affdb55',18);
  ring(c,R,s.a-s.shield,s.a+s.shield,mint,8);
  ring(c,R,s.a-.12,s.a+.12,white,9);
  if(s.pulse>s.t) ring(c,reduced?144:144*(1-(s.pulse-s.t)/.34),0,tau,mint,4);
  if(!reduced) for(const p of s.anim) {
    const x=cx+Math.cos(p.a)*p.r, y=cy+Math.sin(p.a)*p.r;
    for(let i=0;i<7;i++) {
      const u=(s.t-p.at)*2.2;
      star(c,x+Math.cos(i*.9)*u*36,y+Math.sin(i*.9)*u*36,6*(1-u),p.color,4);
    }
  }
  text(c,'WAVE  '+s.wave+'/5',20,27,17,white,'left');
  text(c,'STREAK   '+s.chain,380,27,16,gold,'right');
  for(let j=0;j<5;j++) box(c,20+29*j,51,24,14,4,j<s.hp?red:'#343255');
  for(let j=0;j<8;j++) box(c,198+23*j,51,18,14,4,j<s.cells?mint:'#343255');
  if(!s.active || s.breakUntil) {
    box(c,80,357,240,40,12,ink,mint,1.5);
    text(c,s.breakUntil?'SYSTEM STABLE':'AIM AT THE BUG',200,378,17,mint);
  }
  for(let i=0;i<2;i++) {
    const x=11+194*i, ok=i?s.cells>=5&&s.hp<5:s.cells>=3;
    box(c,x,506,182,75,17,ok?mint:'#272446',ok?white:'#504f79',2);
    text(c,i?'REPAIR':'PURGE',x+91,532,19,ok?ink:white);
    text(c,i?'5 cells   /   +1 HP':'3 cells   /   blast',x+91,558,14,ok?ink:'#c8c4ea');
  }
}
