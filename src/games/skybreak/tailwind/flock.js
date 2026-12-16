import { Vector4 } from 'three';
import { createDragonMesh, paintDragon } from './dragon.js';

const milk=0xfff0cd, white=0xffffef, ink=0x28172e, gold=0xffcd35, amber=0xff792b;
// Same family as the mount. The siblings differ in scale colour, cheeks,
// eye reflections and the shape of the little fork between their horns.
const clutch=[
  [0xff6540,0xdb2637,0x36ddce], [0x35e2ba,0x009295,0xff885d],
  [0xff85b8,0xd9337e,0x6be4fb], [0xb78afa,0x7548d4,0x45ffde],
  [0x55cbff,0x2663d5,0xffc442], [0xffd551,0xf47921,0x53f4a3]
];

function hatchling(index) {
  const mesh=createDragonMesh();
  const {tag,loft,oval,cord}=mesh;
  const [coat,shade,jewel]=clutch[index];

  tag(0);
  loft(b=>b<-.12 ? milk : coat,[
    [0,0,-.17,0],[0,0,-.103,.181,.172],[0,-.024,.043,.208,.19],
    [0,-.012,.188,.172,.15],[0,0,.321,.109,.111],[0,.01,.414,0]
  ],10);
  oval(shade,0,.034,-.091,.21,.177,.098);
  for(const s of [-1,1]) {
    tag(1);
    const foot=(x,y,z,w,h,c)=>[s*x,y,z,w,h,c];
    for(const i of [0,1]){
      const d=i*.251, x=.143+i*.012;
      loft(coat,[foot(x,-.065,-.13+d,.048,.055),foot(x+.046,-.127,-.053+d,.069,.084),
        foot(x+.052,-.166,.018+d,.052,.063,shade),foot(x+.06,-.187,.081+d,.058,.055,milk),
        foot(x+.064,-.178,.137+d,0,0,milk)],7);
      for(const k of [-1,1]) {
        loft(white,[foot(x+.055+k*.025,-.183,.089+d,.022,.029),
          foot(x+.06+k*.028,-.16,.153+d,0,0)],5);
      }
    }

    // A fan of butter-yellow feathers folded under the thumb.
    tag(2);
    for(let i=0;i<5;i++) {
      const dx=[.811,.801,.731,.613,.455][i];
      const dy=.237-i*.054, dz=-.109+i*.119;
      const quill=(f,w,h,c)=>foot(.116+f*(dx-.116),.021+(dy-.021)*f+.183*f*(1-f),
        -.024+(dz+.024)*f-.154*f*(1-f),w,h,c);
      loft(amber,[quill(0,.044,.065),quill(.34,.093,.076,gold),quill(.681,.104,.052,gold),
        quill(.793,.079,.043,milk),quill(.87,.056,.033,gold),quill(1,0,0,white)],6);
    }
    for(let i=0;i<3;i++) {
      const z=-.076+i*.068;
      loft(i===0 ? milk : gold, [foot(.161,.048,z,.043,.031),
        foot(.298,.136-i*.021,z,.062,.052,gold),foot(.423,.161-i*.019,z+.012,.059,.051,amber),
        foot(.596-i*.048,.178-i*.014,z+.083,0,0,milk)],7);
    }
    loft(amber,[foot(.131,.049,-.075,.087,.084),foot(.369,.152,-.126,.082,.077,gold),
      foot(.592,.203,-.142,.058,.054,gold),foot(.798,.233,-.113,0,0,milk)],7);
    loft(milk,[foot(.322,.121,-.134,.033,.054),foot(.394,.203,-.174,.054,.051),
      foot(.459,.289,-.192,0,0,white)],6);
  }

  // A flick of the tail rounds out the silhouette of a little wingman.
  tag(3);
  loft(coat,[[0,-.018,.208,.111],[0,.006,.327,.102],[0,.002,.434,.063],
    [0,.051,.524,.046,.046,shade],[0,.126,.578,.042,.042,shade],[0,.183,.623,0]],8);
  for(const s of [-1,1]){
    loft(amber,[[0,.102,.57,.016],[s*.047,.164,.601,.061,.041,gold],
      [s*.077,.202,.641,.046,.027,gold],[s*.118,.235,.694,0,0,milk]],7);
  }
  loft(milk,[[0,.137,.566,.012],[0,.195,.614,.036],[0,.286,.659,0]],6);
  for(let i=0;i<4;i++) {
    const z=.058+.09*i,y=.158-i*.017;
    loft(i%2===0 ? shade : gold, [[0,y-.049,z,.042],[0,y+.039,z+.015,.051,.036],
      [0,y+.083,z+.091,0]],6);
  }

  tag(4);
  loft(b=>b<-.48 ? milk : coat, [[0,.067,-.465,0],[0,.069,-.441,.107,.118],
    [0,.078,-.375,.199,.188],[0,.084,-.263,.247,.222],
    [0,.071,-.13,.238,.214],[0,.03,-.019,.17,.145],[0,0,.063,0]],14);
  // Button nose and a gentle smile.
  oval(milk,0,-.003,-.434,.118,.077,.085);
  oval(coat,0,.046,-.452,.096,.045,.076);
  for(const s of [-1,1]){
    oval(ink,s*.04,.066,-.512,.009,.009,.012,[s*.31,.55,-.77],6);
    cord(ink,.005,[[0,.007,-.518],[s*.031,-.002,-.517],[s*.063,.002,-.504],[s*.087,.014,-.489,.35]],5);
    loft(white,[[s*.067,.004,-.5,.012],[s*.068,-.022,-.508,0]],6);
    // A tiny blush spot and swept ears.
    oval(0xff8b65,s*.194,.005,-.358,.04,.024,.014,[s*.64,0,-.77],8);
    cord(milk,.01,[[s*.086,.233,-.383,.15],[s*.128,.229,-.363],
      [s*.167,.213,-.338,.15]],5);
    loft(shade,[[s*.145,.101,-.226,.076,.067],[s*.237,.114,-.179,.073,.074,coat],
      [s*.312,.153,-.137,.061,.051,coat],[s*.38,.217,-.08,0,0,milk]],7);
    loft(milk,[[s*.202,.067,-.25,.036],[s*.264,.041,-.195,.035],[s*.345,.06,-.123,0]],6);
    loft(amber,[[s*.124,.201,-.249,.059],[s*.157,.263,-.219,.062,.068,gold],
      [s*.184,.322,-.184,.041,.042,milk],[s*.182,.375,-.129,.023,.029,milk],
      [s*.159,.418,-.073,0]],8);

    // Broad glossy pupils with a reflected horizon and twin catchlights.
    tag(5);
    const n=[s*.55,.052,-.833];
    const eye=(c,w,h,d,depth,x=0,y=0,count=12)=>oval(c,s*(.126+.55*d+.833*x),
      .11+y,-.387-.833*d+.55*x,w,h,depth,n,count);
    eye(ink,.102,.118,0,.03);
    eye(white,.095,.111,.009,.03);
    eye(ink,.081,.101,.022,.03,-.005,0);
    eye(jewel,.064,.051,.036,.018,-.003,-.037,9);
    eye(0x181335,.058,.073,.042,.019,-.008,.016);
    eye(white,.027,.029,.058,.009,-.027,.046,8);
    eye(white,.011,.011,.061,.008,.006,.019,6);
    eye(white,.009,.009,.055,.008,.016,-.051,6);
    tag(4);
  }

  const count=1+index%3;
  for(let i=0;i<count;i++) {
    const a=i-(count-1)*.5;
    loft(shade,[[a*.061,.23,-.293,.062],[a*.083,.291,-.25,.054,.057,coat],
      [a*.092,.327,-.195,.037,.035,coat],[a*.106,.39-Math.abs(a)*.054,-.118,0,0,gold]],7);
  }
  oval(milk,0,.224,-.406,.039,.052,.018,[0,.63,-.776],8);
  oval(jewel,0,.233,-.418,.025,.033,.014,[0,.63,-.776],8);
  return mesh.bake();
}

