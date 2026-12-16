// The pilgrims above the strait. Both face down -Z. Construction happens
// once, then each frame only bones and the two travelling-wave weights move.
import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, MeshLambertMaterial,
  MeshBasicMaterial, DoubleSide, Color, Vector3,
} from 'three';

const { PI, cos, sin, abs, sqrt, pow } = Math;
const TAU = PI * 2;
const sides = [-1, 1];
const ink = '#132945', jade = '#197583', pool = '#58cfc2', gold = '#ffb02c';
const ivory = '#fff0ce', vermilion = '#dc392b', amber = '#f89225', gilt = '#ffdb72';
const mix = (a, b, t) => a + (b - a) * t;
const clamp = x => Math.min(1, Math.max(0, x));
const palette = new Map();

function color(rgb) {
  if (typeof rgb !== 'string') return rgb;
  if (!palette.has(rgb)) palette.set(rgb, new Color(rgb));
  return palette.get(rgb);
}

// Closed rings share their first and last meridians. Separate patches (such
// as the individual fabric panels on a blimp) retain their sharp folded edges.
class Batch {
  pos = [];
  rgb = [];
  indices = [];

  patch(m, n, point, paint, wrap = false) {
    const base = this.pos.length / 3;
    const stride = wrap ? n : n + 1;
    for (let i = 0; i <= m; i++) {
      for (let j = 0; j < stride; j++) {
        const v = i / m, u = j / n;
        const p = point(v, u);
        const c = color(typeof paint === 'function' ? paint(v, u, p) : paint);
        this.pos.push(...p);
        this.rgb.push(c.r, c.g, c.b);
        if (i === m || j === n) continue;
        const a = base + i * stride + j, b = a + (j + 1 === stride ? 1 - stride : 1);
        this.indices.push(a, b, b + stride, b + stride, a + stride, a);
      }
    }
  }

  bead([x, y, z], [rx, ry, rz], paint, count = 8) {
    this.patch(Math.ceil(count / 2), count, (v, u) => [
      x + rx * sin(v * PI) * cos(u * TAU), y + ry * cos(v * PI), z + rz * sin(v * PI) * sin(u * TAU),
    ], paint, true);
  }

  rope(points, radius, paint, count = 5) {
    const pts = points.map(p => new Vector3(...p));
    const rings = pts.map((p, i) => {
      const axis = new Vector3().subVectors(pts[i + 1] || p, pts[i - 1] || p).normalize();
      const a = new Vector3(...(abs(axis.y) > .95 ? [1, 0, 0] : [0, 1, 0])).cross(axis).normalize();
      const b = new Vector3().crossVectors(axis, a);
      const r = typeof radius === 'function' ? radius(i / (pts.length - 1)) : radius;
      return t => p.clone().addScaledVector(a, r * cos(t)).addScaledVector(b, r * sin(t)).toArray();
    });
    this.patch(pts.length - 1, count, (v, u) => rings[Math.round(v * (pts.length - 1))](u * TAU), paint, true);
  }

  // Two relative shape keys are the sine and cosine parts of a wave.
  // Only the two scalar weights change per frame, including on mobile.
  finish(parent, name, wave = null, luminous = false) {
    const geometry = new BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.rgb, 3));
    geometry.computeVertexNormals();
    if (wave) {
      geometry.morphTargetsRelative = true;
      geometry.morphAttributes.position = [0, PI / 2].map(offset => {
        const delta = [];
        for (let i = 0; i < this.pos.length; i += 3) {
          delta.push(...wave(this.pos[i], this.pos[i + 1], this.pos[i + 2], offset));
        }
        return new Float32BufferAttribute(delta, 3);
      });
    }
    const Material = luminous ? MeshBasicMaterial : MeshLambertMaterial;
    const mesh = new Mesh(geometry, new Material({ vertexColors: true, side: DoubleSide }));
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
}

function sample(steps, fn) {
  return Array.from({ length: steps + 1 }, (_, i) => fn(i / steps));
}

// Stations in keel order. The three interpolated dimensions are half-width,
// half-height and the height of the centreline above the model origin.
function section(stations, z) {
  let k = 0;
  while (k < stations.length - 2 && z > stations[k + 1][0]) k++;
  const b = stations[k], c = stations[k + 1];
  const a = stations[k - 1] || b, d = stations[k + 2] || c;
  const f = clamp((z - b[0]) / (c[0] - b[0]));
  return [1, 2, 3].map(i => b[i] + .5 * f * ((c[i] - a[i]) + f * (
    2 * a[i] - 5 * b[i] + 4 * c[i] - d[i] + f * (3 * b[i] - a[i] - 3 * c[i] + d[i]))));
}

