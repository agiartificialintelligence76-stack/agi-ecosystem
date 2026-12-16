import { DISTRICTS } from './rules.js';
import { clamp, mix, noise, path, poly, rect, line, shade, light, comic, tech, lettering } from './paint.js';

const INK = '#080d19', WHITE = '#fff9e9', GOLD = '#ffd348', RED = '#ff5345';
export const tint = name => name === 'agi' ? '#f59eff' : '#67f8ff';

function slash(c, color, x, y, w, h) {
  const k = h*.24;
  poly(c,color,x+k,y,x+w+k,y,x+w,y+h,x,y+h);
}
function face(c, art, hero, color) {
  c.save();
  path(c,0,0,92,0,74,89,0,89);
  c.clip();
  rect(c,color,0,0,92,89);
  for (let i=0; i<11; i++) poly(c,'#0d185167',0,i*8,67,i*8-9,0,i*8+3);
  const agi = hero === 'agi', src = art[hero+'Face'];
  if (agi) { c.translate(85,0); c.scale(-1,1); }
  const size = src.width*(agi ? .472 : .492);
  c.drawImage(src,src.width*(agi ? .158 : .336),src.height*.008,size,size,0,0,90,90);
  c.restore();
}

function life(c, s, art) {
  const color = tint(s.hero);
  poly(c,INK,0,0,103,0,86,93,0,93);
  poly(c,color,0,0,99,0,81,89,0,89);
  face(c,art,s.hero,color);
  lettering(c,comic(29),s.hero === 'agi' ? 'AGI-1' : 'VLAD',WHITE,111,15,'left',4);
  slash(c,INK,99,29,197,22);
  for (let i=0; i<s.maxHp; i++) {
    const x = 103 + i*38;
    const fill = i < s.hp ? (s.hp===1 ? RED : GOLD) : '#392534';
    slash(c,fill,x,32,35,16);
    slash(c,i<s.hp ? '#fff0b9' : '#683d47',x+3,32,35,3);
  }
  slash(c,INK,95,52,196,12);
  slash(c,'#28364d',98,54,190,8);
  if (s.echo) slash(c,color,98,54,190*s.echo/100,8);
  if (s.echo === 100) light(c,color+'88',179,58,119,14);
  for (let i=1; i<10; i++) line(c,INK,1,98+i*19,62,100+i*19,54);
  lettering(c,tech(14),s.echo === 100 ? 'TAG READY' : 'ENERGY  '+s.echo+'%',color,96,76,'left',3);
}

function route(c,s,scale,x,y) {
  const boss = s.boss && !s.interlude, color = boss ? RED : GOLD;
  c.save(); c.translate(x,y); c.scale(scale,scale);
  const name = boss ? s.boss.name : DISTRICTS[s.district].name;
  const idx = boss ? 'BOSS' : String(s.level).padStart(2,'0');
  const size = boss ? 51 : 36;
  slash(c,color,0,0,size,25);
  lettering(c,tech(16),idx,INK,(size+6)*.5,13,'center');
  lettering(c,comic(26),name.toUpperCase(),WHITE,size+11,14,'left',4);
  slash(c,INK,-4,32,227,11);
  slash(c,'#536079',-2,35,222,5);
  if (boss) {
    slash(c,color,-2,34,222*s.boss.hp/s.boss.maxHp,7);
    for (let i=1;i<s.boss.maxHp;i++) {
      const mark = -2+i*222/s.boss.maxHp;
      line(c,INK,2,mark,41,mark+2,34);
    }
  } else {
    const progress = Math.min(222,s.progress*296);
    slash(c,color,-2,35,progress,5);
    poly(c,WHITE,progress-3,31,progress+4,37,progress-3,44);
    for (let i=1;i<=4;i++) rect(c,WHITE,-3+i*55,33,2,9);
  }
  c.restore();
}

function score(c,s,x,y,k,align) {
  lettering(c,tech(Math.max(9,13*k)),s.mode === 'daily' ? 'DAILY SCORE' : 'SCORE',GOLD,x,y,'center',3*k);
  lettering(c,comic(46*k),String(s.score).padStart(6,'0'),WHITE,x,y+31*k,align,6*k);
}

