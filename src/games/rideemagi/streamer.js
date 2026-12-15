// Painted cloth koi, folded paper fins and lacquer bells. Each motif
// is drawn in local coordinates so the cloth, ropes and tassels can
// animate separately. The distant kite school stays behind the town.
import { REDUCED } from '../kit/env.js';
import './koi.css';

const ink='#262144', cream='#fff6d6', coral='#fb5139', peach='#ff9961', gold='#ffcf3b';
const foam='#a8fff4', jade='#008f97', navy='#175393';
const TAU=Math.PI*2;
const paths=new Map();
function paint(g,fill,stroke=ink,w=4,p) {
  if(fill){g.fillStyle=fill;p?g.fill(p):g.fill()}
  if(stroke){g.lineWidth=w;g.strokeStyle=stroke;p?g.stroke(p):g.stroke()}
}
function motif(g,d,fill,stroke=ink,w=4) {
  let p=paths.get(d);
  if(!p){p=new Path2D(d);paths.set(d,p)}
  paint(g,fill,stroke,w,p);
}
function eye(g,x,y,rx,ry,fill,stroke=null,w=4) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);paint(g,fill,stroke,w);
}
function fin(g,x,y,rot,col,s=1){
  g.save();g.translate(x,y);g.rotate(rot);g.scale(s,s);
  motif(g,'M0 0 Q-38 -60 -108 -29 Q-93 16 -26 30 Q-29 6 0 0Z',col);
  motif(g,'M-1 -2 Q-45 -33 -96 -25 M-19 2 Q-49 -14 -83 -11 M-24 9 L-61 1',null,cream,3);
  g.restore();
}

function carp(g,t,color,small=false) {
  const sea=color===jade;
  const side=sea?navy:coral;
  const deep=sea?jade:'#b73532';
  const mid=sea?foam:peach;
  g.save();
  g.translate(-92,0);g.rotate(.27*Math.sin(t*9));g.scale(1,.88);
  motif(g,'M-2 -24 Q-39 -54 -111 -55 Q-96 -9 -68 -1 Q-81 20 -117 39 Q-67 51 -4 21Z',color);
  motif(g,'M-2 -15 L-95 -47 Q-77 -26 -38 -11 M-14 12 L-94 35 Q-62 32 -20 21',cream,null);
  motif(g,'M-5 0 C-100 -10 -130 71 -225 17 M-9 -2 Q-73 33 -184 -2',null,cream,5);
  g.restore();
  fin(g,7,-19,.29,color,.82);
  motif(g,'M-117 -24 C-51 -28 9 -62 104 -54 Q151 -53 149 -5 Q146 62 71 57 Q-23 57 -117 17Z',mid,ink,6);
  motif(g,'M-105 -19 Q45 -63 126 -36 L99 -9 Q12 -19 -101 0Z',side,null);
  motif(g,'M-110 5 Q-4 42 131 9 Q124 42 93 46 Q13 69 -107 15Z',cream,null);
  // Scalloped overlapping scales.
  for(let i=0;i<5;i++){
    g.save();g.translate(-81+i*34,0);g.scale(.56+i*.105,.56+i*.105);
    for(let j=-1;j<=1;j++){
      g.save();g.translate(j===0?-6:3,j*26);
      motif(g,'M14 -16 Q-25 -15 -20 0 Q-17 15 14 15',j===1?cream:j===-1?deep:color,mid,2);
      motif(g,'M7 -9 Q-15 -7 -10 2 Q-10 8 7 9',null,j?mid:cream,2);
      g.restore();
    }
    g.restore();
  }
  motif(g,'M67 -51 Q26 -11 61 49 Q141 77 148 0 Q157 -60 67 -51Z',color,ink,4);
  motif(g,'M55 28 Q89 47 145 11 Q134 65 65 49Z',cream,null);
  eye(g,93,-16,29,30,cream,ink);
  eye(g,100,-15,20,21,ink);
  eye(g,106,-23,7,7,'white');eye(g,94,-8,3,3,cream);
  eye(g,71,18,14,8,peach);
  eye(g,144,-3,17,41,gold,ink,4);eye(g,150,-4,7,30,deep,ink,3);
  if(!small) {
    fin(g,61,13,-.76-.28*Math.sin(t*8),side,.81);
    motif(g,'M46 -12 C-2 -10 14 36 -32 45 S-103 3 -121 71',null,gold,4);
    motif(g,'M47 -13 C-2 -9 -45 25 -65 -33',null,ink,4);
  }
}

function bell(g,t) {
  g.save();g.rotate(.16*Math.sin(t*6));
  motif(g,'M-14 24 Q-27 40 -9 61 L-2 44 L8 60 Q31 45 15 23Z',coral);
  eye(g,0,40,6,6,cream);
  eye(g,0,-37,11,11,cream,ink);
  motif(g,'M-34 -4 L-28 -44 L-7 -28 H8 L30 -45 L33 -1 Q42 14 24 30 Q0 49 -26 29 Q-42 15 -34 -4Z',gold,ink,5);
  motif(g,'M-31 12 Q-2 33 32 9 Q24 37 1 35 Q-20 33 -31 12Z',peach,null);
  motif(g,'M-19 0 Q-12 -11 -6 -2 M6 -2 Q13 -12 20 0 M-7 6 Q-4 12 0 7 Q4 12 7 5 M-29 13 Q0 24 29 13',null,ink,4);
  eye(g,0,19,6,5,ink);
  eye(g,-15,-24,6,4,cream);
  g.restore();
}

