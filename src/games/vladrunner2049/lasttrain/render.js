import { RANGE } from './rules.js';
import { Flash, drawSpeedLines, drawGlow } from '../../kit/fx.js';
import { vistaReady } from './vista.js';
import { scenery } from './rail.js';
import { artUrl, drawCel, makeCast, sheets } from './characters.js';
import { tint, hud, marker, tagPanel } from './hud.js';
import { clamp, mix, noise, line, poly, rect, light, shade, comic, lettering } from './paint.js';

const WHITE = '#fffae5', GOLD = '#ffd34a';
const heights = { grunt:.99, runner:.88, brute:1.03, warden:1.11, juggernaut:1.15, archon:1.19 };
const rows = { grunt:0, runner:8, brute:4, warden:0, juggernaut:4, archon:8 };

async function load(art, key, path) {
  const img = new Image();
  img.decoding = 'async';
  img.src = artUrl(path);
  await img.decode();
  art[key] = img;
}

function layout(w,h) {
  const portrait = clamp((.66-w/h)*5);
  const u = Math.min(w*(.34+.022*portrait),h*.344);
  const y = h*mix(.68+.022*portrait,.734,clamp((w/h-.65)*1.9));
  const reach = Math.max(u*.89,Math.min(.253*w,u*1.48));
  const close = Math.max(u*.635,Math.min(.141*w,u*.79));
  // Project the approach and the windup separately so a tall screen never
  // stacks a telegraph on the player's face, and a wide one doesn't stretch a punch.
  const distance = d => d<RANGE
    ? mix(close,reach,(d-RANGE*.5)/(RANGE*.5))
    : mix(reach,.5*w+u*.186,(d-RANGE)/(1-RANGE));
  return { w,h,u,y,reach,distance };
}

function hero(cast,s,{ w,y,u,distance },reduced) {
  const a = s.action;
  const threat = s.enemies.find(e=>e.phase==='windup' || e.phase==='run');
  const face = a.kind==='idle' && threat ? threat.side : s.face;
  let pose = 0, x = .5*w, dy=0, turn=0, sy=1, sx=1;
  const t = a.duration ? clamp(a.age/a.duration) : 0;
  switch (a.kind) {
    case 'hit': {
      // Snap straight to the contact drawing for the frozen instant, then
      // withdraw through the half guard. Travel depends on the actual
      // reach of this hero's punch, cross or kick.
      const strike = a.stage+2;
      pose = t<.52 ? strike : t<.78 ? 6 : 1;
      const cel = cast(s.hero,strike);
      const reach = cel.w + cel.x - .022;
      const retreat = clamp((t-.27)/.73);
      const extend = Math.max(.012,distance(a.contact)/u - reach - .105);
      x += face*u*extend*(1-retreat*retreat);
      sx = 1 + .06*(1-t);
      sy = 1 - Math.sin(t*Math.PI)*.046;
      turn = .024*face*(1-t);
      break;
    }
    case 'miss':
      pose = t<.2 ? 2 : t<.59 ? 3 : t<.82 ? 6 : 1;
      x += face*u*Math.sin(t*Math.PI)*.185;
      turn = .08*face*Math.sin(t*Math.PI);
      sy = 1-.07*Math.sin(t*Math.PI);
      break;
    case 'tag':
      pose = t<.67 ? 8 : t<.86 ? 2 : 1;
      sy = 1 - .128*Math.sin(Math.PI*t);
      dy = reduced || t>.4 ? 0 : -.079*u*(1-t/.4)**2;
      break;
    case 'hurt':
      pose = t<.67 ? 7 : t<.87 ? 2 : 1;
      x -= face*u*(.07+Math.sin(t*Math.PI)*.09);
      turn = -.136*face*(1-t);
      dy = -.07*u*Math.sin(t*Math.PI);
      break;
    default:
      // Guard tightens at the windup. A dip telegraphs the perfect
      // window even on a small screen where the label is easy to miss.
      if (threat?.phase === 'windup') pose = threat.perfect ? 2 : 1;
      if (!reduced) {
        const sway = Math.sin(s.clock*7.1);
        sy = 1 + sway*.017;
        sx = 1 - sway*.009;
        turn = Math.sin(s.clock*4.7)*.011;
      }
  }
  return { frame:cast(s.hero,pose), x, y:y+dy, h:u*sy, w:u*sx, turn, flip:face };
}

