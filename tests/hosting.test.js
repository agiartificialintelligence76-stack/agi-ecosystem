// Tests for $0/month Cloudflare Pages + Render Free hosting stack (server/standalone.mjs, functions/[[path]].js,
// public/_headers, public/_redirects, public/_routes.json, render.yaml, and Cloudflare's 25 MiB single-file cap).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveRoute, createApiHandler } from '../server/standalone.mjs';
import { onRequest, resolveEdgeRoute } from '../functions/[[path]].js';
import { GAMES } from '../src/games/list.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('resolveRoute maps every API, MCP, Discord, RSS, and meme-share route cleanly', () => {
  assert.equal(resolveRoute('https://www.agi1.app/api/health')?.name, 'health');
  assert.equal(resolveRoute('https://www.agi1.app/healthz')?.name, 'health');
  const mcp = resolveRoute('https://www.agi1.app/mcp/v1?x=1');
  assert.equal(mcp?.name, 'launch');
  assert.equal(mcp?.url.searchParams.get('mcp'), '1');
  assert.equal(mcp?.url.searchParams.get('x'), '1');
  const dc = resolveRoute('https://www.agi1.app/discord/interactions');
  assert.equal(dc?.name, 'telegram');
  assert.equal(dc?.url.search, '?discord');
  const rss = resolveRoute('https://www.agi1.app/ainews/rss');
  assert.equal(rss?.name, 'health');
  assert.equal(rss?.url.search, '?ainews=1&format=rss');
  const share = resolveRoute('https://www.agi1.app/share/meme/vlad');
  assert.equal(share?.name, 'wallet');
  assert.equal(share?.url.search, '?meme-share=vlad');
  assert.equal(resolveRoute('https://www.agi1.app/api/unknown'), null);
  assert.equal(resolveRoute('https://www.agi1.app/memes'), null);
});

