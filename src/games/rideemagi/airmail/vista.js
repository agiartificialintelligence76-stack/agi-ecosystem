// Airmail's three painted backdrops. Distances are in a 695-high picture
// with the waterline as y = 0. On tall devices, extend sky above and water
// below rather than stretching the harbor, wheel or windmill.
import { box, line, oval, poly, curve, shine, gradient, palette, stamp, TAU } from './paint.js';

import { panoramas } from '../../duet/panorama.js';

const vistas = panoramas('rideemagi/airmail', ['port','orchard','pier']);
const skyVista = typeof Image !== 'undefined' ? (() => {
  const img = new Image();
  img.decoding = 'async';
  img.src = '/images/rideemagi/airmail/sky-vista.webp';
  return img;
})() : null;
const skyVistaReady = skyVista ? skyVista.decode().catch(() => {}) : Promise.resolve();
export const vistaReady = Promise.all([vistas.ready, skyVistaReady]);
const { sin, cos, abs, min, max, round, floor, pow } = Math;
const mod = (v,n) => ((v % n) + n) % n;
const paper = '#fffdda';
const shadow = '#324c70';
const sky = [
  ['#157ddb','#25a8ed','#72def6','#d3fbff','#fff8d2'],
  ['#ce687e','#f58369','#ffb85f','#ffda74','#fffabd'],
  ['#0f1645','#14215c','#374ca1','#8c70c3','#ffaf9b']
];
const mist = [
  ['#79bdea','#a0e6f6','#dcfaff','#fffde9','#ffffff'],
  ['#e47970','#f99e70','#ffc073','#ffe291','#fff3b5'],
  ['#51498e','#7560ab','#916fc2','#c48cce','#feb0cb']
];

function halo(c,x,y,r,color,alpha='90') {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+alpha);
  g.addColorStop(.45,color+'30');
  g.addColorStop(1,color+'00');
  c.fillStyle = g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

// Stipple the edges of a wash with clusters of different-sized dry marks.
function flecks(c,rand,x,y,rx,ry,count,color,scale=1) {
  for (let i=0;i<count;i++) {
    const a=rand(TAU), r=Math.sqrt(rand());
    const sx=x+cos(a)*rx*r, sy=y+sin(a)*ry*r;
    const d=(.2+rand())*scale;
    oval(c,color,sx,sy,d*(1+rand(2)),d);
  }
}

// Towering sunlit cumulus: one irregular outline, then billows painted from
// the dark base up to the crown with their own accents and broken edges.
function cumulus(c,rand,u,v,k,theme,mirror=false) {
  c.save(); c.translate(u,v); c.scale(mirror?-k:k,k);
  const [shade,mid,soft,light,white]=mist[theme];
  const bank='M-191 1Q-174 -7 -150 -7Q-147 -22 -130 -21C-126 -38 -109 -36 -105 -37C-107 -55 -95 -68 -78 -65Q-76 -83 -59 -83C-68 -105 -56 -116 -45 -119Q-43 -139 -22 -141C-17 -164 26 -155 25 -133Q51 -133 55 -106C69 -108 72 -88 66 -80Q86 -83 94 -67Q119 -65 120 -42C137 -45 149 -38 151 -28Q168 -30 168 -14Q199 -15 218 3Q0 13 -191 1Z';
  curve(c,gradient(c,-161,175,white,light,soft,mid,shade),bank);
  c.save(); c.clip(new Path2D(bank));
  curve(c,soft,'M-55 -127Q-41 -134 -34 -118Q-10 -114 -16 -97C-6 -90 -9 -75 -28 -76Q-25 -85 -44 -91Q-58 -84 -76 -89Z');
  curve(c,mid,'M-89 -86Q-60 -93 -57 -74Q-35 -75 -36 -52Q-14 -50 -12 -24L-123 -30Z');
  curve(c,light,'M-57 -93C-37 -123 -21 -126 -8 -103C6 -114 24 -105 22 -85Q33 -93 46 -82C22 -74 18 -66 -3 -75Q-46 -81 -57 -93Z');
  curve(c,soft,'M-25 -37Q-25 -82 8 -73Q17 -94 37 -83Q49 -87 63 -67C99 -75 107 -27 78 -30Q57 -22 47 -34Z');
  for (let n=0;n<9;n++) {
    const x=rand(225)-105, y=rand(39)-39;
    oval(c,mid,x,y,23+rand(34),7+rand(16));
  }
  for (let n=0;n<46;n++) {
    const x=rand(340)-170,y=rand(36)-32;
    const length=rand(70)+15;
    poly(c,n%2?mid+'99':soft+'88',[x,y,x+length*.65,y-2,x+length,y,x+9,y+2]);
  }
  c.restore();
  for (const [x,y,r] of [[-146,-11,10],[-115,-31,12],[-86,-62,13],[-71,-72,9],[-58,-83,7],[-46,-118,11],[-29,-137,15],[-12,-146,12],[4,-148,9],[37,-121,9],[51,-104,8],[73,-73,10],[110,-58,9],[124,-40,12],[153,-24,8],[-36,-47,16],[5,-52,19],[25,-39,13],[101,-26,10]]) {
    const T=y<-80 ? white:light;
    for(let i=0;i<5;i++) {
      const dx=x+rand(r*2)-r,dy=y+rand(r)-r/2;
      const radius=(1-i*.14)*r*.9;
      oval(c,T,dx,dy,radius*1.2,radius);
      if(i===0)oval(c,soft,dx+3,dy+3,radius*1.15,radius*.86);
    }
    flecks(c,rand,x,y,r*1.8,r,10,T,2.6);
  }
  for(let i=0;i<44;i++){
    const x=rand(408)-200, y=rand(18)-4;
    box(c,i%3?soft+'bf':light,x,y,rand(44)+4,rand(2.6)+.5);
  }
  c.restore();
}

