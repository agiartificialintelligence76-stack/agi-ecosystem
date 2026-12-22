// Cloudflare Pages Function: runs AGI-1's core pure-JS API routes (Telegram & Discord bots,
// /api/market, /api/health, /api/feed ?buys/?games/main, /api/chat, /api/voice, /api/diary,
// /api/keepalive, /api/cloakmesh, /api/live, /api/wallet, /api/checker, RSS, meme shares)
// directly on Cloudflare's $0 edge runtime (zero Render Free instance hours, zero cold starts).
// Heavy native routes requiring ffmpeg / sharp / gltf-transform (AGI Studio /api/launch, /mcp/v1,
// /api/feed?studio, POST /api/feed?vid-join|vid-frame) proxy to env.API_ORIGIN (Render Free),
// so Render sleeps when Studio is idle and stays well inside its 750 free hours/month cap.
// Static pages, games, music, and meme videos bypass this function completely via public/_routes.json.

const SKIP_REQ_HEADERS = new Set(['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'cf-ray', 'cf-visitor', 'cf-ipcountry']);
const SKIP_RES_HEADERS = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade']);
const AGI_CA = '0xfa31d04462746aaa24bc7e5626403e09e4b106ec';
const EDGE_UA = 'Mozilla/5.0 (compatible; AGI1/1.0; +https://www.agi1.app)';
const REQUEST_CONTEXT = Symbol.for('@vercel/request-context');
const IS_WORKERS = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

const EDGE_LOADERS = {
  health: () => import('../api/health.js'),
  telegram: () => import('../api/telegram.js'),
  chat: () => import('../api/chat.js'),
  voice: () => import('../api/voice.js'),
  diary: () => import('../api/diary.js'),
  keepalive: () => import('../api/keepalive.js'),
  cloakmesh: () => import('../api/cloakmesh.js'),
  live: () => import('../api/live.js'),
  wallet: () => import('../api/wallet.js'),
  checker: () => import('../api/checker.js'),
  feed: async () => {
    const { edgeFeedGet, answer } = await import('../server/feed-core.js');
    return {
      GET: edgeFeedGet,
      POST: () => answer({ error: 'method_not_allowed' }, 405),
    };
  },
};

const finiteNum = (v) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

function parseDexScreener(data) {
  const pairs = Array.isArray(data) ? data : Array.isArray(data?.pairs) ? data.pairs : [];
  let best = null;
  let bestLiq = -1;
  for (const p of pairs) {
    if (!p || p.chainId !== 'robinhood') continue;
    if (String(p.baseToken?.address || '').toLowerCase() !== AGI_CA) continue;
    const price = finiteNum(p.priceUsd);
    if (price === null || price <= 0) continue;
    const liq = finiteNum(p.liquidity?.usd) ?? 0;
    if (liq > bestLiq) { best = p; bestLiq = liq; }
  }
  if (!best) return null;
  const mcap = finiteNum(best.marketCap) ?? finiteNum(best.fdv);
  if (!(mcap > 0)) return null;
  const liq = finiteNum(best.liquidity?.usd);
  return {
    mcap,
    h24: finiteNum(best.priceChange?.h24),
    liq: liq !== null && liq >= 0 ? liq : null,
    source: 'DexScreener',
  };
}

function parseGeckoTerminal(data) {
  const pools = Array.isArray(data?.data) ? data.data : [];
  const wantId = `robinhood_${AGI_CA}`;
  let best = null;
  let bestLiq = -1;
  for (const p of pools) {
    const a = p?.attributes;
    if (!a || typeof a !== 'object') continue;
    const baseId = p?.relationships?.base_token?.data?.id;
    if (typeof baseId === 'string' && baseId.toLowerCase() !== wantId) continue;
    const price = finiteNum(a.base_token_price_usd) ?? finiteNum(a.token_price_usd);
    if (price === null || price <= 0) continue;
    const liq = finiteNum(a.reserve_in_usd) ?? 0;
    if (liq > bestLiq) { best = a; bestLiq = liq; }
  }
  if (!best) return null;
  const mcap = finiteNum(best.market_cap_usd) ?? finiteNum(best.fdv_usd);
  if (!(mcap > 0)) return null;
  const liq = finiteNum(best.reserve_in_usd);
  return {
    mcap,
    h24: finiteNum(best.price_change_percentage?.h24),
    liq: liq !== null && liq >= 0 ? liq : null,
    source: 'GeckoTerminal',
  };
}

async function handleEdgeMarket(request, reqUrl, context) {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return Response.json(
      { error: 'method_not_allowed' },
      { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } },
    );
  }
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = cache ? new Request(new URL('/api/market', reqUrl.origin).href, { method: 'GET' }) : null;
  if (cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      return method === 'HEAD' ? new Response(null, { status: hit.status, headers: hit.headers }) : hit;
    }
  }

  let market = null;
  try {
    const r = await fetch(`https://api.dexscreener.com/tokens/v1/robinhood/${AGI_CA}`, {
      headers: { Accept: 'application/json', 'User-Agent': EDGE_UA },
      signal: AbortSignal.timeout(4000),
    });
    if (r.ok) market = parseDexScreener(await r.json());
  } catch { /* fall back to GeckoTerminal */ }

  if (!market) {
    try {
      const r = await fetch(`https://api.geckoterminal.com/api/v2/networks/robinhood/tokens/${AGI_CA}/pools?page=1`, {
        headers: { Accept: 'application/json;version=20230302', 'User-Agent': EDGE_UA },
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) market = parseGeckoTerminal(await r.json());
    } catch { /* unavailable */ }
  }

  if (!market) {
    return Response.json(
      { error: 'market_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } },
    );
  }

  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=30, s-maxage=30',
    'X-Content-Type-Options': 'nosniff',
    'X-AGI1-Runtime': 'cloudflare-edge',
  };
  const body = JSON.stringify({ ...market, updatedAt: Date.now() });
  const response = new Response(method === 'HEAD' ? null : body, { status: 200, headers });
  if (cacheKey) {
    const stored = new Response(body, { status: 200, headers });
    context.waitUntil(cache.put(cacheKey, stored));
  }
  return response;
}

