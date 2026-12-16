// The dragon and rider are one continuous painted model. Each ring in a
// section gives the centre, two radii and (optionally) a change in colour.
// Vertex groups let the flight pose move the same geometry on both passes.
import * as THREE from 'three';

const ink = 0x361632, scale = 0xab1840, red = 0xe42d3f, flame = 0xff5c42;
const shell = 0xffb37c, ivory = 0xffedcc, white = 0xfffbe5;
const gold = 0xffba33, brass = 0xb75016, teal = 0x079ba7, aqua = 0x82fff0;
const leather = 0x51263c, shade = 0x191737;

// Rigid areas, flexible plumes and joint chains share the same data layout.
const BODY=0, TAIL=1, HEAD=2, EYE=3, BARB=4, WING=5, PILOT=6, HAIR=7, SCARF=8, LID=9;
const vector = a => new THREE.Vector3(a[0],a[1],a[2]);
const up = [0,1,0], back = [0,0,1];
const skin = new Map();
function pigment(hex) {
  if (!skin.has(hex)) skin.set(hex, new THREE.Color(hex));
  return skin.get(hex);
}

// Indexed rings close without a smoothing seam. Parallel transport keeps
// long locks and horns from flipping where the tangent goes vertical.
export function createDragonMesh() {
  const p=[], rgb=[], groups=[], widths=[], indices=[];
  let part=BODY;
  function loft(color, rings, sides=8, normal=up) {
    let axis;
    // Finer strokes on facial details and slivers of enamel.
    const stroke=Math.min(1,.125+6.2*Math.max(...rings.map(r=>r[3])));
    for (let j=0;j<rings.length;j++) {
      const r=rings[j], [x,y,z,w,h=w,c=color]=r;
      const center=vector(r);
      const t=vector(rings[Math.min(j+1,rings.length-1)]).sub(vector(rings[Math.max(0,j-1)])).normalize();
      if (!axis) {
        const n = vector(normal);
        if (Math.abs(n.dot(t))>.995) n.set(0,0,1);
        if (Math.abs(n.dot(t))>.995) n.set(0,1,0);
        axis=n.cross(t).normalize();
      } else axis.addScaledVector(t,-axis.dot(t)).normalize();
      const binormal = t.clone().cross(axis);
      const first = p.length/3;
      for (let k=0;k<sides;k++) {
        const angle=k*2*Math.PI/sides;
        const a=Math.cos(angle), b=Math.sin(angle);
        const v=center.clone().addScaledVector(axis,a*w).addScaledVector(binormal,b*h);
        p.push(v.x,v.y,v.z);
        const col=pigment(typeof c === 'function' ? c(b,a,j) : c);
        rgb.push(col.r,col.g,col.b);
        groups.push(part);
        widths.push(stroke);
        if (j) {
          const s=first+k, e=first+(k+1)%sides;
          // Leave out degenerate triangles on tapered ends.
          if(rings[j-1][3]) indices.push(s-sides,e-sides,s);
          if(w) indices.push(e-sides,e,s);
        }
      }
    }
  }

  // A compressed spindle, aligned with an optional face normal.
  function oval(color,x,y,z,w,h,d,dir=back,sides=9) {
    const rings=[];
    const cuts=Math.ceil(sides/2);
    for (let j=0;j<=cuts;j++) {
      const r=Math.cos(j*Math.PI/cuts)*d, s=j===cuts ? 0 : Math.sin(j*Math.PI/cuts);
      rings.push([x-dir[0]*r,y-dir[1]*r,z-dir[2]*r,w*s,h*s]);
    }
    loft(color,rings,sides);
  }
  function cord(color,r,path,sides=6) {
    loft(color,path.map(([x,y,z,t=1])=>[x,y,z,t*r]),sides);
  }
  function bake() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setAttribute('part',new THREE.Float32BufferAttribute(groups,1));
    g.setAttribute('stroke',new THREE.Float32BufferAttribute(widths,1));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.boundingSphere.radius+=1.2;
    return g;
  }
  return { loft, oval, cord, bake, tag:id=>{part=id;} };
}

