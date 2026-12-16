// Use the same artwork as the playfield for each new edition. Classic keeps
// its two painted canvases. Both mount once, with motion handled by CSS.
import { rng, shade, mix, TAU } from './fx.js';
import { cast } from './cast.js';
import { backdrop } from './backdrop.js';
import { REWORK } from './env.js';

const ink = '#171334', paper = '#fff7da', yellow = '#ffd04d', red = '#ff506f';
const mint = '#51f6d3', blue = '#48adff', violet = '#9165ff', pink = '#ff67c4';

// Sky, rim light, sun, scenery. Keep the ink constant across materials.
export const PAINTS = {
  mergeagi: ['#231044', '#af50f6', mint, 'orbit'],
  blockchain: ['#161649', '#375ddd', yellow, 'grid'],
  heartbeat: ['#271043', '#bb3499', pink, 'city'],
  scamslayer: ['#331630', '#e1434b', yellow, 'rays'],
  lastmodel: ['#201443', '#7f3ce6', mint, 'grid'],
  singularity: ['#090921', '#6337c0', '#ffbc65', 'orbit'],
  jailbreak: ['#131330', '#cd2783', mint, 'grid'],
  stacked: ['#142c54', '#23acb7', '#ffc17a', 'city'],
  jaywalk: ['#122637', '#168d84', yellow, 'city'],
  robotaxi: ['#21144a', '#9e38ae', '#ff805c', 'city'],
  realorai: ['#271c49', '#8f50cc', mint, 'rays'],
  notarobot: ['#132847', '#2664cf', mint, 'grid'],
  alignment: ['#1e1841', '#8055c3', '#ffae94', 'orbit'],
  gradient: ['#092d40', '#187bab', '#ffb56f', 'peaks'],
  epochs: ['#151238', '#5144c4', '#92aeff', 'orbit'],
  synapse: ['#092235', '#085d89', mint, 'orbit'],
  overclock: ['#210d36', '#8d278c', '#ff923e', 'grid'],
  beattheagi: ['#201142', '#6133a4', '#fda15c', 'rays'],
  hallucination: ['#2f1946', '#bb4986', '#ffd9a7', 'city'],
  guardrails: ['#082335', '#127a8d', mint, 'grid'],
  bubblesort: ['#25124e', '#bd3583', '#98dcff', 'orbit'],
  airgap: ['#0e1932', '#176aa0', '#55f9e0', 'grid'],
  cookies: ['#381932', '#ca5746', '#ffcb69', 'rays'],
  packetloss: ['#18102e', '#4730ba', pink, 'city'],
  autocomplete: ['#20123f', '#8d3ea1', yellow, 'rays'],
  overthinking: ['#0d1137', '#4949a5', '#ffc677', 'peaks'],
  growthstock: ['#122d3c', '#168c7d', '#ffcb6c', 'peaks'],
  goinglive: ['#2f123a', '#b83892', pink, 'city'],
  finalanswer: ['#1b0d3e', '#7a33e3', yellow, 'rays'],
  contextwindow: ['#0a2636', '#107373', mint, 'grid'],
  toomanytabs: ['#251441', '#af44a2', pink, 'rays'],
  scalinglaws: ['#130f42', '#5245cd', '#ffa17d', 'city'],
  webscraper: ['#101832', '#2f70be', '#64e4fb', 'city'],
  hotfix: ['#260e37', '#ad2168', '#ff9656', 'grid'],
};

// Give the portraits a baseline at the bottom of the scene. Full figures
// instead get space for their feet, flight trails or a supporting cast.
const portraits = new Set([
  'alignment', 'autocomplete', 'beattheagi', 'blockchain', 'finalanswer',
  'goinglive', 'hallucination', 'hotfix', 'notarobot', 'realorai', 'robotaxi', 'stacked',
]);

