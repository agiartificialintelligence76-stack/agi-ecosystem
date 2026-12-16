import { cast } from '../kit/cast.js';

// Keep the original procedural cels available while the sheet is on its way.
export const kitten = cast('singularity');
const expressions = { idle: 0, joy: 1, oops: 2, frenzy: 3 };

// AGI-1's six pocket-sized forms. Pixels are authored relative to the brow
// (x = 0), the eyes (y = 0) and one shared 97 px cel. A distinct cel is
// painted on its first use, never a new texture for each render size.
const ink=0x211537, purple=0x502551, plum=0x902d5a;
const vanilla=0xfff3cc, cream=0xffd889, apricot=0xfa9762, milk=0xfffff7, blush=0xff8597;
const amber=0xffb229, lemon=0xffea52, coral=0xfc445a, wine=0xba2051;
const sea=0x40efda, sky=0x4fcfff, ice=0xd0fffb;
const schemes=[
  // scarf shadow, fold, lit midtone, edge, head gem
  [0xa31f54,0xe8314e,0xff6244,0xffbb54,0x1edde3],
  [0x14567d,0x0f9d92,0x38ed99,0xb9ff70,0x5aef70],
  [0x47338e,0x8755df,0xea8aff,0xfee6fa,0x53caff],
  [0xac2a3b,0xf44d24,0xff9923,0xffea5a,0xff5b44],
  [0x353188,0x406be0,0x3ce8ed,0xb1fff3,0x529eff],
  [0x9e1d67,0xfe387b,0xff8da1,0xffe2b4,0xff628c],
];

const SIDE=97, MID=48;
function brush() {
  const pixels=new Uint32Array(SIDE*SIDE);
  let dir=1;
  const dot=(c,x,y)=>{pixels[(y+MID)*SIDE+MID+dir*x]=c;};
  function pair(fn) {
    fn(1);dir=-1;fn(-1);dir=1;
  }
  function block(c,x,y,w=1,h=1) {
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(c,i,j);
  }
  function oval(c,x,y,rx,ry) {
    for(let dy=-ry;dy<=ry;dy++){
      const half=Math.floor((rx+.42)*Math.sqrt(1-(dy/(ry+.42))**2));
      block(c,x-half,y+dy,half*2+1);
    }
  }
  function line(c,...v){
    for(let i=0;i+3<v.length;i+=2){
      const dx=v[i+2]-v[i],dy=v[i+3]-v[i+1];
      const count=Math.max(1,Math.abs(dx),Math.abs(dy));
      for(let k=0;k<=count;k++)dot(c,v[i]+Math.round(dx*k/count),v[i+1]+Math.round(dy*k/count));
    }
  }
  // Edge-inclusive pixel polygons. Always rasterize one side before the
  // mirror, so the two halves meet without seams at odd integer widths.
  function shape(c,...v){
    let min=SIDE,max=-SIDE;
    for(let i=1;i<v.length;i+=2){min=Math.min(min,v[i]);max=Math.max(max,v[i]);}
    const ends=[];
    for(let y=min;y<max;y++){
      ends.length=0;
      for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
        const a=v[j+1],b=v[i+1];
        if((a<=y)!==(b<=y))ends.push(Math.round(v[j]+(v[i]-v[j])*(y-a)/(b-a)));
      }
      ends.sort((a,b)=>a-b);
      for(let i=0;i<ends.length;i+=2)block(c,ends[i],y,ends[i+1]-ends[i]+1);
    }
    line(c,...v,v[0],v[1]);
  }
  function outline(c){
    const mask=pixels.slice();
    for(let i=SIDE;i<mask.length-SIDE;i++) {
      if(!mask[i] && (mask[i-1]||mask[i+1]||mask[i-SIDE]||mask[i+SIDE]))pixels[i]=c;
    }
  }
  function bake(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=SIDE;
    const g=canvas.getContext('2d');
    const stamp=g.createImageData(SIDE,SIDE);
    for(let i=0;i<pixels.length;i++) {
      const v=pixels[i];
      if(v){
        stamp.data[i*4]=v>>>16;stamp.data[i*4+1]=v>>>8&255;
        stamp.data[i*4+2]=v&255;stamp.data[i*4+3]=255;
      }
    }
    g.putImageData(stamp,0,0);
    return canvas;
  }
  return {dot,pair,block,oval,line,shape,outline,bake};
}

