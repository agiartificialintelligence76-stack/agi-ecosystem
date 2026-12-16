import jump from '../jump.webp';
import run from '../run.webp';
import { box, clamp, curve, envelope, INK, line, oval, PAPER, poly, RED, shine, stamp, SUN } from './paint.js';

// Drawn on the 350 px model sheet. Register the cap, satchel, scarf and paw
// baseline to key poses, then interpolate their attachment points per cel.
const jumpKeys=[
  [0,208,39,158,116,257,145,264],
  [1,208,34,154,115,257,140,280],
  [2,207,32,151,115,257,139,298],
  [4,212,37,151,118,258,153,298],
  [7,219,47,166,124,266,160,298],
  [9,221,51,166,126,268,164,298],
  [11,223,55,166,130,268,169,297],
  [13,224,58,164,130,268,174,294],
  [16,223,61,161,128,266,186,291],
  [19,223,59,161,122,265,196,292],
  [20,224,59,161,122,265,192,300],
  [22,229,65,162,127,273,193,281],
  [23,229,67,164,126,274,193,264],
  [24,229,68,164,127,275,189,258],
];
function joints(i) {
  const b=jumpKeys.find(k=>k[0]>=i);
  if(i===b[0])return b;
  const a=jumpKeys[jumpKeys.indexOf(b)-1];
  return a.map((v,k)=>v+(b[k]-v)*(i-a[0])/(b[0]-a[0]));
}

function postie(c,points,lean) {
  const [,x,y,b,h,u,v]=points;
  // Beret with a folded visor, leather band and brass postal button.
  c.save(); c.translate(x,y); c.rotate(-.13+lean);
  curve(c,RED,'M-26 3 Q-42 -4 -27 -16 Q-10 -29 13 -17 Q24 -10 23 0 L-19 12Z',INK,2.9);
  curve(c,'#ff7a36','M-28 -7 Q-6 -29 17 -10 Q-4 -18 -28 -7Z');
  curve(c,'#9b1936','M-25 8 Q-10 -4 21 -5L22 0Q4 -2 -20 13Z',INK,2.4);
  curve(c,'#f6472b','M-4 4 Q13 -3 29 0Q37 5 26 7Q9 4 -4 4Z',INK,2.6);
  oval(c,SUN,-12,2,5,5,INK,2);shine(c,-12,1,3);
  c.restore();

  // Canvas bag bounces off her hip, and the top letter slips out on dives.
  line(c,INK,7,b,h,x-22,y+36);
  line(c,'#e49239',3.8,b,h,x-22,y+36);
  c.save(); c.translate(b-5,h); c.rotate(.27+lean);
  box(c,'#b55824',-22,-6,46,36,7,INK,2.7);
  envelope(c,-7,-7,24,-.55);envelope(c,6,-9,25,.18);
  box(c,'#e68430',-22,-4,47,19,6,INK,2.6);
  box(c,'#954329',-5,-4,11,24,2,INK,2);
  box(c,SUN,-6,8,13,9,2,INK,2);
  line(c,'#ffe58a',2,-18,-1,-11,-1); c.restore();

  // Bandanna around the chest ruff. Two tails move independently of the cape.
  c.save(); c.translate(u,v); c.rotate(lean-.06);
  curve(c,'#ba1827','M-19 0Q-45 17 -58 12L-48 19L-55 25Q-35 27 -19 0Z',INK,2);
  curve(c,'#ff4236','M-23 -3Q-32 -7 -48 2L-66 4L-57 9L-63 14Q-39 19 -23 -3Z',INK,2);
  curve(c,RED,'M-23 -10Q-5 -4 26 -10Q15 8 10 16Q-7 11 -23 -10Z',INK,2.8);
  curve(c,'#a12228','M-23 -8Q-6 4 17 -1Q2 9 -23 -8Z');
  oval(c,'#ff362d',-23,-6,9,7,INK,2.4);
  oval(c,'#ff9a60',-25,-8,4,2); c.restore();
}