function skyWash(c,w,h,route,rand) {
  box(c,gradient(c,-h,h+8,...sky[route]),0,-h,w,h+10);
  if (route===2) {
    const x=w*.285, y=-h*.63, r=min(45,h*.145);
    for(let i=0;i<w*h/1000;i++) {
      const u=rand(w),v=-h+rand(.73*h),k=rand();
      oval(c,i%3?'#fffbddaa':'#71e8fdb5',u,v,.4+.84*k);
      if(k>.96)shine(c,u,v,rand(2)+1.5,'#d6ebff');
    }
    halo(c,x,y,r*3.7,'#afe6ff');
    oval(c,'#fffbd5',x,y,r);
    c.save();c.translate(x,y);c.scale(r/40,r/40);
    curve(c,'#dfebcf','M-36 -15Q-20 -24 -20 -13L-12 -11Q2 -21 8 -15Q0 -9 8 2L-3 3L-11 16Q-39 17 -36 -15M13 11L30 2Q36 9 29 19L23 20L14 31Q5 30 13 11');
    for(let i=0;i<16;i++){
      const a=rand(TAU),d=rand(31);
      oval(c,i%2?'#e4efd2':'#fffbd5',cos(a)*d,sin(a)*d,1+rand(4));
    }
    c.restore();
  }
  if(route===1){
    const x=w*.575,y=-h*.47;
    halo(c,x,y,239,'#fff477','f8');
    oval(c,'#fffbbf',x,y,57);
    oval(c,'#fffee1',x-2,y-2,54);
  }
  const colors=mist[route];
  for(let i=0;i<100;i++){
    const u=rand(w),y=-h*rand(.88),dx=rand(140)+24, slope=rand(.13);
    poly(c,colors[4]+(route===2?'0b':'22'),[u,y,u+dx*.65,y-slope*dx-1,u+dx,y-slope*dx,u+dx*.67,y-slope*dx+2]);
  }
  // Big fields of clean sky between the nearer banks.
  c.save(); c.globalAlpha=route===2 ? .40 : .85;
  const n=max(2,round(w/290));
  for(let i=0;i<=n;i++){
    const x=w*i/n;
    const size=i===n||i===0?1.3: .35+rand(.33);
    cumulus(c,rand,x,-22-rand(26),size,route,i%2);
  }
  c.restore();
}

function ridge(c,w,y,relief,col,rand) {
  const pts=[0,y+24];
  const phase=rand(19);
  let drift=0;
  for(let x=0;x<w+5;x+=4){
    drift=drift*.76+rand(.07)-.035;
    const a=x/relief;
    const v=.39+.27*sin(.72*a+phase)+.18*cos(2.4*a)+.06*sin(5*a+phase);
    pts.push(x,y-relief*(v+drift));
  }
  pts.push(w+4,y+24);
  poly(c,col,pts);
  for(let i=2;i<pts.length-2;i+=2) {
    const x=pts[i],v=pts[i+1];
    if(i%10===0)poly(c,'#ffe5cb20',[x,v,x+relief*.41,y+9,x+5,y+9]);
    line(c,'#fff4db3a',.75,x,v,pts[i+2],pts[i+3]);
  }
}

// Fine broken horizontal strokes echo the sky. Concentrate them around
// a path of reflected light rather than sprinkling evenly spaced dashes.
function lagoon(c,w,h,night,rand) {
  const water=night?['#5364b7','#273d90','#152d70','#163265']:['#40abd7','#36c9df','#249fc9','#196d9e'];
  box(c,gradient(c,0,240,...water),0,0,w,h);
  for(let i=0;i<w*1.5;i++) {
    const x=rand(w),y=pow(rand(),1.7)*min(h,310);
    const size=rand(9)+rand(y*.17);
    const col=night?['#a9b2ff44','#828afa3f','#0b246966']:['#fdffff6b','#64f7e96c','#2663ad36'];
    poly(c,col[i%3],[x,y,x+size*.3,y-.4,x+size*1.6,y,x+size,y+.65+rand(y*.008)]);
  }
  for(let i=0;i<340;i++){
    const y=rand(230),x=w*(night ? .285 : .47)+(rand()+rand()-1)*(63+y*.81);
    const size=(1+rand(10))*(1+y*.007);
    box(c,i%4?'#fffdd98a':'#fffdda',x,y,size,.5+rand(1.35));
  }
}

function base(c,w,up,down,route) {
  const rand=palette(43891+51*route);
  c.translate(0,up);
  skyWash(c,w,up,route,rand);
  const distant=['#96c8da','#eda373','#8873b0'];
  const near=['#71afce','#da8162','#5f66a1'];
  ridge(c,w,1,74,distant[route],rand);
  ridge(c,w,9,46,near[route],rand);
  if(route===1)farmland(c,w,down,rand);
  else lagoon(c,w,down,route===2,rand);
}

// The towns are built one house at a time. Narrow fronts, stacked
// shutters and projecting red eaves keep the silhouettes legible at 1x.
function villa(c,rand,x,y,k,r=0) {
  c.save();c.translate(x,y);c.scale(k,k);
  const color=r===2?'#6974aa':r===1?'#ffd579':'#fff1c8';
  const shade=r===2?'#273663':r===1?'#ca6957':'#de9f7c';
  const terra=['#dc704b','#bc5145','#bd6587'][r];
  const glass=['#46738b','#86454b','#ffcc75'][r];
  const w=14+rand(9),h=12+rand(16),peak=h+4+rand(6);
  poly(c,color,[-w,-h,-w/2,-peak,0,-h,w,-h,w,2,-w,2]);
  box(c,shade,0,-h,w,h+2);
  box(c,glass,-w*.68,-7,4,9);
  box(c,shade,4,-peak-4,4,8);
  box(c,glass,3,-peak-5,6,2);
  poly(c,terra,[-w*.5,-peak,w*.63,-peak,w+3,-h+1,0,-h+1],glass,.65);
  line(c,terra,2,-w-2,-h,-w*.5,-peak,1,-h);
  line(c,r===2?'#ffac8b':'#fff0a8',1,-w*.5,-peak,w*.63,-peak);
  for(let a=-w+3;a<w-3;a+=6) {
    for(let b=-h+4;b<-4;b+=8) if(rand()>.22)box(c,glass,a,b,3,5);
  }
  c.restore();
}