function passenger(cast,e,{ w,y,u,distance },reduced) {
  const sheet = e.boss ? 'bosses' : 'enemies';
  const size = heights[e.kind]*u;
  let pose = 0, dy=0, turn=0, sx=1, sy=1, alpha=1;
  let dx = distance(e.distance);
  const t = e.phaseAge;
  switch (e.phase) {
    case 'run': {
      const step = t * (e.kind==='runner' ? 4.2 : 3.18);
      const p = reduced ? .25 : step - Math.floor(step);
      const bounce = (1-Math.cos(p*Math.PI*4))*.5;
      pose = p<.26 || (p>.54 && p<.75) ? 0 : 1;
      dy = -bounce*.047*size;
      sy = 1 - (1-bounce)*.046;
      turn = -e.side*(.062+bounce*.026);
      if (e.boss && e.turns>0) {
        // The boss vaults back into position after a clean hit.
        const arc = clamp(t/(e.approach-e.window));
        dy -= Math.sin(arc*Math.PI)*u*.29;
        turn -= Math.sin(arc*Math.PI)*.12*e.side;
      }
      break;
    }
    case 'windup': {
      const p = 1-e.eta/e.window;
      pose = p>.88 && !e.boss ? 2 : 0;
      sy = 1-.073*Math.sin(p*Math.PI);
      sx = 1+.036*Math.sin(p*Math.PI);
      turn = e.side*(.128*Math.sin(p*Math.PI) - .056*p);
      break;
    }
    case 'ko':
    case 'hurt': {
      const flying = e.phase==='ko';
      const p = clamp(t/(flying ? .42 : .145));
      pose = 3;
      if (flying) {
        dx += p*(reduced ? .15*u : u*1.44+w*.17);
        dy = reduced ? 0 : -u*(2.69*p*(1-p)-.39*p);
        turn = reduced ? 0 : e.side*(1.39*p+.05);
        alpha = 1-clamp((p-.55)/.45);
      } else {
        dx += .154*u*Math.sin(p*Math.PI);
        dy = -.129*u*Math.sin(p*Math.PI);
        turn = e.side*.174;
      }
      break;
    }
    case 'attack': {
      pose = 2;
      const p = clamp(t/.32);
      dx = mix(dx,.58*u,1-p) + .34*u*p*p;
      alpha = 1-clamp((p-.58)/.42);
      turn = -e.side*.078;
      break;
    }
  }
  pose += rows[e.kind];
  return { e, x:.5*w+dx*e.side, y:y+dy, w:size*sx, h:size*sy, flip:e.side, turn, frame:cast(sheet,pose), alpha };
}

function shadow(c,v,y,u) {
  const ground = clamp(1-(y-v.y)/u);
  if (!ground) return;
  c.save();
  c.globalAlpha *= ground;
  light(c,'#010512f8',v.x,y,.61*v.w,.097*v.h);
  light(c,'#030411ea',v.x,y,.47*v.w,.046*v.h);
  // Broken reflections on the wet service panels.
  c.beginPath();
  c.rect(v.x-v.w,y,2*v.w,.164*u);
  c.clip();
  c.globalAlpha *= .36;
  c.translate(0,y*2);
  c.scale(1,-1);
  drawCel(c,v.frame,v.x,v.y,v.h,v.flip,v.turn,v.w);
  c.restore();
}

function ink(c,v,opacity=1) {
  c.save();
  c.globalAlpha *= opacity;
  drawCel(c,v.frame,v.x,v.y,v.h,v.flip,v.turn,v.w);
  c.restore();
}

function gate(c, { w,y,u,reach }, side, target) {
  c.save();
  c.translate(.5*w,y);
  c.scale(side*u,u);
  const x = reach/u;
  const color = target ? target.perfect ? WHITE : GOLD : '#fff1b396';
  if (target) {
    const g = shade(c,-1,0,'#ffdc4700','#ffd83c19','#ffdc475c');
    rect(c,g,x-.42,-1,.49,1.08);
    light(c,'#ffad299d',x,0,.62,.17);
  }
  for (let i=0;i<3;i++) {
    const dx = x-.113*i;
    poly(c,color,dx-.06,-.112,dx+.064,-.019,dx+.037,.092,dx-.028,.092,dx-.002,-.019,dx-.127,-.112);
  }
  c.restore();
}