function surface(stations, z, angle, side, outset = 0) {
  const [w, h, y] = section(stations, z);
  return [side * cos(angle) * (w + outset), y + sin(angle) * (h + outset), z];
}

function star(batch, [x, y, z], r, paint, side) {
  batch.patch(1, 8, (v, u) => {
    const length = v * r * (Math.round(u * 8) % 2 ? .28 : 1);
    return [x + side * (.07 - v * .02), y + length * cos(u * TAU), z + length * sin(u * TAU)];
  }, paint, true);
}

function lantern(batch, lights, x, y, z, size) {
  const at = n => [x, y + n * size, z];
  batch.rope([at(.55), at(-1.85)], size * .052, gold);
  batch.bead(at(-.54), [size * .69, size, size * .69], vermilion, 6);
  lights.bead(at(-.54), [size * .71, size * .8, size * .71], '#ffc44c', 6);
  for (const i of [.38, -1.4]) batch.bead(at(i), [size * .45, size * .18, size * .45], gold, 4);
}

// The cargo is a tiny vermilion temple. Two curved eaves, upturned ridges,
// a gilded spire and scarlet columns read as a pagoda from far below.
function temple(body, lights) {
  const z = -3.1;
  for (let tier = 0; tier < 2; tier++) {
    const y = 4.42 + tier * 1.28, w = tier ? 1.41 : 1.93;
    for (const sx of sides) for (const sz of sides) {
      const x = sx * w * .66, depth = z + sz * w * .65;
      body.rope([[x, y - 1.47, depth], [x, y + .3, depth]], .125, vermilion, 6);
      body.rope([[x, y - 1, depth], [x, y - .78, depth]], .147, gold, 6);
      if (!tier) lantern(body, lights, sx * 1.75, y + .23, z + sz * 1.75, .31);
    }
    lights.patch(1, 4, (v, u) => {
      const a = u * TAU + PI / 4;
      return [w * .67 * cos(a), y - 1.38 + 1.5 * v, z + w * .67 * sin(a)];
    }, '#ffd778', true);
    for (let i = 0; i < 4; i++) {
      const face = (v, u, dy = 0) => {
        const d = w * (1 - .92 * v), e = (u * 2 - 1) * d;
        const h = y + dy + 1.33 * v * v + .42 * (e / w) ** 2;
        return [[d,h,z+e],[-e,h,z+d],[-d,h,z-e],[e,h,z-d]][i];
      };
      body.patch(5, 8, face, v => v < .1 ? jade : ink);
      body.patch(1, 8, (v, u) => face(0, u, -.15 * v), gold);
      body.rope(sample(5, v => face(v, 0)), .06, gilt);
    }
  }
  body.rope([[0, 6.7, z], [0, 8.45, z]], v => .125 * (1 - .95 * v), gold);
  for (let i = 0; i < 3; i++) body.bead([0, 7.09 + .37 * i, z], [.29 - .07*i,.22,.29 - .07*i], gilt);
}

const WHALE = [
  [-15.5,.02,.02,.12], [-15.15,1.2,.7,.01], [-14.3,2.4,1.58,-.15],
  [-12,3.52,2.42,-.14], [-8,4.12,3.36,0], [-4,4.3,3.93,.1], [-1,4,3.8,.1],
  [2,3.32,3.28,.14], [5,2.18,2.31,.25], [8,1.24,1.56,.33],
  [10.7,.74,1.06,.21], [12,.67,.76,.05], [13.5,.54,.32,0], [14.5,.01,.01,0],
];

