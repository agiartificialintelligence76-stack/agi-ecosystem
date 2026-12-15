// On a local Vite dev server, render the same seeded bots the live titles
// use. Capture the central action at 30fps, without page UI or the intro.
// node tools/games/capture-reworks.mjs [game ...]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import sharp from 'sharp';
import { GAMES } from '../../src/games/list.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE || 'http://127.0.0.1:5187';
const out = 'public/images/games';
const names = Object.keys(GAMES).filter(id => id !== 'trenchingsimulator');
const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--mute-audio'] });
mkdirSync(out, { recursive: true });
async function record(id) {
  if (!names.includes(id)) throw Error('Unknown rework ' + id);
  const page = await browser.newPage({ viewport: { width: 480, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const file = out + '/' + id;
  let encoder;
  try {
    await page.goto(base + '/games/' + id + '?demo&seed=7');
    await page.waitForSelector('.ak-board canvas', { timeout: 12000 });
    await page.evaluate(async id => {
      const game = await import('/src/games/' + id + '/rework.js');
      const canvas = document.createElement('canvas');
      canvas.width = 480; canvas.height = 720;
      const c = canvas.getContext('2d', { alpha: false });
      const crop = document.createElement('canvas');
      crop.width = crop.height = 480;
      const lens = crop.getContext('2d');
      let state = game.create(7);
      await document.fonts.load('800 16px "AK Sans"');
      window.renderNext = () => {
        for (let j = 0; j < 2; j++) {
          if (state.over) state = game.create(7);
          state.t += 1/60;
          game.bot(state);
          if (!state.over) game.tick(state, 1/60);
        }
        c.save();
        c.scale(1.2, 1.2);
        game.draw(c, state, false);
        c.restore();
        // Keep the taxi and guest in frame at the two ends of the street.
        const top = id === 'robotaxi' ? Math.max(0, Math.min(240, state.y * 1.2 - 240)) : 120;
        lens.drawImage(canvas, 0, -Math.round(top));
        return crop.toDataURL('image/jpeg', .94).split(',')[1];
      };
    }, id);
    await page.waitForTimeout(350);
    encoder = spawn(process.env.FFMPEG_BIN || 'ffmpeg', ['-loglevel','error','-y','-f','image2pipe',
      '-framerate','30','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','3',
      '-pix_fmt','yuv420p','-g','60','-crf',id === 'skybreak' ? '28' : '24','-movflags','+faststart',file+'.mp4'],
      { stdio: ['pipe','ignore','inherit'], windowsHide: true });
    const result = once(encoder, 'close');
    const frames = { starfold: 35, heartbeat: 48, finalanswer: 21, airgap: 30, cookies: 35, autocomplete: 54 };
    const poster = frames[id] ?? 84;
    for (let frame = 0; frame < 180; frame += 12) {
      const images = await page.evaluate(() => Array.from({length:12}, () => window.renderNext()));
      for (const [i,data] of images.entries()) {
        const raw = Buffer.from(data,'base64');
        if (frame + i === poster) writeFileSync(file+'.webp', await sharp(raw).webp({ quality: 86 }).toBuffer());
        if (!encoder.stdin.write(raw)) await once(encoder.stdin,'drain');
      }
    }
    encoder.stdin.end();
    if ((await result)[0] !== 0 || errors.length) throw Error('Capture failed ' + id + ' ' + errors.join(', '));
    console.log(id, statSync(file+'.mp4').size);
  } finally {
    if (encoder && encoder.exitCode === null) encoder.kill();
    await page.close();
  }
}
try {
  for (const id of only.length ? only : names) await record(id);
} finally {
  await browser.close();
}
