// AGI games' gameplay previews (2026-11-08, the owner: "there should ba a preview of gameplay on every game"): each game's
// tile on agi1.app/games plays a short muted loop of the game playing itself, with a cover image. This records them.
//
//   node tools/games/capture-previews.mjs [--base http://127.0.0.1:5173] [game …]
//
// It opens each game in Chromium (Playwright) with a fake clock, so every frame is stepped exactly (1/30 s) however slow
// the machine draws (a 3D game in a software renderer included), screenshots it, and encodes the frames with ffmpeg:
//   public/images/games/<id>.mp4   480 × 480, H.264, 30 fps, about 6 s, no sound, fast start (Safari and every phone)
//   public/images/games/<id>.webp  600 × 600 by default, a gameplay frame or illustrated cover
// Most titles, including Airmail Express and Last Train, play themselves with ?demo&seed=… .
// Trenching Simulator uses scripted presses. Requires a running site, Chromium and ffmpeg.
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const ffmpeg = process.env.FFMPEG_BIN || 'ffmpeg';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const BASE = opt('base', 'http://127.0.0.1:5173');
const OUT = opt('out', 'public/images/games');
const FPS = 30, SIZE = 480, DPR = 1.25;
const only = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));

const kit = (id, seed = 7, { warm = 2500, dur = 6000, poster = 0.45, ...more } = {}) => ({ url: `/games/${id}?demo&seed=${seed}`, warm, dur, poster, shotTimeout: 180000, ...more });
export const RECIPES = {
  mergeagi: kit('mergeagi'), blockchain: kit('blockchain', 7, { poster: .11 }), heartbeat: kit('heartbeat'), scamslayer: kit('scamslayer'),
  // (its pixel art is small on a wide field: drawn twice as fine and cropped around her, so the bots read on a small tile)
  lastmodel: kit('lastmodel', 7, { dpr: 2, crop: [110, 80, 260, 260], poster: .22, posterSize: SIZE }),
  singularity: kit('singularity', 7, { poster: .51, posterSize: SIZE }),
  jailbreak: kit('jailbreak', 7, { poster: .78 }), stacked: kit('stacked', 7, { poster: .78 }),
  jaywalk: kit('jaywalk'), robotaxi: kit('robotaxi', 7, { poster: 0.53 }),
  // (2026-11-08, the second night)
  // Avoid the tempo banner and the council's card flip. Show the actual checks and delegate.
  realorai: kit('realorai'), notarobot: kit('notarobot', 7, { poster: .445 }), alignment: kit('alignment', 7, { poster: .22 }),
  gradient: kit('gradient', 7, { poster: .667 }), epochs: kit('epochs'),
  synapse: kit('synapse'), overclock: kit('overclock'), beattheagi: kit('beattheagi', 7, { poster: 0.1 }), hallucination: kit('hallucination'), guardrails: kit('guardrails'),
  // (2026-11-09) five more
  bubblesort: kit('bubblesort'), airgap: kit('airgap', 7, { poster: .556 }), cookies: kit('cookies'), packetloss: kit('packetloss', 7, { poster: .11 }), autocomplete: kit('autocomplete', 7, { poster: 0.36 }),
  // Moon Billiards: the opening bank shot while the sleepy moon is still on screen.
  overthinking: kit('overthinking', 7, { poster: .11 }),
  // (2026-11-14) GROWTH STOCK: its own farmer works the field (the farm's been going since Monday: stocks ripe, coins
  // flying into the market's chips)
  growthstock: kit('growthstock', 7, { poster: 0.5 }),
  goinglive: kit('goinglive', 7, { poster: .11 }),
  finalanswer: kit('finalanswer', 7, { warm: 1400, poster: 0.42 }),
  // (2026-11-24) five more: each plays itself from the page's first frame
  contextwindow: kit('contextwindow', 7, { poster: 0.5 }),
  toomanytabs: kit('toomanytabs', 7, { poster: 0.5 }),
  scalinglaws: kit('scalinglaws', 7, { poster: .78 }),
  webscraper: kit('webscraper', 7, { poster: 0.5 }),
  hotfix: kit('hotfix', 7, { poster: 0.5 }),
  starfold: kit('starfold', 7, { warm: 1100, poster: .22, posterSize: SIZE }),
  catburglar: kit('catburglar', 7, { warm: 350, poster: 0.95, posterSize: SIZE }),
  bentoshift: kit('bentoshift', 7, { poster: 0.5, posterSize: SIZE }),
  skyhook: kit('skyhook', 7, { poster: 0.5, posterSize: SIZE }),
  nightlight: kit('nightlight', 7, { poster: 0.27, posterSize: SIZE }),
  twintide: kit('twintide', 7, { poster: 0.23, posterSize: SIZE }),
  bassriot: kit('bassriot', 1, {
    warm: 0, poster: .34, posterSize: SIZE,
    steps: async page => {
      // Wait for the dynamic WebGL (or sprite) renderer and the first jab.
      for (let i = 0; i < 60; i++) {
        if (await page.evaluate(() => Number(document.querySelector('.br-right strong')?.textContent.replace(/,/g, '')) > 0)) return;
        await page.clock.runFor(90);
      }
      throw new Error('BASS RIOT did not reach the first scored beat');
    },
  }),
  scatter: kit('scatter', 1602467, {
    warm: 0, poster: .23, posterSize: SIZE,
    // Start at the first free-spin combo so the clip shows a gold flip.
    steps: async page => {
      for (let n = 0; n < 100; n++) {
        if (await page.locator('[data-phase="strike"]').count()) return;
        await page.clock.runFor(90);
      }
      throw new Error('No thunder strike in the demo');
    },
  }),
  rideemagi: kit('rideemagi', 7, { warm: 2150, cover: 'airmail', left: 647, posterSize: SIZE }),
  vladrunner2049: kit('vladrunner2049', 1, { warm: 6200, cover: 'lasttrain', left: 715, posterSize: SIZE }),
  // a free-play market on its first terminal, then a trending coin's page: its candles and volume moving with the crowd
  trenchingsimulator: {
    url: '/games/trenchingsimulator', warm: 2500, dur: 6000, poster: 0.7, vp: [1100, 620], crop: [330, 150, 470, 470],
    steps: async (page) => {
      await click(page, 'button:has-text("Free play")'); await page.clock.runFor(800);
      await click(page, 'button:has-text("Start")'); await page.clock.runFor(2500);
      await click(page, '.pomp-coin-row');
    },
  },
  // Ride through Bellwind Bay to the first hatchling. Its pilot runs the
  // same fixed-step course as a player, including the barrel roll.
  skybreak: kit('skybreak', 7, { warm: 3800, dur: 6000, poster: .61, posterSize: 480, dpr: 1.25 }),
};