function puffer(g,t) {
  g.save();g.rotate(.14*Math.cos(t*7));
  for(let i=0;i<12;i++) {
    g.rotate(TAU/12);
    motif(g,'M-17 -30 L0 -63 L16 -30Z',i%3?'#aa86e9':'#ff5282');
  }
  eye(g,0,0,46,44,'#62428c',ink,6);
  motif(g,'M-34 11 Q-3 23 34 5 Q29 38 -2 40 Q-34 37 -34 11Z','#bd9ddd',null);
  motif(g,'M-37 -26 Q-24 -28 -8 -10 Q-34 6 -37 -26Z M-2 -9 Q23 -34 25 -28 Q21 1 -2 -9Z',cream,ink,3);
  eye(g,-23,-13,4,5,ink);eye(g,10,-14,4,5,ink);
  eye(g,-7,9,13,10,'#ff82b9',ink);
  eye(g,-8,10,6,4,ink);
  g.restore();
}

export function wind(g,st,v) {
  if (!st.koi)return;
  const t=REDUCED?0:st.t;
  g.save();g.lineJoin='round';g.lineCap='round';
  const w=v.VW+620;
  for(let i=0;i<3;i++) {
    const x=((w+i*w/3-st.x*.16)%w+w)%w-283;
    const y=v.offY*.78+154+Math.sin(t+i*9)*71;
    g.save();g.translate(x,y);g.globalAlpha=.63;
    g.scale(.73-i*.119,.73-i*.119);g.rotate(-.21+Math.cos(i+t)*.13);
    carp(g,t+i,i===1?jade:coral,true);
    g.restore();
  }
  g.restore();
}

export function streamer(g,st,v,ground,camX) {
  const k=st.koi;if(!k || st.phase!=='run')return;
  const t=REDUCED?0:st.t;
  g.save();g.lineJoin='round';g.lineCap='round';
  for(const o of k.sky) {
    const x=o.x-camX;
    if(o.used||x>v.VW+113||x< -114)continue;
    g.save();g.translate(x,ground-o.h+6*Math.sin(t*5+o.id));
    if(o.puffer)puffer(g,t+o.id);
    else {
      const r=54+3*Math.sin(t*8+o.id);
      eye(g,0,0,r,r,'#ffde7d5c',cream,3);
      eye(g,0,0,r+6,r+6,null,gold,3);
      bell(g,t+o.id);
    }
    g.restore();
  }
  const x=v.PX,y=ground-604+st.P.y;
  const f=k.spread;
  g.translate(x,y);
  if(k.burst||k.blast){
    for(let i=0;i<3;i++){
      g.save();g.translate(-87-i*42,-27+i*16);
      g.rotate(.09*Math.sin(t*9+i));g.scale(1+i*.29,.62+i*.14);
      motif(g,'M-330 55 Q-198 -93 -104 -23 Q-11 -95 49 -35 C145 -125 225 -29 161 -1 C184 -47 124 -51 141 -10 Q182 76 -330 55Z',
        ['#2ce7df9e','#247cdc88','#a7f6ff55'][i],cream,4);g.restore();
    }
  }
  g.translate(-99*(1-f),13*f-53*(1-f));
  g.rotate(f*clamp(st.P.vy*.00042,-.22,.31));
  g.scale(.41+.61*f,.41+.55*f);
  carp(g,t,k.burst||k.blast?jade:coral);
  g.restore();
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function kiteHud(g,st,v,text) {
  const k=st.koi;
  if(!k||st.phase!=='run')return;
  const tall=v.offY>430;
  const message=k.hit?'Ouch!':k.burst?'High tide!':k.blast?'Crash dive!':
    k.flying?'Duck to dive':k.fuel<.16?'Refilling':'Hold jump to fly';
  const scale=tall?2.07:Math.min(1.12,v.hudS);
  g.save();g.translate(tall?v.VW/2:182+v.padL,tall?110:v.VH-57);
  g.scale(scale,scale);g.lineJoin='round';g.lineCap='round';
  g.beginPath();g.roundRect(-151,-36,302,78,22);paint(g,'#201539ec',cream,4);
  g.save();g.translate(-119,0);g.scale(.54,.54);bell(g,0);g.restore();
  text(g,String(k.count),-78,-5,25,gold,{stroke:0,shadow:false});
  text(g,message,44,-5,message.length>12?17:21,k.burst?foam:cream,{stroke:0,shadow:false});
  g.beginPath();g.roundRect(-92,17,218,12,6);paint(g,ink,null);
  g.beginPath();g.roundRect(-92,17,Math.max(1,218*k.fuel),12,6);paint(g,k.burst?foam:peach,null);
  g.restore();
}