function mapTarget(url, origin) {
  const p = url.pathname;
  if (p === '/mcp/v1' || p === '/mcp/v1/') {
    const out = new URL('/api/launch?mcp=1', origin);
    for (const [k, v] of url.searchParams) if (k !== 'mcp') out.searchParams.append(k, v);
    return out;
  }
  if (p === '/discord/interactions' || p === '/discord/interactions/') {
    return new URL('/api/telegram?discord', origin);
  }
  if (p === '/ainews/rss' || p === '/ainews/rss/') {
    return new URL('/api/health?ainews=1&format=rss', origin);
  }
  const share = /^\/share\/meme\/([^/]+)\/?$/.exec(p);
  if (share) {
    return new URL(`/api/wallet?meme-share=${encodeURIComponent(decodeURIComponent(share[1]))}`, origin);
  }
  if (p.startsWith('/api/')) {
    return new URL(`${p}${url.search}`, origin);
  }
  return null;
}

function hasEdgeCore(env) {
  return Boolean(
    env
    && typeof env.SUPABASE_URL === 'string' && env.SUPABASE_URL.trim()
    && typeof env.SUPABASE_SECRET_KEY === 'string' && env.SUPABASE_SECRET_KEY.trim()
    && typeof env.PASS_SECRET === 'string' && env.PASS_SECRET.trim().length >= 32,
  );
}

