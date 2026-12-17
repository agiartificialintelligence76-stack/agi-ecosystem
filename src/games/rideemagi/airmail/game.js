import { el } from '../../kit/shell.js';
import { TOUCH } from '../../kit/env.js';
import { paintCover } from '../../duet/illustration.js';
import { launch } from '../../duet/session.js';
import * as rules from './rules.js';
import { createScore } from './audio.js';
import { createRenderer } from './render.js';
import { drawVista } from './vista.js';
import { envelope, line, poly, shine, INK, RED, PAPER, SUN } from './paint.js';
import riders from './courier.webp';
import '../fonts.css';
import './style.css';

const kitty = el('img', { src: riders, alt: '' });
// Use the airborne pose on the postage stamp and the alert riding pose
// behind the guide. Both come from the same sheet as the playable pair.
function postmark() {
  const mark = el('canvas', { width: 512, height: 352, 'aria-hidden': 'true' });
  mark.getContext('2d').drawImage(kitty,1024,0,512,352,0,0,512,352);
  return mark;
}

const scene = {
  ready: kitty.decode(),
  draw(c, w, h, t, reduced, cover) {
    if (cover) {
      const bottom = paintCover(c, cover, w, h, false);
      const water = Math.min(bottom - 2, h * .95);
      c.save();
      c.lineCap = 'round';
      for (let i = 1; i <= 56; i++) {
        const x = ((i * .618 + t * .038) % 1) * w;
        const y = water + (i * .429 % 1) * (h - water);
        if (bottom > h && x > .45 * w) continue;
        c.globalAlpha = .36 + .26 * Math.sin(i + 3 * t);
        line(c, '#94f8fc', 1 + i % 3, x, y, x + 7 + (i * 23) % 34, y);
        if (i % 5 === 0) shine(c, x, y, 2.5 + 2 * Math.sin(t * 4 + i));
      }
      c.restore();
      if (bottom >= h * .92) return;
    } else drawRiders(c, w, h, t, reduced);
    pennants(c, w, h, t);
  },
};

function drawRiders(c, w, h, t, reduced) {
  drawVista(c, w, h, 0, t, reduced, t * 75);
  const tall = w < .96 * h;
  const size = tall ? Math.min(w * .83, h * .53) : Math.min(w * .46, h * .85);
  const x = w * (tall ? .51 : .722), y = (tall ? h * .295 : h * .48);
  c.save();
  c.translate(x, y);
  c.scale(size/400, size/400);
  c.lineCap = 'round'; c.lineJoin = 'round';
  // Lost letters ride the updraft behind the folded wing.
  for (let i = 0; i < 7; i++) {
    const k = (i / 7 + t * .093) % 1;
    envelope(c, -135 - 505 * k, 72 + 190*k + 54*Math.sin(k*10+t), 45-21*k, k*5+t*.44);
  }
  c.translate(0, 13 * Math.sin(t*1.78));
  c.rotate(-.075 + .035*Math.cos(t*1.78));
  poly(c, '#b5dbef', [-204,54,251,71,-120,112], INK, 5);
  poly(c, '#fffdf4', [-194,57,204,71,-167,72]);
  poly(c, RED, [-180,57,-165,58,-127,96,-141,96]);
  c.save();
  c.shadowColor = '#fffef0'; c.shadowOffsetX = -3; c.shadowOffsetY = 2;
  c.drawImage(kitty, 0,352,512,352, -204,-186,400,275);
  c.restore();
  poly(c, '#95bed7', [-131,95,251,71,-96,137],INK,5);
  poly(c, PAPER, [-96,95,251,71,-199,156],INK,5);
  poly(c, '#ffd47e', [-186,151,184,82,-170,137]);
  for(let i=0;i<2;i++) {
    const a=-85+i*37;
    poly(c, i?'#2871aa':RED,[a,97,a+20,96,a-50,126-i*7,a-77,132-i*7]);
  }
  line(c, '#fff', 3, -88,98, 200,77);
  for(let i=0;i<6;i++){
    const angle=i*1.047+t*.19;
    shine(c,Math.cos(angle)*214,Math.sin(angle)*188,10+6*Math.sin(4*t+i),i%2?SUN:PAPER);
  }
  c.restore();
}

function pennants(c, w, h, t) {
  // Red and blue harbor pennants strung between the two sides of the pier.
  const count = Math.max(7, Math.floor(w/64));
  const sag = k => h*(.88 + .103*Math.sin(Math.PI*k));
  for(let i=0;i<count;i++) {
    const x0=i*w/count, x1=(i+1)*w/count, a=sag(i/count), b=sag((i+1)/count);
    line(c,INK,3,x0,a,x1,b);
    const tip = x0+(x1-x0)*.38+Math.sin(i*.6+t*4)*5;
    poly(c,[PAPER,RED,SUN,'#228fb6'][i%4],[x0+4,a+1,x1-4,b+1,tip,a+46+Math.sin(i*.6+t*4)*4],INK,2.5);
  }
}

