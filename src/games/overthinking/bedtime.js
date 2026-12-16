import { trajectory } from './moon.js';
import { REDUCED } from '../kit/env.js';
import { TAU, roundRect, star } from '../kit/fx.js';
import { lightOf } from './art.js';

const ink='#36224c',cream='#fff8de',yellow='#ffcb55';
function dot(g,x,y,r,c) {
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();
}

import { cast } from '../kit/cast.js';
const luna = cast('overthinking');

function sleeper(g,t,charged) {
  g.save();
  const gold=charged?'#95ffe3':yellow;
  dot(g,0,.085,1.01,ink);
  dot(g,0,0,1,cream);
  dot(g,0,.05,.91,gold);
  dot(g,-.13,-.1,.8,charged?'#cafff0':'#ffe887');
  for(const [x,y,r] of [[-.52,-.32,.09],[.58,-.29,.13],[.48,-.5,.045],[-.1,.53,.075]])dot(g,x,y,r,'#a9554926');
  g.lineCap='round';g.lineWidth=.082;g.strokeStyle=ink;
  for(const side of [-1,1]) {
    dot(g,side*.53,.2,.14,'#ff9282');
    g.beginPath();g.arc(.35*side,-.075,.17,.14*Math.PI,.86*Math.PI);g.stroke();
  }
  g.beginPath();g.arc(0,.21,.12,.12*Math.PI,.88*Math.PI);g.stroke();
  // Soft striped nightcap with a bobbing pom.
  g.rotate(.13*Math.sin(t*4));
  g.beginPath();
  g.moveTo(-.92,-.37);g.bezierCurveTo(-.71,-1.55,.82,-1.61,1.3,-.65);
  g.lineTo(.8,-.76);g.lineTo(.81,-.36);g.closePath();g.fillStyle='#9962e4';g.fill();g.stroke();
  g.save();g.clip();g.strokeStyle='#7238b7';g.lineWidth=.19;
  for(let j=-2;j<=2;j++){g.beginPath();g.moveTo(j*.45,-.4);g.lineTo(j*.45+.34,-1.5);g.stroke();}
  g.restore();
  roundRect(g,-.97,-.72,1.9,.39,.19);g.fillStyle=cream;g.fill();g.stroke();
  dot(g,1.29,-.65,.29,ink);dot(g,1.29,-.65,.22,cream);
  g.restore();
}

export function billiards(R,S,o) {
  const {ctx:g,L,time}=R;
  const t=REDUCED ? 0 : time, s=L.sc,m=S.moon;
  g.save();g.translate(L.fx,L.fy);g.scale(s,s);
  g.lineJoin='round';g.lineCap='round';
  g.setLineDash([.09,.27]);g.lineWidth=.079;
  g.strokeStyle=m.ready?'#76ffd9':'#fff8db70';
  roundRect(g,.22,.22,S.W-.44,S.H-.44,.9);g.stroke();g.setLineDash([]);
  for(const b of m.balls) {
    const trail=b.trail;
    for(let i=1;i<trail.length;i++) {
      const u=i/trail.length,v=trail[i];
      if(REDUCED && u<.8)continue;
      const palette=o.colors;
      g.globalAlpha=.87*u;
      g.beginPath();g.moveTo(trail[i-1].x,trail[i-1].y);g.lineTo(v.x,v.y);
      g.strokeStyle=b.kind?lightOf(b.kind):palette[i%palette.length]||yellow;g.lineWidth=1.1*u;g.stroke();
      g.strokeStyle=cream;g.lineWidth=.32*u;g.stroke();
    }
  }
  g.globalAlpha=1;
  const preview=trajectory(S);
  if(preview.length) {
    g.save();
    g.setLineDash([.11,.39]);g.lineDashOffset=-t*2;
    g.strokeStyle=cream;g.lineWidth=.13;
    g.beginPath();for(const p of preview) g.lineTo(p.x,p.y);g.stroke();
    g.setLineDash([]);
    for(const p of preview.slice(1)){
      g.fillStyle=yellow;star(g,p.x,p.y,.48,.21,5);g.fill();
    }
    g.restore();
  }
  for(const b of m.balls.length ? m.balls : [m]) {
    g.save();g.translate(b.x,b.y);
    const aura=g.createRadialGradient(0,0,.8,0,0,2.2);
    aura.addColorStop(0,'#ffd491ad');aura.addColorStop(1,'#ffe69100');
    dot(g,0,0,2.2,aura);
    if(b.kind)dot(g,0,0,1.19,lightOf(b.kind));
    if (!m.balls.length) {
      for(let j=0;j<3;j++){
        const a=t+j*TAU/3;g.fillStyle=m.ready?'#64ffd0':cream;
        star(g,1.59*Math.cos(a),1.59*Math.sin(a),.26,.11,4);g.fill();
      }
      g.rotate(Math.sin(t*2)*.14);
    } else g.rotate(.2*b.vx*Math.sin(t*9));
    // Centre the painted disc on the physics ball. The pom extends
    // beyond the edge of the disc, and never counts as a collision.
    const charged = m.ready || m.balls.length > 1;
    const awake = m.aim || m.balls.length;
    const frame = charged ? (awake ? 2 : 3) : awake ? 1 : 0;
    if (!luna.draw(g, frame, .31, -.24, 2.68)) sleeper(g,t,charged);
    g.restore();
  }
  g.restore();
}
