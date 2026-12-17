// Airmail Express. Painting observes the run, never its RNG. Everything
// in the playfield is in simulation units until the last HUD pass.
import { FEVER_TIME, SLIPSTREAM_MAX, BOOST_TIME, ROUTES, airmailGrade } from './rules.js';
import { Flash, AmbientMotes, drawSpeedLines, drawGlow } from '../../kit/fx.js';
import { recipientsReady } from './shops.js';
import { vistaReady } from './vista.js';
import { courier } from './courier.js';
import { createTown, skyline } from './town.js';
import {
  box, clamp, curve, envelope, gradient, heart, INK, label, line, NAVY, oval,
  PAPER, PI, poly, RED, shine, SUN,
} from './paint.js';

function paw(c,x,y,k,col) {
  c.save();c.translate(x,y);c.scale(k,k);
  curve(c,col,'M-10 4Q-5 -4 0 -5Q5 -4 10 4Q14 14 1 10Q-14 14 -10 4Z');
  oval(c,col,-12,-4,3,4); oval(c,col,-5,-10,3.4,4.5);
  oval(c,col,5,-10,3.4,4.5); oval(c,col,12,-4,3,4);
  c.restore();
}

function routeGuide(c,s,t) {
  const p=s.landing;
  if(!p||s.lock>.03||p.y-s.y<19)return;
  const goal=p.delivery, bad=p.roofId==null;
  const shade=goal?'#ffbd19':bad?'#f54540':'#4281b0';
  const hi=goal?'#ffeb54':PAPER;
  c.save();
  const d=p.x-s.x,h=p.y-s.y;
  const n=Math.max(2,Math.round(Math.hypot(h,d)/17));
  c.globalAlpha=goal ? .93 : .7;
  // Delay dots close to the paws, where the folded wings and scarf live.
  for(let i=1;i<n;i++){
    const a=(i+(t*4)%1)/n,x=s.x+d*a,y=s.y+h*a*(.6+.4*a);
    if(y>p.y-62||y<s.y+19)continue;
    oval(c,NAVY,x,y,4.4);oval(c,hi,x,y,3);
  }
  const pulse=Math.sin(t*11)*.5+.5;
  const px=p.x,py=p.y;
  c.globalAlpha=1;
  if(!bad) {
    oval(c,NAVY,px,py-2,28,6);
    oval(c,hi,px,py-3,26,4.5);
  }
  c.translate(px,py-30-4*pulse);
  c.scale(goal?1.1:.8,goal?1.1:.8);
  if(goal){
    oval(c,'#fff8bc80',0,-10,29+4*pulse);
    shine(c,-32,-12,7+3*pulse); shine(c,32,-24,6);
  }
  curve(c,shade,'M-22 -9A22 22 0 1 1 22 -9Q22 3 8 12L0 21L-8 12Q-22 3 -22 -9Z',NAVY,3.2);
  oval(c,goal?SUN:shade,0,-9,17,17,PAPER,2.25);
  if(p.perfect){
    // A brief pair of bright wings marks the higher-value center zone.
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.translate(20,-10);c.rotate(-.18*pulse);
      curve(c,PAPER,'M0 -4Q12 -2 23 -10Q23 0 14 1Q17 5 7 6Q4 10 0 7Z',NAVY,2);
      c.restore();
    }
  }
  if(!bad)paw(c,0,-7,.84,goal?INK:PAPER);
  else {
    line(c,PAPER,4,-6,-15,6,-3);
    line(c,PAPER,4,6,-15,-6,-3);
  }
  c.restore();
}

function collectable(c,item,t) {
  const b=Math.sin(item.id*.37+t*3.7);
  const x=item.x,y=item.y+b*3;
  c.save();c.translate(x,y);c.rotate(b*.13-.15);
  oval(c,'#ffeca352',0,0,25,20);
  if(item.type==='treat'){
    for(let i=0;i<12;i++) oval(c,'#a55225',17*Math.cos(i*PI/6),17*Math.sin(i*PI/6),6,6,INK,2);
    oval(c,SUN,0,0,20);
    heart(c,0,0,30,RED);
  } else {
    envelope(c,0,0,37);
  }
  if(b>.28)shine(c,17,-12,6*b);
  c.restore();
}