const keys = new Set(), pointers = new Set();
let wantBoost = false, gustBtn = null;
const boostKeys = ['KeyE', 'KeyW', 'ArrowUp', 'ShiftLeft', 'ShiftRight'];
const controls = {
  bind(canvas, pad, playing) {
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !playing()) return;
      e.preventDefault();
      pointers.add(e.pointerId);
      canvas.setPointerCapture(e.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(name, e => pointers.delete(e.pointerId));
    }
    addEventListener('keyup', e => keys.delete(e.code));
    gustBtn = el('button', {
      type: 'button', class: 'am-gust',
      onpointerdown(e) {
        if (e.button !== 0 || !playing()) return;
        e.preventDefault();
        e.stopPropagation();
        wantBoost = true;
      },
      onclick(e) { if (e.detail === 0 && playing()) wantBoost = true; },
    }, el('span', null, 'Gust'), !TOUCH && el('kbd', null, 'E'));
    pad.append(gustBtn);
  },
  key(code, repeat) {
    if (boostKeys.includes(code)) {
      if (!repeat) wantBoost = true;
      return true;
    }
    if (!['Space', 'ArrowDown', 'KeyS'].includes(code)) return false;
    if (!repeat) keys.add(code);
    return true;
  },
  read() {
    const held = !!(keys.size || pointers.size);
    if (wantBoost) {
      wantBoost = false;
      return { held, boost: true };
    }
    return held;
  },
  paint(s) {
    if (!gustBtn) return;
    const ready = s.slipstream >= rules.SLIPSTREAM_MAX && s.boost <= 0;
    const live = s.boost > 0;
    const pct = live ? Math.round((s.boost / rules.BOOST_TIME) * 100) : Math.round(s.slipstream || 0);
    const key = (live ? 'L' : ready ? 'R' : 'C') + pct;
    if (gustBtn.dataset.state === key) return;
    gustBtn.dataset.state = key;
    gustBtn.dataset.ready = ready ? '1' : '0';
    gustBtn.dataset.live = live ? '1' : '0';
    gustBtn.setAttribute('aria-disabled', String(!ready));
    gustBtn.firstChild.textContent = live ? 'Skystream!' : ready ? 'Gust ready!' : 'Stream ' + pct + '%';
  },
  reset() { keys.clear(); pointers.clear(); wantBoost = false; },
};
const hint = (TOUCH ? 'Hold' : 'Hold Space or click and hold') + ' when the pin turns gold. Release to glide; tap Gust (or E) when Skystream fills!';
const stamp = () => el('div', 'am-postage', postmark(),
  el('b', null, 'SUNBELL', el('br'), 'POST'));
launch({
  id: 'rideemagi', edition: 'airmail', name: 'Ride ’Em, AGI! · Airmail Express',
  loading: 'Sorting letters…', rules, createRenderer, createScore, scene, controls,
  logo: () => el('h1', 'am-logo', el('span', null, 'Ride ’Em,'), el('strong', null, 'AGI!'),
    el('small', null, 'Airmail Express')),
  storyButton: 'Play story', go: 'Take off', win: 'Special delivery!', loss: 'Out of lives',
  prologue: {
    chapter: 'Sunbell Post  /  07:00', title: 'One last letter', art: stamp,
    text: 'A birthday card for “the fluffiest cat on Moonlight Pier.” No address, just a paw print. We’ll ask around on our route.',
  },
  ending: stamp, hint, guide: [
    ['Dive.', hint],
    ['Hit the stripes.', 'Land on a red awning to deliver a letter. Aim for its center to charge twice as fast.'],
    ['Catch a rush.', 'Five stamps give six seconds of double points and protection. Heart treats restore a life. Watch out for chimneys and gaps!'],
    ['Skystream Gust.', 'Glide high and chain clean dives to fill the Skystream gauge, then press E (or tap Gust) for an updraft lift, bonus points and a wide letter magnet sweep!'],
    ['Fly farther.', 'Story takes you across three towns. Endless and Daily Run keep going. The shared route changes at midnight UTC.'],
  ],
  previous: ['koi', 'Koi'], location: s => rules.ROUTES[s.route],
  stats: s => ['Rank ' + rules.airmailGrade(s), s.deliveries + ' delivered', s.perfects + ' perfect', s.bestChain + ' chain'],
  star: (e, s) => e.type === 'delivery' && s.chain === 3,
  line: s => s.status === 'won' ? 'the paw print matched my pilot. happy birthday, fluffball.'
    : s.bestChain > 7 ? 'eight lives left and a spotless attendance record.' : s.deliveries ? 'the cat has requested a softer landing. in writing.' : 'wait for the gold pin. trust the paws.',
});
