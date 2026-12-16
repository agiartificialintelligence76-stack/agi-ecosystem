// Evidence is always sampled from the intact print. Only that print fits
// the tear. A near miss on somebody else's clue still spends a guess.
import { cast } from '../kit/cast.js';

const painter = cast('hallucination');
export function portrait(c, G, x, y, size) {
  const filed = G.found.at(-1);
  const caught = G.phase.kind === 'clear' || filed && G.now - filed.t0 < .78;
  const worried = G.file.drag || G.hint || G.found.length >= 3;
  return painter.draw(c, caught ? 2 : worried ? 1 : 0, x, y, size);
}

const pins = [[72,78,-.083],[201,76,.04],[330,79,.066],[137,205,.055],[270,206,-.058]];
export const pinAt = (x,y) => pins.findIndex(([a,b])=> Math.abs(x-a)<60 && Math.abs(y-b)<58);
export function pinScreen(P,i) {
  const [x,y]=pins[i];
  return [P.x+x*P.w/400,P.y+y*P.w/400];
}

export function nextPrint(open, i) {
  for(let n=1;n<=open.length;n++) if(!open[(i+n)%open.length]) return (i+n)%open.length;
  return -1;
}

export function snippet(region,level) {
  const [x,y,x2,y2]=region;
  const width=Math.min(200,Math.max(48,Math.max(x2-x,y2-y)+Math.max(10,47-level*5)));
  return { x:(x+x2)/2-width/2, y:(y+y2)/2-width/2, width };
}

export function stick(file, k, n) {
  if (file.chosen<0) return false;
  file.chosen=nextPrint(k,file.chosen);
  file.chain++;
  if(file.chain!==n) return false;
  file.chain=0;
  return true;
}

const ink='#362236', paper='#fff3d6';
function pin(c,x,y,r,color) {
  c.save();
  c.fillStyle=ink;
  c.beginPath(); c.arc(x+.08*r,y+r*.25,r*1.1,0,7); c.fill();
  c.fillStyle=color;
  c.beginPath(); c.arc(x,y,r,0,7); c.fill();
  c.fillStyle='#fff8e7';
  c.beginPath(); c.arc(x-r*.3,y-r*.35,r*.23,0,7); c.fill();
  c.restore();
}
function print(c, G, i, w) {
  c.fillStyle='#d9b698'; c.fillRect(-w/2,-w/2,w,w);
  const p=G.picA,r=snippet(G.sc.diffs[i].region,G.run.level);
  const s=p.width/400;
  c.drawImage(p,r.x*s,r.y*s,r.width*s,r.width*s,-w/2,-w/2,w,w);
}

export function wall(c,G,P,t) {
  c.save(); c.translate(P.x,P.y); c.scale(P.w/400,P.w/400);
  c.fillStyle='#ab6046';c.fillRect(0,0,400,302);
  // Cork grain and graph paper scraps.
  c.fillStyle='#5f362c44';
  for(let i=0;i<500;i++) c.fillRect((i*17+i*i*11.07)%400,(i*113+i*i*.31)%300,1+i%3,2);
  for(const [x,y,angle] of [[-25,137,-.1],[334,187,.23]]) {
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle='#ecd59c';c.fillRect(0,0,95,145);
    c.fillStyle='#96736380';
    for(let a=10;a<145;a+=9)c.fillRect(0,a,95,1);
    c.fillRect(24,0,1,145);
    c.restore();
  }
  c.strokeStyle='#973a35'; c.lineWidth=3;
  c.beginPath(); for(const i of [0,3,1,4,2,0]) c.lineTo(pins[i][0],pins[i][1]-46); c.stroke();
  // A pinned artist's pass on the scraps beside the last two prints.
  // All clues and their tap rectangles remain unobstructed.
  c.save();
  c.translate(38,208); c.rotate(-.12 + .025 * Math.sin(t * 3));
  c.fillStyle = ink; c.fillRect(-33,-48,72,99);
  c.fillStyle = '#f8e8be'; c.fillRect(-36,-51,72,99);
  c.fillStyle = '#e7b182'; c.fillRect(-33,-42,66,68);
  portrait(c,G,0,-8,67);
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = ink;
  c.font = 'bold 13px "AK Mono", monospace'; c.fillText('AGI-1',0,36);
  pin(c,0,-45,6,'#a35e57');
  c.restore();
  // Each completed print leaves a graphite tally on her score slip.
  c.save(); c.translate(364,211); c.rotate(.17);
  c.strokeStyle = ink; c.lineCap = 'round';
  c.lineWidth = 3; c.beginPath();
  for (let j = 0; j < G.found.length; j++) {
    if (j === 4) { c.moveTo(-19,8); c.lineTo(18,-8); }
    else { c.moveTo(-13 + 9*j,-13); c.lineTo(-15 + 9*j,14); }
  }
  c.stroke(); pin(c,0,-36,6,'#35c383'); c.restore();
  pins.forEach(([x,y,r],i)=>{
    const focused=G.file.chosen===i, done=G.run.sceneFound[i];
    c.save(); c.translate(x,y); c.rotate(r);
    if(focused) {
      const grow=1.05+.013*Math.sin(t*6);
      c.scale(grow,grow);
    }
    c.fillStyle='#502737aa';c.fillRect(-52,-53,114,119);
    c.fillStyle=focused?'#ffe057':paper;c.fillRect(-57,-60,114,120);
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(-57,-60,114,120);
    print(c,G,i,96);
    c.fillStyle=focused?'#cc384c':ink;
    c.fillRect(-55,30,24,24);
    c.fillStyle=paper;c.textAlign='center';c.font='900 16px "AK Mono", monospace';c.textBaseline='middle';c.fillText(String(i+1),-43,43);
    if(done) {
      c.fillStyle='#16342968';c.fillRect(-48,-48,96,96);
      c.rotate(-.23);
      c.strokeStyle='#baf8ba';c.lineWidth=4;c.strokeRect(-40,-14,80,28);
      c.fillStyle='#baf8ba';c.font='900 17px "AK Display", sans-serif';c.fillText('FILED',0,1);
    }
    pin(c,0,-52,8,done?'#35c383':focused?'#fc274b':'#a35e57');
    c.restore();
  });
  c.fillStyle=ink;c.fillRect(0,271,400,30);
  c.fillStyle=paper;c.font='900 14px "AK Mono", monospace';c.textAlign='center';c.textBaseline='middle';
  c.fillText(G.file.chosen<0?'CASE CLOSED':'Drag a print to its spot in the drawing',200,286,390);
  c.restore();
}

export function thread(c,G,L) {
  const { chosen, drag } = G.file;
  if (chosen<0 || !drag || G.blink || G.phase.kind!=='play') return;
  const [x,y] = pinScreen(L.pics[0],chosen);
  c.save();
  c.strokeStyle='#ab2738';c.lineWidth=4;
  c.beginPath();c.moveTo(x,y-L.k*52);c.quadraticCurveTo((x+drag.x)/2,drag.y+22,drag.x,drag.y);c.stroke();
  c.translate(drag.x,drag.y);
  const w=snippet(G.sc.diffs[chosen].region,G.run.level).width*L.k;
  c.globalAlpha=.75;print(c,G,chosen,w);
  c.globalAlpha=1;c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(-w/2,-w/2,w,w);
  c.strokeStyle=paper;c.lineWidth=2;c.strokeRect(-w/2,-w/2,w,w);
  pin(c,0,0,6,'#ff3855');
  c.restore();
}