function wake(c,s,t,fat,reduced) {
  if(reduced)return;
  c.save(); c.translate(s.x,s.y);
  const boosting = s.boost > 0;
  if(s.fever || boosting){
    const tilt=clamp(s.vy/640,-.7,.82);
    c.save();c.translate(0,-60);c.rotate(tilt);
    const rainbow = boosting
      ? ['#67fff0','#a4f8ff','#fff8d6','#ffd94a','#ff9ec8']
      : ['#ff4435','#ff9636','#ffda3b','#fff7ce','#73ebbd','#7cdfff'];
    rainbow.forEach((col,i)=>{
      const y=-37+12*i;
      const dx=(boosting ? 320 : 280)+Math.cos(t*10+i)*42;
      const g=c.createLinearGradient(-dx,0,-46,0);
      g.addColorStop(0,col+'00'); g.addColorStop(1,col+'ed');
      poly(c,g,[-dx,y+15,0,y,0,y+13,-dx,y+24]);
    });
    c.restore();
  }
  // Shimmering supersonic windstream ribbons & sakura gust trails when chaining dives or in slipstream!
  if (s.chain >= 2 || s.slipTier >= 1 || boosting) {
    const strength = clamp((s.chain >= 2 ? .35 + s.chain * .08 : 0) + s.slipTier * .2 + (boosting ? .55 : 0), .25, 1);
    c.save();
    for (let r = 0; r < 3; r++) {
      c.globalAlpha = strength * (.55 - r * .12);
      c.strokeStyle = r === 0 ? '#74fff0' : r === 1 ? '#ffe678' : '#ffb8d2';
      c.lineWidth = r === 1 ? 3.2 : 2;
      c.beginPath();
      const oy = -48 + r * 26;
      c.moveTo(-24, oy);
      for (let seg = 1; seg <= 6; seg++) {
        const sx = -24 - seg * (34 + strength * 16);
        const sy = oy + Math.sin(t * 14 + r * 2.1 + seg * .9) * (6 + seg * 1.4);
        c.lineTo(sx, sy);
      }
      c.stroke();
    }
    // Trailing cherry-blossom petals whipping in the slipstream
    for (let p = 0; p < 6; p++) {
      const phase = ((t * 2.4 + p * .17) % 1);
      const px = -42 - phase * (190 + strength * 90);
      const py = -54 + Math.sin(p * 3.1 + t * 6) * 34 + phase * 18;
      c.save();
      c.globalAlpha = (1 - phase) * strength * .85;
      c.translate(px, py);
      c.rotate(t * 5 + p * 1.7);
      oval(c, p % 2 ? '#ffb3ca' : '#fff0f5', 0, 0, 6.5, 3.3);
      c.restore();
    }
    c.restore();
  }
  c.scale(fat,fat);
  if(s.glide>.2) {
    const fade=clamp(s.glide);
    for(let i=0;i<4;i++){
      const v=t*5.6+i*13.8;
      const x=-72-16*i;
      const y=i<2?17+5*i:-30+8*(i-2);
      c.globalAlpha=fade*.65;
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x-45,y+Math.sin(v)*7,x-105+Math.cos(v)*23,y+Math.sin(v+1)*8);
      c.lineWidth=i%2?1.5:3;c.strokeStyle=PAPER;c.stroke();
    }
  } else if(s.diving||s.vy<-340){
    const a=s.diving?-1:1;
    for(let i=0;i<9;i++){
      const x=(78+(i*31)%33)*(i%2?1:-1);
      const y=-67+((t*375+i*65)%115)*a;
      c.globalAlpha=.88-i*.075;
      poly(c,i%2?PAPER:'#fff684',[x,y,x-1.7,y+33*a,x-53,y+103*a]);
    }
  }
  c.restore();
}

