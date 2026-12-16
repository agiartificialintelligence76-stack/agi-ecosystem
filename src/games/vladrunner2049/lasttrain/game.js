import { el } from '../../kit/shell.js';
import { QUERY, TOUCH } from '../../kit/env.js';
import { paintCover } from '../../duet/illustration.js';
import { launch } from '../../duet/session.js';
import * as rules from './rules.js';
import { createScore } from './audio.js';
import { artUrl, sheets } from './characters.js';
import { drawFace } from './hud.js';
import { createRenderer } from './render.js';
import { drawVista } from './vista.js';
import { line, noise, poly } from './paint.js';
import './style.css';

const image = file => el('img', { src: artUrl(file), alt: '', draggable: 'false' });
const cast = { vlad: image(sheets.vlad), agi: image(sheets.agi) };
const portraits = image('lasttrain/faces');
const logo = image('title-logo');
let hero = QUERY.get('hero') === 'agi' ? 'agi' : 'vlad';

// The rain, neon reflections and passing overhead cables are separate planes.
const scene = {
  ready: Promise.all([logo, portraits, ...Object.values(cast)].map(img => img.decode())),
  draw(c, w, h, t, reduced, cover) {
    if (cover) paintCover(c, cover, w, h, true);
    else drawCast(c, w, h, t, reduced);
    rain(c, w, h, t);
  },
};

function drawCast(c, w, h, t, reduced) {
  const tall = w < h * .96;
  drawVista(c, w, h, 0, t, reduced);
  const height = tall ? Math.min(h * .69, w * 1.29) : Math.min(w * .66, h * 1.18);
  const x = w * (tall ? .51 : .716), top = tall ? h * .067 : Math.max(h * .055, h - .91 * height);
  const hue = hero === 'vlad' ? '#5bffff' : '#ff95ea';
  for (let i = 0; i < 21; i++) {
    const u = (noise(i*3.75) + t * (.15 + noise(i) * .18)) % 1;
    const edge = w * 1.55 * (1 - u) - w * .24;
    const y = h * (.3 + noise(i+3)*.6);
    line(c, i%3 ? '#ffc45e86' : '#8af8ffdc', i%3 ? 1.4 : 3, edge,y, edge + w*.2,y-h*.017);
  }
  const slant = h * .11;
  const cross = x + height * .05;
  poly(c, '#140f24b3',cross+slant,top, cross+slant+height*.2,top, cross-slant+height*.2,h,cross-slant,h);
  line(c, hue, 3, cross+slant,top, cross-slant,h);
  function portrait(id, offset, scale, glow) {
    const img = cast[id];
    const hh = height * scale, size = img.naturalWidth / 3;
    c.save();
    c.translate(x+offset*height, top + height*(1-scale)*.61);
    if (offset > 0) c.scale(-1,1);
    c.shadowColor = glow;
    c.shadowOffsetX = Math.ceil(height*.004);
    c.shadowOffsetY = -Math.ceil(height*.003);
    c.drawImage(img, 0, 0, size, size, -hh/2, 0, hh, hh);
    c.restore();
  }
  portrait(hero === 'vlad' ? 'agi' : 'vlad', .195, .86, '#ff764b');
  portrait(hero, -.135, 1, hue);
  const fade = c.createLinearGradient(0, tall ? h * .28 : h * .64, 0, tall ? h*.61 : h);
  fade.addColorStop(0,'#08091800');
  fade.addColorStop(1,tall ? '#080918' : '#080918c0');
  c.fillStyle = fade;
  c.fillRect(0,0,w,h);
}

function rain(c, w, h, t) {
  for (let i=0; i<125; i++) {
    const z = noise(i*6+2);
    const y = ((noise(i+5)+t*(.5+z*.8))%1)*h;
    const a = w*noise(i+1)-y*.45;
    const px = (a+w)%w;
    line(c, i%2 ? '#d9f4ff62' : '#a6dcff40',z*1.7,px,y,px+z*9,y-z*20);
  }
}

