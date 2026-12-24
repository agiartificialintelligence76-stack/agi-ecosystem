import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const file = (f) => new URL(`../${f}`, import.meta.url);
const read = (f) => readFileSync(file(f), 'utf8');

test('kit: kit.html exists, loads /src/kit/page.js, obeys CSP, sets canonical, and keeps safety disclaimers', () => {
  assert.ok(existsSync(file('kit.html')), 'kit.html exists');
  const page = read('kit.html');
  assert.match(page, /<script type="module" src="\/src\/kit\/page\.js"><\/script>/);
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>|style="/i.test(page), 'no inline scripts or style attributes (CSP)');
  assert.match(page, /<link\b[^>]*rel="canonical"[^>]*href="__SITE__\/kit"[^>]*>/);
  assert.match(page, /not financial advice/i);
  assert.ok(page.includes('href="/#safety"'), 'links to /#safety');
});

test('kit: src/kit/page.js initializes theme/menu, uses showModal(), and avoids inline style mutations', () => {
  assert.ok(existsSync(file('src/kit/page.js')), 'src/kit/page.js exists');
  const js = read('src/kit/page.js');
  assert.match(js, /startTheme\(\);/);
  assert.match(js, /startMenu\(\);/);
  assert.match(js, /showModal\(\)/, 'uses native <dialog>.showModal()');
  assert.ok(!/\.style\.cssText|setAttribute\(\s*['"]style['"]/.test(js), 'no .style.cssText or setAttribute("style")');
});

test('kit: src/styles/kit.css rules are strictly scoped with .kt-', () => {
  assert.ok(existsSync(file('src/styles/kit.css')), 'src/styles/kit.css exists');
  const css = read('src/styles/kit.css')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@font-face\s*\{[^}]*\}/g, '');
  for (const rule of css.match(/[^{}@]+(?=\{)/g) || []) {
    const sel = rule.trim();
    if (!sel || /^(from|to|\d+%)$/.test(sel) || /^(keyframes|media|supports) /.test(sel) || /^(max-width|min-width|prefers)/.test(sel)) continue;
    for (const part of sel.split(/,(?![^(]*\))/)) {
      const s = part.trim();
      if (!s) continue;
      assert.match(s, /\.kt-/, `kit.css rule "${s}" is scoped with .kt-`);
    }
  }
});

test('kit: src/kit/data.js exports PALETTE, KIT_ASSETS, CANON_RULES, PROMPT_RECIPES (>=5 models) and studio-preset.js exports valid /studio/ URLs', async () => {
  assert.ok(existsSync(file('src/kit/data.js')), 'src/kit/data.js exists');
  const { PALETTE, KIT_ASSETS, CANON_RULES, PROMPT_RECIPES } = await import('../src/kit/data.js');

  assert.ok(PALETTE && (Array.isArray(PALETTE) ? PALETTE.length > 0 : Object.keys(PALETTE).length > 0), 'PALETTE is exported and non-empty');
  assert.ok(KIT_ASSETS && (Array.isArray(KIT_ASSETS) ? KIT_ASSETS.length > 0 : Object.keys(KIT_ASSETS).length > 0), 'KIT_ASSETS is exported and non-empty');
  assert.ok(CANON_RULES && (Array.isArray(CANON_RULES) ? CANON_RULES.length > 0 : Object.keys(CANON_RULES).length > 0), 'CANON_RULES is exported and non-empty');

  const recipeCount = Array.isArray(PROMPT_RECIPES) ? PROMPT_RECIPES.length : Object.keys(PROMPT_RECIPES || {}).length;
  assert.ok(recipeCount >= 5, `PROMPT_RECIPES includes at least 5 models (got ${recipeCount})`);

  assert.ok(existsSync(file('src/kit/studio-preset.js')), 'src/kit/studio-preset.js exists');
  const presetMod = await import('../src/kit/studio-preset.js');
  const sampleRecipe = Array.isArray(PROMPT_RECIPES) ? PROMPT_RECIPES[0] : Object.values(PROMPT_RECIPES)[0];
  const foundUrls = [];

  const collectUrls = (val) => {
    if (typeof val === 'string' && val.includes('/studio/')) foundUrls.push(val);
    else if (Array.isArray(val)) val.forEach(collectUrls);
    else if (val && typeof val === 'object') Object.values(val).forEach(collectUrls);
  };

  for (const exported of Object.values(presetMod)) {
    if (typeof exported === 'function') {
      for (const arg of [sampleRecipe, 'AGI-1', undefined]) {
        try {
          collectUrls(exported(arg));
        } catch {
          // ignore argument shapes that do not match this helper
        }
      }
    } else {
      collectUrls(exported);
    }
  }

  assert.ok(foundUrls.length > 0, 'studio-preset.js exports at least one /studio/ URL');
  for (const raw of foundUrls) {
    assert.match(raw, /^\/studio\//, `studio preset URL starts with /studio/: ${raw}`);
    const parsed = new URL(raw, 'https://agi1.app');
    assert.equal(parsed.origin, 'https://agi1.app', `studio preset URL stays on-site: ${raw}`);
    assert.ok(parsed.pathname.startsWith('/studio/'), `studio preset pathname starts with /studio/: ${raw}`);
  }
});

test('kit: vite.config.js builds kit.html and scripts/share-pages.js processes dist/kit.html', () => {
  assert.match(read('vite.config.js'), /kit:\s*['"]kit\.html['"]/, 'vite.config.js includes kit: "kit.html"');
  assert.match(read('scripts/share-pages.js'), /['"]dist\/kit\.html['"]/, 'scripts/share-pages.js includes "dist/kit.html"');
});
