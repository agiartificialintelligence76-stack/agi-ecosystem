// Bass Riot's dancers are built as articulated costumes. One skinned draw
// per dancer, including the face, headphones, scarf, and sneaker trim.
// The rest pose has all joints at the origin. A vertex belongs to exactly
// one joint, so the shader needs just that joint's matrix, even on mobile.
import * as T from 'three';

const PI = Math.PI, TAU = 2 * PI;
const { sin, cos, abs } = Math;
const INK = 0x0c0a20, NAVY = 0x242145, BLUE = 0x373766, WHITE = 0xfffcf5;
const RED = 0xff2436, WINE = 0xa70e36, GOLD = 0xffbc0f, LEMON = 0xffed66, MINT = 0x20fff9;
const costumes = new Map();
const ink = new T.ShaderMaterial({
  vertexColors: true,
  vertexShader: `
    #include <skinning_pars_vertex>
    attribute float glow;
    varying vec3 vColor, vNormal, vEye;
    varying float vGlow;
    void main() {
      mat4 joint = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;
      vec4 pos = modelViewMatrix * joint * vec4(position, 1.);
      gl_Position = projectionMatrix * pos;
      vNormal = normalMatrix * mat3(joint) * normal;
      vColor = color;
      vEye = -pos.xyz;
      vGlow = glow;
    }
  `,
  fragmentShader: `
    varying vec3 vColor, vNormal, vEye;
    varying float vGlow;
    void main() {
      vec3 n = normalize(vNormal);
      float key = dot(n, vec3(-.52, .68, .52));
      vec3 shaded = vColor * mix(vec3(.34,.27,.48), vec3(.85,.79,.93), smoothstep(-.07,.055,key));
      shaded *= 1. + .35 * smoothstep(.63,.69,key);
      float rim = 1. - abs(dot(n, normalize(vEye)));
      vec3 edge = mix(vec3(.07,.57,.94),vec3(1.,.09,.44),smoothstep(-.2,.65,n.x));
      shaded += edge * smoothstep(.47,.79,rim) * (.31 + .37*n.y);
      shaded = mix(shaded, vec3(.009,.003,.024), smoothstep(.82,.91,rim));
      gl_FragColor = vec4(mix(shaded, vColor, vGlow), 1.);
      #include <colorspace_fragment>
    }
  `,
});

const joints = ['base', 'hips', 'chest', 'head', 'tie', 'tail'];
for (const s of [-1, 1]) {
  for (const key of ['ear', 'eye', 'arm', 'sleeve', 'fist', 'thigh', 'shin', 'shoe']) joints.push(key + s);
}

