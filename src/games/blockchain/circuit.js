// Neon backplane and copper traces. The charged pads are drawn before blocks and ghost pieces.
export function backplane(g, L, t) {
  const { W, H, C, gx, gy } = L;
  const sky = g.createLinearGradient(0, 0, W, H);
  sky.addColorStop(0, '#124655'); sky.addColorStop(.4, '#0b152b');
  sky.addColorStop(.76, '#161935'); sky.addColorStop(1, '#3f204a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(gx + C * 4, gy + C * 4);
  const far = Math.hypot(W, H);
  for (let side = 0; side < 4; side++) {
    g.rotate(Math.PI / 2);
    for (let i = -8; i <= 8; i++) {
      const x = i * C * .42, y = (4.38 + (i * i % 9) * .15) * C;
      g.strokeStyle = i % 2 ? '#5cdcd033' : '#a88aff32'; g.lineWidth = C * .04;
      g.beginPath(); g.moveTo(x, C * 4); g.lineTo(x, y);
      g.lineTo(x * 2, y + Math.abs(x)); g.lineTo(x * 2, far); g.stroke();
      g.fillStyle = '#90e6fa4a';
      g.fillRect(x - 3, y - 3, 6, 6);
      if (i % 3 === 1) {
        g.fillStyle = '#93f6ff85';
        g.fillRect(x * 2 - 1, y + Math.abs(x) + (t * 38 + i * 73) % 280, 2, C * .55);
      }
    }
  }
  g.restore();
}

export function sockets(g, L, se, t) {
  const { gx, gy, C } = L;
  g.save();
  g.translate(gx, gy); g.scale(C, C);
  g.lineWidth = .024; g.strokeStyle = '#79ebeb37';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    if (se.s.board[y * 8 + x]) continue;
    g.fillStyle = (x >> 1) % 2 === (y >> 1) % 2 ? '#1049586a' : '#16305f66';
    g.fillRect(x + .055, y + .055, .89, .89);
    g.beginPath(); g.moveTo(x + .09, y + .33); g.lineTo(x + .09, y + .09);
    g.lineTo(x + .33, y + .09); g.stroke();
    g.fillStyle = '#86e0eb42'; g.fillRect(x + .47, y + .47, .06, .06);
  }
  g.strokeStyle = '#65fdeb'; g.lineWidth = .045;
  g.strokeRect(-.04, -.04, 8.08, 8.08);
  if (se.s.sockets?.length === 2) {
    const [a, b] = se.s.sockets;
    const ax = a % 8 + 0.5, ay = (a >> 3) + 0.5;
    const bx = b % 8 + 0.5, by = (b >> 3) + 0.5;
    // Luminous conduit beam linking both power sockets
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(63, 240, 195, 0.35)';
    g.lineWidth = 0.22;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, by); g.lineTo(bx, by); g.stroke();
    g.setLineDash([0.22, 0.16]); g.lineDashOffset = -1.6 * t;
    g.strokeStyle = '#fff495';
    g.lineWidth = 0.08;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, by); g.lineTo(bx, by); g.stroke();
    g.restore();
  }
  for (const i of se.s.sockets || []) {
    g.save(); g.translate(i % 8 + .5, (i >> 3) + .5);
    const pulse = 0.5 + 0.5 * Math.sin(4.5 * t + i);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 0.62);
    grd.addColorStop(0, `rgba(101, 253, 235, ${0.42 + pulse * 0.25})`);
    grd.addColorStop(1, 'rgba(101, 253, 235, 0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(0, 0, 0.62, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#146f82';
    g.beginPath(); g.arc(0, 0, .37 + .035 * Math.sin(4 * t), 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff495';
    g.beginPath(); g.moveTo(.13, -.32); g.lineTo(-.22, .06); g.lineTo(-.02,.06);
    g.lineTo(-.13,.32); g.lineTo(.21,-.07); g.lineTo(.03,-.07); g.fill();
    g.restore();
  }
  g.restore();
}
