const TAU = Math.PI * 2;
export function lightCore(orbit, index) {
  if (orbit.mask === 7) return false;
  orbit.mask |= 1 << index;
  return orbit.mask === 7;
}

// A magnetic save fires only under the centre gap. A tilted table still drains.
export function repel(orbit, ball) {
  if (orbit.mask !== 7 || !ball.live || ball.vy <= 0 || Math.abs(ball.x - 287) > 39 ||
      ball.y < 1060 || ball.y >= 1082) return false;
  orbit.mask = 0;
  orbit.saves++;
  ball.vx = (ball.x - 287) * 8;
  ball.vy = -1480;
  // Pull the ball above the flippers before letting go.
  ball.y = 957;
  return true;
}

// A rotating miniature star system on the motherboard. Each planet tracks one bumper.
export function starfield(c, orbit, bumpers, time) {
  const { mask } = orbit;
  const colors = ['#6ae8ff', '#ff9ad4', '#ffcb59'];
  c.save();
  const nebula = c.createRadialGradient(287, 620, 40, 287, 620, 460);
  nebula.addColorStop(0, '#483ea855'); nebula.addColorStop(.6, '#2a649655'); nebula.addColorStop(1, '#3333ee00');
  c.fillStyle = nebula; c.fillRect(0, 120, 552, 940);
  c.globalAlpha = .52;
  for (let n = 0; n < 90; n++) {
    const x = (n * 181) % 500 + 34, y = (n * 83 + time * 6) % 812 + 164;
    c.fillStyle = n % 4 ? '#b8c3ff' : '#fff';
    c.fillRect(x, y, 2, 2);
  }
  c.translate(287, 662);
  for (let i = 0; i < 3; i++) {
    const a = time * (.38 + .2 * i) + i * 2.1;
    const radius = 93 + i * 54;
    const on = mask & (1 << i);
    c.save(); c.rotate(-.39 + i * .21);
    c.globalAlpha = on ? .85 : .33;
    c.strokeStyle = colors[i]; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, 0, radius, radius * .52, 0, 0, TAU); c.stroke();
    c.fillStyle = colors[i]; c.globalAlpha = on ? 1 : .65;
    c.beginPath(); c.arc(radius * Math.cos(a), radius * .52 * Math.sin(a), on ? 11 : 6, 0, TAU); c.fill();
    c.restore();
  }
  c.restore();

  c.save(); c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const b = bumpers[i], on = mask & (1 << i);
    c.strokeStyle = colors[i]; c.lineWidth = on ? 8 : 3;
    c.beginPath(); c.arc(b.x, b.y, 36, on ? 0 : time, on ? TAU : time + 4.2); c.stroke();
  }
  const armed = mask === 7;
  c.strokeStyle = armed ? '#65ffdc' : '#735483'; c.lineWidth = armed ? 10 : 4;
  c.beginPath(); c.moveTo(247, 1066); c.lineTo(327, 1066); c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = '900 17px sans-serif';
  c.strokeStyle = '#150f39'; c.lineWidth = 6;
  c.fillStyle = armed ? '#65ffdc' : '#c4bdff';
  const text = armed ? 'MAGNET READY' : 'LIGHT 3 CORES FOR SAVE';
  c.strokeText(text, 287, 819); c.fillText(text, 287, 819);
  c.restore();
}
