import * as T from 'three';
import { random } from './rules.js';

// The horizon is shared by the dome, the fog on distant islands and the
// water. Paint the clouds once, then let the silhouettes move in parallax.
const climates=[
  ['#1557ac','#39bdf3','#fffbdf','#fff8d6','#006fbb','#1cdbcf','#fffcdf','#d7f4ff','#ffebcf'],
  ['#3a3782','#fa8a89','#ffda94','#ffebaf','#41429c','#ec8485','#ffd696','#ffceb9','#ffcb8e'],
  ['#100b41','#334ea1','#d296d2','#feefc0','#161b62','#317fb3','#ffe9cf','#acaef8','#ffb369']
];
const names=['zenith','middle','haze','sun','water','shallow','glitter','cloud','key'];
const colors=climates.map(row=>row.map(s=>new T.Color(s)));
const vertex = `
  varying vec3 p;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    p=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`;
const common = `
  uniform vec3 zenith, middle, haze, sun, water, shallow, glitter, ray;
  uniform float phase, t, travel;
  varying vec3 p;
  float hash(vec2 q){
    vec3 a=fract(q.xyx*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
`;
const sky = common+`
  void main() {
    vec3 d=normalize(p-cameraPosition);
    float h=max(0.,d.y+.03);
    vec3 col=mix(haze,middle,smoothstep(.0,.21,h));
    col=mix(col,zenith,smoothstep(.08,.72,h));
    float r=distance(d,ray);
    float r0=mix(.088,.071,smoothstep(1.,2.,phase));
    col+=sun*(.14*exp(-2.7*r)+.47*exp(-8.*r)+.54*exp(-21.*r));
    col=mix(col,sun*1.35,1.-smoothstep(r0-.002,r0+.002,r));
    vec2 uv=d.xy/max(.15,-d.z);
    float glint=hash(floor(uv*87.));
    float point=length(fract(uv*87.)-.5);
    col+=vec3(.82,.9,1.)*smoothstep(.977,.999,glint)*(1.-smoothstep(.03,.155,point))
      *smoothstep(.06,.4,h)*smoothstep(1.02,1.92,phase)*(.72+.28*cos(glint*1024.+t*1.9));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`;

// Long swell, short crosswind and graphic broken highlights. The ocean
// scrolls in world space so a low pass moves faster than the horizon.
const sea = common+`
  uniform sampler2D noiseMap;
  float n(vec2 q){ return texture2D(noiseMap,q*.00390625).r; }
  void main(){
    vec2 q=p.xz-vec2(0.,travel);
    vec3 d=normalize(p-cameraPosition);
    float dist=length(cameraPosition-p);
    float plane=clamp(.04+max(0.,-d.y),0.,1.);
    float light=n(q*vec2(.027,.072)+t*.09);
    float roll=n(q*vec2(.27,.88)+vec2(.11,-.23)*t+light*2.);
    float foam=n(q*vec2(.82,3.6)+vec2(.33,-.65)*t+roll);
    float f=roll*.72+foam*.28;
    float top=smoothstep(.56,.8,light)*.6+plane*.24;
    vec3 c=mix(water,shallow,top);
    c*=.79+smoothstep(.34,.54,f)*.3+smoothstep(.63,.665,f)*.13;
    float mirror=abs(d.x-ray.x+(.5-f)*.46);
    float streak=1.-smoothstep(.01,.19+plane*.1,mirror);
    float sunbeam=streak*max(0.,-d.z)*(.65+.35*smoothstep(0.,1.,phase));
    c=mix(c,glitter,sunbeam*(.32+.48*smoothstep(.51,.57,foam)));
    float white=smoothstep(.79,.85,f)+smoothstep(.82,.94,foam)*.7;
    c+=glitter*white*(.8+.48*sunbeam)*(1.-smoothstep(48.,122.,dist));
    c=mix(c,haze,smoothstep(40.,330.,dist)*.83);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }
`;