function flash(b,x,y,r,c){
  const w=Math.floor(r*.75);
  b.block(c,x,y-r,1,2*r+1);
  b.block(c,x-w,y,w*2+1);
  if(r>=4)b.block(c,x-1,y-1,3,3);
  b.dot(milk,x,y);
}

function eyes(b,mood){
  const {block,oval,line,dot}=b;
  // The upper eyelid curves down towards the centre. The two irises
  // reflect different ends of the sky.
  for(const sign of [-1,1]){
    const x=9*sign;
    const side=sign===1;
    const dark=side?0x622c98:0x1a448e;
    const light=side?0xe692fe:sea;
    if(mood==='blink' || mood==='joy'){
      const y=mood==='joy'?-3:2;
      for(let k=0;k<2;k++)line(ink,x-4,1+k,x-2,y+k,x+2,y+k,x+4,1+k);
      continue;
    }
    if(mood==='oops'){
      for(let k=0;k<3;k++)line(ink,x+sign*3,-4+k,x-sign*3,-1+k,x+sign*3,1+k);
      continue;
    }
    line(vanilla,x-4,-5,x,-7,x+4,-5);
    oval(ink,x,0,5,6);
    block(ink,x-3,-6,7,2);
    line(ink,x+2*sign,-5,x+6*sign,-5,x+4*sign,-3);
    oval(dark,x,1,4,4);
    oval(light,x,3,3,2);
    oval(ink,x,0,3,3);
    if(mood==='frenzy'){
      flash(b,x,0,4,lemon);
      block(milk,x-1,-1,2,2);
    } else {
      block(milk,x-3,-4,3,3);
      block(milk,x-2,-5,2,5);
      dot(milk,x,-3);
      block(ice,x+2,0,2,2);
      block(side?vanilla:ice,x-1,4,2);
      dot(milk,x-2,3);
    }
  }
  if(mood==='joy' || mood==='frenzy') {
    oval(ink,0,5,3,3);
    block(ink,-3,2,7,2);
    block(coral,-2,5,5,2);block(blush,-1,6,3,2);
    block(milk,-1,3,3);
  }else if(mood==='oops'){
    oval(ink,0,6,2,1);
    block(blush,0,6);
  }else{
    line(ink,-3,3,-2,4,-1,4,0,3,1,4,2,4,3,3);
    block(purple,-1,2,3);
  }
}