function blossom(c,e,age,t) {
  const big=e.type==='delivery'||e.type==='hurt';
  const small=e.type==='letter'||e.type==='treat';
  const n=big?15:small?6:10;
  const progress=clamp(age/(big ? .66 : small ? .36 : .45));
  c.save(); c.translate(e.x,e.y);c.globalAlpha=1-progress*progress;
  const colors=[PAPER,SUN,'#ff627d','#46eabd','#ff9a47'];
  for(let i=0;i<n;i++){
    const m=i*2.4;
    const range=(small?19:big?44:27)*(.42+(i*17%9)*.12);
    const dx=range*(.31+progress*2.8)*Math.cos(m);
    const dy=small?Math.sin(m)*range*1.9*progress:-progress*range*5+progress*progress*131;
    if(!small&&!big)oval(c,PAPER,dx,dy,12-6*progress,9-6*progress);
    else if(i%3===0||small)shine(c,dx,dy,(1-progress*.3)*(8+(i%3)*3),i%2?SUN:PAPER);
    else {
      c.save();c.translate(dx,dy);c.rotate(m+t*11);
      box(c,colors[i%5],-4,-7,7,14,1);c.restore();
    }
  }
  c.restore();
}

function notes(c,s,fx,left,right,t,reduced) {
  for(const e of fx){
    const age=s.time-e.at;
    if(e.x<left-140||e.x>right+30)continue;
    if(!reduced&&age<.64&&['letter','treat','delivery','hurt','bounce'].includes(e.type))blossom(c,e,age,t);
    let text;
    if(e.type==='delivery')text=e.perfect?'PERFECT!':'Delivered!';
    if(e.type==='boost')text='SKYSTREAM GUST!';
    if(e.type==='hurt')text=e.hazard==='gap'?'Oops!':'Ouch!';
    if(e.type==='miss')text='Missed';
    if(e.type==='treat')text='Heart cookie!';
    if(!text)continue;
    const life=e.type==='miss' ? .65 : .89;
    if(age>=life)continue;
    const cookie=e.type==='treat';
    const x=clamp(cookie?s.x-111:e.x+age*168,left+99,right-98);
    c.save();c.globalAlpha=clamp((life-age)*4);
    // Keep the confirmation down by the awning while the hero is rising.
    const offset=cookie ? 103 : reduced ? -14 : 18-Math.min(154,age*236);
    c.translate(x,e.y+offset);
    if(!reduced)c.rotate(-.095);
    const scale=reduced?1:1+.18*Math.sin(clamp(age*5)*PI);
    c.scale(scale,scale);
    const color=e.type==='boost'?'#67fff0':e.type==='hurt'||e.type==='miss'?'#ffb6aa':e.perfect?'#ffe843':PAPER;
    label(c,text,0,1,e.type==='boost'||e.perfect?27:23,'center',color,INK,6);
    if(e.points)label(c,'+'+e.points,0,31,20,'center',PAPER,INK,5);
    c.restore();
  }
}