function cumulus(seed) {
  const rand=random(seed);
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=288;
  const c=canvas.getContext('2d');
  const lobes=[];
  for(let i=0;i<62;i++){
    const x=65+rand()*638;
    const rise=Math.max(0,Math.sin((x-60)*.0048));
    const r=(.235+.765*rise)*(30+rand()*60);
    lobes.push({x,y:205-r*rise*(.59+rand()*.63),r});
  }
  lobes.sort((a,b)=>a.y-b.y);
  const dot=(x,y,r,stretch)=>{
    c.beginPath(); c.ellipse(x,y,r,r*stretch,0,0,Math.PI*2); c.fill();
  };
  for(const {x,y,r} of lobes){
    c.fillStyle='#fffdf0';dot(x,y,r,1);
    c.fillStyle='#f5faff';dot(x+5,y+r*.12,r,.93);
    c.fillStyle='#c4e2f8';dot(x+r*.22,y+r*.48,r*.94,.7);
    c.fillStyle='#a2caed';dot(x+r*.24,y+r*.65,r*.95,.52);
  }
  for(let i=0;i<64;i++) {
    const x=90+rand()*580, y=201+rand()*39;
    c.fillStyle=i%4?'#b2d0f3':'#deeefa'; dot(x,y,24+rand()*60,.13);
  }
  for(let i=0;i<70;i++){
    c.fillStyle=i%2?'#ecf6ffbb':'#fff7eddd';
    dot(85+rand()*584,226+rand()*29,3+rand()*65,.035);
  }
  c.globalCompositeOperation='destination-in';
  const fade=c.createLinearGradient(0,200,0,259);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');
  c.fillStyle=fade;c.fillRect(0,0,768,288);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export function weather(scene) {
  const rng=random(9302);
  const noise=new T.DataTexture(Uint8Array.from({length:65536},()=>Math.floor(256*rng())),256,256,T.RedFormat);
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.needsUpdate=true;
  const u={noiseMap:{value:noise},ray:{value:new T.Vector3()},phase:{value:0},t:{value:0},travel:{value:0}};
  for(const name of names) u[name]={value:new T.Color()};
  const dome=new T.Mesh(new T.SphereGeometry(460,32,20),new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:sky,uniforms:u,side:T.BackSide,depthWrite:false
  }));
  dome.renderOrder=-100;
  // Panoramic floating dragon sky-islands horizon ring integrated seamlessly into the sky dome!
  const horizonUniforms = {
    horizonMap: { value: null },
    tint: { value: new T.Color('#ffffff') },
    opacity: { value: 0 },
  };
  const horizonRing = new T.Mesh(
    new T.CylinderGeometry(410, 410, 210, 48, 1, true),
    new T.ShaderMaterial({
      uniforms: horizonUniforms,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D horizonMap;
        uniform vec3 tint;
        uniform float opacity;
        varying vec2 vUv;
        void main() {
          vec2 uv = vec2(fract(vUv.x * 2.0), clamp(vUv.y, 0.0, 1.0));
          vec4 tex = texture2D(horizonMap, uv);
          float fadeBottom = smoothstep(0.0, 0.22, vUv.y);
          float fadeTop = 1.0 - smoothstep(0.68, 1.0, vUv.y);
          gl_FragColor = vec4(tex.rgb * tint, tex.a * fadeBottom * fadeTop * opacity);
          #include <colorspace_fragment>
        }
      `,
    })
  );
  horizonRing.renderOrder = -85;
  new T.TextureLoader().load('/images/skybreak/tailwind/horizon.webp', tex => {
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    horizonUniforms.horizonMap.value = tex;
    horizonUniforms.opacity.value = .68;
  });
  const ocean=new T.Mesh(new T.PlaneGeometry(1450,1450),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:sea,uniforms:u}));
  ocean.rotation.x=-Math.PI/2;
  const ambient=new T.HemisphereLight(0xfffaf0,0xaaa1e8,2.05);
  const key=new T.DirectionalLight(0xfff8dc,2.04);
  key.position.set(-6,10,4);
  scene.add(dome,horizonRing,ocean,ambient,key);
  scene.fog=new T.Fog(0xb0e0f8,59,268);
  const cloudMaps=[cumulus(42),cumulus(129),cumulus(809)];
  const bank=[];
  for(let i=0;i<23;i++){
    const mat=new T.SpriteMaterial({map:cloudMaps[i%3],transparent:true,opacity:.97,depthWrite:false,fog:false});
    const sprite=new T.Sprite(mat);
    sprite.renderOrder=-40;
    const w=68+rng()*142;
    sprite.scale.set(w,w*(.21+rng()*.19),1);
    const d=215+rng()*138;
    const x=(rng()-.5)*2.9*d;
    sprite.position.set(x,8+rng()*46+(i%6===0?50:0),-d);
    bank.push({sprite,x});
    scene.add(sprite);
  }
  return function paint(phase,t,d,cam){
    const a=Math.min(1,Math.floor(phase)), k=phase-a;
    names.forEach((name,i)=>u[name].value.lerpColors(colors[a][i],colors[a+1][i],k));
    u.t.value=t;u.travel.value=d;u.phase.value=phase;
    u.ray.value.set(.34,.33-.12*Math.sin(phase*2.22),-1).normalize();
    scene.fog.color.copy(u.haze.value).lerp(u.middle.value,.34);
    key.color.copy(u.key.value);
    ambient.color.copy(u.cloud.value).lerp(u.sun.value,.24);
    ambient.intensity=2.18+phase*.35;
    dome.position.copy(cam.position);
    horizonRing.position.set(cam.position.x, cam.position.y + 42, cam.position.z);
    horizonRing.rotation.y = d * .00028 + t * .008;
    horizonUniforms.tint.value.copy(u.cloud.value).lerp(u.sun.value, .35);
    if (horizonUniforms.horizonMap.value) {
      horizonUniforms.opacity.value = phase > 1.3 ? .46 : .72;
    }
    for(const {sprite,x} of bank){
      sprite.material.color.copy(u.cloud.value).multiplyScalar(1.12-.23*phase);
      sprite.position.x=x+Math.sin(t*.017+x)*13;
    }
  };
}