function tree(c,x,y,k,r,olive=false) {
  const [dark,mid,bright]=[
    ['#276c6f','#428c5f','#9db846'],['#6a4245','#867637','#ddb346'],['#232d56','#42407e','#826ab4']
  ][r];
  c.save(); c.translate(x,y); c.scale(k,k);
  if(olive) {
    line(c,dark,2,0,3,-1,-9,6,-16);
    oval(c,dark,0,-12,10,6);
    oval(c,mid,2,-15,9,6);oval(c,mid,-5,-12,7,5);
    oval(c,bright,-2,-18,6,3);oval(c,bright,-7,-14,5,2);
  } else {
    curve(c,dark,'M-3 2Q-10 -9 -6 -24Q-5 -42 0 -52Q3 -43 4 -30L6 -23Q6 -3 2 2Z');
    curve(c,mid,'M0 0Q-12 -8 -2 -45L0 -52L2 -34L-1 -37L2 -25L1 -27Z');
    curve(c,bright,'M0 -51L-1 -26L-4 -27L-5 -12Q-8 -28 0 -51');
  }
  c.restore();
}

function island(c,x,y,k,rand,night) {
  c.save(); c.translate(x,y);c.scale(k,k);
  const wash=night?'#343e83':'#588e94';
  poly(c,wash,[-212,2,-154,-31,-95,-37,-69,-65,-10,-56,20,-64,75,-40,141,-24,177,-24,213,2]);
  for(let i=0;i<83;i++){
    const a=rand(365)-183;
    const b=-10-48*(1-abs(a)/186)+rand(8);
    oval(c,wash,a,b,rand(20)+3,rand(12)+4);
    if(i%4===0)tree(c,a,b+4,.28+rand(.29),night?2:0);
  }
  for(let j=0;j<4;j++){
    for(let a=-176;a<173;a+=rand(26)+11) {
      const b=-4-(3-j)*13*(1-abs(a)/195)+rand(4);
      if(rand()>.35)villa(c,rand,a,b,.34+rand(.50),night?2:0);
      else tree(c,a,b,.22+rand(.64),night?2:0,true);
    }
  }
  box(c,night?'#263674':'#4795aa',-212,0,424,4);
  for(let i=0;i<115;i++){
    const a=rand(390)-195,b=4+rand(night?53:17);
    box(c,night?i%4?'#ffc58172':'#ff6e8d9e':'#f9fbdc91',a,b,2+rand(10),1.3);
  }
  c.restore();
}

function promontory(c,rand) {
  // Cel shades under the crag and a short winding stair to the keeper's house.
  curve(c,'#3a7384','M-188 37L-164 18L-125 11L-115 -7L-73 -14L-45 -32L-17 -25L-7 -50L24 -58L58 -38L125 -39L155 -10L176 -1L205 32Z');
  for(let i=0;i<73;i++) {
    const a=rand(342)-170;
    const y=36-abs(20-a)*.08-rand(11),h=max(8,53-abs(20-a)*.26)*(.4+rand(.55));
    poly(c,'#46888b',[a-23,y,a-7,y-h,a+15,y-h+6,a+27,y]);
    poly(c,'#7eb59d',[a-23,y,a-7,y-h,a+3,y-h+3,a-10,y-2]);
    line(c,'#a4c398',1.3,a-23,y,a-7,y-h,a+3,y-h+3);
  }
  curve(c,'#82aa4f','M-160 18Q-121 -20 -94 -29L-61 -28L15 -62L66 -44L109 -39L172 3L99 -4L66 10L31 -8L-5 -7L-50 7Z');
  curve(c,'#d2d858','M-128 -9L-95 -32L-52 -30L10 -59L112 -38L60 -40L2 -28L-93 -24Z');
  for(let i=0;i<140;i++) {
    const x=rand(208)-99,y=abs(x-16)*.31-rand(30)-12;
    oval(c,i%4===0?'#e7db6a':'#acc650',x,y,rand(7),rand(3));
  }
  curve(c,'#f5dda5','M-110 19Q-126 16 -44 -8Q-93 -8 -62 -23L3 -47Q-4 -26 -62 -20Q-67 -12 -29 -7L-90 26Z');
  for (let i=0;i<6;i++)line(c,'#b3816a',1.3,-115+7*i,17-3*i,-102+7*i,20-3*i);
  for (let i=0;i<22;i++){
    const x=rand(234)-117;
    if(x<-80||x>27)tree(c,x,-10-30*(1-abs(x)/150),.44+rand(.90),0,i%3!==0);
  }
  villa(c,rand,-54,-27,1.27);
  villa(c,rand,36,-36,.82);
  for(let i=0;i<74;i++){
    const a=rand(379)-190;
    oval(c,'#f7fff0ba',a,32+rand(13),5+rand(14),rand(1.7));
  }
  c.save(); c.translate(0,-36);
  const edge='#47657c';
  // Bright side of the masonry is warm cream, away from the cool sea light.
  curve(c,'#fff4d8','M-26 4L-15 -113L15 -113L24 4Q0 10 -26 4Z',edge,1.6);
  for(let j=0;j<2;j++) {
    const y=-18-53*j,d=24+y*.09;
    poly(c,'#e44a37',[-d,y,-d+2,y-24,d-2,y-24,d,y,1,y+3]);
    line(c,'#ff8860',3,-d+5,y-5,-d+7,y-21);
  }
  curve(c,'#80475a4d','M5 -112L15 -112L24 4L6 7Q9 -63 5 -112');
  for(let y=-97;y<-15;y+=27){
    box(c,'#fff7bc',-9,y,7,13,2);
    box(c,edge,-8,y+1,5,10,2);
  }
  box(c,edge,-16,-13,9,19,3);box(c,'#c66b42',-15,-11,7,16,2);
  poly(c,edge,[-16,-103,-23,-111,23,-111,15,-103]);
  box(c,'#823d45',-22,-114,44,4);
  box(c,edge,-13,-143,26,29);
  for(let x=-10;x<13;x+=7)box(c,'#ffd675',x,-141,5,22);
  for(let x=-20;x<=21;x+=5)box(c,edge,x,-123,1,10);
  line(c,edge,2,-21,-123,21,-123);
  poly(c,'#d7392f',[-19,-143,-12,-151,0,-157,12,-151,19,-143],edge,1.3);
  poly(c,'#ff7850',[-16,-144,0,-157,-5,-144]);
  line(c,edge,1.4,0,-157,0,-172);oval(c,'#ec503b',0,-157,2);
  halo(c,0,-132,24,'#fffc8f','99');shine(c,0,-132,8,paper);
  c.restore();
}