export function hud(c,s,{ w,h,u,y },art,reduced,demo) {
  const stack = (w<475 || (w<735 && w<h*.9)) && !demo;
  const margin = Math.min(23,w*.026);
  const top = Math.min(19,h*.024);
  const k = stack ? Math.min(1, (w-115-margin)/306, h/440) : Math.min(1.26,w/997,h/543);
  rect(c,shade(c,0,stack ? 182*k : 119*k,'#040916db','#080d2697','#070a1900'),0,0,w,stack ? 182*k : 119*k);
  c.save();
  c.translate(margin,top);
  c.scale(k,k);
  life(c,s,art);
  c.restore();
  if (stack) {
    const sk = Math.min(1,w/410,h/605);
    route(c,s,sk,margin+2,top+105*k);
    score(c,s,w-margin-72*sk,top+101*k,sk,'center');
  } else {
    const right = w-margin-(demo ? 0 : 111);
    route(c,s,k,right-226*k,top+11*k);
    score(c,s,(margin+292*k+right-226*k)*.5,top+10*k,k,'center');
  }

  if (s.chain>1) {
    const bump = reduced || s.action.kind !== 'hit' ? 0 : (1-clamp(s.action.age*4.4))*.15;
    const size = (1+bump)*Math.min(w*.00218,h*.00168,1.4,stack ? .92 : k*1.24);
    c.save();
    c.translate(margin,stack ? top+125*k+72*size : top+147*k);
    c.scale(size,size);
    c.rotate(-.113);
    const word = String(s.chain);
    c.font = comic(58);
    const width = c.measureText(word).width;
    poly(c,INK,-4,12,width+98,-7,width+69,3,width+84,6,-5,19);
    poly(c,RED,0,19,width+86,7,width+34,18);
    lettering(c,comic(58),word,s.chain>9 ? GOLD : WHITE,0,-5,'left',5);
    lettering(c,comic(23),'CHAIN',GOLD,width+7,-3,'left',4);
    c.restore();
  }
  if (s.interlude>0) {
    c.save();
    const enter = Math.min(1,s.interlude*3,(1.45-s.interlude)*6);
    c.globalAlpha = enter;
    c.translate(w*.5,y-u*1.24);
    c.rotate(-.044);
    c.scale(Math.min(1,w/550,u/180),Math.min(1,w/550,u/180));
    poly(c,INK,-253,13,-177,-48,242,-36,193,13,226,28,-209,40);
    lettering(c,comic(56),'DISTRICT CLEAR',GOLD,0,-5,'center',5);
    c.restore();
  }
}

// Match the illuminated tile to the rules' timing window. A white fill and
// double chevron mark the last third, while the gold bar drains toward impact.
export function marker(c,e,v,w,reduced) {
  if (e.phase!=='run' && e.phase!=='windup') return;
  const show = e.inRange;
  const color = e.perfect ? WHITE : GOLD;
  const scale = Math.min(1.3,Math.max(.68,v.h/220),w/340);
  const inset = (show ? 63 : e.kind==='brute' ? 34 : 20)*scale;
  const px = Math.max(inset,Math.min(w-inset,v.x));
  const rise = reduced ? 0 : (show ? Math.sin(Math.min(1,e.phaseAge*8)*Math.PI)*6 : 0);
  c.save();
  c.translate(px,v.y-v.h*1.04-rise);
  c.scale(scale,scale);
  if (show) {
    const x = e.side<0 ? -1 : 1;
    poly(c,INK,-57,-39,57,-39,49,-8,11,-8,0,4,-10,-8,-63,-8);
    poly(c,color,-53,-36,53,-36,47,-14,-58,-14);
    lettering(c,comic(21),'STRIKE',INK,-2-x*8,-24,'center');
    c.save(); c.scale(x,1);
    poly(c,INK,29,-33,44,-25,29,-17,29,-22,20,-22,20,-28,29,-28);
    c.restore();
    rect(c,'#713936',-52,-12,98,3);
    rect(c,color,-52,-12,98*clamp(e.eta/e.window),3);
    poly(c,color,-9,-7,9,-7,0,1);
    if (e.perfect) {
      light(c,'#fffec67e',0,-26,89,30);
      poly(c,WHITE,-12,-2,0,5,12,-2,0,11);
    }
  } else {
    if (e.kind === 'runner') lettering(c,comic(18),'RUSH','#ffc4ec',0,-23,'center',4);
    poly(c,INK,-12,-18,0,-12,12,-18,9,-7,0,3,-9,-7);
    poly(c,'#ff734b',-9,-14,0,-9,9,-14,0,-2);
  }
  if (e.kind === 'brute') {
    const y = show ? -49 : -26;
    rect(c,INK,-25,y-2,53,9);
    for (let i=0; i<2; i++) slash(c,i<e.hp ? '#78f1ff' : '#384a71',-23+i*25,y,21,5);
  }
  c.restore();
}

export function tagPanel(c,s,{w,h,u,y},art,reduced) {
  const agi = s.hero === 'agi', color = tint(s.hero);
  const t = s.action.age/s.action.duration;
  const alpha = clamp((1-t)*4);
  c.save();
  c.globalAlpha = alpha;
  c.translate(w*.5,Math.max(.242*h,y-1.535*u));
  const scale = Math.min(w/632,h/835);
  c.scale(scale,scale);
  c.rotate(-.073);
  const span = w/scale;
  poly(c,INK,-span,-81,span,-91,span,73,-span,83);
  line(c,color,7,-span,75,span,65);
  path(c,-span,-70,span,-78,span,59,-span,69);
  c.clip();
  rect(c,color,-span,-82,span*2,165);
  for (let i=0; i<38; i++) {
    const x = span*(noise(i*9)*2-1), py = (noise(i+64)-.5)*145;
    poly(c,i%3?'#050a21c3':WHITE,x,py,x+noise(i)*408,py-2,x+46,py+noise(i+22)*7);
  }
  const src = art[s.hero+'Face'], x = agi ? .183 : .374, sy = agi ? .125 : .124;
  const slide = reduced ? 0 : mix(-22,22,t);
  c.save();
  path(c,-281,-84,58,-84,-18,84,-354,84);
  c.clip();
  c.translate((agi ? 71 : -366)+slide,-81);
  if (agi) c.scale(-1,1);
  c.drawImage(src,src.width*x,src.height*sy,src.width*.458,src.width*.178,0,0,437,170);
  c.restore();
  lettering(c,comic(72),agi ? 'AGI-1' : 'VLAD',WHITE,29,-22,'left',9);
  lettering(c,comic(41),'TAG IN!',GOLD,26,30,'left',6);
  c.restore();
}