function whaleSkin(body, lights) {
  const shell = (z, a, side, d) => surface(WHALE, z, a, side, d);
  const dark = color('#123664'), teal = color('#0e7e93'), chalk = color('#f9edda');
  for (const s of sides) {
    // A graduated back, dotted with clouds of bioluminescent freckles.
    const smile = z => -.13 - .38 * clamp((z + 15.5) / 10) + .08 * sin(z * .48);
    body.patch(54, 15, (v, u) => {
      const z = mix(-15.5, 14.5, v);
      return shell(z, mix(smile(z), PI / 2, u), s);
    }, (v, u) => dark.clone().lerp(teal, pow(1 - u, 2) * .9 + .07 * sin(v * 31)));
    body.patch(54, 17, (v, u) => {
      const z = mix(-15.5, 14.5, v), a = mix(smile(z), -PI / 2, u);
      return shell(z, a, s, .046 * cos(16 * PI * u) * (1 - v));
    }, (v, u) => chalk.clone().lerp(color('#8abbc3'), .36 * u + (Math.round(u * 17) % 2 ? .2 : 0)));
    for (let i = 1; i <= 6; i++) {
      body.rope(sample(18, f => {
        const z = mix(-15.23, 2, f);
        return shell(z, mix(smile(z), -PI / 2, i / 7), s, .05);
      }), f => .038 * sin(PI * f), '#80aaba', 3);
    }
    body.rope(sample(22, f => {
      const z = mix(-15.41, -6.4, f);
      return shell(z, smile(z), s, .03);
    }), f => .092 * sin(PI * f), ink);
    const [x,y,z] = shell(-8.14, -.16, s, .026);
    body.bead([x,y,z], [.235,.45,.68], ink, 14);
    body.bead([x+s*.09,y,z-.08], [.198,.34,.38], gold, 12);
    body.bead([x+s*.15,y,z-.13], [.19,.30,.25], '#0a1b3f', 12);
    lights.bead([x+s*.33,y+.11,z-.19], [.08,.097,.1], ivory);
    body.rope(sample(10, f => shell(-9 + 1.75*f, -.036 + .047*sin(f*PI), s,.034)), f => .103*sin(f*PI), pool);
    for (let i = 0; i < 54; i++) {
      const a = .02 + ((i * .4149) % 1) * .86;
      const depth = -13.64 + ((i * .7237) % 1) * 22;
      if (abs(depth + 3) < 2.05) continue;
      const r = .038 + .105 * ((i * .513) % 1);
      const p = shell(depth, a, s, .03);
      body.bead(p, [r,r,r*1.51], i%5===0 ? gilt : pool, 4);
    }
    for (const arc of [
      [[-13.48,.45],[-12.1,.26],[-10.4,.56],[-9.22,.27],[-7,.5]],
      [[.05,.14],[1.5,.45],[2.76,.12],[4.29,.36],[5.84,.02],[7.62,.4]],
    ]) {
      const constellation = arc.map(([depth,a]) => shell(depth,a,s,.094));
      lights.rope(constellation, .025, '#ffe9a8', 4);
      constellation.forEach((p,i) => star(lights,p,i%3===1 ? .42 : .24,gilt,s));
    }
    // Ceremonial saddle with a tapered edge over each side of the whale.
    const cloth = (v, u, d = .077) => {
      const angle = mix(.26 * abs(u*2-1) - .49, PI/2, v);
      return shell(-5.14 + u*3.97, angle, s, d);
    };
    body.patch(12, 8, (v,u) => cloth(v,u), (v,u) => u===0||u===1 ? gold : '#ce3032');
    for (const u of [.06,.94]) body.rope(sample(13, f => cloth(f,u,.12)),.052,gilt);
    for (const v of [.05,.33]) body.rope(sample(12, f => cloth(v,f,.11)), .065,gold);
    const p = cloth(.19,.5,.12);
    star(lights,p,.69,gilt,s);
    for (const u of [.025,.5,.975]) lantern(body, lights, ...cloth(.07,u,.21), u===.5 ? .38 : .24);
  }
  temple(body, lights);
}


// Radial sections sweep from shoulder to tip. Both the flippers and the
// flukes have a full convex top and underside, with a fine trailing edge.
function fin(batch, side, curve, paint, steps = 20) {
  batch.patch(steps, 12, (v, u) => {
    const [x,y,z,chord,thickness] = curve(v);
    return [side*x, y + thickness*sin(TAU*u), z + chord*cos(TAU*u)];
  }, paint, true);
}

function tide(x, y, z, offset) {
  const a = clamp((z-1.5)/13.8), angle = offset - a*1.86;
  return [.75*a*a*cos(angle), a*a*(2.42+.16*abs(x))*sin(angle), -.32*a*y*cos(angle)];
}