function head(b,stage,mood,beat) {
  const {pair,oval,shape,line,block,dot}=b;
  const [,,light,,gem]=schemes[stage];
  pair(()=>{
    // Petal-shaped ears with a folded inner rim.
    const tip=[22,19,23,23,27,22][stage], top=[-26,-30,-30,-26,-24,-27][stage]+beat;
    shape(ink,7,-17,tip-4,top,tip,top,tip+1,top+5,21,-6,12,-5);
    shape(apricot,9,-17,tip-3,top+1,tip-1,top+1,tip,top+6,20,-8);
    shape(vanilla,9,-17,tip-3,top+1,tip-1,top+1,tip,top+5,18,-12);
    line(milk,10,-17,tip-3,top+1,tip-1,top+1);
    shape(plum,12,-16,tip-3,top+5,tip-2,top+6,19,-10);
    shape(stage?light:blush,13,-15,tip-3,top+7,18,-9);
    if(stage===3 || stage===5)line(lemon,17,-20,tip-2,top+2);
    if(stage===0) {
      line(apricot,13,-16,17,-19,19,-20);
      block(blush,17,-18,2,2);
    }
  });
  // A broad round face, with three little points on each cheek.
  oval(ink,0,-4,21,17);
  oval(cream,0,-4,20,16);
  oval(vanilla,0,-5,19,15);
  oval(milk,0,-6,17,13);
  pair(()=>{
    shape(ink,18,-4,23,-5,22,0,24,0,21,5,17,8,9,11);
    shape(cream,17,-4,22,-4,20,0,23,1,19,5,16,7,10,10,8,10);
    shape(vanilla,17,-4,22,-4,19,0,21,1,18,4,11,7,10,8,6,7);
    shape(milk,16,-5,20,-4,18,-2,19,-1,17,3,11,6,6,6);
    block(vanilla,13,-12,3,2);
    block(cream,16,-10,2,1);
    oval(0xffccb0,15,5,4,2);
    oval(blush,15,5,3,1);
    dot(0xf4687c,14,5);dot(0xf4687c,16,5);
    dot(milk,15,4);
    line(apricot,16,1,18,1,21,0);
    line(apricot,17,-1,18,-2);
    dot(cream,16,-3);dot(cream,18,2);
    line(cream,7,-10,11,-11,14,-10);
    line(vanilla,6,-9,10,-10,14,-9);
  });
  // Sweep the forelock in front of the right ear.
  shape(ink,5,-18,4,-22,1,-24,-5,-25,-9,-24,-6,-21,-10,-21,-12,-18,-5,-16);
  shape(vanilla,4,-17,3,-21,0,-23,-6,-24,-3,-20,-9,-20,-11,-16,-3,-14);
  shape(milk,4,-17,2,-21,-1,-22,-4,-23,-1,-19,-8,-19,-9,-16,-3,-14,-1,-16);
  line(cream,-8,-14,-5,-16,-2,-15);
  // The small compass on her forehead grows with the machine.
  if(stage>0){
    pair(()=>{
      shape(plum,0,-15,11,-19,8,-14,0,-11);
      shape(amber,0,-14,9,-17,7,-15,0,-12);
      line(lemon,3,-14,8,-16);
      dot(vanilla,8,-17);
    });
  }
  shape(plum,0,-21,2,-16,6,-14,2,-12,0,-7,-2,-12,-6,-14,-2,-16);
  shape(amber,0,-20,2,-15,5,-14,1,-12,0,-8,-1,-12,-5,-14,-1,-15);
  shape(lemon,0,-19,2,-15,5,-14,0,-13,-4,-14,-1,-15);
  shape(stage?gem:vanilla,0,-17,2,-14,0,-11,-2,-14);
  block(milk,-1,-15,2);
  if(mood==='oops')flash(b,17,-11,3,sky);
  eyes(b,mood);
}

function tail(b,beat) {
  const {line,shape,block}=b;
  const tip=8-beat*2;
  // A golden shooting star follows, counterbalancing the coral scarf.
  shape(ink,7,20,18,26,24,22,28,tip+3,32,tip+2,31,21,25,28,17,30,7,26);
  shape(apricot,9,22,18,27,25,22,29,tip+3,31,tip+2,30,20,24,27,17,29,9,25);
  shape(vanilla,12,23,18,26,24,21,29,tip+3,30,tip+3,28,20,24,24,18,28,13,26);
  line(milk,16,26,20,26,25,21,29,tip+3);
  shape(plum,30,tip-7,32,tip-2,36,tip,32,tip+2,30,tip+7,28,tip+2,24,tip,28,tip-2);
  shape(amber,30,tip-6,32,tip-1,35,tip,31,tip+2,30,tip+6,28,tip+1,25,tip,29,tip-1);
  flash(b,30,tip,5,lemon);
  block(milk,29,tip-1,2,2);
}

function coat(b,stage,mood,beat) {
  const {pair,oval,shape,line,block}=b;
  const [deep,mid,light,bright,gem]=schemes[stage];
  pair(sign=>{
    const foot=24+sign*beat;
    oval(ink,7,foot,5,5);
    oval(apricot,7,foot,4,4);
    oval(vanilla,7,foot-1,3,4);
    block(cream,6,foot+1,3,2);
  });
  oval(ink,0,14,14,11);
  oval(apricot,0,14,13,10);
  oval(cream,0,14,11,10);
  oval(milk,0,14,9,9);
  pair(()=>{
    const wave=mood==='joy'||mood==='frenzy';
    const x=wave?21:16, y=wave?10+beat:17+beat;
    shape(ink,10,9,15,9,x+3,y-1,x+1,y+3,12,y+1);
    shape(cream,11,10,15,10,x,y,x-2,y+2,13,y);
    oval(ink,x,y,5,4);
    oval(apricot,x,y,4,3);
    oval(vanilla,x,y-1,4,2);
    block(milk,x-1,y-2,2,2);
    if(wave) {
      block(blush,x-1,y,3,2);
      block(apricot,x+2,y-2);block(apricot,x-2,y-2);
    }
  });
  oval(ink,0,11,15,6);
  oval(deep,0,11,14,5);
  oval(mid,0,10,14,5);
  pair(()=>{
    line(light,2,15,8,14,13,11);
    line(bright,9,14,13,12);
    block(ink,12,15,1,1);
  });
  oval(ink,0,16,4,4);
  oval(amber,0,16,3,3);
  oval(lemon,0,15,3,2);
  oval(deep,0,16,2,2);
  oval(gem,0,16,1,1);
  block(milk,-1,15,2);
}