// A punched airmail tag and a pin sliding along a short strip of thread.
function ticket(c,s,x,y,scale) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  box(c,'#14264399',0,4,205,69,12);
  box(c,PAPER,0,0,205,69,12,NAVY,3);
  c.save();c.beginPath();c.roundRect(1.5,1.5,202,66,11);c.clip();
  for(let i=0;i<12;i++) poly(c,i%2?'#ee3b32':'#1581b3',[1,i*10,11,i*10-7,11,i*10,1,i*10+7]);
  c.restore();
  for(let i=0;i<s.maxHp;i++)heart(c,32+i*26,18,23,i<s.hp?RED:'#b5afaa',i<s.hp?'#8e203b':'#928e91',1.6);
  envelope(c,125,18,25,-.18);
  label(c,String(s.deliveries),145,18,16,'left',NAVY,null,0,true);
  const amount=String(s.score).padStart(5,'0');
  label(c,amount,22,46,Math.min(26,148/amount.length),'left',NAVY,null);
  if(s.chain>1){
    c.save();c.translate(175,47);c.rotate(-.085);
    box(c,SUN,-24,-13,48,26,9,NAVY,2.5);
    label(c,'×'+s.chain,0,0,s.chain>99?13:16,'center',INK,null,0,true);
    c.restore();
  }
  c.restore();
}
function track(c,s,x,y,scale) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  const w=232;
  label(c,String(s.level).padStart(2,'0')+'  '+ROUTES[s.route],0,0,16,'center',PAPER,NAVY,4);
  box(c,NAVY,-w*.5,20,w,9,6);
  box(c,PAPER,-w*.5+2,22,w-4,3,2);
  const k=s.progress*(w-4);
  if(k>.5)box(c,SUN,-w*.5+2,22,k,5,2);
  for(let i=0;i<=4;i++)oval(c,i/4<=s.progress?SUN:PAPER,w*(i/4-.5),24,4,4,NAVY,2);
  c.translate(k-w/2,23);
  poly(c,'#fffefd',[-15,-10,17,-3,-12,9,-8,0],NAVY,2.25);
  poly(c,RED,[-8,0,17,-3,-5,4]);
  c.restore();
}
function meter(c,s,x,y,scale) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  const hot=s.fever>0, amount=hot?s.fever/FEVER_TIME:s.charge;
  box(c,'#142d53e6',0,0,164,23,12,PAPER,1.4);
  const col=hot?'#ffe653':'#fef3da';
  label(c,hot?'2× RUSH':'RUSH',11,11,12,'left',col,null,0,true);
  if(hot)box(c,SUN,67,6,89*amount,11,5);
  else for(let j=0;j<5;j++)box(c,(j+.5)/5<amount?SUN:'#6f8ba6',61+j*19,6,16,11,4);
  // Skystream slipstream trick bar beneath Rush
  const boostOn = s.boost > 0, slipReady = !boostOn && s.slipstream >= SLIPSTREAM_MAX;
  const slipAmt = boostOn ? s.boost / BOOST_TIME : (s.slipstream || 0) / SLIPSTREAM_MAX;
  box(c,'#113748e6',0,27,164,20,10,slipReady || boostOn ? '#74fff0' : PAPER,1.4);
  const sLabel = boostOn ? 'GUST!' : slipReady ? 'GUST · E' : 'STREAM';
  label(c,sLabel,10,37,10.5,'left',slipReady || boostOn ? '#74fff0' : '#d5f7ff',null,0,true);
  box(c,'#1f4b63',71,32,85,10,5);
  if (slipAmt > 0) box(c,boostOn ? '#ffe85c' : slipReady ? '#67fff0' : '#57d8ff',71,32,85*clamp(slipAmt),10,5);
  // Postage-stamp Rank badge next to meters
  const rank = airmailGrade(s);
  const badgeCol = rank === 'S+' ? '#ff78b8' : rank === 'S' ? SUN : rank === 'A' ? '#67f5db' : PAPER;
  box(c,badgeCol,170,0,35,47,10,NAVY,2.4);
  label(c,'RANK',187.5,12,8.5,'center',NAVY,null,0,true);
  label(c,rank,187.5,31,18,'center',INK,null,0,true);
  c.restore();
}
function ui(c,s,w,h,t,reduced,readyAt) {
  const k=clamp(Math.min(w/1060,h/650),.72,1.15);
  const x=clamp(w*.018,10,23);
  const tall=h/w>1.08;
  ticket(c,s,x,x,k);
  if(tall) track(c,s,Math.max(x+119*k,w*.34),x+115*k,k);
  else if(w>656) track(c,s,w*.5,x+16*k,k);
  meter(c,s,x,x+77*k,k);
  if(tall){
    const pivot=s.time<readyAt&&!reduced;
    if(pivot) {
      c.save(); c.translate(w*.5,h-115); c.rotate(-.09);
      label(c,'AIRMAIL RUSH!',0,0,26,'center','#fff58a',NAVY,6);c.restore();
    }
  }
  if(s.time<7 && s.deliveries<2 && s.status==='playing') {
    const gold=s.landing.delivery;
    const copy=s.held?(s.lock?'Release to glide!':'Release on bounce'):gold?'Hold to dive!':'Wait for the gold pin';
    const m=tall?Math.min(.92,w/328):clamp(w/1000,.72,1);
    c.save(); c.translate(w*.5,h-(tall?53:36)); c.scale(m,m);
    const half=gold&&!s.held?106:138;
    box(c,NAVY,-half,-19,2*half,44,19);
    box(c,gold?SUN:PAPER,-half,-22,2*half,43,19,NAVY,2.5);
    paw(c,-half+23,0,.79,RED);
    label(c,copy,13,0,18,'center',NAVY,null,0,true);
    c.restore();
  }
  if(s.fever>0 && (!tall || s.time>=readyAt)){
    const m=tall ? .85 : k;
    c.save();c.translate(w/2,h-(tall?58:34));
    if(!reduced)c.rotate(.032*Math.sin(t*8));
    label(c,'2× AIRMAIL RUSH',0,0,21*m,'center','#ffe450',NAVY,5);c.restore();
  }
}

