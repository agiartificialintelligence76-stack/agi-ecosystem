import { DISTRICTS, OVERDRIVE_DURATION, liveStyleRank } from './rules.js';
import { clamp, mix, noise, path, poly, rect, line, shade, light, comic, tech, lettering } from './paint.js';

const INK = '#080d19', WHITE = '#fff9e9', GOLD = '#ffd348', RED = '#ff5345';
export const tint = name => name === 'agi' ? '#f59eff' : '#67f8ff';

function slash(c, color, x, y, w, h) {
  const k = h*.24;
  poly(c,color,x+k,y,x+w+k,y,x+w,y+h,x,y+h);
}
// Two rows of expressions. Sample inside each 512px cell to keep the
// eyes centered in the sloped badge, even at the smallest phone size.
export function drawFace(c, image, hero, action, size) {
  const col = action === 'hurt' ? 2 : action === 'tag' ? 1 : 0;
  const row = hero === 'agi' ? 1 : 0;
  c.drawImage(image, 512*col+86,512*row+46,400,400,0,0,size,size);
}

function face(c, art, s, color) {
  c.save();
  path(c,0,0,92,0,74,89,0,89);
  c.clip();
  rect(c,color,0,0,92,89);
  for (let i=0; i<11; i++) poly(c,'#0d185167',0,i*8,67,i*8-9,0,i*8+3);
  drawFace(c,art.faces,s.hero,s.action.kind,91);
  c.restore();
}

function life(c, s, art) {
  const color = tint(s.hero), ready = s.echo === 100;
  // Fighter pass. The portrait, health and charge share one stepped cutout.
  poly(c,INK,-3,-3,207,-3,192,21,309,21,296,68,218,68,209,90,82,90,78,96,-3,96);
  poly(c,'#283857',88,2,199,2,187,21,88,21);
  for (let i=0;i<3;i++) slash(c,color,202+i*10,0,6,17);
  poly(c,color,0,0,99,0,81,91,0,91);
  face(c,art,s,color);
  line(c,WHITE,2,1,18,1,1,65,1);
  line(c,INK,2,92,6,76,86,26,86);
  poly(c,WHITE,79,86,87,47,82,86);
  lettering(c,comic(29),s.hero === 'agi' ? 'AGI-1' : 'VLAD',WHITE,112,13,'left',3);

  for (let i=0; i<s.maxHp; i++) {
    const x = 104 + i*38, live = i < s.hp;
    const fill = s.hp === 1 ? RED : GOLD;
    slash(c,live ? '#df5422' : '#442b42',x,29,35,19);
    slash(c,live ? fill : '#342337',x+1,29,35,15);
    slash(c,live ? '#fff3b5' : '#734054',x+4,29,35,3);
    if (live) poly(c,'#fff6cea0',x+28,29,x+34,29,x+20,44,x+14,44);
  }
  slash(c,'#2b3c56',100,52,189,10);
  if (s.echo) slash(c,color,100,52,189*s.echo/100,10);
  for (let i=1; i<10; i++) line(c,INK,1.5,100+i*19,62,102+i*19,52);
  if (ready) light(c,color+'88',179,58,119,14);
  lettering(c,tech(17),ready ? 'TAG READY' : 'ENERGY '+s.echo+'%',color,96,76,'left');
  // Phantom Echo Drive bar beneath the main fighter badge
  const odActive = s.overdrive > 0;
  const driveRatio = odActive ? clamp(s.overdrive / OVERDRIVE_DURATION) : clamp((s.afterimage || 0) / 100);
  const driveCol = odActive ? '#ff5ee6' : s.afterimage >= 100 ? GOLD : '#c978ff';
  slash(c, INK, 92, 92, 198, 12);
  slash(c, '#21153a', 94, 94, 194, 8);
  if (driveRatio > 0) slash(c, driveCol, 94, 94, 194 * driveRatio, 8);
  if (odActive || s.afterimage >= 100) light(c, driveCol + '88', 180, 98, 110, 12);
  const subLabel = odActive ? 'ECHO DRIVE 2×' : s.relayRush > 0 ? 'RELAY RUSH 1.25×' : s.afterimage >= 100 ? 'DRIVE READY · E' : 'DRIVE ' + (s.afterimage || 0) + '%';
  lettering(c, tech(12), subLabel, odActive || s.afterimage >= 100 ? GOLD : '#e5c6ff', 96, 112, 'left');
}