function boat(c,x,y,k,t,night) {
  c.save(); c.translate(x,y); c.scale(k,k);
  for(let i=0;i<7;i++){
    box(c,i%2?'#ffffffac':'#6fdac6bd',-56+i*6+3*cos(t*1.8+i),3+i*1.8,45-i*3,1.6);
  }
  c.rotate(sin(t*2.1)*.056);
  const lit=night?'#e599ac':'#fffce3';
  curve(c,'#354b76','M-30 -7L28 -10L16 0L-19 0Z');
  curve(c,'#ff713a','M-26 -4L23 -8L21 -5L-22 -2Z');
  line(c,lit,1.5,-30,-7,28,-10);
  line(c,shadow,1.8,1,-8,1,-66);
  curve(c,lit,'M-2 -60Q-29 -37 -22 -13L-2 -16Z');
  curve(c,night?'#a2abdb':'#c7ecf9','M-2 -59Q-29 -36 -22 -13L-17 -14Q-19 -37 -2 -59');
  curve(c,lit,'M4 -57Q7 -32 26 -16L4 -14Z');
  poly(c,'#ee533c',[0,-65,-16,-62,0,-58]);
  if(night){halo(c,0,-62,15,'#ffb979');oval(c,'#ffeab5',0,-62,1.9);}
  c.restore();
}

// The river edges share a center curve. Looking down it, tiny plots and
// trees in the distance grow to small orchards on the near bank.
function farmland(c,w,h,rand) {
  box(c,gradient(c,-15,h*.78,'#f6c268','#ed9d49','#b16a43','#8a4541'),0,-12,w,h+15);
  const river = y => w*(.421-.093*cos(y*.051+.65)) + 4*sin(y*.1);
  const half = y => 4+.12*y+11*pow(sin(y*.05),2);
  const colors=['#e4813b','#efae41','#b99737','#fbd452','#da7351','#9c9047','#e8b336'];
  const plots = (u,t)=>[w*(u-.13*t+.036*sin(5*t+8*u)), -12+t*t*h];
  const rows=12;
  for(let r=0;r<rows;r++){
    const j=r/rows,f=(r+1)/rows;
    for(let x=-.1;x<1.3;){
      const dx=.03+rand(.13);
      const pts=[...plots(x,j),...plots(x+dx,j),...plots(x+dx,f),...plots(x,f)];
      poly(c,colors[floor(rand(colors.length))],pts,'#d88841',1);
      if(rand()>.32)for(let i=1;i<12;i++) {
        const t=x+dx*i/12;
        line(c,i%3?'#ffde7055':'#b95e383c',1.2,...plots(t,j),...plots(t,f));
      }
      x+=dx;
    }
  }
  const sides=[[],[]];
  for(let y=-13;y<h+5;y+=2){
    sides[0].push(river(y)-half(y),y);
    sides[1].unshift(river(y)+half(y),y);
  }
  poly(c,gradient(c,-13,200,'#fffdaf','#ffe379','#fff1aa','#ed9890'),[...sides[0],...sides[1]],'#be6e4b',1.4);
  for(let i=0;i<240;i++) {
    const y=rand(h*.72)-12;
    box(c,i%3===0?'#fff8be':'#ffffff88',river(y)+rand(half(y)*1.4)-half(y)*.7,y,1+rand(9),rand(1.5));
  }
  for(let side of [-1,1])for(let y=0;y<h*.75;y+=1+rand(8)) {
    const x=river(y)+side*(half(y)+rand(26));
    const d=.24+y*.0043;
    oval(c,'#9348426e',x+6*d,y,12*d,3*d);
    tree(c,x,y,d,1,rand()>.3);
  }
  // A rough row of cypresses, widely spaced little hill villages.
  for(let x=-35;x<w+45;x+=rand(36)+12) {
    const y=-6+sin(x*.019)*5+rand(17);
    if(abs(x-river(y))<43)continue;
    tree(c,x+3,y,rand(.45)+.26,1);
    if(rand()>.4)villa(c,rand,x,y+2,rand(.4)+.37,1);
  }
  for(const side of [-1,1]) {
    c.save(); c.translate(side>0?w:0,0); c.scale(-side,1);
    for(let i=0;i<3;i++){
      const top=i*69-96;
      const rw=min(w*.34,480);
      const hill=x=>top + 168*pow(max(x,0)/rw,1.83)+12*sin(x*.018);
      const pts=[-3,h];
      for(let x=-2;x<rw*2.5;x+=7){
        pts.push(x,hill(x));
        if(hill(x)>h)break;
      }
      pts.push(pts.at(-2),h);
      poly(c,['#ca7141','#b76b37','#8c5036'][i],pts);
      poly(c,['#dda251','#de9c35','#bb7433'][i],pts.map((v,j)=>j%2?v+6:v));
      for(let x=0;x<rw*1.2;x+=4+rand(18)){
        const y=hill(x),d=.5+i*.27;
        if(rand()<.2)villa(c,rand,x,y+4,d,1);
        else tree(c,x,y,d*(.52+rand(.58)),1,rand()>.47);
        if(rand()>.34)tree(c,x+5,y+17,d*.88,1,true);
        flecks(c,rand,x,y+27,18,8,8,i===0?'#ffdd76':'#ffc44e',1);
      }
    }
    c.restore();
  }
  box(c,gradient(c,18,221,'#ffd28b00','#ffbf8b28','#f39a82a1'),0,18,w,h);
}

