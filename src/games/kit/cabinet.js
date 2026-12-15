// Fixed-step arcade runner. A title uses the game's own bot with a disposable
// state. A new player always gets a fresh simulation, even mid-demonstration.
import { GAMES } from '../list.js';
import { createShell, el } from './shell.js';
import { award } from '../trophies.js';
import { DEMO, SEED, REDUCED } from './env.js';
import { pointer } from './input.js';
import { fmt } from './fx.js';
import './cabinet.css';

const DT = 1 / 60;
const utc = () => new Date().toISOString().slice(0, 10);
const dailySeed = (date, id) => [...date + id].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const freeSeed = () => SEED || crypto.getRandomValues(new Uint32Array(1))[0] || 1;

function logo(name) {
  let split = 0;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === ' ' && Math.abs(i - name.length / 2) < Math.abs(split - name.length / 2)) split = i;
  }
  const rows = split && name.length > 7 ? [name.slice(0, split), name.slice(split + 1)] : [name];
  return el('h1', { class: 'ak-logo', 'aria-label': name }, rows.map((l, i) => {
    const node = el('span', 'ak-logo-line' + (i ? ' is-accent' : ''), l);
    node.style.setProperty('--letters', Math.max(6, l.length));
    return node;
  }));
}

export function mount(root, id, game) {
  const { name, path } = GAMES[id];
  const { info } = game;
  let s, day, clock, debt, paid, finishAt, lastHint;
  const shell = createShell({
    game: id, name, saveId: 'rework:' + id, root, liveTitle: true, howTo: info,
    onPause: () => game.input(s, { type: 'blur' }),
    onResume: resetClock, onRestart: () => play(day), onQuit: menu,
  });
  root.classList.add('ak-cabinet');
  root.style.setProperty('--ak-accent', info.accent);
  root.style.setProperty('--ak-bg', info.bg);
  const score = shell.chip('Score', 0, { accent: true });
  const daily = shell.chip('', 'Daily');
  const canvas = el('canvas', { tabindex: 0, 'aria-label': name + '. ' + info.hint });
  const ctx = canvas.getContext('2d', { alpha: false });
  const hint = el('div', 'ak-run-hint');
  const board = el('div', 'ak-board', canvas);
  const guide = el('aside', 'ak-run-guide',
    el('span', 'ak-run-label', info.title), el('h2', null, name),
    el('p', null, info.line),
    el('dl', null, info.keys.map(([key, act]) => el('div', null, el('dt', null, key), el('dd', null, act)))),
    el('p', 'ak-run-goal', '★  ' + info.goal));
  guide.style.setProperty('--longest', Math.max(6, ...name.split(' ').map(w => w.length)));
  const caption = el('div', 'ak-run-caption', el('strong', null, name), el('span', null, info.title));
  shell.stage.append(guide, caption, board, hint);
  const resize = () => {
    const scale = Math.min(3, (devicePixelRatio || 1) * canvas.clientWidth / 400);
    const w = Math.max(400, Math.round(scale * 200) * 2);
    if (canvas.width !== w) { canvas.width = w; canvas.height = w * 1.5; }
  };
  new ResizeObserver(resize).observe(canvas);

  function resetClock() { clock = performance.now(); debt = 0; }
  function reset(seed) {
    s = game.create(seed);
    s.t = 0;
    paid = false;
    finishAt = 0;
    resetClock();
  }
  function menu() {
    reset(SEED || 7);
    const today = shell.store.read().daily;
    const dailyBest = today?.day === utc() ? fmt(today.score) : null;
    shell.title({
      kicker: info.genre, badge: info.title, logo: logo(name), tagline: info.line,
      onPlay: () => play(null), keysHint: false, best: shell.store.best(),
      modes: [
        { label: 'Daily Run', sub: dailyBest && 'Best ' + dailyBest, onClick: () => play(utc()) },
        { label: 'Classic', onClick: () => location.assign(path + '?classic') },
      ],
      fine: 'Free to play  •  Scores stay on this device',
    });
    canvas.tabIndex = -1;
    resize();
  }
  function play(date) {
    day = date;
    reset(day ? dailySeed(day, id) : freeSeed());
    shell.started({ count: !DEMO });
    score.set(0);
    daily.hide(!date);
    canvas.tabIndex = 0;
    if (!DEMO) canvas.focus({ preventScroll: true });
    resize();
    feedback();
  }
  function done() {
    const total = Math.max(0, Math.round(s.score));
    const result = {
      score: total, stats: s.stats, line: s.won ? info.win : info.lose,
      title: s.won ? info.title + ' complete' : 'Run complete',
      onAgain: () => play(day),
      share: name + ' · ' + info.title + (day ? ' · Daily ' + day : '') + ' — ' + fmt(total) + ' pts',
    };
    if (day) {
      const previous = shell.store.read().daily;
      const best = previous?.day === day ? previous.score : 0;
      result.isBest = total > best;
      result.best = Math.max(best, total);
      result.label = 'Daily Run · ' + day;
      shell.store.update(save => { save.daily = { day, score: result.best }; });
    }
    if (shell.audio.settings.sound) shell.audio.sfx(s.won ? 'win' : 'lose');
    shell.over(result);
  }
  function feedback() {
    if (DEMO || shell.state !== 'play') return;
    if (s.sound) {
      if (shell.audio.settings.sound) shell.audio.sfx(s.sound, { pitch: s.pitch || 1 });
      if (['hit','hurt','combo','clear'].includes(s.sound)) shell.haptic();
      s.sound = s.pitch = null;
    }
    if (s.tone) {
      for (const note of [s.tone].flat()) {
        if (shell.audio.settings[note.bus === 'music' ? 'music' : 'sound']) shell.audio.tone(note);
      }
      s.tone = null;
    }
    if (s.toast) { shell.toast(s.toast, '', 950); s.toast = null; }
    if (s.star && !paid) { paid = true; award(id); }
    score.set(Math.round(s.score));
    const value = s.hint || info.hint;
    if (lastHint !== value) { lastHint = value; hint.textContent = value; }
  }

  function send(e) {
    if (DEMO || shell.state !== 'play' || s.over) return;
    game.input(s, e);
    feedback();
  }
  const onPoint = type => p => {
    send({ type: p.event.type === 'pointercancel' ? 'cancel' : type, x: p.x * 400 / canvas.clientWidth, y: p.y * 600 / canvas.clientHeight, id: p.id });
  };
  pointer(canvas, { down: onPoint('down'), move: onPoint('move'), up: onPoint('up') });
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || shell.state !== 'play' || DEMO) return;
    const key = e.key.toLowerCase();
    if (key.length !== 1 && !/^(arrow(up|down|left|right)|backspace|enter|shift)$/.test(key)) return;
    if (e.target.closest?.('button,a') && (key === ' ' || key === 'enter')) return;
    e.preventDefault();
    if (!e.repeat) send({ type: 'key', key });
  });
  addEventListener('keyup', e => send({ type: 'release', key: e.key.toLowerCase() }));
  addEventListener('blur', () => send({ type: 'blur' }));

  function frame(now) {
    requestAnimationFrame(frame);
    const title = shell.state === 'title';
    if (document.hidden || !title && shell.state !== 'play') { clock = now; return; }
    const auto = DEMO || title;
    const still = title && REDUCED;
    debt += Math.max(0, Math.min((now - clock) / 1000, .12));
    clock = now;
    if (s.over) {
      if (!finishAt) finishAt = now + 580;
      if (now >= finishAt) {
        if (auto) reset(SEED || 7);
        else { done(); return; }
      }
    }
    while (!still && !s.over && debt >= DT) {
      debt -= DT;
      s.t += DT;
      if (auto) game.bot(s);
      if (!s.over) game.tick(s, DT);
      feedback();
    }
    if (still) debt = 0;
    ctx.save();
    ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / 600, 0, 0);
    game.draw(ctx, s, REDUCED);
    ctx.restore();
  }
  if (DEMO) play(null);
  else menu();
  requestAnimationFrame(frame);
}
