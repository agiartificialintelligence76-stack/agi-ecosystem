// Spider on a skyscraper. Positive y is altitude in world pixels.
// Reeling in a thread adds momentum. Letting go preserves it.
import { roll, clamp, sky, glow, box, line, disc, text, star, path } from '../kit/ink.js';

export const info={
  title:'Silk Skyline',genre:'Swing climb',line:'Zip up a skyscraper on threads of silk',tags:['action','arcade'],
  goal:'Scrape 500 metres in one climb',hint:'Hold a window to reel in. Release to fly.',
  steps:[
    ['Cast','Touch and hold a bright anchor to reel yourself up. Release early to fling past it. Tap again to chain a climb.'],
    ['Collect','Cross between sides to chain extra points. Gold moths charge a midair jump. Tap Boost to spring clear of a bad fall.'],
    ['Outrun the flood','Avoid the red electric signs. The rising flood is relentless. Reach the rooftop at 1,200 metres.'],
  ],
  keys:[['Hold ← / →','Tether left or right'],['Hold Space','Highest anchor in range'],['↑','Boost']],
  touch:[['Hold a lit window','Cast silk'],['Release','Coast'],['Tap Boost','Jump']],
  win:'look at that view. now who left the keys downstairs?',lose:'my web developer is taking a swim.',
  accent:'#bdfd71',bg:'#171630',
};
const dark='#151633',mint='#bdfd71',gold='#ffd175',white='#f4fff8',red='#ff426c';
const top=4800;
export function create(seed){
  const s={seed,t:0,score:0,x:200,y:0,vx:0,vy:0,best:0,anchors:[],signs:[],moths:[],rope:null,
    charge:1,caught:0,cross:0,last:null,tally:0,stun:0,flood:-176,camera:0,trail:[],trailTimer:0,boost:0,started:false};
  for(let i=0;i<36;i++){
    const y=132+i*141;
    for(const side of [-1,1]){
      const x=200+side*(79+roll(s)*81),h=y+24*roll(s);
      s.anchors.push({x,y:h});
      if(roll(s)<.54)s.moths.push({x:x-side*32,y:h-21,taken:false});
    }
    if(i>2&&i%3===1)s.signs.push({x:200+(roll(s)-.5)*(i>7?298:86),y:y+60});
  }
  return s;
}
const sy=(s,y)=>412+s.camera-y;
function available(s,a){
  return a.y>s.y+22&&a.y-s.y<306&&sy(s,a.y)>61&&sy(s,a.y)<506;
}
function tether(s,a,id){
  if(!a||s.stun>0)return;
  s.rope={a,id};
  s.started=true;s.sound='whoosh';s.pitch=1;
}
function jump(s){
  if(!s.charge||s.stun>0)return;
  s.charge=0;s.rope=null;s.vy=520;s.vx*=.4;s.boost=.48;
  s.sound='power';s.started=true;
}
export function input(s,e){
  if(s.over)return;
  if(e.type==='blur'||e.type==='cancel'){s.rope=null;return;}
  if(e.type==='up'&&s.rope?.id===e.id)s.rope=null;
  if(e.type==='release'&&s.rope?.id===e.key)s.rope=null;
  if(e.type==='key'){
    if(e.key==='arrowup'){jump(s);return;}
    if(!['arrowleft','arrowright',' '].includes(e.key))return;
    const side=e.key===' '?0:e.key==='arrowright'?1:-1;
    const a=s.anchors.filter(a=>available(s,a)&&(!side||Math.sign(a.x-200)===side))
      .sort((a,b)=>b.y-a.y)[0];
    tether(s,a,e.key);
  }
  if(e.type==='down'){
    if(e.y>526){jump(s);return;}
    const cost=a=>Math.hypot(a.x-e.x,sy(s,a.y)-e.y);
    const a=s.anchors.filter(a=>available(s,a)).sort((a,b)=>cost(a)-cost(b))[0];
    tether(s,a,e.id);
  }
}
export function tick(s,dt){
  if(!s.started||s.over)return;
  s.boost=Math.max(0,s.boost-dt);
  s.stun=Math.max(0,s.stun-dt);
  s.tally=Math.max(0,s.tally-dt);
  if(s.rope){
    const a=s.rope.a;
    const d=Math.hypot(a.x-s.x,a.y-s.y);
    if(d<26||a.y<s.y+4){
      // Only reward an anchor reached on silk, once per altitude.
      if(d<92&&(!s.last||a.y>s.last.y+50)){
        s.cross=s.last&&(s.last.x-200)*(a.x-200)<0?Math.min(5,s.cross+1):0;
        s.last=a;
        if(s.cross){s.score+=70*s.cross;s.tally=.67;s.sound='combo';}
      }
      s.rope=null;
    }
    else {
      s.vx=clamp(s.vx* (1-2.4*dt)+dt*1560*(a.x-s.x)/d,-375,375);
      s.vy=Math.min(510,s.vy+dt*(720+986*(a.y-s.y)/d));
    }
  }
  s.vy=Math.max(-500,s.vy-dt*579);
  s.x+=dt*s.vx;s.y+=dt*s.vy;
  if(s.x<24||s.x>376){s.vx*=-.67;s.x=clamp(s.x,24,376);s.sound='bounce';}
  if(s.y<0&&s.flood<-5){s.y=0;s.vy=0;s.vx*=.8;}
  const prev=Math.floor(s.best/4);
  s.best=Math.min(top,Math.max(s.best,s.y));s.score+=Math.floor(s.best/4)-prev;
  if(s.best>=2000)s.star=true;
  s.camera=Math.max(s.best-80,s.camera);
  s.flood=Math.max(s.camera-188,s.flood+dt*(35+s.best*.018));
  if((s.trailTimer-=dt)<=0){
    s.trail.push([s.x,s.y]);if(s.trail.length>11)s.trail.shift();s.trailTimer=.026;
  }
  for(const m of s.moths){
    if(!m.taken&&Math.hypot(m.x-s.x,m.y-s.y)<39){
      m.taken=true;s.caught++;s.charge=1;s.score+=130;s.sound='coin';
    }
  }
  for(const a of s.signs){
    if(!a.spent&&Math.abs(a.x-s.x)<49&&Math.abs(a.y-s.y)<22){
      a.spent=true;s.stun=.28;s.cross=0;s.rope=null;s.vy=-60;s.vx=s.x<a.x?-217:217;s.sound='hurt';
    }
  }
  if(s.y<=s.flood||s.y>=top){
    s.over=true;s.won=s.y>=top;s.stats=[['Metres',Math.floor(s.best/4)],['Moths',s.caught]];
  }
}
export function bot(s){
  if(s.stun>0||s.t<.36)return;
  if(s.rope){
    if(s.rope.a.y-s.y<76)input(s,{type:'up',id:1});
    return;
  }
  if(s.vy>250)return;
  const side=s.x<200?-1:1;
  const a=s.anchors.filter(a=>available(s,a)&&Math.sign(a.x-200)===side)
    .sort((a,b)=>b.y-a.y)[0];
  if(a)input(s,{type:'down',id:1,x:a.x,y:sy(s,a.y)});
  else if(s.charge)input(s,{type:'key',key:'arrowup'});
}
function spider(c,s,t){
  c.save();c.translate(s.x,sy(s,s.y));
  c.rotate(s.vx*.001);
  const col=s.stun?red:mint;
  for(const d of [-1,1])for(let i=0;i<4;i++){
    const y=10*i-16;
    path(c,[[d*13,y*.48],[d*24,y-6],[d*29,y+Math.sin(t*9+i)*6]],null,dark,5);
    disc(c,d*29,y+Math.sin(t*9+i)*6,3,col);
  }
  disc(c,0,10,16,dark,col,2);star(c,0,18,6,gold,4);
  box(c,-21,-21,42,33,15,col,dark,3);
  box(c,-17,-16,34,22,10,dark);
  for(const d of [-1,1])disc(c,d*7,-6,5,white);
  c.restore();
}
function building(c,s,t){
  sky(c,'#171536','#c15f90');
  glow(c,200,202,188,'#ea769a');
  disc(c,197,188,76,'#ffbd8a');
  for(let i=0;i<6;i++)box(c,118,190+13*i,161,3+i,0,'#dd7897');
  for(let i=0;i<41;i++)star(c,(i*127)%400,50+(i*71)%190,2+Math.sin(t+i),white,4);
  for(let i=0;i<12;i++){
    const x=i*36-16,y=238+88*Math.sin(i*25.9)+Math.min(223,s.camera/12);
    box(c,x,y,42,390,0,'#543674');
    for(let j=0;j<7;j++)box(c,x+17,y+8+j*15,9,6,1,j%3?'#d481af':'#f9ad9c');
  }
  for(const side of [-1,1]){
    const x=200+side*184;
    box(c,x-37,0,74,600,0,dark);
    for(let j=-1;j<10;j++){
      const y=(s.camera*.6)%73+j*73;
      box(c,x-30,y,60,61,4,'#33295a','#795385',2);
      for(let k=0;k<4;k++)box(c,x-19+12*k,y+9,8,39,2,k%2?'#76375b':'#e26592');
    }
  }
}
export function draw(c,s,reduced){
  const t=reduced?0:s.t;
  building(c,s,t);
  for(const a of s.anchors){
    const y=sy(s,a.y),x=a.x,live=available(s,a),col=live?mint:'#8d83ad';
    if(y<-45||y>592)continue;
    line(c,x,y,x<200?0:400,y,dark,11);
    line(c,x,y,x<200?0:400,y,col,3);
    if(live)glow(c,x,y,44,mint);
    box(c,x-23,y-20,46,40,9,dark,col,3);
    path(c,[[x-11,y+5],[x,y-6],[x+11,y+5]],null,col,4);
  }
  for(const a of s.signs){
    const y=sy(s,a.y);
    if(a.spent||y<0||y>560)continue;
    box(c,a.x-38,y-12,76,24,6,dark,red,3);
    for(let j=-1;j<=1;j++)line(c,a.x+j*18-4,y+6,a.x+j*18+4,y-6,red,5);
  }
  for(const m of s.moths){
    const y=sy(s,m.y);
    if(m.taken||y<40||y>530)continue;
    glow(c,m.x,y,28,gold);
    for(const d of [-1,1])disc(c,m.x+d*(8+2*Math.sin(t*13)),y-3,7,gold,dark,1.5);
    disc(c,m.x,y,5,white,dark,1.5);
  }
  if(s.camera<133)box(c,98,sy(s,0)+28,204,33,8,dark,'#795385',3);
  const finish=sy(s,top);
  if(finish>0){
    for(let i=0;i<20;i++){
      box(c,i*20,finish,20,10,0,i%2?white:dark);
      box(c,i*20,finish-10,20,10,0,i%2?dark:white);
    }
    box(c,124,finish-43,152,30,8,dark);
    text(c,'ROOFTOP',200,finish-28,16,mint);
  }
  if(!reduced)s.trail.forEach(([x,y],i)=>disc(c,x,sy(s,y),i*.7,'#fffff499'));
  if(s.rope)line(c,s.x,sy(s,s.y),s.rope.a.x,sy(s,s.rope.a.y),white,4);
  if(s.boost&&!reduced)glow(c,s.x,sy(s,s.y),98,mint);
  spider(c,s,t);
  if(s.tally){
    box(c,142,70,116,35,11,dark,mint);
    text(c,'Cross +'+70*s.cross,200,88,16,mint);
  }
  if(!s.started){
    box(c,92,332,216,39,12,dark);
    text(c,'Hold a green anchor',200,351,17,mint);
  }
  const fy=sy(s,s.flood);
  box(c,0,fy,400,215,0,'#4cadd9');
  for(let i=0;i<16;i++)disc(c,i*28,fy+6+Math.sin(i+t*6)*4,16,'#87ecf9');
  box(c,0,0,400,51,0,dark);
  text(c,Math.floor(s.best/4)+' / 1,200 m',17,25,17,white,'left');
  text(c,'MOTHS  '+s.caught,382,25,15,gold,'right');
  const ready=!!s.charge;
  box(c,34,531,332,56,22,ready?mint:dark,ready?dark:gold,3);
  text(c,ready?'BOOST   ↑':'Catch a moth to recharge',200,560,17,ready?dark:gold);
}