function spine({loft,tag,oval,cord}) {
  const coat = b => b < -.74 ? ivory : b<-.63 ? gold : b<-.18 ? scale : red;
  tag(BODY);
  loft(coat, [
    [0,.30,-1.38,.18,.16],[0,.29,-1.22,.29,.30],[0,.15,-.90,.33,.35],
    [0,.025,-.62,.43,.41],[0,-.015,-.34,.48,.43],[0,-.04,.05,.4,.38],
    [0,-.05,.52,.36,.35],[0,-.05,.79,.32,.31],[0,-.03,1.01,.215,.21]
  ],20);
  for(const s of [-1,1]) {
    // Interlocking cheek and shoulder scales.
    for(let i=0;i<5;i++) {
      const y=.31-i*.07, x=s*(.22+i*.046), z=-1.35+i*.22;
      loft(i%2===0?red:scale,[
        [x*.63,y,z,.04],[x,y,z+.16,.115,.13],
        [x*1.13,y+.04,z+.34,.085,.10,flame],[x*1.28,y+.09,z+.49,0]
      ],7);
    }
    // Tucked legs, with toes pointing backwards in the slipstream.
    for(let i=0;i<2;i++) {
      const u=i ? .49 : -.78, f=i ? .96 : .82;
      const leg=(x,y,z,w,h,c)=>[s*x*f,y*f,u+z*f,w*f,h*f,c];
      loft(red,[
        leg(.25,0,-.04,.14,.14),leg(.385,-.148,.18,.151,.175),
        leg(.45,-.225,.36,.11,.115,scale),leg(.423,-.241,.64,.080,.085,scale),
        leg(.418,-.255,.69,.097,.10,gold),leg(.411,-.256,.74,.1,.102,gold),
        leg(.364,-.266,.88,.124,.102,leather),leg(.35,-.24,.92,0,0)
      ],9);
      loft(flame,[leg(.43,-.115,.24,.08,.07),leg(.506,-.129,.414,.064,.061,gold),
        leg(.584,-.129,.586,0,0,ivory)],7);
      for(const dx of [-.073,0,.073]) {
        loft(ivory,[leg(.38+dx,-.25,.84,.047,.063),leg(.36+dx,-.261,.955,.043,.055),
          leg(.339+dx*1.22,-.192,1.09-Math.abs(dx),0,0,white)],6);
      }
    }
    // Fine traces run all the way from the bridle to the pilot's gloves.
    cord(leather,.022,[[s*.29,.29,-1.49],[s*.38,.28,-1.26],[s*.36,.31,-.91],[s*.24,.59,-.58]]);
    cord(gold,.008,[[s*.295,.31,-1.49],[s*.396,.30,-1.26],[s*.37,.33,-.91],[s*.25,.61,-.58]]);
  }
  // Harness; dark bands separate the rider from the red of the wings.
  for(const z of [-.32,.30]) {
    const r=z>0?.40:.49;
    loft(leather,[[0,-.015,z-.087,r,r*.90],[0,-.015,z-.07,r+.014,r*.94,gold],
      [0,-.015,z-.051,r+.014,r*.94,leather],[0,-.015,z+.048,r+.01,r*.94],
      [0,-.015,z+.065,r+.014,r*.94,gold],[0,-.015,z+.08,r*.94,r*.88]],16);
  }
  oval(shade,0,.305,0,.38,.127,.5);
  oval(leather,0,.36,.25,.337,.16,.18);
  oval(gold,0,.36,.392,.118,.098,.034);
  oval(teal,0,.36,.413,.074,.068,.027);

  tag(TAIL);
  const curve = [[.58,-.06,.32],[.85,-.054,.31],[1.10,-.024,.257],[1.32,.016,.2],
    [1.57,.04,.165],[1.83,.037,.128],[2.08,0,.095],[2.28,-.047,.061],[2.53,-.055,0]];
  loft(coat,curve.map(([z,y,w])=>[0,y,z,w,w*.94]),14);
  curve.slice(1,-1).forEach(([z,y,w],i)=>{
    const h=y+w*.85;
    loft(i%3===0?ivory:flame,[[0,h-.04,z-.16,w*.26,.05],[0,h+.075,z+.01,w*.3,.094],
      [0,h+.14,z+.19,w*.17,.055],[0,h+.22,z+.28,0,0,i%3===0?white:gold]],7);
    for(const s of [-1,1]) {
      loft(i%2===0?gold:scale,[[0,h+.012,z+.01,.01],[s*w*.38,h,z+.055,w*.15,w*.06],
        [s*w*.70,y+w*.55,z+.136,0]],5);
    }
  });
  for(const s of [-1,1]) {
    loft(red,[[0,0,2.04,.035,.035],[s*.105,-.04,2.27,.12,.052],
      [s*.265,.04,2.58,.131,.04],[s*.357,.118,2.75,.085,.02,gold],[s*.54,.20,2.9,0,0,ivory]],9);
  }
  loft(flame,[[0,0,2.05,.045,.055],[0,.015,2.45,.145,.075],[0,.12,2.71,.155,.062,gold],
    [0,.19,2.84,.073,.045,ivory],[0,.32,3.1,0]],9);
}