const cropOf = (r) => (r.crop ? `crop=${r.crop.map((v) => Math.round(v * (r.dpr || DPR))).join(':').replace(/^(\d+):(\d+):(\d+):(\d+)$/, '$3:$4:$1:$2')},` : '');
async function press(page, key) { await page.keyboard.down(key); await page.clock.runFor(60); await page.keyboard.up(key); }
async function click(page, sel) { try { await page.click(sel, { force: true, timeout: 3000 }); } catch (e) { console.log(`  (no ${sel})`); } }

async function capture(browser, id, r) {
  const dir = join(tmpdir(), `agi-preview-${id}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // a game made for a wide screen is recorded wide, then cropped square around its action (`vp`, `crop` in CSS pixels)
  const [vw, vh] = r.vp || [SIZE, SIZE];
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: r.dpr || DPR, reducedMotion: 'no-preference', bypassCSP: true });
  // the arcade's settings: silent; and the intro seen already in this tab (its short version)
  await ctx.addInitScript(`try { sessionStorage.setItem('agi_intro', '1'); localStorage.setItem('agi_arcade:settings', JSON.stringify({ sound: false, music: false, haptics: false })); } catch {}`);
  if (r.init) await ctx.addInitScript(r.init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // (a game too heavy for a fake clock: real time until it plays, then each frame stepped by hand)
  const tick = r.manual ? (ms) => page.evaluate((m) => window.__step(m), ms) : (ms) => page.clock.runFor(ms);
  // the clock stands still between frames (installed, then paused: otherwise it flows while a slow frame is drawn)
  if (!r.manual) { await page.clock.install({ time: new Date('2026-11-08T12:00:00Z') }); await page.clock.pauseAt(new Date('2026-11-08T12:00:01Z')); }
  else page.clock = { runFor: (ms) => page.waitForTimeout(ms) };
  await page.goto(BASE + r.url, { waitUntil: 'load', timeout: 120000 });
  if (r.css) await page.addStyleTag({ content: r.css });
  // the AGI GAMES intro, then the game's own start
  await page.clock.runFor(3200);
  await page.keyboard.press('Shift');
  if (r.steps) await r.steps(page);
  if (r.manual) {
    await page.evaluate(() => {
      let fake = performance.now(), queue = [];
      performance.now = () => fake;
      window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
      window.cancelAnimationFrame = () => {};
      window.__step = (ms) => { fake += ms; const q = queue; queue = []; for (const cb of q) { try { cb(fake); } catch (e) { console.error(e); } } return q.length; };
    });
    await page.waitForTimeout(1500);       // the loops already waiting on a real frame join the queue
  }
  for (let t = 0; t < r.warm; t += 1000 / 30) await tick(1000 / 30);
  const fps = r.fps || FPS;
  const n = Math.round((r.dur / 1000) * fps);
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    if (r.frame) await r.frame(page, i);
    await tick(1000 / fps);
    await page.screenshot({ path: join(dir, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 94, timeout: r.shotTimeout || 30000 });
  }
  await ctx.close();
  console.log(`  ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s${errors.length ? ` · page errors: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  mkdirSync(OUT, { recursive: true });
  const mp4 = join(OUT, `${id}.mp4`), webp = join(OUT, `${id}.webp`);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, 'f%04d.jpg'), '-r', String(FPS),
    '-vf', `${cropOf(r)}scale=${SIZE}:${SIZE}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0',
    '-preset', 'slow', '-crf', '27', '-g', String(FPS * 2), '-movflags', '+faststart', '-an', mp4]);
  const posterSize = r.posterSize || 600;
  // The two painted covers have a deliberate square crop. Re-recording
  // their gameplay must keep those stills, including the cast at the right.
  const pick = r.cover ? join('public/images', id, r.cover, 'cover.webp')
    : join(dir, `f${String(Math.min(n - 1, Math.round(n * r.poster))).padStart(4, '0')}.jpg`);
  const crop = r.cover ? `crop=ih:ih:${r.left}:0:exact=1,` : cropOf(r);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', pick, '-vf', `${crop}scale=${posterSize}:${posterSize}:flags=lanczos`, '-quality', r.cover ? '88' : '82', webp]);
  console.log(`  → ${mp4} (${Math.round(statSync(mp4).size / 1024)} KB), ${webp} (${Math.round(statSync(webp).size / 1024)} KB)`);
  rmSync(dir, { recursive: true, force: true });
  return errors;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const ids = only.length ? only : Object.keys(RECIPES);
const problems = {};
for (const id of ids) {
  const r = RECIPES[id];
  if (!r) { console.log(`✗ ${id}: no recipe`); continue; }
  console.log(`• ${id}`);
  try {
    const errs = await capture(browser, id, r);
    if (errs.length) problems[id] = errs;
  } catch (e) { console.log(`✗ ${id}: ${e.message}`); problems[id] = [e.message]; }
}
await browser.close();
if (Object.keys(problems).length) { console.log('problems:', JSON.stringify(problems, null, 1)); process.exitCode = 1; }
if (!existsSync(OUT)) process.exitCode = 1;
else console.log(`✓ ${readdirSync(OUT).filter((f) => f.endsWith('.mp4')).length} previews in ${OUT}`);