export function createWhale() {
  const root = new Group(), body = new Batch(), lights = new Batch();
  root.name = 'Shrine of the evening tide';
  whaleSkin(body,lights);
  // The low dorsal ridge is swept aft.
  body.patch(9,12,(v,u) => [
    .49*cos(TAU*u)*(1-v), 1.87+1.58*v, 5.13+1.8*v**1.7+1.87*(1-v)*sin(TAU*u),
  ], v => v>.75 ? pool : '#173968', true);
  const flippers = sides.map(s => {
    fin(body,s,v => [
      6.47*v, .82*v**3, 13.3+2.21*v*v-.55*sin(PI*v),
      1.05*(1-v)+1.34*sin(PI*v)**.83, .42*(1-v)+.14*sin(PI*v),
    ], (v,u) => v>.9 || u<.1 || u>.9 ? ivory : u>.5 ? '#70bfc6' : '#164873');
    for (let i=0;i<8;i++) {
      const f=.1+i*.102;
      const r=.05+.16*f;
      body.bead([s*6.47*f,.82*f**3+.42*(1-f)+.14*sin(PI*f),13.3+2.21*f*f-.55*sin(PI*f)], [r,.07,r*1.47], pool, 4);
    }
    const blade = new Batch();
    fin(blade,s,v => [
      7.97*v, -1.18*sin(v*PI)+.79*v**4, 6.59*v*v+.15*sin(v*PI*5),
      .91*(1-v)+1.36*sin(PI*v)**.78, .45*(1-v)+.19*sin(PI*v),
    ], (v,u) => v<.12 ? jade : u<.09 || u>.90 ? pool : u<.21 ? '#cadcd8' : ivory, 26);
    const wing = blade.finish(root,'Long pectoral');
    wing.position.set(s*3.2,-1.95,-5.45);
    return wing;
  });
  const back = body.finish(root,'Ocean mantle',tide);
  const glow = lights.finish(root,'The pilgrim stars',tide,true);
  return {
    root,
    animate(t, reduced = false) {
      const phase = reduced ? 0 : t*1.47;
      for (const m of [back,glow]) {
        m.morphTargetInfluences[0] = cos(phase);
        m.morphTargetInfluences[1] = sin(phase);
      }
      flippers.forEach((w,i) => {
        w.rotation.z = sides[i] * (.04 + .27 * sin(phase*.5+1));
        w.rotation.x = -.13 * cos(phase*.5+1);
      });
    },
  };
}


// A buoyant whale zeppelin built around stitched gas cells. The hull's
// exposed brass ribs and the suspension cables meet at the same hoops.
const BAG = [
  [-12.6,.02,.02,.35], [-12.18,1.28,1.63,.35], [-10.75,2.39,2.76,.38],
  [-7.25,3.42,3.85,.50], [-3.6,3.83,4.38,.61], [0,3.91,4.42,.69],
  [3.24,3.64,4.14,.7], [6.85,2.65,3.13,.72], [9.33,1.53,1.85,.69],
  [10.78,.58,.8,.67], [11.4,.01,.01,.62],
];