function mask({loft,tag,oval,cord}) {
  tag(HEAD);
  const face = b=>b<-.35 ? ivory : b<-.10 ? shell : red;
  // Broad brow narrows into a swept snout with a separate cream jaw.
  loft(face,[
    [0,.215,-2.44,0],[0,.265,-2.40,.143,.108],[0,.265,-2.29,.21,.145],
    [0,.255,-2.11,.21,.143],[0,.304,-1.92,.27,.224],[0,.374,-1.735,.369,.304],
    [0,.395,-1.54,.398,.331],[0,.353,-1.33,.362,.303],[0,.296,-1.12,.205,.22]
  ],18);
  loft(ivory,[[0,.16,-2.41,0],[0,.166,-2.366,.145,.052],[0,.14,-2.22,.198,.095],
    [0,.147,-1.92,.25,.127],[0,.17,-1.58,.315,.158],[0,.16,-1.39,0]],12);
  for(const s of [-1,1]) {
    cord(ink,.018,[[0,.197,-2.425],[s*.159,.198,-2.377],[s*.203,.19,-2.29],[s*.212,.18,-2.1],
      [s*.25,.198,-1.916],[s*.305,.249,-1.815,.25]]);
    oval(ink,s*.104,.356,-2.349,.042,.021,.025,[s*.33,.73,-.6]);
    loft(white,[[s*.221,.21,-2.09,.036],[s*.219,.126,-2.12,0]],6,back);
    // Lions' mane streaming past the cheek. The colour change at the root
    // reads as flame even on the far side of the face.
    for(let i=0;i<5;i++) {
      const y=.485-i*.088, f=.29-.154*i;
      loft(i%2===0?ivory:flame,[
        [s*.234,y,-1.79,.056,.04],[s*.345,y,-1.55,.103,.13],
        [s*.49,y+f*.35,-1.375,.106,.134,i%2===0?white:red],
        [s*.617,y+f*.67,-1.195,.072,.089,i%2===0?ivory:scale],
        [s*(.76-i*.027),y+f,-.958,0]
      ],7);
    }
    // The forked horn has a fluted gold base and porcelain tips.
    loft(gold,[[s*.22,.514,-1.56,.126,.128],[s*.277,.684,-1.46,.119,.111],
      [s*.322,.743,-1.38,.115,.10,brass],[s*.363,.793,-1.292,.108,.083,gold],
      [s*.435,.872,-1.148,.081,.083,shell],[s*.494,.981,-1.01,.061,.052,ivory],
      [s*.525,1.13,-.89,.029,.028,white],[s*.513,1.255,-.812,0]],9);
    loft(ivory,[[s*.404,.84,-1.21,.072],[s*.546,.906,-1.204,.049],[s*.705,1.08,-1.103,0]],7);
    loft(scale,[[s*.315,.52,-1.55,.069,.083],[s*.55,.6,-1.45,.13,.124],[s*.846,.804,-1.35,0]],8);
    loft(flame,[[s*.397,.494,-1.605,.061,.05],[s*.546,.553,-1.531,.079,.09],[s*.795,.76,-1.413,0]],8);
    // Eye rims, transparent-looking iris, split pupil and two catchlights.
    tag(EYE);
    const n=[s*.738,.074,-.668];
    const eye=(c,sx,sy,d,u=0,v=0)=>oval(c,s*(.273+d*.738-u*.67),.411+v,-1.869-d*.668-u*.738,sx,sy,.025,n,sx>.065 ? 12 : 8);
    eye(ink,.156,.131,0);
    eye(white,.132,.102,.018);
    eye(0x0b515e,.094,.105,.036,.028);
    eye(teal,.082,.089,.046,.028,-.01);
    eye(0x172338,.042,.081,.057,.037);
    eye(aqua,.023,.022,.064,.005,-.056);
    eye(white,.033,.034,.075,.066,.039);
    eye(white,.014,.014,.08,.018,.052);
    tag(HEAD);
    loft(0xffdb99,[[s*.149,.441,-2.022,.02],[s*.247,.548,-1.891,.056,.05],
      [s*.353,.6,-1.78,.067,.072,ivory],[s*.481,.652,-1.56,0]],7);
    // Luminous cheek scales and whisker root.
    for(let k=0;k<3;k++) oval(gold,s*(.287+.035*k),.29-.018*k,-1.865+.067*k,.033,.022,.017,n,6);
    tag(BARB);
    loft(aqua,[[s*.185,.251,-2.283,.018],[s*.27,.256,-2.31,.024],
      [s*.36,.278,-2.345,.024],[s*.476,.334,-2.336,.024],
      [s*.589,.399,-2.301,.024],[s*.691,.425,-2.231,.024],
      [s*.761,.41,-2.12,.023],[s*.814,.371,-1.981,.022],
      [s*.844,.31,-1.861,.02],[s*.867,.244,-1.748,.018],
      [s*.89,.188,-1.62,.017],[s*.928,.129,-1.475,.016],
      [s*.966,.079,-1.352,.015],[s*1.03,.044,-1.238,.014],
      [s*1.09,.038,-1.149,.011],[s*1.174,.067,-1.079,.009],
      [s*1.245,.144,-1.016,0]],6);
    tag(HEAD);
  }
  // Central flame and enamel forehead mark.
  for(let i=0;i<4;i++) {
    const z=-1.79+i*.189, y=.557-(i-1.3)**2*.07;
    loft(i%2===0?red:flame,[[0,y,z,.117],[0,y+.17,z+.047,.133,.149],
      [0,y+.316,z+.236,.074,.089],[0,y+.44,z+.448,0,0,gold]],9);
  }
  const n=[0,.776,-.631];
  oval(gold,0,.58,-1.866,.122,.16,.063,n,6);
  oval(teal,0,.628,-1.9,.089,.111,.032,n,6);
  oval(aqua,-.016,.655,-1.911,.035,.061,.026,n,6);
}

