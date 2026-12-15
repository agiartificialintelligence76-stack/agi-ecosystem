const stops = [
  ['LUNAR', '#5edcff', '#ab6aff'],
  ['SUNRISE', '#ffce4b', '#ff5f94'],
  ['AURORA', '#60ffbb', '#24a3fe'],
  ['SUPERNOVA', '#ef74ff', '#ff643a'],
];

export function tourNote(i) { return i % 6 === 2; }
export function beginTour() { return { stars: 0, tried: 0, venues: 0, streak: 0, best: 0, hits: 0 }; }

// Four gold notes per audition. Three perfect heads earn a new venue.
// Deliberately independent of the chart score so all old records still count.
export function audition(tour, event) {
  if (!['hit', 'miss'].includes(event.type) || !tourNote(event.note.i)) return false;
  if (event.kind === 'perfect') {
    tour.hits |= 1 << tour.tried;
    tour.stars++;
  }
  tour.tried++;
  if (tour.tried < 4) return false;
  const win = tour.stars >= 3;
  if (win) {
    tour.venues++;
    tour.best = Math.max(tour.best, ++tour.streak);
  } else tour.streak = 0;
  tour.hits = tour.tried = tour.stars = 0;
  return win;
}

export function gold(c, x, y, r, lit) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, d = i % 2 ? r * .54 : r;
    c.lineTo(x + d * Math.sin(a), y - d * Math.cos(a));
  }
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, r * .23);
  c.strokeStyle = '#1c0b38'; c.stroke();
  c.fillStyle = lit ? '#ffcf28' : '#645284'; c.fill();
  c.lineWidth = 1; c.strokeStyle = lit ? '#fffac7' : '#b9b6da'; c.stroke();
}

export function festival(c, L, tour, beat, reduced) {
  const [name, a, b] = stops[tour.venues % stops.length];
  const t = reduced ? 0 : beat;
  const { x, y, h } = L.her;
  const radius = Math.min(h * .46, L.w * .21);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.translate(x, y - h * .52);
  // A broken circular truss and moving banks of LED bars surrounding the singer.
  for (const sign of [-1, 1]) {
    c.save(); c.scale(sign, 1);
    const g = c.createLinearGradient(0, -radius, 0, radius);
    g.addColorStop(0, a); g.addColorStop(1, b);
    c.strokeStyle = g;
    for (let i = 0; i < 34; i++) {
      const angle = (i / 33 - .5) * 2.05;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const r = radius * (.86 + .07 * Math.cos(t * .65));
      const len = radius * (.16 + .14 * Math.sin(t * 1.7 - i * .42));
      c.globalAlpha = .5;
      c.lineWidth = radius * .035;
      c.beginPath(); c.moveTo(dx * r, dy * r); c.lineTo(dx * (r + len), dy * (r + len)); c.stroke();
    }
    for (let j = 0; j < 5; j++) {
      c.fillStyle = j % 2 ? a : b;
      c.globalAlpha = .105;
      const sx = radius * (1 + j * .13);
      const ex = radius * (1.7 + Math.sin(t * .35 + j * .24) + j * .32);
      c.beginPath(); c.moveTo(sx, h * .51); c.lineTo(ex, -h); c.lineTo(ex + radius * .5, -h); c.closePath(); c.fill();
    }
    c.restore();
  }
  c.restore();

  const y0 = L.wide ? L.her.y - 8 : L.stageY - 9;
  c.save(); c.translate(x, y0);
  const label = tour.tried === 0 && !tour.venues ? 'PERFECT 3 OF 4' : name + '  ' + (tour.venues + 1);
  c.scale(Math.min(1, (L.wide ? (L.w - L.nearW) / 2 : L.w) / 204), 1);
  c.fillStyle = '#140b30'; c.strokeStyle = a; c.lineWidth = 2;
  c.beginPath(); c.roundRect(-93, -13, 186, 26, 12); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 12px sans-serif';
  c.fillText(label, -35, 1, 100);
  for (let i = 0; i < 4; i++) {
    const x = 26 + i * 17;
    if (i < tour.tried && !(tour.hits & (1 << i))) {
      c.fillStyle = '#ff7096'; c.fillText('×', x, 1);
    } else gold(c, x, 0, 8, Boolean(tour.hits & (1 << i)));
  }
  c.restore();
}
