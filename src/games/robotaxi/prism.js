import { LANE_X, BOOST } from './config.js';

// The slalom uses its own arithmetic sequence so taking a gate never rerolls traffic.
export function createSlalom(z) {
  return { z: z + 13500, x: LANE_X[2], passed: 0, serial: 0 };
}
export function slalom(run) {
  const gate = run.neonGate;
  if (run.z < gate.z) return false;
  const u = (gate.z - run.prevZ) / Math.max(.01, run.z - run.prevZ);
  const crossed = Math.abs(gate.x - (run.prevX + (run.x - run.prevX) * u)) < 485 && run.spin <= 0;
  if (crossed) {
    gate.passed++;
    if (run.boostT > 0) {
      run.boostT = Math.min(BOOST.time, run.boostT + .65);
      run.boost = run.boostT / BOOST.time;
    } else {
      run.boost = Math.min(1, run.boost + .34);
      if (!run.ready && run.boost >= 1) { run.ready = true; run.events.push({ type: 'ready' }); }
    }
    run.events.push({ type: 'neon', passed: gate.passed });
  }
  const lane = LANE_X.indexOf(gate.x);
  const jump = 1 + (((run.seed >>> 0) + ++gate.serial * 17) % 3);
  gate.x = LANE_X[(lane + jump) % 4];
  gate.z += Math.max(18300, run.cruise * 1.92);
  return crossed;
}

export function drawGate(c, x, y, scale, clip, t, alpha) {
  const w = scale * 1040;
  if (w < 5 || y - w > clip) return;
  c.save();
  c.beginPath(); c.rect(x - w, y - w * 1.2, w * 2, Math.min(w * 1.35, clip - y + w * 1.2)); c.clip();
  c.translate(x, y); c.scale(w, w);
  c.globalAlpha = alpha;
  const arc = () => {
    c.beginPath(); c.moveTo(-.48, 0); c.lineTo(-.48, -.6);
    c.lineTo(-.26, -.86); c.lineTo(.26, -.86); c.lineTo(.48, -.6); c.lineTo(.48, 0);
    c.stroke();
  };
  c.strokeStyle = '#052643'; c.lineWidth = .13; arc();
  c.strokeStyle = '#1bfbde'; c.lineWidth = .074; arc();
  c.strokeStyle = '#dffeff'; c.lineWidth = .021;
  c.setLineDash([.17, .08]); c.lineDashOffset = -t * .42; arc(); c.setLineDash([]);
  c.fillStyle = '#5bffdc40'; c.fillRect(-.46, -.12, .92, .14);
  c.fillStyle = '#faff95';
  for (let i = 0; i < 2; i++) {
    const dy = -.35 - .15 * i + Math.sin(t * 5) * .034;
    c.beginPath(); c.moveTo(-.22, dy); c.lineTo(0, dy - .13); c.lineTo(.22, dy);
    c.lineTo(.22, dy + .09); c.lineTo(0, dy - .04); c.lineTo(-.22, dy + .09); c.fill();
  }
  c.restore();
}

export function aurora(c, v, t, pan) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const h = v.horizon;
  for (let band = 0; band < 3; band++) {
    const g = c.createLinearGradient(0, 0, 0, h * .72);
    g.addColorStop(0, '#00000000'); g.addColorStop(1, ['#2df0e547', '#ff31993a', '#9c6bff56'][band]);
    c.fillStyle = g; c.beginPath(); c.moveTo(-10, -10);
    for (let i = -1; i <= 41; i++) {
      const f = i / 40;
      c.lineTo(f * v.w, h * (.27 + .11 * band + .14 * Math.sin(f * 7 + t * .5 + band + pan * .001)));
    }
    c.lineTo(v.w + 10, -10); c.fill();
  }
  c.restore();
}
