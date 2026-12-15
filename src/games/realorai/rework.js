// The negatives are real photographs. The splices are crops of generated work from the same topic.
import { box, clamp, disc, line, pick, roll, sky, text } from '../kit/ink.js';
import { PICTURES } from './pictures.js';
import { prefetch, imageOf, failed, entry } from './images.js';

export const info = {
  title:'Darkroom',genre:'Forensics',tags:['puzzle'],
  line:'Find and erase AI edits in real photos',
  goal:'Remove 5 edits without using Compare',
  hint:'Drag the lens. Release over an AI patch.',
  steps:[
    ['Find the splice', 'Parts of each real photo have been replaced with fragments from AI images. Find them all to restore eight negatives.'],
    ['Inspect', 'Drag to magnify the details, then release over a splice. Hit its center for extra points. A miss breaks a bulb. Four misses end the run.'],
    ['Compare', 'Briefly see the original photo. You have three comparisons for the whole roll. Look for the changes as the edits reappear.'],
  ],
  keys:[['Arrows','Aim lens'],['Space','Erase patch'],['C','Compare with original'],['Enter','Next negative']],
  touch:[['Drag / release','Magnify / erase'],['Compare','See the unedited photo']],
  win:'i had to check twice. my reflection is still there.',
  lose:'someone replaced the light bulbs with tiny lemons.',
  accent:'#ffb172',bg:'#1b141b',
};

const amber='#ffb660',mint='#81f8cc',red='#ff715f',paper='#f7ead2',ink='#181318';
const X=16,Y=80,D=368;
const needed=f=>[f.pic,...f.edits.map(e=>e.img)];
function negative(s) {
  const pic=pick(s,PICTURES.filter(p=>!p.ai&&!s.seen.includes(p.id)));
  s.seen.push(pic.id);
  const bank=PICTURES.filter(p=>p.ai&&p.topic===pic.topic);
  const edits=[];
  // Offset within a shuffled quadrant keeps any two centers at least 108px apart.
  const quad=[0,1,2,3];
  const count=1+Math.floor(s.round/3);
  for(let i=0;i<count;i++) {
    const q=pick(s,quad),img=pick(s,bank);
    bank.splice(bank.indexOf(img),1); quad.splice(quad.indexOf(q),1);
    const r=55-3*s.round;
    const x=X+(q%2)*184+54+76*roll(s),y=Y+(q>>1)*184+54+76*roll(s);
    const clue=pick(s,img.clues);
    edits.push({ img,x,y,r,ox:clamp(clue.x,.19,.81)-.19,oy:clamp(clue.y,.19,.81)-.19,
      points:Array.from({length:14},(_,j)=>{
        const a=j*Math.PI/7, d=r*(.81+.19*roll(s));
        return [x+Math.cos(a)*d,y+Math.sin(a)*d];
      }) });
  }
  return {pic,edits};
}
export function create(seed) {
  const s={seed,score:0,t:0,round:0,seen:[],roll:[],bulbs:4,compares:3,compare:0,cleared:0,perfect:0,
    keys:{},x:200,y:264};
  for(let i=0;i<8;i++){s.round=i;s.roll.push(negative(s));}
  s.round=0;
  return s;
}