export function createRenderer({ reduced=false,demo=false }={}) {
  const queue=[vistaReady,recipientsReady];
  const load=src=>{
    const i=new Image();
    i.src=src;
    queue.push(i.decode());
    return i;
  };
  const terrain=skyline(reduced);
  const town=createTown(reduced);
  const rider=courier(load);
  const flash = new Flash();
  const petals = new AmbientMotes(22, { style: 'petals', colors: ['#ffd2dc', '#fff6e0', '#ffa4c0', '#ffe48c'], seed: 777 });
  const fx=[];
  let readyAt=0, lastTime=0;
  const ready=Promise.all([...queue, document.fonts.load('400 18px "Mochiy Pop One"'),document.fonts.load('800 16px "M PLUS Rounded 1c"')]);
  function event(e,s) {
    if(e.type==='fever'){ readyAt=s.time+1; flash.trigger('#ffe658', .36, .24); }
    else if(e.type==='boost'){ flash.trigger('#67fff0', .38, .22); }
    else if(e.type==='delivery' && e.perfect){ flash.trigger('#fff3a0', .18, .13); }
    else if(e.type==='hurt'){ flash.trigger('#ff4d45', .26, .18); }
    if(e.type!=='dive'&&e.type!=='glide')fx.push({...e,at:s.time});
    rider.event(e,s);terrain.event(e,s);town.event(e,s);
  }
  function reset(){
    fx.length=0;readyAt=0;lastTime=0;flash.clear();
    rider.reset(); terrain.reset(); town.reset();
  }
  function draw(c,s,w,h) {
    if(w<=0||h<=0)return;
    const dt = Math.max(0, Math.min(.1, s.time - lastTime));
    lastTime = s.time;
    flash.update(dt);
    petals.update(dt, s.fever > 0 || s.boost > 0 ? 2.8 : 1 + s.slipTier * .35);
    while(fx.length&&s.time-fx[0].at>1.2)fx.shift();
    const t=reduced?0:s.time;
    const k=Math.min(w/630,h/695);
    const W=w/k,H=h/k;
    const shift=(H-695)*.45;
    const anchor=demo ? .31 : .286+.009*clamp((W-760)/270);
    const left=s.x-W*anchor,right=left+W;
    const hero=demo?1.17:1.06;
    c.save(); c.scale(k,k);
    c.lineCap='round'; c.lineJoin='round';
    terrain.draw(c,s,t,W,H,shift);
    petals.draw(c, W, H, s.fever > 0 || s.boost > 0 ? .72 : .42);
    c.save(); c.translate(-left,shift);
    town.draw(c,s,t,left,right);
    if(!demo)routeGuide(c,s,t);
    for(const item of s.items)if(!item.taken&&item.x>left-40&&item.x<right+40)collectable(c,item,t);
    wake(c,s,t,hero,reduced);
    if (s.fever > 0 || s.boost > 0) drawGlow(c, s.x, s.y - 42, s.boost > 0 ? 118 : 102, s.boost > 0 ? '#67fff0' : '#ffdd44', .45);
    c.save(); c.translate(s.x,s.y);
    rider.draw(c,s,t,hero);
    c.restore();
    notes(c,s,fx,left,right,t,reduced);
    c.restore();
    if((s.fever>0 || s.boost>0)&&!reduced){
      const alpha=.46+Math.sin(t*8)*.12;
      c.save();
      c.globalAlpha=alpha;
      box(c,gradient(c,0,H,s.boost>0?'#67fff099':'#ffbc44bb','#ffe06000','#ffe06000',s.boost>0?'#32c8ff66':'#ff8e3277'),0,0,W,H);
      c.restore();
      drawSpeedLines(c, W, H, t * 1.6, s.boost > 0 ? '#74fff0' : '#ffe35c', s.boost > 0 ? .52 : .42);
    }
    flash.draw(c, W, H);
    c.restore();
    if(!demo){
      c.save(); c.lineCap='round'; c.lineJoin='round';
      ui(c,s,w,h,t,reduced,readyAt);
      c.restore();
    }
  }
  return {ready,draw,event,reset};
}
