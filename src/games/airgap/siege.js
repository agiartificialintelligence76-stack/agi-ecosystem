import { W, H } from './physics.js';
import { len } from './dmath.js';

export function siege(match) {
  match.ice = [0,1].map(side => ({
    side, catch:false, held:null, cooldown:0, wind:0, offset:0, shattered:0,
    blocks: [0,1,2].map(i => ({ i, x:W/2+(i-1)*97, y:side ? 41 : H-41, hp:1 })),
  }));
}
export function restore(match,side) {
  const fort=match.ice[side];
  for(const b of fort.blocks) b.hp=1;
}

// A draw from the catch point steers the launch. Preview uses the same slope.
export function fireLine(match,fort) {
  const side=fort.side;
  const m=match.mallets[side], dx=m.x-fort.offset;
  const aim=Math.max(-1,Math.min(1,dx/125));
  const target=match.ice[1-side].blocks[1];
  const dir=side?1:-1;
  const y=m.y+dir*(m.r+30);
  const vx=target.x+aim*226-m.x;
  const vy=target.y-y;
  const scale=(1350 + Math.min(1,fort.wind)*1050)/Math.max(1,len(vx,vy));
  return { x:m.x,y,vx:vx*scale,vy:vy*scale, tx:m.x+vx,ty:target.y };
}

export function tether(match,dt) {
  for(const f of match.ice) {
    const m=match.mallets[f.side];
    f.cooldown = Math.max(0,f.cooldown-dt);
    if (!match.pucks.includes(f.held)) f.held=null;
    if (!f.held && f.catch && !f.cooldown) {
      for (const p of match.pucks) {
        if (p.lost || p.ghost>0 || len(p.x-m.x,p.y-m.y) > m.r+78) continue;
        if ((p.y-H/2)*(m.y-H/2) < 0) continue;
        f.held=p; p.hot=false; f.wind=0; f.offset=m.x;
        match.ev.push({type:'freeze',side:f.side,x:p.x,y:p.y});
        break;
      }
    }
    if (!f.held) continue;
    f.wind += dt;
    const p=f.held, ray=fireLine(match,f);
    p.x=ray.x; p.y=ray.y; p.vx=0; p.vy=0;
    p.ghost=dt*2;
    if (!f.catch || f.wind>=1.35) {
      f.cooldown=3.2;
      p.striker=match.last=f.side;
      p.banked=false;
      p.ghost=0;
      p.vx=ray.vx; p.vy=ray.vy;
      p.hot = f.wind>=.68;
      f.held=null;
      match.ev.push({type:'hit',side:f.side,puck:p.id,speed:len(p.vx,p.vy),x:p.x,y:p.y});
    }
  }
}

// A regular shot chips an ice face and rebounds. Charged shots bore through.
// Breaking the last block scores the point and forces a fresh serve.
export function breakIce(match,p) {
  if (p.ghost>0 || p.lost || !p.vy) return -1;
  const side=p.vy<0?1:0, f=match.ice[side];
  if (Math.abs(p.y-f.blocks[0].y)>53) return -1;
  for(const b of f.blocks) {
    if (!b.hp || Math.abs(p.x-b.x)>62) continue;
    b.hp=0; p.chipPoint=1-side;
    f.shattered++;
    match.ev.push({type:'shatter',side:1-side,x:b.x,y:b.y,hot:p.hot});
    if (!p.hot) {
      p.vy=-Math.sign(p.vy)*Math.max(720,Math.abs(p.vy)*.9);
      p.y=b.y+(side?54:-54);
    }
    p.hot=false;
    if (f.blocks.every(b=>!b.hp)) return 1-side;
    break;
  }
  return -1;
}