// An opponent who switches sides after an impact physically crosses the roof.
// Read the resulting side from the rules instead of predicting a boss pattern.
function vault(foe,origin,{w,u,distance}) {
  const e = foe.e;
  if (!origin || e.phase!=='run' || origin.side===e.side) return;
  const t = clamp(e.phaseAge/.232);
  if (t===1) return;
  const arc = Math.sin(t*Math.PI);
  foe.x = mix(w*.5+origin.side*distance(origin.distance),foe.x,t*(2-t));
  foe.y -= .53*u*arc;
  foe.turn -= e.side*.31*arc;
  foe.alpha = 1-.14*arc;
}

function spray(c,v,side,t) {
  if (t>1) return;
  c.save();
  c.translate(v.x,v.y);
  c.scale(side*v.w,v.h);
  c.globalAlpha = .81*(1-t);
  for (let i=0; i<12; i++) {
    const len = noise(i+94)*.42+.18;
    const dx = -.088-len*t;
    const dy = .027-noise(i)*t*(1-t)*.72;
    const x = i%4 ? -.27 : .36;
    poly(c,i%3 ? '#a0eaff' : WHITE,x+dx,dy,x+dx-.084,dy-.047,x+dx-.026,dy);
    if (!(i%4)) poly(c,WHITE,x,0,x+dx-.244,.007,x+dx*.51,-.011);
  }
  c.restore();
}

// Dazzling neon magenta/cyan afterimage slash ribbons with luminous core & spark edge.
function swipe(c,x,y,u,side,color,t,reverse=false,overdrive=false) {
  c.save();
  c.globalAlpha *= clamp(1-t);
  c.translate(x,y);
  c.scale(u*side,u*(reverse ? -1 : 1));
  c.rotate(-.12 + t*.26);
  const alt = overdrive ? GOLD : color === '#67f8ff' ? '#ff44cc' : '#5bfaff';
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i=0;i<7;i++) {
    const k = i*.021;
    c.beginPath();
    c.moveTo(-.47+k,.02+k*1.4);
    c.bezierCurveTo(-.43,.22+k,.21,.035+k,.38,-.11+k);
    c.quadraticCurveTo(-.14,.21+k+(i===2 ? .145 : .02),-.47+k,.02+k*1.4);
    c.fillStyle = i===0 ? alt+'88' : i===2 ? color : i===4 ? WHITE : i===6 ? alt+'cc' : color+'b8';
    c.fill();
  }
  c.restore();
  c.restore();
}

function burst(c,{w,u,y,distance},event,t,reduced,heroColor) {
  const { side, perfect, type, chain=0 } = event;
  const hurt = type==='hurt';
  const color = hurt ? '#ff5133' : perfect ? GOLD : heroColor;
  const x = w*.5+side*(hurt ? .11*u : distance(event.distance)-.078*u);
  const py = y-u*(hurt ? .65 : !event.tag && chain%3===0 ? .794 : .694);
  const travel = clamp(t/.41);
  const fade = 1-travel;
  if (!fade) return;
  c.save();
  c.translate(x,py);
  c.scale(u*side,u);
  c.globalAlpha = fade;
  light(c,color+'ad',0,0,.53,.54);
  if (!reduced) {
    for (let i=0; i<23; i++) {
      const angle = noise(i+chain)*5.26-3.74, f = .18+.78*noise(i*3+chain);
      const dx = Math.cos(angle)*f, dy = Math.sin(angle)*f;
      const k = .91*(1-fade*fade);
      const a = dx*k, b = dy*k+travel*travel*.51;
      const len = (i%5 ? .144 : .327)*fade;
      poly(c,i%4 ? i%2 ? color : WHITE : '#ff7a36',a,b,a+dx*len,b+dy*len,a-dy*.038*fade,b+dx*.033*fade);
    }
  }
  if (t<.19) {
    const p = clamp(1-t/.19)*(perfect ? 1.055 : .876);
    c.rotate(-.245*t);
    c.scale(p,p);
    // Asymmetric ink splinters. The long tips always point away from
    // the player, leaving the attacker's expression and the score legible.
    for (let i=0;i<15;i++) {
      const a = i*.42, r = noise(chain+i*12)*.357+.126;
      const dx = Math.cos(a), dy = Math.sin(a);
      const x = dx*r*(dx<0 ? .655 : 1.04), y = dy*r*(dy<0 ? .764 : 1.14);
      poly(c,i%3===0 ? color : WHITE,-dy*.099,dx*.099,x,y,
        x*.61+dy*.033,y*.61-dx*.033,x*.73+dy*.081,y*.73-dx*.081,dy*.056,-dx*.056);
      if (!(i%4)) line(c,color,.008,x,y,x*1.27+dy*.019,y*1.27-dx*.019,x*1.42,y*1.42);
    }
    poly(c,WHITE,-.115,-.022,.66,-.062,.08,.042,-.261,.012);
  }
  c.restore();
}

