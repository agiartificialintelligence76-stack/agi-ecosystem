const PERIOD = 26;
export function openGrid(seed) {
  return { seed, round: 0, captures: 0, clock: 0, pads: [], pulse: 0, color: '#46caf1' };
}

// Two terminals share a power supply. Commit to one before they cycle.
export function advanceGrid(grid, p, dt) {
  grid.pulse = Math.max(0, grid.pulse - dt);
  grid.clock -= dt;
  if (grid.clock <= 0) {
    grid.clock += PERIOD;
    const angle = grid.round++ === 0 ? -.48 : (grid.seed % 17) * .37 + grid.round * 2.4;
    grid.pads = ['purge', 'heart'].map((kind, i) => ({
      x: p.x + Math.cos(angle) * (i ? -70 : 70), y: p.y + Math.sin(angle) * (i ? -70 : 70),
      kind, fill: 0,
    }));
  }
  for (const pad of grid.pads) {
    const near = (pad.x - p.x) ** 2 + (pad.y - p.y) ** 2 <= 28 ** 2;
    pad.fill = Math.max(0, pad.fill + (near ? dt : -2 * dt));
    if (pad.fill >= 1.25) {
      grid.captures++; grid.pads = []; grid.pulse = .8;
      grid.color = pad.kind === 'heart' ? '#ff638a' : '#54ffdf';
      grid.x = pad.x; grid.y = pad.y;
      return pad;
    }
  }
  return null;
}

const TAU = Math.PI * 2;
export function drawGrid(c, sim, W, H, ox, oy, S, reduced) {
  const grid = sim.grid;
  const t = reduced ? 0 : sim.t;
  c.save(); c.translate(ox, oy); c.scale(S, S);
  const cell = 112;
  const x0 = Math.floor(-ox / S / cell), y0 = Math.floor(-oy / S / cell);
  // Broad power conduits scrolling underneath the server tiles.
  c.globalAlpha = .18;
  for (let i = x0 - 1; i <= x0 + W / S / cell + 1; i++) {
    for (let j = y0 - 1; j <= y0 + H / S / cell + 1; j++) {
      const x = i * cell, y = j * cell;
      c.fillStyle = grid.color;
      c.fillRect(x + 8, y, 2, cell); c.fillRect(x + 13, y, 1, cell);
      c.fillRect(x, y + 8, cell, 2);
      c.fillRect(x + 2, y + 2, 17, 17);
      c.fillStyle = '#0f1135'; c.fillRect(x + 6, y + 6, 9, 9);
      c.fillStyle = '#befffe';
      c.fillRect(x + ((t * 50 + Math.abs(i * j) * 39) % cell), y + 7, 7, 4);
    }
  }
  c.globalAlpha = 1;
  if (grid.pulse && !reduced) {
    c.globalAlpha = grid.pulse; c.strokeStyle = grid.color; c.lineWidth = 7;
    c.beginPath(); c.arc(grid.x, grid.y, (.8 - grid.pulse) * 320, 0, TAU); c.stroke();
    c.globalAlpha = 1;
  }
  for (const pad of grid.pads) {
    const heal = pad.kind === 'heart', color = heal ? '#ff7492' : '#52ffda';
    c.save(); c.translate(Math.round(pad.x), Math.round(pad.y));
    c.fillStyle = color + '26'; c.strokeStyle = color;
    c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.fill(); c.stroke();
    for (let i = 0; i < 10; i++) {
      c.fillStyle = color;
      const a = i * TAU / 10 + t * .8;
      c.fillRect(Math.round(Math.cos(a) * 32) - 1, Math.round(Math.sin(a) * 32) - 1, 3, 3);
    }
    c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 25, -TAU / 4, TAU * (pad.fill / 1.25 - .25)); c.stroke();
    c.fillStyle = '#090e2f'; c.fillRect(-32, 32, 64, 15);
    c.fillStyle = color; c.textAlign = 'center'; c.font = 'bold 9px monospace';
    c.fillText(pad.fill ? Math.floor(pad.fill * 80) + '%' : heal ? 'HOLD +30 HP' : 'HOLD PURGE', 0, 43);
    if (heal) { c.fillRect(-3, -10, 6, 20); c.fillRect(-10, -3, 20, 6); }
    else {
      c.beginPath(); c.moveTo(7, -13); c.lineTo(-9, 2); c.lineTo(-1, 2);
      c.lineTo(-6, 13); c.lineTo(10, -3); c.lineTo(2, -3); c.fill();
    }
    c.restore();
  }
  c.restore();
}
