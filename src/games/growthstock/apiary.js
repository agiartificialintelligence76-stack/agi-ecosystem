import { act, growing, plotXY, barnCap, barnCount } from './sim.js';
import { CROPS } from './crops.js';

export const ROYAL_JELLY_DUR = 14;

function updateDistinct(h) {
  h.distinctCrops = new Set(h.route.map((q) => q.crop)).size;
}

// The path stores planting instructions, not references to mutable soil.
export function startHive(s) {
  const seeds = s.cfg.seasonAt(1).crops;
  const hive = {
    x: 2.5, y: 2.5, t: 0, angle: 0, wait: 0, route: [], to: 0,
    nectar: [], blooms: 0, trail: [], bursts: [], sleep: 0,
    royalJelly: 0, royalMax: ROYAL_JELLY_DUR, royalMult: 1,
    hybridBlooms: 0, royalBonusShares: 0, distinctCrops: 0, hybridPlots: [],
  };
  for(const [i,k] of [[11,0],[12,1],[13,2]]) {
    Object.assign(s.plots[i], {crop:seeds[k],w:1,g:k===1?1:.62,bornH:s.h});
    routeBee(hive,s,i,seeds[k]);
  }
  hive.to=1;
  hive.wait=.6;
  return hive;
}

export function routeBee(h,s,i,crop,op='append') {
  if(!s.plots[i]?.open || !CROPS[crop])return false;
  if(op==='replace'){ h.route=[];h.to=0; }
  const j=h.route.findIndex(q=>q.i===i);
  if(j<0)h.route.push({i,crop});
  else if(op==='toggle' && crop===h.route[j].crop) {
    h.route.splice(j,1);
    if(j<h.to)h.to--;
    h.to%=h.route.length||1;
  } else h.route[j].crop=crop;
  updateDistinct(h);
  return true;
}

export function fly(h,s,dt) {
  h.t+=dt;
  h.trail=h.trail.filter(q=>(q.age+=dt)<.58);
  h.bursts=h.bursts.filter(q=>(q.age+=dt)<.68);
  if (h.royalJelly > 0) {
    h.royalJelly = Math.max(0, h.royalJelly - dt);
    if (!s.over) {
      for (const idx of h.hybridPlots) {
        const soil = s.plots[idx];
        if (soil && growing(soil)) soil.g = Math.min(0.999, soil.g + dt * 0.042 * h.royalMult);
      }
    }
    if (h.royalJelly <= 0) {
      h.royalJelly = 0;
      h.royalMult = 1;
      h.hybridPlots = [];
    }
  }
  const dest=h.route[h.to];
  if(!dest || s.over || (h.wait-=dt)>0)return;
  const {i,crop}=dest,{x,y}=plotXY(i);
  const dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy),speed=(h.royalJelly>0?6.4:h.nectar.length===2?6:4)*dt;
  if(d>speed) {
    h.x+=dx*speed/d;h.y+=dy*speed/d;
    if(Math.abs(dx)>.01)h.angle=dx>0?0:1;
    if(!h.trail.length||h.trail.at(-1).age>.032)h.trail.push({x:h.x,y:h.y,age:0,gold:h.royalJelly>0});
    return;
  }

  h.x=x;h.y=y;h.wait=h.royalJelly>0?.26:.31;
  h.to=(h.to+1)%h.route.length;
  const p=s.plots[i],sel=s.sel,flower=p.rot?null:p.crop;
  s.sel=crop;
  const outcome=act(s,i);
  s.sel=sel;
  if (outcome?.type === 'harvest' && h.royalJelly > 0 && h.royalMult > 1) {
    const boosted = Math.max(outcome.n + 1, Math.round(outcome.n * h.royalMult));
    const room = Math.max(0, barnCap(s) - barnCount(s));
    const extra = Math.min(boosted - outcome.n, room);
    if (extra > 0) {
      s.barn.items[outcome.crop].push({ n: extra });
      s.stats.harvested += extra;
      s.stats.byCrop[outcome.crop] = (s.stats.byCrop[outcome.crop] || 0) + extra;
      s.stats.peakBarn = Math.max(s.stats.peakBarn, barnCount(s));
      h.royalBonusShares += extra;
      outcome.royalExtra = extra;
      outcome.royalMult = h.royalMult;
    }
  }
  if(!flower||outcome?.type==='full')return outcome;
  // A closed route through 3+ distinct varieties creates a Golden Hybrid Bloom & Royal Jelly Bonus.
  if(!h.nectar.includes(flower))h.nectar.push(flower);
  if(h.nectar.length===3){
    h.nectar=[];h.blooms++;
    const varieties = new Set(h.route.map((q) => q.crop)).size;
    const hybrid = varieties >= 3;
    const nextMult = hybrid ? (varieties >= 4 || h.royalJelly > 0 ? 2 : 1.5) : 1;
    if (hybrid) {
      h.hybridBlooms++;
      h.royalMult = nextMult;
      h.royalJelly = h.royalMax;
      h.hybridPlots = h.route.map((q) => q.i);
    }
    const growBoost = hybrid ? (nextMult >= 2 ? 0.22 : 0.16) : 0.10;
    for(const q of h.route){
      const soil=s.plots[q.i];
      const c=plotXY(q.i);
      if(growing(soil)) {
        soil.g=Math.min(.999,soil.g+growBoost);
        soil.w=1;
      }
      h.bursts.push({...c,age:0,hybrid});
    }
    return {type:'bloom',i,hybrid,mult:nextMult,varieties,royalExtra:outcome?.royalExtra||0};
  }
  return outcome;
}

