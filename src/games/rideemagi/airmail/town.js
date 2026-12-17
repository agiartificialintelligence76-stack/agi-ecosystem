import { drawVista } from './vista.js';
import { goods, guest, hatch, shop, sideBays } from './shops.js';
import { box, clamp, curve, envelope, gradient, INK, line, oval, palette, PAPER, poly, RED, shine, stamp, SUN, TAU } from './paint.js';

// The neighborhood at eye level. Static plaster, balconies, tile work and
// foliage are painted onto individual, short-lived facade textures.
const walls=[
  ['#fff1bc','#ffd187','#ffac83','#ffd7ac','#f49778','#fff0cc'],
  ['#ffc283','#ffda88','#efa182','#ffcd94','#fdca6d','#ffecb5'],
  ['#586996','#37568b','#68568b','#4a749a','#6a79ab','#885e87']
];
const shades=['#d67a55','#b05956','#252955'];
const tile=[
  ['#ffd781','#ff9147','#ef5d37','#c4402e','#842c32'],
  ['#fff490','#fa8839','#e75139','#bc3b29','#723143'],
  ['#fa98a0','#c46386','#8e486f','#693865','#2d295a']
];
// Two of the older waterfront shops still have glazed slate roofs.
const slate=[
  ['#e1f3da','#76b7c8','#47819e','#345579','#233751'],
  ['#ffd98b','#a8afb7','#68778c','#525376','#392e51'],
  ['#aea4ed','#757aba','#474c8e','#323869','#201d47']
];
const navy='#1e3559';
const wood='#723338';
function planter(c,x,y,w,rand,sunset){
  c.save(); c.translate(x,y);
  const night=sunset===2;
  const d=night?'#192e48':'#135849';
  const l=night?'#308681':'#66aa3e';
  const hi=night?'#70bc9a':'#cbdb57';
  const flower=sunset===1?'#ffb536':night?'#ec6ead':'#f14432';
  box(c,wood,-w/2,-3,w,15,2,d,2);
  box(c,'#c85a34',-w/2,-1,w-3,9,2);
  box(c,'#fa9858',-w/2,-2,w,3,1);
  for(let i=0;i<w/5;i++){
    const u=rand(w)-w*.5,v=-rand(13);
    oval(c,d,u,v,rand(4)+5,rand(7)+5);
    oval(c,l,u-2,v-4,rand(4)+4,rand(5)+2);
    oval(c,hi,u-4,v-6,rand(3)+1.8,rand(3)+1);
    if(i%5===0){
      line(c,d,1.3,u,v,u+1,23);
      for(let k=0;k<4;k++)oval(c,k%2?l:d,u-2+rand(6),k*5+2,3+rand(3),4);
    }
    if(i%2===0){
      for(let j=0;j<4;j++){
        const a=u-4+rand(9),b=v+rand(12)-11;
        oval(c,'#9a354e',a,b+1,3.7);oval(c,flower,a,b,3);oval(c,i%4===0?'#fff38d':'#ffada1',a-1,b-1,1.6);
      }
    }
  }
  c.restore();
}

