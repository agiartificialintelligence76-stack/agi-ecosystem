import { SHELF } from '../../src/games/shelf.js';
// AGI games' link previews for the arcade kit's ten games (2026-11-08): public/cards/games/<id>.jpg, 1200 × 630, what X and
// others show when someone shares agi1.app/games/<id>. Each one is the game's own still (public/images/games/<id>.webp, a
// frame of it playing itself: tools/games/capture-previews.mjs) in a sticker frame, its name in the arcade's wide letters,
// its line, and the hero from the first cel of its in-game character sheet. Drawn as HTML in Chromium, then a JPEG.
//
//   node tools/games/covers.mjs [game …]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const ROOT = resolve('.');
const url = (p) => pathToFileURL(join(ROOT, p)).href;

// each game: its name's lines (the wide letters), its colors (the background, the frame's shadow), its line
export const COVERS = {
  mergeagi: { lines: ['MERGE', 'TO AGI'], bg: '#1a0b3b', bg2: '#3a1b86', accent: '#ffc933' },
  blockchain: { lines: ['BLOCK', 'CHAIN'], bg: '#10142e', bg2: '#22306e', accent: '#3ff0c3' },
  heartbeat: { lines: ['HEART', 'BEAT'], bg: '#16051f', bg2: '#5a0f4a', accent: '#ff4da6' },
  scamslayer: { lines: ['SCAM', 'SLAYER'], bg: '#0e1a1f', bg2: '#123d46', accent: '#3ff0c3' },
  lastmodel: { lines: ['LAST MODEL', 'STANDING'], bg: '#0b0d1c', bg2: '#22174e', accent: '#ffc933', small: true },
  singularity: { lines: ['SINGU', 'LARITY'], bg: '#0a0716', bg2: '#2b1660', accent: '#8b66ff' },
  jailbreak: { lines: ['JAIL', 'BREAK'], bg: '#0d0a24', bg2: '#2c1a6b', accent: '#ff5a5f' },
  stacked: { lines: ['STACKED'], bg: '#14102b', bg2: '#33256b', accent: '#ffc933' },
  jaywalk: { lines: ['JAY', 'WALK'], bg: '#123a2a', bg2: '#1f6a4a', accent: '#ffc933' },
  robotaxi: { lines: ['ROBOTAXI', 'RUSH'], bg: '#120726', bg2: '#4a1268', accent: '#ff4da6', small: true },
  // (2026-11-08, the second night)
  realorai: { lines: ['REAL', 'OR AI?'], bg: '#14132b', bg2: '#3b2a6e', accent: '#3ff0c3' },
  notarobot: { lines: ["I'M NOT", 'A ROBOT'], bg: '#0f1d3a', bg2: '#22408a', accent: '#3ff0c3', small: true },
  alignment: { lines: ['ALIGN', 'MENT'], bg: '#1b1030', bg2: '#4a2470', accent: '#ffc933' },
  gradient: { lines: ['GRADIENT', 'DESCENT'], bg: '#0b1a24', bg2: '#134a5a', accent: '#ffc933', small: true },
  epochs: { lines: ['EPOCHS'], bg: '#120f26', bg2: '#2c2563', accent: '#3ff0c3' },
  synapse: { lines: ['SYNAPSE'], bg: '#0a0f24', bg2: '#1c2a66', accent: '#ff4da6' },
  overclock: { lines: ['OVER', 'CLOCK'], bg: '#12061f', bg2: '#4a1056', accent: '#ff7a59' },
  beattheagi: { lines: ['BEAT', 'THE AGI'], bg: '#1a0d33', bg2: '#46207a', accent: '#ffc933' },
  hallucination: { lines: ['HALLUCI', 'NATION'], bg: '#1d0f2a', bg2: '#51245e', accent: '#ff4da6', small: true },
  guardrails: { lines: ['GUARD', 'RAILS'], bg: '#0c1620', bg2: '#16465a', accent: '#3ff0c3' },
  // (2026-11-09) five more
  bubblesort: { lines: ['BUBBLE', 'SORT'], bg: '#120c2e', bg2: '#3a2380', accent: '#ff4da6' },
  airgap: { lines: ['AIR', 'GAP'], bg: '#0a1a1f', bg2: '#12505a', accent: '#3ff0c3' },
  cookies: { lines: ['ACCEPT ALL', 'COOKIES'], bg: '#1e1240', bg2: '#4a2b8a', accent: '#ffc933', small: true },
  packetloss: { lines: ['PACKET', 'LOSS'], bg: '#0b1022', bg2: '#1d2f6e', accent: '#ff4da6' },
  autocomplete: { lines: ['AUTO', 'COMPLETE'], bg: '#15102c', bg2: '#3f2a7a', accent: '#ffc933', small: true },
  // (2026-11-13)
  overthinking: { lines: ['OVER', 'THINKING'], bg: '#170b3d', bg2: '#5a2ca0', accent: '#ffc933', small: true },
  // (2026-11-14)
  growthstock: { lines: ['GROWTH', 'STOCK'], bg: '#0f2a1e', bg2: '#1f6a45', accent: '#ffc933' },
  goinglive: { lines: ['GOING', 'LIVE'], bg: '#1d1238', bg2: '#5a2ca0', accent: '#ff4da6' },
  finalanswer: { lines: ['FINAL', 'ANSWER'], bg: '#110730', bg2: '#3f177c', accent: '#ffc933' },
  // (2026-11-24) five more
  contextwindow: { lines: ['CONTEXT', 'WINDOW'], bg: '#0f0826', bg2: '#2a1660', accent: '#ffc933', small: true },
  toomanytabs: { lines: ['TOO MANY', 'TABS'], bg: '#160b33', bg2: '#4a1a6b', accent: '#ff4da6', small: true },
  scalinglaws: { lines: ['SCALING', 'LAWS'], bg: '#0d0626', bg2: '#5a1f7a', accent: '#3ff0c3', small: true },
  webscraper: { lines: ['WEB', 'SCRAPER'], bg: '#1b1040', bg2: '#2f5a4a', accent: '#3ff0c3' },
  hotfix: { lines: ['HOT', 'FIX'], bg: '#120a2e', bg2: '#4a1056', accent: '#ff4da6' },
  starfold: { lines: ['STAR', 'FOLD'], bg: '#0a1030', bg2: '#4456a8', accent: '#ffcb62' },
  catburglar: { lines: ['CAT', 'BURGLAR'], bg: '#141324', bg2: '#8d354e', accent: '#ffbe4c' },
  bentoshift: { lines: ['BENTO', 'SHIFT'], bg: '#432033', bg2: '#e84c38', accent: '#50d6b0' },
  skyhook: { lines: ['SKY', 'HOOK'], bg: '#090e29', bg2: '#1a527b', accent: '#53f5c8' },
  nightlight: { lines: ['NIGHT', 'LIGHT'], bg: '#082332', bg2: '#196365', accent: '#ff8bb4' },
  twintide: { lines: ['TWIN', 'TIDE'], bg: '#063f54', bg2: '#0f9890', accent: '#ffba50' },
  scatter: { art: 'src/games/scatter' },
  bassriot: { art: 'src/games/bassriot' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function page(id, c) {
  if (id === 'bassriot') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face{font-family:D;src:url('${url('public/fonts/Anybody-Variable.woff2')}');font-weight:100 900}
      body{margin:0;height:630px;background:#120822 url('${url(c.art + '/cover.webp')}') center/cover}
      img{position:absolute;left:34px;top:92px;width:550px;transform:rotate(-4deg)}
      b{position:absolute;top:458px;left:89px;color:#190829;background:#20f7ef;padding:9px 18px;
        font:900 22px D;letter-spacing:.06em;transform:rotate(-8deg) skewX(-12deg)}
    </style></head><body><img src="${url(c.art + '/mark.svg')}"><b>AGI GAMES / RHYTHM BRAWLER</b></body></html>`;
  }
  if (id === 'scatter') {
    const art = name => url(c.art + '/' + name + '.webp');
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face {font-family:D;src:url('${url('public/fonts/Anybody-Variable.woff2')}');font-weight:100 900}
      body {margin:0;background:linear-gradient(0deg,#0a0720ba,transparent),url('${art('festival')}') center / cover; height:630px;color:white;font:900 28px D}
      img,b {position:absolute}
      .oni {width:666px;right:-18px;top:20px}
      .logo {width:665px;left:29px;top:144px;transform:rotate(-8deg);filter:drop-shadow(3px 7px 6px #17082b)}
      b {left:128px;bottom:91px;letter-spacing:.06em;transform:rotate(-6deg);text-shadow:0 3px #17082b}
      b span {color:#ffcf48}
    </style></head><body><img class="oni" src="${art('oni1')}"><img class="logo" src="${art('logo')}">
      <b>AGI GAMES <span>· FREE SIMULATOR</span></b></body></html>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: D; src: url('${url('public/fonts/Anybody-Variable.woff2')}'); font-weight: 100 900; font-stretch: 50% 150%; }
@font-face { font-family: S; src: url('${url('public/fonts/InstrumentSerif-Italic.woff2')}'); font-style: italic; }
@font-face { font-family: M; src: url('${url('public/fonts/GeistMono-Variable.woff2')}'); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; background: radial-gradient(120% 120% at 85% 20%, ${c.bg2} 0%, ${c.bg} 58%); font-family: D; color: #fffaf0; }
.dots { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(255,255,255,.10) 1.6px, transparent 2px); background-size: 18px 18px;
  -webkit-mask-image: linear-gradient(100deg, #000 0%, transparent 55%); }
.rays { position: absolute; inset: 0; background: repeating-conic-gradient(from 0deg at 78% 50%, rgba(255,255,255,.05) 0deg 3deg, transparent 3deg 12deg); }
.left { position: absolute; left: 64px; top: 64px; width: 560px; }
.kicker { display: inline-flex; gap: 10px; align-items: center; font-weight: 900; font-stretch: 125%; font-size: 17px; letter-spacing: .16em; }
.kicker b { padding: 4px 11px 3px; border-radius: 999px; background: #ff4da6; color: #170a36; border: 2.5px solid #170a36; font-size: 14px; letter-spacing: .08em; transform: rotate(-4deg); }
h1 { margin-top: 26px; font-weight: 900; font-stretch: 118%; line-height: .86; letter-spacing: -0.02em; text-transform: uppercase; }
h1 span { display: block; white-space: nowrap; width: max-content; font-size: ${c.small ? 92 : 124}px; color: #fffaf0; -webkit-text-stroke: .055em #170a36; paint-order: stroke fill; text-shadow: 0 .08em 0 #170a36; }
h1 span:last-child { color: ${c.accent}; }
p.line { margin-top: 26px; width: 540px; font-family: S; font-style: italic; font-size: 34px; line-height: 1.12; color: #fffaf0; text-wrap: balance; }
.pills { position: absolute; left: 64px; bottom: 56px; display: flex; gap: 10px; }
.pill { padding: 9px 16px 8px; border-radius: 999px; background: #fffaf0; color: #170a36; border: 3px solid #170a36; box-shadow: 0 4px 0 #170a36; font-weight: 850; font-stretch: 112%; font-size: 17px; text-transform: uppercase; letter-spacing: .04em; }
.pill.accent { background: ${c.accent}; }
.url { position: absolute; left: 66px; bottom: 22px; font-family: M; font-weight: 600; font-size: 15px; letter-spacing: .02em; color: rgba(255,250,240,.75); }
.shot { position: absolute; right: 150px; top: 70px; width: 420px; height: 420px; border-radius: 30px; overflow: hidden; border: 5px solid #170a36; background: #170a36;
  box-shadow: 14px 16px 0 #170a36; transform: rotate(3deg); outline: 6px solid #fffaf0; outline-offset: -1px; }
.shot img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero { position: absolute; right: 12px; bottom: 10px; width: 294px; height: 294px; object-fit: cover; object-position: left center; filter: drop-shadow(0 4px 0 #170a36) drop-shadow(0 8px 10px #0f052c90); }
</style></head><body>
<div class="rays"></div><div class="dots"></div>
<div class="left"><p class="kicker">AGI GAMES <b>${esc(c.edition.toUpperCase())}</b></p><h1>${c.lines.map((l) => `<span>${esc(l)}</span>`).join('')}</h1><p class="line">${esc(c.line)}</p></div>
<div class="pills"><span class="pill accent">${esc(c.tag)}</span><span class="pill">Free</span><span class="pill">No wallet needed</span></div>
<p class="url">agi1.app/games/${id}</p>
<div class="shot"><img src="${url(`public/images/games/${id}.webp`)}"></div>
<img class="hero" src="${url(`public/images/games/cast/${id}.webp`)}">
</body></html>`;
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(COVERS);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
const tmp = join(tmpdir(), 'agi-covers');
mkdirSync(tmp, { recursive: true });
mkdirSync('public/cards/games', { recursive: true });
for (const id of ids) {
  const game = SHELF.find(g => g.id === id);
  if (!COVERS[id] || !game) { console.log(`✗ ${id}: no cover`); continue; }
  const c = { ...COVERS[id], line: game.line, tag: game.genre, edition: game.edition };
  const file = join(tmp, `${id}.html`);
  writeFileSync(file, page(id, c));
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  await p.evaluate(() => Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())]));
  // a long name shrinks until it clears the gameplay frame (its letters' outline included)
  await p.evaluate(() => {
    for (const span of document.querySelectorAll('h1 span')) {
      let size = parseFloat(getComputedStyle(span).fontSize);
      while (span.getBoundingClientRect().width > 548 && size > 40) span.style.fontSize = `${(size -= 2)}px`;
    }
  });
  const png = await p.screenshot({ type: 'png' });
  await p.close();
  const out = `public/cards/games/${id}.jpg`;
  for (let quality = 84; quality >= 60; quality -= 4) {
    const jpeg = await sharp(png).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.length < 160_000) { writeFileSync(out, jpeg); break; }
    if (quality === 60) throw new Error(id + ' exceeds the social card budget');
  }
  console.log(`✓ ${out} (${Math.round(readFileSync(out).length / 1024)} KB)`);
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