function tower(c,x,y,k) {
  c.save(); c.translate(x,y); c.scale(k,k);
  // Whitewashed stone, curved red tiles and a stubborn climbing vine.
  curve(c,gradient(c,-12,103,'#ffe692','#ffeea4','#ffcf71'),'M-31 101L-23 0Q0 -12 23 0L31 101Q0 111 -31 101Z','#944c47',1.5);
  curve(c,'#be5642','M10 0L23 0L30 100Q23 105 9 105Z');
  curve(c,'#ef8d46','M7 0L15 1L19 105L6 105Z');
  for (let j=0;j<19;j++) {
    const u=sin(j*13.7)*18,v=13+j*4.3;
    box(c,j%2?'#ab524b55':'#fff6ab90',u,v,4+j%5,3,1);
  }
  curve(c,'#964440','M-32 1Q-29 -20 0 -34Q27 -19 32 1Q0 11 -32 1Z');
  curve(c,'#f37837','M-30 -3Q-18 -30 0 -34Q13 -20 13 0Z');
  for(let x=-26;x<23;x+=5){
    c.beginPath(); c.moveTo(x,1); c.quadraticCurveTo(x*.7-4,-20,0,-33);
    c.strokeStyle='#ae4133'; c.lineWidth=1.3; c.stroke();
  }
  line(c,'#804143',4,-31,3,0,6,31,3);
  box(c,'#7b4945',-15,76,18,30,7);box(c,'#412f45',-11,77,14,29,5);
  box(c,'#a44d3b',-13,28,11,16,4);box(c,'#58374a',-10,30,8,14,3);
  box(c,'#ffe7a9',-14,44,14,4);
  for(let j=0;j<13;j++) {
    const v=j*4+55;
    oval(c,'#8c8040',-22+6*sin(j*.47),v,5+(j%3),5);
    oval(c,'#d9be3f',-23+6*sin(j*.47),v,3,3);
    oval(c,'#ff6145',-21+7*sin(j*.47),v+3,2);
  }
  c.restore();
}

const mills=[[-151,-36,.56],[139,-52,.77],[0,-108,1.06]];
function vineyard(c,rand) {
  curve(c,'#a95839','M-225 75Q-113 -29 119 -7Q220 7 242 53C230 121 199 136 121 185Q-63 235 -211 142Z');
  curve(c,'#c6813b','M-224 60Q-168 -11 -61 -12Q38 -39 192 5Q228 21 239 73Q193 107 161 139Q-77 115 -219 123Z');
  curve(c,'#f3bf4e','M-221 53Q-149 -4 -43 -16Q60 -28 180 5L202 22Q70 9 -13 18Q-196 20 -221 53');
  for(let x=-181;x<205;x+=14+rand(13)){
    const y=18-25*cos(x*.012);
    tree(c,x,y,.5+rand(.7),1,rand()<.47);
  }
  villa(c,rand,-84,0,1.31,1);
  villa(c,rand,57,-6,1.09,1);
  for(const [x,y,k] of mills)tower(c,x,y,k);
  for(let j=0;j<4;j++){
    for(let i=-6;i<7;i++){
      const x=i*37-15*j+rand(14),y=39+j*23-22*cos(x*.011)+rand(8);
      if(x<-206||x>203)continue;
      const scale=1+rand(.4)+j*.26;
      oval(c,'#9b5534',x+10,y,18*scale,3.5*scale);
      tree(c,x,y,scale,1,true);
      flecks(c,rand,x,y-14*scale,11,6,7,'#ffce5a',1.4);
    }
  }
  // Cart track sinks behind the orchard.
  curve(c,'#ffc259','M-149 134Q-157 77 -98 56Q-36 38 -42 19L-16 0L-6 0Q-38 22 -30 29Q-21 43 -78 77L-103 149Z');
  // The forward terrace hides the bend in the path and the orchard roots.
  curve(c,'#985435','M-225 144Q-127 105 -6 112Q159 78 226 92L192 174Q91 229 -151 215Z');
  for(let x=-207;x<210;x+=rand(15)+6) {
    const y=125-.11*x+7*cos(.043*x);
    const k=rand(.88)+.86;
    oval(c,'#87423d',x+8,y+4,k*17,k*4);
    tree(c,x,y,k,1,rand()>.12);
    flecks(c,rand,x,y+9,23,8,10,'#ffcb5c',1.28);
  }
  c.globalCompositeOperation='source-atop';
  box(c,gradient(c,17,196,'#ffbd7500','#ffbb8424','#dc838598'),-238,17,490,202);
}

