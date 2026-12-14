// Standalone Node.js API server for hosting /api/* off Vercel (Render Free, Railway, Fly.io, or any VPS).
// Serves the exact same 12 Web-Fetch API modules (api/*.js) with lazy loading, streaming Request/Response
// bodies, real visitor IP forwarding, and a built-in UTC cron scheduler (replacing Vercel Legacy Crons).
import dns from 'node:dns';
import http from 'node:http';
import net from 'node:net';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

// Render Free (AWS Singapore) containers have no working IPv6 outbound route, and Node 22's
// 250 ms Happy Eyeballs timer drops Singapore-to-EU handshakes (notably api.telegram.org).
dns.setDefaultResultOrder?.('ipv4first');
net.setDefaultAutoSelectFamily?.(false);
net.setDefaultAutoSelectFamilyAttemptTimeout?.(2000);

const API_LOADERS = {
  chat: () => import('../api/chat.js'),
  checker: () => import('../api/checker.js'),
  cloakmesh: () => import('../api/cloakmesh.js'),
  diary: () => import('../api/diary.js'),
  feed: () => import('../api/feed.js'),
  health: () => import('../api/health.js'),
  keepalive: () => import('../api/keepalive.js'),
  launch: () => import('../api/launch.js'),
  live: () => import('../api/live.js'),
  telegram: () => import('../api/telegram.js'),
  voice: () => import('../api/voice.js'),
  wallet: () => import('../api/wallet.js'),
};

const MAX_UPLOAD_BYTES = 55 * 1024 * 1024; // covers 50 MB Discord /post and Studio uploads

export function resolveRoute(rawUrl) {
  const url = new URL(rawUrl || '/', 'http://localhost');
  const p = url.pathname;
  if (p === '/healthz') return { name: 'health', url };
  if (p === '/mcp/v1' || p === '/mcp/v1/') {
    const rewritten = new URL('/api/launch?mcp=1', url.origin);
    for (const [k, v] of url.searchParams) if (k !== 'mcp') rewritten.searchParams.append(k, v);
    return { name: 'launch', url: rewritten };
  }
  if (p === '/discord/interactions' || p === '/discord/interactions/') {
    const rewritten = new URL('/api/telegram?discord', url.origin);
    return { name: 'telegram', url: rewritten };
  }
  if (p === '/ainews/rss' || p === '/ainews/rss/') {
    const rewritten = new URL('/api/health?ainews=1&format=rss', url.origin);
    return { name: 'health', url: rewritten };
  }
  const share = /^\/share\/meme\/([^/]+)\/?$/.exec(p);
  if (share) {
    const rewritten = new URL(`/api/wallet?meme-share=${encodeURIComponent(decodeURIComponent(share[1]))}`, url.origin);
    return { name: 'wallet', url: rewritten };
  }
  const api = /^\/api\/([a-z]+)\/?$/.exec(p);
  if (api && Object.hasOwn(API_LOADERS, api[1])) {
    return { name: api[1], url };
  }
  return null;
}

function readBody(req, limit = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limit) {
        req.destroy();
        const err = new Error('payload_too_large');
        err.code = 'TOO_LARGE';
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0)));
    req.on('error', reject);
  });
}

function buildHeaders(req) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }
  // Ensure server/security.js clientIp() sees the real visitor IP behind Cloudflare Pages / Render.
  if (!headers.get('x-real-ip')) {
    const cfIp = headers.get('cf-connecting-ip');
    const fwd = (headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const remote = req.socket?.remoteAddress || '';
    const ip = (cfIp || fwd || remote).trim();
    if (ip) headers.set('x-real-ip', ip);
  }
  return headers;
}

