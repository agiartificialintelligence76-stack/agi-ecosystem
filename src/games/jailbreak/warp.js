const TAU = Math.PI * 2;
export function gateX(s) { return s.W * (.5 + .31 * Math.sin(s.playT * .71 + s.warps * 2)); }
const gateY = s => s.paddle.y - Math.min(127, s.paddle.y * .25);

// A return must cross from below. Interpolate the crossing, never sample just the last frame.
export function warp(s, ball) {
  const y = gateY(s);
  if (s.playT < s.warpReady || ball.py < y || ball.y >= y) return null;
  const u = (ball.py - y) / (ball.py - ball.y);
  const x = ball.px + (ball.x - ball.px) * u;
  if (Math.abs(x - gateX(s)) > 44) return null;
  s.warps++; s.warpReady = s.playT + 3;
  s.fx.fire = Math.max(s.fx.fire, 1.4);
  return { x, y, n: s.warps };
}

export function tunnel(c, s, accent, reduced) {
  c.save();
  const time = reduced ? 0 : s.levelT;
  c.translate(s.W / 2, s.paddle.y * .54);
  const color = s.fx.fire > 0 ? '#ff9258' : accent;
  const fog = c.createRadialGradient(0, 0, 15, 0, 0, s.W * .75);
  fog.addColorStop(0, '#060725bb'); fog.addColorStop(1, '#26357933');
  c.fillStyle = fog; c.fillRect(-s.W / 2, -s.H, s.W, s.H * 2);
  c.strokeStyle = color;
  for (let i = 0; i < 13; i++) {
    const q = (i + time * .65) % 13 / 13;
    const r = 34 + q * q * 470;
    c.globalAlpha = .065 + q * .16;
    c.lineWidth = 1 + q * 2;
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j + .5) * TAU / 8 + .29 * q;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.stroke();
  }
  c.globalAlpha = .36; c.fillStyle = color;
  for (let i = 0; i < 32; i++) {
    const r = 25 + ((time * 49 + i * 71) % 410);
    c.fillRect(Math.cos(i * 14) * r, Math.sin(i * 14) * r, 2, 3);
  }
  c.restore();

  c.save(); c.lineWidth = 3;
  if (s.playT < s.warpReady) {
    const age = 3 + s.playT - s.warpReady;
    if (age < .84 && !reduced) {
      c.globalAlpha = .84 - age; c.strokeStyle = '#ffb653';
      c.beginPath(); c.arc(s.warpOrigin.x, s.warpOrigin.y, 25 + age * 230, 0, TAU); c.stroke();
    }
  } else {
    c.translate(gateX(s), gateY(s));
    c.fillStyle = '#f7ad3538'; c.strokeStyle = '#ffcd64';
    c.beginPath(); c.ellipse(0, 0, 44, 13, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#fffbd1'; c.lineWidth = 4;
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(side * 54, 10); c.lineTo(side * 45, 0); c.lineTo(side * 54, -10); c.stroke();
    }
    c.fillStyle = '#ffdd71'; c.font = '900 11px sans-serif'; c.textAlign = 'center';
    c.fillText('↑ WARP ' + s.warps, 0, 4);
  }
  c.restore();
}