// A crack starts a new branch at each joint. Quantising the seed gives the
// arcs the same stepped cadence as a cel-animated bolt of electricity.
function electricity(c,x,y,length,rise,size,color,seed) {
  for (let i=0; i<7; i++) {
    const t = i/7, t2 = (i+1)/7;
    const x1 = x+length*t, x2 = x+length*t2;
    const y1 = y+rise*t+(noise(seed+i)-.5)*size*Math.sin(t*Math.PI);
    const y2 = y+rise*t2+(noise(seed+i+1)-.5)*size*Math.sin(t2*Math.PI);
    line(c,color,size*.112,x1,y1,x2,y2);
    line(c,WHITE,size*.033,x1,y1,x2,y2);
    if (i===2 || i===5) line(c,color,size*.059,x1,y1,x1+length*.06,y1-size*.34,x1+length*.175,y1-size*.47);
  }
}

function charged(c,v,time,color,reduced) {
  const t = reduced ? 0 : Math.floor(time*15);
  c.save();
  c.translate(v.x,v.y);
  c.scale(v.w,v.h);
  c.globalAlpha = .82;
  light(c,color+'7c',0,-.039,.61,.35);
  for (const side of [-1,1]) {
    const seed = t+side*31;
    const width = .24+.23*noise(seed);
    electricity(c,0,-.018,side*width,-.18*noise(seed+97),.137,color,seed);
  }
  c.restore();
}

function tagWave(c,s,{w,y,u},color,reduced,player) {
  const p = clamp(s.action.age/.46);
  c.save();
  c.globalAlpha = (1-p)*.81;
  rect(c,'#07041cc5',0,0,w,y+u);
  for (const side of [-1,1]) {
    c.save();
    c.translate(w*.5,y);
    c.scale(side,1);
    for (let i=0; i<22; i++) {
      const x = w*(noise(i)*.45+(reduced ? 0 : p*.368));
      const h = u*(.064+noise(i+23)*.62);
      poly(c,i%3 ? color+'af' : WHITE,x,0,x+.16*u,-h*.38,x+.089*u,-h*.17,x+.297*u,-h,x+u*.071,0);
    }
    c.restore();
  }
  light(c,color+'d9',w*.5,y-u*.27,w,.84*u);
  rect(c,WHITE,0,y-.034*u,w,.019*u);
  const seed = reduced ? 0 : Math.floor(p*9);
  // Pin the leading edge to the uppercut. AGI sends a beam off the
  // knuckles while Vlad conducts the charge down through the carriage.
  const fistX = (s.hero==='agi' ? .346 : .322)*player.w;
  const fistY = player.y-.96*player.h;
  if (!reduced && p<.67) {
    const tip = player.x + fistX*s.face;
    light(c,color+'dd',tip,fistY,.25*u,.25*u);
    if (s.hero==='vlad') {
      electricity(c,tip,fistY,.15*u*s.face,y-fistY,.18*u,color,seed);
    }
  }
  if (s.hero==='agi') {
    c.translate(w*.5,y);
    c.scale(s.face,1);
    const start = fistX, py = fistY-y;
    for (let i=0; i<17; i++) {
      const dist = (.51+noise(seed+i)*.52)*w*.48;
      const end = py+(noise(i*13+seed)-.5)*u*.42;
      poly(c,i%2 ? color+'c2' : WHITE,start,py-u*.041,dist,end,start,py+.06*u);
    }
    electricity(c,start,py,w*.46-start,.038*u,.119*u,color,seed);
  } else {
    for (const side of [-1,1]) {
      electricity(c,w*.5,y,.5*w*side,-.29*u,.287*u,color,seed+side);
      electricity(c,w*.5,y,.5*w*side,-.017*u,.112*u,color,seed);
    }
  }
  c.restore();
}

