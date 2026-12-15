import * as THREE from 'three';

// A voxel mail route, including the flying parcel and spring blossom, in one draw call.
export function postRoute(scene) {
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 420);
  tiles.frustumCulled = false; scene.add(tiles);
  let count = 0;
  const mat = new THREE.Matrix4(), color = new THREE.Color();
  function box(x, y, z, w, h, d, paint) {
    if (count >= 420) return;
    tiles.setMatrixAt(count, mat.makeScale(w, h, d).setPosition(x, y, z));
    tiles.setColorAt(count++, color.set(paint));
  }
  const cherry = '#ff4986', ink = '#351240', cream = '#fff2ce';
  function parcel(x, y, z, k) {
    box(x, y, z, .61*k, .49*k, .47*k, '#ff9e36');
    box(x, y, z, .13*k, .52*k, .49*k, cream);
    box(x, y, z, .62*k, .52*k, .12*k, cream);
    box(x, y + .27*k, z, .17*k, .08*k, .16*k, cherry);
  }
  return (world, run, pose, from, to, t) => {
    count = 0;
    if (run) {
      if (run.carrying && run.alive) parcel(pose.x, pose.y + 1.46, pose.z, .62);
      for (let i = from; i <= to; i++) {
        const row = world.row(i);
        const x = row.post;
        const delivered = run.delivered.has(i);
        if (x == null || delivered || (run.carrying && i <= run.carrying)) continue;
        const z = -i, y = .18;
        const paint = run.carrying ? cherry : '#ffcc42';
        box(x, y, z, .94, .06, .94, ink);
        box(x, y + .045, z, .87, .045, .87, paint);
        box(x, y + .075, z, .64, .025, .64, cream);
        const bob = y + .74 + Math.sin(t * 4 + i) * .07;
        if (!run.carrying) parcel(x, bob, z, 1);
        else {
          box(x, bob, z, .65, .62, .45, cherry);
          box(x, bob + .29, z, .76, .1, .53, ink);
          box(x, bob + .11, z + .23, .46, .1, .04, ink);
          box(x, bob - .11, z + .23, .26, .15, .04, cream);
          box(x + .31, bob + .4, z, .06, .45, .06, ink);
          box(x + .44, bob + .58, z, .25, .15, .06, cherry);
        }
      }
      // Spring courier district. Keep the centre nine columns open.
      for (let i = from; i <= to; i++) {
        if (i % 5) continue;
        for (const sign of [-1, 1]) {
          const x = sign * (5.75 + .42 * Math.sin(i));
          box(x, 1.2, -i, .32, 2.4, .36, '#623b66');
          box(x, 2.17, -i, 2, .88, 1.62, '#ff80ae');
          box(x - .34, 2.75, -i, 1.45, .7, 1.16, '#ffb9d5');
          box(x + .66, 2.57, -i, .86, .59, 1.28, '#ffdae1');
          box(x, 1.9, -i + .8, .77, .28, .52, '#ed72a4');
        }
      }
      for (let i = 0; i < 74; i++) {
        const x = Math.sin(i * 25.73 + t * .19) * 6.1;
        const y = 3.75 - ((i * .623 + t * .55) % 3.6);
        box(x, y, pose.z + Math.sin(19 * i) * 9 + Math.cos(t + i) * .26, .095, .042, .06, i % 3 ? '#ffbad1' : cream);
      }
    }
    tiles.count = count; tiles.instanceMatrix.needsUpdate = true;
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  };
}
