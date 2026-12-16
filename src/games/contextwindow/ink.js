// The dragon koi grows a bead of ink for each token. Keep her face on the
// leading cell and the tail on the last bead, even when the two ends swap.
import { TAU } from '../kit/fx.js';
import { cast } from '../kit/cast.js';

const river = cast('contextwindow');

function ellipse(c,x,y,w,h,fill,rot=0) {
  c.beginPath();c.ellipse(x,y,w,h,rot,0,TAU);
  c.fillStyle=fill;c.fill();
}
export function lilies(c,L,t) {
  const {cell:d,bx,by,bw,bh}=L;
  c.save();
  for(const [u,v,k] of [[0,.04,1.83],[.114,.02,.84],[.95,.87,1.2],[1,.97,1.65],[.83,.97,.7],[0,.89,1],[.01,.79,.63],[1,.28,1.1],[.99,.14,.52]]) {
    c.save(); c.translate(bx+u*bw,by+v*bh); c.scale(d*k,d*k*.82); c.rotate(v*10);
    if (river.draw(c, 4, 0, 0, 2.1)) { c.restore(); continue; }
    for(const [y,fill] of [[.12,'#071f3e80'],[0,'#208678']]) {
      c.beginPath();c.moveTo(0,y);c.arc(0,y,1,.3,6.1);c.fillStyle=fill;c.fill();
    }
    for(let i=.42;i<6;i+=.48) {
      c.strokeStyle='#64dcb150';c.lineWidth=.022;
      c.beginPath();c.moveTo(0,0);c.lineTo(.96*Math.cos(i),.96*Math.sin(i));c.stroke();
    }
    c.restore();
  }
  for (const [x,y] of [[.05,.075],[.925,.922]]) {
    c.save();c.translate(bx+x*bw,by+y*bh);c.scale(d,d*.83);
    if (river.draw(c, 3, 0, 0, 1.75 + .05*Math.cos(2*t))) { c.restore(); continue; }
    for(let i=0;i<12;i++) {
      const a=i*2.4+t*.05,r=1-i*.055;
      ellipse(c,r*.4*Math.cos(a),r*.4*Math.sin(a),.44*r,.24*r,i<6?'#fd89a8':'#ffd8cb',a);
    }
    ellipse(c,0,0,.17,.17,'#fbb341');c.restore();
  }
  for(let i=1;i<=29;i++) {
    const x=bx+(.5+.48*Math.sin(i*31+t*.16))*bw, y=by+((i*.317+t*.03)%1)*bh;
    ellipse(c,x,y,d*.15,d*.046,'#ffceb875',i+Math.sin(t));
  }
  c.restore();
}

// Use the same three swimming poses whole at rest and articulated around
// the train in motion. The pectoral fins end at 62% of each painting.
function swimPose(c, frame, tail, split) {
  c.save();
  c.rotate(Math.PI / 2);
  if (split) {
    c.beginPath();
    if (tail) c.rect(-1.5, 0, 3, 1.5);
    else c.rect(-1.5, -.72, 3, 1.83);
    c.clip();
  }
  const painted = river.draw(c, frame, 0, tail ? -.37 : .76, 2.85);
  c.restore();
  return painted;
}

export function brush(c,L,s,head,positions,color,glyph,t) {
  const {cell:d,bx,by}=L, r=s.river;
  c.save();
  let last=head;
  for (const p of r.points) {
    const x=bx+(p.x+.5)*d,y=by+(p.y+.5)*d;
    c.beginPath();c.moveTo(last.x,last.y);c.lineTo(x,y);
    c.strokeStyle='#ffe889b0';c.lineWidth=d*.14;
    if(Math.hypot(last.x-x,last.y-y)<d*2)c.stroke();
    ellipse(c,x,y,p.bloom?d*.39:d*.12,p.bloom?d*.39:d*.12,'#ffea9b');
    last={x,y};
  }
  if (!s.steps&&!r.points.length) {
    const x=head.x+d*(1+(t%2)*1.5);
    ellipse(c,x,head.y,d*.23,d*.23,'#fff7cb99');
    c.textAlign='center';c.font='bold '+Math.max(12,d*.49)+'px "AK Sans"';
    c.fillStyle='#fff5ca';c.fillText('Draw through all four',head.x+1.8*d,head.y-1.42*d);
  }
  const points=[head,...positions];
  const kick = Math.sin(t * (r.sailing ? 9 : 4));
  const pose = kick < -.5 ? 1 : kick > .5 ? 2 : 0;
  for(let i=points.length-1;i>0;i--) {
    const p=points[i],a=points[i-1], k=1-i/points.length;
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(a.y-p.y,a.x-p.x));
    c.scale(d,d);
    if(i===points.length-1 && !swimPose(c, pose, true, true)){
      c.save();c.rotate(.24*Math.cos(t*4));
      for(const sign of [-1,1]) {
        c.save();c.scale(1,sign);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-.42,-.21,-1.45,.8);
        c.quadraticCurveTo(-1,.78,-.54,.12);c.fillStyle='#ffeec7cc';c.fill();c.restore();
      }
      c.restore();
    }
    if(Math.hypot(a.y-p.y,a.x-p.x)<1.7*d)ellipse(c,.5,0,.84,.27+.12*k,'#fff3cc');
    const paint=color(s.body[i-1].c);
    ellipse(c,0,0,.49,.42,paint);
    ellipse(c,.05,-.3,.17,.05,'#ffffff75');
    c.restore();
    glyph(c,s.body[i-1].c,p.x,p.y,.25*d);
  }
  c.save();c.translate(head.x,head.y);c.rotate(Math.atan2(s.dir.y,s.dir.x));c.scale(d,d);
  if (swimPose(c, pose, false, s.body.length > 0)) {
    c.restore();
    // Keep the newest token readable even during tight right-angle turns.
    if (positions.length) {
      const p = positions[0], kind = s.body[0].c;
      ellipse(c,p.x,p.y,d*.47,d*.47,'#ffdf84');
      ellipse(c,p.x,p.y,d*.41,d*.41,color(kind));
      glyph(c,kind,p.x,p.y,d*.25);
    }
    c.restore();
    return;
  }
  for(const sign of [-1,1]) {
    c.save();c.scale(1,sign);c.beginPath();c.moveTo(-.05,.22);
    c.quadraticCurveTo(-.19,.91,-1.28,1+.15*Math.sin(t*5));c.quadraticCurveTo(-.46,.65,-.55,.14);
    c.fillStyle='#ffb573';c.fill();c.restore();
  }
  ellipse(c,-.17,0,1.04,.55,'#fff2d6');
  ellipse(c,-.77,-.08,.36,.33,'#ef7043');
  ellipse(c,.3,0,.27,.3,'#fa4d32');
  for(const side of [-1,1]){
    ellipse(c,.41,.34*side,.11,.11,'#182439');
    ellipse(c,.44,.345*side,.035,.035,'#fff');
    c.lineWidth=.035;c.strokeStyle='#fce1a0';c.beginPath();c.moveTo(.75,.13*side);c.quadraticCurveTo(1,.36*side,.63,.64*side);c.stroke();
  }
  c.restore();c.restore();
}