function windowBay(c,x,y,rand,theme){
  c.save(); c.translate(x,y);
  const night=theme===2;
  const slat=night?'#262f56':theme?'#627145':'#297278';
  const size=49;
  // Carved stone surround with folding, louvred shutters.
  box(c,'#72264344',-size+3,6,2*size+7,125,6);
  for(const side of [-1,1]){
    c.save(); c.scale(side,1);
    box(c,navy,30,2,26,92,4);
    box(c,slat,33,4,20,87,2);
    for(let i=0;i<13;i++){
      box(c,'#18305088',34,i*6+7,17,4,1);
      line(c,night?'#484582':'#98bf92',1.2,35,i*6+8,50,i*6+8);
    }
    c.restore();
  }
  box(c,night?'#8d7493':'#fff4c8',-34,-5,68,114,6,shades[theme],1.6);
  box(c,night?'#6b3147':'#324165',-30,1,60,102,4,night?'#f8a950':wood,2);
  const glass=night?gradient(c,4,90,'#ff9c46','#fff199','#ffbd69'):gradient(c,3,72,'#202e54','#5876a4','#9ab5c6');
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)box(c,glass,-26+i*28,5+j*33,24,29);
  if(!night) {
    poly(c,'#d5eeff3d',[-26,58,22,5,26,5,26,15,-26,73]);
    poly(c,'#d5eeff3d',[-26,79,26,21,26,26,-26,84]);
  }
  for(const side of [-1,1]){
    c.save(); c.scale(side,1);
    curve(c,night?'#ff8f43':'#fff2d0ae','M12 5H26V95H15L21 59Q9 35 12 5Z');
    c.restore();
  }
  box(c,night?'#76739d':'#ffe4ac',-43,101,86,10,2,shades[theme],1.5);
  if(rand()>.34){
    for(let i=-4;i<5;i++)box(c,INK,i*10-1.5,72,3,30);
    box(c,INK,-46,69,92,5,2);
    box(c,night?'#aaa3d6':'#f6b368',-45,69,90,1.5);
    planter(c,0,79,72,rand,theme);
  }
  c.restore();
}

// A ridge cap throws a hard shadow onto five courses of curved pantiles.
function roofTiles(c,w,colors,rand) {
  const [glint,light,base,shade,deep]=colors;
  box(c,deep,0,0,w,59,3,INK,2.4);
  box(c,base,0,3,w,46);
  const n=Math.round(w/25),k=w/n;
  for(let i=0;i<n;i++){
    const a=k*i;
    for(let h=3;h<43;h+=14){
      box(c,shade,a,h+1,k-2,16,4);
      box(c,rand()>.55?light:base,a+1,h,k-5,13,5);
      box(c,glint,a+2,h,k-6,2,1);
      oval(c,deep,a+k-2,h+2,3.2,2);
    }
    box(c,shade,a-1,1,9,49,4);
    box(c,light,a,1,5,49,2);
    box(c,glint,a,2,2,44,1);
    oval(c,glint,a+1,47,6.4,5);
    oval(c,deep,a+2,48,5,4);
    box(c,deep,a+8,1,2,42);
  }
  for(let i=0;i<w;i+=58){
    box(c,shade,i-1,-2,59,10,4,INK,1.2);
    box(c,light,i,-2,57,7,3);
    box(c,glint,i+1,-2,55,3,1.5);
    box(c,PAPER,i+4,-2,32,1.6);
  }
}
// A separate street-level shop row enters on tall screens. The gilded
// signboard shows the delivery address without adding more HUD text.
function market(c,w,y,theme,id,rand) {
  const night=theme===2;
  const { wood:sign, cloth, trade } = shop(id);
  const gold=night?'#ffb24b':'#f8bd57';
  const glass=night?gradient(c,25,134,'#a15660','#ffd154'):gradient(c,25,134,'#1c344e','#7db2c1');
  const bays=Math.floor((w-62)/85),size=(w-62)/bays;
  box(c,sign,28,y,w-56,214,4,wood,3);
  for(let i=0;i<bays;i++) {
    c.save();c.translate(31+i*size,y+34);
    const door=i===Math.floor(bays/2);
    box(c,glass,7,30,size-14,121,1,wood,4);
    // Pendant lamps over the two halves of each shop window.
    for(const k of [.3,.7]) {
      const x=size*k;
      line(c,wood,2,x,40,x,49);
      oval(c,'#ffec7844',x,54,15,13);
      oval(c,'#fffcb3',x,55,5,6);
      poly(c,gold,[x-3,47,x+3,47,x+11,54,x-11,54],wood,1.6);
    }
    if(!door) {
      box(c,wood,9,114,size-18,7,1);
      box(c,gold,9,114,size-18,2);
      for(const k of [.3,.7]) {
        c.save();c.translate(size*k,99);c.scale(.6,.6);
        goods(c,trade);c.restore();
        oval(c,PAPER,size*k,112,14,1.6);
      }
    }
    poly(c,'#f4f4ff32',[9,93,size-9,43,size-9,59,9,109]);
    line(c,sign,5,8,69,size-8,69);
    line(c,sign,5,size*.5,32,size*.5,152);
    box(c,cloth,7,155,size-13,19,3,wood,2);
    if(door) {
      line(c,wood,2,size*.5-14,93,size*.5,76,size*.5+14,93);
      box(c,sign,size*.5-17,91,34,21,3,gold,1.5);
      envelope(c,size*.5,101,21,0);
      box(c,'#f0b859',size-18,98,6,21,2,wood,2);
    } else {
      planter(c,size*.5,144,size-9,rand,theme);
    }
    c.restore();
  }
  box(c,'#381f436e',31,y+37,w-62,58);
  const n=Math.floor((w-40)/24)|1,step=(w-40)/n;
  box(c,sign,20,y+35,w-40,31);
  for(let i=0;i<n;i++){
    const x=20+i*step;
    poly(c,cloth,[x+5,y+35,x+step-5,y+35,x+step,y+66,x,y+66],sign,2);
    box(c,cloth,x,y+60,step,15,4,sign,2);
    poly(c,'#ffeea755',[x+5,y+38,x+step-5,y+38,x+step-2,y+54,x+1,y+62]);
    box(c,gold,x+1,y+68,step-2,3);
  }
  box(c,sign,19,y-3,w-38,42,7,wood,3);
  box(c,null,23,y+1,w-46,34,4,gold,2);
  for(let j=42;j<w-42;j+=20){
    const d=Math.abs(j-w*.5);
    if(d<50)continue;
    if(j%40===2)shine(c,j,y+18,8,gold);else oval(c,gold,j,y+18,3);
  }
  c.save(); c.translate(w*.5,y+17);
  oval(c,wood,0,0,45,31);oval(c,sign,0,0,41,28,gold,2);
  goods(c,trade);
  c.restore();
  for(const x of [43,w-43]){
    const h=rand(60)+43;
    for(let i=0;i<35;i++){
      const a=x-12+rand(25),b=y+201-rand(h);
      oval(c,navy,a,b,9,11);
      oval(c,night?'#33726d':'#57a058',a-2,b-2,8,10);
      oval(c,night?'#56a59d':'#a8ce54',a-4,b-5,4,5);
    }
    box(c,'#ab4a36',x-14,y+190,28,31,4,wood,2);
    box(c,'#f99657',x-19,y+188,38,9,3,wood,2);
  }
}

