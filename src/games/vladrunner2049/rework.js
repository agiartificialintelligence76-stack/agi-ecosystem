// A simultaneous command fighter. The player edits a three-beat strip, then
// the same resolver used for the forecast drives a frame-by-frame comic.
import { box, disc, glow, line, path, roll, sky, star, text } from '../kit/ink.js';

const GOLD = '#ffe36a', PINK = '#ff588a', ICE = '#74f5fd', IVORY = '#fffbe9', INK = '#100d24';
const NAME = ['SILVER', 'FURNACE', 'ORACLE'];
const LIFE = [24, 33, 43];
const INTENT = ['HIGH','LOW','OPEN','CRUSH'];
const MOVES = ['DUCK','VAULT','STRIKE','TAG'];
const COST = 3;
export const info = {
  title: 'Three Beat Takeover', genre: 'Tag tactics', line: 'Script a tag team combo, beat three bosses', tags: ['action','puzzle'],
  goal: 'Knock out Furnace with both partners standing', hint: 'Queue three moves, then play your strip',
  steps: [
    ['Read the strip', 'Counter HIGH with Duck and LOW with Vault. Strike an OPEN boss for extra damage. A wrong read costs health.'],
    ['Plan your charge', 'Counters add one bolt. Strike adds two even on a trade. Spend three to Tag out and crush any attack. An incoming CRUSH can only be blocked with Tag.'],
    ['Switch the lead', 'Tag brings in the other fighter. Vlad hits harder. AGI-1 charges faster on counters. Lose either partner and the run ends. Clear three bosses in five strips each.']
  ],
  keys: [['1 - 4','Queue move'],['Backspace','Undo'],['Enter / Space','Fight']],
  touch: [['Tap move','Add to strip'],['Undo / Fight','Edit or commit']],
  win: 'my turn to pick the diner. vlad gets the booth with the wall.', lose: 'we can fix it in the next panel. probably.',
  accent: GOLD, bg: '#110c20'
};
function strip(s) {
  s.queue = [];
  s.intent = Array.from({length: 3}, (_, i) => {
    const n = roll(s);
    if (n < .14 + s.boss * .04 && i > 0 && (s.boss || s.round > 1)) return 3;
    return n < .37 ? 0 : n < .73 ? 1 : 2;
  });
  if (!s.boss && !s.round) s.intent = [roll(s) < .5 ? 0 : 1, 2, 3];
  s.round++;
}
export function create(seed) {
  const s = { seed, score: 0, t: 0, boss: 0, round: 0, hp: [12, 12], lead: 0,
    bolts: 1, foe: LIFE[0], streak: 0, best: 0, index: 0, anim: 0, wait: 0, tags: 0, beats: 0 };
  strip(s);
  return s;
}
function resolve(state, i, move) {
  const { lead, bolts } = state;
  const foe = state.intent[i], tag = move === 3;
  const safe = tag || foe === move || foe === 2;
  const charge = Math.min(5, bolts + (tag ? -COST : move === 2 ? 2 : safe ? 1 + lead : 0));
  const streak = safe ? state.streak + 1 : 0;
  const power = tag ? 8 : move === 2 ? (foe === 2 ? 6 : 3) - lead : safe ? 2 - lead : 0;
  const hit = power + (safe && streak % 3 === 0 ? 2 : 0);
  const harm = safe ? 0 : foe === 3 ? 5 : 3 + (state.boss === 2 ? 1 : 0);
  return {charge, streak, hit, harm, lead: tag ? 1 - lead : lead};
}
function forecast(s) {
  let frame = {...s};
  return s.queue.map((move, i) => {
    const r = resolve(frame, i, move);
    frame = {...frame, bolts: r.charge, lead: r.lead, streak: r.streak};
    return r;
  });
}
export function input(s,e) {
  if (s.over || s.anim || s.wait) return;
  let action = -1;
  if (e.type === 'down') {
    if (e.y >= 517) action = e.x < 128 ? 4 : 5;
    else if (e.y >= 420) action = Math.floor(e.x / 100);
    else if (e.y > 317 && e.y <= 393) {
      s.queue.splice(Math.floor(e.x / (400/3))); s.sound = 'back'; return;
    }
  } else if (e.type === 'key') action = ['1','2','3','4','backspace','enter',' '].indexOf(e.key);
  if (action < 0) return;
  if (action >= 5 && s.queue.length === 3) {
    s.index = 0; s.anim = .72; s.sound = 'whoosh';
  } else if (action === 4) {
    s.queue.pop(); s.sound = 'back';
  } else if (action <= 3 && s.queue.length < 3) {
    if (action === 3 && (forecast(s).at(-1)?.charge ?? s.bolts) < COST) {
      s.toast = 'Tag needs 3 bolts'; s.sound = 'error'; return;
    }
    s.queue.push(action); s.sound = 'tap'; s.pitch = 1 + s.queue.length * .18;
  }
}
function impact(s) {
  const move = s.queue[s.index], r = resolve(s,s.index,move);
  s.hp[s.lead] = Math.max(0, s.hp[s.lead] - r.harm);
  s.foe = Math.max(0, s.foe - r.hit);
  s.beats++;
  s.lead = r.lead; s.bolts = r.charge; s.streak = r.streak;
  s.best = Math.max(s.best, s.streak);
  if (move === 3) s.tags++;
  s.score += r.hit * 35 + r.streak * 10;
  s.result = r;
  s.sound = r.harm ? 'hurt' : move === 3 ? 'power' : 'hit';
}
function finish(s,won) {
  s.won = won; s.over = true;
  if (won) s.score += 100 * (s.hp[0] + s.hp[1]);
  s.stats = [['Bosses', s.boss + Number(won)], ['Tags',s.tags], ['Best streak',s.best]];
}
export function tick(s,dt) {
  if (s.over) return;
  if (s.wait) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait) return;
    if (s.hp.includes(0) || s.foe > 0) return finish(s,false);
    if (s.boss === 2) return finish(s,true);
    s.boss++; s.round = 0; s.foe = LIFE[s.boss];
    s.hp = s.hp.map(v => Math.min(12,v + 2));
    strip(s); return;
  }
  if (!s.anim) return;
  if (s.anim > .38 && s.anim - dt <= .38) impact(s);
  s.anim = Math.max(0, s.anim - dt);
  if (s.anim) return;
  if (s.hp.includes(0) || !s.foe || (s.round >= 5 && s.index === 2)) {
    s.wait = .9;
    if (s.foe === 0 && !s.hp.includes(0)) {
      s.star ||= s.boss === 1; s.score += (6 - s.round) * 200; s.sound = 'levelup';
    }
  } else if (++s.index < 3) {
    s.anim = .72; s.sound = 'whoosh';
  } else { s.index = 0; strip(s); }
}
export function bot(s) {
  if (s.anim || s.wait || s.t < (s.decision ?? .22)) return;
  s.decision = s.t + .29;
  const i = s.queue.length;
  let key = 'enter';
  if (i < 3) {
    const n = forecast(s).at(-1)?.charge ?? s.bolts;
    const intent = s.intent[i];
    key = String(1 + (n >= 3 && (intent === 3 || n >= 4 && !s.intent.slice(i+1).includes(3)) ? 3 : Math.min(2,intent)));
  }
  input(s,{type:'key',key});
}

