// Retain the next landing while airborne. Use the live physics platforms so a
// moving target's bearing stays accurate and a vanished step can signal WAIT.
export function createRouteGuide(world, platforms) {
  const live = new Map(platforms.map(p => [p.id, p]));
  const next = new Map(world.route.map((id, i) => [id, world.route[i + 1]]));
  const returning = new Map();
  for (const branch of world.branches) {
    const [bridge, rift] = branch.route;
    if (branch.reward === 'checkpoint') {
      next.set(bridge, rift);
      next.set(rift, bridge);
      returning.set(bridge, { rift, home: branch.returnTo });
    } else {
      for (const [i, id] of branch.route.entries()) next.set(id, branch.route[i + 1] ?? branch.returnTo);
    }
  }
  let support, target;
  function land(id) {
    if (id == null || id === support) return;
    const back = returning.get(id);
    target = live.get(back && back.rift === support ? back.home : next.get(id));
    support = id;
  }
  return {
    land,
    reset(id = world.route[0]) {
      support = null;
      land(id);
    },
    read(player, yaw) {
      if (!target || player.y < target.y - 8) return null;
      const right = target.x - player.x, forward = player.z - target.z;
      const distance = Math.hypot(right, forward);
      const facing = distance < .1 ? yaw : Math.atan2(-right, forward);
      const label = !target.active ? 'WAIT' : target.type === 'checkpoint' ? 'RIFT' : 'NEXT';
      return { label, distance, facing, angle: yaw - facing };
    },
  };
}

export function attachCompass(world, physics, input) {
  const $ = id => document.getElementById(id);
  const guide = createRouteGuide(world, physics.platforms);
  function faceLanding() {
    if (!input.active) return;
    const bearing = guide.read(physics.player, input.yaw);
    if (!bearing) return;
    input.yaw = bearing.facing;
    input.pitch = .34;
  }

  $('bearing').onclick = faceLanding;
  function updateBearing() {
    const bearing = guide.read(physics.player, input.yaw);
    $('bearing').classList.toggle('hidden', !bearing);
    if (!bearing) return;
    $('needle').style.setProperty('transform', `rotate(${bearing.angle}rad)`);
    const distance = bearing.distance.toFixed(1) + ' m';
    if ($('bearing-label').textContent !== bearing.label) $('bearing-label').textContent = bearing.label;
    if ($('bearing-distance').textContent !== distance) $('bearing-distance').textContent = distance;
    $('bearing').classList.toggle('waiting', bearing.label === 'WAIT');
  }

  document.addEventListener('keydown', e => {
    if (!e.repeat && e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey && input.active) {
      e.preventDefault();
      faceLanding();
    }
  });
  return {
    reset(id) { guide.reset(id); faceLanding(); },
    land: guide.land,
    update: updateBearing,
  };
}

export function bindTouchButtons(input) {
  // A second finger landing or leaving the same button cannot cancel a
  // held jump. Clear the hold itself (including any recovery timer) on pause.
  const releases = [];
  input.releaseButtons = () => releases.forEach(release => release());
  const hold = (id, on, off) => {
    const button = document.getElementById(id);
    if (!button) return;
    const fingers = new Set();
    const release = e => {
      if (!fingers.size) return;
      if (e) fingers.delete(e.pointerId);
      else fingers.clear();
      if (fingers.size) return;
      button.classList.remove('down');
      off();
    };
    releases.push(release);
    button.addEventListener('pointerdown', e => {
      if (!input.active) return;
      e.preventDefault();
      button.setPointerCapture?.(e.pointerId);
      fingers.add(e.pointerId);
      if (fingers.size !== 1) return;
      button.classList.add('down');
      on();
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, release);
  };
  return hold;
}