const flight = `
  attribute float part;
  attribute float stroke;
  uniform float outline;
  uniform vec4 pose;
  varying vec3 dye;
  varying vec3 litNormal;
  varying vec3 viewDir;
  mat2 turn(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    float t=pose.x;
    float beat=pose.y;
    float motion=pose.z;
    float side=sign(position.x);
    vec3 p=position, n=normal;
    if(part==1.) {
      p.y+=motion*.023*sin(beat+p.z*4.+side);
    } else if(part==2.) {
      float lag=(abs(p.x)-.12)*.86+p.z*.32;
      mat2 flap=turn(side*(.025+.67*motion*cos(beat-lag)));
      vec2 hinge=vec2(.114*side,.024);
      p.xy=flap*(p.xy-hinge)+hinge;
      n.xy=flap*n.xy;
    } else if(part==3.) {
      float d=max(0.,p.z-.227);
      p.x+=d*.39*motion*sin(t*7.-d*4.);
      p.y+=d*.19*motion*sin(beat*.5-d*4.);
    } else if(part>=4.) {
      if(part==5.) p.y=.11+(p.y-.11)*pose.w;
      mat2 nod=turn(.103*sin(t*3.7)*motion);
      mat2 look=turn(.132*cos(t*2.9)*motion);
      p.yz=nod*p.yz;
      p.zx=look*p.zx;
      n.yz=nod*n.yz;
      n.zx=look*n.zx;
    }
    p.y+=motion*(.047*sin(beat*.5)+.017*sin(beat-1.57));
    vec4 mv=modelViewMatrix*vec4(p+outline*stroke*n,1.);
    litNormal=normalMatrix*n;
    viewDir=-mv.xyz;
    dye=color;
    gl_Position=projectionMatrix*mv;
  }
`;

export function createHatchling(index=0) {
  const i=index%clutch.length;
  const pose={value:new Vector4()};
  const root=paintDragon('Hatchling '+(i+1),hatchling(i),flight,{pose},.009);
  function animate(t,reduced=false) {
    const clock=t+i*.219;
    const beat=clock*(18.1+.2*i);
    const blink=reduced ? 1 : 1-.95*Math.max(0,1-Math.abs(clock%3.63-3.38)*12);
    pose.value.set(clock,beat,reduced ? .1 : 1,blink);
  }
  animate(0);
  return {root,animate};
}
