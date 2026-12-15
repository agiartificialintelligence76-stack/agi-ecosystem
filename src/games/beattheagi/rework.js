// Both plans resolve together. AGI-1 commits before the player selects a lane.
import { sky, text, box, disc, line, path, star, glow, roll, pick, clamp } from '../kit/ink.js';

export const info = {
  title:'Mirror Court', genre:'Mind games', line:'Read her tell and counter in three lanes', tags:['puzzle','action'],
  goal:'Reflect a hit with Mirror', hint:'Choose a lane, then send a move',
  steps:[
    ['Read her tell', 'AGI-1 has already picked her move. One lane is crossed out. She will land in one of the other two. Pick your lane.'],
    ['Commit together', 'Beam hits a rival in your lane for 3 and adds one charge. Ripple spends one to hit a neighboring lane for 2. Mirror spends two to reflect a hit back.'],
    ['Outwit her', 'Landing on the star adds a charge. She learns your habits. Drop her to zero or lead after 12 turns. Ties go to the house.'],
  ],
  touch:[['Tap a lane','Move your token'],['Tap a move','Commit the turn']],
  keys:[['1 / 2 / 3','Select lane'],['A / S / D','Beam / Ripple / Mirror']],
  win:'i read your mind. the spelling threw me off.',lose:'you almost had me. i had to think twice.',
  accent:'#ffb1dc',bg:'#210e36',
};
const costs=[-1,1,2],moves=['Beam','Ripple','Mirror'];
const x=i=>76+124*i;
const pink='#ffa2dc', aqua='#87fce6';
function damage(a,b) {
  const dist=Math.abs(a.lane-b.lane);
  return a.move===0 && !dist ? 3 : a.move===1 && dist===1 ? 2 : 0;
}
function trade(a,b) {
  const hitA=damage(a,b), hitB=damage(b,a);
  if (a.move===2) return [0,hitB];
  if (b.move===2) return [hitA,0];
  return [hitB,hitA];
}
function plans(power) {
  const out=[];
  for(let lane=0;lane<3;lane++) for(let move=0;move<3;move++) {
    if(power>=costs[move]) out.push({lane,move});
  }
  return out;
}
function decide(s) {
  s.bonus=Math.floor(roll(s)*3);
  // A biased prediction from recent choices, never from this turn's inputs.
  const options=plans(s.rival.energy);
  let best=-Infinity;
  for(const p of options) {
    const sample=s.history.slice(-4);
    let value=roll(s)*3 + (p.lane===s.bonus?.45:0) - costs[p.move]*.12;
    for(const seen of sample) {
      const [loss,gain]=trade(p,seen);
      value+=(gain-loss)/sample.length;
    }
    if(value>best) { best=value; s.secret=p; }
  }
  s.closed=pick(s,[0,1,2].filter(i=>i!==s.secret.lane));
  s.reveal=0;
  s.caption='She ruled out lane '+(s.closed+1);
}
export function create(seed) {
  const s={seed,t:0,score:0,turn:1,history:[],reflections:0,
    player:{hp:9,energy:1,lane:1},rival:{hp:9,energy:1,lane:1}};
  decide(s);
  return s;
}
function resolve(s,move) {
  if(s.player.energy<costs[move]) { s.sound='error'; s.toast='Need more charge'; return; }
  const p={move,lane:s.player.lane};
  const [us,them]=trade(p,s.secret);
  s.history.push(p);
  s.player.move=move;
  Object.assign(s.rival,s.secret);
  s.reveal=1.14;
  for(const fighter of [s.player,s.rival]) {
    fighter.energy=clamp(fighter.energy-costs[fighter.move]+Number(fighter.lane===s.bonus),0,3);
    fighter.hp=Math.max(0,fighter.hp-(fighter===s.player?us:them));
  }
  s.score+=100*them;
  if(them && move===2) { s.star=true; s.reflections++; s.score+=150; }
  s.sound=them?'combo':us?'hurt':'whoosh';
  s.received=us; s.dealt=them;
  s.caption=them&&move===2?'Reflected!':us&&s.rival.move===2?'She reflected!':them&&us?'Crossfire':them?'Direct hit':us?'She read you':'Both missed';
}
export function input(s,e) {
  if(s.over || s.reveal) return;
  let lane=-1,move=-1;
  if(e.type==='down') {
    if(e.y>=72&&e.y<=379) lane=Math.floor(e.x*3/400);
    if(e.y>=478&&e.y<=585) move=Math.floor(e.x*3/400);
  } else if (e.type==='key') {
    lane='123'.indexOf(e.key); move='asd'.indexOf(e.key);
    if(e.key==='arrowleft' || e.key==='arrowright') lane=(s.player.lane+(e.key==='arrowleft'?-1:1)+3)%3;
  }
  if(lane>=0 && lane<3) { s.player.lane=lane;s.sound='tap'; }
  if(move>=0 && move<3) resolve(s,move);
}
export function tick(s,dt) {
  if(!s.reveal || s.over) return;
  s.reveal=Math.max(0,s.reveal-dt);
  if(s.reveal) return;
  if(!s.player.hp || !s.rival.hp || s.turn===12) {
    s.over=true; s.won=s.player.hp>s.rival.hp;
    if(s.won) s.score+=500+100*s.player.hp;
    s.stats=[['Hearts',s.player.hp+' vs '+s.rival.hp],['Reflections',s.reflections]];
  } else {
    s.turn++; decide(s);
  }
}
export function bot(s) {
  if(s.reveal || s.t<(s.wait??.25)) return;
  if(s.pick) {
    input(s,{type:'key',key:'asd'[s.pick.move]}); s.pick=null;
    s.wait=s.t+1.46;
    return;
  }
  // Rate each playable move against all legal moves in the two open lanes.
  const options=plans(s.rival.energy).filter(p=>p.lane!==s.closed);
  let top=-Infinity;
  for(const p of plans(s.player.energy)) {
    const value=options.reduce((sum,enemy)=>{
      const [us,them]=trade(p,enemy);
      return sum+them-us;
    },0)/options.length + (p.lane===s.bonus?.3:0) - .07*costs[p.move];
    if(value>top) { top=value; s.pick=p; }
  }
  input(s,{type:'key',key:String(s.pick.lane+1)}); s.wait=s.t+.37;
}
function portrait(c,X,Y,col,agi,t) {
  c.save();c.translate(X,Y+Math.cos(t*2.5)*2);
  glow(c,0,0,57,col);
  if (agi) for(let j of [-1,1]){
    path(c,[[j*10,-23],[j*27,-35],[j*29,-13],[j*46,13],[j*22,23],[j*14,3]],col,'#391a48',3);
    line(c,j*23,-19,j*29,6,'#ca65c0',4);
  }
  disc(c,0,0,27,col,'#1f133d',3);
  if (!agi) for(const i of [-1,1]) {
    line(c,14*i,-17,18*i,-33,'#4ebcbf',3);
    disc(c,18*i,-34,5,aqua,'#2d1640',2);
  }
  box(c,-21,-11,42,27,12,'#241635');
  for(const i of [-1,1]) line(c,i*8,-2,i*8,5,col,4);
  if(agi) star(c,4,-19,9,'#fff8ae');
  c.restore();
}
function status(c,name,y,a,col,hit) {
  text(c,name,20,y,16,col,'left');
  for(let i=0;i<9;i++) box(c,84+i*17,y-9,13,18,4,a.hp>i?col:'#563961');
  for(let i=0;i<3;i++) star(c,270+24*i,y,12,i<a.energy?'#ffe286':'#664670');
  if(hit) text(c,'−'+hit,364,y,18,'#fff4c8');
}
export function draw(c,s,reduced) {
  sky(c,'#49144b','#0c112d');
  const t=reduced?0:s.t;
  for(let i=0;i<26;i++) star(c,137*i%400,90+i*83%312,3+Math.sin(t+i),'#dfc0ed88',4);
  status(c,'AGI-1',29,s.rival,pink,s.reveal&&s.dealt);
  status(c,'YOU',404,s.player,aqua,s.reveal&&s.received);
  text(c,'TURN '+s.turn+' / 12     ·     '+s.caption,200,64,16,'#fff6ff');
  for(let i=0;i<3;i++){
    const X=x(i),chosen=s.player.lane===i;
    box(c,X-56,89,112,284,22,chosen?'#453876b0':'#211233ad',chosen?aqua:'#915687',chosen?3:1);
    line(c,X-54,228,X+54,228,'#fff4',1);
    if(i===s.bonus) {
      disc(c,X,228,22,'#322253','#ffd883',2);
      star(c,X,228,16,'#ffe586',5,t*.45);
    }
    if(!s.reveal) {
      if(i===s.closed) {
        for(const j of [-1,1]) line(c,X-13*j,132,X+13*j,158,'#905a8c',6);
      } else {
        portrait(c,X,145,pink,true,t);
        text(c,'?',X,190,17,pink);
      }
    }
    text(c,i+1,X,350,16,chosen?aqua:'#cea8df');
  }
  const u=x(s.player.lane),v=x(s.rival.lane);
  if(s.reveal) {
    const k=reduced?1:Math.min(1,(1.14-s.reveal)*4);
    for(const f of [s.player,s.rival]) {
      const X=x(f.lane),player=f===s.player,Y=player?303:145;
      const color=player?aqua:pink;
      if (f.move===2) disc(c,X,Y,47,null,color,5);
      else {
        for(const i of f.move===1?[-1,1]:[0]) {
          if(f.lane+i<0||f.lane+i>2) continue;
          line(c,X,Y,X+124*i*k,Y+(player?-155:155)*k,color+'ab',8);
          line(c,X,Y,X+124*i*k,Y+(player?-155:155)*k,'#fff',2);
        }
      }
      box(c,X-45,Y+(player?-59:37),90,24,8,'#1e1434');
      text(c,moves[f.move],X,Y+(player?-47:49),14,color);
    }
    portrait(c,v,145,pink,true,t);
  }
  portrait(c,u,303,aqua,false,t);
  text(c,'Star lane gives +1 charge',200,447,15,'#ffe997');
  for(let i=0;i<3;i++) {
    const X=71+129*i;
    const col=[aqua,'#fdd999',pink][i];
    box(c,X-60,478,120,103,18,s.player.energy>=costs[i]?col:'#59506e',col,1);
    const ink=s.player.energy>=costs[i]?'#211737':'#fff';
    text(c,moves[i],X,503,19,ink);
    text(c,['Same lane · 3','Next lane · 2','Reflect hit'][i],X,533,14,ink);
    text(c,['+1','−1','−2'][i]+' charge',X,558,14,ink);
  }
}