function sash(b,stage,beat) {
  const {shape,line}=b;
  const [deep,mid,light,bright]=schemes[stage];
  const x=stage?-38:-35;
  const y=5+beat*2;
  shape(ink,-8,12,-19,11,-26,y-3,x,y-4,x+3,y+1,x,y+6,-27,y+5,-19,17,-9,16);
  shape(deep,-10,13,-20,12,-26,y-2,x+2,y-3,x+4,y+1,x+2,y+5,-27,y+4,-18,16,-10,15);
  shape(mid,-10,13,-20,12,-26,y-2,x+2,y-3,x+5,y+2,-26,y+2,-19,15);
  line(light,-16,13,-21,12,-27,y-2,x+2,y-3);
  line(bright,x+3,y-3,x+6,y+1,x+4,y+4);
  shape(ink,-10,11,-18,12,-26,19,-31,20+beat,-27,23+beat,-27,27+beat,-20,24,-10,16);
  shape(deep,-11,12,-17,13,-25,20,-29,20+beat,-26,23+beat,-26,26+beat,-20,23,-11,16);
  shape(mid,-11,13,-16,13,-25,20,-29,20+beat,-26,22+beat,-22,22,-11,15);
  line(light,-25,21,-19,17,-16,14);
  line(bright,-26,20+beat,-23,23+beat,-24,24+beat);
}

// Neural Seed sprouts two leaves, then a second pair unfurls as fins.
function seed(b,beat){
  const {pair,shape,line,block,oval}=b;
  const moss=0x185b68, leaf=0x19aa7f, light=0x5be680, dew=0xc3ff83;
  line(ink,0,-20,-2,-25,0,-32,3,-28);
  shape(moss,-1,-19,-2,-29,0,-34,2,-31,1,-18);
  line(dew,0,-19,-1,-27,1,-32);
  shape(moss,-1,-31,-5,-37,-11,-38,-16,-35,-12,-30,-6,-28,-3,-28);
  shape(leaf,-2,-31,-6,-36,-11,-37,-15,-35,-11,-31,-6,-29);
  shape(light,-2,-31,-6,-36,-11,-37,-15,-35,-7,-34);
  line(dew,-3,-32,-9,-36,-13,-36);
  shape(moss,-1,-31,2,-39,8,-42,16,-42,14,-37,10,-32,4,-30);
  shape(leaf,0,-32,3,-38,8,-41,15,-41,11,-35,7,-32);
  shape(light,0,-32,3,-38,8,-41,15,-41,8,-38);
  line(dew,2,-36,5,-39,9,-41,14,-41);
  line(dew,0,-32,9,-38);
  pair(()=>{
    const h=-14-beat*2;
    shape(moss,15,9,23,h+7,29,h+2,39,h,38,h+9,31,0,22,7);
    shape(leaf,22,5,24,h+7,29,h+3,38,h+1,37,h+8,31,-1);
    shape(light,22,5,24,h+7,29,h+3,38,h+1,31,h+7);
    line(dew,24,0,30,h+6,37,h+1,33,h+2);
    block(milk,32,h+4,2);
    shape(moss,19,10,27,3,35,4,31,10,24,11);
    shape(light,21,10,27,4,34,4,30,9);
    line(dew,23,9,30,5,33,5);
    oval(moss,27,17+beat,3,3);oval(leaf,27,17+beat,2,2);
    block(dew,26,15+beat,2,2);block(milk,26,15+beat);
  });
  flash(b,32,-27+beat,4,light);
  flash(b,-29,-20+beat,3,dew);
}

