import * as THREE from 'three';
import { REWORK } from '../kit/env.js';

// One instanced mesh for the neighbouring towers, roof beacons, windows and bridges.
export function createSkyline(scene) {
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 900);
  const transform = new THREE.Matrix4(), color = new THREE.Color();
  city.frustumCulled = false;
  scene.add(city);
  let bridges = [], count = 0, height = 0;
  function box(x, y, z, w, h, d, paint) {
    transform.makeScale(w, h, d).setPosition(x, y, z);
    city.setMatrixAt(count, transform);
    city.setColorAt(count++, color.set(paint));
  }
  function build() {
    count = 0;
    for (let side = 0; side < 2; side++) {
      const put = (x, y, z, w, h, d, paint) => side
        ? box(z, y, x, d, h, w, paint)
        : box(x, y, z, w, h, d, paint);
      const light = REWORK ? (side ? '#ffd86b' : '#7af7e8') : (side ? '#fd8fda' : '#62efe9');
      const bodyA = REWORK ? '#4c4678' : '#322953';
      const bodyB = REWORK ? '#5a5086' : '#36215f';
      const shade = REWORK ? '#37305c' : '#241947';
      for (let i = 0; i < 7; i++) {
        const x = i === 0 ? -4.4 : -5 - i * 1.06;
        const z = i === 0 ? 0 : -2 - (i * 7 % 4) * 1.84;
        const top = i === 0 ? height - .12 : height - 2.5 - ((i * 13 + side * 5) % 7);
        put(x, top - 8, z, 1.15, 16, 1.12, i ? bodyA : bodyB);
        put(x + .55, top - 8, z, .1, 16, 1.12, shade);
        put(x, top, z, 1.25, .095, 1.22, light);
        put(x, top + .1, z, .8, .14, .82, REWORK ? '#7f72a8' : '#59517c');
        put(x, top + .4, z, .045, .65, .045, REWORK ? '#ffd86b' : '#a588c4');
        put(x, top + .74, z, .09, .12, .09, REWORK ? '#fff2b0' : '#ffbe75');
        for (let j = 0; j < 17; j++) {
          const y = top - .4 - j * .49;
          put(x + .605, y, z, .01, .16, .86, j % 4 ? (REWORK ? '#76669c' : '#614283') : light);
          put(x, y, z + .57, .87, .16, .012, (j + i) % 6 ? (REWORK ? '#685f94' : '#51477d') : '#ffe68a');
        }
      }
      for (const span of bridges) {
        if (span.side !== side) continue;
        // Angle the walkways toward the placed centre even after a series of off-centre cuts.
        const x = side ? 0 : -4.4, z = side ? -4.4 : 0;
        const dx = span.x - x, dz = span.z - z;
        const length = Math.hypot(dx, dz);
        if (length < .01) continue;
        const ax = dx / length, az = dz / length;
        for (const rail of [-1, 0, 1]) {
          const thickness = rail ? .035 : .47;
          transform.set(
            dx, 0, -az * thickness, x + dx * .5 - az * rail * .24,
            0, rail ? .08 : .24, 0, span.y + (rail ? .08 : 0),
            dz, 0, ax * thickness, z + dz * .5 + ax * rail * .24,
            0, 0, 0, 1,
          );
          city.setMatrixAt(count, transform);
          city.setColorAt(count++, color.set(rail ? light : '#483489'));
        }
      }
    }
    city.count = count;
    city.instanceMatrix.needsUpdate = true;
    city.instanceColor.needsUpdate = true;
  }
  return {
    reset(y) { height = y; bridges = []; build(); },
    land(ev, y) {
      height = y;
      if (ev.bridge) {
        bridges.push({ ...ev.placed, y: y - .24, side: ev.axis === 'z' ? 1 : 0 });
        if (bridges.length > 10) bridges.shift();
      }
      build();
    },
    dispose() { city.geometry.dispose(); city.material.dispose(); city.dispose(); },
  };
}
