// Enamel signs, letter wagons, warm station lanterns, electrified rail wake, and a tiny red steam engine.
import { cast } from '../kit/cast.js';
import { drawGlow, rgba } from '../kit/fx.js';
const train = cast('packetloss');
const ink='#21143e', paper='#fff6cf', red='#ff4668', mint='#46ffe0', gold='#ffbc37';
function box(c,x,y,w,h,r,color,l=1.35){
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=color;c.fill();if(l){c.lineWidth=l;c.strokeStyle=ink;c.stroke();}
}
function wheel(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
export function railArt(c,S,X,Y,s,still){
  const f=S.express, t=still?0:S.clock;
  // Electrified neon rail wake left behind during Bullet Express Overdrive
  if (f.wake?.length) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < f.wake.length; i++) {
      const w = f.wake[i];
      const frac = Math.max(0, w.life / (w.max || 3));
      const wx = X(w.x), wy = Y(w.y);
      drawGlow(c, wx, wy, s * (0.95 + 0.25 * Math.sin(t * 14 + i)), i % 2 ? mint : gold, 0.42 * frac);
      if (i > 0) {
        const prev = f.wake[i - 1];
        if (Math.abs(prev.x - w.x) < 2 && Math.abs(prev.y - w.y) < 2) {
          const px = X(prev.x), py = Y(prev.y);
          const jitter = still ? 0 : Math.sin(t * 28 + i * 2.3) * s * 0.14;
          c.strokeStyle = rgba(mint, 0.78 * frac);
          c.lineWidth = Math.max(1.8, s * 0.14 * frac);
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo((px + wx) * 0.5 + jitter, (py + wy) * 0.5 - jitter);
          c.lineTo(wx, wy);
          c.stroke();
          c.strokeStyle = rgba(paper, 0.75 * frac);
          c.lineWidth = Math.max(1, s * 0.055 * frac);
          c.stroke();
        }
      }
    }
    c.restore();
  }
  // Animated spark-trail wake behind the express locomotive and cars
  if (!still && S.player.moving && f.history.length > 3) {
    const hot = f.bullet > 0 || f.rush > 0;
    const len = Math.min(f.history.length - 1, hot ? 18 : 10);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= len; i++) {
      const p = f.history[i];
      const a = (1 - i / (len + 1)) * (hot ? 0.85 : 0.42);
      const spx = X(p.x) + Math.sin(t * 22 + i * 1.9) * s * 0.14;
      const spy = Y(p.y) + Math.cos(t * 19 + i * 2.1) * s * 0.14;
      c.fillStyle = rgba(f.bullet > 0 ? mint : gold, a);
      c.beginPath(); c.arc(spx, spy, s * (hot ? 0.12 : 0.075) * (1 - i / (len + 2)), 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  for(const [i,st] of f.stops.entries()){
    const sx = X(st.x), sy = Y(st.y);
    // Warm station lantern halo (amber gold unserved, glowing mint when served)
    const pulse = still ? 0 : Math.sin(t * 4.5 + i * 1.3) * 0.14;
    drawGlow(c, sx, sy, s * (st.served ? 1.05 : 1.55 + pulse), st.served ? mint : gold, st.served ? 0.25 : (f.cars >= 2 ? 0.5 : 0.34));
    c.save();c.translate(sx,sy);c.scale(s/20,s/20);
    if(st.served)c.globalAlpha=.68;
    box(c,-8,-10,3.5,19,1.5,paper);
    box(c,-10,6,17,4,1.5,st.served?mint:gold);
    c.translate(0,st.served?0:Math.sin(t*5+i)*1.5);
    box(c,-7,-17,20,19,3,st.served?mint:red,2);
    c.fillStyle=st.served?ink:paper;c.font='900 13px "AK Display",sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText(st.served?'✓':String(i+1),3,-7);
    if(!st.served&&f.cars>=2){
      c.strokeStyle=gold;c.lineWidth=2.2;c.beginPath();c.arc(1,-3,16+Math.sin(t*6)*1.9,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  for(let i=f.cars;i>=1;i--){
    const p=f.history[Math.min(f.history.length-1,i*5)];
    c.save();c.translate(X(p.x),Y(p.y));c.scale(s/21,s/21);
    c.rotate(p.dir%2 ? 0 : Math.PI/2);
    if (train.draw(c, 3, 0, 0, 24)) {
      c.restore();
      continue;
    }
    box(c,-10,-6,20,14,3,gold);
    box(c,-8,-8,16,13,2,paper);
    c.lineWidth=1.6;c.strokeStyle=red;c.beginPath();c.moveTo(-8,-7);c.lineTo(0,0);c.lineTo(8,-7);c.stroke();
    wheel(c,-5,8,2,ink);wheel(c,5,8,2,ink);
    c.restore();
  }
}
export function wheels(c,S,x,y,s,still){
  const f=S.express, p=S.player, t=still?0:S.clock;
  const bullet = f.bullet > 0;
  if (bullet || f.rush || f.steam >= 1) {
    drawGlow(c, x, y, s * (bullet ? 1.65 : 1.15), bullet ? mint : gold, bullet ? 0.52 : 0.34);
  }
  c.save();c.translate(x,y);c.scale(s/20,s/20);
  if(p.inv && !still) c.globalAlpha=.74+.26*Math.cos(t*14);
  if(bullet || f.rush || S.enc){
    c.lineWidth=bullet ? 3.8 : 3;c.strokeStyle=bullet?mint:f.rush?gold:mint;c.beginPath();c.arc(0,0,bullet?18:16,0,Math.PI*2);c.stroke();
  }
  if(p.dir===3)c.scale(-1,1);
  else if(p.dir!==1)c.rotate((p.dir-1)*Math.PI/2);
  for(let i=0;i<3;i++){
    const a=(t*2+i*.333)%1;
    c.globalAlpha=.9-a*.83;
    wheel(c,6-10*a,-12-12*a,2+a*2,paper);
  }
  c.globalAlpha=1;
  // Mail cars and the locomotive follow the same route. The whistle
  // jumps on the downstroke, the conductor leans out during a rush.
  const beat = p.moving && !still ? Math.sin(t * 19) : 0;
  const frame = f.rush ? 2 : S.enc || (p.moving && !still && t % 2.4 < .36) ? 1 : 0;
  if (train.draw(c, frame, 0, -.65 * Math.abs(beat), 34, 34 + beat)) {
    c.restore();
    return;
  }
  const color=f.rush?gold:red;
  box(c,-13,-11,13,18,2,color);
  box(c,-15,-13,17,4,2,paper);
  box(c,-10,-8,8,8,2,mint);
  box(c,3,-11,6,10,1,ink);
  box(c,1,-12,10,4,1,gold);
  box(c,-3,-5,16,11,4,color);
  wheel(c,12,-2,3,paper);
  box(c,-14,4,29,5,2,gold);
  for(const q of [-8,6]){
    wheel(c,q,8,5,ink);wheel(c,q,8,3,paper);wheel(c,q+Math.sin(16*t),8+Math.cos(16*t),1.4,ink);
  }
  c.restore();
}

// Cars overlap at maze corners. In the space outside the board, show
// the whole consist in profile with four lamps for the next wagon.
export function siding(c, S, clip, view, playing, still) {
  if (!train.image?.naturalWidth) return;
  const wide = clip.x > 222 && clip.h > 520;
  const spare = view.h - clip.y - clip.h - (playing ? 148 : 0);
  if (!wide && spare < 82) return;
  const span = Math.min(wide ? clip.x - 48 : view.w - 40, 420);
  const size = Math.min(wide ? 94 : spare - 24, span / 4.9, 96);
  const f = S.express;
  const t = still || !S.player.moving ? 0 : S.clock;
  c.save();
  c.translate(wide ? clip.x - 24 : (view.w + span) / 2, view.h - 23);
  c.scale(size, size);
  c.lineCap = 'round';
  c.strokeStyle = ink;
  c.lineWidth = .16;
  c.beginPath();
  c.moveTo(-4.75, 0); c.lineTo(-.05, 0); c.stroke();
  c.strokeStyle = gold; c.lineWidth = .025; c.stroke();
  for (let i = 0; i < 6; i++) {
    const x = -1.39 - .61 * i;
    if (i < f.cars) train.draw(c, 3, x, -.25 - .013 * Math.sin(t * 12 + i), .6);
    else {
      c.lineWidth = .05;
      c.strokeStyle = ink;
      c.beginPath(); c.roundRect(x - .255, -.455, .51, .38, .075);
      c.fillStyle = '#150c36aa'; c.fill(); c.stroke();
      if (i === f.cars) {
        for (let j = 0; j < 4; j++) {
          wheel(c, x + (j % 2 - .5) * .18, -.265 + (j < 2 ? -.072 : .072), .052, j < f.units ? gold : '#9d9abb');
        }
      }
    }
  }
  const frame = f.rush ? 2 : S.enc || (t && t % 2.4 < .36) ? 1 : 0;
  train.draw(c, frame, -.55, -.46, 1.08, 1.08 + .02 * Math.sin(t * 12));
  c.restore();
}