function callout(c,e,t,{w,y,u},reduced) {
  const hurt = e.type==='hurt', miss = e.type==='miss', od = e.type==='overdrive';
  const text = od ? 'ECHO DRIVE · 2×!' : hurt ? 'OUCH!' : miss ? 'MISS' :
    e.overdrive ? 'PHANTOM!' : e.perfect ? (e.driveStreak >= 3 ? 'PERFECT ×' + e.driveStreak + '!' : 'PERFECT!') : '+'+e.points;
  const color = od ? '#ff5ee6' : hurt ? '#ff664e' : miss ? '#f8c1b4' : e.perfect || e.overdrive ? GOLD : WHITE;
  const k = Math.min(w/515,u/188,1.74);
  const x = od ? .5*w : .5*w + e.side*Math.min(.314*w,1.31*u);
  const p = clamp(t/.67);
  c.save();
  c.globalAlpha = clamp((1-p)*2.75);
  c.translate(x,y-u*(od ? 1.46 : 1.201+(reduced ? .12 : .352*p)));
  c.rotate((e.side || -1)*.11);
  const size = k*(reduced ? 1 : 1+clamp(1-p*5)*.22);
  c.scale(size,size);
  lettering(c,comic(od ? 42 : e.perfect ? 37 : 31),text,color,0,0,'center',5);
  if ((e.perfect || e.overdrive) && e.points) lettering(c,comic(22),'+'+e.points,WHITE,0,25,'center',4);
  c.restore();
}

