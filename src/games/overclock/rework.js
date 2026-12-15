// The dynamo turns heat into headway. Running in the gold band gets you
// there fastest, but a station can only harvest the energy of a hot arrival.
import { roll, clamp, sky, text, disc, box, path, line, glow } from '../kit/ink.js';
export const info = {
  title: 'Redline Express', genre: 'Hill race', line: 'Drive a steam train on the edge of meltdown', tags: ['arcade','action'],
  goal: 'Charge three depots at redline in one trip', hint: 'Hold to stoke • Release to coast • Tap vent',
  steps: [
    ['Build steam', 'Hold the big lever or the sky to climb. Let go to cool down. Reach the last station before the storm catches your train.'],
    ['Ride the gold', 'From 72 to 99 heat your turbine runs faster. Hit 100 and the boiler locks out while the storm gains on you.'],
    ['Harvest ice', 'Cross a station in gold to earn a coolant canister and a burst of speed. Vent one to shed 43 heat instantly.'],
  ],
  touch: [['Hold', 'Stoke the boiler'],['Vent', 'Spend coolant']],
  keys: [['Hold Space', 'Build steam'],['Release', 'Coast'],['V', 'Vent']],
  win:'i can still hear the whistle in my teeth.', lose:'the next train will be along in one ice age.',
  accent:'#ffca68',bg:'#131932',
};
const cream='#fff1c8',metal='#1e2039',aqua='#74f5ed',hot='#ff5944',gold=info.accent;
const last=1950;
function height(s,x) {
  return Math.sin(x*.022+s.shift)*26 + Math.sin(x*.046)*7 + Math.sin(x*.009)*26;
}
const grade = (s,x) => (height(s,x+4)-height(s,x-4))/8;
export function create(seed) {
  const s={seed,t:0,score:0,pos:0,heat:17,speed:0,held:false,cans:1,red:0,storm:-163,
    depots:[],locks:0,lock:0,started:false,boost:0,run:0,mist:0,combo:0};
  s.shift=roll(s)*6.28;
  for(let i=1;i<=6;i++)s.depots.push(275*i+roll(s)*65);
  return s;
}
function vent(s) {
  if (!s.started || s.over || s.cans<=0 || s.heat<15 || s.lock>0) return;
  s.cans--;s.heat=Math.max(0,s.heat-43);s.mist=.58;s.sound='whoosh';
}
export function input(s,e) {
  if(s.over)return;
  if((e.type==='down' && e.x<133 && e.y>=482)||(e.type==='key'&&e.key==='v'))return vent(s);
  if(e.type==='down' || (e.type==='key'&&e.key===' ')){
    s.held=true;s.started=true;s.press=e.type==='down'?e.id:'space';
  }
  if(e.type==='blur'||e.type==='cancel'||(e.type==='up'&&s.press===e.id)||(e.type==='release'&&e.key===' '))s.held=false;
}
export function tick(s,dt) {
  if(s.over||!s.started)return;
  s.run+=dt;
  s.mist=Math.max(0,s.mist-dt);
  s.boost=Math.max(0,s.boost-dt);
  const hill=grade(s,s.pos);
  if(s.lock>0){
    s.lock=Math.max(0,s.lock-dt);s.heat=Math.max(18,s.heat-49*dt);
  }else{
    s.heat=clamp(s.heat+(s.held ? 29+Math.max(0,hill)*8 : -24)*dt,0,100);
    if(s.heat===100){
      s.lock=1.72;s.locks++;s.sound='explode';s.toast='Boiler locked';s.combo=0;s.boost=0;
    }
  }
  const band=s.heat>=72&&!s.lock;
  const wanted=s.lock?0:Math.max(0,4+s.heat*.37+(band?17:0)+(s.held?10:0)+(s.boost?17:0)-hill*11);
  s.speed+=(wanted-s.speed)*(s.lock?2.4:1.8)*dt;
  const prev=s.pos;
  s.pos+=s.speed*dt;
  s.storm+=(34+14*s.pos/last)*dt;
  for (const x of s.depots) if(prev<x&&s.pos>=x){
    if(band){
      s.red++;s.cans=Math.min(3,s.cans+1);s.boost=2;s.combo++;
      s.sound='combo';s.toast='Charged depot ×'+s.combo;
      if(s.red>=3)s.star=true;
    } else {s.sound='tick';s.combo=0;}
  }
  s.score=Math.floor(s.pos)+s.red*350;
  if(s.pos>=last||s.storm>=s.pos){
    s.over=true;s.won=s.pos>=last;
    if(s.won)s.score+=Math.max(0,Math.ceil((60-s.run)*75));
    s.stats=[['Charged',s.red+' / 6'],['Lockouts',s.locks],['Journey',s.run.toFixed(1)+'s']];
  }
}
export function bot(s) {
  if(s.t<.52)return;
  if(s.heat>=95&&s.cans&&s.depots.every(x=>x<s.pos||x-s.pos>104))vent(s);
  if(!s.held&&s.heat<=77)input(s,{type:'key',key:' '});
  if(s.held&&s.heat>=93)input(s,{type:'release',key:' '});
}
function wheel(c,x,y,r,t){
  disc(c,x,y,r,metal,cream,2);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+t;line(c,x,y,x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2),'#fa7453',2);
  }
  disc(c,x,y,4,gold);
}
function train(c,s,still){
  const t=still?0:s.pos*.18;
  c.save();c.translate(143,261);c.rotate(-Math.atan(grade(s,s.pos)*.46));
  for(let i=0;i<9;i++){
    let a=(i/9+(still?0:s.t*.85))%1;
    disc(c,31-a*110,-60-55*a,5+17*a,s.lock?'#50254299':'#fff8dcaa');
  }
  if(s.boost>0)for(let i=0;i<3;i++)line(c,-138+17*i,-31+9*i,-47,-31+9*i,aqua,5);
  box(c,-56,-52,48,48,4,'#bb3847',metal,3);box(c,-62,-59,57,10,3,metal);
  box(c,-48,-46,25,24,5,gold,metal,3);
  disc(c,-35,-33,8,metal);disc(c,-32,-35,2,cream);
  box(c,-15,-40,67,34,10,metal,'#9b4345',4);
  for(let i=0;i<4;i++)box(c,-9+i*15,-39,5,28,2,gold);
  box(c,23,-64,16,26,2,metal);box(c,17,-66,28,8,3,'#d7533d',metal,2);
  box(c,-60,-13,124,8,2,'#ffb351',metal,2);
  path(c,[[57,-8],[74,11],[47,11]],hot,metal,2);
  path(c,[[52,-26],[157,-46],[157,1]],'#fff38544');
  glow(c,53,-26,32,'#ffe985');disc(c,53,-26,7,cream);
  wheel(c,-37,0,14,t);wheel(c,-4,0,14,t);wheel(c,32,4,10,t);
  const dx=Math.cos(t)*6,dy=Math.sin(t)*6;
  line(c,-37+dx,dy,-4+dx,dy,cream,4);
  if(s.mist)for(let i=0;i<12;i++)disc(c,32-i*8,-45-Math.cos(i)*15,20*s.mist,'#ccfff9ad');
  c.restore();
}
export function draw(c,s,still) {
  const t=still?0:s.t;
  sky(c,'#172141','#ffac78');glow(c,286,136,125,'#ffba6680');
  disc(c,286,136,48,'#ffdfa3');
  for(let j=0;j<3;j++){
    const u=still?0:s.pos*(j+1)*.12;
    for(let i=-1;i<=5;i++) {
      const x=i*123-u%123, y=100+j*39+Math.sin((i+Math.floor(u/123))*32+j)*27;
      path(c,[[x-98,340],[x,y],[x+130,340]],['#625278','#534364','#252a49'][j]);
      path(c,[[x-15,y+36],[x,y],[x+25,y+46],[x+5,y+29],[x+3,y+37]],'#ffd6bd88');
    }
  }
  const h=x=>275+(height(s,s.pos)-height(s,s.pos+(x-143)/2.15));
  for (const z of s.depots.concat(last)) {
    const x=143+(z-s.pos)*2.15;
    if(x< -80||x>480)continue;
    const y=h(x);
    line(c,x,y,x,y-112,metal,7);box(c,x-35,y-121,70,32,6,z===last?gold:aqua,metal,3);
    text(c,z===last?'HOME':'ICE',x,y-104,15,metal);
  }
  for(let i=-1;i<=10;i++){
    const x=i*47-(s.pos*2.15)%47,y=h(x);
    line(c,x,y,x,355,metal,10);line(c,x,y,x+47,348,metal,6);
  }
  for(let i=0;i<400;i+=8)line(c,i,h(i),i+8,h(i+8),metal,8);
  train(c,s,still);
  for(let i=0;i<55;i++){
    const x=(i*79+900-((110*t)%460))%460 - 36;
    const y=45+(i*197+42*t)%289;
    line(c,x,y,x+4,y-2,'#fff9',1.9);
  }
  box(c,12,14,376,57,15,'#12142fe8');
  const gap=Math.ceil(s.pos-s.storm);
  text(c,'STORM   '+gap+' m',26,34,14,gap<70?'#ff836d':cream,'left');
  text(c,Math.max(0,Math.ceil(last-s.pos))+' m   TO HOME',372,34,14,cream,'right');
  line(c,28,54,370,54,'#74668a',6);
  const track=x=>28+342*clamp(x/last,0,1);
  line(c,28,54,track(s.pos),54,gold,5);
  for (const d of s.depots) disc(c,track(d),54,4,aqua);
  disc(c,track(s.pos),54,7,gold,metal,1.4);
  box(c,0,325,400,300,0,'#12162d');
  box(c,15,341,370,128,18,'#222740','#494363',2);
  const color=s.lock?hot:s.heat>=72?gold:aqua;
  text(c,s.lock?'LOCKOUT':s.heat>=72?'REDLINE':'BOILER',34,370,15,color,'left');
  text(c,Math.floor(s.heat)+'°',34,405,43,color,'left');
  for(let i=0;i<25;i++)box(c,138+i*9,365,6,51,2,i*4<s.heat?(i>22?hot:i>=18?gold:aqua):'#474966');
  line(c,300,359,300,421,cream,1);
  text(c,'72',300,348,12,cream);
  const next=s.depots.find(x=>x>s.pos);
  text(c,next?'NEXT ICE   '+Math.ceil(next-s.pos)+' m':'FINAL STRETCH',34,447,13,cream,'left');
  text(c,'CHARGED   '+s.red+' / 6',364,447,13,aqua,'right');
  box(c,16,485,110,95,20,s.cans?aqua:'#858b9b');
  text(c,'VENT',71,518,18,metal);
  text(c,'−43°   ×'+s.cans,71,546,16,metal);
  box(c,138,485,246,98,20,'#bf5739');
  const dy=s.held?7:0;
  box(c,138,485+dy,246,90,20,s.lock?'#e2705f':gold);
  text(c,s.lock?'LOCKED':s.held?'STOKING':'HOLD TO STOKE',261,515+dy,21,metal);
  text(c,s.started?Math.round(s.speed)+' m/s':'Start the express',261,543+dy,15,metal);
}
