// AGI games (2026-10-31): brings SKYBREAK, AGI-1's 3D chart climb, into the site as agi1.app/games/skybreak.
//
// The game is its own project in the owner's folder (skybreak/: its source, its tests, a local launcher and an optional
// asset pipeline; not in git). It's one page with its own modules, styles and two fonts, and its 3D files in
// public/games/skybreak/ (the publicDir its vite.config.js names). This tool writes it as the site's own files, changing
// only what has to change, each change a patch that must find its text exactly as many times as it says (a new version of
// the game that moved it stops the tool instead of doing it wrong):
//
//   src/games/skybreak/*.js        its modules as they are, except where its 3D files are: /games/skybreak/ (its own build
//                                  reads them next to its page, through Vite's BASE_URL; the site's pages are at its root),
//                                  and its sky's billboards and the Moon's flag (never $AGI's price: hard rule 8)
//   src/games/skybreak/style.css   its styles, its two fonts from ./fonts/
//   src/games/skybreak/fonts/      Geist and Geist Mono (woff2) and their license (SIL Open Font License 1.1)
//   skybreak.html                  its markup, between <!-- game:start --> and <!-- game:end -->: its title screen's back
//                                  button goes to the arcade (agi1.app/games), and it says AGI GAMES · BETA instead of
//                                  personal prototype
//   public/games/skybreak/         only the files it loads (RUNTIME), never the original 17.9 MB city or the provenance
//                                  records (they stay in the owner's folder; .gitignore keeps them out of git and the site)
//
// page.js (the AGI GAMES intro, then the run counter, then the game) and site.js (runs told to our server) are the site's
// own, not this tool's.
//
// Run (after a new version of the game; then npm test):
//   node tools/games/import-skybreak.mjs <the game's folder> [<its public folder>]
// the game's folder holding index.html, src/ and assets/ (skybreak/ in the owner's folder); its public folder by default
// <the game's folder>/../public/games/skybreak, which in the owner's folder is already this site's.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'src', 'games', 'skybreak');
const PAGE = join(ROOT, 'skybreak.html');
const PUBLIC = join(ROOT, 'public', 'games', 'skybreak');

// the files it loads, and only those (src/renderer.js: her 3D character, the launch city in two sizes, the list of her
// motions and the one motion in it)
export const RUNTIME = ['characters/agi1-high.vsplat', 'environment/launch-plaza-medium.spz', 'environment/launch-plaza-low.spz',
  'motions/manifest.json', 'motions/idle.glb'];
export const FONTS = ['geist.woff2', 'mono.woff2', 'FONT-LICENSE.txt'];
// the site's own files in its folder, never written or removed by this tool
export const OWN = ['page.js', 'site.js', 'guide.js', 'guide.css', 'flight.js', 'aerie.js', 'dragon.js', 'festival.js', 'festival.css', 'keyart.webp'];

