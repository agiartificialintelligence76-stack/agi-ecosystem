import { pearl, pearlHit } from './rules.js';
import { REDUCED } from '../kit/env.js';

const rainbow = ['#ff859e','#ffd74e','#7effb1','#60dbff','#b49aff','#ff76cc'];
export function reef(g, L, st) {
  const t = REDUCED ? 0 : st.t;
  g.save();
  g.translate(L.ux(0), L.uy(0)); g.scale(L.s,L.s);
  g.fillStyle = '#79f6e512';
  for (let i = 0; i < 5; i++) {
    const x = i * 5 + Math.sin(t*.35+i);
    g.beginPath(); g.moveTo(x,0); g.lineTo(x+1.4,0);
    g.lineTo(x-5,27); g.lineTo(x-11,27); g.fill();
  }
  // Coral fans growing up from the launch bay.
  g.lineCap = 'round';
  for (const side of [1,-1]) {
    g.save();
    if (side < 0) {g.translate(22,0);g.scale(-1,1);}
    for (let i=0; i<9; i++) {
      const x = i * .68, y = 15 + i*.85 + Math.sin(i*63)*1.2;
      const sway = Math.sin(t+i) * .25;
      g.strokeStyle = ['#2b7f8b','#552f6e','#27637d'][i%3];
      g.lineWidth = .42;
      g.beginPath(); g.moveTo(x,27); g.bezierCurveTo(x+1,24,x-.9,21,x+sway,y); g.stroke();
      for (let j=0; j<3; j++) {
        const dx = (j%2 ? 1.2 : -.8), h = y + j*1.1;
        g.lineWidth = .29; g.beginPath(); g.moveTo(x, h + 2);
        g.quadraticCurveTo(x + dx, h + 1.4, x + dx + sway, h+.2); g.stroke();
      }
    }
    g.restore();
  }
  for (let i=0; i<11; i++) {
    const x=(t*.62 + i*7.26) % 29 - 3, y=10+Math.sin(t*.44 + i)*1.2+(i*2.67)%9;
    g.fillStyle='#75f6e23f'; g.beginPath(); g.ellipse(x,y,.58,.22,0,0,Math.PI*2);
    g.moveTo(x-.27,y); g.lineTo(x-.9,y-.28);g.lineTo(x-.9,y+.28);g.fill();
    g.strokeStyle='#b6ffff4e';g.lineWidth=.05;
    g.beginPath();g.arc(i*5.92%22,25-((t*.74+i*13)%25),.1+(i%3)*.11,0,2*Math.PI);g.stroke();
  }
  g.restore();
}

export function pearlGate(g, L, st) {
  const p = st.game && pearl(st.game);
  if (!p) return;
  const active = pearlHit(st.game, st.guide);
  g.save(); g.translate(L.ux(p.x),L.uy(p.y));g.scale(L.s,L.s);
  if (!REDUCED) g.rotate(st.t*.9);
  g.beginPath();g.arc(0,0,p.r,0,2*Math.PI);
  g.fillStyle = active ? '#ffd6597d' : '#110f3a88'; g.fill();
  g.strokeStyle = '#17102d'; g.lineWidth = .46; g.stroke();
  g.lineWidth = active ? .34 : .22;
  for(let i=0;i<6;i++) {
    g.beginPath();g.arc(0,0,p.r,i*Math.PI/3,(i+1)*Math.PI/3+.03);
    g.strokeStyle=rainbow[i];g.stroke();
  }
  g.fillStyle = '#fff7e3';
  g.beginPath();
  for (let i=0; i<8; i++) {
    const a=i*Math.PI/4, r = i % 2 ? .21 : .68;
    g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  g.fill();g.restore();
}
