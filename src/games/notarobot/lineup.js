// Customs has a second desk. Its independent random stream never
// changes which microgames are pulled out of the original bag.
import { cast } from '../kit/cast.js';
import { drawGlow } from '../kit/fx.js';

export function shiftMeterState(run) {
  if (!run) return { ratio: 0, hot: false, text: 'Shift' };
  if (run.shiftCharge >= 1) return { ratio: 1, hot: true, text: 'BYPASS [B]' };
  if (run.syncStreak >= 1) return { ratio: run.shiftCharge, hot: true, text: `SYNC ×${run.syncStreak}` };
  return { ratio: run.shiftCharge || 0, hot: Boolean(run.cur?.turbo), text: run.cur?.turbo ? 'TURBO!' : 'Shift' };
}

const bots = cast('notarobot');
const jobs=[
  ['ONE EYE','THREE EYES','TWO EYES'],
  ['FANGS','GRIN','FROWN'],
  ['STAR PIN','BOLT PIN','HEART PIN'],
  ['TOP HAT','CROWN','BOW']
];
export function detail(seed,n){
  let s=(seed^(n*7919))>>>0;
  function roll(m){s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(m*s/4294967296)}
  const ids=[0,1,2];
  const faces=ids.map(()=>[]);
  for(let row=0;row<4;row++){
    const bag=[0,1,2];
    faces.forEach(f=>f[row]=bag.splice(roll(bag.length),1)[0]);
  }
  const row=(n-1)%4;
  const target=roll(3);
  return {faces,row,target,label:jobs[row][faces[target][row]],selected:-1,waiting:false,grace:1.9};
}

export function inspection(w,h,bottom){
  const height=Math.min(118,Math.max(64,.15*h));
  const width=Math.min(w-12,height*5.5,615);
  return {x:(w-width)/2,y:h-bottom-height-3,w:width,h:height};
}
export function indexAt(z,x,y){
  if(!z||x<z.x+z.w*.32||x>=z.x+z.w||y<z.y||y>z.y+z.h)return -1;
  return Math.floor((x-z.x-z.w*.32)/(z.w*.68/3));
}

const ink='#130e33',paper='#fff9dc',pink='#ff4f81',yellow='#ffc947',mint='#4be8c6';
function face(c,f,i,t){
  c.save();c.scale(.97,.97);
  c.translate(0,Math.sin(t*3+i*1.5)*2);
  const box=(x,y,w,h,r,color)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
    c.strokeStyle=ink;c.lineWidth=3;c.stroke();
  };
  const poly=(pts,color)=>{
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();
    c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=2.6;c.lineJoin='round';c.stroke();
  };
  const dot=(x,y,r,col)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();
  };
  const [eyes,mouth,pin,hat]=f,color=['#76d9ff','#ffc65f','#f8a5db'][i];
  // The three inspection screens are empty. All four clues are drawn
  // from the actual roll so every permutation is readable at touch size.
  const lit = bots.draw(c,3+i,0,9,98);
  if (!lit) {
    box(-46,-8,92,29,10,'#766293');
    box(-38,-22,76,65,i===1?27:14,color);
    box(-33,-16,66,32,13,ink);
  }
  const n=[1,3,2][eyes];
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*20;
    const drift = 1.5 * Math.sin(t * 2 + i);
    dot(x,1,n===1?9:7,paper);
    dot(x+drift,1,4.5,ink);
    dot(x+drift+1.5,-1,1.5,mint);
  }
  c.save();
  if (lit) { c.translate(0, -3); c.scale(.78, .63); }
  if(mouth===0){
    poly([[-19,22],[19,22],[15,39],[4,27],[-4,27],[-15,39]],paper);
  }else{
    c.lineWidth=4;c.lineCap='round';c.beginPath();
    c.moveTo(-13,mouth===1?24:32);c.quadraticCurveTo(0,mouth===1?41:15,13,mouth===1?24:32);c.strokeStyle=lit?paper:ink;c.stroke();
  }
  c.restore();
  c.save();
  if (lit) c.translate(0, -2);
  if(hat===0){box(-18,-45,36,23,4,'#624f85');box(-25,-28,50,7,3,'#624f85')}
  if(hat===1)poly([[-23,-22],[-26,-44],[-11,-34],[0,-47],[10,-34],[26,-44],[22,-22]],yellow);
  if(hat===2){
    poly([[-22,-19],[-24,-43],[0,-32],[24,-43],[22,-19],[0,-29]],pink);
    dot(0,-31,6,ink);dot(0,-31,4,pink);
  }
  c.restore();
  dot(31,30,17,ink);dot(31,30,14,paper);
  c.translate(31,30);
  if(pin===0)poly([[0,-13],[4,-5],[12,-4],[6,3],[8,10],[0,6],[-8,10],[-6,3],[-12,-4],[-4,-5]],yellow);
  if(pin===1)poly([[0,-12],[9,-12],[2,-2],[8,-2],[-7,13],[-2,3],[-9,3]],mint);
  if(pin===2)poly([[0,-6],[6,-10],[12,-5],[11,0],[0,11],[-11,0],[-12,-5],[-6,-10]],pink);
  c.restore();
}