// [file, its text now, what it becomes, how many times it's there]
export const PATCHES = [
  // Dragon Line
  ["main.js","if (platform?.hint) hint(platform.hint);","if (platform?.hint && !(festival && elapsed < 5400)) hint(platform.hint);",1],
  ["save.js","export const SAVE_KEY='agi1-skybreak-v2';","import { REWORK } from '../kit/env.js';\nexport const SAVE_KEY=REWORK?'agi1-skybreak-dragon':'agi1-skybreak-v2';",1],
  ["main.js","if (replay?.target)","if (!festival && replay?.target)",1],
  // Sunwing flight, keyboard and touch.
  ["main.js", "renderer.scene.app.on('update', frame);", "renderer.scene.app.on('update', tickFlight);", 1],
  ["main.js", "import { createReplay } from './replay.js';\n\nconst $ =", "import { createReplay } from './replay.js';\nimport { Flight } from './flight.js';\nimport { createFestival } from './festival.js';\nimport { createAerie } from './aerie.js';\nimport { GOALS, earned, award } from '../trophies.js';\n\nconst $ =", 1],
  ["main.js", "let settings = getSettings();", "let settings = getSettings(), updateFlight, festival;\nconst flight = new Flight(world);", 1],
  ["main.js", "  physics.reset(spawn);\n  checkpoint", "  physics.reset(spawn);\n  flight.reset();\n  festival?.reset();\n  checkpoint", 1],
  ["main.js", "function frame() {\n  const now", "function stepFlight(controls) {\n  if (festival?.step(controls, PHYSICS.fixedStep, false)) return;\n  const event = flight.step(physics, PHYSICS.fixedStep, controls);\n  if (!event) return;\n  if (event === 'open') {\n    sound.tone(330, .28, 'triangle', .042, 940);\n    return;\n  }\n  if (renderer.quality !== 'low') renderer.burst(event.x, event.y - 1.2, event.z, '#56ffe7', .42, .31);\n  sound.play('checkpoint');\n  toast('SKY GATE ' + flight.taken.size + ' / ' + flight.gates.length + '  + LIFT', 'green');\n  if (!qa && !params.has('demo') && !window.__auto && !festival) award('skybreak');\n}\n\nfunction tickFlight() {\n  const now", 1],
  ["main.js", "    uiTime += dt; if (uiTime > .06)", "    festival?.draw(state, dt);\n    updateFlight(physics.player, state === 'playing', state === 'menu', state === 'playing' ? dt : 0);\n    uiTime += dt;\n    if (uiTime > .06)", 1],
  ["main.js", "  chart = new PriceChart($('price-chart'));", "  updateFlight = createAerie(renderer, flight);\n  festival = createFestival({ world, physics, renderer, input, sound, flight, toast, qa, award });\n  chart = new PriceChart($('price-chart'), {});", 1],
  ["main.js", "  hint(saved ? 'Back at your rift. The chart is still climbing.' : 'WASD to move \u00b7 Hold Space to jump \u00b7 Mouse to look');", "  hint(festival ? (TOUCH ? 'Hold DRAGON • Release on gold' : 'Hold F • Release on gold for a dragon leap') : saved ? 'Back at your rift. Jump twice to glide.' : TOUCH ? 'Left thumb to move / Jump twice to glide through rings' : 'Move with WASD / Press Space again in the air to glide');", 1],
  ["main.js", "for (const id of ['how', 'pause-help']) $(id).onclick = () => openDialog('help-screen');", "for (const id of ['how', 'pause-help']) $(id).onclick = () => {\n  $('wing-goal').textContent = (earned('skybreak') ? 'Star earned. ' : 'Star challenge. ') + GOALS.skybreak + '.';\n  openDialog('help-screen');\n};", 1],
  ["main.js", "dumps} big dumps \u00b7 ${SUMMIT_HEIGHT} metres, climbed by hand", "dumps} big dumps \u00b7 ${flight.taken.size} sky gates${festival ? festival.report() : ''} \u00b7 ${SUMMIT_HEIGHT} metres, climbed by hand", 1],
  // Keep the arcade compass, recent games and multi-touch controls across upstream imports.
  ["main.js", "import { PriceChart } from './hud.js';\nimport { ZONE_LOOKS }",
    "import { PriceChart } from './hud.js';\nimport { attachCompass } from './guide.js';\nimport './guide.css';\nimport { rememberGame } from '../collection.js';\nimport { ZONE_LOOKS }", 1],
  ["main.js", "let renderer, physics, input, chart,",
    "let renderer, physics, input, compass, chart,", 1],
  ["main.js", "  physics.setHazards(world.hazards);\n  progress",
    "  physics.setHazards(world.hazards);\n  compass = attachCompass(world, physics, input);\n  progress", 1],
  ["main.js", "return p ? { x: p.x, y: p.y + .08, z: p.z }",
    "return p ? { id: p.id, x: p.x, y: p.y + .08, z: p.z }", 1],
  ["main.js", "  renderer.facing = 90;   // she turned to face the title's camera; the run starts facing the climb",
    "  compass.reset(saved?.id ?? jump?.id);\n  if (!qa && !params.has('demo')) rememberGame('skybreak');\n  renderer.facing = 90;", 1],
  ["main.js", "  physics.reset(mode === 'rift' && checkpoint ? checkpoint : world.spawn);",
    "  const destination = mode === 'rift' && checkpoint ? checkpoint : world.spawn;\n  physics.reset(destination);\n  flight.reset(true);\n  festival?.reset(true);\n  compass.reset(destination.id);", 1],
  ["main.js", "    while (accumulator >= PHYSICS.fixedStep) { const controls = replay ? replay.sample(PHYSICS.fixedStep) : input.sample(anchor, PHYSICS.fixedStep); physics.step(PHYSICS.fixedStep, controls); accumulator -= PHYSICS.fixedStep; if (state !== 'playing') break; }",
    "    while (accumulator >= PHYSICS.fixedStep) {\n      const controls = replay ? festival ? {} : replay.sample(PHYSICS.fixedStep) : input.sample(anchor, PHYSICS.fixedStep);\n      if (replay && festival) {\n        if (!festival.step({}, PHYSICS.fixedStep, true)) physics.step(PHYSICS.fixedStep, {});\n      } else if (replay) physics.step(PHYSICS.fixedStep, controls);\n      else stepFlight(controls);\n      compass.land(physics.player.supportId);\n      accumulator -= PHYSICS.fixedStep;\n      if (state !== 'playing') break;\n    }", 1],
  ["main.js", "function updateHud() {\n  const p = physics.player;",
    "function updateHud() {\n  if (state === 'playing') compass.update();\n  const p = physics.player;", 1],
  ["input.js", "export class Input {\n  constructor(canvas,onPause,onRecover){",
    "import { bindTouchButtons } from './guide.js';\nexport class Input {\n  constructor(canvas, onPause, onRecover) {", 1],
  ["input.js", "    const hold=(id,on,off)=>{const b=document.getElementById(id);if(!b)return;\n      b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);b.classList.add('down');on();});\n      for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,()=>{if(!b.classList.contains('down'))return;b.classList.remove('down');off();});};\n    hold('touch-jump',()=>{this.keys.add('Space');this.jumpPressed=true;},()=>this.keys.delete('Space'));\n    hold('touch-grapple',()=>{this.keys.add('KeyE');this.grapplePressed=true;},()=>{this.keys.delete('KeyE');this.grappleReleased=true;});\n",
    "    const hold = bindTouchButtons(this);\n    hold('touch-jump',()=>{this.touchJump=true;this.jumpPressed=true;},()=>{this.touchJump=false;});\n    hold('touch-grapple',()=>{this.touchGrapple=true;this.grapplePressed=true;},()=>{this.touchGrapple=false;this.grappleReleased=true;});\n", 1],
  ["input.js", "  clear(){this.keys.clear();this.jumpPressed=false;this.grapplePressed=false;this.grappleReleased=true;this.drag=false;this.touchRoll=false;this.releaseStick?.();for(const b of document.querySelectorAll?.('#touch-controls .down')||[])b.classList.remove('down');}\n",
    "  clear() {\n    this.releaseStick();\n    this.releaseButtons();\n    this.keys.clear();\n    this.jumpPressed = this.grapplePressed = this.drag = false;\n    this.grappleReleased = true;\n  }\n", 1],
  ["input.js", "const jump=this.keys.has('Space')||!!pad",
    "const jump=this.keys.has('Space')||this.touchJump||!!pad", 1],
  ["input.js", "const grapple=this.keys.has('KeyE')||!!pad",
    "const grapple=this.keys.has('KeyE')||this.touchGrapple||!!pad", 1],
  ["input.js", "    const pad=Array.from(navigator.getGamepads?.()||[]).find(gamepad=>gamepad&&gamepad.connected!==false);",
    "    let pad;\n    try { pad = Array.from(navigator.getGamepads?.() || []).find(device => device && device.connected !== false); }\n    catch { /* Play continues on keyboard or touch if the browser blocks controllers. */ }", 1],
  ["input.js", "if(e.target.closest('input,textarea,select'))return;",
    "if(e.target.closest('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey)return;", 1],
  ['renderer.js', 'const asset = path => `${import.meta.env.BASE_URL}${path}`;', 'const asset = path => `/games/skybreak/${path}`;', 1],
  // hard rule 8 (nothing on the site promises gains): its sky's chart billboards chart the game's own made-up $SKY (its
  // altitude, like its ticker), never $AGI's price, and the flag on the Moon is AGI-1's, not the token's
  ['renderer.js', "['$AGI / USD', 'AGI-1 / ETH', '$AGI 1H', 'SKY / USD']", "['$SKY / ALT', 'AGI-1 / ALT', '$SKY 1H', 'SKY / MOON']", 1],
  ['renderer.js', "art.signLabel('$AGI', '#16c784', 'TO THE MOON')", "art.signLabel('AGI-1', '#16c784', 'TO THE MOON')", 1],
  ['style.css', "url('../assets/geist.woff2')", "url('./fonts/geist.woff2')", 1],
  ['style.css', "url('../assets/mono.woff2')", "url('./fonts/mono.woff2')", 1],
];
// [its text now, what it becomes, how many times it's there] in its markup
export const MARKUP_PATCHES = [
  ["<div id=\"bag\" class=\"bag\">",
    "<button id=\"bearing\" aria-label=\"Face the next platform\" title=\"Face the next platform (C)\"><svg id=\"needle\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path fill=\"currentColor\" d=\"M12 1 22 22 12 17 2 22Z\"/></svg><span><b id=\"bearing-label\">NEXT</b><strong id=\"bearing-distance\"></strong></span></button><div id=\"flight\"><b id=\"flight-label\">SUNWING</b><span>GATES <strong id=\"flight-count\">0</strong></span></div><div class=\"bag\" id=\"bag\">", 1],
  ["<p class=\"help-note\"><b>Gamepad:",
    "<p class=\"help-note\"><b id=\"wing-goal\"></b> Jump again in the air to glide. Steer through a ring for lift. Jump once more to fold or land to recharge. Tap the compass or press <kbd>C</kbd> to face the next landing. The distance is to its center. <b>Gamepad:", 1],
  // (2026-11-08) its title screen's back button goes to the arcade, and its kicker says AGI GAMES · BETA (a game's
  // start screen since that day, not a page's header)
  ['<a class="exit-pill" href="./" aria-label="Skybreak home"><svg aria-hidden="true"><use href="#i-back"/></svg><span>HOME</span></a>',
    '<a class="exit-pill" href="/games" aria-label="Back to AGI games"><svg aria-hidden="true"><use href="#i-back"/></svg><span>ARCADE</span></a>', 1],
  ['<p class="kicker"><span>PERSONAL PROTOTYPE</span><b>BUILD 02</b></p>', '<p class="kicker"><span>AGI GAMES</span><b>BETA</b></p>', 1],
  ['\n  <script type="module" src="./src/main.js"></script>', '', 1],   // the site's page.js loads it
];