function turnMills(c,t){
  for(let i=0;i<mills.length;i++){
    const [x,y,k]=mills[i];
    c.save(); c.translate(x,y); c.scale(k,k); c.rotate(-.42+i*1.05+t*(.35-.05*i));
    const edge='#8b4843';
    for(let blade=0;blade<4;blade++){
      line(c,edge,3.5,0,0,0,-83);
      line(c,'#ffdc77',.9,-1,0,-1,-85);
      curve(c,'#fff3b2','M1 -13L24 -77L1 -81Q8 -49 1 -13Z',edge,1.15);
      poly(c,'#e79446',[1,-79,23,-76,21,-71,2,-73]);
      line(c,edge,.8,3,-7,24,-77,0,-80);
      line(c,edge,.65,0,-83,-80,0);
      c.rotate(TAU/4);
    }
    oval(c,edge,0,0,8);oval(c,'#fd9e43',-1,-1,5);
    oval(c,'#fff689',-2,-3,2);
    c.restore();
  }
}
const bulbs=['#ff779d','#fff48e','#57f7ff','#fed7fe'];
function pier(c,w,rand) {
  const navy='#212758';
  for(let x=0;x<STRIP;x+=6+rand(25)){
    const k=.46+rand(.53);
    const y=8+sin(x*.014)*6;
    if(rand()<.23)tree(c,x,y,k,2);
    else villa(c,rand,x,y,k,2);
    if(rand()<.3) {
      const col=bulbs[floor(rand(4))];
      halo(c,x,y,22,col);
      oval(c,col,x,y,1.5);
      for(let j=0;j<10;j++)box(c,col+'99',x+rand(12)-9,y+13+rand(38),rand(8)+1,1.3);
    }
  }
  for(let x=0;x<STRIP;x+=38){
    box(c,navy,x,10,4,12+rand(4));
    line(c,'#404073',1.3,x,21,x+32,9);
  }
  box(c,'#3e3564',0,9,STRIP,5);
  box(c,'#fca0be',0,9,STRIP,1.2);
  // Festival festoons above the end of the jetty.
  for(let i=0;i<11;i++) {
    const x=i*130;
    line(c,navy,2,x,-40,x,10);
    for(let a=0;a<16;a++){
      const u=x+a*8.13,y=-39+sin(a/16*Math.PI)*17;
      line(c,'#5a3f61',1,u,y,u+8,-39+sin((a+1)/16*Math.PI)*17);
      const col=bulbs[(i+a)%4];
      oval(c,col,u,y+2,1.3,2.2);
      if(a%7===0)halo(c,u,y,10,col);
    }
  }
}

function carnival(c,rand){
  const ink='#252654';
  // Splayed, braced A-frame anchored in the wooden boardwalk.
  for(const side of [-1,1]){
    line(c,ink,10,0,-108,side*50,39);
    line(c,'#d2769a',4,0,-108,side*50,39);
    line(c,'#ffe18a',1.8,side*6,-92,side*51,38);
    line(c,ink,2,side*11,-73,side*79,40);
  }
  for(let i=-3;i<=3;i++){
    const x=i*63;
    const shade=i%2?'#fc598b':'#5cc9e5';
    const top=-10-rand(7);
    box(c,ink,x-27,top,54,53);
    for(let j=-2;j<=2;j++){
      box(c,j%2?'#f9ae71':'#ffe49b',x+10*j-4,top+7,8,28);
      box(c,'#81466f',x+10*j-4,top+24,8,1);
    }
    const white='#ffeec7';
    poly(c,white,[x-32,top,x,top-28,x+32,top],ink,2);
    for(let j=-3;j<3;j++){
      const u=x+j*10;
      if(j%2)poly(c,shade,[x,top-28,u,top,u+10,top]);
      box(c,j%2?shade:white,u-1,top-2,11,7,4);
      oval(c,paper,u+3,top,1.6);
    }
    line(c,ink,1.3,x,top-25,x,top-42);
    poly(c,shade,[x,top-42,x+13,top-39,x,top-34]);
    for(let j=0;j<20;j++){
      const u=x+rand(49)-24;
      box(c,j%3?shade+'77':'#fff6a788',u,43+rand(55),rand(10),1.7);
    }
  }
  for(let i=-11;i<=11;i++)box(c,ink,i*20,37,6,14+rand(10));
  box(c,ink,-228,30,455,10,5);
  line(c,'#f3bc9f',2,-222,29,222,29);
  for(let i=-27;i<=27;i++)oval(c,i%2?'#fff9aa':'#fa9ca5',i*8,34,1.4);
}

function nightSky(c,W,H,t) {
  const horizon=(H-695)*.45+303;
  for(let i=0;i<41;i++){
    const x=mod(i*117.83,W),y=-(.21+abs(sin(i*13))*.77)*horizon;
    shine(c,x,y,2.9+2.3*sin(i*14.9+2.31*t),'#e8f4ffb0');
  }
  for(let j=0;j<3;j++){
    const span=5.3, u=mod(t+j*span/3+.53,span);
    const cycle=floor((t+j*span/3+.53)/span);
    const x=W*([.47,.13,.66][j]+.075*sin(cycle*18.8+j));
    const y=-horizon*(.62-.1*j);
    const tone=bulbs[(j+cycle)%4];
    if(u<.46){
      for(let k=0;k<8;k++)oval(c,tone,x,y+4*k+(1-u/.46)*(-y),1.6-k*.16);
      continue;
    }
    const v=(u-.46)/1.65;
    if(v>=1)continue;
    c.save(); c.translate(x,y);
    c.globalAlpha=pow(1-v,1.45);
    const r=(1-pow(1-v,4))*min(W*.11,104);
    halo(c,0,0,48,tone,'80');
    for(let i=0;i<32;i++){
      const a=i*TAU/32, d=r*(.65+.35*abs(sin(i*8.2)));
      const dx=cos(a)*d, dy=sin(a)*d;
      const gravity=67*v*v;
      const tint=i%3?tone:paper;
      line(c,tint,1.4,dx*(.57+.38*v),dy*(.57+.38*v)+gravity*.53,dx,dy+gravity);
      if(i%2)shine(c,dx,dy+gravity,3+sin(i+16*t),tint);
      if(i%4)oval(c,tint,dx*.43,dy*.43+gravity*.63,2);
    }
    c.restore();
  }
}