function facade(r){
  const w=r.w,route=r.route,rand=palette(436+r.id*929);
  const night=route===2,store=shop(r.id);
  const body=route===0?store.wall:walls[route][Math.floor(rand(6))];
  const aw=r.awning.x-r.x;
  const h=763;
  return stamp(w+18,h,1.55,c=>{
    c.translate(9,5);
    const dx=8;
    const wallEdge=shades[route];
    box(c,body,dx,29,w-2*dx,h,2,INK,2.4);
    box(c,gradient(c,52,550,'#c557452a','#fffbca00','#4437618c'),dx,45,w-2*dx,h);
    box(c,wallEdge,dx+1,51,14,h);
    box(c,wallEdge,w-21,53,12,h);
    for(let i=0;i<196;i++) {
      const x=28+rand(w-58),y=64+rand(h-70);
      box(c,i%6?'#7a345421':'#fef7dc55',x,y,2+rand(12),2+rand(6),1);
    }
    for(let y=55;y<h;y+=22){
      box(c,night?'#7781b7':'#ffe3b3',dx+2,y,19,20,1);
      box(c,night?'#525485':'#cf7b59',w-31,y,19,20,1);
      line(c,'#852c4955',1.5,dx+2,y+21,dx+21,y+21);
    }
    if (route===1) {
      // Orchard cottages: warm stucco and carved timber crossbraces.
      for (const d of [-1,1]) {
        c.save(); c.translate(aw,0); c.scale(d,1);
        const span=(d===1?w-aw:aw)-26;
        line(c,wood,10,53,101,span,205);
        line(c,'#e58957',2,53,97,span,201);
        line(c,wood,9,span,48,span,211);
        c.restore();
      }
    }
    const n=Math.max(2,Math.floor((w-35)/113)),spacing=(w-46)/n;
    sideBays(c,w,aw,store,night,(ctx,x,y,width)=>planter(ctx,x,y,width,rand,route));
    hatch(c,aw,store,night);
    for(let j=0;j<n;j++)windowBay(c,23+(j+.5)*spacing,499,rand,route);
    for(const y of [89,499]) {
      box(c,'#60234155',dx,y+131,w-2*dx,7);
      box(c,night?'#a16b86':'#fff2cb',dx,y+125,w-2*dx,6);
      box(c,wallEdge,dx,y+130,w-2*dx,3);
    }
    market(c,w,242,route,r.id,rand);
    // Deep overhang leaves room for sconces, solar chimneys and a bouncing canopy.
    box(c,'#6722414f',dx,47,w-2*dx,26);
    for(let i=0;i<w-48;i+=44){
      box(c,wood,22+i,52,15,19,2);
      box(c,'#d5773c',22+i,57,12,7,2);
    }
    box(c,wood,3,49,w-6,10,2,INK,1.5);
    const roof=store.trade==='gelato'||store.trade==='fisher'?slate:tile;
    c.save(); c.beginPath(); c.rect(0,-4,w,67); c.clip();
    roofTiles(c,w,roof[route],rand);c.restore();
    for(const side of [-1,1]){
      const x=aw+side*(r.awning.w*.5+12);
      if(x>26&&x<w-26)planter(c,x,49,49,rand,route);
    }
    if(night){
      for(let x=26;x<w-10;x+=26){
        const y=62+Math.sin(x*.03)*4;
        oval(c,'#ffad3180',x,y,9);oval(c,SUN,x,y,4);oval(c,PAPER,x-1,y,2.6);
      }
    }
  });
}