// Sweep rounded polygonal sections up a joint. Each section is
// [height, width radius, depth radius, optional fore/aft shift].
function tailor(kind) {
  if (costumes.has(kind)) return costumes.get(kind);
  const hero = kind === 'hero', boss = kind === 'boss', big = boss || kind === 'heavy';
  const accent = hero ? RED : boss ? GOLD : big ? 0xaa58ff : 0xff256e;
  const light = hero ? MINT : boss ? 0xff6309 : big ? 0xd685ff : 0xff287d;
  const positions = [], colors = [], indices = [], skin = [], glow = [];
  const vector = new T.Vector3(), rotation = new T.Euler(), pigment = new T.Color();
  let joint = 0;
  const bind = name => { joint = joints.indexOf(name); };

  function vertex(x, y, z, brightness) {
    positions.push(x, y, z);
    colors.push(pigment.r, pigment.g, pigment.b);
    skin.push(joint, 0, 0, 0);
    glow.push(brightness);
  }

  function shape(color, x, y, z, rows, turn = [], n = 10, curve = 1, brightness = 0) {
    rotation.set(turn[0] || 0, turn[1] || 0, turn[2] || 0);
    pigment.setHex(color);
    const start = positions.length / 3;
    const arc = v => Math.sign(v) * Math.pow(abs(v), curve);
    for (const [h, w, d, offset = 0] of rows) {
      for (let i = 0; i < n; ++i) {
        const angle = i * TAU / n;
        vector.set(w * arc(sin(angle)), h, d * arc(cos(angle)) + offset).applyEuler(rotation);
        vertex(x + vector.x, y + vector.y, z + vector.z, brightness);
      }
    }
    const top = start + (rows.length - 1) * n;
    for (let a = start; a < top; a += n) {
      for (let i = 0; i < n; ++i) {
        const l = a + i, r = a + (i + 1) % n;
        indices.push(l, r, l + n, r, r + n, l + n);
      }
    }
    for (let i = 1; i < n - 1; ++i) {
      indices.push(start, start + i + 1, start + i, top, top + i, top + i + 1);
    }
  }

  function ball(color, x, y, z, w, h, d, turn, brightness = 0) {
    shape(color, x, y, z, [
      [-h, w * .25, d * .25], [-h * .61, w * .81, d * .81],
      [0, w, d], [h * .61, w * .81, d * .81], [h, w * .25, d * .25],
    ], turn, 10, .87, brightness);
  }

  function box(color, x, y, z, w, h, d, turn, brightness = 0) {
    const r = Math.min(w, h, d) * .16;
    const a = w / 2, b = h / 2, c = d / 2;
    shape(color, x, y, z, [
      [-b, a - r, c - r], [r - b, a, c], [b - r, a, c], [b, a - r, c - r],
    ], turn, 12, .28, brightness);
  }
  function band(color, x, y, z, w, h, d, turn, brightness = 0) {
    shape(color, x, y, z, [[-h / 2, w, d], [h / 2, w, d]], turn, 12, 1, brightness);
  }

  bind('hips');
  ball(NAVY, 0, -.035, -.01, .215, .15, .165);
  band(INK, 0, .035, 0, .208, .095, .16);
  if (hero) ball(WHITE, 0, -.052, -.204, .096, .089, .088);

  bind('chest');
  const fabric = hero ? RED : NAVY;
  shape(fabric, 0, 0, 0, [
    [-.02, .187, .14], [.06, .25, .192], [.16, .236, .175], [.37, .276, .188],
    [.47, .273, .172], [.52, .181, .127],
  ], [], 14, .76);
  band(hero ? WINE : INK, 0, .025, 0, .218, .076, .16);
  band(hero ? WHITE : light, 0, .04, 0, .224, .024, .165);
  box(INK, 0, .269, .168, .102, .466, .05);
  box(hero ? GOLD : light, 0, .267, .196, .023, .441, .014, [], .56);
  box(hero ? LEMON : WHITE, .127, .369, .181, .096, .048, .022, [0, .28, .12]);
  // Back crest and wraparound varsity stripes stay readable from above.
  box(hero ? WINE : INK, 0, .295, -.17, .321, .295, .038);
  for (const s of [-1, 1]) {
    box(hero ? WHITE : light, .058 * s, .308, -.194, .083, .197, .01, [0, 0, -.38 * s], .7);
    box(accent, s * .152, .433, -.119, .067, .11, .07, [0, -s * .15, -s * .6]);
    if (!hero) {
      box(light, .262 * s, .289, -.01, .025, .287, .05, [0, 0, -s * .13], .6);
    }
  }
  if (hero) {
    band(GOLD, 0, .541, 0, .235, .136, .188);
    band(LEMON, 0, .586, -.008, .239, .067, .19, [.08, 0, .11]);
    ball(GOLD, -.086, .527, -.18, .092, .089, .079);
    for (const key of ['tie', 'tail']) {
      bind(key);
      const length = key === 'tie' ? .36 : .31;
      shape(GOLD, 0, 0, 0, [
        [-length, key === 'tie' ? .078 : .044, .014], [-.14, .08, .02], [.03, .071, .018],
      ], [], 8, .48, .2);
      if (key === 'tail') box(RED, 0, -.196, 0, .13, .044, .044);
    }
  } else {
    band(INK, 0, .511, 0, .227, .103, .2);
    band(light, 0, .499, 0, .23, .043, .201, [], .9);
  }

  bind('head');
  if (hero) {
    // Muzzle, swept side tufts, angular eye patches and white catchlights.
    shape(WHITE, 0, 0, .015, [
      [-.232,.112,.119,.043],[-.17,.231,.176,.034],[-.063,.264,.223],
      [.074,.254,.219],[.172,.196,.165],[.221,.106,.087],
    ], [], 16, .79);
    for (const s of [-1,1]) {
      const look = [0,s * .38,s * .31];
      ball(INK,.136 * s,.012,.201,.111,.077,.036,look);
      bind('eye'+s);
      ball(MINT,0,0,0,.046,.054,.023,look,1);
      ball(WHITE,-.012 * s,.02,.02,.016,.017,.012,look,1);
      bind('head');
      box(INK,.13 * s,.059,.213,.198,.049,.036,[0,s * .39,s * .41]);
      ball(WHITE,s * .074,-.116,.211,.096,.068,.099);
      shape(WHITE,.215 * s,-.088,.031,[
        [-.106,.023,.03],[.023,.08,.118],[.103,.03,.047],
      ],[.1,0,s * .88],7);
      // Headphone cups sit outside the crown of the head.
      const side = [0,0,PI / 2];
      band(INK,.253 * s,.017,-.055,.155,.087,.155,side);
      band(GOLD,.305 * s,.017,-.055,.143,.088,.143,side,.48);
      band(INK,.349 * s,.017,-.055,.102,.02,.102,side);
      band(GOLD,.365 * s,.017,-.055,.067,.021,.067,side,.75);
      box(LEMON,.378 * s,.017,-.055,.01,.092,.029,[.37],1);
      box(GOLD,.213 * s,.142,-.073,.077,.21,.09,[0,0,s * .42]);
    }
    box(GOLD,0,.212,-.079,.397,.056,.075);
    // Overlapping swept tufts crest the headphone band.
    for (const s of [-1,0,1]) {
      shape(WHITE,.063 * s,.181,.099, [
        [0,.066,.094],[.052,.05,.067,-.024],[.116 - .018 * abs(s),.006,.009,-.089],
      ], [-.1,0,-.39 * s],7);
    }
    ball(INK,0,-.07,.292,.048,.033,.029);
    box(INK,0,-.177,.231,.1,.034,.013);
    box(WHITE,0,-.182,.241,.068,.035,.014);
    for (const s of [-1,1]) {
      bind('ear'+s);
      shape(WHITE,0,0,0,[
        [-.02,.051,.041],[.154,.09,.065],[.355,.103,.067],[.495,.079,.051],
      ],[],10,.8);
      shape(INK,0,0,0,[
        [.493,.08,.052],[.562,.065,.044],[.666,.014,.012],
      ]);
      shape(0xff7191,0,0,.049,[
        [.071,.02,.011],[.307,.065,.023],[.455,.043,.016],[.491,.01,.009],
      ],[],8,1,.5);
    }
  } else {
    // Phosphor faces and vented CRT shells. The DJ wears a gold crown
    // between two speaker boxes. Smaller dancers have a tilted antenna.
    box(INK,0,0,-.027,.635,.487,.43);
    box(BLUE,0,.021,-.075,.662,.432,.317);
    box(INK,0,.02,-.174,.495,.332,.232);
    box(light,0,0,.193,.59,.419,.046,[],.8);
    box(INK,0,0,.22,.552,.38,.044);
    for (const s of [-1,1]) {
      bind('eye'+s);
      box(light,0,0,0,.153,.064,.01,[],1);
      bind('head');
      for(let i=0; i<3; i++) {
        box(INK,.332 * s,.006 + i * .057,-.077,.024,.031,.181);
        box(light,.332 * s,-.095 + i * .046,.097,.029,.024,.114,[],.91);
      }
      box(light,.118 * s,-.045,-.297,.16,.044,.016,[0,0,s * .18],.65);
    }
    for (let i=-2; i<=2; ++i) box(light,.047 * i,-.095,.243,.034,.049 + .009 * i * i,.012,[],1);
    if (boss) {
      band(GOLD,0,.279,0,.27,.107,.202,[],.67);
      for(let i=0; i<6; i++) {
        const a = TAU * i / 6;
        shape(LEMON,.216 * sin(a),.324,.142 * cos(a),[
          [0,.13,.065],[.164,.018,.028,.04],
        ], [0,a,0],6,1,.48);
      }
      ball(RED,0,.31,.204,.057,.058,.034,[],.77);
    } else {
      box(INK,-.131,.294,0,.042,.179,.04,[0,0,.51]);
      ball(light,-.18,.374,0,.049,.043,.047,[],1);
      box(INK,.095,.248,-.042,.156,.031,.135);
      box(light,.095,.265,-.042,.129,.015,.098,[],.76);
    }
  }

  for (const s of [-1,1]) {
    bind('arm'+s);
    shape(fabric,0,0,0,[
      [-.345,.087,.097],[-.286,.112,.12],[-.214,.099,.117],
      [-.132,.129,.137],[-.048,.141,.14],[.067,.107,.102],[.111,.05,.061],
    ]);
    band(hero ? WHITE : light,0,-.124,0,.136,.048,.145,[],.55);
    band(hero ? WHITE : light,0,-.188,0,.119,.019,.13,[],.55);
    if (big) {
      const speaker = [PI / 2,0,0];
      box(INK,s * .075,-.03,0,.344,.347,.306);
      box(BLUE,s * .075,-.03,.127,.32,.323,.083);
      band(INK,s * .075,-.03,.173,.148,.021,.148,speaker);
      band(light,s * .075,-.03,.187,.124,.021,.124,speaker,.84);
      band(INK,s * .075,-.03,.202,.097,.02,.097,speaker);
      band(light,s * .075,-.03,.216,.043,.02,.043,speaker,.94);
      box(light,s * .241,-.027,0,.026,.24,.058,[],.9);
    }
    bind('sleeve'+s);
    ball(fabric,0,-.095,0,.113,.173,.121);
    band(INK,0,-.213,0,.117,.113,.119);
    band(hero ? MINT : accent,0,-.238,0,.122,.036,.126,[],.86);
    bind('fist'+s);
    const glove = hero ? 0x00d8f7 : big ? INK : 0x393257;
    const trim = hero ? 0x83fffd : light;
    ball(glove,0,-.065,0,.141,.156,.145,[],hero ? .5 : 0);
    ball(glove,-s * .101,-.025,.059,.071,.082,.078,[],hero ? .5 : 0);
    band(hero ? 0x08678e : INK,0,.049,0,.111,.042,.116);
    box(trim,s * .124,-.066,0,.045,.069,.147,[],.93);
    if (!hero) band(light,0,-.11,0,.144,.059,.147,[],.93);

    bind('thigh'+s);
    shape(NAVY,0,0,0,[
      [-.414,.086,.087],[-.347,.129,.108],[-.308,.137,.119],
      [-.21,.15,.139],[-.12,.145,.152],[.031,.1,.115],
    ]);
    box(hero ? BLUE : INK,s * .117,-.22,0,.082,.198,.216,[.11]);
    box(hero ? LEMON : light,s * .161,-.168,0,.009,.035,.172,[.11],.71);
    bind('shin'+s);
    shape(NAVY,0,0,0,[
      [-.342,.082,.082],[-.265,.115,.122],[-.215,.102,.101],
      [-.136,.118,.124],[.012,.115,.115],[.084,.063,.058],
    ]);
    box(BLUE,0,0,.077,.16,.166,.094,[.12]);
    band(INK,0,-.298,0,.109,.096,.112);
    band(hero ? WHITE : light,0,-.281,0,.114,.05,.119,[],.53);
    bind('shoe'+s);
    box(INK,0,-.109,.069,.254,.059,.429);
    box(hero ? WHITE : light,0,-.075,.066,.259,.064,.434,[],.44);
    box(hero ? RED : INK,0,-.01,.02,.242,.149,.332);
    box(hero ? WHITE : BLUE,0,-.016,.194,.245,.118,.168);
    box(hero ? WHITE : light,.119 * s,.013,-.013,.017,.055,.187,[.37],.77);
    for (const y of [-.001, .043]) box(WHITE,0,.049 + y * .52,.137 - y,.138,.022,.029);
    box(hero ? RED : light,0,-.003,-.128,.153,.093,.038,[],.48);
  }

  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4));
  // Stock skin weights keep Three's CPU bounds and ray tests accurate.
  const weight = new Uint8Array(skin.length);
  for (let i = 0; i < weight.length; i += 4) weight[i] = 255;
  geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weight, 4, true));
  geometry.setAttribute('glow', new T.Float32BufferAttribute(glow, 1));
  geometry.computeVertexNormals();
  costumes.set(kind, geometry);
  return geometry;
}