const tip=[3.50,.598,.217];

// Three overlapping fans. Outer primaries catch the wind a little later
// than the arm, and the folded wing sweeps back alongside the saddle.
function wings({loft,oval,cord,tag}) {
  tag(WING);
  for(const s of [-1,1]) {
    const pin=(x,y,z,r,h,c)=>[s*x,y,z,r,h,c];
    const fan=[
      [1.53,.33,-.594,3.38,.67,-.259,.188],
      [1.52,.30,-.505,...tip,.224],
      [1.496,.27,-.426,3.399,.465,.674,.235],
      [1.445,.254,-.346,3.19,.311,1.042,.242],
      [1.377,.23,-.257,2.915,.147,1.37,.243],
      [1.25,.219,-.212,2.535,.062,1.576,.222],
      [1.11,.198,-.21,2.149,-.014,1.673,.219],
      [.963,.175,-.195,1.804,-.022,1.686,.214],
      [.808,.144,-.17,1.486,-.027,1.604,.199],
      [.692,.112,-.168,1.196,-.054,1.493,.177],
      [.555,.081,-.139,.917,-.084,1.358,.155],
      [.432,.062,-.137,.674,-.097,1.14,.14]
    ];
    for(const [i,[x,y,z,X,Y,Z,w]] of fan.entries()) {
      const point=(a,r,h,c,lift=0)=>{
        const sway=a*(1-a);
        return pin(x+(X-x)*a+.523*sway,y+(Y-y)*a-.118*sway+lift,
          z+(Z-z)*a-.53*sway,r*w,h,c);
      };
      const base=i<3?red:scale;
      const tip=i===0 || i===5 || i===9 ? gold:ivory;
      loft(base,[
        point(0,.24,.051),point(.28,.95,.086),point(.53,1,.083,red),
        point(.605,.964,.07,red),point(.642,.90,.064,ivory),
        point(.715,.799,.06,tip),point(.732,.757,.058,base),
        point(.835,.586,.048,red),point(.937,.303,.029,flame),point(1,0,0,tip)
      ],10);
      // A thin light-catching ridge follows the sweep of each long feather.
      loft(i%2===0?gold:flame,[point(.71,0,0,flame,.058),point(.762,.05,.014,ivory,.052),
        point(.895,.031,.007,tip,.036),point(.988,0,0,tip,.006)],5);

      // Ivory secondaries overlap the dark primary roots on both faces.
      for(const d of [-1,1]) {
        const p=(a,r,h,c)=>point(a,r,h,c,.106*d);
        loft(ivory,[p(.014,.56,.05),p(.17,1.16,.076),p(.31,.994,.063,white),
          p(.416,.775,.045,ivory),p(.53,0,0,shell)],8);
        loft(gold,[p(.02,.87,.082),p(.136,1.12,.097),p(.242,.94,.092,flame),
          p(.334,.58,.068,red),p(.409,0,0,scale)],8);
      }
    }
    // Padded overlapping shoulder plates and forward spar.
    loft(red,[
      pin(.215,.053,-.39,.273,.215),pin(.565,.151,-.482,.312,.245),
      pin(.85,.24,-.528,.374,.221),pin(1.068,.32,-.641,.335,.196),
      pin(1.377,.384,-.759,.236,.172),pin(1.663,.416,-.816,.144,.133),
      pin(1.957,.476,-.837,.12,.104),pin(2.33,.512,-.768,.105,.085,flame),
      pin(2.67,.55,-.657,.073,.061,gold),pin(2.99,.601,-.504,.032,.035,ivory),
      pin(3.36,.65,-.272,0,0)
    ],12);
    cord(gold,.026,[[s*.42,.112,-.664],[s*.67,.245,-.786],[s*.965,.337,-.943],
      [s*1.277,.39,-.99],[s*1.56,.432,-.98],[s*1.99,.505,-.946],
      [s*2.28,.546,-.87],[s*2.7,.58,-.711,.5]]);
    for(let i=0;i<5;i++) {
      const x=.30+i*.235,y=.228+i*.065,z=-.574-i*.058;
      loft(i===3?flame:red,[
        pin(x,y,z,.075,.058),pin(x+.118,y+.027,z+.25,.221,.086),
        pin(x+.192,y+.028,z+.531,.208,.088,red),pin(x+.245,y-.003,z+.691,.142,.061,scale),
        pin(x+.41,y-.048,z+.926,0,0,scale)
      ],8);
    }
    // Enameled 'eye' on the wrist and a swept thumb claw.
    const n=[-s*.227,.97,.082];
    oval(gold,s*1.408,.556,-.66,.182,.253,.042,n,9);
    oval(teal,s*1.407,.589,-.658,.132,.199,.036,n,9);
    oval(aqua,s*1.397,.615,-.671,.086,.141,.022,n,7);
    loft(ivory,[pin(1.31,.406,-.766,.08,.089),pin(1.449,.516,-.912,.097,.107),
      pin(1.523,.59,-1.07,.057,.062),pin(1.499,.637,-1.244,0,0)],9);
  }
}