export function createRenderer({ reduced=false, demo=false } = {}) {
  const art = {}, cast = makeCast(art), train = scenery();
  const flash = new Flash();
  let loaded = false, lastTime = 0;
  const ready = Promise.all([
    vistaReady,
    ...Object.entries(sheets).map(async ([key,path])=>{
      await load(art,key,path);
      // Warm the key drawings before the first punch.
      if (key === 'agi' || key === 'vlad') {
        for (let i=0; i<9; i++) cast(key,i);
      } else cast(key,0);
    }),
    load(art,'faces','lasttrain/faces'),
  ]).then(()=>{ loaded = true; });
  let events = [];
  function event(e,s) {
    if (e.type==='hit' || e.type==='hurt' || e.type==='miss' || e.type==='overdrive') events.push({...e, at:s.clock});
    if (e.type==='overdrive') flash.trigger('#ff42c8', .44, .26);
    else if (e.type==='tag') flash.trigger(tint(s.hero), .36, .22);
    else if (e.type==='hit' && e.perfect) flash.trigger(e.overdrive ? '#ff5ee6' : GOLD, .18, .12);
    else if (e.type==='hurt') flash.trigger('#ff3c2e', .28, .18);
  }
  let previous = null;
  function reset() { events=[]; previous=null; lastTime=0; flash.clear(); }

  function draw(c,s,w,h) {
    if (!loaded || !w || !h) return;
    const dt = Math.max(0, Math.min(.1, s.time - lastTime));
    lastTime = s.time;
    flash.update(dt);
    events = events.filter(e=>e.at<=s.clock && s.clock-e.at<.67);
    const stage = layout(w,h);
    const { y,u } = stage, color = tint(s.hero), a = s.action;
    const overdrive = s.overdrive > 0, rush = s.relayRush > 0;
    const player = hero(cast,s,stage,reduced);
    const foes = s.enemies.map(e=>passenger(cast,e,stage,reduced)).sort((a,b)=>b.e.distance-a.e.distance);
    if (s.boss && !reduced) {
      if (s.boss.phase==='hurt' || s.boss.phase==='attack') previous = {side:s.boss.side,distance:s.boss.distance};
      else if (previous && s.boss.turns) {
        const v = foes.find(f=>f.e.boss);
        if (v) vault(v,previous,stage);
      }
    }
    c.save();
    const stun = a.kind==='tag' || a.kind==='hit' || a.kind==='hurt';
    if (stun && !reduced) {
      const strength = (a.kind==='tag' ? 1.3 : a.perfect || a.kind==='hurt' ? 1 : .62)*clamp(1-a.age/.19);
      const zoom = 1+.042*strength;
      c.translate(w*.5+a.side*strength*u*.019*Math.cos(s.time*103),y+strength*u*.011*Math.sin(s.time*139));
      c.scale(zoom,zoom);
      c.translate(-w*.5,-y);
    }
    train(c,s,stage,reduced);
    if (overdrive && !reduced) {
      drawSpeedLines(c, w, h, s.clock * 1.9, '#ff48c8', .62);
      drawSpeedLines(c, w, h, s.clock * 1.9 + .5, '#59f8ff', .38);
    } else if (rush && !reduced) {
      drawSpeedLines(c, w, h, s.clock * 1.4, color, .26);
    }
    for (const side of [-1,1]) gate(c,stage,side,s.enemies.find(e=>e.side===side && e.inRange));
    if (a.kind==='tag') tagWave(c,s,stage,color,reduced,player);
    if (a.kind==='hurt') {
      c.save();
      c.globalAlpha = clamp(1-a.age/.31);
      rect(c,shade(c,0,h,'#ff432dc2','#ae250925','#ff381181'),0,0,w,h);
      c.restore();
    }
    light(c,color+'56',player.x,y-.43*u,.65*u,.64*u);
    if (overdrive) drawGlow(c, player.x, y - .46 * u, u * .95, '#ff48c8', .48);
    else if (rush) drawGlow(c, player.x, y - .46 * u, u * .78, color, .34);
    shadow(c,player,y,u);
    for (const v of foes) {
      shadow(c,v,y,u);
      if (v.e.boss && v.e.phase==='windup') {
        const bossColor = ['#45edff','#ff962f','#dd60ff'][s.district];
        charged(c,v,s.clock,bossColor,reduced);
      }
      if (v.e.phase==='ko' && v.e.phaseAge<.235 && !reduced) {
        ink(c,{...v,x:v.x-v.e.side*.19*u,y:v.y+.069*u},.154);
      }
      if (v.e.phase!=='attack') ink(c,v,v.alpha);
    }
    if (!reduced && a.kind==='hit' && a.age<.17) {
      const phantom = overdrive || rush || s.driveStreak >= 2;
      const ghosts = phantom ? 3 : 2;
      for (let g = ghosts; g >= 1; g--) {
        ink(c, { ...player, x: player.x - a.side * (.088 * g) * u }, phantom ? (.42 / g) : (.34 / g));
      }
    }
    if (s.echo===100 || overdrive) charged(c,player,s.clock,overdrive ? '#ff5ee6' : color,reduced);
    ink(c,player);
    for (const v of foes) if (v.e.phase==='attack') ink(c,v,v.alpha);
    if (!reduced && (a.kind==='hit' || a.kind==='miss')) spray(c,player,a.side,a.age/.244);
    if (a.kind==='hit' || a.kind==='miss') {
      const hit = a.kind==='hit';
      const t = hit ? a.age/.25 : (a.age/a.duration-.225)*2.8;
      if (t>=0 && t<1) swipe(c,hit ? w*.5+a.side*stage.distance(a.contact) : player.x+a.side*.5*u,
        y-u*(a.stage===3 ? .81 : .702),u,a.side,hit ? color : '#8998be',t,a.stage===2,overdrive || rush);
    }
    for (const e of events) if (e.type!=='miss' && e.type!=='overdrive') burst(c,stage,e,s.clock-e.at,reduced,color);
    if (a.kind==='tag') tagPanel(c,s,stage,art,reduced);
    flash.draw(c, w, h);
    c.restore();
    c.save();
    if (a.kind!=='tag' && !s.interlude) {
      for (const e of events) {
        const age = s.clock-e.at;
        if (e.tag || (age>.11 && s.enemies.some(f=>f.side===e.side && f.inRange))) continue;
        callout(c,e,age,stage,reduced);
      }
    }
    for (const v of foes) {
      if (v.e.boss && v.e.turns && v.e.phase==='run' && v.e.phaseAge<.2) continue;
      marker(c,v.e,v,w,reduced);
    }
    hud(c,s,stage,art,reduced,demo);
    c.restore();
  }
  return { ready, event, reset, draw };
}