const down = new T.Vector3(0, -1, 0), axis = new T.Vector3(), mid = new T.Vector3();
const start = new T.Vector3(), end = new T.Vector3();
const sides = [-1, 1];
// Two equal links with an explicit bend direction keep the knees facing
// the audience and elbows away from the ribs as the torso twists.
function bend(upper, lower, length, px, py, pz) {
  axis.subVectors(end, start);
  const span = Math.max(.001, axis.length());
  axis.multiplyScalar(1 / span);
  mid.set(px, py, pz);
  mid.addScaledVector(axis, -mid.dot(axis)).normalize();
  mid.multiplyScalar(Math.sqrt(Math.max(0, length * length - span * span * .25)));
  mid.add(start).addScaledVector(axis, span * .5);
  upper.position.copy(start);
  lower.position.copy(mid);
  axis.subVectors(mid, start);
  upper.scale.y = axis.length() / length;
  upper.quaternion.setFromUnitVectors(down, axis.normalize());
  axis.subVectors(end, mid);
  lower.scale.y = axis.length() / length;
  lower.quaternion.setFromUnitVectors(down, axis.normalize());
}

const ease = t => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export function createFighter(kind) {
  const root = new T.Group();
  const mesh = new T.SkinnedMesh(tailor(kind), ink);
  root.add(mesh);
  const rig = {};
  for (const name of joints) {
    rig[name] = new T.Bone();
    rig[name].name = name;
  }
  const { base, hips, chest, head, tie, tail } = rig;
  mesh.add(base);
  base.add(hips, chest);
  chest.add(head, tie);
  tie.add(tail);
  for (const s of sides) {
    head.add(rig['ear' + s], rig['eye' + s]);
    for (const name of ['arm','sleeve','fist','thigh','shin','shoe']) base.add(rig[name + s]);
  }
  const skeleton = new T.Skeleton(Object.values(rig));
  mesh.bind(skeleton);
  // A fixed bound covers the wide leg sweep and the knock-out tumble.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.65);
  mesh.scale.setScalar(kind === 'boss' ? 1.29 : kind === 'heavy' ? 1.09 : kind === 'punk' ? .93 : 1);
  const hero = kind === 'hero';
  function pose(action = 'idle', progress = 0, beat = 0, variant = 0) {
    const p = Math.max(0, Math.min(progress, 1)), sign = variant & 1 ? -1 : 1;
    const rocking = sin(PI * beat + (hero ? 0 : variant * 2.25)), bounce = cos(TAU * beat);
    const rise = hero ? .18 : .245;
    const impact = ease(p / rise) * (1 - ease((p - .31) / .65));
    const arc = sin(PI * p);
    const run = action === 'run', jab = action === 'jab' || action === 'strike';
    const hook = action === 'hook', spin = action === 'spin', kick = action === 'kick';
    const block = action === 'parry', duck = action === 'dodge', hurt = action === 'hurt';
    const fall = action === 'ko', wind = action === 'windup';
    const punch = jab || hook, thrust = punch ? impact : 0;
    const swing = punch ? sin(p * TAU) * sign : 0;
    const cross = hook ? ease((p - .065) / .31) * (1 - ease((p - .43) / .44)) : 0;
    const slide = duck ? sin(p * TAU * 1.5) : 0;
    const turn = spin ? sign * TAU * ease(p) : 0;
    const weight = kick || spin ? impact : 0;
    const stride = run ? sin(beat * TAU) : 0;
    const coil = wind ? ease(p * 1.48) : action === 'strike' ? 1 - ease(p / rise) : 0;
    const crouch = coil + (block ? impact * .8 : 0);
    const drop = fall ? ease((p - .13) / .67) : 0;
    const recoil = hurt ? impact : fall ? ease(p * 1.52) * (1 - drop) : 0;
    const drift = .047 * rocking + .046 * swing - .134 * sign * weight;
    const surge = thrust * .164 - recoil * .093 + .088 * crouch;
    const height = .815 - .031 * bounce - .105 * crouch - .049 * thrust + .064 * weight;
    const yaw = (.21 * rocking - .18) * (1 - thrust) - (.48 * thrust + .46 * cross) * sign + sign * crouch * .57;
    const lean = .12 + .086 * thrust - .41 * weight - .43 * recoil +
      (run ? .32 : 0) + (duck ? .36 * arc : 0) + .22 * crouch;
    const tilt = -.105 * rocking - .183 * swing + .24 * sign * weight + .067 * slide;
    const lift = fall ? .34 * drop + .42 * arc : spin ? .146 * arc : 0;
    base.position.set(0, lift, .74 * drop);
    base.rotation.set(-drop * PI * .5, turn, -.24 * drop * sign, 'YXZ');
    hips.position.set(drift, height, surge);
    hips.rotation.set(.02, yaw * .54, tilt * .5);
    chest.position.copy(hips.position);
    chest.rotation.set(lean, yaw, tilt, 'YXZ');
    head.position.set(0,.766,.003);
    head.rotation.set(-lean * .7 - .066 + .065 * bounce, -yaw * .69, -tilt * .52, 'YXZ');
    tie.position.set(-.09,.526,-.154);
    tie.rotation.set((.98 + .148 * bounce + .51 * thrust + .55 * arc) * (1 - drop), 0, -.48 - .22 * rocking - .65 * drop);
    tail.position.set(0,-.329,0);
    tail.rotation.set(-.28 + .29 * rocking, .18 + .32 * bounce, .37 * sin(beat * PI - .42));

    // Blink between phrases. TV faces tighten before their downbeat,
    // then slacken on a hit. The rival's slot offsets its idle groove.
    const blink = ease((abs((beat + variant * 1.7) % 8 - 6.63) - .05) * 8);
    for (const s of sides) {
      const eye = rig['eye'+s];
      if (hero) {
        eye.position.set(.127 * s,.008,.229);
        eye.scale.y = 1 - .89 * Math.max(drop, recoil, action === 'idle' ? 1 - blink : 0);
      } else {
        eye.position.set(.121 * s,.028,.245);
        eye.scale.x = 1 + .22 * coil;
        eye.scale.y = .37 + .63 * blink + .43 * coil;
        eye.rotation.z = s * (.42 + .19 * coil - .96 * Math.max(drop, recoil));
      }
      const main = s === sign;
      const reach = main ? thrust : 0;
      const prepare = main ? coil : 0;
      const ear = rig['ear'+s];
      ear.position.set(.108 * s,.145,-.036);
      ear.rotation.set((-.33 - .092 * bounce - .048 * s - .65 * thrust - .52 * recoil - (run ? .35 : 0)) * (1 - drop),
        -.21 * s, -.287 * s + .07 * rocking + .2 * swing);
      start.set(.252 * s,.424,0).applyQuaternion(chest.quaternion).add(chest.position);
      const guard = block ? impact : 0;
      const round = hook && main ? .323 * reach - .658 * cross : 0;
      const pump = (spin ? .6 * arc : 0) + (kick && !main ? .46 * impact : 0);
      let x = s * (.323 - .182 * reach + .246 * prepare - .19 * guard + round + pump);
      let y = height + .339 + .061 * s * rocking + .158 * reach + .051 * cross + .186 * prepare + .285 * guard;
      let z = surge + .412 + .073 * s + reach * (.406 - .073 * s) - abs(round) * .35 + .223 * guard - .66 * prepare;
      if (run || duck) {
        const step = s * (run ? stride : slide * .68);
        x = .338 * s;
        y = height + .179 + .104 * step;
        z = .219 + .443 * step;
      }
      if (!main && punch) { y += .108 * thrust; z -= .318 * thrust; }
      if (hurt || fall) {
        x += .303 * recoil * s;
        z -= .446 * recoil;
        y += (fall ? .333 : .108) * recoil;
      }
      if (spin || kick) { z -= .705 * pump; y += .12 * weight; }
      if (!hero) y -= .154 * (1 - thrust);
      end.set(x + drift, y, z);
      const sleeve = rig['sleeve'+s], fist = rig['fist'+s];
      if (run || duck) bend(rig['arm'+s], sleeve, .326, .69 * s, -.086, -1);
      else bend(rig['arm'+s], sleeve, .326, (.302 + .91 * cross + .16 * prepare) * s, -.82 + .67 * cross, -.254 - .83 * prepare);
      fist.position.copy(end);
      fist.quaternion.copy(sleeve.quaternion);

      start.set(.119 * s,-.016,0).applyQuaternion(hips.quaternion).add(hips.position);
      let ax = .241 * s + .03 * rocking;
      let ay = .139;
      let az = .147 * s + surge * .48;
      let footPitch = 0, footYaw = .34 * s;
      if (main && punch) footYaw -= .49 * s * cross;
      if (kick && main) {
        ay += .99 * impact;
        az = az * (1 - impact) + .873 * impact;
        ax -= .148 * s * impact;
        footPitch = -1.37 * impact;
      } else if (spin && main) {
        ax += .454 * s * arc;
        az += .303 * arc;
        ay += .704 * arc;
        footPitch = -.83 * arc;
      } else if (run) {
        az -= .368 * s * stride;
        ay += .32 * Math.max(0, -s * cos(beat * TAU));
        footPitch = .28 * stride * s + .7 * (ay - .139);
      } else if (duck) {
        // Moonwalk. The bent shoe rolls up onto its toe while the flat
        // shoe slides under the hips, then they trade roles.
        const lift = arc * Math.max(0, s * cos(p * TAU * 1.5));
        az = (1 - arc) * az + .329 * slide * s * arc;
        ay += .198 * lift;
        footPitch = lift * 1.08;
        footYaw *= 1 - .76 * arc;
        ax -= .116 * s * arc;
      } else if (fall) {
        az += .19 * drop;
        ay += .218 * drop;
        footPitch -= .56 * drop;
      } else if (main && punch) {
        az += .223 * impact;
      }
      // The sole stays above the floor during heel and toe rolls.
      const sole = .139 * cos(footPitch) + (footPitch > 0 ? .281 : -.148) * sin(footPitch);
      end.set(ax, Math.max(ay, sole), az);
      bend(rig['thigh'+s], rig['shin'+s], .378, .465 * s, 0, 1);
      const shoe = rig['shoe'+s];
      shoe.position.copy(end);
      shoe.rotation.set(footPitch, footYaw, 0, 'YXZ');
    }
  }

  pose();
  return { root, pose, dispose: () => skeleton.dispose() };
}