function envelope(body, lights) {
  const p = (z, a, sign, offset = 0) => surface(BAG, z, a, sign, offset);
  for (const s of sides) {
    // A quilting bulge in every sewn panel catches bands of sunlight.
    const panels = ['#24546b', '#214d66', '#214763', '#185870', '#258291', ivory,
      '#fff2d1', '#fff6de', '#fda439', '#ff822d', '#ffb029', '#ff9a23'];
    panels.forEach((c, j) => {
      body.patch(28,3,(v,u) => {
        const z=mix(-12.6,11.4,v), a=PI*((j+u)/panels.length-.5);
        return p(z,a,s,.081*sin(PI*u)*sin(PI*v));
      }, (v,u) => u<.01 ? color(c).clone().multiplyScalar(.86) : c);
    });
    for (let i=0;i<12;i++) {
      const a=PI*(i/12-.5);
      if (i===5 || i===8) {
        body.rope(sample(28,v => p(mix(-12.6,11.4,v),a,s,.02)),.076,gold,4);
      } else {
        body.patch(28,1,(v,u)=>p(mix(-12.6,11.4,v),a+(u-.5)*.016,s,.021),
          i>=5 ? '#e89239' : '#398492');
      }
    }
    for (const z of [-10.45,-5.55,3.97,8.1]) {
      body.patch(1,18,(v,u)=>p(z+(v-.5)*.44,PI*(u-.5),s,.085), z===-5.55||z===3.97?ink:vermilion);
      for (const q of [-.21,.21]) {
        body.rope(sample(18,v=>p(z+q,PI*(v-.5),s,.095)), .053,gold,4);
      }
    }
    // Portholes follow the arc of the belly.
    for (const z of [-8.4,-6.95,-4.24,-2.73,-1.22,.29,1.8,5.29,6.71]) {
      const [x,y] = p(z,-.49,s,.087);
      body.bead([x,y,z],[.21,.30,.34],gold);
      body.bead([x+s*.075,y,z],[.18,.23,.25],ink);
      lights.bead([x+s*.185,y+.012,z],[.105,.128,.16],'#9ff9ed',6);
    }
    // An oversized compass monocle and the smiling gold visor.
    const [ex,ey,ez]=p(-7.77,.101,s,.093);
    for (const [off,r,c] of [[0,.96,ink],[.11,.84,gold],[.22,.66,ink]]) {
      body.bead([ex+s*off,ey,ez],[.33,r,r],c,12);
    }
    lights.bead([ex+s*.54,ey+.19,ez-.19],[.09,.19,.19],'#fffbea');
    lights.bead([ex+s*.535,ey-.17,ez+.19],[.06,.082,.082],pool,6);
    body.rope(sample(14,t=>p(-12.45+t*3.8,-.26-.12*sin(t*PI),s,.12)),.067,ink,5);
    // Sun disk with inset enamel and radial darts over the cream broadside.
    const crest = (a,r,d) => p(-.72 + r*sin(a),.128 + r*cos(a)/4.88,s,d);
    for (const [radius,c,d] of [[1.36,ink,.09],[1.22,'#ee7350',.13],[.99,gold,.15]]) {
      body.patch(2,18,(v,u)=>crest(u*TAU,v*radius,d),c,true);
    }
    for(let i=0;i<12;i++) {
      const a=i*TAU/12;
      body.patch(1,2,(v,u)=>crest(a+(u-.5)*.36*(1-v),1.49+v*(i%3===0?1.06:.46),.19), '#ac432c');
    }
    body.patch(1,8,(v,u)=>crest(u*TAU,v*(Math.round(u*8)%2 ? .28 : .85),.194),ivory,true);

    // The cabin is suspended on four wire hawsers per side.
    for (const z of [-5.55,3.97]) {
      const knot=p(z,-.86,s,.09);
      body.bead(knot,[.195,.21,.23],gold);
      for(const dz of [-.96,.96]) body.rope([knot,[1.21*s,-5.15,z*.71+dz]],.069,ink,5);
    }
    const catenary = t => p(mix(-5.55,3.97,t),-.86-.49*sin(PI*t),s,.12);
    body.rope(sample(14,catenary),.061,gold);
    for(const f of [.18,.5,.82]) lantern(body,lights,...catenary(f),.28);
  }
  body.bead([0,.35,-12.44],[.73,.75,.47],gold);
  body.bead([0,.35,-12.75],[.34,.36,.26],ink);
  body.bead([0,.61,11.09],[.71,.76,.57],gold);
}