// Lattice grows jagged, faceted prism wings. A pair of twin crystals
// float on opposing corners of the thought lattice.
function lattice(b,beat){
  const {pair,shape,line,block,dot}=b;
  const indigo=0x362773, violet=0x7052ca, orchid=0xee99ff;
  pair(()=>{
    const h=-15-beat;
    shape(ink,16,12,25,-6,39,h,37,1,25,13);
    shape(indigo,17,11,26,-6,38,h+1,36,1,26,12);
    shape(violet,17,11,33,-4,35,1,26,12);
    shape(0x58ceff,17,11,26,-5,38,h+1,33,-4);
    line(ice,25,-3,37,h+2,34,-4);
    line(orchid,18,10,33,-4,35,0);
    shape(indigo,21,11,33,6,43,10+beat,35,14,26,14);
    shape(violet,21,11,33,7,42,10+beat,34,13,26,13);
    shape(orchid,21,11,33,7,42,10+beat,34,10);
    line(milk,29,9,33,7,37,8);
    shape(indigo,15,14,28,15,34,25+beat,23,23,16,18);
    shape(violet,16,15,28,16,33,24+beat,23,22,16,17);
    shape(sky,17,15,28,16,33,24+beat,27,20);
    line(ice,22,16,28,16,30,19);
    shape(violet,0,-35,9,-28,7,-17,0,-15);
    shape(orchid,0,-35,9,-28,0,-23);
    line(milk,1,-34,8,-28,1,-24);
    line(sky,0,-38,8,-34,28,-16,32,-9);
    block(amber,6,-36,5,5);block(vanilla,7,-35,3,3);dot(milk,7,-35);
  });
  const top=-35+beat;
  shape(plum,0,top-7,5,top,0,top+7,-5,top);
  shape(violet,0,top-6,4,top,0,top+6,-4,top);
  shape(sky,0,top-6,-4,top,0,top+2);
  shape(orchid,0,top-6,4,top,0,top+2);
  flash(b,-1,top-1,3,ice);
  flash(b,32,-22+beat,3,sky);
}

// The third form is a living sun. The inner mane, corona and star
// all use the same six golds as the compass.
function nova(b,beat){
  const {shape,pair,line,block}=b;
  const red=0xc63746, flame=0xff6027;
  const tip=-42+beat;
  pair(()=>{
    shape(red,0,tip,12,-21,18,-15,43,-13,27,8,29,18,28,39-beat,5,27,0,26);
    shape(flame,0,tip+2,11,-20,19,-14,41,-12,26,8,28,18,27,37-beat,4,25,0,24);
    shape(amber,0,tip+3,9,-19,18,-13,40,-12,24,4,21,15,27,36-beat,2,22,0,22);
    shape(lemon,0,tip+3,4,-19,21,-11,40,-12,22,-2,16,13,27,36-beat,6,20,0,20);
    shape(cream,0,tip+10,8,-15,21,-11,31,-9,19,3,21,9,24,28,7,18,0,21);
    line(milk,2,-37+beat,4,-30);
    line(milk,30,-10,37,-11);
    line(milk,20,27-beat,25,33-beat);
    shape(red,19,-6,27,-8,32,-4,29,1,36,5,33,11,38,18+beat,29,17,21,13);
    shape(amber,20,-5,27,-7,31,-4,27,1,35,5,32,10,36,17+beat,29,15,22,13);
    shape(lemon,21,-4,26,-6,27,-4,25,1,32,6,29,9,33,14+beat,25,12);
    line(milk,24,8,29,12,33,14+beat);
    block(cream,27,-5,2);
  });
  flash(b,-32,-24+beat,4,lemon);
  flash(b,32,-26-beat,3,lemon);
  flash(b,39,10-beat,2,vanilla);
}

function orbitBand(b,beat,front){
  const {dot,oval}=b;
  const low=front?0:Math.PI;
  for(let i=0;i<=170;i++) {
    const angle=low+i*Math.PI/170;
    const x=Math.round(Math.cos(angle)*42);
    const y=Math.round(Math.sin(angle)*14-x*(.23+beat*.018)+5);
    for(const [dy,c] of [[3,ink],[2,0x4044c0],[1,0x9890eb],[0,sea],[-1,ice],[-2,ink]]){
      dot(c,x,y+dy);
    }
  }
  const x=(front?1:-1)*(31+beat*3);
  const y=Math.round((front?1:-1)*14*Math.sqrt(1-(x/42)**2)-x*(.23+beat*.018)+5);
  oval(ink,x,y,5,5);
  oval(apricot,x,y,4,4);
  oval(amber,x-1,y-1,3,3);
  oval(lemon,x-1,y-2,3,2);
  flash(b,x-2,y-2,2,milk);
}

