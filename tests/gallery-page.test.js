import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const file = (f) => new URL(`../${f}`, import.meta.url);
const read = (f) => readFileSync(file(f), 'utf8');

test('gallery: gallery.html exists, loads /src/gallery/page.js, obeys CSP, sets canonical, and keeps safety disclaimers', () => {
  assert.ok(existsSync(file('gallery.html')), 'gallery.html exists');
  const page = read('gallery.html');
  assert.match(page, /<script type="module" src="\/src\/gallery\/page\.js"><\/script>/);
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>|style="/i.test(page), 'no inline scripts or style attributes (CSP)');
  assert.match(page, /<link\b[^>]*rel="canonical"[^>]*href="__SITE__\/gallery"[^>]*>/);
  assert.match(page, /not financial advice/i);
  assert.ok(page.includes('href="/#safety"'), 'links to /#safety');
});

test('gallery: src/gallery/page.js initializes theme/menu, uses showModal(), and avoids inline style mutations', () => {
  assert.ok(existsSync(file('src/gallery/page.js')), 'src/gallery/page.js exists');
  const js = read('src/gallery/page.js');
  assert.match(js, /startTheme\(\);/);
  assert.match(js, /startMenu\(\);/);
  assert.match(js, /showModal\(\)/, 'uses native <dialog>.showModal()');
  assert.ok(!/\.style\.cssText|setAttribute\(\s*['"]style['"]/.test(js), 'no .style.cssText or setAttribute("style")');
});

test('gallery: src/styles/gallery.css rules are strictly scoped with .gl-', () => {
  assert.ok(existsSync(file('src/styles/gallery.css')), 'src/styles/gallery.css exists');
  const css = read('src/styles/gallery.css')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@font-face\s*\{[^}]*\}/g, '');
  for (const rule of css.match(/[^{}@]+(?=\{)/g) || []) {
    const sel = rule.trim();
    if (!sel || /^(from|to|\d+%)$/.test(sel) || /^(keyframes|media|supports) /.test(sel) || /^(max-width|min-width|prefers)/.test(sel)) continue;
    for (const part of sel.split(/,(?![^(]*\))/)) {
      const s = part.trim();
      if (!s) continue;
      assert.match(s, /\.gl-/, `gallery.css rule "${s}" is scoped with .gl-`);
    }
  }
});

test('gallery: src/gallery/data.js exports SEASON_1 (ep0..ep4), DISCOGRAPHY (>=8 tracks), FINALE_POLL (3 options), and BOUNTY_RULES', async () => {
  assert.ok(existsSync(file('src/gallery/data.js')), 'src/gallery/data.js exists');
  const { SEASON_1, DISCOGRAPHY, FINALE_POLL, BOUNTY_RULES } = await import('../src/gallery/data.js');

  const epIds = Array.isArray(SEASON_1)
    ? SEASON_1.map((ep) => ep?.id ?? ep?.slug ?? ep?.key)
    : Object.keys(SEASON_1 || {});
  assert.deepEqual(epIds, ['ep0', 'ep1', 'ep2', 'ep3', 'ep4'], 'SEASON_1 has 5 episodes ep0..ep4');

  const trackCount = Array.isArray(DISCOGRAPHY) ? DISCOGRAPHY.length : Object.keys(DISCOGRAPHY || {}).length;
  assert.ok(trackCount >= 8, `DISCOGRAPHY has at least 8 tracks (got ${trackCount})`);

  const pollOptions = Array.isArray(FINALE_POLL)
    ? FINALE_POLL
    : (FINALE_POLL?.options ?? FINALE_POLL?.choices ?? []);
  assert.equal(pollOptions.length, 3, 'FINALE_POLL has 3 options');

  assert.ok(
    BOUNTY_RULES && (typeof BOUNTY_RULES === 'string'
      ? BOUNTY_RULES.trim().length > 0
      : Array.isArray(BOUNTY_RULES)
        ? BOUNTY_RULES.length > 0
        : Object.keys(BOUNTY_RULES).length > 0),
    'BOUNTY_RULES is exported and non-empty'
  );
});

test('gallery: vite.config.js builds gallery.html and scripts/share-pages.js processes dist/gallery.html', () => {
  assert.match(read('vite.config.js'), /gallery:\s*['"]gallery\.html['"]/, 'vite.config.js includes gallery: "gallery.html"');
  assert.match(read('scripts/share-pages.js'), /['"]dist\/gallery\.html['"]/, 'scripts/share-pages.js includes "dist/gallery.html"');
});
