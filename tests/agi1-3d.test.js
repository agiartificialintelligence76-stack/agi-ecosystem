// AGI-1's Seed3D 3.0 rigged 3D model (desktop 2K WebP + mobile 1K WebP GLB): verifies asset integrity,
// 28-bone mixamorig skeleton + headfront, normalized weights with zero arm-to-hair or arm-to-leg bleed,
// Dont_You_Dare retargeted dance clip, stage.js GLB wiring, and agi1.js controller behavior on an arms-down rig.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { buildIdleClip, createAgi1 } from '../src/stage/agi1.js';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const DESK_PATH = new URL('../public/models/agi1.glb', import.meta.url);
const PHONE_PATH = new URL('../public/models/agi1-phone.glb', import.meta.url);

const REQUIRED_JOINTS = [
  'mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Spine2',
  'mixamorig:Neck', 'mixamorig:Head', 'mixamorig:HeadTop_End', 'headfront',
  'mixamorig:LeftShoulder', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand', 'mixamorig:LeftHandMiddle4',
  'mixamorig:RightShoulder', 'mixamorig:RightArm', 'mixamorig:RightForeArm', 'mixamorig:RightHand', 'mixamorig:RightHandMiddle4',
  'mixamorig:LeftUpLeg', 'mixamorig:LeftLeg', 'mixamorig:LeftFoot', 'mixamorig:LeftToeBase', 'mixamorig:LeftToe_End',
  'mixamorig:RightUpLeg', 'mixamorig:RightLeg', 'mixamorig:RightFoot', 'mixamorig:RightToeBase', 'mixamorig:RightToe_End',
];

async function readGlb(url) {
  return io.readBinary(new Uint8Array(readFileSync(url)));
}

test('shipped desktop and mobile Seed3D 3.0 GLBs have valid WebP PBR textures, 28 joints, 1.62m height, and Dont_You_Dare', async () => {
  for (const [label, url, maxBytes, expectedTexSize, minTris] of [
    ['desktop', DESK_PATH, 5_000_000, 2048, 40_000],
    ['phone', PHONE_PATH, 2_500_000, 1024, 20_000],
  ]) {
    assert.ok(existsSync(url), `${label} GLB exists`);
    const size = statSync(url).size;
    assert.ok(size < maxBytes, `${label} GLB stays compact (${(size / 1e6).toFixed(2)} MB)`);

    const doc = await readGlb(url);
    const root = doc.getRoot();
    const meshes = root.listMeshes();
    assert.equal(meshes.length, 1, `${label}: single merged mesh`);
    const prim = meshes[0].listPrimitives()[0];
    const pos = prim.getAttribute('POSITION');
    const jointsAttr = prim.getAttribute('JOINTS_0');
    const weightsAttr = prim.getAttribute('WEIGHTS_0');
    assert.ok(pos && jointsAttr && weightsAttr, `${label}: skinned attributes present`);
    assert.ok(prim.getIndices().getCount() / 3 >= minTris, `${label}: preserves sculptural detail`);

    // Height & grounding check: soles near y=0, crown near y=1.62m
    let minY = Infinity, maxY = -Infinity;
    const p = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, p);
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    assert.ok(Math.abs(minY) < 0.005, `${label}: soles rest on y=0 (${minY.toFixed(4)})`);
    assert.ok(Math.abs(maxY - 1.62) < 0.01, `${label}: height is 1.62m (${maxY.toFixed(4)})`);

    // All 28 mixamorig + headfront joints present
    const skin = root.listSkins()[0];
    assert.ok(skin, `${label}: skin present`);
    const jointNames = skin.listJoints().map((j) => j.getName());
    for (const req of REQUIRED_JOINTS) {
      assert.ok(jointNames.includes(req), `${label}: missing joint ${req}`);
    }

    // Textures: 3 WebP PBR maps (albedo, metallicRoughness, normal) at expected resolution
    const mat = prim.getMaterial();
    const texes = [mat.getBaseColorTexture(), mat.getMetallicRoughnessTexture(), mat.getNormalTexture()];
    for (const tex of texes) {
      assert.ok(tex, `${label}: all 3 PBR maps present`);
      assert.equal(tex.getMimeType(), 'image/webp', `${label}: uses EXT_texture_webp`);
      assert.deepEqual(tex.getSize(), [expectedTexSize, expectedTexSize], `${label}: ${expectedTexSize}px texture`);
    }

    // Dance animation present
    const dance = root.listAnimations().find((a) => a.getName() === 'Dont_You_Dare');
    assert.ok(dance && dance.listChannels().length >= 20, `${label}: Dont_You_Dare animation present`);

    // Every vertex has normalized weights summing to 1, and zero arm bleed onto lower legs/shorts or back hair
    const armIdx = new Set(jointNames.map((n, i) => (/Shoulder|Arm|Hand/.test(n) ? i : -1)).filter((i) => i >= 0));
    const limbArmIdx = new Set(jointNames.map((n, i) => (/(Left|Right)(Arm|ForeArm|Hand)/.test(n) ? i : -1)).filter((i) => i >= 0));
    const j4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0];
    let badSum = 0, legArmBleed = 0, backHairArmBleed = 0;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, p);
      jointsAttr.getElement(i, j4);
      weightsAttr.getElement(i, w4);
      const sum = w4[0] + w4[1] + w4[2] + w4[3];
      if (Math.abs(sum - 1) > 0.02) badSum++;
      const armW = w4.reduce((acc, w, k) => acc + (armIdx.has(j4[k]) ? w : 0), 0);
      const limbW = w4.reduce((acc, w, k) => acc + (limbArmIdx.has(j4[k]) ? w : 0), 0);
      if (p[1] < 0.72 && Math.abs(p[0]) < 0.16 && armW > 0.02) legArmBleed++;
      if (p[1] > 1.0 && p[1] < 1.32 && p[2] < -0.15 && Math.abs(p[0]) < 0.12 && limbW > 0.05) backHairArmBleed++;
    }
    assert.equal(badSum, 0, `${label}: all vertex weights normalized`);
    assert.equal(legArmBleed, 0, `${label}: zero arm weight bleed on legs`);
    assert.equal(backHairArmBleed, 0, `${label}: zero arm weight bleed on back hair`);
  }
});