function cel(image,i,leap) {
  const w=leap?602:641,h=leap?524:392;
  const pts=leap?joints(i):[i,233,14,174,77,274,107,i===1||i===8?206:210];
  const pad=18;
  const portrait=stamp(350+pad*2,pts[7]+pad*2,1.35,c=>{
    c.translate(pad,pad);
    c.filter='saturate(1.38) contrast(1.07)';
    c.drawImage(image,(i%6)*w,Math.floor(i/6)*h,w,h,0,0,350,350*h/w);
    c.filter='none';
    postie(c,pts,Math.sin(i*.54)*.12);
  });
  // A warm keyline keeps even the fine hair visible against white clouds.
  const outlined=stamp(350+pad*2,pts[7]+pad*2,1.35,c=>{
    const blit=(x,y)=>c.drawImage(portrait,x,y,350+pad*2,pts[7]+pad*2);
    for(let i=0;i<10;i++)blit(3.6*Math.cos(i*.63),3.6*Math.sin(i*.63));
    c.globalCompositeOperation='source-in';
    box(c,'#2c2044',0,0,400,350);
    c.globalCompositeOperation='source-over';
    blit(0,0);
  });
  return {pic:outlined,y:pts[7]+pad,w:350+2*pad,h:pts[7]+2*pad};
}

// The folded airmail plane follows the vertical speed and folds back
// up under the paws. The front and back wings hinge in opposite directions.
function plane(c,t,wing,front,rush) {
  c.save();
  c.translate(0,-3);
  c.scale(.5+.5*wing,wing);
  const p=1+Math.sin(t*7)*.09;
  if(!front){
    c.scale(1,p);
    poly(c,'#b8def4',[-100,-34,128,-10,-58,14],INK,2.6);
    poly(c,'#6688c1',[-100,-34,128,-10,-95,-24]);
    poly(c,'#ffffff',[-75,-30,-34,-15,128,-10]);
    poly(c,RED,[-88,-32,-80,-31,-48,-2,-58,-1]);
  } else {
    poly(c,'#b9ddf8',[-68,-2,127,-10,-49,24],INK,2.4);
    poly(c,'#5470ab',[-62,0,125,-10,-51,16]);
    c.scale(1,p);
    poly(c,rush?'#ffe179':PAPER,[-66,0,132,-10,-110,31],INK,2.6);
    poly(c,'#f78361',[-97,24,86,-5,-94,27]);
    poly(c,RED,[-54,0,-87,26,-73,24,-42,-1]);
    poly(c,'#3176ab',[-35,-1,-64,23,-55,21,-27,-1]);
    line(c,'#fff',1.7,-66,2,103,-7);
  }
  c.restore();
}

export function courier(load) {
  const atlas={run:load(run),air:load(jump)};
  const cells=new Map();
  let landing=0,hurt=-1;
  function event(e,s) {
    if(e.type==='delivery'||e.type==='bounce')landing=s.time;
    if(e.type==='hurt')hurt=s.time;
  }
  function draw(c,s,t,scale){
    const age=s.time-landing, glide=clamp(s.glide);
    const diving=s.diving, ground=age<.104&&!diving;
    let i;
    if(ground)i=Math.floor(age*65+13)%28;
    else if(diving)i=Math.round(15+clamp((s.vy-300)/820)*8);
    else if(s.vy < -85)i=Math.round(clamp(1+s.vy/910)*8);
    else i=Math.round(10.6+2.6*Math.sin(t*9.5));
    const key=(ground?'run':'air')+i;
    if(!cells.has(key))cells.set(key,cel(ground?atlas.run:atlas.air,i,!ground));
    const pose=cells.get(key);
    c.save();
    c.translate(0,glide*2);
    c.scale(scale,scale);
    c.rotate(clamp(s.vy/10800,-.053,.094));
    if(glide>.02)plane(c,t,glide,false,s.fever>0);
    const bounce=s.squash;
    const k=.56;
    c.save();
    c.scale(k*(1+.09*bounce),k*(1-.18*bounce));
    if(s.time-hurt<.17)c.rotate(-.23*(1-(s.time-hurt)/.17));
    if(s.invincible>0&&Math.sin(t*28)>.22)c.globalAlpha=.64;
    c.drawImage(pose.pic,-214,-pose.y,pose.w,pose.h);
    c.restore();
    if(glide>.02)plane(c,t,glide,true,s.fever>0);
    c.restore();
  }
  return {draw,event,reset(){landing=0;hurt=-1;}};
}
