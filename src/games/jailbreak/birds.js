import { cast } from '../kit/cast.js';
import { target } from './flock.js';
const chick = cast('jailbreak');
const colors=['#ffd13b','#60f2d6','#ff7397','#9de4ff'];
const ink='#1e123d';
function bird(g,id,t) {
  const call = t && (t + id * .6) % 2.4 > 2.13;
  if (chick.draw(g, call ? 1 : 0, 0, 0, 24)) return;
  g.save();
  g.fillStyle=ink; g.lineJoin='round';
  function egg(x,y,w,h,color,rot=0) {
    g.beginPath();g.ellipse(x,y,w,h,rot,0,Math.PI*2);g.fillStyle=color;g.fill();
    g.strokeStyle=ink;g.lineWidth=1.7;g.stroke();
  }
  const body=colors[(id-1)%4];
  egg(-2,-8,2,5,body,-.44);egg(1,-8,2,4,body,.52);
  egg(0,1,10,9,body); egg(1,5,6,4,'#fff4db');
  for(const k of [-1,1]){
    egg(k*9,2,3,5,body,k*(1.5+Math.sin(t*19+id)*.75));
    egg(k*4,-2,2.9,3.6,'#fff');egg(k*4,-1,1,1.6,ink);
  }
  g.fillStyle='#ff8431';g.beginPath();g.moveTo(-4,1);g.lineTo(0,5);g.lineTo(4,1);g.lineTo(0,-1);g.closePath();g.fill();g.stroke();
  g.restore();
}
export function drawFlock(g,s,reduced) {
  const f=s.flock, t=reduced?0:s.t, b=s.balls[0], k=target(s);
  g.save();
  if(f.full && b && (k || s.boss)){
    const x=k?k.x+k.w/2:s.boss.x, y=k?k.y+k.h/2:s.boss.y;
    g.save();g.setLineDash([3,9]);g.lineCap='round';g.lineDashOffset=t*35;
    g.strokeStyle='#fff292c4';g.lineWidth=3;
    g.beginPath();g.moveTo(b.x,b.y);g.lineTo(x,y);g.stroke();g.restore();
  }
  for(const cell of s.bricks){
    if(!cell.alive || !cell.captive) continue;
    g.save();g.translate(cell.x+cell.w/2,cell.y+cell.h/2);
    g.fillStyle='#281759';g.strokeStyle=cell===k?'#fff451':'#f8ad46';g.lineWidth=2.7;
    g.beginPath();g.roundRect(-15,-12,30,25,[11,11,2,2]);g.fill();g.stroke();
    bird(g,cell.captive,t);
    for (const dx of [-10,10]) {
      g.fillStyle='#ffffeb';g.fillRect(dx-1,-10,2.5,22);
    }
    if(cell===k && f.full) {
      g.beginPath();g.arc(0,0,20+Math.sin(t*4),0,Math.PI*2);g.stroke();
      g.fillStyle='#fff451';g.beginPath();g.moveTo(-8,-31);g.lineTo(8,-31);g.lineTo(0,-23);g.closePath();g.fill();
    }
    g.restore();
  }
  for(const j of f.jets){
    g.save();const age=j.age;
    g.translate(j.x+Math.sin(age*4)*(j.id%2?-42:42),j.y+age*(182-255*age));
    const fly = !reduced && Math.floor(age * 9) % 2;
    const size = 24 + Math.min(1, age * 4) * 38;
    if (j.id % 2) g.scale(-1, 1);
    if (!chick.draw(g, fly ? 3 : 2, 0, 0, fly ? size * 1.2 : size)) bird(g,j.id,t);
    g.restore();
  }
  const p=s.paddle;
  // Keep the rider and dash prompt together at both walls.
  const deck = Math.max(60, Math.min(s.W - 60, p.x));
  g.translate(deck + 15, p.y + 28);
  const pose = f.full ? (Math.floor(t * 6) % 2 ? 3 : 2) : p.stun ? 1 : 0;
  chick.draw(g, pose, -56, 0, pose === 3 ? 37 : 31);
  const color=f.full?'#92fff3':'#ffce65';
  g.fillStyle=ink; g.beginPath();g.roundRect(-40,-9,80,18,8);g.fill();
  g.fillStyle=color;g.font='900 10px "AK Display",sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(f.full?'DASH READY':'CATCH ME',0,1);
  g.restore();
}