function canopy(c,r,t,target,spring,delivered) {
  const { w,done,missed:late }=r.awning;
  const n=Math.max(7,Math.round(w/22)|1),k=w/n;
  const red=done?'#11be9c':late?'#b97e70':'#fc3832',rim=done?'#0d776e':late?'#655064':'#b10c2c';
  const l=-w*.5;
  // The shopkeeper leans out in front of the supports but stays tucked
  // under the moving edge of the awning as it springs back.
  line(c,'#4e274694',6,l+8,20,l+30,75,-l-30,75,-l-8,20);
  oval(c,'#54274370',0,56+12*spring,w*.49,14);
  c.save();c.translate(0,124);
  guest(c,r.id,t,delivered);
  c.restore();
  c.save();
  const squish = Math.sin(spring * Math.PI);
  c.scale(1 + squish * .12, 1 - squish * .16 + spring * .08);
  c.translate(0, 15 * spring);
  box(c,INK,l-4,-3,w+8,45,4);
  const bright=target ? .72+Math.sin(t*6)*.25 : .5;
  for(let j=0;j<n;j++){
    const a=l+j*k;
    box(c,j%2?'#ffddb3':red,a,0,k+1,42);
    box(c,j%2?PAPER:red,a,0,k+.3,29);
    poly(c,j%2?'#ffffff57':'#ffb16a69',[a,2,a+k,2,a+k,13,a,24]);
    oval(c,INK,a+k*.5,43,k*.5+2.4,11);
  }
  for(let j=0;j<n;j++){
    const a=l+j*k;
    box(c,j%2?'#ffe1b2':rim,a,33,k+.2,11);
    oval(c,j%2?'#ffdda6':rim,a+k*.5,42,k*.5,9);
    box(c,j%2?PAPER:red,a,35,k+.2,6);
    oval(c,j%2?PAPER:red,a+k*.5,40,k*.5,6);
    line(c,j%2?'#fffdf5':'#fff5b766',1.6,a+2,37,a+k-3,37);
  }
  line(c,INK,2.5,l,33,-l,33);
  line(c,'#fff28c',2,l,30,-l,30);
  line(c,PAPER,3,l,0,-l,0);
  if(target&&!done&&!late){
    c.globalAlpha=bright;
    line(c,'#fff383',4,l,0,-l,0);
    shine(c,l,0,9,PAPER); shine(c,-l,0,9,PAPER);
    c.globalAlpha=1;
  }
  // Center emblem doubles as the perfect contact mark.
  const unit=clamp(w/175,.88,1.09);
  c.save(); c.translate(0,29); c.scale(unit,unit);
  const fill=done?'#0d997f':late?'#9d6b61':SUN;
  oval(c,INK,0,2,22); oval(c,PAPER,0,0,20); oval(c,fill,0,0,17,17,INK,1.4);
  if(done)line(c,PAPER,5,-8,0,-2,7,10,-6);
  else if(late){
    line(c,PAPER,4,-6,-6,6,6);line(c,PAPER,4,6,-6,-6,6);
  } else envelope(c,0,0,24,-.11);
  c.restore();
  c.restore();
}

