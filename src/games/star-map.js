import '../styles/star-map.css';
import { GOALS, litGames } from './trophies.js';
import { SKY, locate } from './constellations.js';
import { GAMES } from './list.js';
import { createAudio } from './kit/audio.js';
import { settings } from './kit/store.js';

function make(tag, cls, text) {
  const e = document.createElement(tag);
  e.className = 'sm-' + cls;
  if (text) e.textContent = text;
  return e;
}

export function startMap() {
  const launch = document.querySelector('[data-star-map]');
  if (!launch || typeof HTMLDialogElement === 'undefined') return;
  const dialog = make('dialog', 'map');
  dialog.setAttribute('aria-label', 'Arcade star map');
  const head = make('div', 'head');
  const title = make('h2', 'title', 'Star map');
  const count = make('span', 'count');
  const close = make('button', 'close', '×');
  close.setAttribute('aria-label', 'Close star map');
  close.onclick = () => dialog.close();
  head.append(title, count, close);
  const intro = make('p', 'intro', 'Earn one star per game. Light a constellation to hear its song.');
  const sky = make('div', 'sky');
  const chart = make('div', 'chart');
  const pager = make('div', 'pager');
  const scene = make('span', 'scene');
  const prev = make('button', 'arrow', '‹');
  const next = make('button', 'arrow', '›');
  prev.setAttribute('aria-label', 'Previous constellation');
  next.setAttribute('aria-label', 'Next constellation');
  pager.append(prev, scene, next);
  sky.append(chart, pager);
  const details = make('div', 'details');
  const shot = make('img', 'shot');
  shot.alt = '';
  const desc = make('div', 'desc');
  const name = make('h3', 'name');
  const task = make('p', 'task');
  desc.append(name, task);
  const play = make('a', 'play', 'Play');
  details.setAttribute('aria-live', 'polite');
  details.append(shot, desc, play);
  const reward = make('div', 'reward');
  const line = make('p', 'line');
  const listen = make('button', 'listen', '♪ Play song');
  reward.append(line, listen);
  const foot = make('p', 'foot', 'Your stars stay on this device.');
  dialog.append(head, intro, sky, details, reward, foot);
  document.body.append(dialog);

  let lit, group, game, audio, timer;
  function stop() {
    clearTimeout(timer);
    timer = null;
    listen.textContent = settings.get().sound ? '♪ Play song' : 'Turn on sound & play';
  }
  function note(i, chord = false) {
    const n = group.notes[i];
    if (!settings.get().sound) return;
    audio ??= createAudio();
    audio.unlock();
    const freq = 440 * 2 ** ((n - 69) / 12);
    audio.tone({ freq, dur: .58, attack: .012, type: 'sine', vol: .15 });
    if (chord) audio.tone({ freq: freq / 2, dur: .82, type: 'triangle', vol: .09 });
  }
  // Two phrases follow the star path. The second plays it backwards one
  // octave up. Schedule only the current beat so closing the chart is quiet.
  listen.onclick = () => {
    if (timer != null) { stop(); return; }
    if (!settings.get().sound) settings.set({ sound: true });
    const eighth = 30000 / [94,110,128,118,86,116,126][SKY.indexOf(group)];
    const root = 440 * 2 ** ((group.notes[0] - 69) / 12);
    const stars = chart.querySelectorAll('button');
    let step = 0;
    const beat = () => {
      if (!settings.get().sound || !dialog.open || step >= 32) { stop(); return; }
      const j = step % 16;
      const pos = Math.floor(j * group.path.length / 16);
      const i = group.path[step < 16 ? pos : group.path.length - 1 - pos];
      if (j % 2 === 0 || j === 7 || j === 13) {
        note(i, j % 4 === 0);
        if (step >= 16) audio.tone({ freq: 880 * 2 ** ((group.notes[i] - 69) / 12), type: 'sine', dur: .25, vol: .055 });
        stars[i].classList.add('is-singing');
        setTimeout(() => stars[i].classList.remove('is-singing'), eighth * .88);
      }
      if (j % 4 === 0) {
        audio.tone({ freq: root / (j === 8 ? 3 : 4), dur: eighth * .003, type: 'triangle', vol: .14 });
        audio.tone({ freq: 130, slide: 46, dur: .16, vol: .1 });
      } else if (j % 2 === 1) {
        audio.noise({ type: 'highpass', filter: 7400, dur: .06, vol: .03 });
      }
      step++;
      timer = setTimeout(beat, eighth);
    };
    beat();
    listen.textContent = 'Stop';
  };
  settings.on(() => { if (!settings.get().sound || !timer) stop(); });

  function select(id) {
    game = id;
    const info = GAMES[id];
    name.textContent = info.name;
    task.textContent = (lit.has(id) ? '★ Earned · ' : '') + GOALS[id];
    shot.src = '/images/games/' + id + '.webp';
    play.href = info.path;
    play.setAttribute('aria-label', 'Play ' + info.name);
    chart.querySelectorAll('button').forEach((b,i) => b.setAttribute('aria-pressed', String(group.games[i] === id)));
  }

  function paint(id) {
    stop();
    ({ group, game } = locate(id, lit));
    const done = group.games.every(g => lit.has(g));
    const number = SKY.indexOf(group) + 1;
    scene.textContent = number + ' / ' + SKY.length + '   ·   ' + group.name;
    dialog.style.setProperty('--star-color', group.color);
    reward.hidden = !done;
    line.textContent = 'AGI-1   “' + group.message + '”';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 360 214');
    svg.setAttribute('aria-hidden', 'true');
    group.path.slice(1).forEach((j, i) => {
      const k = group.path[i];
      const edge = document.createElementNS(ns, 'path');
      edge.setAttribute('d', 'M' + group.points[k] + 'L' + group.points[j]);
      if (lit.has(group.games[j]) && lit.has(group.games[k])) edge.classList.add('is-lit');
      svg.append(edge);
    });
    chart.replaceChildren(svg);
    group.games.forEach((g,i) => {
      const [x,y] = group.points[i];
      const b = make('button', 'node', lit.has(g) ? '★' : '✦');
      b.classList.toggle('is-lit', lit.has(g));
      b.setAttribute('aria-label', GAMES[g].name + (lit.has(g) ? ' · Earned' : ' · ' + GOALS[g]));
      b.title = GAMES[g].name;
      const image = make('img', 'thumb');
      image.alt = '';
      image.src = '/images/games/' + g + '.webp';
      b.replaceChildren(image, make('span', 'spark', lit.has(g) ? '★' : '✦'));
      b.style.left = x / 360 * 100 + '%';
      b.style.top = y / 214 * 100 + '%';
      b.onclick = () => { stop(); select(g); note(i); };
      chart.append(b);
    });
    select(game);
  }
  function move(dir) {
    const g = SKY[(SKY.indexOf(group) + dir + SKY.length) % SKY.length];
    paint(g.games.find(id => !lit.has(id)) || g.games[0]);
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  dialog.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const games = group.games;
    const index = (games.indexOf(game) + (e.key === 'ArrowLeft' ? -1 : 1) + games.length) % games.length;
    const b = chart.querySelectorAll('button')[index];
    b.focus();
    b.click();
  });
  function sync() {
    lit = new Set(litGames());
    count.textContent = lit.size + ' / ' + Object.keys(GOALS).length;
    launch.textContent = '✦  Star map   ' + count.textContent;
    intro.textContent = lit.size === Object.keys(GOALS).length ? 'Every star lit. All seven songs are yours. ✦'
      : 'Earn one star per game. Light a constellation to hear its song.';
    if (dialog.open) paint(game);
  }
  function open(id) {
    sync();
    paint(id);
    dialog.showModal();
  }
  const follow = () => {
    const id = location.hash.slice('#stars-'.length);
    if (location.hash.startsWith('#stars-') && Object.hasOwn(GOALS, id)) open(id);
  };
  dialog.addEventListener('close', () => {
    stop();
    if (location.hash.startsWith('#stars-')) history.replaceState(null, '', location.pathname + location.search);
    launch.focus({ preventScroll: true });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('pageshow', sync);
  addEventListener('storage', e => { if (!e.key || e.key.startsWith('agi_arcade:star:')) sync(); });
  addEventListener('hashchange', follow);
  launch.onclick = () => open(game);
  launch.hidden = false;
  sync();
  follow();
}
