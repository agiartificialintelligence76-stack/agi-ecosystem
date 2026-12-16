// The AGI arcade kit and its ten games (2026-11-08, the owner: "can you create 10 more high quality new games … optimized
// both for mobile devices … and on the /games page can you compact all the games so its easy to pick … and there should
// ba a preview of gameplay on every game"). The kit (src/games/kit/) is the frame every new game shares; each game is
// wired into the site the same way (its page, its address, its build entry, its link preview, its play counter, its
// reviews' AI context). Its pure parts run here in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const exists = (p) => existsSync(new URL(`../${p}`, import.meta.url));
const KIT_IDS = ['mergeagi', 'blockchain', 'heartbeat', 'scamslayer', 'lastmodel', 'singularity', 'jailbreak', 'stacked', 'jaywalk', 'robotaxi', 'realorai', 'notarobot', 'alignment', 'gradient', 'epochs', 'synapse', 'overclock', 'beattheagi', 'hallucination', 'guardrails', 'bubblesort', 'airgap', 'cookies', 'packetloss', 'autocomplete', 'overthinking', 'growthstock', 'goinglive', 'finalanswer', 'contextwindow', 'toomanytabs', 'scalinglaws', 'webscraper', 'hotfix', 'starfold', 'catburglar', 'bentoshift', 'skyhook', 'nightlight', 'twintide', 'scatter', 'bassriot'];

test('the kit games are in the games list, after the first four, with their names and addresses', async () => {
  const { GAMES, isGame } = await import('../src/games/list.js');
  assert.deepEqual(Object.keys(GAMES).slice(4), KIT_IDS);
  for (const id of KIT_IDS) {
    assert.equal(isGame(id), true);
    assert.equal(GAMES[id].path, `/games/${id}`);
    assert.equal(GAMES[id].kit, true);
    assert.match(id, /^[a-z0-9]{2,24}$/, 'the same rule as arcade.sql and the API address');
    assert.ok(GAMES[id].name && GAMES[id].name === GAMES[id].name.toUpperCase(), `${id}: its name in capitals`);
  }
});

test('each kit game\'s page: the intro\'s cover, its root, its entry, its link preview, nothing inline (the CSP)', async () => {
  const { GAMES } = await import('../src/games/list.js');
  for (const id of KIT_IDS) {
    const html = read(`${id}.html`);
    const name = GAMES[id].name.replaceAll("'", '&#x27;');
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" \/>/, `${id}: the notch`);
    assert.ok(html.includes(`<title>${GAMES[id].name} · AGI games</title>`), `${id}: its title`);
    assert.ok(html.includes(`<link rel="canonical" href="__SITE__/games/${id}" />`));
    assert.ok(html.includes(`<meta property="og:url" content="__SITE__/games/${id}" />`));
    assert.ok(html.includes(`<meta property="og:image" content="__SITE__/cards/games/${id}.jpg" />`), `${id}: its own picture`);
    assert.ok(exists(`public/cards/games/${id}.jpg`), `${id}: its link preview's picture`);
    assert.match(html, /<meta name="description" content="[^"]*No wallet needed\.[^"]*" \/>/, `${id}: no wallet needed`);
    assert.ok(html.includes('<div class="gi" id="agi-intro" aria-hidden="true"></div>\n    <main id="ak-root">'), `${id}: the intro, then the kit's root`);
    assert.ok(html.includes(`<script type="module" src="/src/games/${id}/page.js"></script>`));
    assert.doesNotMatch(html, /<script>|<style|\sstyle=|\son\w+=/, `${id}: works with the strict CSP`);
    assert.ok(!name.includes('$') && !/\bbuy\b/i.test(html), `${id}: never money`);
    const entry = read(`src/games/${id}/page.js`);
    assert.match(entry.replace(/\/\/.*$/gm, ''), /^\s*import '\.\.\/intro\.js';/, `${id}: the intro first`);
  }
});

