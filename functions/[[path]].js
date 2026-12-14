// Cloudflare Pages Function: proxies dynamic /api/* (and webhook/share/RSS/MCP) routes to the
// standalone Node.js backend (Render Free: env.API_ORIGIN) with Cloudflare edge caching for
// public s-maxage responses. Static pages, games, music, and meme videos bypass this function
// completely via public/_routes.json (unlimited free Cloudflare Pages bandwidth & requests).

const SKIP_REQ_HEADERS = new Set(['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'cf-ray', 'cf-visitor', 'cf-ipcountry']);
const SKIP_RES_HEADERS = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade']);
const AGI_CA = '0xfa31d04462746aaa24bc7e5626403e09e4b106ec';
const EDGE_UA = 'Mozilla/5.0 (compatible; AGI1/1.0; +https://www.agi1.app)';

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

async function handleEdgeMarket(request, reqUrl, waitUntil) {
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
  };
  const body = JSON.stringify({ ...market, updatedAt: Date.now() });
  const response = new Response(method === 'HEAD' ? null : body, { status: 200, headers });
  if (cacheKey) {
    const stored = new Response(body, { status: 200, headers });
    waitUntil(cache.put(cacheKey, stored));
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

function edgeTtl(cacheControl) {
  const cc = String(cacheControl || '').toLowerCase();
  if (!cc || !cc.includes('public') || cc.includes('no-store') || cc.includes('private')) return 0;
  const sm = /s-maxage=(\d+)/.exec(cc);
  if (sm) return Number(sm[1]);
  const ma = /max-age=(\d+)/.exec(cc);
  return ma ? Number(ma[1]) : 0;
}

export async function onRequest(context) {
  const { request, env, waitUntil } = context;
  const reqUrl = new URL(request.url);
  if (reqUrl.pathname === '/api/market' || reqUrl.pathname === '/api/market/') {
    return handleEdgeMarket(request, reqUrl, waitUntil);
  }
  const origin = String(env.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+$/i.test(origin)) {
    return Response.json(
      { error: 'api_origin_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const target = mapTarget(reqUrl, origin);
  if (!target) return context.next();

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

  const outHeaders = new Headers();
  for (const [k, v] of upstream.headers.entries()) {
    if (!SKIP_RES_HEADERS.has(k.toLowerCase())) outHeaders.append(k, v);
  }
  if (!outHeaders.has('x-content-type-options')) outHeaders.set('X-Content-Type-Options', 'nosniff');

  const nullBody = method === 'HEAD' || upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
  const response = new Response(nullBody ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });

  if (cacheKey && upstream.status === 200 && !outHeaders.has('set-cookie')) {
    const ttl = edgeTtl(outHeaders.get('cache-control'));
    if (ttl > 0 && method === 'GET') {
      const toCache = response.clone();
      const cacheHeaders = new Headers(toCache.headers);
      // Cloudflare's caches.default respects s-maxage / max-age directly; ensure public TTL is preserved.
      cacheHeaders.set('Cache-Control', `public, max-age=${ttl}`);
      const stored = new Response(toCache.body, { status: 200, headers: cacheHeaders });
      waitUntil(cache.put(cacheKey, stored));
    }
  }

  return response;
}
