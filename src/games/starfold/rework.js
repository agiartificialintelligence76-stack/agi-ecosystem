import { box, disc, line, star, text, sky, glow, path } from '../kit/ink.js';
import { pegs, plan, offset } from './rework-rules.js';
export { create, input, tick, bot } from './rework-rules.js';

export const info = {
  title: 'Paper Wings', genre: 'Origami', line: 'Fly the crane to draw creases of light', tags: ['puzzle'],
  goal: 'Finish three skies at par in one flight', hint: 'Hold any dot to preview a fold',
  steps: [
    ['Fold to a dot', 'Send the crane to another perch. Its fold runs halfway between the two dots, at a right angle to the flight.'],
    ['Line up stars', 'Hold a perch to see the crease. Release to collect every star it crosses. Slide off to cancel. Longer chords score more.'],
    ['Find your way home', 'Clear eight skies in three sheets. Fold both pink stars together and dodge the black suns. Undo once per sky.'],
  ],
  keys: [['Arrows','Choose a perch'],['Space','Fly'],['Z','Undo']],
  touch: [['Hold a dot', 'Preview the crease'], ['Release', 'Fly and fold']],
  win: 'eight skies. one little bird. my paper heart.', lose: 'the corners are a little bent. still flies.',
  accent: '#ffdf99', bg: '#111432',
};
const paper = '#fff8e8', gold = info.accent, blush = '#ff9bb8', ink = '#241f4e';
const names = ['Hatchling', 'Crosswind', 'Dark suns', 'Navigate', 'Twins', 'Perihelion', 'Solstice', 'Home'];
const hues = ['#395a91','#5a4991','#426f8f','#5264b5','#704686','#185f86','#774368','#955975'];
function crane(c, x, y, phase, ghost) {
  c.save();
  c.translate(x,y);
  if (ghost) c.globalAlpha = .56;
  const wing = Math.sin(phase) * 7;
  glow(c,0,0,40,'#fe9975a0');
  path(c,[[-11,3],[-16,-22-wing],[14,3]],'#ffbe87');
  path(c,[[-31,-6],[-2,2],[10,13]],'#ef636d');
  path(c,[[4,7],[15,-15],[20,-16],[12,9]],'#fff8d7');
  path(c,[[15,-15],[20,-16],[28,-10]],'#ffab71');
  path(c,[[-19,2],[13,2],[11,10],[-2,14]],'#ffdcc0');
  path(c,[[-13,4],[5,-24+wing],[10,9]],paper);
  path(c,[[-13,4],[5,-24+wing],[-2,12]],'#ff8e77');
  path(c,[[-13,4],[-2,12],[11,10]],'#ffb36e');
  c.restore();
}
function aurora(c, t, stage) {
  sky(c, '#0a1131', hues[stage]);
  for (let i=0;i<3;i++) {
    c.save();
    c.translate(190, 210 + i*34);
    c.rotate(-.56 + Math.sin(t*.2 + i)*.18);
    c.scale(1,.24);
    glow(c,0,0,355,['#9460ff68','#51d7dd5f','#fd8fa456'][i]);
    c.restore();
  }
  for (let i=1; i<=105; i++) {
    const x=i*71.7%400, y=(i*i*31.74)%530;
    disc(c,x,y, .7+Math.cos(t+i)*.36, '#ffeac480');
  }
  for(let i=0;i<3;i++){
    const top = 447 + i*32, row = [[0,600]];
    for(let j=0;j<=8;j++) row.push([j*50,top + Math.sin(2.5*j+i*5)*27 + (4-Math.abs(j-4))*9]);
    row.push([400,600]);
    path(c,row,['#25245390','#222251','#101434'][i]);
  }
}
function crease(c,f,age,ghost) {
  const { x,y,nx,ny } = f;
  const a = f.bad ? '#ff6477' : f.lit.length ? gold : '#c1f8ff';
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(ny,nx));
  if (!ghost) {
    c.globalAlpha = .14;
    line(c,0,-620,0,620,paper,1);
  } else {
    const depth = Math.cos(Math.min(1,age*2) * Math.PI);
    const edge = Math.max(-600, -600 * depth);
    const grad = c.createLinearGradient(0,0,Math.max(1,Math.abs(edge)) * (edge<0?-1:1),0);
    grad.addColorStop(0, a+'73'); grad.addColorStop(.36, a+'1e'); grad.addColorStop(1,a+'08');
    c.fillStyle = grad;
    c.fillRect(0,-610,edge,1220);
    line(c,0,-610,0,610,a+'1f',26);
    line(c,0,-610,0,610,a,2.2);
    c.setLineDash([2,6]);
    line(c,5,-610,5,610,paper,1);
  }
  c.restore();
}
export function draw(c,s,reduce) {
  const t=reduce ? 0 : s.t, stage = Math.min(7,s.stage);
  aurora(c,t,stage);
  text(c,'SKY  0'+(stage+1)+'    /    '+names[stage].toUpperCase(),18,24,14,paper,'left');
  for(let i=0;i<3;i++){
    const x=310+i*28;
    path(c,[[x,15],[x+15,15],[x+15,33],[x,33]],i<s.lives ? paper : '#112049', paper, .8);
    path(c,[[x,33],[x+8,25],[x+15,33]],i<s.lives ? '#ff9b80' : '#615781');
  }
  text(c,'PAR  '+s.par,18,49,13,gold,'left');
  text(c,s.left+' FOLDS LEFT',380,49,13,gold,'right');
  const tutorial = !s.stage && !s.history.length && s.target<0;
  const f = s.move || plan(s,tutorial ? s.flight[1] : s.target);
  c.save();
  c.beginPath(); c.roundRect(12,68,376,446,19); c.clip();
  box(c,12,68,376,446,19,'#8dbde016');
  for(const prev of s.history) crease(c,prev,0,false);
  if (f && (!s.move || f.age < .48)) crease(c,f,reduce ? 0 : f.age||0,true);
  for (const p of s.ink) {
    glow(c,p.x,p.y,33,'#ff6f88');
    disc(c,p.x,p.y,18,'#0a0820','#fe848b',2);
    c.save();c.translate(p.x,p.y);c.rotate(.4*t);c.scale(1,.32);
    disc(c,0,0,23,null,'#ffb486',3);c.restore();
  }
  pegs.forEach(({x,y},i)=>{
    const sel=f?.peg===i;
    disc(c,x,y,sel?19:8,sel ? '#ffd17447':'#14193977',sel?gold:'#edd8ff6e',sel?2:1.2);
    disc(c,x,y,sel?6:2.7,sel?gold:'#f4e9f3aa');
  });
  const twins = s.gems.filter(g=>g.bond && !g.lit);
  if(twins.length===2) {
    c.setLineDash([3,7]);line(c,twins[0].x,twins[0].y,twins[1].x,twins[1].y,blush+'90',1.4);c.setLineDash([]);
  }
  s.gems.forEach(({x,y,bond,lit},i)=>{
    const hit=f?.lit.includes(i), color=bond ? blush:gold;
    if(lit) {
      star(c,x,y,6,'#d6f9ff86',4);
      if (hit && !reduce && f.age<.72) for(let j=0;j<9;j++){
        const k=(f.age-.25)*2;
        star(c,x+Math.cos(j*2.4)*k*46,y+Math.sin(j*2.4)*k*46,4*(1-k),color,4);
      }
      return;
    }
    glow(c,x,y,hit?37:23,color+(hit?'b9':'76'));
    if (hit || bond) disc(c,x,y,17+Math.sin(t*4+i),null,hit?paper:color,1.2);
    star(c,x,y,hit?16:13,color,bond?5:4,t*.15);
    star(c,x,y,hit?9:5,paper,4);
  });
  if(f && !s.move) {
    const p=pegs[f.peg], a=pegs[s.bird];
    c.setLineDash([3,7]);line(c,a.x,a.y,p.x,p.y,paper+'aa',1.2);c.setLineDash([]);
    crane(c,p.x,p.y,t*4,true);
  }
  const a=pegs[s.move?f.from:s.bird], b=pegs[s.bird];
  const k=s.move && !reduce ? (1-Math.cos(Math.PI*Math.min(1,f.age*2)))/2 : 1;
  const next=s.move?pegs[f.peg]:b;
  crane(c,a.x+(next.x-a.x)*k,a.y+(next.y-a.y)*k-Math.sin(k*Math.PI)*23,t*4+k*7,false);
  c.restore();
  box(c,12,68,376,446,19,null,'#fff0da55',1);
  const label = tutorial ? 'Tap the gold perch' : s.move?.clear ? 'A perfect sky' : f ? f.bad?'Blocked':f.lit.length?f.lit.length+' in one fold':'Reposition' : s.gems.filter(g=>!g.lit).length+' stars left';
  star(c,36,560,15,gold,4);
  text(c,label,58,560,18,paper,'left',780,196);
  const can=s.undo && !s.used;
  box(c,270,534,115,50,25,can ? gold : '#ffffff17', '#fff2');
  text(c,'↶   Undo',327,559,16,can ? ink:'#cdcbe5');
}