function makeRim(c) {
  c.translate(123,123);
  for(const r of [20,71,89,97]){
    oval(c,null,0,0,r,r,'#393763',5);
    oval(c,null,0,0,r,r,r===89?'#ff929a':'#edb37a',2.2);
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16,b=a+TAU/32;
    line(c,i%2?'#e1abff':'#a6cefe',1.8,0,0,97*cos(a),97*sin(a));
    line(c,'#fcb1af',1.2,97*cos(a),97*sin(a),71*cos(b),71*sin(b),97*cos(a+TAU/16),97*sin(a+TAU/16));
    line(c,'#797ad3',.8,20*cos(a),20*sin(a),71*cos(b),71*sin(b));
    for(let j=0;j<4;j++){
      const u=a+j*TAU/64;
      oval(c,bulbs[j],89*cos(u),89*sin(u),1.8);
      oval(c,paper,97*cos(u),97*sin(u),1.6);
    }
    const col=bulbs[i%4];
    const x=97*cos(a),y=97*sin(a);
    halo(c,x,y,15,col,'bc');
    oval(c,paper,x,y,2);
  }
  oval(c,'#f48192',0,0,18,18,'#ffd994',2);
  shine(c,0,0,15,paper);shine(c,0,0,8,'#ffc340');
}

let rim;
function turnWheel(c,t){
  if(!rim)rim=stamp(246,246,1.46,makeRim);
  c.save(); c.translate(0,-108);
  const spin=t*.112;
  c.save();c.rotate(spin);c.drawImage(rim,-123,-123,246,246);c.restore();
  const ink='#2e2252';
  // Gondolas are pinned to the rim but gravity always keeps them upright.
  for(let i=0;i<16;i++){
    const a=i*TAU/16+spin;
    const x=97*cos(a),y=97*sin(a);
    const color=bulbs[i%4];
    c.save(); c.translate(x,y); c.rotate(.035*cos(1.86*t+i));
    line(c,ink,1.7,0,0,0,6);
    box(c,'#fff3b8',-9,5,18,16,4,ink,1.9);
    box(c,color,-10,4,20,4,2);
    box(c,color,-9,15,18,6,3);
    line(c,ink,1.3,-2,8,-2,14);
    oval(c,'#de8092',4,13,2,3);
    if((i+floor(t*3))%5===0)shine(c,0,0,5,paper);
    c.restore();
  }
  c.restore();
}

const STRIP=1430;
function coast(c,w,route,rand) {
  c.translate(0,146);
  if(route===1) return;
  const night=route===2;
  c.globalAlpha=night ? .83 : .79;
  island(c,168,20,.81,rand,night);
  island(c,474,5,.38,rand,night);
  island(c,1058,13,.52,rand,night);
  if(night) pier(c,w,rand);
}

// Frame each painting around its own landmark. The overscan is real scenery
// so the distant shore moves more slowly than the shops under the plane.
function panorama(W,H,route,horizon,scale,art) {
  const ratio=art.naturalWidth/art.naturalHeight;
  const water=[.655,.56,.728][route];
  const width=W+160;
  const sea=horizon+min(48,(H-695)*.13);
  const ih=max(sea/water,min(width/ratio,[610,785,529][route]));
  const iw=ih*ratio;
  const y=min(0,max(sea-ih*water,[60,48,91][route]-ih*[.195,.255,.23][route]));
  const x=(width-iw)*[.726,.209,.297][route];
  const distant=stamp(width,H,scale,c=>{
    box(c,['#138eaf','#8b6128','#192766'][route],0,0,width,H);
    if(iw>=width) {
      c.drawImage(art,x,y,iw,ih);
      return;
    }
    // Give widescreen layouts a wider bay on either side. Keep the
    // lighthouse, balloons and crescent at their original proportions.
    const [a,b]=[[.53,.83],[.08,.51],[.16,.41]][route];
    const left=x+iw*a,right=x+iw*b;
    const sw=art.naturalWidth,sh=art.naturalHeight;
    c.drawImage(art,0,0,sw*a,sh,0,y,left+.6,ih);
    c.drawImage(art,sw*a,0,sw*(b-a),sh,left,y,right-left+.6,ih);
    c.drawImage(art,sw*b,0,sw*(1-b),sh,right,y,width-right,ih);
  });
  return { distant, lampX:x+.731*iw, lampY:y+.29*ih, waterline:y+water*ih, width:iw };
}

function prepare(W,H,route,art) {
  const horizon=(H-695)*.45+303;
  const up=Math.ceil(horizon),down=Math.ceil(H-up);
  const rand=palette(5024+route),scale=min(1.46,Math.sqrt(1750000/((W+160)*H)));
  const shore=art ? panorama(W,H,route,horizon,scale,art) : null;
  const distant=shore?.distant ?? stamp(W+160,H,scale,c=>base(c,W+160,up,down,route));
  const high=!shore && stamp(STRIP,374,1,c=>{
    c.globalAlpha=route===1 ? .70 : route===2 ? .41 : 1;
    cumulus(c,rand,294,324,1.31,route);
    cumulus(c,rand,448,306,.52,route,true);
    cumulus(c,rand,989,184,.5,route,true);
    cumulus(c,rand,1160,213,.82,route,true);
  });
  const middle=!shore && stamp(STRIP,250,1,c=>coast(c,W,route,rand));
  const focus=(!shore || route!==0) && stamp(490,510,1.5,c=>{
    c.translate(238,270);
    if(route===0)promontory(c,rand);
    if(route===1)vineyard(c,rand);
    if(route===2)carnival(c,rand);
  });
  return { W,H,horizon,route,distant,high,middle,focus,art,shore };
}

function tile(c,strip,y,height,phase,w) {
  for(let x=-mod(phase,STRIP);x<w;x+=STRIP)c.drawImage(strip,x,y,STRIP,height);
}