const images = {};
function frame(c,name,index,x,y,w,h,cols=4,rows=2) {
  if (typeof Image === 'undefined') return;
  if (!images[name]) {
    const img = images[name] = new Image();
    img.src = '/images/vladrunner2049/' + name + '.webp';
  }
  const img = images[name];
  if (!img.naturalWidth || !img.complete) return;
  const sw = img.naturalWidth/cols, sh = img.naturalHeight/rows;
  c.drawImage(img,(index%cols)*sw, Math.floor(index/cols)*sh,sw,sh,x,y,w,h);
}
function meter(c,x,y,width,value,max,ink,name) {
  text(c,name,x,y,13,ink,'left');
  text(c,value,x+width,y,13,IVORY,'right');
  box(c,x,y+10,width,7,2,'#3d3247');
  box(c,x,y+10,width*value/max,7,2,ink);
}
function stage(c,s,reduced) {
  const progress = s.anim ? Math.sin(Math.PI*s.anim/.72) : 0;
  const m = s.queue[s.index], active = s.anim && progress > .41;
  const hurt = s.anim && s.anim < .38 && s.result?.harm;
  const time = reduced ? 0 : s.t;
  sky(c,'#312043',INK);
  frame(c,['neon','orange','spire'][s.boss],0,-34,0,478,269,1,1);
  const haze = c.createLinearGradient(0,0,0,245);
  haze.addColorStop(0,'#080817fd'); haze.addColorStop(.42,'#12001c28'); haze.addColorStop(1,'#13001244');
  box(c,0,0,400,270,0,haze);
  for (let i=0; i<36; i++) {
    const x = (i*59 + time * (10+i%3))%405, y = 235-(i*51+time*(16+i%7))%180;
    disc(c,x,y,i%2+.6,(s.boss===1?GOLD:ICE)+'88');
  }
  meter(c,14,19,85,s.hp[0],12,ICE,'VLAD');
  meter(c,113,19,85,s.hp[1],12,PINK,'AGI-1');
  meter(c,248,19,138,s.foe,LIFE[s.boss],GOLD,NAME[s.boss]);
  const x = 8 + progress*59, y = 67-(m===1 ? 45*progress : 0);
  for (const [lx,lw] of [[x+72,75],[301,89]]) {
    c.beginPath(); c.ellipse(lx,244,lw,9,0,0,Math.PI*2); c.fillStyle = '#100b22a0'; c.fill();
  }
  const bossFrame = !s.foe || (active && s.anim < .38 && !hurt) ? 3 : active && s.intent[s.index]!==2 ? 2 : 0;
  frame(c,'bosses',4*s.boss+bossFrame,200-progress*22,41+3*Math.sin(time*3),201,212,4,3);
  if (active && m === 3) {
    glow(c,162,170,90,ICE);
    frame(c,s.lead?'vlad':'agi',5,x-72,y-33,126,152);
  }
  const pose = hurt ? 6 : active ? [7,4,3,7][m] : 0;
  frame(c,s.lead?'agi':'vlad',pose,x,y+Math.sin(time*4)*2,155,184);
  if (s.anim < .38 && s.anim > .08) {
    const r = s.result, color = r.harm ? PINK : GOLD;
    c.save(); c.translate(r.harm ? 150 : 249,129); c.rotate(-.13);
    if (!reduced) {
      star(c,0,0,57*progress,color,11,s.anim);
      star(c,0,0,36*progress,IVORY,8,s.anim);
    }
    box(c,-49,-18,98,36,3,INK,color,2);
    text(c,r.harm ? 'OUCH -'+r.harm : (m===3?'TAG! ':'BAM! ') + r.hit,0,0,18,color);
    c.restore();
  }
  if (s.wait) {
    box(c,78,117,244,45,6,INK,GOLD,2);
    text(c,s.hp.includes(0) ? 'DOWN!' : !s.foe ? 'KNOCKOUT' : 'TIME UP',200,140,26,GOLD);
  }
}
export function draw(c,s,reduced) {
  stage(c,s,reduced);
  const running = !!(s.anim || s.wait);
  const plan = running ? [] : forecast(s);
  const bolts = plan.at(-1)?.charge ?? s.bolts;
  const lead = plan.at(-1)?.lead ?? s.lead;
  box(c,0,259,400,341,0,INK);
  line(c,0,257,400,257,GOLD,4);
  text(c,'BOSS 0'+(s.boss+1)+'   /   STRIP '+s.round+' OF 5',15,279,13,IVORY,'left');
  text(c,(lead ? 'AGI-1' : 'VLAD') + '   '+bolts+' BOLTS',384,279,14,GOLD,'right');
  s.intent.forEach((intent,i)=>{
    const x = 11+i*128, m = s.queue[i];
    const accent = [ICE,PINK,GOLD,'#ff9866'][intent];
    const active = running ? i===s.index : i===s.queue.length;
    box(c,x,297,120,92,8,active ? '#403657' : '#241e37',active ? IVORY : '#524565',active?2:1);
    text(c,INTENT[intent],x+60,315,15,accent);
    box(c,x+6,330,108,53,5,m!=null ? accent : INK);
    text(c,m!=null ? MOVES[m] : ' +  '+(i+1),x+60,348,16,m!=null?INK:IVORY);
    const r = plan[i];
    text(c,r ? (r.harm ? 'Take '+r.harm+'   Hit '+r.hit : 'Safe  /  Hit '+r.hit) :
      m!=null ? 'BEAT '+(i+1) : ['Duck','Vault','Strike','Tag'][intent],x+60,372,13,m!=null ? INK : accent);
  });
  text(c,running ? 'ON AIR   /   '+(s.index+1)+' OF 3' : s.queue.length===3 ? 'READY    /    PLAY YOUR STRIP' : 'CHOOSE BEAT   /   0'+(s.queue.length+1),200,406,13,IVORY);
  MOVES.forEach((m,i)=>{
    const x = i*98+8, color = [ICE,PINK,GOLD,'#c8b5ff'][i], ink = i===3 && bolts<3 ? IVORY : INK;
    box(c,x,424,90,80,8,i===3 && bolts<3 ? '#50485d' : color);
    text(c,(i+1)+'  /  '+['High','Low','Open','All'][i],x+45,441,13,ink);
    text(c,m,x+45,464,18,ink);
    text(c,i<2 ? (lead?'+2 bolts':'+1 bolt') : i===2?'+2 bolts':'-3 bolts',x+45,488,13,ink);
  });
  box(c,9,523,112,58,7,'#2c2342','#594679',2); text(c,'UNDO',65,552,16,IVORY);
  const ready = s.queue.length===3 && !running;
  box(c,130,523,260,58,7,ready?GOLD:'#453955');
  text(c,'FIGHT  >>',260,552,21,ready?INK:'#cbc5dd');
}