function pilot({loft,oval,cord,tag}) {
  const skinTone=0xffe1bc, blush=0xffa073, coat=0x8f422c, sleeve=0xffedcc, scarf=0x0cdbc3;
  const blonde=0xffd892, peach=0xdc7c55, vanilla=0xfff1bf;
  tag(PILOT);
  for (const s of [-1,1]) {
    const x=s*.355;
    // Breeches, flight boots and stirrups.
    loft(shade,[[s*.081,.449,.087,.121,.12],[s*.238,.392,-.045,.136,.12],
      [s*.336,.251,-.212,.109,.112],[s*.38,.171,-.232,.091,.089],
      [s*.409,.043,-.082,.063,.06],[s*.423,-.141,.113,.062,.062]],10);
    loft(leather,[[s*.399,.138,-.161,.091,.083,gold],[s*.411,.092,-.125,.094,.088],
      [s*.43,.013,-.044,.085,.089],[s*.444,-.146,.026,.071,.063],
      [s*.447,-.178,-.016,.072,.074],[s*.447,-.199,-.159,.072,.056],
      [s*.447,-.217,-.233,0,0]],9,back);
    cord(gold,.015,[[s*.34,.307,.116],[s*.468,-.14,.068],[s*.469,-.234,-.015],[x,-.233,-.036]]);
  }
  loft(coat,[[0,.417,.061,.129,.14],[0,.477,.037,.231,.147],[0,.542,.008,.233,.172],
    [0,.577,-.018,.222,.171,leather],[0,.608,-.039,.205,.166,leather],[0,.651,-.068,.194,.155],
    [0,.769,-.133,.229,.163,sleeve],[0,.849,-.185,.232,.137,sleeve],[0,.912,-.192,.152,.11]],14,back);
  oval(skinTone,0,.916,-.201,.087,.133,.089);
  // Small brass sun between the shoulder blades.
  oval(gold,0,.756,.04,.094,.095,.025,[0,.44,.896]);
  oval(white,0,.763,.063,.057,.058,.018,[0,.44,.896]);
  for (const s of [-1,1]) {
    loft(sleeve,[[s*.153,.809,-.19,.069],[s*.215,.802,-.205,.111],
      [s*.291,.711,-.26,.082],[s*.299,.635,-.369,.088, .086,coat],
      [s*.262,.612,-.496,.061,.071,sleeve],[s*.251,.601,-.521,.062,.065,ivory]],9);
    oval(leather,s*.247,.591,-.571,.079,.075,.099);
    oval(gold,s*.244,.596,-.659,.034,.032,.032);
    cord(ivory,.014,[[s*.163,.851,-.147],[s*.135,.715,.021],[s*.109,.606,.136]]);
    for(let j=0;j<3;j++) {
      const y=.791-j*.034, z=.015+j*.022;
      loft(white,[[s*.068,y-.024,z,.014],[s*.126,y,z,.022,.016],
        [s*(.196-.009*j),y+.033,z-.033,0]],6,back);
    }
  }

  // Chin, cheeks and forehead; the expression stays visible in three-quarter view.
  loft(skinTone,[[0,.919,-.309,.055,.053],[0,.953,-.309,.149,.137],
    [0,1.032,-.284,.226,.2],[0,1.142,-.254,.24,.216],
    [0,1.266,-.251,.218,.191],[0,1.33,-.21,.164,.125]],15,back);
  oval(blonde,0,1.233,-.17,.294,.253,.298,back,14);
  // A stray little forelock gets caught behind the brass frames.
  loft(blonde,[[0,1.445,-.153,.036],[-.039,1.512,-.051,.026],
    [-.066,1.515,.042,.019, .023,vanilla],[-.12,1.481,.125,0]],7);
  cord(0xa23b48,.008,[[-.034,1.001,-.480],[0,.989,-.481],[.034,1.001,-.48]],5);
  for(const s of [-1,1]) {
    const n=[s*.393,-.035,-.916];
    const face=(c,w,h,x,y,z)=>oval(c,s*x,y,z,w,h,.012,n,9);
    face(blush,.029,.012,.15,1.031,-.427);
    cord(0xae6240,.009,[[s*.044,1.169,-.47,.4],[s*.084,1.183,-.461],[s*.137,1.178,-.438,.15]],5);
    tag(LID);
    face(ink,.057,.066,.096,1.094,-.459);
    face(white,.057,.054,.095,1.087,-.469);
    face(ink,.038,.056,.091,1.093,-.479);
    face(0xbf7039,.029,.024,.091,1.072,-.485);
    face(white,.016,.017,.078,1.114,-.493);
    face(white,.008,.008,.102,1.099,-.494);
    cord(ink,.011,[[s*.088,1.149,-.471],[s*.127,1.138,-.459],[s*.164,1.14,-.432,0]],5);
    tag(PILOT);
    oval(peach,s*.24,1.066,-.193,.077,.139,.119);
    // Goggles rest over her bangs, with a wide elastic band.
    cord(leather,.033,[[s*.073,1.323,-.456],[s*.232,1.285,-.367],[s*.274,1.23,-.232],
      [s*.283,1.231,-.11],[s*.196,1.242,.029],[0,1.222,.104]]);
    for (const [r,d,c] of [[.112,0,leather],[.101,.015,gold],[.089,.032,0x15517b],[.067,.037,teal]]) {
      oval(c,s*(.119+d*.3),1.306+d*.44,-.431-d*.89,r,r,.028,[s*.304,.419,-.856],11);
    }
    oval(white,s*.112,1.354,-.477,.038,.013,.012,[s*.304,.419,-.856]);
    oval(leather,s*.269,1.121,-.216,.102,.111,.056,[s,0,0]);
    oval(gold,s*.318,1.121,-.216,.082,.089,.029,[s,0,0]);
    oval(teal,s*.336,1.121,-.216,.058,.069,.025,[s,0,0]);
    // Lacquered dragon-horn combs with a jade bead and a forked tassel.
    loft(red,[[s*.234,1.214,-.124,.054],[s*.287,1.287,-.093,.061],
      [s*.343,1.368,-.052,.042],[s*.365,1.453,.008,.021, .023,flame],
      [s*.359,1.502,.029,0,0,gold]],8);
    cord(gold,.018,[[s*.267,1.29,-.096],[s*.308,1.221,-.043],[s*.316,1.167,-.041]]);
    oval(teal,s*.316,1.143,-.036,.034,.045,.036);
    tag(HAIR);
    for(const k of [-1,1]) loft(red,[
      [s*.317,1.113,-.027,.01],[s*(.334+.007*k),1.042,.029,.016],
      [s*(.348+.014*k),1.012,.13,.018],[s*(.35+.018*k),.996,.283,0,0,gold]],5);
    tag(PILOT);
    // Cheek curls, with a tapered fork framing her face.
    for(let i=0;i<2;i++) {
      const f=i*.081;
      loft(blonde,[[s*(.07+f),1.369,-.355,.077,.086],
        [s*(.121+f),1.266,-.413+f,.079,.086,vanilla],
        [s*(.17+f),1.166,-.382+f,.067,.068],
        [s*(.213+f),1.051,-.309+f,.048,.041],
        [s*(.214+f),.995,-.135+f,.019,.024,peach],
        [s*(.19+f),.996,-.027+f,0]],8,back);
    }
  }
  // A tied ponytail. Three curves lift into the air then stream down the
  // centreline. They follow the same wind and banking as the side locks.
  oval(red,0,1.413,.026,.141,.108,.11);
  oval(gold,0,1.464,.086,.12,.091,.066);
  tag(HAIR);
  for (const s of [-1,0,1]) {
    loft(blonde, [[0,1.45,.08,.063],[s*.064,1.54,.175,.082,.105,vanilla],
      [s*.097,1.53,.36,.094,.088,blonde],[s*.092,1.42,.516,.081,.069],
      [s*.092,1.32+.04*s,.663,.05,.044,0xffb25e],[s*.106,1.343+.03*s,.743,.032],
      [s*.131,1.407+.04*s,.83,0,0,vanilla]],8,back);
  }
  tag(PILOT);
  // Flight scarf and a split tail. Broad ribbons let the race be read
  // from the following camera, even with the wings fully folded.
  oval(0x361455,0,.907,-.183,.243,.099,.199);
  oval(sleeve,0,.921,-.189,.246,.093,.197);
  oval(scarf,0,.897,-.070,.196,.046,.127);
  for (const s of [-1,1]) {
    tag(SCARF);
    const q=s<0 ? .19 : 0;
    loft(s<0 ? teal : scarf, [
      [s*.096,.884,-.105,.093,.036],[s*.222,.872,.104,.096,.039],
      [s*.26,.844,.205,.09,.034],[s*.29,.821,.322,.086,.032],
      [s*.31,.833,.47-q*.26,.09,.028],[s*.338,.862,.626-q*.48,.099,.023],
      [s*.359,.847,.768-q*.81,.093,.02],[s*.387,.811,.895-q,.084,.017],
      [s*.401,.782,.968-q,.082,.016],[s*.42,.762,1.046-q,.078,.015,ivory],
      [s*.433,.715,1.101-q,.077,.014],[s*.53,.729,1.26-q,0]],7);
    tag(HAIR);
    // Raked locks of hair. Airflow lifts the lower end of each lock.
    for(let i=0;i<3;i++) {
      const f=i*.081, d=i*.046;
      loft(i===1?vanilla:blonde,[
        [s*(.095+f*.5),1.37,-.213,.044,.041],
        [s*(.09+f),1.314-d*.4,-.034-d,.095,.091],
        [s*(.08+f),1.183,.067-d,.113,.096],
        [s*(.073+f),1.106,.254-d*.36,.105,.081],
        [s*(.067+f*1.08),1.117-d,.4+d*1.57,.09,.066,blonde],
        [s*(.091+f*1.26),1.06-d,.523+d*1.64,.058,.04,0xffb95c],
        [s*(.119+f*1.24),1.067-d,.583+d*1.72,.037,.03,peach],
        [s*(.129+f*1.48),1.119-d,.682+d*1.76,0,0,vanilla]
      ],8,back);
    }
  }
}