function chimney(c,t,hit){
  if(!hit)for(let j=0;j<4;j++){
    const a=(t*.97+j*.25)%1; c.globalAlpha=1-a;
    oval(c,'#4a4767af',-22*a-5*Math.sin(3*a+j),-72-53*a,8+10*a,7+9*a);
  }
  c.globalAlpha=1;
  box(c,wood,-20,-60,40,60,1,INK,2.6);
  for(let j=0;j<4;j++){
    box(c,j%2?'#7f484a':'#e06849',-18,j*14-56,36,12,2);
    line(c,'#fba257',1.6,-17,j*14-55,17,j*14-55);
    line(c,wood,2.6,j%2?-8:5,j*14-56,j%2?-8:5,j*14-43);
  }
  box(c,INK,-25,-68,50,13,3,INK,2);
  box(c,hit?'#8c7b89':RED,-24,-67,48,5,2);
  box(c,INK,-12,-48,24,34,4);
  if(!hit) {
    box(c,SUN,-3,-44,6,16,2);
    oval(c,SUN,0,-21,3);
  }
}


// High wires, linen lines and little flags live between buildings rather
// than on top of the collision surface.
function laundry(c,gap,drop,t,night) {
  const angle=Math.atan2(drop,gap), w=Math.hypot(drop,gap);
  c.save(); c.rotate(angle);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w*.5,w*.31,w,0); c.strokeStyle=navy;c.lineWidth=1.75;c.stroke();
  const n=Math.floor(w/33);
  for(let j=0;j<n;j++){
    const a=(j+.5)/n;
    c.save(); c.translate(w*a,.62*w*a*(1-a)); c.rotate(-angle+Math.sin(t*3+j)*.08+(1-a*2)*.3);
    if(night){
      line(c,INK,1.6,0,0,0,12); oval(c,'#ffd8244a',0,19,19); oval(c,'#ffab16',0,19,8,11,wood,2);
      box(c,wood,-5,7,10,4,2);box(c,wood,-5,28,10,3,1);
      line(c,'#ffe29e',2,-4,15,-4,20);
    } else {
      const f=3*Math.sin(t*4+j);
      if(j%2===0){
        curve(c,j%4===0?'#fefce8':'#bfe4ff','M-13 1L12 1L'+(12+f)+' 31Q4 27 '+(-13+f)+' 31Z','#627aa9',1.3);
        line(c,'#98c3ef',1.6,-9+f,24,9+f,24);
      } else {
        poly(c,j%3===0?'#e9c63d':'#fc6b56',[-5,1,5,1,15,6,12,13,8,11,9+f,23,-9+f,23,-8,12,-13,14,-16,6],wood,1.3);
      }
      for(const u of [-6,7])line(c,wood,2,u,-2,u+1,4);
    }
    c.restore();
  }
  c.restore();
}