test('each kit game is wired into the site: its address, its build entry, the owner catalog, its link preview, its reviews', async () => {
  const vercel = JSON.parse(read('vercel.json'));
  const { default: config } = await import('../vite.config.js');
  const { BUILTIN_PAGES, normalizePath } = await import('../src/owner/catalog.js');
  const { LOOK_GAMES, lookSystem } = await import('../server/arcade.js');
  const share = read('scripts/share-pages.js');
  const { neededGameArt } = await import('../scripts/share-pages.js');
  const pkg = JSON.parse(read('package.json'));
  for (const id of KIT_IDS) {
    for (const path of [`/games/${id}`, `/games/${id}/`]) assert.ok(vercel.rewrites.some((r) => r.source === path && r.destination === `/${id}`), `${id}: ${path}`);
    assert.equal(config.build.rollupOptions.input[id], `${id}.html`, `${id}: built`);
    for (const hook of ['configureServer', 'configurePreviewServer']) {
      let rewrite;
      config.plugins[0][hook]({ middlewares: { use(fn) { rewrite = fn; } } });
      for (const [url, expected] of [[`/games/${id}`, `/${id}.html`], [`/games/${id}/?demo`, `/${id}.html?demo`], [`/games/${id}-x`, `/games/${id}-x`]]) {
        const req = { url, headers: {} };
        rewrite(req, {}, () => {});
        assert.equal(req.url, expected, `${hook}: ${url}`);
      }
    }
    assert.ok(BUILTIN_PAGES.some((p) => p.path === `/games/${id}`), `${id}: the owner's catalog`);
    assert.equal(normalizePath(`/${id}`), `/games/${id}`);
    assert.ok(share.includes(`'dist/${id}.html'`), `${id}: its link preview gets the site's address`);
    assert.ok(neededGameArt().includes(`cards/games/${id}.jpg`), `${id}: the build checks its picture is there`);
    assert.ok(Object.hasOwn(LOOK_GAMES, id), `${id}: its reviews judged as reviews of this game`);
    assert.ok(lookSystem(id).includes(`"${(await import('../src/games/list.js')).GAMES[id].name}"`));
    assert.ok(exists(`tests/${id}.test.js`), `${id}: its own tests`);
    assert.ok(pkg.scripts.test.includes(`tests/${id}.test.js`), `${id}: npm test runs them`);
  }
  assert.ok(pkg.scripts.test.includes('tests/arcade-kit.test.js'), 'npm test runs this file');
});

test('each kit game\'s link preview: a 1200 × 630 JPEG, small enough for X', () => {
  for (const id of KIT_IDS) {
    const jpg = readFileSync(new URL(`../public/cards/games/${id}.jpg`, import.meta.url));
    assert.deepEqual([...jpg.subarray(0, 3)], [0xff, 0xd8, 0xff], `${id}: a JPEG`);
    assert.ok(jpg.length < 260_000, `${id}: ${jpg.length} bytes`);
    let size = null;
    for (let i = 2; i < jpg.length - 9;) {
      if (jpg[i] !== 0xff) break;
      const m = jpg[i + 1], len = jpg.readUInt16BE(i + 2);
      if (m === 0xc0 || m === 0xc2) { size = [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)]; break; }
      i += 2 + len;
    }
    assert.deepEqual(size, [1200, 630], id);
  }
});