function erase(s) {
  const p=s.roll[s.round].edits.find(e=>!e.done && Math.hypot(e.x-s.x,e.y-s.y)<e.r);
  s.stamp={ok:!!p,x:s.x,y:s.y,t:s.t};
  if(p) {
    p.done=true;s.cleared++;
    const exact=Math.hypot(p.x-s.x,p.y-s.y)<=p.r*.45;
    if(exact) s.perfect++;
    s.score+=exact?350:200;
    s.stamp.note=exact?'Bulls-eye  +350':'Restored  +200';
    if(s.cleared>=5 && s.compares===3) s.star=true;
    s.sound=exact?'combo':'coin';
    s.review=s.roll[s.round].edits.every(e=>e.done);
  } else {
    s.bulbs--;s.sound='hurt';s.stamp.note='Real detail  −1 bulb';
    if(!s.bulbs)s.review=true;
  }
}
export function input(s,e) {
  if(s.over) return;
  if(e.type==='blur'||e.type==='cancel'){s.keys={};s.drag=null;return;}
  if(e.type==='release')s.keys[e.key]=false;
  if(s.review){
    if(e.type==='down'&&e.y>508 || e.type==='key'&&['enter',' '].includes(e.key)){
      if(s.round===7||s.bulbs===0){
        s.over=true;s.won=!!s.bulbs;
        if(s.won)s.score+=s.compares*300+s.bulbs*100;
        s.stats=[['Edits removed',s.cleared],['Bulls-eyes',s.perfect]];
      }else{
        s.round++;s.review=false;s.cursor=false;s.stamp=null;s.sound='select';
      }
    }
    return;
  }
  // A slow network mustn't turn an exploratory tap on the loading card into a miss.
  if (s.compare>0 || (!e.demo && needed(s.roll[s.round]).some(p=>entry(p)?.state==='loading'))) return;
  if((e.type==='down'&&e.y>514&&e.x>213)||(e.type==='key'&&e.key==='c')){
    if(s.compares){s.compares--;s.compare=1.3;s.drag=null;s.sound='whoosh';}
    return;
  }
  if(e.type==='key') {
    s.keys[e.key]=true;s.cursor=true;
    if(e.key===' ')erase(s);
  }
  if(e.type==='down'&&e.y>=Y&&e.y<=Y+D&&s.drag==null) {
    s.drag=e.id;s.cursor=true;
  }
  if(e.id===s.drag&&['down','up','move'].includes(e.type)){
    s.x=clamp(e.x,X,X+D);s.y=clamp(e.y,Y,Y+D);
    if(e.type==='up'){
      s.cursor=false;s.drag=null;
      if(e.y>=Y&&e.y<=Y+D)erase(s);
    }
  }
}
export function tick(s,dt) {
  s.compare=Math.max(0,s.compare-dt);
  if(s.review||s.drag!=null)return;
  const k=s.keys;
  s.x=clamp(s.x+(!!k.arrowright-!!k.arrowleft)*158*dt,X,X+D);
  s.y=clamp(s.y+(!!k.arrowdown-!!k.arrowup)*158*dt,Y,Y+D);
}
export function bot(s) {
  if(s.t<(s.wait||0))return;
  if(s.review){input(s,{type:'key',key:'enter'});return;}
  const e=s.roll[s.round].edits.find(p=>!p.done);
  if(!s.drag) {
    s.start=s.t;input(s,{type:'down',id:1,x:200,y:264,demo:true});
  }
  const f=Math.min(1,(s.t-s.start)/1.08);
  input(s,{type:f<1?'move':'up',demo:true,id:1,x:200+(e.x-200)*f,y:264+(e.y-264)*f+40*Math.sin(Math.PI*f)});
  if(f===1) s.wait=s.t+.87;
}
function photo(c,s,frame) {
  const img=imageOf(frame.pic);
  if(!img)return;
  c.drawImage(img,X,Y,D,D);
  if(s.compare>0)return;
  for(const e of frame.edits){
    if(e.done)continue;
    const patch=imageOf(e.img);
    if(!patch)continue;
    c.save();c.beginPath();
    for(const [x,y] of e.points)c.lineTo(x,y);
    c.closePath();c.clip();
    c.globalAlpha=.97-.045*s.round;
    const w=patch.width;
    c.drawImage(patch,e.ox*w,e.oy*w,.38*w,.38*w,e.x-e.r,e.y-e.r,e.r*2,e.r*2);
    c.restore();
    if(!s.bulbs)disc(c,e.x,e.y,e.r,null,red,3);
  }
}
function cross(c,x,y,color) {
  disc(c,x,y,18,null,ink,3);disc(c,x,y,18,null,color,1.5);
  line(c,x-8,y,x+8,y,color,2);line(c,x,y-8,x,y+8,color,2);
}
export function draw(c,s,reduced) {
  const frame=s.roll[s.round];
  const images=needed(frame);
  prefetch(images);
  if(s.round<7) prefetch(needed(s.roll[s.round+1]));
  sky(c,'#381822',ink);
  box(c,4,54,392,420,13,'#100e12');
  for(let i=0;i<16;i++)for(const y of [62,455])box(c,15+i*24,y,12,9,2,amber);
  text(c,'FRAME  0'+(s.round+1)+' / 08',16,30,16,amber,'left');
  text(c,frame.pic.topic.toUpperCase(),383,30,15,paper,'right');
  if(images.every(imageOf))photo(c,s,frame);
  else text(c,images.some(failed)?'Missing photo • check connection':'Developing…',200,264,16,paper);
  if(s.cursor&&!s.review&&s.compare<=0) {
    const x=clamp(s.x,76,324),y=s.y>247?s.y-95:s.y+95;
    disc(c,x,y,58,ink,amber,3);
    c.save();c.beginPath();c.arc(x,y,55,0,Math.PI*2);c.clip();
    c.translate(x,y);c.scale(2.45,2.45);c.translate(-s.x,-s.y);
    photo(c,s,frame);c.restore();
    cross(c,x,y,amber);cross(c,s.x,s.y,paper);
  }
  const a=s.stamp;
  if(a&&s.t-a.t<.85) {
    const col=a.ok?mint:red;
    disc(c,a.x,a.y,23+(reduced?0:(s.t-a.t)*15),null,col,3);
    box(c,97,399,206,38,7,ink);
    text(c,a.note,200,418,16,col);
  }
  if(s.review){
    text(c,frame.pic.credit,200,491,13,paper,'center',600,367);
    box(c,15,516,370,64,11,mint);
    text(c,!s.bulbs||s.round===7?'See results':'Negative restored  →',200,548,18,ink);
  }else{
    const n=frame.edits.filter(e=>!e.done).length;
    text(c,s.compare>0?'ORIGINAL  •  '+s.compare.toFixed(1)+'s':n+' AI '+(n===1?'patch':'patches')+' left',200,494,17,s.compare>0?mint:paper);
    box(c,222,519,164,64,11,s.compares?amber:'#655055');
    text(c,'Compare  ×'+s.compares,304,551,17,ink);
    for(let i=0;i<4;i++){
      const x=34+i*45,tint=i<s.bulbs?amber:'#554151';
      disc(c,x,546,14,tint);
      line(c,x-6,563,x+6,563,tint,4);
      line(c,x-4,569,x+4,569,tint,3);
    }
  }
}