// A little varnished two-deck launch with a swept bow and railings.
function gondola(body,lights) {
  const hull = (z,u,f) => {
    const bow = clamp((-z-3)/3.7), depth = clamp((z+6.72)/12);
    const width = 1.52*pow(Math.max(0,sin(depth*PI)),.51);
    return [u*width*(.45+.55*f),-6.78+1.49*f+1.12*bow*bow+.41*depth**3,z];
  };
  for(const s of sides) {
    for (const [b,t,c] of [[0,.29,ink],[.29,.4,amber],[.4,.9,'#8b3223'],[.9,1,gold]]) {
      body.patch(18,1,(v,u)=>hull(mix(-6.72,5.28,v),s,mix(b,t,u)),c);
    }
    const rail=(v,h)=>{
      const [x,y,z]=hull(mix(-6.72,5.28,v),s,1);
      return [x,y+h,z];
    };
    body.rope(sample(18,v=>rail(v,.37)),.051,gold,5);
    for (let i=0;i<=10;i++) body.rope([rail(i/10,0),rail(i/10,.37)],.052,ink,4);
  }
  for(const f of [0,1]) body.patch(18,1,(v,u)=>hull(mix(-6.72,5.28,v),u*2-1,f),f?amber:ink);
  const cabin=(t,h,s,d) => [s*d,h,mix(-3.82,2.55,t)];
  for(const s of sides) {
    lights.patch(1,1,(v,u)=>cabin(v,-5.44+u*1.05,s,.86),'#ffcf6f');
    for (let j=0;j<=7;j++) {
      body.rope([cabin(j/7,-5.46,s,.89),cabin(j/7,-4.34,s,.89)],.103,ink,4);
    }
    body.patch(1,3,(v,u)=>cabin(v,-4.23-.16*u*u,s,1.22*u),jade);
    body.rope([cabin(0,-4.36,s,1.24),cabin(1,-4.36,s,1.24)],.074,ink);
  }
  for(const f of [0,1]) body.patch(1,1,(v,u)=>cabin(f,-5.44+u*1.05,v*2-1,.86),ink);
  for(const z of [2,3]) {
    body.rope([[0,-5.34,z],[0,-3.7,z+.33]],.265,ink,10);
    body.rope([[0,-3.97,z+.27],[0,-3.74,z+.33]],.32,gold,10);
  }
}

function engines(body, root, s) {
  const x = 3.17*s, y = -4.86, z = 2.64;
  body.rope([[.62*s,-5.87,0],[x,y,1.71]],.15,ink,7);
  body.rope([[.68*s,-5.83,3.96],[x,y,1.83]],.12,gold,7);
  body.bead([x,y,1.29],[.63,.63,1.35], '#c55721',12);
  body.bead([x,y,.37],[.45,.45,.52],ink);
  for(const f of [.67,1.45,1.85]) {
    body.rope([[x,y,f],[x,y,f+.18]],.61,gold,10);
  }
  const rotor=new Batch();
  for(let i=0;i<3;i++) {
    const a=i*TAU/3;
    rotor.patch(7,8,(v,u)=>{
      const along=.12+v*1.47, across=.32*cos(TAU*u)*sin(v*PI)**.68;
      return [along*cos(a)+across*sin(a),along*sin(a)-across*cos(a),.09*sin(u*TAU)+across*.47];
    },v=>v>.78 ? gold : ink,true);
  }
  rotor.bead([0,0,.12],[.32,.32,.39],gold);
  const m=rotor.finish(root,'Aft airscrew');
  m.position.set(x,y,z);
  return m;
}

export function createAirship() {
  const root=new Group(), body=new Batch(), lights=new Batch(), silk=new Batch();
  root.name='Sunfish express';
  envelope(body,lights);
  gondola(body,lights);
  const rotors=sides.map(s=> {
    const trim=(v,u)=>v>.85 || u<.1 || u>.9 ? ink : v>.68 ? ivory : '#eb5832';
    fin(body,s,v=>[
      4.88*v, .74+1.95*v*v, 8.34+3.35*v, 1.89*(1-v)+.84*sin(v*PI), .28*(1-v)+.11*sin(v*PI),
    ],trim,14);
    body.patch(14,10,(v,u)=>[
      .32*(1-v)*cos(TAU*u), .73+s*4.64*v, 8.76+2.51*v+sin(TAU*u)*(1.66*(1-v)+.61),
    ],trim,true);
    // A bright pennant streams from either outrigger tip.
    silk.patch(10,2,(v,u)=>[
      4.79*s, 2.65+(.5-u)*.55*(1-v*.65)-.29*v, 11.53+3.65*v-(u===.5 ? .43*v : 0),
    ],v=>v<.45 ? amber : vermilion);
    return engines(body,root,s);
  });
  body.finish(root,'Shipwright');
  lights.finish(root,'Cabin lamps',null,true);
  const pennants=silk.finish(root,'Wind silk',(x,y,z,a)=>{
    const v=(z-11.53)/3.65;
    return [.25*v*cos(a+x-7*v),.71*v*sin(a+x-7*v),0];
  });
  return {
    root,
    animate(t,reduced=false) {
      const clock=reduced ? .2 : t;
      for (let i=0;i<2;i++) rotors[i].rotation.z=clock*14*sides[i];
      pennants.morphTargetInfluences[0]=cos(clock*5);
      pennants.morphTargetInfluences[1]=sin(clock*5);
    },
  };
}