test('each kit game uses the kit\'s shell: its own id, one count a run, no requests of its own, no money words', () => {
  for (const id of KIT_IDS) {
    const files = readdirSync(new URL(`../src/games/${id}/`, import.meta.url), { recursive: true }).filter((f) => /\.js$/.test(f));
    const code = files.map((f) => read(`src/games/${id}/${f}`)).join('\n');
    assert.match(code, new RegExp(`createShell\\(\\{[\\s\\S]{0,200}game: '${id}'`), `${id}: the kit's shell, with its id`);
    assert.doesNotMatch(code, /fetch\(\s*['"`]\/api|XMLHttpRequest|navigator\.sendBeacon|new WebSocket/, `${id}: no requests of its own (the kit counts plays)`);
    assert.doesNotMatch(code, /\beval\(|new Function\(|setAttribute\(\s*['"]style['"]|\.innerHTML\s*=\s*[^'"`]/, `${id}: the CSP (no eval, no style attributes, no HTML from data)`);
    assert.doesNotMatch(code, /https?:\/\/(?!x\.com\/intent|www\.w3\.org)/, `${id}: nothing from another site`);
    // never money (hard rule 8): its words never say $AGI, invest, profit or a price
    const words = [...code.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]).join('\n');
    assert.doesNotMatch(words, /\$AGI|\binvest|\bprofit|\bfinancial advice\b(?! )|\bprice\b|\bpump\b|\bdump\b/i, `${id}: never money talk`);
  }
});

test('the kit: dice that repeat, numbers the arcade way, easing that lands, tweens, a seeded run', async () => {
  const fx = await import('../src/games/kit/fx.js');
  const a = fx.rng(42), b = fx.rng(42), c = fx.rng(43);
  const sa = Array.from({ length: 8 }, () => a.next()), sb = Array.from({ length: 8 }, () => b.next());
  assert.deepEqual(sa, sb, 'the same seed, the same dice');
  assert.notDeepEqual(sa, Array.from({ length: 8 }, () => c.next()));
  for (const x of sa) assert.ok(x >= 0 && x < 1);
  const r = fx.rng(7);
  for (let i = 0; i < 200; i++) { const n = r.int(2, 5); assert.ok(n >= 2 && n <= 5 && Number.isInteger(n)); }
  assert.equal(fx.fmt(12345), '12,345');
  assert.equal(fx.fmt(1234567, { compact: true }), '1.2M');
  assert.equal(fx.fmt(999, { compact: true }), '999');
  assert.equal(fx.fmt(3.4e18, { compact: true }), '3.4Qi');
  assert.equal(fx.fmt(Infinity), '∞');
  assert.equal(fx.fmtTime(125), '2:05');
  for (const [name, fn] of Object.entries(fx.ease)) {
    assert.ok(Math.abs(fn(0)) < 1e-9, `${name}(0)`);
    assert.ok(Math.abs(fn(1) - 1) < 1e-9, `${name}(1)`);
  }
  const tw = new fx.Tweens(), o = { x: 0 };
  let done = 0;
  tw.to(o, { x: 10 }, 1, fx.ease.linear, { done: () => done++ });
  tw.update(0.5); assert.equal(o.x, 5);
  tw.update(0.6); assert.equal(o.x, 10); assert.equal(done, 1);
  assert.equal(fx.clamp(5, 0, 3), 3);
  assert.equal(fx.mix('#000000', '#ffffff', 0.5), '#808080');
});

test('the kit: a game\'s save and the arcade\'s settings, kept only in this browser (bests, lower-is-better, the first zero isn\'t a best)', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const { gameStore, settings } = await import('../src/games/kit/store.js');
  const s = gameStore('mergeagi');
  assert.deepEqual(s.read(), {});
  assert.deepEqual(s.recordBest('best', 0), { best: 0, isBest: false }, 'a first run of 0 isn\'t a "new best"');
  assert.deepEqual(s.recordBest('best', 120), { best: 120, isBest: true });
  assert.deepEqual(s.recordBest('best', 80), { best: 120, isBest: false });
  assert.deepEqual(s.recordBest('time', 42, { lower: true }), { best: 42, isBest: true });
  assert.deepEqual(s.recordBest('time', 50, { lower: true }), { best: 42, isBest: false });
  assert.equal(s.bump('runs'), 1);
  assert.equal(s.bump('runs'), 2);
  assert.ok(mem.has('agi_arcade:mergeagi'), 'one key per game');
  assert.deepEqual(settings.get(), { sound: true, music: true, haptics: true }, 'sound and music on by default');
  settings.set({ music: false });
  assert.equal(JSON.parse(mem.get('agi_arcade:settings')).music, false, 'the same in every game');
  const { shareUrl } = await import('../src/games/kit/share.js');
  const u = new URL(shareUrl({ text: 'I scored 1,234 in MERGE TO AGI 💜', path: '/games/mergeagi' }));
  assert.equal(u.origin + u.pathname, 'https://x.com/intent/post', 'X\'s own post box: the player posts');
  assert.equal(u.searchParams.get('url'), 'https://agi1.app/games/mergeagi');
  assert.equal(u.searchParams.get('text'), 'I scored 1,234 in MERGE TO AGI 💜');
  delete globalThis.localStorage;
});

test('the kit\'s files: its styles scoped to ak- classes, its shell builds with DOM methods, ?demo counts and saves nothing', () => {
  const css = read('src/games/kit/kit.css').replace(/\/\*[\s\S]*?\*\//g, '');
  // every selector (an at-rule's own line, such as @media's, and keyframes' steps aren't selectors)
  for (const sel of css.replace(/@font-face\s*\{[^}]*\}/g, '').match(/[^{}]+(?=\{)/g).map((s) => s.trim()).filter((s) => s && !/^(@|from|to|\d+%)/.test(s))) {
    for (const one of sel.split(/,(?![^(]*\))/)) {   // (a comma inside :where(…) isn't a new selector)
      if (/^\s*(@|from|to|\d)/.test(one)) continue;
      assert.match(one.trim(), /(\.ak\b|\.ak-|html\.ak-page|:where\(\.ak\))/, `scoped: ${one.trim()}`);
    }
  }
  assert.doesNotMatch(css, /url\((?!'\/fonts\/)/, 'nothing from elsewhere: only its own fonts');
  const shell = read('src/games/kit/shell.js');
  assert.equal((shell.match(/innerHTML/g) || []).length, 1, 'one innerHTML: its own fixed icons');
  assert.match(shell, /t\.innerHTML = ICONS\[name\] \|\| '';/);
  assert.doesNotMatch(shell, /setAttribute\('style'|\.style\./, 'its styles in kit.css (the CSP)');
  const site = read('src/games/kit/site.js');
  assert.match(site, /if \(DEMO\) return;/, 'a demo counts nothing');
  assert.match(site, /action: 'game-play', game, player: playerId\(\), plays/);
  assert.match(read('src/games/kit/store.js'), /if \(DEMO\) return;/, 'a demo saves nothing');
  assert.match(read('src/games/kit/audio.js'), /!DEMO && s\.sound/, 'a demo is silent');
});

test('the kit never leaves a game paused with nothing on screen (2026-11-16: the owner\'s GOING LIVE froze after coming back to it)', () => {
  const shell = read('src/games/kit/shell.js');
  // the tab hidden mid-run pauses the game, and its pause card is the way on (a phone has no Esc key)
  assert.match(shell, /if \(document\.visibilityState === 'hidden'\) \{ if \(state === 'play' && !DEMO\) pause\(\);/);
  // a game's own card closed while it's paused: the pause card comes back
  assert.match(shell, /closeCard\(\) \{ hideLayer\(\); if \(state === 'pause'\) pauseCard\(\); \},/);
  // the bar's pause button, paused with no card showing: the pause card again (it did nothing)
  assert.match(shell, /pauseBtn\.addEventListener\('click', \(\) => \{ if \(state === 'pause' && layer\.hidden\) pauseCard\(\); else pause\(\); \}\);/);
  // Restart and Quit leave the pause first, so a game closing its card in onRestart or onQuit gets no pause card back
  assert.match(shell, /restart\.addEventListener\('click', \(\) => \{\s*hideLayer\(\);\s*state = 'play';\s*root\.dataset\.akState = state;\s*audio\.resume\(\);\s*opts\.onRestart\(\);\s*\}\);/);
  assert.match(shell, /function quitToTitle\(\) \{\s*state = 'title';[^}]*opts\.onQuit\?\.\(\);/);
});

test('the arcade shelf finds titles and mechanics and deals every eligible pick once', async () => {
  const { SHELF } = await import('../src/games/shelf.js');
  const { matchesGame, pickGames, collectible } = await import('../src/games/collection.js');
  const find = q => SHELF.filter(g => matchesGame(g, q)).map(g => g.id);
  assert.deepEqual(find('Bass-Riot'), ['bassriot']);
  assert.deepEqual(find('rhythm brawler'), ['bassriot']);
  assert.deepEqual(find('scatter'), ['scatter']);
  assert.deepEqual(find('slot sim'), ['scatter']);
  assert.deepEqual(find('Star fold'), ['starfold']);
  assert.deepEqual(find('BENTO-shift'), ['bentoshift']);
  assert.ok(find('mirror').includes('nightlight'));
  assert.ok(find('3d golf').includes('gradient'));
  assert.equal(find('   ').length, SHELF.length);
  assert.equal(find('?!').length, 0);
  assert.equal(collectible('trenchingsimulator'), false);
  const games = SHELF.filter(g => collectible(g.id));
  const first = pickGames(SHELF, Date.UTC(2026, 11, 15), () => .25);
  const other = pickGames(SHELF, Date.UTC(2026, 11, 15, 23), () => .75);
  const deck = games.map(() => first().id);
  assert.equal(deck[0], other().id);
  assert.deepEqual(new Set(deck), new Set(games.map(g => g.id)));
  assert.notEqual(first().id, deck.at(-1));
});

test('favorites and recents stay separate, bounded and safe with bad data', async () => {
  const { collection, rememberGame, favorite } = await import('../src/games/collection.js');
  assert.deepEqual(collection({ saved: ['__proto__', 1, 'twintide', 'twintide'], recent: {} }), { saved: ['twintide'], recent: [] });
  assert.equal(favorite('trenchingsimulator'), false);
  assert.ok(favorite('twintide'));
  const games = ['hotfix', 'airgap', 'skyhook', 'contextwindow', 'bentoshift', 'catburglar', 'nightlight', 'starfold', 'rideemagi'];
  for (const g of games) rememberGame(g);
  rememberGame('skyhook');
  rememberGame('skyhook');
  rememberGame('trenchingsimulator');
  const { recent, saved } = collection();
  assert.deepEqual(saved, ['twintide']);
  assert.equal(recent.length, 8);
  assert.deepEqual(recent.slice(0, 3), ['skyhook', 'rideemagi', 'starfold']);
  assert.ok(!recent.includes('hotfix'));
  assert.equal(favorite('twintide'), false);
  assert.deepEqual(collection().saved, []);
});

test('result history compares the same mode, respects lower scores and caps local storage', async () => {
  const { addResult } = await import('../src/games/kit/results.js');
  let history;
  const record = (score, bestKey = 'best', lower = false) => {
    const r = addResult(history, { score, bestKey, lower });
    history = r.next;
    return r;
  };
  assert.equal(record(1).change, null);
  assert.equal(record(2).change, 1);
  assert.equal(record(4, 'daily:2026-12-15').change, null);
  assert.equal(record(3, 'daily:2026-12-16').change, null);
  assert.equal(record(10, 'best', true).change, null);
  assert.equal(record(7, 'best', true).change, 3);
  for (let i = 3; i <= 7; i++) record(i);
  assert.deepEqual(history[0].scores, [3, 4, 5, 6, 7]);
  for (let i = 0; i < 100; i++) record(i, 'round-' + i);
  assert.equal(history.length, 8);
  assert.equal(addResult(history, { score: NaN }), null);
  assert.equal(addResult(history, { score: 2, best: null }), null);
  assert.equal(addResult([null, { key: 'high:best', scores: ['a'] }], { score: 2 }).last, undefined);
  const { scoreText } = await import('../src/games/kit/share.js');
  assert.equal(scoreText({ text: '  SKYHOOK 125  ', path: '/games/skyhook' }), 'SKYHOOK 125\nhttps://agi1.app/games/skyhook');
});

test('star map covers each participating game once with playable, connected constellations', async () => {
  const { SKY, locate } = await import('../src/games/constellations.js');
  const { GOALS } = await import('../src/games/trophies.js');
  // Standalone releases after the Classic reworks have no star challenges.
  const ids = ['rideemagi', 'skybreak', 'vladrunner2049', ...KIT_IDS.filter(id => id !== 'scatter' && id !== 'bassriot')].sort();
  assert.deepEqual(Object.keys(GOALS).sort(), ids);
  assert.deepEqual(SKY.flatMap(g => g.games).sort(), ids);
  for (const g of SKY) {
    assert.equal(g.games.length, g.points.length);
    assert.equal(g.games.length, g.notes.length);
    assert.deepEqual([...new Set(g.path)].sort(), g.games.map((_,i)=>i));
    for (const [i, id] of g.games.entries()) {
      const [x,y] = g.points[i];
      assert.ok(x >= 26 && x <= 334 && y >= 26 && y <= 188);
      for (const [a,b] of g.points.slice(i+1)) assert.ok(Math.hypot(a-x,b-y) > 53, 'touch targets have room');
      assert.ok(GOALS[id].length > 8 && GOALS[id].length <= 65);
      assert.equal(locate(id, new Set()).group, g);
    }
  }
  const done = new Set(SKY[0].games);
  assert.equal(locate('unknown', done).group, SKY[1]);
  assert.equal(locate(null, new Set(ids)).game, SKY[0].games[0]);
});

test('a star is awarded once, ignores foreign IDs and never changes the game save', async () => {
  const { award, earned, litGames } = await import('../src/games/trophies.js');
  const { gameStore } = await import('../src/games/kit/store.js');
  const save = gameStore('starfold');
  const before = save.read();
  assert.equal(award('trenchingsimulator'), false);
  assert.equal(award('scatter'), false);
  assert.equal(award('bassriot'), false);
  assert.equal(award('__proto__'), false);
  const oldDocument = globalThis.document;
  try {
    globalThis.document = { getElementById: () => ({ dataset: { akState: 'title' } }) };
    assert.equal(award('starfold'), false, 'the automatic title animation cannot earn a star');
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
  assert.equal(award('starfold'), true);
  assert.equal(award('starfold'), false);
  assert.equal(earned('starfold'), true);
  assert.deepEqual(litGames(), ['starfold']);
  assert.deepEqual(save.read(), before);
});

test('every kit title has its own scene, with no painting required in demos', async () => {
  const { PAINTS } = await import('../src/games/kit/marquee.js');
  const paints = read('src/games/kit/marquee.js');
  const own = ['starfold', 'catburglar', 'bentoshift', 'skyhook', 'nightlight', 'twintide', 'scatter', 'bassriot'];
  assert.deepEqual(Object.keys(PAINTS).sort(), KIT_IDS.filter(id => !own.includes(id)).sort());
  for (const id of Object.keys(PAINTS)) assert.ok(paints.includes("case '" + id + "':"), id);
  assert.match(read('src/games/kit/shell.js'), /if \(!DEMO\) illustration/);
});