function paintedTitle(panel, game) {
  const scene = backdrop('/images/games/scenes/' + game + '.webp');
  const actors = cast(game);
  const stage = document.createElement('div');
  stage.className = 'ak-scenery';
  const figure = document.createElement('canvas');
  figure.width = figure.height = 960;
  figure.className = portraits.has(game) ? 'ak-portrait' : 'ak-figure';
  panel.classList.add('has-scene');
  scene.image.alt = '';
  stage.append(scene.image, figure);
  panel.append(stage);
  actors.ready.then(ok => {
    if (!ok) return;
    const ctx = figure.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const actor = (frame, x, y, size, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      actors.draw(ctx, frame, 0, 0, size);
      ctx.restore();
    };
    switch (game) {
      case 'airgap':
        actor(4, 654, 308, 481, .21);
        actor(0, 360, 596, 613, -.18);
        break;
      case 'bubblesort':
        actor(3, 217, 684, 245, -.24);
        actor(3, 788, 696, 204, .34);
        actor(0, 495, 429, 667, .12);
        break;
      case 'overclock':
        actor(4, 248, 364, 432, -.25);
        actor(8, 674, 282, 440, .22);
        actor(0, 495, 635, 615);
        break;
      case 'packetloss':
        actor(4, 177, 362, 255, -.28);
        actor(6, 476, 240, 229, .1);
        actor(7, 713, 367, 186, .36);
        actor(0, 478, 548, 727, -.12);
        break;
      case 'synapse':
        actor(2, 193, 300, 238, -.25);
        actor(3, 685, 205, 235, .18);
        actor(0, 508, 563, 665, -.08);
        break;
      case 'scalinglaws':
        actor(4, 656, 322, 580, .17);
        actor(1, 419, 587, 749, -.11);
        break;
      case 'hotfix':
        actor(0, 480, 540, 945);
        actor(1, 180, 758, 318, -.27);
        actor(4, 787, 812, 282, .21);
        break;
      case 'jailbreak': actor(2, 488, 497, 746, -.22); break;
      case 'toomanytabs': actor(2, 462, 558, 837, -.12); break;
      case 'overthinking': actor(0, 494, 432, 645, -.17); break;
      case 'guardrails': actor(3, 493, 502, 888, -.16); break;
      case 'scamslayer': actor(2, 453, 530, 898, -.22); break;
      case 'webscraper': actor(1, 473, 506, 839, .16); break;
      case 'lastmodel': actor(11, 490, 483, 882); break;
      case 'growthstock': actor(1, 501, 496, 766, -.12); break;
      case 'epochs': actor(3, 475, 487, 850); break;
      case 'mergeagi':
        actor(1, 248, 228, 305, -.22);
        actor(2, 732, 246, 338, .26);
        actor(0, 480, 567, 644);
        actor(3, 184, 723, 284, -.24);
        actor(4, 764, 749, 287, .18);
        break;
      case 'heartbeat': actor(8, 460, 476, 932); break;
      case 'finalanswer':
        // Frame the three possible bluffs like the bulbs over the podium.
        for (const [frame, x, y] of [[3, 201, 306], [6, 480, 208], [9, 759, 306]]) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, 125, 0, TAU);
          ctx.strokeStyle = '#411348';
          ctx.lineWidth = 26;
          ctx.stroke();
          ctx.strokeStyle = '#ffcd68';
          ctx.lineWidth = 14;
          ctx.stroke();
          ctx.clip();
          ctx.fillStyle = '#471252';
          ctx.fill();
          actor(frame, x, y + 16, 253);
          ctx.restore();
        }
        actor(0, 480, 654, 731);
        break;
      case 'goinglive':
        actor(0, 494, 507, 960);
        actor(3, 188, 808, 380, -.18);
        break;
      case 'contextwindow': actor(0, 480, 462, 937, .42); break;
      default: actor(0, 480, portraits.has(game) ? 520 : 480, portraits.has(game) ? 1000 : 792);
    }
  });
  return panel;
}