export function createTown(reduced) {
  const buildings=new WeakMap();
  let springId=-1, springAt=0, dropX=0;
  function draw(c,s,t,left,right) {
    let last;
    for(const r of s.roofs){
      if(last && r.x>=left-80 && last.x+last.w<right+60){
        c.save();c.translate(last.x+last.w-10,last.y+81);
        laundry(c,r.x-last.x-last.w+20,r.y-last.y,t,s.route===2); c.restore();
      }
      last=r;
      if(r.x+r.w<left-48 || r.x>right+120)continue;
      if(!buildings.has(r))buildings.set(r,facade(r));
      if(r.x>right+16)continue;
      c.save();c.translate(r.x,r.y);
      c.drawImage(buildings.get(r),-9,-5,r.w+18,763);
      if(r.chimney){
        c.save();c.translate(r.chimney.x-r.x,0);
        chimney(c,t,r.chimney.hit);c.restore();
      }
      const a=r.awning;
      c.translate(a.x-r.x,0);
      const elapsed=(!reduced && springId===r.id) ? s.time-springAt : 1;
      const phase=clamp(elapsed/.41), handoff=clamp(elapsed/.3);
      const spring=Math.sin(phase*TAU*1.8)*(1-phase)**2;
      canopy(c,r,t,s.target===r,spring,a.done && handoff===1);
      if(handoff<1){
        // The envelope reaches the seal in the letter pose before the
        // window scrolls off the narrow screen.
        const x=(dropX-a.x-37)*(1-handoff)-94*Math.sin(handoff*Math.PI)-3*handoff;
        const y=-76+207*handoff*handoff*(3-2*handoff);
        envelope(c,x,y,39-12*handoff,(1-handoff)*4.2);
        shine(c,x+17,y-12,7*(1-handoff));
      }
      if(Math.abs(s.x-a.x)<a.w*.52 && s.y<r.y && r.y-s.y<135){
        const large=1-(r.y-s.y)/135;
        oval(c,'#5838595e',s.x-a.x,2,44*large,5*large);
      }
      c.restore();
    }
  }
  function event(e,s) {
    if(e.type==='delivery'){
      springId=e.id;
      springAt=s.time;
      dropX=e.x;
    }
  }
  return {draw,event,reset(){ springId=-1; }};
}

// Two rows of sunlit stucco, chimneys and cypresses, tiled across the
// waterfront. Only the first few courses show above the street in play.
function district(route) {
  const end=1670,night=route===2;
  return stamp(end,735,1,c=>{
    const rand=palette(1023+route*71);
    const dark=night?'#182b59':route?'#714763':'#386288';
    const bright=night?'#565193':route?'#c65b58':'#cd6651';
    const wall=night?'#6f78b7':route?'#ffd489':'#fbd299';
    const lit=night?'#ffcb69':route?'#634974':'#577198';
    const highlight=night?'#ae79b1':route?'#ffa553':'#ff9e5a';
    for(let j=0;j<3;j++)for(let x=-35;x<end;){
      const w=53+rand(64)+j*5;
      const y=67+rand(43)+Math.sin(x*.011)*19+j*j*54;
      if(rand()<.4){
        for(let k=0;k<3;k++){
          const xx=x+rand(45)-13,h=rand(25)+32;
          oval(c,dark,xx,y+8,12,h);
          oval(c,night?'#306280':'#62a478',xx-4,y+5,10,h-5);
          for(let d=0;d<10;d++){
            oval(c,night?'#4c7494':'#acbd5c',xx-10+rand(5),y+11-h*.75+rand(h),3,2+rand(7));
          }
        }
      }
      const plaster=rand()<.44?wall:walls[route][Math.floor(rand(6))];
      box(c,plaster,x,y,w,580);
      box(c,dark,x+w*.77,y,w*.23,580);
      box(c,bright,x-2,y-15,w+2,31);
      poly(c,bright,[x-4,y,x+w*.16,y-24,x+w*.83,y-24,x+w+5,y]);
      poly(c,dark,[x+w*.72,y-24,x+w*.83,y-24,x+w+5,y,x+w*.82,y]);
      for(let i=0;i<4;i++){
        const u=x+w*.13-3*i;
        line(c,'#44365966',1.5,u,y-18+6*i,u+w*.67+6*i,y-18+6*i);
        for(let k=0;k<w*.085;k++)line(c,highlight,2,u+7*k,y-22+i*6,u+3+7*k,y-22+i*6);
      }
      line(c,highlight,3,x+w*.16,y-24,x+w*.81,y-24);
      line(c,dark,4,x-3,y+2,x+w+4,y+2);
      box(c,plaster,x,y+6,w*.77,13);
      box(c,'#63386245',x,y+4,w*.77,12);
      if(rand()<.65) {
        box(c,plaster,x+13,y-36,9,20);box(c,dark,x+19,y-36,3,20);
        box(c,dark,x+12,y-39,12,5);
        box(c,highlight,x+12,y-39,12,2);
      }
      for(let i=0;i<(j===2?9:4);i++){
        const v=y+19+i*43;
        for(let u=x+8;u<x+w*.69;u+=24){
          box(c,dark,u,v,11,18,2);
          box(c,lit,u+1,v+2,8,14,2);
          if(night&&rand()<.35)box(c,'#ffbb343a',u-5,v-4,21,27,7);
          box(c,dark,u-3,v+18,17,3,1);
          box(c,wall,u-3,v+18,14,1.4);
          if(rand()<.27){
            oval(c,night?'#3d6781':'#448273',u+3,v+17,7,4);
            oval(c,night?'#535e8b':'#8ab854',u+9,v+16,6,4);
            oval(c,night?'#fc89a4':'#fe6f57',u+2,v+14,2);
          }
        }
        box(c,'#ffe79150',x,v+27,w*.77,2);
      }
      x+=w-1;
    }
    c.globalCompositeOperation='source-atop';
    box(c,gradient(c,0,585,night?'#39287725':'#a9d3ff63',night?'#172542ca':'#305c92d2'),0,0,end,735);
  });
}