test('standalone Node API server serves Web Fetch handlers, forwards real IP, and handles 404/405/HEAD', async () => {
  let seenIp = '';
  const handler = createApiHandler({
    loaders: {
      health: async () => ({
        GET: (req) => {
          seenIp = req.headers.get('x-real-ip') || '';
          return Response.json({ ok: true, ip: seenIp }, { headers: { 'Cache-Control': 'no-store' } });
        },
      }),
      telegram: async () => ({
        POST: async (req) => Response.json({ echo: await req.json() }),
      }),
    },
  });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const r1 = await fetch(`${base}/api/health`, { headers: { 'cf-connecting-ip': '203.0.113.7' } });
    assert.equal(r1.status, 200);
    assert.deepEqual(await r1.json(), { ok: true, ip: '203.0.113.7' });
    assert.equal(seenIp, '203.0.113.7');

    const rHead = await fetch(`${base}/healthz`, { method: 'HEAD' });
    assert.equal(rHead.status, 200);
    assert.equal(await rHead.text(), '');

    const rPost = await fetch(`${base}/discord/interactions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ping: 1 }),
    });
    assert.equal(rPost.status, 200);
    assert.deepEqual(await rPost.json(), { echo: { ping: 1 } });

    const r405 = await fetch(`${base}/api/telegram`, { method: 'GET' });
    assert.equal(r405.status, 405);
    assert.match(r405.headers.get('allow') || '', /POST/);

    const r404 = await fetch(`${base}/not-an-api`);
    assert.equal(r404.status, 404);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Cloudflare Pages Function proxies API & aliases to API_ORIGIN with CF-Connecting-IP and handles missing config', async () => {
  const missing = await onRequest({
    request: new Request('https://www.agi1.app/api/health'),
    env: {},
    waitUntil() {},
    next: () => new Response('static'),
  });
  assert.equal(missing.status, 503);

  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), method: init.method, ip: init.headers.get('x-real-ip') });
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60' } });
  };
  try {
    const res = await onRequest({
      request: new Request('https://www.agi1.app/discord/interactions', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '198.51.100.4', 'content-type': 'application/json' },
        body: '{}',
      }),
      env: { API_ORIGIN: 'https://agi1-api.onrender.com/' },
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(res.status, 200);
    assert.deepEqual(seen[0], { url: 'https://agi1-api.onrender.com/api/telegram?discord', method: 'POST', ip: '198.51.100.4' });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Cloudflare Pages Function serves /api/market directly at the edge with DexScreener -> GeckoTerminal fallback', async () => {
  const ca = '0xfa31d04462746aaa24bc7e5626403e09e4b106ec';
  const realFetch = globalThis.fetch;
  try {
    // 1. DexScreener succeeds at the edge (does not even require API_ORIGIN)
    globalThis.fetch = async (url) => {
      if (String(url).startsWith('https://api.dexscreener.com/')) {
        return Response.json([{
          chainId: 'robinhood',
          baseToken: { address: ca },
          priceUsd: '0.00003619',
          marketCap: 36198,
          liquidity: { usd: 14069.73 },
          priceChange: { h24: 8.52 },
        }]);
      }
      throw new Error(`unexpected ${url}`);
    };
    const r1 = await onRequest({
      request: new Request('https://www.agi1.app/api/market'),
      env: {},
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.source, 'DexScreener');
    assert.equal(j1.mcap, 36198);
    assert.equal(j1.h24, 8.52);
    assert.equal(j1.liq, 14069.73);

    // 2. DexScreener 403 at edge -> falls back to GeckoTerminal
    globalThis.fetch = async (url) => {
      if (String(url).startsWith('https://api.dexscreener.com/')) return new Response('blocked', { status: 403 });
      if (String(url).startsWith('https://api.geckoterminal.com/')) {
        return Response.json({
          data: [{
            attributes: { base_token_price_usd: '0.0000367', market_cap_usd: '36695', reserve_in_usd: '14222', price_change_percentage: { h24: '12.09' } },
            relationships: { base_token: { data: { id: `robinhood_${ca}` } } },
          }],
        });
      }
      throw new Error(`unexpected ${url}`);
    };
    const r2 = await onRequest({
      request: new Request('https://www.agi1.app/api/market'),
      env: {},
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.equal(j2.source, 'GeckoTerminal');
    assert.equal(j2.mcap, 36695);
    assert.equal(j2.liq, 14222);

    // 3. POST -> 405
    const r405 = await onRequest({
      request: new Request('https://www.agi1.app/api/market', { method: 'POST' }),
      env: {},
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(r405.status, 405);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Cloudflare Pages Function runs core API routes on edge when secrets are set and keeps Studio/ffmpeg on API_ORIGIN', async () => {
  const edgeEnv = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_test_key_1234567890',
    PASS_SECRET: 'a'.repeat(40),
    TELEGRAM_BOT_TOKEN: '123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi',
    API_ORIGIN: 'https://agi1-api.onrender.com',
  };

  // Edge route selection
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/telegram'), 'POST', edgeEnv)?.name, 'telegram');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/discord/interactions'), 'POST', edgeEnv)?.url.search, '?discord');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed?buys'), 'GET', edgeEnv)?.name, 'feed');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed?games'), 'GET', edgeEnv)?.name, 'feed');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed'), 'GET', edgeEnv)?.name, 'feed');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/chat'), 'POST', edgeEnv)?.name, 'chat');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/wallet'), 'POST', edgeEnv)?.name, 'wallet');
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/share/meme/vlad'), 'GET', edgeEnv)?.url.search, '?meme-share=vlad');

  // Heavy native Studio/ffmpeg routes remain on API_ORIGIN (Render Free)
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed?studio'), 'GET', edgeEnv), null);
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed?vid-join'), 'POST', edgeEnv), null);
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/feed?vid-frame'), 'POST', edgeEnv), null);
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/api/launch'), 'GET', edgeEnv), null);
  assert.equal(resolveEdgeRoute(new URL('https://www.agi1.app/mcp/v1'), 'POST', edgeEnv), null);

  // Live edge execution without touching fetch/API_ORIGIN
  const realFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => { fetchCalled = true; throw new Error('should not hit upstream'); };
  try {
    const h = await onRequest({
      request: new Request('https://www.agi1.app/api/health'),
      env: edgeEnv,
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(h.status, 200);
    assert.equal(h.headers.get('x-agi1-runtime'), 'cloudflare-edge');
    assert.equal((await h.json()).ok, true);
    assert.equal(fetchCalled, false);

    // Unauthorized Telegram webhook is rejected right at the Cloudflare Edge (401)
    const tg = await onRequest({
      request: new Request('https://www.agi1.app/api/telegram', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'wrong' },
        body: '{}',
      }),
      env: edgeEnv,
      waitUntil() {},
      next: () => new Response('static'),
    });
    assert.equal(tg.status, 401);
    assert.equal(tg.headers.get('x-agi1-runtime'), 'cloudflare-edge');
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = realFetch;
  }

  // Studio buy GIF static asset exists for Workers buy-bot fallback
  assert.ok(statSync(join(ROOT, 'public', 'media', 'agi1-buy.mp4')).isFile(), 'missing public/media/agi1-buy.mp4');
});

test('Cloudflare Pages config files (_routes.json, _headers, _redirects, render.yaml) and 25 MiB per-file limit', () => {
  const routes = JSON.parse(read('public/_routes.json'));
  assert.equal(routes.version, 1);
  for (const inc of ['/api/*', '/mcp/v1', '/discord/interactions', '/share/meme/*', '/ainews/rss']) {
    assert.ok(routes.include.includes(inc), `missing ${inc} in public/_routes.json`);
  }
  const headers = read('public/_headers');
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(headers, /! Content-Security-Policy/);
  assert.match(headers, /\/memes\/\*[\s\S]*max-age=2592000/);
  const redirects = read('public/_redirects');
  assert.match(redirects, /^\/games\/skybreak \/skybreak 200$/m);
  assert.match(redirects, /^\/discord\/verify \/verify 200$/m);
  let seenDynamic = false;
  let staticCount = 0;
  let dynamicCount = 0;
  const rules = new Map();
  for (const raw of redirects.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [from, to, code] = line.split(/\s+/);
    assert.ok(from.startsWith('/'), `_redirects source must be relative: ${line}`);
    const isDynamic = from.includes('*') || from.includes(':');
    if (isDynamic) {
      seenDynamic = true;
      dynamicCount += 1;
    } else {
      // Static rules placed after a splat/placeholder count toward Cloudflare Pages' 100-dynamic-rule cap.
      assert.equal(seenDynamic, false, `static _redirects rule must come before splat rules: ${line}`);
      staticCount += 1;
    }
    rules.set(from, { to, code });
    if (code === '200') {
      // Clean URL targets (without .html) avoid Cloudflare Pages 308 Clean URL redirects.
      assert.ok(!to.endsWith('.html'), `_redirects 200 rewrite should use a clean URL without .html: ${line}`);
      const htmlFile = to === '/' ? 'index.html' : `${to.slice(1)}.html`;
      assert.ok(statSync(join(ROOT, htmlFile)).isFile(), `_redirects target HTML missing for ${line}: ${htmlFile}`);
    }
  }
  assert.ok(staticCount <= 2000, `too many static _redirects rules: ${staticCount}`);
  assert.ok(dynamicCount <= 100, `too many dynamic _redirects rules: ${dynamicCount}`);
  for (const id of Object.keys(GAMES)) {
    assert.deepEqual(rules.get(`/games/${id}`), { to: `/${id}`, code: '200' }, `missing /games/${id} rewrite`);
    assert.deepEqual(rules.get(`/games/${id}/`), { to: `/${id}`, code: '200' }, `missing /games/${id}/ rewrite`);
  }
  const render = read('render.yaml');
  assert.match(render, /startCommand: node server\/standalone\.mjs/);
  assert.match(render, /plan: free/);

  // Every single file in public/ must stay under Cloudflare Pages' 25 MiB (26,214,400 bytes) per-file limit.
  const MAX_CF_FILE = 25 * 1024 * 1024;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const size = statSync(full).size;
        assert.ok(size < MAX_CF_FILE, `${full} is ${(size / 1048576).toFixed(2)} MiB (exceeds Cloudflare Pages 25 MiB limit)`);
      }
    }
  };
  walk(join(ROOT, 'public'));
});
