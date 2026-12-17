import { trajectory } from './moon.js';
import { REDUCED } from '../kit/env.js';
import { TAU, roundRect, star, drawGlow, rgba } from '../kit/fx.js';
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
  const lucidHot = (m.lucidT || 0) > 0;
  g.save();g.translate(L.fx,L.fy);g.scale(s,s);
  g.lineJoin='round';g.lineCap='round';
  // Velvety celestial billiard table cushion rail
  g.setLineDash([.11,.26]);g.lineWidth=lucidHot ? .11 : .082;
  g.strokeStyle=lucidHot ? '#ffe066cc' : m.ready?'#76ffd9':'#fff8db78';
  roundRect(g,.22,.22,S.W-.44,S.H-.44,.9);g.stroke();g.setLineDash([]);
  // Luminous constellation arcs linking cleared thoughts
  if (m.arcs?.length) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const arc of m.arcs) {
      const a = Math.max(0, Math.min(1, arc.life / arc.max));
      const col = arc.gold ? '#ffe169' : '#9eeeff';
      g.strokeStyle = rgba(col, 0.32 * a);
      g.lineWidth = 0.28;
      g.beginPath(); g.moveTo(arc.x1, arc.y1); g.lineTo(arc.x2, arc.y2); g.stroke();
      g.strokeStyle = rgba('#fffaf0', 0.85 * a);
      g.lineWidth = 0.08;
      g.beginPath(); g.moveTo(arc.x1, arc.y1); g.lineTo(arc.x2, arc.y2); g.stroke();
      for (const [px, py] of [[arc.x1, arc.y1], [arc.x2, arc.y2]]) {
        g.fillStyle = rgba(col, 0.9 * a);
        star(g, px, py, 0.34 * a, 0.14 * a, 4, t * 2); g.fill();
      }
    }
    g.restore();
  }
  for(const b of m.balls) {
    const trail=b.trail;
    for(let i=1;i<trail.length;i++) {
      const u=i/trail.length,v=trail[i];
      if(REDUCED && u<.8)continue;
      const palette=o.colors;
      g.globalAlpha=.87*u;
      g.beginPath();g.moveTo(trail[i-1].x,trail[i-1].y);g.lineTo(v.x,v.y);
      g.strokeStyle=lucidHot || (b.bounced || 0) > 0 ? '#ffe066' : b.kind?lightOf(b.kind):palette[i%palette.length]||yellow;
      g.lineWidth=(lucidHot ? 1.35 : 1.1)*u;g.stroke();
      g.strokeStyle=cream;g.lineWidth=.34*u;g.stroke();
    }
  }
  g.globalAlpha=1;
  // Glowing dotted lunar trajectory sightline with bounce prediction sparkle
  const preview=trajectory(S);
  if(preview.length) {
    g.save();
    for (let i = 1; i < preview.length; i++) {
      const p0 = preview[i - 1], p1 = preview[i];
      const bankedSeg = i >= 2;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.setLineDash([.14, .34]); g.lineDashOffset = -t * 2.4;
      g.strokeStyle = bankedSeg ? 'rgba(255, 224, 102, 0.45)' : 'rgba(176, 226, 255, 0.34)';
      g.lineWidth = bankedSeg ? .34 : .26;
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
      g.restore();
      g.setLineDash([.12, .36]); g.lineDashOffset = -t * 2.4;
      g.strokeStyle = bankedSeg ? '#ffe26a' : cream;
      g.lineWidth = bankedSeg ? .14 : .12;
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    }
    g.setLineDash([]);
    for (let i = 1; i < preview.length; i++) {
      const p = preview[i];
      const isBounce = i < preview.length - 1;
      drawGlow(g, p.x, p.y, isBounce ? 1.35 : 0.9, isBounce ? '#ffe066' : '#a8e8ff', isBounce ? 0.55 : 0.38);
      g.fillStyle = isBounce ? '#ffe266' : '#d6f4ff';
      star(g, p.x, p.y, isBounce ? .58 + .08 * Math.sin(t * 7 + i) : .42, isBounce ? .24 : .18, 5, t * (isBounce ? 1.6 : 0.8)); g.fill();
      if (isBounce) {
        g.fillStyle = '#ffffff';
        star(g, p.x, p.y, .28, .1, 4, -t * 2.2); g.fill();
      }
    }
    g.restore();
  }
  for(const b of m.balls.length ? m.balls : [m]) {
    g.save();g.translate(b.x,b.y);
    const aura=g.createRadialGradient(0,0,.8,0,0,lucidHot ? 2.8 : 2.2);
    aura.addColorStop(0,lucidHot ? '#ffe878d0' : '#ffd491ad');aura.addColorStop(1,'#ffe69100');
    dot(g,0,0,lucidHot ? 2.8 : 2.2,aura);
    if(b.kind)dot(g,0,0,1.19,lightOf(b.kind));
    if (!m.balls.length) {
      for(let j=0;j<3;j++){
        const a=t+j*TAU/3;g.fillStyle=lucidHot ? '#ffe066' : m.ready?'#64ffd0':cream;
        star(g,1.59*Math.cos(a),1.59*Math.sin(a),.28,.12,4);g.fill();
      }
      g.rotate(Math.sin(t*2)*.14);
    } else g.rotate(.2*b.vx*Math.sin(t*9));
    // Centre the painted disc on the physics ball. The pom extends
    // beyond the edge of the disc, and never counts as a collision.
    const charged = lucidHot || m.ready || m.balls.length > 1;
    const awake = m.aim || m.balls.length;
    const frame = charged ? (awake ? 2 : 3) : awake ? 1 : 0;
    if (!luna.draw(g, frame, .31, -.24, 2.68)) sleeper(g,t,charged);
    g.restore();
  }
  g.restore();
}