function swift(c,x,y,t,i) {
  c.save();c.translate(x,y);c.rotate(-.23+.05*Math.sin(t*2+i));
  const wing=Math.sin(t*6+.58*i)*12;
  const dark='#214665';
  poly(c,dark,[-4,1,-12,wing,-2,wing*.66,3,-1,5,0,-8,3,-15,-1]);
  poly(c,dark,[1,0,11,wing*.95,13,wing*.7,7,1,14,2,5,4,-11,6,-3,2]);
  line(c,PAPER,1.6,-5,4,6,3);
  c.restore();
}

export function skyline(reduced) {
  const blocks=[];
  function backdrop(c,route,dist,t,w,h) {
    c.save();
    drawVista(c,w,h,route,t,reduced,dist);
    c.restore();
    if(route===2) {
      for(let i=0;i<11;i++) {
        const x=((i*203-100*t*.22)%(w+120)+w+120)%(w+120)-60;
        const y=74+(Math.cos(i+t*.36)+1)*90;
        oval(c,'#f3783361',x,y,14); oval(c,'#ff8904',x,y,6,9);oval(c,'#fff282',x,y,4,7);
        box(c,'#be4915',x-4,y+5,8,3);
      }
    } else {
      for(let i=0;i<5;i++){
        const x=(t*59+530+i*40)%(w+480)-240;
        swift(c,x,105+Math.sin(i*1.9)*20+17*Math.sin(t*.9+i*.6),t,i);
      }
    }
  }
  let previous=-1,switchAt=-5;
  function draw(c,s,t,w,h,shift) {
    if(!blocks[s.route])blocks[s.route]=district(s.route);
    const blend=clamp((s.time-switchAt)/.72);
    if(!reduced&&blend<1&&previous>=0){
      backdrop(c,previous,s.x,t,w,h);
      c.save();c.globalAlpha=blend;
      backdrop(c,s.route,s.x,t,w,h);
      c.restore();
    } else backdrop(c,s.route,s.x,t,w,h);
    const slide=-s.x*.36%1670;
    const block=blocks[s.route];
    const top=shift+403;
    for(let x=slide;x<w;x+=1670) c.drawImage(block,x,top,1671,735);
    if(h>top+735)box(c,s.route===2?'#293059':'#6087a9',0,top+735,w,h-top-735);
  }
  function event(e,s) {
    if(e.type==='level'){
      previous=(s.route+2)%3;
      switchAt=s.time;
    }
  }
  return {draw,event,reset(){previous=-1;}};
}