function select(track) {
  const row = el('div', 'lt-pick');
  const picks = Object.keys(cast).map(id => {
    const face = el('canvas', { width: 152, height: 152, 'aria-hidden': 'true' });
    drawFace(face.getContext('2d'), portraits, id, 'idle', face.width);
    const b = el('button', { type: 'button', 'aria-pressed': String(hero === id), onclick() {
      track().select();
      hero = id;
      picks.forEach(item => item.setAttribute('aria-pressed', String(item === b)));
    } }, face, id === 'agi' ? 'AGI-1' : 'Vlad');
    return b;
  });
  row.append(...picks);
  return row;
}

let impulse = null, tag;
const commands = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, Space: 'tag', KeyQ: 'tag' };
const controls = {
  bind(canvas, pad, playing) {
    const press = (e, cmd) => {
      if (e.button !== 0 || !playing()) return;
      e.preventDefault();
      impulse = cmd;
    };
    canvas.addEventListener('pointerdown', e => press(e, e.clientX < innerWidth/2 ? -1 : 1));
    function key(cmd, word, hint) {
      return el('button', { type: 'button', onpointerdown: e => press(e, cmd),
        onclick(e) { if (e.detail === 0 && playing()) impulse = cmd; } },
        el('span', null, word), !TOUCH && el('kbd', null, hint));
    }
    tag = key('tag', 'Tag', 'Space');
    pad.append(key(-1, '◀ Left', 'A'), tag, key(1, 'Right ▶', 'D'));
  },
  reset() { impulse = null; },
  key(code, repeat) {
    if (!(code in commands)) return false;
    if (!repeat) impulse = commands[code];
    return true;
  },
  read() { const cmd = impulse; impulse = null; return cmd; },
  paint(s) {
    if (tag.dataset.energy === String(s.echo)) return;
    tag.dataset.energy = s.echo;
    tag.style.setProperty('--charge', s.echo + '%');
    tag.setAttribute('aria-disabled', String(s.echo < 100));
    tag.firstChild.textContent = s.echo === 100 ? 'Tag in!' : 'Tag';
  },
};
const hint = TOUCH ? 'Tap the enemy’s half when STRIKE turns gold. Tap TAG at full energy.'
  : 'Press ← or → on gold, or click that half of the screen. Space tags in your partner.';
launch({
  id: 'vladrunner2049', edition: 'lasttrain', name: 'Vlad Runner 2049 · Last Train to the Spire',
  loading: 'Boarding…', rules, createRenderer, createScore, scene, controls, select, hero: () => hero,
  logo: () => el('h1', 'lt-logo', Object.assign(logo, { alt: 'Vlad Runner 2049' }), el('span', null, 'Last Train')),
  storyButton: 'Play story', go: 'Board the train', win: 'Back for seconds', loss: 'Off the rails',
  prologue: {
    chapter: '23:59  /  Neon Downpour', title: 'Dinner interrupted',
    art: () => image('story/01-dinner'),
    text: 'Halfway through dinner, the whole city forgot its name. The Archon’s taking our memories to the Spire. Catch that train.',
  },
  ending: () => image('story/15-noodles'),
  hint, guide: [
    ['Strike.', hint],
    ['Wait for white.', 'A last-second hit is perfect. Brutes take two hits. A missed swing breaks your chain.'],
    ['Tag in.', 'A full gauge lets your partner sweep both sides. Save it for a crowd or a boss.'],
    ['Make it home.', 'Beat the three bosses in Story. Endless and Daily Run keep going. Everyone gets the same daily train at midnight UTC.'],
  ],
  previous: ['mixtape', 'Mixtape'], location: s => rules.DISTRICTS[s.district].name,
  stats: s => [s.kills + ' KOs', s.perfects + ' perfect', s.bestChain + ' chain'],
  star: e => e.type === 'tag',
  line: s => s.status === 'won' ? 'we saved everyone’s memories. including the waiter’s. you still owe him for dinner.'
    : s.boss ? 'the big one looked smaller on the security feed.' : s.tags ? 'my turn to carry you. literally.' : 'the next train’s in twelve seconds. stretch.',
});