function route(c,s,scale,x,y) {
  const boss = s.boss && !s.interlude, color = boss ? RED : GOLD;
  c.save(); c.translate(x,y); c.scale(scale,scale);
  const name = (boss ? s.boss.name : DISTRICTS[s.district].name).toUpperCase();
  const idx = boss ? 'BOSS' : String(s.level).padStart(2,'0');
  const size = boss || idx.length>2 ? 50 : 36;
  // Destination board. The line becomes a segmented health bar at the boss.
  poly(c,INK,-7,49,5,-4,233,-4,224,40,206,49);
  slash(c,'#25304a',size+4,0,219-size,26);
  slash(c,color,1,0,size,26);
  slash(c,WHITE,7,0,size,2);
  lettering(c,tech(16),idx,INK,(size+8)*.5,14,'center');
  c.font = comic(26);
  const fit = Math.min(1,(209-size)/c.measureText(name).width);
  c.save(); c.translate(size+11,14); c.scale(fit,1);
  lettering(c,comic(26),name,WHITE,0,0,'left',2);
  c.restore();
  if (boss) {
    slash(c,'#462036',0,31,217,11);
    slash(c,color,0,31,217*s.boss.hp/s.boss.maxHp,11);
    for (let i=1;i<s.boss.maxHp;i++) {
      const mark = i*217/s.boss.maxHp;
      line(c,INK,2,mark,42,mark+2,31);
    }
  } else {
    const progress = Math.min(208,s.progress*208/.75);
    rect(c,'#556985',2,35,208,5);
    rect(c,color,2,35,progress,5);
    for (let i=0;i<=4;i++) {
      const station = i*52;
      rect(c,station<=progress ? color : '#9fb4d5',station,32,5,11);
    }
    poly(c,INK,progress-3,29,progress+13,37,progress-3,46);
    poly(c,WHITE,progress-1,31,progress+10,37,progress-1,44);
  }
  c.restore();
}

function score(c,s,x,y,k) {
  const word = String(s.score).padStart(6,'0'), daily = s.mode === 'daily';
  c.save();
  c.translate(x,y); c.scale(k,k);
  const wing = daily ? 49 : 27;
  for (const side of [-1,1]) {
    c.save(); c.scale(side,1);
    poly(c,INK,wing,-6,79,-6,wing,7);
    poly(c,GOLD,wing+3,-4,68,-4,wing+3,1);
    c.restore();
  }
  lettering(c,tech(14),daily ? 'DAILY SCORE' : 'SCORE',GOLD,0,0,'center',3);
  c.font = comic(46);
  c.scale(Math.min(1,130/c.measureText(word).width),1);
  lettering(c,comic(46),word,WHITE,0,31,'center',6);
  c.restore();
}

export function hud(c,s,{ w,h,u,y },art,reduced,demo) {
  // Keep a single row on short displays so the left attack cue stays clear.
  const stack = w<735 && w<h*.72 && !demo;
  const compact = !demo && !stack && w<580 && h>w*.88;
  const cutIn = s.action.kind === 'tag' && (compact || (stack && w>h*.58));
  const margin = Math.min(23,w*.026);
  const top = Math.min(19,h*.024);
  const right = w-margin-(demo ? 0 : 100);
  const k = stack ? Math.min(1, (right-margin)/310, h/695)
    : compact ? Math.min((right-margin)/480,h/720)
    : Math.min(1.26,(right-margin)/735,w/960,h/543);
  rect(c,shade(c,0,stack ? 182*k : 119*k,'#040916db','#080d2697','#070a1900'),0,0,w,stack ? 182*k : 119*k);
  c.save();
  c.translate(margin,top);
  c.scale(k,k);
  life(c,s,art);
  c.restore();
  if (stack) {
    const sk = Math.min(1,w/410,h/690);
    route(c,s,sk,margin+2,top+105*k);
    score(c,s,w-margin-72*sk,top+109*k,sk);
  } else if (compact) {
    score(c,s,right-80*k,top+22*k,k);
    if (!cutIn) route(c,s,k,margin+2,top+105*k);
  } else {
    route(c,s,k,right-226*k,top+11*k);
    score(c,s,(margin+309*k+right-233*k)*.5,top+10*k,k);
  }

  if (!cutIn) {
    const rank = liveStyleRank(s);
    const rankColors = { 'S+': '#ff5ee6', S: GOLD, A: '#67f8ff', B: '#b8e8ff', C: '#a8b7d4' };
    const rCol = rankColors[rank] || WHITE;
    const rk = Math.min(1.15, k);
    c.save();
    c.translate(right - 46 * rk, top + (stack ? 156 * k : 74 * rk));
    c.scale(rk, rk);
    c.rotate(-.07);
    poly(c, INK, -46, -24, 48, -28, 42, 24, -52, 28);
    poly(c, rCol, -41, -19, 43, -23, 38, 19, -46, 23);
    lettering(c, tech(11), 'STYLE', INK, -28, -8, 'left');
    lettering(c, comic(36), rank, rank === 'S+' ? WHITE : INK, 16, 4, 'center', rank === 'S+' ? 4 : 0);
    c.restore();
  }
  if (s.chain>1 && !cutIn) {
    const bump = reduced || s.action.kind !== 'hit' ? 0 : (1-clamp(s.action.age*4.4))*.15;
    const size = (1+bump)*Math.min(w*.00218,h*.00168,1.4,stack ? .92 : k*1.24);
    c.save();
    if (compact) c.translate(margin+276*k,top+141*k);
    else c.translate(margin,stack ? top+139*k+72*size : top+147*k);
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
  // The middle column is drawn specifically for the tag-in close-up.
  const slide = reduced ? 0 : mix(-22,22,t);
  c.save();
  path(c,-281,-84,58,-84,-18,84,-354,84);
  c.clip();
  c.translate(-367+slide,-81);
  c.drawImage(art.faces,552,agi ? 677 : 142,449,175,0,0,449,175);
  c.restore();
  lettering(c,comic(72),agi ? 'AGI-1' : 'VLAD',WHITE,29,-22,'left',9);
  lettering(c,comic(41),'TAG IN!',GOLD,26,30,'left',6);
  c.restore();
}