test('stage.js wires the Seed3D 3.0 GLBs and all 3D still portraits exist as WebP', () => {
  const stage = readFileSync(new URL('../src/stage/stage.js', import.meta.url), 'utf8');
  assert.match(stage, /\/models\/agi1\.glb/, 'stage loads desktop GLB');
  assert.match(stage, /\/models\/agi1-phone\.glb/, 'stage loads phone GLB');
  assert.match(stage, /createAgi1\(m, opts\)/, 'stage uses createAgi1 controller');
  for (const name of ['agi1-live.webp', 'agi1-live-splat.webp', 'agi1-portrait.webp']) {
    const buf = readFileSync(new URL(`../public/images/${name}`, import.meta.url));
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF', `${name} is RIFF/WebP`);
    assert.equal(buf.toString('ascii', 8, 12), 'WEBP', `${name} is WebP`);
  }
});

test('buildIdleClip and createAgi1 work cleanly on an arms-down Seed3D 3.0 skeleton', () => {
  // Build a minimal matching Three.js arms-down skeleton matching our Seed3D 3.0 rig
  const root = new THREE.Group();
  const bones = [];
  const byName = new Map();
  const spec = [
    ['mixamorigHips', null, [0, 0.87, -0.065]],
    ['mixamorigSpine', 'mixamorigHips', [0, 0.09, 0]],
    ['mixamorigSpine1', 'mixamorigSpine', [0, 0.11, 0.01]],
    ['mixamorigSpine2', 'mixamorigSpine1', [0, 0.115, 0.005]],
    ['mixamorigNeck', 'mixamorigSpine2', [0, 0.11, 0.002]],
    ['mixamorigHead', 'mixamorigNeck', [0, 0.09, 0.008]],
    ['mixamorigHeadTop_End', 'mixamorigHead', [0, 0.235, 0.005]],
    ['headfront', 'mixamorigHead', [0, 0, 0.15]],
    ['mixamorigLeftShoulder', 'mixamorigSpine2', [0.03, 0.07, 0]],
    ['mixamorigLeftArm', 'mixamorigLeftShoulder', [0.122, 0, -0.012]],
    ['mixamorigLeftForeArm', 'mixamorigLeftArm', [0, 0.24, 0]],
    ['mixamorigLeftHand', 'mixamorigLeftForeArm', [0, 0.205, 0]],
    ['mixamorigLeftHandMiddle4', 'mixamorigLeftHand', [0, 0.07, 0]],
    ['mixamorigRightShoulder', 'mixamorigSpine2', [-0.03, 0.07, 0]],
    ['mixamorigRightArm', 'mixamorigRightShoulder', [-0.122, 0, -0.012]],
    ['mixamorigRightForeArm', 'mixamorigRightArm', [0, 0.24, 0]],
    ['mixamorigRightHand', 'mixamorigRightForeArm', [0, 0.205, 0]],
    ['mixamorigRightHandMiddle4', 'mixamorigRightHand', [0, 0.07, 0]],
    ['mixamorigLeftUpLeg', 'mixamorigHips', [0.088, -0.03, 0.01]],
    ['mixamorigLeftLeg', 'mixamorigLeftUpLeg', [-0.002, -0.37, 0.005]],
    ['mixamorigRightUpLeg', 'mixamorigHips', [-0.088, -0.03, 0.01]],
    ['mixamorigRightLeg', 'mixamorigRightUpLeg', [0.002, -0.37, 0.005]],
  ];
  for (const [name, pname, pos] of spec) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...pos);
    // Point upper-arm root downward along -Y (natural A-pose); children inherit +Y along the arm chain
    if (/mixamorig(Left|Right)Arm$/.test(name)) b.rotation.z = Math.PI;
    (pname ? byName.get(pname) : root).add(b);
    byName.set(name, b);
    bones.push(b);
  }
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const skeleton = new THREE.Skeleton(bones);
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(skeleton);

  const idleClip = buildIdleClip(root);
  assert.ok(idleClip && idleClip.tracks.length === bones.length + 1, 'idle clip built cleanly for arms-down rig');

  const fx = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(30, 1.5, 0.05, 50);
  camera.position.set(0.3, 1.25, 4.7);
  const mixer = new THREE.AnimationMixer(root);
  const idle = mixer.clipAction(idleClip).play();
  const hearts = [];
  const faceState = { mouth: 0, blink: 0, expr: null };
  const fakeFace = {
    hasHair: false,
    setMouth: (v) => { faceState.mouth = v; },
    setBlink: (v) => { faceState.blink = v; },
    setExpression: (e) => { faceState.expr = { ...e }; },
    get mouth() { return faceState.mouth; },
    get blink() { return faceState.blink; },
    get expression() { return faceState.expr; },
  };
  const agi = createAgi1({ root, fx, mixer, idle, dance: null, danceClip: null, face: fakeFace }, {
    camera, effects: { spawnHearts: (_p, o) => hearts.push(o.count) },
  });

  agi.hello();
  agi.setTalk(0.8);
  for (let i = 0; i < 60; i++) { agi.beforeMixer(); mixer.update(1 / 60); agi.update(1 / 60); }
  assert.ok(agi.mouthOpen > 0.6, 'talking opens mouth');
  // Right hand should rise while waving
  root.updateMatrixWorld(true);
  const rHandY = byName.get('mixamorigRightHand').getWorldPosition(new THREE.Vector3()).y;
  const chestY = byName.get('mixamorigSpine2').getWorldPosition(new THREE.Vector3()).y;
  assert.ok(rHandY > chestY, `wave raises right hand above chest (${rHandY.toFixed(2)} > ${chestY.toFixed(2)})`);
  agi.react('happy');
  agi.react('love');
  assert.deepEqual(hearts, [9, 18], 'reactions spawn hearts');
});