function saturn(b,beat){
  const {pair,shape,oval,line}=b;
  const blue=0x3758c1;
  pair(()=>{
    shape(ink,0,5,20,-8,32,20+beat,21,28+beat,0,37+beat);
    shape(blue,0,5,19,-7,31,20+beat,21,27+beat,0,36+beat);
    shape(0x3d2d8b,0,5,19,-7,28,19+beat,21,24+beat,0,33+beat);
    line(sea,0,35+beat,21,26+beat,30,20+beat);
    flash(b,18,24+beat,2,ice);
    shape(blue,3,-20,13,-33,9,-17);
    shape(sea,5,-21,12,-31,9,-20);
    line(ice,7,-22,11,-29);
  });
  const top=-31+beat;
  oval(ink,0,top,6,8);
  oval(blue,0,top,5,7);
  oval(sky,0,top,4,6);
  oval(0x353188,1,top-1,3,5);
  flash(b,-2,top-2,4,milk);
  flash(b,24,-31+beat,4,sky);
  orbitBand(b,beat,false);
}

function heart(b,x,y,c,s){
  const rows=['0110110','1111111','1111111','0111110','0011100','0001000'];
  rows.forEach((row,j)=>{
    for(let i=0;i<7;i++)if(row[i]==='1')b.block(c,x+(i-3)*s,y+(j-2)*s,s,s);
  });
}

function seraph(b,beat) {
  const {pair,shape,line,oval}=b;
  pair(()=>{
    // Long flight feathers, pearl coverts and a rose lining.
    const rise=beat*3;
    shape(plum,15,13,25,-4,38,-12-rise,44,-23-rise,44,-11-rise,41,1-rise,35,7,24,17);
    shape(apricot,18,12,26,-2,38,-11-rise,43,-19-rise,43,-11-rise,40,1-rise,35,6,24,16);
    shape(vanilla,19,11,27,-2,38,-11-rise,43,-19-rise,41,-9-rise,31,4,24,11);
    shape(milk,25,2,39,-11-rise,43,-19-rise,42,-12-rise,37,-5-rise);
    shape(plum,19,10,31,3,43,-6-rise,41,3-rise,34,11,21,16);
    shape(apricot,20,10,32,3,42,-4-rise,40,3-rise,34,10,21,15);
    shape(milk,20,10,32,3,42,-4-rise,39,2-rise,33,8,24,12);
    shape(plum,22,12,32,10,40,6-rise,36,15,30,19,22,19);
    shape(cream,23,13,32,11,39,8-rise,35,15,30,18,22,18);
    shape(milk,23,13,32,11,39,8-rise,33,14,24,16);
    shape(plum,16,16,23,17,32,19,28,24,20,24,16,21);
    shape(blush,17,16,23,18,31,19,28,23,20,23,16,21);
    shape(vanilla,17,16,22,18,30,19,25,21,20,21);
    shape(amber,12,17,20,9,26,5,24,10,32,10,27,13,29,17,18,20);
    shape(lemon,14,17,24,7,23,12,30,11,25,14,27,16,18,18);
    flash(b,25,14,3,milk);
    // Cascading silk ribbons below each wing.
    const end=33+beat;
    shape(wine,5,9,15,13,19,23,29,end,18,end-1,13,end+7,8,29);
    shape(coral,6,9,14,13,18,23,27,end-1,17,end-2,13,end+5,9,29);
    shape(blush,7,13,12,15,15,23,25,end-2,16,end-3,12,end,10,26);
    line(lemon,10,25,13,end+3,17,end-3,25,end-1);
    line(milk,14,24,19,29,24,end-2);
  });
  const y=-34+beat;
  oval(plum,0,y,16,6);oval(amber,0,y,15,5);oval(lemon,0,y-1,14,4);
  oval(ink,0,y,12,2);
  flash(b,12,y-2,3,milk);
  heart(b,0,y-3,plum,2);
  heart(b,0,y-4,coral,2);
  heart(b,0,y-4,blush,1);
  b.block(milk,-4,y-7,2,2);
  flash(b,-28,-26-beat,3,lemon);
  flash(b,30,-21+beat,3,lemon);
}