function gull(c,x,y,k,t) {
  c.save(); c.translate(x,y);c.scale(k,k);
  const wing=cos(5*t)*8;
  c.beginPath();c.moveTo(-14,wing);c.quadraticCurveTo(-6,wing-3,0,2);
  c.quadraticCurveTo(4,wing-4,13,wing);
  c.quadraticCurveTo(8,wing+2,1,5);c.lineTo(-5,6);c.lineTo(-2,3);
  c.quadraticCurveTo(-8,wing+1,-14,wing);c.closePath();
  c.fillStyle='#477598';c.fill();c.restore();
}

function paint(c,m,t,dist) {
  const {W,H,horizon,route,distant,high,middle,focus,shore}=m;
  const night=route===2;
  const dx=-80-55*sin(dist*.00026);
  c.drawImage(distant,dx,0,W+160,H);
  // Layer the sunlit Ghibli cloud-archipelago panorama across the upper sky with gentle golden parallax.
  if (skyVista?.complete && skyVista.naturalWidth) {
    const ratio = skyVista.naturalWidth / skyVista.naturalHeight;
    const skyH = max(360, horizon + 46);
    const skyW = max(W * 1.15, skyH * ratio);
    const drift = mod(dist * .014 + t * 5, skyW);
    c.save();
    c.beginPath();
    c.rect(0, 0, W, horizon + 34);
    c.clip();
    c.globalAlpha = night ? .26 : route === 1 ? .56 : .68;
    if (night) c.globalCompositeOperation = 'screen';
    for (let sx = -drift; sx < W; sx += skyW) {
      c.drawImage(skyVista, sx, -14, skyW + 1, skyH);
    }
    // Soft horizon mist so the cloud sea melts seamlessly into the harbor/orchard skyline.
    const mistFade = c.createLinearGradient(0, horizon - 72, 0, horizon + 34);
    mistFade.addColorStop(0, 'rgba(255, 248, 220, 0)');
    mistFade.addColorStop(1, night ? 'rgba(24, 34, 92, 0.72)' : route === 1 ? 'rgba(255, 214, 138, 0.66)' : 'rgba(220, 248, 255, 0.58)');
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = mistFade;
    c.fillRect(0, horizon - 72, W, 106);
    c.restore();
  }
  c.translate(0,horizon);
  if(high)tile(c,high,-390,374,241+dist*.019,W);
  if(night)nightSky(c,W,H,t);
  if(middle)tile(c,middle,-146,250,dist*.047,W);
  if(route!==1){
    c.save();
    if(shore)c.translate(0,shore.waterline-horizon);
    // Keep moving sails on the open water, clear of the headland.
    const coastX=shore && !night ? shore.lampX+dx-.185*shore.width : W;
    const span=max(0,min(W,coastX));
    if(span>40) {
      boat(c,span*(.38+.31*sin(t*.07)),54+sin(2*t)*1.8,.72,t,night);
      boat(c,span*(.66+.24*cos(t*.093)),24+cos(3*t),.44,t+.9,night);
    }
    for(let i=0;i<57;i++){
      const x=mod(i*137.34-dist*.038,W);
      const y=8+abs(sin(i*.345))*137;
      const pulse=sin(t*3.14+i*3);
      if(pulse>.32 && (x<span || y>72))shine(c,x,y,pulse*3.8,night?'#ffecafc1':'#fffee7');
    }
    c.restore();
    if(shore && !night){
      const lamp=shore.lampX+dx, glass=shore.lampY-horizon;
      const pulse=Math.max(0,cos(t*2.1))**8;
      halo(c,lamp,glass,11+pulse*31,'#fffbd2');
      if(pulse>.14)shine(c,lamp,glass,pulse*13,paper);
      for(let i=0;i<3;i++)gull(c,lamp-122+sin(t*.65+i)*42,glass+9-i*24+cos(t+i)*12,.46+i*.13,t+i);
      return;
    }
  }
  const x=W*.805-min(57,W*.06)*sin(dist*.00038-.2);
  const k=min(1.12,W/808);
  const baseY=night && shore ? shore.waterline-horizon-6*k : 21;
  c.save();c.translate(x,baseY);c.scale(k,k);
  c.drawImage(focus,-238,-270,490,510);
  if(route===0){
    const y=-208;
    poly(c,'#f7473a',[0,y,-16,y+3*sin(6*t),-30,y+sin(7*t)*3+4,-13,y+9,-1,y+8]);
    for(let i=0;i<3;i++)gull(c,-102+sin(t*.65+i)*36,-141-i*19+cos(t+i)*12,.44+i*.13,t+i);
    for(let i=0;i<23;i++){
      const y=32+i*3;
      box(c,i%4===2?'#ffb17d9c':'#fffed8a1',-15+sin(i*.74+t*3)*9,y,8+sin(i*2.51)*7,1.7);
    }
  }
  if(route===1)turnMills(c,t);
  if(route===2)turnWheel(c,t);
  c.restore();
}

// Keep a second set only while the town is crossfading two districts.
// The optional distance is the game's scroll, independent of device width.
const cache=[];
export function drawVista(ctx,w,h,route=0,time=0,reduced=false,distance=time*265) {
  if(!(w>0&&h>0))return;
  const k=min(w/630,h/695);
  const W=round(w/k),H=round(h/k);
  const art=vistas.images[route];
  let m=cache.find(a=>a.art===art&&a.route===route&&a.W===W&&a.H===H);
  if(m && m!==cache[0])cache.reverse();
  if(!m){
    m=prepare(W,H,route,art);
    cache.unshift(m);
    if(cache.length>2)cache.pop();
  }
  const t=reduced?0:time,x=reduced?0:distance;
  ctx.save();
  ctx.scale(w/W,h/H);
  if(ctx.globalAlpha<1){
    if(!m.fade)m.fade=stamp(W,H,1,()=>{});
    const f=m.fade.getContext('2d');
    f.save();paint(f,m,t,x);f.restore();
    ctx.drawImage(m.fade,0,0);
  }else paint(ctx,m,t,x);
  ctx.restore();
}
