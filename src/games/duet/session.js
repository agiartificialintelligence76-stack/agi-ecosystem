// The two live title scenes and controls are game-specific. This module owns
// the trip from title to run, including pause, counting, local saves and replay.
import { el, icon } from '../kit/shell.js';
import { createAudio } from '../kit/audio.js';
import { fitCanvas } from '../kit/canvas.js';
import { createLoop } from '../kit/loop.js';
import { CAN_FULLSCREEN, DEMO, REDUCED, SEED, QUERY } from '../kit/env.js';
import { settings, gameStore } from '../kit/store.js';
import { createSite } from '../kit/site.js';
import { shareUrl } from '../kit/share.js';
import { rememberGame, collection, favorite } from '../collection.js';
import { award, GOALS, earned } from '../trophies.js';
import './session.css';

const today = () => new Date().toISOString().slice(0, 10);
const score = n => n.toLocaleString('en-US');
const labels = { story: 'Story', daily: 'Daily Run', endless: 'Endless' };
const button = (cls, handler, ...content) => el('button', { type: 'button', class: cls, onclick: handler }, content);
const titled = (b, name) => {
  b.setAttribute('aria-label', name);
  b.title = name;
  return b;
};

export async function launch(game) {
  const { id, name, rules, controls, scene, edition } = game;
  const root = document.querySelector('main');
  root.className = 'duet ' + edition;
  document.documentElement.classList.add('ak-page');
  const canvas = el('canvas', { 'aria-label': name, role: 'img' });
  const panel = el('section', 'du-panel');
  const bar = el('nav', 'du-bar');
  const pad = el('div', 'du-pad');
  panel.append(el('h2', null, game.loading));
  root.replaceChildren(canvas, bar, panel, pad);
  // A missing painting must never block play. The animated cast also stays
  // available behind the story and guide, and demos need no title download.
  let phase, run, day, restartMode, primary, t = 0, frozenSize;
  let cover;
  if (!DEMO) {
    const art = new Image();
    art.src = '/images/' + id + '/' + edition + '/cover.webp?art=2';
    art.decode().then(() => { cover = art; frozenSize = null; }).catch(() => {});
  }
  const view = fitCanvas(canvas, { alpha: false });
  const site = createSite(id);
  const save = gameStore('studio:' + edition);
  const audio = createAudio();
  const music = game.createScore(audio);
  const renderer = game.createRenderer({ reduced: REDUCED, demo: DEMO });
  const playing = () => phase === 'play';
  controls.bind(canvas, pad, playing);

  // Link parameters silence this visit without rewriting global preferences.
  let quiet = QUERY.get('sound') === 'off';
  const silent = { start() {}, stop() {}, event() {}, select() {} };
  const track = () => quiet || DEMO ? silent : music;
  const sound = button('du-round', () => {
    const on = settings.get();
    const enable = quiet || !(on.sound || on.music);
    quiet = false;
    settings.set({ sound: enable, music: enable });
    if (enable && playing()) music.start(run);
    if (enable) music.select();
  });
  function showSound(s) {
    if (phase === 'paused') panel.querySelectorAll('.du-row [aria-pressed]').forEach(b => b.refresh());
    const audible = !quiet && (s.sound || s.music);
    titled(sound, audible ? 'Mute' : 'Unmute').replaceChildren(icon(audible ? 'soundOn' : 'soundOff'));
  }
  settings.on(showSound);
  showSound(settings.get());
  const pauseButton = titled(button('du-round', pause, icon('pause')), 'Pause');
  const full = titled(button('du-round', async () => {
    const doc = document, box = doc.documentElement;
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
      else await (box.requestFullscreen || box.webkitRequestFullscreen).call(box);
    } catch { /* the embedding browser can disable fullscreen */ }
  }, icon('full')), 'Full screen');
  function heart() {
    const on = collection().saved.includes(id);
    const b = titled(button('du-round du-heart', () => {
      favorite(id);
      b.replaceWith(heart());
    }, on ? '♥' : '♡'), on ? 'Remove from favorites' : 'Save to favorites');
    b.setAttribute('aria-pressed', String(on));
    return b;
  }
  function change(next) {
    phase = next;
    frozenSize = null;
    root.dataset.screen = phase;
    primary = null;
    controls.reset();
    pad.hidden = DEMO || !playing();
    panel.hidden = playing();
    panel.replaceChildren();
    bar.hidden = DEMO;
    bar.replaceChildren();
    if (DEMO) return;
    if (phase === 'title') {
      bar.append(el('a', { class: 'du-nav', href: '/games' }, icon('back'), 'Games'),
        el('a', { class: 'du-nav', href: '?classic' }, 'Classic'), heart());
    }
    if (!playing() && CAN_FULLSCREEN) bar.append(full);
    bar.append(sound);
    if (playing()) bar.append(pauseButton);
  }

  function title() {
    music.stop();
    audio.resume();
    change('title');
    run = null;
    const mark = game.logo();
    const start = (mode, label) => button('du-action ' + mode, () => choose(mode),
      el('span', null, label), mode === 'story' && icon('play'));
    primary = start('story', game.storyButton);
    const modes = el('div', 'du-modes', primary, start('endless', 'Endless'), start('daily', 'Daily Run'));
    const daily = save.read().day === today() ? save.best('daily') : null;
    const best = Math.max(save.best('story') || 0, save.best('endless') || 0, daily || 0);
    const help = button('du-help', () => howTo('title'), 'How to play');
    panel.append(el('div', 'du-menu', mark, game.select?.(track), modes,
      el('div', 'du-bottom', help, best > 0 && el('span', null, 'Best ' + score(best)))));
  }

  function card(caption, heading, ...kids) {
    panel.append(el('article', 'du-card', el('div', 'du-caption', caption), el('h2', null, heading), ...kids));
  }
  function action(label, handler) {
    primary = button('du-action main', handler, label, icon('play'));
    return primary;
  }
  function howTo(from) {
    change('guide');
    card(name, 'How to play',
      el('ol', null, game.guide.map(([key, detail]) => el('li', null, el('b', null, key + ' '), detail))),
      el('p', 'du-star', earned(id) ? '★ Star earned' : '☆ ' + GOALS[id]),
      action('Back', from === 'title' ? title : pauseCard),
      el('a', { href: '?' + game.previous[0], class: 'du-help' }, game.previous[1] + ' edition'));
  }
  function choose(mode) {
    track().select();
    if (mode !== 'story') return start(mode);
    change('brief');
    card(game.prologue.chapter, game.prologue.title, game.prologue.art(),
      el('p', null, game.prologue.text), el('p', 'du-tip', game.hint),
      action(game.go, () => start(mode)), button('du-help', title, 'Back'));
  }
  function start(mode) {
    music.stop();
    const date = today();
    const seed = mode === 'daily' ? Number(date.replaceAll('-', '')) : SEED || Math.ceil(Math.random() * 0xffffffff);
    day = date;
    restartMode = mode;
    run = rules.createRun({ seed, mode, hero: game.hero?.() });
    renderer.reset();
    if (!DEMO) {
      rememberGame(id);
      site.play();
    }
    resume();
  }
  function resume() {
    change('play');
    audio.resume();
    track().start(run);
  }
  function pause() {
    if (DEMO || !playing()) return;
    music.stop();
    audio.suspend();
    pauseCard();
  }
  function pauseCard() {
    change('paused');
    const switches = ['sound', 'music'].map(key => {
      const toggle = button('du-help', () => {
        quiet = false;
        settings.set({ [key]: !settings.get()[key] });
      });
      toggle.refresh = () => {
        const on = !quiet && settings.get()[key];
        toggle.textContent = (key === 'sound' ? 'Effects' : 'Music') + (on ? ' on' : ' off');
        toggle.setAttribute('aria-pressed', String(on));
      };
      toggle.refresh();
      return toggle;
    });
    card(game.location(run) + '  /  ' + labels[run.mode], 'Paused',
      el('p', null, game.hint), action('Resume', resume),
      el('div', 'du-row', button('du-action', () => start(restartMode), 'Restart'), button('du-action', title, 'Title')),
      el('div', 'du-row', switches, button('du-help', () => howTo('paused'), 'How to play')));
  }
  function finish() {
    if (DEMO) return start('endless');
    music.stop();
    change('result');
    const { mode, status } = run;
    if (mode === 'daily' && save.read().day !== day) save.update(data => { data.day = day; delete data.daily; });
    const record = save.recordBest(mode, run.score);
    const won = status === 'won';
    const modeName = labels[mode] + (mode === 'daily' ? ' · ' + day : '');
    const stats = game.stats(run);
    const text = [name + ' · ' + modeName, score(run.score) + ' pts · ' + game.location(run), stats.join(' · ')].join('\n');
    const share = el('a', { class: 'du-action', href: shareUrl({ text, path: '/games/' + id }), target: '_blank', rel: 'noopener noreferrer' }, 'Share on X');
    card(modeName + '  /  ' + game.location(run), won ? game.win : game.loss,
      won && game.ending(), el('strong', 'du-total', score(run.score)),
      el('b', 'du-caption', record.isBest ? 'New best' : 'Best ' + score(record.best)),
      el('div', 'du-stats', stats.map(v => el('span', null, v))),
      el('p', null, game.line(run)),
      won ? action('Keep going', () => {
        rules.continueEndless(run);
        restartMode = 'endless';
        resume();
      }) : action('Play again', () => start(restartMode)),
      el('div', 'du-row', button('du-action', title, 'Title'), share));
  }

  function update(dt) {
    if (!playing()) return;
    const events = rules.step(run, dt, DEMO ? rules.autoplay(run) : controls.read());
    for (const e of events) {
      renderer.event(e, run);
      track().event(e, run);
      if (!DEMO && game.star(e, run)) award(id);
    }
    if (run.status !== 'playing') finish();
  }
  function render(_, dt) {
    if (run ? !playing() : REDUCED) {
      const size = canvas.width + 'x' + canvas.height;
      if (size === frozenSize) return;
      frozenSize = size;
    }
    const c = view.begin(false);
    c.save();
    if (!run) {
      if (!REDUCED) t += dt;
      scene.draw(c, view.w, view.h, t, REDUCED, phase === 'title' && cover);
    } else {
      renderer.draw(c, run, view.w, view.h);
      if (playing() && !DEMO) controls.paint?.(run);
    }
    c.restore();
  }
  if (!DEMO) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    window.addEventListener('blur', pause);
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) {
          if (playing()) pause();
          else if (phase === 'paused') resume();
          else if (phase === 'guide') primary?.click();
          else if (phase !== 'title') title();
        }
      } else if (playing() && controls.key(e.code, e.repeat)) {
        e.preventDefault();
      } else if (!playing() && ['Enter', 'Space'].includes(e.code) && !e.target.closest('button,a')) {
        e.preventDefault();
        if (!e.repeat) primary?.click();
      }
    });
  }
  await Promise.all([scene.ready, renderer.ready]);
  if (DEMO) start('endless');
  else title();
  createLoop({ update, render, paused: () => !playing() }).start();
}
