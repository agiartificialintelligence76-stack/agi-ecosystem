// Cloudflare Pages Function: proxies dynamic /api/* (and webhook/share/RSS/MCP) routes to the
// standalone Node.js backend (Render Free: env.API_ORIGIN) with Cloudflare edge caching for
// public s-maxage responses. Static pages, games, music, and meme videos bypass this function
// completely via public/_routes.json (unlimited free Cloudflare Pages bandwidth & requests).

const SKIP_REQ_HEADERS = new Set(['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'cf-ray', 'cf-visitor', 'cf-ipcountry']);
const SKIP_RES_HEADERS = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade']);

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
  const origin = String(env.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+$/i.test(origin)) {
    return Response.json(
      { error: 'api_origin_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const reqUrl = new URL(request.url);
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