// A single skin in model space. Deforming on the GPU keeps the long fins,
// individual wing feathers and curls flexible without per-frame uploads.
const vertex = `
  attribute float part;
  attribute float stroke;
  uniform vec4 flight; // seconds, wing angle, tuck, wind
  uniform vec4 bend;   // bank, pitch, movement, blink
  uniform float beat;
  uniform float outline;
  varying vec3 dye;
  varying vec3 litNormal;
  varying vec3 viewDir;

  mat2 rotate2(float angle) {
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c);
  }

  void main() {
    vec3 p=position;
    vec3 n=normal;
    float t=flight.x;
    float flap=flight.y;
    float tuck=flight.z;
    float rush=flight.w;
    float bank=bend.x;
    float climb=bend.y;
    float motion=bend.z;
    float s=sign(p.x);
    if(part==1.0) {
      // The pelvis leads and the tail follows with a travelling wave.
      float d=max(0.,p.z-.73);
      float wave=t*4.8-d*2.18;
      float swing=motion*.145*sin(wave)+bank*.205;
      p.x+=swing*d;
      p.y+=d*(.087*cos(wave*.77)*motion+climb*.16);
      n.zx=rotate2(swing)*n.zx;
    } else if(part>=2.0 && part<=4.0) {
      if(part==3.0) p.y=.411+(p.y-.411)*bend.w;
      if(part==4.0) {
        float curve=pow(max(0.,p.z+2.15),2.);
        p.x+=s*curve*(.083*sin(8.*t-p.z*6.)*motion-.28*tuck);
        p.y+=.097*curve*cos(9.*t-p.z*6.)*motion;
      }
      float nod=sin(2.7*t)*.045*motion-.105*tuck+climb*.2;
      float aim=bank*.31;
      p-=vec3(0.,.19,-1.1);
      p.yz=rotate2(nod)*p.yz;
      p.zx=rotate2(aim)*p.zx;
      n.yz=rotate2(nod)*n.yz;
      n.zx=rotate2(aim)*n.zx;
      p+=vec3(0.,.19,-1.1);
    } else if(part==5.0) {
      float span=max(0.,abs(p.x)-.29);
      float wrist=smoothstep(1.2,2.8,span);
      float lengthwise=smoothstep(-.46,1.75,p.z);
      float lag=sin(beat-.54-wrist*.44)*(.125*wrist+.052*lengthwise)*motion;
      float angle=s*(flap+lag+.09*bank*s)*(1.-tuck);
      vec2 fold=vec2(.29*s,.08);
      vec3 resting=p;
      p.xy=rotate2(angle)*(p.xy-fold)+fold;
      n.xy=rotate2(angle)*n.xy;
      // Fold into the slipstream. Offset the primaries in height so
      // that the overlapping fans retain their thickness edge-on.
      vec3 swept=vec3(s*(.27+span*.17+smoothstep(0.,.9,span)*.13-resting.z*.23),
        resting.y*.65+.12-span*.066-resting.z*.12,
        resting.z*.34+span*.90-.085);
      p=mix(p,swept,tuck);
      n.xz=rotate2(s*tuck*1.24)*n.xz;
      p.y+=lengthwise*(.065+.041*rush)*motion*sin(t*11.8-p.z*3.4-span*3.);
    } else if(part>=6.0) {
      if(part==9.0) p.y=1.09+(p.y-1.09)*bend.w;
      if(part==7.0 || part==8.0) {
        float d=max(0.,p.z);
        float stream=part==7.0 ? .076 : .142;
        p.x+=d*(stream*sin(t*9.7-d*6.)*motion+bank*.14);
        p.y+=d*(stream*cos(t*11.-d*7.+s*.5)*motion+rush*.14);
      }
      float f=smoothstep(.45,.82,p.y);
      float angle=f*(-.155*tuck-.12*rush+.021*sin(t*4.)*motion);
      p.yz=rotate2(angle)*(p.yz-vec2(.5,0.))+vec2(.5,0.);
      n.yz=rotate2(angle)*n.yz;
      float lean=f*bank*.21;
      p.xy=rotate2(lean)*(p.xy-vec2(0.,.49))+vec2(0.,.49);
      n.xy=rotate2(lean)*n.xy;
    }
    vec4 mv=modelViewMatrix*vec4(p+outline*n*stroke,1.);
    litNormal=normalMatrix*n;
    viewDir=-mv.xyz;
    dye=color;
    gl_Position=projectionMatrix*mv;
  }
`;