export function createApiHandler({ loaders = API_LOADERS } = {}) {
  const loaded = new Map();
  const load = (name) => {
    if (!loaded.has(name)) loaded.set(name, loaders[name]());
    return loaded.get(name);
  };

  return async function handle(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https';
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'www.agi1.app').split(',')[0].trim();
    const fullUrl = `${proto}://${host}${req.url || '/'}`;

    const match = resolveRoute(fullUrl);
    if (!match) {
      res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end('{"error":"not_found"}');
      return;
    }

    try {
      const mod = await load(match.name);
      const handler = mod[method] || (method === 'HEAD' ? mod.GET : null);
      if (typeof handler !== 'function') {
        const allow = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'].filter((m) => typeof mod[m] === 'function');
        res.writeHead(405, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          ...(allow.length ? { Allow: allow.join(', ') } : {}),
        });
        res.end('{"error":"method_not_allowed"}');
        return;
      }

      const headers = buildHeaders(req);
      const hasBody = method !== 'GET' && method !== 'HEAD';
      let body;
      if (hasBody) {
        try {
          body = await readBody(req);
        } catch (err) {
          if (err?.code === 'TOO_LARGE') {
            res.writeHead(413, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end('{"error":"too_large"}');
            return;
          }
          throw err;
        }
      }

      const webReq = new Request(match.url.href, {
        method,
        headers,
        ...(hasBody && body.length ? { body } : {}),
      });
      const webRes = await handler(webReq);

      const outHeaders = {};
      for (const [k, v] of webRes.headers.entries()) {
        const lower = k.toLowerCase();
        if (lower === 'transfer-encoding' || lower === 'set-cookie') continue;
        outHeaders[k] = v;
      }
      const cookies = typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
      if (cookies.length) outHeaders['set-cookie'] = cookies;
      res.writeHead(webRes.status, outHeaders);
      if (method === 'HEAD' || !webRes.body || webRes.status === 204 || webRes.status === 205 || webRes.status === 304) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(webRes.body);
      nodeStream.on('error', () => { if (!res.writableEnded) res.end(); });
      nodeStream.pipe(res);
    } catch (err) {
      console.error(`[standalone] ${method} ${match.url.pathname} failed:`, err?.message || err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end('{"error":"internal_error"}');
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

// Built-in UTC cron scheduler matching vercel.json's 11 daily schedules:
//   keepalive: 03:00, 11:00, 19:00 UTC
//   feed:      01:30, 04:30, 07:30, 10:30, 13:30, 16:30, 19:30, 22:30 UTC
// Plus a one-time startup Telegram connectBot() so webhook + / menus self-heal right after deploy.
const KEEPALIVE_HOURS = new Set([3, 11, 19]);
const FEED_HOURS = new Set([1, 4, 7, 10, 13, 16, 19, 22]);

export function startInternalCrons({ env = process.env } = {}) {
  if (env.DISABLE_INTERNAL_CRONS === '1') return () => {};
  const secret = String(env.CRON_SECRET || '');
  const seen = new Set();

  const runPath = async (route, loader) => {
    if (secret.length < 16) return;
    try {
      const mod = await loader();
      const base = (env.SITE_URL || 'https://www.agi1.app').replace(/\/+$/, '');
      const req = new Request(`${base}${route}`, {
        headers: { authorization: `Bearer ${secret}` },
      });
      const res = await mod.GET(req);
      console.log(`[cron] ${route} -> HTTP ${res.status}`);
    } catch (err) {
      console.error(`[cron] ${route} failed:`, err?.message || err);
    }
  };

  // Auto-connect Telegram bot 15 s after startup so webhook & slash menus are always fresh after a deploy.
  const bootTimer = setTimeout(async () => {
    try {
      const [{ getConfig }, { connectBot }] = await Promise.all([
        import('./config.js'),
        import('./telegram.js'),
      ]);
      const cfg = getConfig(env);
      if (!env.TELEGRAM_BOT_TOKEN || cfg.passSecret.length < 32) return;
      const out = await connectBot(cfg, env);
      console.log('[startup] telegram connectBot:', JSON.stringify(out));
    } catch (err) {
      console.warn('[startup] telegram connectBot skipped:', err?.message || err);
    }
  }, 15_000);
  bootTimer.unref?.();

  const tick = () => {
    const now = new Date();
    const y = now.getUTCFullYear();
    const mo = now.getUTCMonth() + 1;
    const d = now.getUTCDate();
    const h = now.getUTCHours();
    const m = now.getUTCMinutes();
    const key = `${y}-${mo}-${d}-${h}:${m}`;
    if (seen.has(key)) return;
    if (m === 0 && KEEPALIVE_HOURS.has(h)) {
      seen.add(key);
      runPath('/api/keepalive', API_LOADERS.keepalive);
    } else if (m === 30 && FEED_HOURS.has(h)) {
      seen.add(key);
      runPath('/api/feed', API_LOADERS.feed);
    }
    if (seen.size > 48) {
      const oldest = seen.values().next().value;
      seen.delete(oldest);
    }
  };

  const interval = setInterval(tick, 30_000);
  interval.unref?.();
  return () => {
    clearTimeout(bootTimer);
    clearInterval(interval);
  };
}

export function startServer({ port = Number(process.env.PORT || 3000), host = '0.0.0.0' } = {}) {
  const server = http.createServer(createApiHandler());
  const stopCrons = startInternalCrons();
  server.listen(port, host, () => {
    console.log(`[standalone] AGI-1 API listening on http://${host}:${port}`);
  });
  const shutdown = () => {
    stopCrons();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref?.();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  return { server, stopCrons };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