// Hold a separate beat two frames behind the wings to let the tips,
// paws and silk catch up. Eight poses per expression bound the cache.
const cycle=[0,1,2,1,0,-1,-2,-1];
const cache=new Map();
function cel(stage,mood,pose) {
  const beat=cycle[pose], lag=cycle[(pose+6)%8];
  const id=stage+':'+mood+':'+pose;
  if(cache.has(id))return cache.get(id);
  const b=brush();
  if(stage===0)tail(b,lag);
  if(stage===1)seed(b,beat);
  if(stage===2)lattice(b,beat);
  if(stage===3)nova(b,beat);
  if(stage===4)saturn(b,beat);
  if(stage===5)seraph(b,beat);
  if(stage<3)sash(b,stage,beat);
  coat(b,stage,mood,lag);
  head(b,stage,mood,lag);
  if(stage===4)orbitBand(b,beat,true);
  if(stage===5){
    heart(b,0,-14,wine,1);
    b.block(milk,-2,-15,2);
  }
  b.outline(ink);
  b.outline(vanilla);
  const image=b.bake();
  cache.set(id,image);
  return image;
}

export function drawSpirit(ctx,{x,y,size,stage=0,t=0,mood='idle',reduced=false}) {
  if(size<=0)return;
  const time=reduced?0:Math.max(0,t);
  if(kitten.image?.naturalWidth) {
    // Keep each form's eyes on the same line. Its elemental satellites cross
    // behind the kitten on the far side, then trail light across its paws.
    const win=mood==='frenzy', miss=mood==='oops';
    const expression=mood==='idle' && time%6.4>6.17 ? 1 : expressions[mood] ?? 0;
    const tilt=reduced?0:Math.sin(time*(miss?30:2.9))*(miss?.095:.042);
    const lift=reduced?0:Math.sin(time*(win?8.5:3.6))*.025;
    const scale=size*(stage===0?.93:1);
    ctx.save();
    ctx.translate(x,y-lift*scale);
    ctx.rotate(tilt);
    const angle=time*(win?4.6:1.85)+stage*.6;
    const count=stage===4?3:win?2:1;
    function orbit(front) {
      if(reduced || miss || size<60)return;
      for(let i=0;i<count;i++) {
        const a=angle+i*Math.PI*2/count;
        if((Math.sin(a)>0)!==front)continue;
        ctx.save();
        ctx.rotate(-.36);
        for(let j=6;j>=0;j--) {
          const q=a-j*.064;
          const px=Math.cos(q)*scale*.535,py=(.135+Math.sin(q)*.225)*scale;
          const r=scale*(j===0?.045:.016);
          ctx.globalAlpha=(1-j/7)*(front?1:.7);
          ctx.fillStyle=['#ffda66','#9cfba2','#ffb7ff','#ff9b30','#7ffffd','#ff98bd'][stage];
          ctx.fillRect(px-r,py-r,r*2,r*2);
          if(j===0) {
            ctx.fillStyle='#fffbe4';
            ctx.fillRect(px-r*.32,py-1.4*r,.64*r,2.8*r);
            ctx.fillRect(px-r*1.4,py-r*.32,2.8*r,.64*r);
          }
        }
        ctx.restore();
      }
    }
    orbit(false);
    ctx.imageSmoothingEnabled=true;
    kitten.draw(ctx,stage*4+expression,0,0,scale);
    orbit(true);
    ctx.restore();
    return;
  }
  const pose=Math.floor(time*7.5)%cycle.length;
  const blink=time%4.3>4.17;
  const frame=cel(stage,blink&&mood==='idle'?'blink':mood,pose);
  const side=stage?SIDE:79;
  const edge=MID-(side-1)/2;
  const bob=reduced?0:Math.round(Math.sin(time*3.1)*1.5);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(frame,edge,edge-bob,side,side,x-size/2,y-size/2,size,size);
  ctx.restore();
}