// Flat sun, cool reflected light and a fine peach edge. Keep a steady
// key direction in camera space so the pilot reads against every biome.
const fragment = `
  varying vec3 dye;
  varying vec3 litNormal;
  varying vec3 viewDir;
  uniform float outline;
  uniform float hurt;
  void main(){
    vec3 n=normalize(litNormal);
    float d=dot(n,normalize(vec3(-.54,.86,.26)));
    float key=smoothstep(-.11,-.025,d);
    float glint=smoothstep(.7,.93,d);
    vec3 shade=mix(vec3(.61,.49,.635),vec3(1.,.98,.98),key);
    vec3 c=dye*(shade+glint*.15)+glint*.029;
    float rim=1.-abs(dot(n,normalize(viewDir)));
    c+=smoothstep(.72,1.,rim)*(.058+.15*key)*vec3(1.,.82,.53);
    if(outline>0.) c=vec3(.032,.008,.036);
    gl_FragColor=vec4(mix(c,vec3(1.,.58,.18),.56*hurt),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Mother and hatchlings share the same ink and pigment passes.
export function paintDragon(name,geometry,vertexShader,uniforms,width) {
  const root=new THREE.Group();
  root.name=name;
  for(const outline of [width,0]) {
    const material=new THREE.ShaderMaterial({
      vertexShader,fragmentShader:fragment,vertexColors:true,toneMapped:false,
      uniforms:{hurt:{value:0},...uniforms,outline:{value:outline}},
      side:outline?THREE.BackSide:THREE.FrontSide
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = outline ? 'Ink silhouette' : 'Pigment';
    root.add(mesh);
  }
  return root;
}

export function createDragon() {
  const data=createDragonMesh();
  spine(data);
  mask(data);
  wings(data);
  pilot(data);
  const flight={value:new THREE.Vector4()};
  const bend={value:new THREE.Vector4()};
  const beat={value:0};
  const hurt={value:0};
  const root=paintDragon('Saffron and AGI-1',data.bake(),vertex,{flight,bend,beat,hurt},.012);

  function animate(t,{bank=0,pitch=0,dive=0,boost=0,hurt:damage=0,idle=false,reduced=false}={}) {
    const movement=reduced ? .16 : 1;
    const wave=t*Math.PI*(idle?2:3);
    const stroke=.035+movement*(.24*Math.cos(wave)-.036*Math.sin(wave*2));
    const blink=reduced ? 1 : 1-.90*Math.max(0,1-Math.abs(t%4.63-4.47)*13);
    beat.value=wave;
    flight.value.set(t,stroke,dive,boost);
    bend.value.set(bank,pitch,movement,blink);
    hurt.value=damage;
  }
  // Mirror the shader at a single point for the vapour trails. Reusing the
  // destination keeps this allocation-free and includes the rider's roll.
  function wingtip(side,target) {
    const {x:t,y:flap,z:tuck,w:rush}=flight.value;
    const {x:bank,z:motion}=bend.value;
    const span=tip[0]-.29, height=tip[1]-.08;
    const l=THREE.MathUtils.smoothstep(tip[2],-.46,1.75);
    const lag=Math.sin(beat.value-.98)*(.125+.052*l)*motion;
    const angle=(flap+lag+.09*bank*side)*(1-tuck);
    const c=Math.cos(angle), s=Math.sin(angle);
    const x=THREE.MathUtils.lerp(.29+span*c-height*s,.40+span*.17-tip[2]*.23,tuck);
    const y=THREE.MathUtils.lerp(.08+span*s+height*c,tip[1]*.65+.12-span*.066-tip[2]*.12,tuck);
    const z=THREE.MathUtils.lerp(tip[2],tip[2]*.34+span*.90-.085,tuck);
    const wind=l*(.065+.041*rush)*motion*Math.sin(t*11.8-z*3.4-span*3);
    return root.localToWorld(target.set(side*x,y+wind,z));
  }
  animate(0);
  return {root,animate,wingtip};
}