// Resolve whether a request should execute natively on Cloudflare Pages Functions (edge)
// instead of proxying to Render Free (env.API_ORIGIN). Returns { name, url } or null.
export function resolveEdgeRoute(reqUrl, method, env) {
  if (!hasEdgeCore(env)) return null;
  const p = reqUrl.pathname;
  const upper = String(method || 'GET').toUpperCase();

  if (p === '/discord/interactions' || p === '/discord/interactions/') {
    return { name: 'telegram', url: new URL('/api/telegram?discord', reqUrl.origin) };
  }
  if (p === '/ainews/rss' || p === '/ainews/rss/') {
    return { name: 'health', url: new URL('/api/health?ainews=1&format=rss', reqUrl.origin) };
  }
  const share = /^\/share\/meme\/([^/]+)\/?$/.exec(p);
  if (share) {
    return {
      name: 'wallet',
      url: new URL(`/api/wallet?meme-share=${encodeURIComponent(decodeURIComponent(share[1]))}`, reqUrl.origin),
    };
  }
  if (p === '/api/feed' || p === '/api/feed/') {
    // Keep ffmpeg/sharp/gltf-transform Studio clock & video join/frame jobs on Render Free
    if (reqUrl.search === '?studio') return null;
    if (upper === 'POST' && (reqUrl.search === '?vid-join' || reqUrl.search === '?vid-frame')) return null;
    return { name: 'feed', url: reqUrl };
  }
  const m = /^\/api\/([a-z0-9-]+)\/?$/.exec(p);
  if (m && Object.hasOwn(EDGE_LOADERS, m[1])) {
    return { name: m[1], url: reqUrl };
  }
  return null;
}

function edgeTtl(cacheControl) {
  const cc = String(cacheControl || '').toLowerCase();
  if (!cc || !cc.includes('public') || cc.includes('no-store') || cc.includes('private')) return 0;
  const sm = /s-maxage=(\d+)/.exec(cc);
  if (sm) return Number(sm[1]);
  const ma = /max-age=(\d+)/.exec(cc);
  return ma ? Number(ma[1]) : 0;
}

async function runWithEdgeEnv(env, context, fn) {
  const prevCtx = globalThis[REQUEST_CONTEXT];
  if (typeof context?.waitUntil === 'function') {
    globalThis[REQUEST_CONTEXT] = {
      get: () => ({ waitUntil: (promise) => context.waitUntil(promise) }),
    };
  }

  // On Cloudflare Workers (nodejs_compat_populate_process_env), all requests in an isolate share
  // identical env bindings, so we sync string values without tearing them down mid-flight for
  // concurrent requests. In Node unit tests, restore previous values so each test stays isolated.
  const saved = !IS_WORKERS && typeof process !== 'undefined' && process.env ? new Map() : null;
  if (typeof process !== 'undefined' && process.env && env && typeof env === 'object') {
    for (const [k, v] of Object.entries(env)) {
      if (typeof v !== 'string') continue;
      if (saved) saved.set(k, Object.hasOwn(process.env, k) ? process.env[k] : undefined);
      if (process.env[k] !== v) process.env[k] = v;
    }
  }
  try {
    return await fn();
  } finally {
    if (saved) {
      for (const [k, prev] of saved.entries()) {
        if (prev === undefined) delete process.env[k];
        else process.env[k] = prev;
      }
      if (prevCtx === undefined) delete globalThis[REQUEST_CONTEXT];
      else globalThis[REQUEST_CONTEXT] = prevCtx;
    }
  }
}

function buildEdgeRequest(request, targetUrl, method) {
  const needsRewrite = targetUrl.href !== request.url;
  const cfIp = request.headers.get('cf-connecting-ip');
  const needsIpHeader = Boolean(cfIp && !request.headers.get('x-real-ip'));
  if (!needsRewrite && !needsIpHeader) return request;

  const headers = new Headers(request.headers);
  if (cfIp) {
    if (!headers.has('x-real-ip')) headers.set('x-real-ip', cfIp);
    if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', cfIp);
  }
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const init = {
    method,
    headers,
    ...(hasBody && request.body ? { body: request.body, duplex: 'half' } : {}),
  };
  return new Request(targetUrl.href, init);
}

function finishResponse(raw, method, runtimeHeader) {
  const outHeaders = new Headers();
  for (const [k, v] of raw.headers.entries()) {
    if (!SKIP_RES_HEADERS.has(k.toLowerCase())) outHeaders.append(k, v);
  }
  if (!outHeaders.has('x-content-type-options')) outHeaders.set('X-Content-Type-Options', 'nosniff');
  if (runtimeHeader && !outHeaders.has('x-agi1-runtime')) outHeaders.set('X-AGI1-Runtime', runtimeHeader);

  const nullBody = method === 'HEAD' || raw.status === 204 || raw.status === 205 || raw.status === 304;
  return new Response(nullBody ? null : raw.body, {
    status: raw.status,
    statusText: raw.statusText,
    headers: outHeaders,
  });
}