export function demoRoute(h,s){
  if(h.sleep>h.t)return;
  const loop=[[6,7,8,13,18,17,16,11,12],[11,7,13,17],[6,8,12,18,16]];
  const pattern=loop[Math.floor(h.t/3.8)%loop.length], ids=s.cfg.seasonAt(1).crops;
  pattern.forEach((i,k)=>routeBee(h,s,i,ids[k%3],k?'append':'replace'));
  h.sleep=h.t+3.8;
}

import { cast } from '../kit/cast.js';
const bee = cast('growthstock');
const ink='#483128';
function oval(c,x,y,w,h,color,line=.026,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  if(line){c.strokeStyle=ink;c.lineWidth=line;c.stroke()}
}
function flower(c,x,y,color) {
  for(let i=0;i<5;i++)oval(c,x+.092*Math.sin(i*1.257),y-.092*Math.cos(i*1.257),.072,.072,color,.014);
  oval(c,x,y,.058,.058,'#ffde5c',.014);
}
export function drawHive(c,L,h,reduced){
  const {cell,gx,gy,dpr}=L;
  const royal = (h.royalJelly || 0) > 0;
  c.save();c.setTransform(dpr*cell,0,0,dpr*cell,dpr*gx,dpr*gy);
  c.lineCap='round';c.lineJoin='round';
  const waypoints=h.route.map(({i})=>plotXY(i));
  if(waypoints.length>1){
    if (royal) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      waypoints.forEach(({x,y})=>c.lineTo(x,y+.25));c.closePath();
      c.lineWidth=.17;c.strokeStyle='rgba(255, 214, 72, 0.34)';c.stroke();
      c.restore();
    }
    c.beginPath();
    waypoints.forEach(({x,y})=>c.lineTo(x,y+.25));c.closePath();
    c.lineWidth=.088;c.strokeStyle=royal?'#8c4c12bb':'#48252199';c.stroke();
    c.lineWidth=.048;c.setLineDash([.085,.088]);c.lineDashOffset=reduced?0:-h.t*(royal?.8:.45);
    c.strokeStyle=royal?'#ffe978':'#fff28c';c.stroke();c.setLineDash([]);
  }
  waypoints.forEach(({x,y},k)=>{
    const seed=CROPS[h.route[k].crop];
    flower(c,x-.29,y+.24,seed.color);
  });
  if(!reduced) {
    // Glowing golden pollen trail behind the bee
    for(const p of h.trail) {
      const life = Math.max(0, 1 - p.age / 0.58);
      c.save();
      c.globalCompositeOperation = 'lighter';
      oval(c,p.x,p.y-.2,(.095*life),(.095*life),p.gold?'rgba(255, 214, 72, 0.42)':'rgba(255, 238, 130, 0.3)',0);
      c.restore();
      oval(c,p.x,p.y-.2,.054*life,.054*life,p.gold?'#ffe066':'#fff9a5',0);
    }
    for(const p of h.bursts)for(let i=0;i<8;i++){
      const a=i*6.28/8,r=.16+p.age*.72;
      oval(c,p.x+r*Math.sin(a),p.y+r*Math.cos(a)-p.age*.45,.046,.085,p.hybrid?(i%2?'#ffe259':'#fff7c2'):(i%2?'#93f4ff':'#ffde48'),.012,a);
    }
  }
  const t=reduced?0:h.t;
  // The bee is composed in plot space so its face stays readable as the field scales.
  oval(c,h.x,h.y+.13,.32,.09,'#39261855',0);
  const y = Math.max(.55 - gy / cell, h.y - .23 + Math.sin(t * 5) * .044);
  if (royal) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    oval(c, h.x, y, .58, .58, 'rgba(255, 218, 88, 0.28)', 0);
    c.restore();
  }
  c.translate(h.x, y);
  c.scale(h.angle ? -1 : 1, 1);
  c.rotate(Math.sin(t*8)*.06);
  const collecting = h.wait > 0;
  const full = h.bursts.length > 0;
  const frame = full ? 3 : collecting ? 2 : Math.floor(t * 14) % 2;
  if (!bee.draw(c, frame, 0, -.08, .93)) drawWorker(c, t);
  if (h.angle) c.scale(-1, 1);
  // The pollen sockets stay below the flight path and read left to
  // right regardless of which way the bee is currently travelling.
  for(let k=0;k<3;k++)oval(c,(k-1)*.17,.35,.075,.075,CROPS[h.nectar[k]]?.color||(royal?'#ffe175':'#f2ebe1'),.02);
  c.restore();
}

function drawWorker(c, t) {
  for(const side of [-1,1])oval(c,-.04+side*.13,-.24,.107,.213,'#e3fdff',.025,side*(.55+Math.sin(t*28)*.39));
  for(const x of [-.18,.06,.21])oval(c,x,.15,.036,.064,ink,0);
  oval(c,-.07,0,.3,.21,'#ffb625',.036);
  for(const x of [-.24,-.09])oval(c,x,0,.052,x<-.12?.168:.201,ink,0,-.09);
  oval(c,.16,-.05,.212,.232,'#ffe55d',.038);
  for(const x of [.13,.28]){
    oval(c,x,-.07,.029,.053,ink,0);
    oval(c,x,-.089,.014,.013,'#fff',0);
    oval(c,x,.002,.046,.021,'#ff8b58',0);
    oval(c,x,-.3,.02,.084,ink,0,.25);
    oval(c,x+.016,-.381,.039,.034,ink,0);
  }
  c.beginPath();c.arc(.201,-.002,.037,0,Math.PI);c.strokeStyle=ink;c.lineWidth=.017;c.stroke();
}
