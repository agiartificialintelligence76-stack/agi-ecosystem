// An optional courier route. Schedule each stop from the original course
// without advancing its random stream or modifying ranked distance or score.
const REACH = 114;
export function createPost() {
  return { letter: 750, height: 252, box: null, carried: false, total: 0,
    chain: 0, longest: 0, perfect: 0, round: 0, message: '', until: 0, delivery: null };
}

function nextStop(st, x, dropping) {
  // Avoid a dive in a pit, a spring or an obstacle. The generator always
  // looks 4200 px ahead. Try the next stretch if the current one is busy.
  const clearance = dropping ? 240 : 95;
  for (let i = 0; i < 17; i++, x += 95) {
    const blocked = st.gaps.some(([a,b]) => x > a-clearance && x < b+clearance)
      || st.obs.some(o => x > o.x-clearance && x < o.x+o.w+clearance)
      || st.springs.some(o => Math.abs(o.x-x) < clearance+100);
    if (!blocked) return x;
  }
  return null;
}

export function stepPost(st, ground) {
  const m = st.post;
  if (!m || st.phase !== 'run') return;
  const { x, t, P } = st;
  if (m.letter == null) {
    const offset = (Math.imul(m.round + 1, 2654435761) ^ st.seed) >>> 0;
    m.letter = nextStop(st, x + 1020 + offset % 350, false);
    m.height = 223 + offset % 92;
    return;
  }
  if (!m.carried) {
    if (Math.abs(x - m.letter) < REACH && Math.abs(ground - P.y + 82 - m.height) < 104 && !P.ground) {
      m.carried = true;
      m.message = '';
      m.until = 0;
      return 'catch';
    }
    if (x > m.letter + REACH) {
      m.letter = null;
      m.round++;
      m.chain = 0;
    }
    return;
  }
  if (m.box == null) {
    m.box = nextStop(st, x + Math.max(1050, st.v * 1.5), true);
    return;
  }
  const distance = Math.abs(m.box - x);
  if (distance < 216 && (P.duck || P.dive) && P.y <= ground + 4) {
    const perfect = distance <= 60;
    m.total++;
    m.chain++;
    m.longest = Math.max(m.chain, m.longest);
    if (perfect) m.perfect++;
    m.delivery = { x: m.box, start: t, perfect };
    m.message = (perfect ? 'Perfect!' : 'Posted!') + '  x' + m.chain;
    m.until = t + 1.1;
    m.round++;
    m.box = m.letter = null;
    m.carried = false;
    return perfect ? 'perfect' : 'post';
  }
  if (x > m.box + 216) {
    // Keep your parcel. A missed delivery costs only the combo.
    m.message = 'Try the next box';
    m.until = t + .8;
    m.box = null;
    m.chain = 0;
  }
}

export function postFeedback(st, ground, audio, input, fx, store) {
  const event = stepPost(st, ground);
  if (!event) return;
  const p = st.post;
  const x = st.x + 36, y = st.P.y - 72;
  if (event === 'catch') {
    audio.play('letter');
    fx.ring(x, y, '#fff5be', 90, .3, 7);
    return;
  }
  if (p.total > store.get('post-best', 0)) store.set('post-best', p.total);
  audio.play('gold');
  input.vibrate(event === 'perfect' ? 34 : 15);
  fx.confetti(x + 98, ground - 165, event === 'perfect' ? 46 : 20);
  fx.ring(x + 52, ground - 85, '#8affcc', 135, .44, 9);
}

export function postStats(m, store) {
  if (!m) return '';
  const best = Number(store.get('post-best', 0)) || 0;
  return '<span>Sky Post</span><b>' + m.total + ' sent / ' + best + ' best</b>' +
    (m.total ? '<span>Perfect / best chain</span><b>' + m.perfect + ' / ' + m.longest + '</b>' : '');
}