function maybeCacheResponse(response, method, cache, cacheKey, context) {
  if (!cacheKey || response.status !== 200 || response.headers.has('set-cookie')) return;
  const ttl = edgeTtl(response.headers.get('cache-control'));
  if (ttl > 0 && method === 'GET') {
    const toCache = response.clone();
    const cacheHeaders = new Headers(toCache.headers);
    cacheHeaders.set('Cache-Control', `public, max-age=${ttl}`);
    const stored = new Response(toCache.body, { status: 200, headers: cacheHeaders });
    context.waitUntil(cache.put(cacheKey, stored));
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const reqUrl = new URL(request.url);
  if (reqUrl.pathname === '/api/market' || reqUrl.pathname === '/api/market/') {
    return handleEdgeMarket(request, reqUrl, context);
  }

  const method = request.method.toUpperCase();
  const canCache = (method === 'GET' || method === 'HEAD')
    && !request.headers.get('authorization')
    && !request.headers.get('range');

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = canCache && cache ? new Request(reqUrl.href, { method: 'GET' }) : null;

  if (cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      if (method === 'HEAD') return new Response(null, { status: hit.status, headers: hit.headers });
      return hit;
    }
  }

  // 1. Native Cloudflare Edge execution for core pure-JS routes ($0/mo, zero Render hours)
  const edgeMatch = resolveEdgeRoute(reqUrl, method, env);
  if (edgeMatch) {
    try {
      const mod = await EDGE_LOADERS[edgeMatch.name]();
      const handler = method === 'HEAD' ? (mod.HEAD || mod.GET) : mod[method];
      if (typeof handler !== 'function') {
        const allow = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].filter((m) => typeof mod[m] === 'function');
        if (allow.includes('GET') && !allow.includes('HEAD')) allow.push('HEAD');
        return Response.json(
          { error: 'method_not_allowed' },
          { status: 405, headers: { Allow: allow.join(', '), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-AGI1-Runtime': 'cloudflare-edge' } },
        );
      }
      const edgeReq = buildEdgeRequest(request, edgeMatch.url, method);
      const raw = await runWithEdgeEnv(env, context, () => handler(edgeReq));
      const response = finishResponse(raw, method, 'cloudflare-edge');
      maybeCacheResponse(response, method, cache, cacheKey, context);
      return response;
    } catch (err) {
      console.error(`[edge] ${method} ${reqUrl.pathname} failed:`, err?.message || err);
      return Response.json(
        { error: 'internal_error' },
        { status: 500, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-AGI1-Runtime': 'cloudflare-edge' } },
      );
    }
  }

  // 2. Fallback proxy to Render Free (API_ORIGIN) for heavy ffmpeg/sharp Studio routes or proxy-only envs
  const origin = String(env.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+$/i.test(origin)) {
    return Response.json(
      { error: 'api_origin_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const target = mapTarget(reqUrl, origin);
  if (!target) return context.next();

  const headers = new Headers();
  for (const [k, v] of request.headers.entries()) {
    if (!SKIP_REQ_HEADERS.has(k.toLowerCase())) headers.set(k, v);
  }
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) {
    headers.set('x-real-ip', clientIp);
    headers.set('x-forwarded-for', clientIp);
  }
  headers.set('x-forwarded-host', reqUrl.host);
  headers.set('x-forwarded-proto', reqUrl.protocol.replace(':', ''));

  const hasBody = method !== 'GET' && method !== 'HEAD';
  let upstream;
  try {
    upstream = await fetch(target.href, {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch {
    return Response.json(
      { error: 'upstream_unavailable' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const response = finishResponse(upstream, method, null);
  maybeCacheResponse(response, method, cache, cacheKey, context);
  return response;
}