export function parade(c,z,a,t,reduced){
  if(!a)return;
  const {x,y,w,h}=z;
  const done=a.selected>=0,correct=a.selected===a.target,step=w*.68/3;
  c.save();c.translate(x,y);
  // Glossy glowing CRT arcade monitor bezel around the secondary inspection console
  const glowColor = done ? (correct ? '#3ff0c3' : '#ff4f81') : a.waiting ? '#ffaa2b' : '#ffc947';
  drawGlow(c, w / 2, h / 2, Math.max(w, h) * 0.56, glowColor, a.waiting ? 0.34 : 0.2);
  c.save();
  c.shadowColor = glowColor;
  c.shadowBlur = a.waiting ? 18 : 10;
  c.lineWidth=3;c.strokeStyle=ink;
  c.beginPath();c.roundRect(0,0,w,h,14);
  c.fillStyle=done?(correct?mint:pink):a.waiting?pink:yellow;c.fill();c.stroke();
  c.restore();
  // Glossy CRT top reflection strip
  c.save();
  c.beginPath(); c.roundRect(2, 2, w - 4, h * 0.34, 12);
  const gloss = c.createLinearGradient(0, 0, 0, h * 0.34);
  gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gloss; c.fill();
  c.restore();
  c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
  c.font='900 '+Math.min(14,h*.15)+'px "AK Mono", monospace';
  c.fillText(done?'ID CHECK':a.waiting?'HURRY!':'ALSO TAP',w*.16,h*.27,w*.29);
  c.font='900 '+Math.min(21,h*.185)+'px "AK Display",sans-serif';
  c.fillText(done?(correct?'CLEAR':'MISS'):a.label,w*.16,h*.53,w*.30);
  if(a.waiting&&!done){
    c.fillRect(w*.03,h*.72,w*.26*a.grace/1.9,4);
  }else{
    c.font='bold '+Math.min(16,h*.17)+'px monospace';
    c.fillText('[,] [.] [/]',w*.16,h*.77,w*.28);
  }
  a.faces.forEach((f,i)=>{
    c.save();c.translate(w*.32+step*(i+.5),h/2);
    c.beginPath();c.roundRect(-step*.478,-h*.456,step*.956,h*.912,11);
    c.fillStyle=done&&i===a.target?'#cafbad':'#f9f1de';c.fill();c.stroke();
    // Crisp subtle CRT scanlines on each lineup mini-monitor
    c.save();
    c.clip();
    if(done&&i!==a.target)c.globalAlpha=.28;
    const scale=Math.min(h*.0086,step*.009);
    c.save(); c.scale(scale,scale); face(c,f,i,reduced?0:t); c.restore();
    c.fillStyle = 'rgba(18, 22, 60, 0.06)';
    for (let sy = -h * 0.45; sy < h * 0.45; sy += 4) c.fillRect(-step * 0.48, sy, step * 0.96, 1);
    c.restore();
    c.restore();
  });
  c.restore();
}