const START = '<!-- game:start (written by tools/games/import-skybreak.mjs from the game\'s own markup: don\'t edit) -->';
const END = '<!-- game:end -->';

export function patch(text, patches, where) {
  let out = text;
  for (const [from, to, times] of patches) {
    const found = out.split(from).length - 1;
    if (found !== times) throw new Error(`${where}: expected ${times} × ${JSON.stringify(from.slice(0, 60))}, found ${found}`);
    out = out.split(from).join(to);
  }
  return out;
}

// the game's markup: everything in its <body>, patched, indented to sit in skybreak.html's <main>
export function markupOf(html) {
  const open = html.indexOf('<body>'), close = html.lastIndexOf('</body>');
  if (open < 0 || close < open) throw new Error('index.html: no <body>');
  const body = patch(html.slice(open + '<body>'.length, close), MARKUP_PATCHES, 'index.html');
  if (/\sstyle\s*=|<script|<style|\son\w+\s*=/i.test(body)) throw new Error('index.html: inline style, script or handler (the CSP allows none)');
  return body.split('\n').filter((l) => l.trim()).map((l) => `      ${l.replace(/^ {1,2}/, '').trimEnd()}`).join('\n');
}

export function writePage(page, markup) {
  const a = page.indexOf(START), b = page.indexOf(END);
  if (a < 0 || b < a) throw new Error('skybreak.html: no game:start / game:end markers');
  return `${page.slice(0, a + START.length)}\n${markup}\n      ${page.slice(b)}`;
}

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);