export function illustratedTitle(game) {
  const palette = PAINTS[game];
  if (!palette) return null;
  const [sky, rim, sun, world] = palette;
  const panel = document.createElement('div');
  panel.className = 'ak-marquee';
  panel.setAttribute('aria-hidden', 'true');
  panel.style.setProperty('--sky', sky);
  panel.style.setProperty('--rim', rim);
  panel.style.setProperty('--sun', sun);
  // Comet Keeper supplies an animated, full-screen observatory of its own.
  if (REWORK) return game === 'singularity' ? null : paintedTitle(panel, game);
  const canvas = () => {
    const layer = document.createElement('canvas');
    layer.width = layer.height = 1080;
    const ctx = layer.getContext('2d');
    ctx.scale(1.8, 1.8);
    ctx.translate(300, 300);
    ctx.lineCap = ctx.lineJoin = 'round';
    panel.append(layer);
    return ctx;
  };
  let c = canvas();
  const { next: roll } = rng([...game].reduce((a,l) => 31*a + l.charCodeAt(0), 0));
  const draw = (fill, stroke, w) => {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = w; c.strokeStyle = stroke; c.stroke(); }
  };
  const dot = (x,y,r,color,stroke,w=6,h=r) => {
    c.beginPath(); c.ellipse(x,y,r,h,0,0,TAU); draw(color,stroke,w);
  };
  const rect = (x,y,w,h,r,color,stroke,sw=6) => {
    c.beginPath(); c.roundRect(x,y,w,h,r); draw(color,stroke,sw);
  };
  const line = (color,w,...points) => {
    c.beginPath();
    for (let i=0; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
    draw(null,color,w);
  };
  const poly = (color,...points) => { line(null,0,...points); c.closePath(); draw(color); };
  const turn = (x,y,a,f,scale=1) => {
    c.save(); c.translate(x,y); c.rotate(a); c.scale(scale,scale); f(); c.restore();
  };
  const gradient = (y,h,...colors) => {
    const g = c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v));
    return g;
  };
  const glow = (x,y,r,color) => {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,'transparent');
    dot(x,y,r,g);
  };
  const label = (text,x,y,size,color=ink) => {
    c.font = '900 '+size+'px "Arial Black",Arial,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
    c.fillText(text,x,y);
  };
  const gem = (x,y,r,color,n=4) => {
    const p = [];
    for (let i=0;i<2*n;i++) {
      const d = i%2 ? r*(n===4 ? .23 : .53) : r;
      p.push(x+Math.sin(i*Math.PI/n)*d,y-Math.cos(i*Math.PI/n)*d);
    }
    poly(color,...p);
  };

  // Light behind the silhouette. The skyline and the solar disc share a
  // circular vignette, so neither needs a hard crop when the phone rotates.
  glow(0,0,300,rim);
  dot(0,0,221,null,sun+'80',1.6);
  dot(0,0,209,null,paper+'50',1);
  c.save();
  dot(0,0,197,gradient(-197,390,shade(sun,.6),sun,rim));
  c.clip();
  if (world === 'grid') {
    rect(-200,-200,400,400,0,gradient(-200,400,rim,sky));
    for(let i=-9;i<=9;i++) {
      line(sun+'40',1,i*24,-200,i*24,200);
      line(sun+'40',1,-200,i*24,200,i*24);
    }
    dot(0,0,175,null,sun,3);
    dot(0,0,167,null,sun+'80',2);
    for(let i=0;i<48;i++) turn(0,0,TAU*i/48,()=>line(paper,2,0,-182,0,-188));
  } else if (world === 'rays') {
    for(let i=0;i<18;i++) turn(0,0,TAU*i/18,()=>poly('#ffffff42',0,0,-20,-205,17,-205));
    for(let y=-190;y<200;y+=11) for(let x=-190;x<200;x+=11) dot(x,y,Math.max(0,y/65),ink+'2a');
  } else if (world === 'orbit') {
    rect(-200,-200,400,400,0,gradient(-200,400,sky,rim,sky));
    for(let i=0;i<5;i++) turn(0,0,.25+i*.8,()=>dot(0,0,174,null,sun+'99',2,76));
    for(let i=0;i<240;i++) dot(roll()*400-200,roll()*400-200,roll()*1.7,paper);
  } else {
    for(let y=-42;y<160;y+=17) rect(-200,y,400,3+y/22,0,rim+'90');
    for(let i=0;i<3;i++) {
      const color = mix(rim,sky,.28+i*.32);
      for(let x=-210;x<220;) {
        const y = -70+roll()*93+i*65;
        if (world === 'city') {
          const w=20+roll()*22;
          rect(x,y,w,320,1,color);
          line(color,3,x+7,y,x+7,y-22);
          for(let j=4;j<w-5;j+=8) for(let b=8;b<120;b+=12) {
            if(roll()<.42) rect(x+j,y+b,4,6,0,sun+'a0');
          }
          x+=w;
        } else {
          poly(color,x-140,240,x,y,x+160,240);
          poly(shade(color,.12),x-65,y+(240-y)*65/140,x,y,x+5,y+94);
          x+=66;
        }
      }
    }
  }
  c.restore();
  for(let i=0;i<106;i++) {
    const t = roll()*TAU, r=190+roll()*101;
    dot(Math.cos(t)*r,Math.sin(t)*r,roll()*2.5,paper+'bb');
  }
  for(let i=0;i<8;i++) turn(0,0,TAU*(i+.35)/8,()=>{
    const y = -233-roll()*28;
    glow(0,y,32,sun+'96'); gem(0,y,9+roll()*13,paper);
  });
  // The foreground has its own depth, enamel edge and key light.
  c = canvas();
  const plate = (x,y,w,h,r,color,d=10) => {
    rect(x,y+d,w,h,r,shade(color,-.45),ink);
    rect(x,y,w,h,r,gradient(y,h,shade(color,.34),color,shade(color,-.09)),ink);
    line('#ffffff92',Math.min(4,h*.08),x+r,y+6,x+w-r,y+6);
  };
  const ball = (x,y,r,color) => {
    const g=c.createRadialGradient(x-r*.4,y-r*.5,0,x,y,r);
    g.addColorStop(0,shade(color,.65)); g.addColorStop(.48,color);
    g.addColorStop(.88,mix(color,ink,.42)); g.addColorStop(1,shade(color,.3));
    dot(x,y,r,g,ink,Math.min(7,r*.1));
    turn(x-r*.44,y-r*.58,-.58,()=>dot(0,0,r*.25,'#ffffffc9',null,0,r*.105));
    dot(x-r*.13,y-r*.73,r*.06,'#fffffff0');
  };
  const face = (x,y,k,smile=true) => turn(x,y,0,()=>{
    for(const s of [-1,1]) {
      dot(s*21,0,7,ink,null,0,14);
      dot(s*21-1,-6,2.5,paper);
      dot(s*36,13,8,'#fb427572',null,0,5);
    }
    if (smile) { c.beginPath(); c.arc(0,10,9,.3,Math.PI-.3); draw(null,ink,4); }
  },k);
  const heart = (x,y,k,color=red) => turn(x,y,-.1,()=>{
    c.beginPath(); c.moveTo(0,38);
    c.bezierCurveTo(-94,-24,-28,-62,0,-29);
    c.bezierCurveTo(28,-62,94,-24,0,38);
    draw(gradient(-45,83,shade(color,.4),color,shade(color,-.25)),ink,6);
    line('#ffffffbe',6,-32,-18,-26,-25,-18,-26);
  },k);
  const bot = (x,y,k,a,color=paper,angry=false) => turn(x,y,a,()=>{
    line(ink,11,0,-60,0,-97); ball(0,-95,14,color);
    for(const s of [-1,1]) plate(s*85-16,-20,32,50,13,color,5);
    plate(-86,-62,172,126,47,color);
    rect(-70,-38,140,84,34,gradient(-38,80,'#352952','#110c27'),ink,4);
    for(const s of [-1,1]) {
      const x=30*s, light=angry?red:mint;
      glow(x,0,32,light+'6a');
      if(angry) line(light,13,x-10*s,4,x+9*s,-8);
      else dot(x,0,9,light,null,0,18);
    }
    if(!angry) line(mint,5,-8,15,0,20,8,15);
  },k);
  const cube = (x,y,k,color) => turn(x,y,0,()=>{
    poly(ink,-54,-25,0,-53,54,-25,54,27,0,54,-54,27);
    poly(shade(color,.5),-47,-24,0,-47,47,-24,0,-1);
    poly(color,-48,-19,-3,4,-3,46,-48,23);
    poly(shade(color,-.37),48,-19,3,4,3,46,48,23);
  },k);
  const trail = (x,y,r,color) => turn(x,y,-.42,()=>{
    for (let j=-1;j<=1;j++) line(color,j?6:14,-170-j*42,j*r*.71,0,j*r*.71);
    ball(0,0,r,color);
  });
  const windowBox = (x,y,a,color,paint) => turn(x,y,a,()=>{
    plate(-150,-100,300,200,22,paper);
    rect(-148,-99,296,44,[20,20,0,0],color,ink,5);
    for(let i=0;i<3;i++) dot(-126+i*21,-77,6,[red,yellow,mint][i],ink,2);
    line(ink,4,116,-84,130,-70); line(ink,4,116,-70,130,-84);
    paint();
  });
  const coin = (x,y,r,color) => {
    dot(x,y+7,r,shade(color,-.44),ink);
    dot(x,y,r,gradient(y-r,r*2,shade(color,.6),color),ink);
    dot(x,y,r*.72,shade(color,-.14),shade(color,-.42),3);
    gem(x,y,r*.58,paper,5);
  };
  const colors = [mint,red,yellow,blue,pink,violet];
  const orbit = (n,offset,f) => {
    for(let i=0;i<n;i++) {
      const t = i*TAU/n + offset;
      f(Math.cos(t),Math.sin(t),i);
    }
  };
  switch(game) {
    case 'mergeagi':
      for(const [x,y,r,color] of [[-138,50,70,violet],[142,32,68,mint],[32,118,85,pink],[-30,-36,115,yellow]]) {
        ball(x,y,r,color);
        face(x,y+8,r/59);
      }
      turn(-66,-144,-.32,()=>{
        poly(ink,-55,-42,-23,-23,0,-62,23,-23,55,-42,45,7,-45,7);
        poly(yellow,-46,-30,-21,-14,0,-52,21,-14,46,-30,38,0,-38,0);
        gem(0,-16,10,red);
      });
      break;
    case 'blockchain':
      turn(0,-25,-.13,()=>{
        for(let y=0;y<3;y++) for(let x=0;x<3;x++) {
          cube((x-y)*62,(y+x)*32,1.25,[violet,blue,mint][y]);
        }
        cube(-62,-49,1.25,violet);
        cube(-124,-16,1.25,violet);
        cube(0,-82,1.25,yellow);
        cube(62,-50,1.25,yellow);
        cube(124,-18,1.25,red);
        cube(62,-134,1.25,yellow);
        gem(62,-140,22,paper);
      });
      break;
    case 'heartbeat':
      dot(0,0,167,ink,ink);
      for(let i=0;i<32;i++) dot(0,0,161-i*3,null,i%5?'#4d3863':'#9a68ae',1.5);
      turn(0,0,.24,()=>{
        for(const s of [-1,1]) poly('#fff7fa2f',0,0,80*s,-140*s,129*s,-98*s);
      });
      dot(0,0,81,gradient(-68,140,pink,red),paper,4);
      heart(0,0,1.31,paper);
      line(ink,13,-212,43,-100,43,-64,-9,-28,87,17,-61,58,19,207,19);
      line(mint,6,-212,43,-100,43,-64,-9,-28,87,17,-61,58,19,207,19);
      turn(158,-104,.13,()=>{
        line(ink,19,-44,211,0,126,0,0);
        line(paper,9,-44,211,0,126,0,0);
        ball(0,0,32,yellow);
        plate(-64,174,34,62,9,yellow,4);
      });
      break;
    case 'scamslayer':
      turn(5,-8,-.43,()=>{
        for(const d of [-1,1]) {
          c.save(); c.translate(d*15,d*15);
          rect(-245,d<0?-201:2,490,199,0); c.clip();
          bot(0,15,1.77,0,red,true); c.restore();
        }
        glow(0,0,220,pink+'8c');
        poly(mint,-271,0,91,-19,263,0,-90,19);
        poly(paper,-255,0,103,-8,255,0,-116,8);
      });
      heart(-141,-149,.82); heart(137,143,.61);
      break;
    case 'lastmodel':
      orbit(8,.22,(x,y,i)=>bot(x*170,y*170,.54,i*.45-.8,i%2?red:violet,true));
      bot(0,2,1.15,-.13,yellow);
      for(let i=0;i<3;i++) heart(-42+i*42,104,.39);
      break;
    case 'singularity':
      turn(0,0,-.37,()=>{
        glow(0,0,260,yellow);
        for(let i=0;i<8;i++) dot(0,0,144-i*5,null,i%2?paper:'#ff912d',6);
        dot(0,0,109,'#09001c',paper);
        for(let i=0;i<15;i++) {
          c.beginPath();
          c.ellipse(0,0,242-i*6,22+i*3,0,-.1,Math.PI+.1);
          draw(null,[yellow,'#fe642f',paper][i%3],4);
        }
        poly(paper,-277,-1,30,-10,273,0,16,8);
        gem(116,0,58,paper);
      });
      break;
    case 'jailbreak':
      turn(0,-18,-.16,()=>{
        for(let j=0;j<3;j++) for(let i=0;i<5;i++) {
          if(i===2 && j>0) continue;
          plate(-188+i*76,-134+j*44,71,36,8,colors[j],4);
        }
        for(let j=0;j<9;j++) turn(roll()*94-47,roll()*90-105,roll()*4,()=>rect(-10,-8,24,12,2,j%2?yellow:mint,ink,3));
        plate(-120,150,228,35,17,mint);
        line(pink,22,-102,-14,-30,138,66,-53);
        line(paper,7,-102,-14,-30,138,66,-53);
        ball(66,-53,40,yellow);
      });
      break;
    case 'stacked':
      for (let i=0; i<11; i++) {
        const x = i===10 ? 58 : i===9 ? -24 : 0;
        const y = 123-i*24-(i===10?70:0);
        const color = i<6 ? mix(violet,blue,i/6) : mix(mint,yellow,(i-6)/4);
        const a = 139-i*4;
        const h = a*.39;
        poly(ink,x-a-3,y,x,y-h-4,x+a+3,y,x+a+3,y+25,x,y+h+28,x-a-3,y+25);
        poly(shade(color,.35),x-a,y,x,y-h,x+a,y,x,y+h);
        poly(color,x-a,y+4,x-2,y+h+4,x-2,y+h+24,x-a,y+22);
        poly(shade(color,-.36),x+a,y+4,x+2,y+h+4,x+2,y+h+24,x+a,y+22);
      }
      break;
    case 'jaywalk':
    case 'robotaxi': {
      const taxi=game==='robotaxi';
      turn(0,36,taxi?-.14:.13,()=>{
        for(let i=0;i<5;i++) line(i%2?mint:pink,5,-232,37*i-64,-125,37*i-64);
        for(const x of [-115,105]) rect(x-40,41,78,80,17,ink,ink);
        plate(-154,-71,298,154,44,taxi?yellow:red);
        poly(ink,-143,-20,-102,-118,82,-118,132,-20);
        poly(blue,-124,-30,-95,-109,75,-109,115,-30);
        poly('#fff7e998',-75,-33,-38,-108,1,-108,-40,-33);
        plate(-58,-147,103,38,8,paper,4); label(taxi?'TAXI':'BUS',-6,-127,27);
        rect(-152,0,294,67,18,ink);
        for(const x of [-129,-80,66,115]) {
          glow(x,31,50,taxi?pink:yellow); dot(x,31,17,paper);
        }
        plate(-177,77,352,19,8,taxi?pink:yellow,4);
      });
      if(!taxi) turn(92,-122,-.15,()=>{
        plate(-52,-52,104,104,15,yellow,7);
        dot(0,-25,11,ink); line(ink,10,-22,0,-4,-10,4,9,24,31);
        line(ink,10,-17,32,1,10); line(ink,8,-4,-10,24,-1);
      });
      break;
    }
    case 'realorai':
      turn(0,10,-.16,()=>{
        plate(-118,-136,86,50,15,pink);
        plate(20,-158,97,80,13,violet);
        rect(34,-144,68,32,6,paper,ink,4);
        plate(-174,-105,348,225,33,paper);
        rect(-169,-50,338,115,4,mint,ink,5);
        dot(-128,-73,10,red,ink,3);
        dot(16,12,111,ink);
        dot(16,12,100,blue,paper,4);
        dot(16,12,90,gradient(-80,180,sky,rim),ink,7);
        for(let i=0;i<9;i++) turn(16,12,TAU*i/9,()=>line(ink,3,-33,-79,25,-33));
        dot(16,12,53,ink,mint,3);
        label('?',16,16,72,paper);
        dot(-38,-42,13,'#fff9');
        dot(-119,-9,20,red,ink,4);
        gem(79,-130,56,paper);
      });
      break;
    case 'hallucination':
      for(const s of [-1,1]) turn(89*s,-14*s,.27*s,()=>{
        plate(-97,-118,194,237,4,paper,6);
        rect(-85,-105,170,172,2,gradient(-105,172,s<0?blue:violet,'#ffbb99'),ink,3);
        dot(-25,-49,32,yellow);
        poly('#444675',-84,8,-29,-26,8,18,42,-46,84,2,84,66,-84,66);
        poly('#262948',-84,33,-52,6,6,44,61,4,84,30,84,66,-84,66);
        if(s>0) for(let i=0;i<6;i++) dot(-53+roll()*94,-93+roll()*39,8,pink);
        label(s<0?'01':'02',0,96,21);
      });
      turn(37,32,-.79,()=>{
        plate(-18,63,36,123,13,yellow,6);
        dot(0,0,84,ink,ink); dot(0,0,77,mint);
        dot(0,0,64,gradient(-60,125,blue,'#34348b'),ink,5);
        gem(0,2,40,paper); dot(-26,-32,11,paper);
      });
      break;
    case 'notarobot':
      bot(0,-29,1.62,-.2,mint);
      turn(63,107,.13,()=>{
        plate(-128,-49,256,98,19,paper);
        rect(-107,-29,56,56,8,mint,ink,5);
        line(ink,10,-96,-6,-75,14,-47,-36);
        label('HUMAN',33,3,33);
      });
      break;
    case 'alignment':
      for(let i=0;i<3;i++) turn(80*(i-1),i===1?-24:26,(i-1)*.37,()=>{
        plate(-99,-140,198,280,17,paper);
        rect(-84,-125,168,249,12,[pink,blue,violet][i],ink,3);
        gem(-60,-98,14,paper); gem(60,98,14,paper);
        if(i===0) heart(-10,0,1.3);
        if(i===1) bot(0,0,.7,0,yellow);
        if(i===2) coin(0,0,52,yellow);
      });
      break;
    case 'gradient':
      cube(0,48,3.42,mint);
      poly('#13ab86',-126,-29,0,-94,126,-29,0,36);
      dot(52,-42,28,ink,null,0,13);
      line(ink,10,52,-44,52,-181); line(paper,4,52,-44,52,-181);
      poly(ink,48,-185,158,-147,48,-114); poly(red,58,-173,138,-147,58,-124);
      ball(-90,8,53,paper);
      for(let i=0;i<14;i++) dot(-90+roll()*54-35,roll()*36+2,3,'#44477055');
      break;
    case 'epochs':
      for(let i=0;i<3;i++) {
        c.globalAlpha=.35+i*.32;
        bot(-115+i*114,46-i*47,1.02,-.1,[mint,blue,paper][i]);
      }
      c.globalAlpha=1;
      line(ink,14,139,91,139,142,-92,142);
      line(yellow,7,139,91,139,142,-92,142);
      poly(yellow,-117,142,-68,114,-68,170);
      break;
    case 'synapse':
      orbit(6,.42,(x,y,i)=>{
        const u=x*178,v=y*178;
        line(ink,27,u,v,u*.66,v*.45,-v*.1,u*.17,0,0);
        line(colors[i],15,u,v,u*.66,v*.45,-v*.1,u*.17,0,0);
        ball(u,v,38,colors[i]);
      });
      ball(0,0,74,paper);
      gem(0,0,46,violet);
      break;
    case 'overclock':
      turn(0,-7,-.18,()=>{
        for(const x of [-1,1]) {
          turn(x*94,115,-x*.44,()=>plate(-82,-21,164,42,20,x>0?mint:pink));
          coin(x*129,-30,55,x>0?blue:yellow);
        }
        coin(0,-134,58,pink);
        trail(14,9,56,paper);
      });
      break;
    case 'beattheagi':
      bot(4,-77,1.1,.15,paper);
      turn(0,57,-.09,()=>{
        plate(-183,-75,366,174,21,blue);
        for(let j=0;j<3;j++) for(let i=0;i<6;i++) {
          const x=i*55-138,y=j*51-38;
          dot(x,y,22,ink);
          if(j!==0 || i%2) ball(x,y,20,j===1 && i<4?yellow:red);
        }
        line(paper,5,-139,13,27,13);
      });
      break;
    case 'guardrails':
      poly(ink,-166,-122,0,-192,166,-122,141,57,0,186,-141,57);
      poly(mint,-151,-113,0,-175,151,-113,128,48,0,167,-128,48);
      poly(sky,-139,-104,0,-160,139,-104,116,41,0,150,-116,41);
      line(yellow,8,-190,55,-130,108,135,108,183,60);
      for(const i of [-1,1,0]) {
        const x=i*100,y=i?42:-48;
        cube(x,y+15,.97,i?blue:mint);
        rect(x-27,y-52,54,63,12,i?blue:mint,ink);
        ball(x,y-49,43,i?paper:yellow);
        gem(x,y-51,25,i?blue:red);
      }
      break;
    case 'bubblesort':
      for(let j=0;j<3;j++) for(let i=0;i<4-j;i++) {
        ball((i-(3-j)/2)*91,-118+j*80,48,[mint,pink,pink,yellow,blue][i+j]);
      }
      ball(0,159,47,pink);
      for(const s of [-1,1]) line(paper,6,s*25,87,s*40,115);
      gem(48,19,37,paper);
      break;
    case 'airgap':
      turn(0,0,-.5,()=>{
        for(const i of [-1,1]) {
          const x=i*125, y=i*98, color=i>0?red:mint;
          dot(x,y+14,81,shade(color,-.47),ink,7,53);
          dot(x,y,81,shade(color,.18),ink,5,53);
          rect(x-35,y-66,70,72,19,color,ink);
          dot(x,y-56,38,shade(color,.4),ink,5,22);
        }
        for(let i=-1;i<2;i++) line(paper,7,-160,i*14,34,i*14);
        dot(25,9,56,ink,ink,5,32);
        dot(25,-9,56,yellow,ink,5,32);
        dot(25,-9,33,null,ink,5,19);
      });
      break;
    case 'cookies':
      line(ink,14,140,-235,-19,-5); line(yellow,6,140,-235,-19,-5);
      turn(-42,58,-.15,()=>{
        for(const i of [-1,1]) {
          poly(ink,i*136,11,i*128,-143,i*15,-62);
          poly(paper,i*123,-24,i*119,-117,i*40,-61);
          poly(pink,i*115,-44,i*110,-94,i*71,-58);
        }
        dot(0,0,137,paper,ink,7,103);
        face(0,-23,2);
        for(const i of [-1,1]) for(let j=0;j<2;j++) line(ink,5,92*i,4+j*16,157*i,-8+j*35);
        dot(0,44,38,ink,null,0,29); dot(0,55,21,pink,null,0,11);
      });
      turn(39,-110,.3,()=>{
        ball(0,0,73,'#f6a039');
        orbit(7,0,(x,y)=>dot(x*47,y*47,9,'#6f3028',ink,2));
        dot(-4,0,12,'#6f3028');
      });
      break;
    case 'packetloss':
      turn(0,0,-.16,()=>{
        for(let i=-2;i<=2;i++) {
          for(let j=-2;j<3;j++) if(i===0 || j===0) dot(i*94,j*94,9,yellow,ink,2);
        }
        for(let i=0;i<4;i++) turn(0,0,i*Math.PI/2,()=>{
          line(ink,30,47,157,157,157,157,51);
          line(i%2?pink:mint,11,47,157,157,157,157,51);
        });
        plate(-103,-72,206,144,16,yellow);
        poly(paper,-95,-66,95,-66,0,10);
        line(ink,7,-95,-66,0,10,95,-66);
      });
      bot(122,-112,.76,.27,red,true);
      break;
    case 'autocomplete':
      turn(0,-8,-.19,()=>{
        for(let j=0;j<3;j++) for(let i=0;i<3;i++) {
          const x=(i-1)*110, y=(j-1)*105, n=j*3+i;
          plate(x-49,y-47,98,94,20,[0,4,5,6].includes(n)?yellow:paper);
          label('CIRVOEDNG'[n],x,y+5,60);
        }
        line('#ff4088a0',18,-110,-105,0,0,0,105,110,0);
        dot(110,0,19,null,pink,8);
      });
      break;
    case 'overthinking':
      dot(-17,0,157,yellow,ink,7);
      dot(51,-42,133,gradient(-167,277,sky,rim),ink,5);
      face(-109,43,.95);
      heart(106,64,1.75,pink);
      gem(10,-41,73,yellow,5); face(10,-42,.77);
      turn(0,0,-.44,()=>dot(0,0,235,null,paper,4,79));
      ball(-7,90,19,mint);
      break;
    case 'growthstock':
      for(const i of [-1,0,1]) {
        const x=i*116, y=i===0?-78:(i>0?-15:12);
        cube(x,76,1.04,'#ca7d3f');
        line(ink,12,x,66,x,y-46);
        line(mint,6,x,66,x,y-46);
        plate(x-26,y-35,52,78,8,mint);
        for (const d of [-1,1]) turn(x+d*27,y-49,-d*.76,()=>dot(0,0,32,'#6be777',ink,5,15));
        if(!i) coin(x,y-70,52,yellow);
      }
      line(ink,20,-165,150,-82,79,-27,113,148,-120);
      line(yellow,10,-165,150,-82,79,-27,113,148,-120);
      poly(yellow,168,-141,104,-122,159,-81);
      break;
    case 'goinglive':
      windowBox(2,4,-.12,violet,()=>{
        rect(-134,-40,268,118,15,gradient(-40,118,rim,sky));
        bot(-38,32,.61,.14,paper);
        for(let i=0;i<4;i++) rect(44,-18+i*22,77-i*7,10,4,colors[i]);
      });
      turn(-62,-115,-.12,()=>{
        plate(-100,-36,200,72,30,red);
        dot(-64,0,12,paper); label('LIVE',18,1,47,paper);
      });
      heart(117,104,1.15); heart(170,16,.52,pink); heart(161,-69,.76,yellow);
      break;
    case 'finalanswer':
      for(let i=0;i<15;i++) turn(0,0,TAU*i/15,()=>dot(0,-176,9,yellow,ink,2));
      turn(0,-8,.13,()=>{
        for(const s of [-1,1]) dot(99*s,-60,65,null,yellow,23,62);
        rect(-29,32,58,104,14,yellow,ink);
        plate(-96,105,192,51,15,violet);
        label('1,000,000',0,133,28,paper);
        rect(-110,-138,220,206,[14,14,104,104],gradient(-138,204,paper,yellow,'#ff862d'),ink,8);
        dot(0,-46,70,ink); dot(0,-46,60,violet,yellow,4);
        label('?',0,-40,104,paper);
      });
      break;
    case 'contextwindow': {
      const path=[[-2,1],[-2,-1],[0,-1],[0,1],[2,1],[2,-1]];
      for(let i=1;i<path.length;i++) {
        const [x,y]=path[i-1], [u,v]=path[i];
        line(ink,74,77*x,89*y,77*u,89*v);
        line(mint,60,77*x,89*y,77*u,89*v);
      }
      for(const [x,y] of path) ball(x*77,y*89,37,mint);
      bot(138,-96,.74,.17,paper);
      for(let i=0;i<3;i++) ball(78,17-i*67,24,yellow);
      break;
    }
    case 'toomanytabs':
      for(let i=0;i<3;i++) windowBox(-37+i*37,-69+i*68,(i-1)*.27,colors[i],()=>{
        if(i===2) {
          dot(-66,20,45,pink,ink,5); face(-66,19,.7);
          for(let j=0;j<3;j++) rect(0,-17+j*31,119-j*23,15,6,j?violet:ink);
        }
      });
      turn(124,-124,.17,()=>{
        dot(0,0,63,red,ink); label('99+',0,6,48,paper);
      });
      break;
    case 'scalinglaws':
      for(let j=0;j<4;j++) for(let i=0;i<=j;i++) {
        bot((i-j/2)*90,-26+j*63,.48,0,j%2?paper:mint);
      }
      turn(0,-115,-.12,()=>{
        plate(-137,-49,274,98,14,mint);
        label('× 100',0,7,71);
      });
      break;
    case 'webscraper':
      dot(0,75,190,ink,mint,8,97);
      dot(0,75,163,'#080621',violet,6,76);
      for(let i=-1;i<=1;i++) turn(i*113,28,i*.47,()=>{
        const top=i===0?-209:-145;
        plate(-43,top,86,-top,5,[pink,blue,yellow][i+1]);
        for(let y=top+17;y<-15;y+=27) for(let j=-1;j<=1;j++) rect(j*22-6,y,13,17,2,roll()>.5?ink:paper);
      });
      c.beginPath(); c.ellipse(0,75,181,93,0,0,Math.PI);
      draw(null,mint,12);
      ball(103,117,24,yellow);
      break;
    case 'hotfix':
      for(const s of [-1,1]) {
        line(ink,10,65*s,-49,117*s,-123);
        ball(117*s,-123,19,red);
        for(let i=-1;i<=1;i++) line(ink,17,49*s,i*39,115*s,i*59);
      }
      dot(0,6,103,gradient(-104,199,red,pink,violet),ink,8,120);
      rect(-82,-50,164,73,28,ink);
      for(const s of [-1,1]) line(yellow,12,28*s,-8,49*s,-22);
      turn(-16,74,-.32,()=>{
        for(let i=0;i<3;i++) {
          plate(i*83-122,-36,73,72,19,[mint,yellow,red][i]);
          label(['+','!','+'][i],i*83-86,6,52);
        }
      });
      break;
  }
  for(const [x,y] of [[-185,-89],[170,123],[81,-180],[-111,168]]) {
    glow(x,y,37,sun+'a8'); gem(x,y,roll()*16+12,paper);
  }
  return panel;
}
