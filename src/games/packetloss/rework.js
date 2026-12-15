// A live four-lane patch bay. Each crossing can be revised until the
// envelope reaches its top connector. Past connections are immutable.
import { roll, sky, glow, line, box, disc, text, star, path } from '../kit/ink.js';

export const info = {
  title:'Love Letter Exchange', genre:'Switchboard', line:'Rewire the mail as it races down the line', tags:['puzzle','arcade'],
  goal:'Deliver eight letters without a loss', hint:'Tap switches to match letters to mailboxes',
  steps:[
    ['Route the mail','Each envelope belongs at the bottom mailbox with its letter. The glowing line predicts its path.'],
    ['Cross the wires','Tap a numbered switch to swap neighboring lanes. Its setting locks for a letter as it enters. Keep changing it for the next one.'],
    ['Buffer','Slow the entire exchange to plan a route. Correct deliveries refill the buffer. Finish 32 letters with signal left.'],
  ],
  keys:[['1–5','Toggle switch'],['Space','Use buffer']],touch:[['Tap switch','Cross or straighten wires'],['Tap Buffer','Slow down']],
  win:'you have zero unread feelings.',lose:'just found my entire love letter in the spam folder.',
  accent:'#7afae7',bg:'#091630',
};
const colors=['#ffafc6','#75edff','#ffd86a','#a6ff9b'], white='#e6fbff', ink='#091635', mint='#70fdd6';
const gates=[[0,0],[2,0],[1,1],[0,2],[2,2]];
const X=i=>62+i*92, Y=r=>163+115*r;
const symbol=i=>'ABCD'[i];
const count=32;
export function create(seed) {
  return {seed,t:0,score:0,cables:[false,false,false,false,false],charge:3,slow:0,
    done:0,sent:0,mail:[],delay:.05,strikes:0,chain:0,best:0,flash:[],changed:-1};
}
function cross(lane,row,wires){
  for(let i=0;i<gates.length;i++){
    const [a,r]=gates[i];
    if(r===row && wires[i] && (lane===a||lane===a+1))return a+(lane===a?1:0);
  }
  return lane;
}
export function input(s,e){
  if(s.over)return;
  let i=-1;
  if(e.type==='key')i=e.key===' '?5:'12345'.indexOf(e.key);
  if(e.type==='down')i=e.y>=529?5:gates.findIndex(([a,r])=>Math.abs(e.x-X(a+.5))<82&&Math.abs(e.y-Y(r))<49);
  if(i===5){
    if(s.charge<3||s.slow>0){s.sound='error';return;}
    s.charge=0;s.slow=3;s.sound='power';return;
  }
  if(i<0||i>4)return;
  s.cables[i]=!s.cables[i];s.sound='select';s.pitch=.76+i*.14;s.changed=i;s.flip=.23;
}
function deliver(s,m){
  const ok=m.to===m.lane;
  s.done++;s.chain=ok?s.chain+1:0;
  if(ok) {
    s.score+=100+Math.min(s.chain-1,10)*25;
    s.best=Math.max(s.best,s.chain);s.charge=Math.min(3,s.charge+1);
    if(s.chain>=8)s.star=true;
  }else s.strikes++;
  s.sound=ok?'coin':'error';s.pitch=1;
  s.flash.push({i:m.lane,ok,t:0});
}
export function tick(s,dt){
  if(s.over)return;
  s.flash=s.flash.filter(f=>(f.t+=dt)<.55);
  if(s.flip>0)s.flip-=dt;
  if(s.slow>0){s.slow-=dt;dt*=.19;}
  if((s.delay-=dt)<=0&&s.sent<count){
    const lane=Math.floor(roll(s)*4);
    const to=s.sent===0?(lane^1):Math.floor(roll(s)*4);
    s.mail.push({y:48,lane,to,row:0,from:lane});
    s.delay=s.sent<3?2.68:2.18-s.sent*.034;
    s.sent++;
  }
  for(const m of s.mail){
    m.y+=dt*(61+s.done*1.86);
    if(m.row<3&&m.y>=Y(m.row)-32){
      m.from=m.lane;m.lane=cross(m.lane,m.row,s.cables);m.row++;
    }
    if(m.y>=476)deliver(s,m);
  }
  s.mail=s.mail.filter(m=>m.y<476);
  if(s.strikes>=5||s.done===count){
    s.over=true;s.won=s.strikes<5;
    s.stats=[['Delivered',s.done-s.strikes],['Top chain',s.best]];
  }
}
// Only commit the next crossing, leaving later ones free for envelopes ahead.
export function bot(s){
  for(const m of s.mail){
    if(m.row===3||m.y<Y(m.row)-76||m.y>=Y(m.row)-36)continue;
    const i=gates.findIndex(([a,r])=>r===m.row&&(a===m.lane||a+1===m.lane));
    if(i<0)continue;
    let best=6,swap;
    for(let n=0;n<32;n++){
      const route=gates.map((g,j)=>!!(n&(1<<j)));
      let lane=m.lane;
      for(let k=m.row;k<3;k++)lane=cross(lane,k,route);
      const cost=route.filter((v,j)=>v!==s.cables[j]).length;
      if(lane===m.to&&cost<best){best=cost;swap=route[i];}
    }
    if(swap!=null&&swap!==s.cables[i])input(s,{type:'key',key:String(i+1)});
  }
}
function location(m){
  const k=m.row?Math.min(1,(m.y-Y(m.row-1)+32)/64):1;
  return X(m.from+(m.lane-m.from)*k);
}
export function draw(c,s,reduced){
  sky(c,'#061636','#351445');
  for(let i=0;i<32;i++){
    const y=i*19;
    line(c,0,y,400,y,'#3987bf20',1);
    line(c,y,0,y,600,'#3987bf20',1);
    for(let side=0;side<2;side++)disc(c,side?389:11,y+10,2,i%4?'#394a6d':mint);
  }
  for(let i=0;i<4;i++){
    const x=X(i);
    for(let row=0;row<4;row++){
      const top=row===0?39:Y(row-1)+32;
      const bottom=row===3?475:Y(row)-32;
      line(c,x,top,x,bottom,'#020d23',14);
      line(c,x,top,x,bottom,'#597495',4);
      if(row===1 && (i===0||i===3))line(c,x,bottom,x,bottom+64,'#597495',4);
    }
  }
  gates.forEach(([a,r],i)=>{
    const x=X(a+.5),y=Y(r),on=s.cables[i], col=on?mint:'#819bb9';
    if(s.changed===i&&s.flip>0&&!reduced)glow(c,x,y,110,mint);
    box(c,x-77,y-45,154,90,19,on?'#10485b':'#1c3152',col,2);
    for(let j=0;j<2;j++){
      const lane=a+j, end=on?a+1-j:lane;
      line(c,X(lane),y-32,X(end),y+32,ink,13);
      line(c,X(lane),y-32,X(end),y+32,col,5);
      for(const v of [-32,32])disc(c,X(lane),y+v,7,col,ink,3);
    }
    disc(c,x,y,15,ink,col,2);text(c,i+1,x,y,17,white);
  });
  if(!s.done && s.changed===-1 && s.mail[0]){
    const i=s.mail[0].lane<2?0:1;
    box(c,X(i*2+.5)-39,82,78,31,12,white);
    text(c,'TAP '+(i+1),X(i*2+.5),98,15,ink);
  }
  for(const m of s.mail){
    let lane=m.lane;
    const from=location(m), pts=[[from,m.y]];
    if(m.row&&m.y<Y(m.row-1)+32)pts.push([X(lane),Y(m.row-1)+32]);
    for(let r=m.row;r<3;r++){
      pts.push([X(lane),Y(r)-32]);
      lane=cross(lane,r,s.cables);
      pts.push([X(lane),Y(r)+32]);
    }
    pts.push([X(lane),475]);
    c.save();c.setLineDash([6,7]);c.lineDashOffset=reduced?0:-s.t*30;
    path(c,pts,null,colors[m.to],4);c.restore();
    const x=from,y=m.y;
    glow(c,x,y,49,colors[m.to]);
    box(c,x-27,y-19,54,38,8,colors[m.to],ink,3);
    path(c,[[x-23,y-14],[x,y+5],[x+23,y-14]],null,ink,2);
    disc(c,x,y+3,12,ink);text(c,symbol(m.to),x,y+3,17,white);
  }
  box(c,0,0,400,43,0,ink);
  text(c,'MAIL  '+s.done+' / 32',17,22,16,white,'left');
  text(c,'×'+s.chain,198,22,17,mint);
  for(let i=0;i<5;i++)box(c,285+i*19,30-3*i,12,5+3*i,3,i<5-s.strikes?mint:'#3a3b5b');
  for(let i=0;i<4;i++){
    const x=X(i),col=colors[i];
    box(c,x-36,467,72,55,12,col,ink,3);
    box(c,x-26,472,52,7,4,ink);text(c,symbol(i),x,499,23,ink);
    for(const j of [-1,1])disc(c,x+j*22,500,3,ink);
  }
  for(const f of s.flash){
    const x=X(f.i);
    text(c,f.ok?'SENT':'LOST',x,449-(reduced?0:f.t*45),16,f.ok?mint:'#ff7884');
    if(f.ok&&!reduced)star(c,x+31,457,9,mint);
  }
  const ready=s.charge===3, label=s.slow>0?'BUFFERING  '+s.slow.toFixed(1):ready?'BUFFER   /   SPACE':'BUFFER   '+s.charge+' / 3';
  box(c,31,535,338,51,15,ready?mint:ink,mint,2);
  text(c,label,200,561,18,ready?ink:mint);
}