function main([gameArg, publicArg]) {
  if (!gameArg) throw new Error('usage: node tools/games/import-skybreak.mjs <the game\'s folder> [<its public folder>]');
  const game = resolve(gameArg);
  const pub = resolve(publicArg || join(game, '..', 'public', 'games', 'skybreak'));
  const src = join(game, 'src');
  for (const need of [join(game, 'index.html'), join(src, 'main.js'), join(src, 'style.css')]) {
    if (!existsSync(need)) throw new Error(`not the game's folder: ${need} is missing`);
  }

  // its modules and styles: what was there from an older version goes first (the site's own files stay)
  mkdirSync(join(OUT, 'fonts'), { recursive: true });
  for (const f of readdirSync(OUT)) if (/\.(js|css)$/.test(f) && !OWN.includes(f)) rmSync(join(OUT, f));
  const modules = readdirSync(src).filter((f) => /\.(js|css)$/.test(f)).sort();
  for (const f of modules) {
    if (OWN.includes(f)) throw new Error(`the game has a ${f}: the site's own file has that name`);
    const mine = PATCHES.filter(([file]) => file === f).map(([, from, to, times]) => [from, to, times]);
    writeFileSync(join(OUT, f), patch(readFileSync(join(src, f), 'utf8'), mine, f));
  }
  for (const [file] of PATCHES) if (!modules.includes(file)) throw new Error(`${file}: not in the game any more`);
  for (const f of FONTS) copyFileSync(join(game, 'assets', f), join(OUT, 'fonts', f));

  // its markup
  writeFileSync(PAGE, writePage(readFileSync(PAGE, 'utf8'), markupOf(readFileSync(join(game, 'index.html'), 'utf8'))));

  // its 3D files: only what it loads (copied unless its public folder is this site's own)
  const same = resolve(pub) === resolve(PUBLIC);
  for (const f of RUNTIME) {
    if (!existsSync(join(pub, f))) throw new Error(`its public folder has no ${f}`);
    if (!same) { mkdirSync(dirname(join(PUBLIC, f)), { recursive: true }); copyFileSync(join(pub, f), join(PUBLIC, f)); }
  }
  console.log(`✓ SKYBREAK: ${modules.length} modules and styles, ${FONTS.length} font files, its markup, and ${RUNTIME.length} 3D files`);
  for (const f of RUNTIME) console.log(`  ${f}  ${sha(join(PUBLIC, f))}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
