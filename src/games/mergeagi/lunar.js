// The chamber window. Positions are in logical jar units, independent of screen size.
export function lunar(g, sc) {
  const t = sc.reduced ? 0 : sc.time;
  const phase = (sc.game?.tideTicks || 0) / 72;
  const drift = sc.game?.tide || 0;
  const sky = g.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#130e36'); sky.addColorStop(.52, '#312261');
  sky.addColorStop(.78, '#a23e75'); sky.addColorStop(1, '#210d45');
  g.fillStyle = sky; g.fillRect(0, -20, 400, 600);
  g.save();
  g.translate(285 + drift * phase * 18, 220 + Math.cos(t * .56) * 6);
  g.rotate(-.32);
  // A ringed planet with a dark limb, latitude bands and a backlit crescent.
  const sun = g.createRadialGradient(-49, -46, 3, 0, 0, 91);
  sun.addColorStop(0, '#efaf87'); sun.addColorStop(.51, '#b45286');
  sun.addColorStop(.93, '#472975'); sun.addColorStop(1, '#ffc2ab');
  g.beginPath(); g.arc(0, 0, 91, 0, Math.PI * 2); g.fillStyle = sun; g.fill();
  g.save(); g.clip(); g.lineWidth = 9; g.strokeStyle = '#f3b2a325';
  for (let i = -3; i < 4; i++) {
    g.beginPath(); g.ellipse(0, i * 25 - 19, 120, 24, 0, 0, Math.PI); g.stroke();
  }
  g.restore();
  for (const r of [123, 130, 144]) {
    g.lineWidth = r === 130 ? 7 : 2; g.strokeStyle = '#ffdfb78c';
    const k = Math.acos(87 / r);
    g.beginPath(); g.ellipse(0, 0, r, r / 5, 0, -k, Math.PI + k); g.stroke();
  }
  g.restore();
  for (let i = 0; i < 54; i++) {
    const x = i * 331 % 403, y = 50 + i * 317 % 350;
    g.fillStyle = i % 7 === 0 ? '#f6edff' : '#d8e2ff85';
    const r = 1 + Math.sin(t * 2 + i * 7) * .55;
    g.fillRect(x, y, r * 1.7, r * 1.7);
    if (i % 7 === 0) { g.fillRect(x - 4, y, 10, 1); g.fillRect(x, y - 4, 1, 11); }
  }
  for (let layer = 0; layer < 3; layer++) {
    g.beginPath(); g.moveTo(-20, 580);
    for (let x = -25; x < 440; x += 17) {
      const y = 410 + 48 * layer + Math.sin(x * .024 + layer * 7) * 39 + Math.cos(x * .17) * 12;
      g.lineTo(x + drift * phase * (1 + layer) * 6, y);
    }
    g.lineTo(430, 580); g.closePath();
    g.strokeStyle = '#d579bc'; g.lineWidth = 2; g.stroke();
    g.fillStyle = ['#4f286d', '#2f1750', '#180f38'][layer]; g.fill();
  }
  if (phase && !sc.reduced) {
    g.fillStyle = '#96ffef'; g.globalAlpha = phase;
    for (let i = 0; i < 18; i++) {
      const x = ((i * 47 + (1 - phase) * 660) % 500) - 50;
      g.fillRect(drift < 0 ? 400 - x : x, i * 171 % 532, drift * 68, 2);
    }
  }
}
