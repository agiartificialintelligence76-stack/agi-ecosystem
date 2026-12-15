// The HUD and pause card use the level's regular treats, just like its star
// awards. Golden fish give bonus treats without advancing the star requirement.
export function runGoal(st, distance, best) {
  if (st.mode !== 'level') {
    if (!best) return { text: (100 - distance % 100) + ' m to ' + (Math.floor(distance / 100) + 1) * 100 };
    return { text: distance > best ? 'Best +' + (distance - best) + ' m' : best + 1 - distance + ' m to beat best' };
  }
  if (st.def.boss) return { stars: st.hits === 0 ? 3 : st.hits === 1 ? 2 : 1, text: 'on pace' };
  if (!st.treatsTotal) return { stars: 1, text: 'finish' };
  const two = Math.ceil(st.treatsTotal * 60 / 100);
  const three = Math.ceil(st.treatsTotal * 85 / 100);
  if (st.tn < two) return { stars: 2, text: (two - st.tn) + ' to go' };
  if (st.hits) return { stars: 2, text: 'on pace' };
  return { stars: 3, text: st.tn < three ? (three - st.tn) + ' to go' : 'on pace' };
}

export function drawGoal(g, goal, x, y, pics, inkText, blit) {
  const text = goal.stars ? goal.stars + '     ' + goal.text : goal.text;
  const size = text.length > 16 ? 19 : 23;
  g.save();
  g.font = size + 'px "Mochiy Pop One", sans-serif';
  const width = g.measureText(text).width + 28;
  const left = x - width;
  g.fillStyle = 'rgba(32,20,60,.81)';
  g.beginPath();
  g.roundRect(left, y - 20, width, 40, 20);
  g.fill();
  if (goal.stars) blit(g, pics.star, left + 45, y, .66);
  inkText(g, text, left + 14, y, size, '#fff5e6', { align: 'left', stroke: 1, drop: 1 });
  g.restore();
}

// The two portrait buttons stay useful in mid-air. Action names don't change
// in the input adapter, only their labels in the current jump.
export function updatePad(pad, st) {
  const p = st.P;
  const air = !p.ground && p.fly <= 0 && st.phase === 'run';
  const state = !air ? 'ground' : p.jumps < 2 ? 'again' : 'spent';
  if (pad.dataset.air === state) return;
  pad.dataset.air = state;
  pad.querySelector('.jump').textContent = state === 'again' ? 'DOUBLE' : 'JUMP';
  pad.querySelector('.duck').textContent = air ? 'DIVE' : 'DUCK';
}
