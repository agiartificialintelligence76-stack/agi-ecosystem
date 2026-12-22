// Telegram's Bot API for AGI-1's bot (2026-09-29; moved here from server/telegram.js on 2026-10-03, so her group mode,
// server/tg-groups.js, can use it without the two files importing each other): her token, one API call, sending a text,
// a daily code of a chat or a person, and the site's address. Every call to Telegram comes from our server; the token
// never reaches a browser.
import { createHmac } from 'node:crypto';

const IS_WORKERS = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
if (!IS_WORKERS) {
  const dnsMod = 'node:dns', netMod = 'node:net';
  import(/* @vite-ignore */ dnsMod).then((m) => m.default?.setDefaultResultOrder?.('ipv4first')).catch(() => {});
  import(/* @vite-ignore */ netMod).then((m) => {
    m.default?.setDefaultAutoSelectFamily?.(false);
    m.default?.setDefaultAutoSelectFamilyAttemptTimeout?.(2000);
  }).catch(() => {});
}

const API = 'https://api.telegram.org/bot';
const TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

// The bot's token (BotFather gives it), or '' when it isn't set or doesn't look like one
export const tgToken = (env = process.env) => (TOKEN.test(String(env.TELEGRAM_BOT_TOKEN || '').trim()) ? String(env.TELEGRAM_BOT_TOKEN).trim() : '');
// The bot's own Telegram id: the number before the token's colon (Telegram's own rule), or null
export const botIdOf = (token) => {
  const id = Number(String(token ?? '').split(':')[0]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// The site's address, where Telegram finds us: SITE_URL, else Vercel's production address (like the link previews'), else
// agi1.app. Her bot's webhook is <it>/api/telegram, and (2026-10-14) her songs are <it>/music/… (server/tg-music.js), so a
// song is sent from the same address that already works for the webhook. null when it isn't a plain https address.
export function siteBase(env = process.env) {
  const raw = env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://agi1.app');
  const base = String(raw).trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(base) ? base : null;
}

// A daily code for one Telegram chat's (or one person's) message limits, like the site's daily visitor code: never the
// number itself. A private chat's number is its person's account number, so a person's code is the same in her private
// chat and in a group (one Stranger's day for both).
const b64url = (buf) => Buffer.from(buf).toString('base64url');
export const chatCode = (secret, chat, day) => `t:${b64url(createHmac('sha256', secret).update(`tg:${day}:${chat}`).digest()).slice(0, 32)}`;

// Telegram's answers can quote the token back (in an address): never in a log line
export const scrub = (text, token) => {
  let s = String(text ?? '');
  if (token) s = s.split(token).join('[token]');
  return s.replace(/\d{5,15}:[A-Za-z0-9_-]{30,60}/g, '[token]').replace(/\s+/g, ' ').trim().slice(0, 200);
};

function causeDetail(err) {
  const c = err?.cause;
  if (!c) return '';
  if (Array.isArray(c.errors) && c.errors.length) {
    const parts = c.errors.map((e) => e?.code || e?.message).filter(Boolean);
    if (parts.length) return parts.join(', ');
  }
  return c.code || c.message || '';
}

async function httpsPostIpv4(urlStr, headers, body, timeoutMs) {
  const httpsMod = 'node:https';
  const https = (await import(/* @vite-ignore */ httpsMod)).default;
  let payload;
  const reqHeaders = { ...headers };
  if (body instanceof FormData) {
    const formRes = new Response(body);
    const ct = formRes.headers.get('content-type');
    if (ct) reqHeaders['Content-Type'] = ct;
    payload = Buffer.from(await formRes.arrayBuffer());
  } else {
    payload = Buffer.from(String(body), 'utf8');
  }
  reqHeaders['Content-Length'] = String(payload.length);

  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request({
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port || 443,
      path: `${u.pathname}${u.search}`,
      method: 'POST',
      family: 4,
      headers: reqHeaders,
      timeout: timeoutMs,
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve(new Response(Buffer.concat(chunks), {
          status: res.statusCode || 502,
          headers: { 'content-type': String(res.headers['content-type'] || 'application/json') },
        }));
      });
      res.on('error', reject);
    });
    req.on('timeout', () => {
      req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }));
    });
    req.on('error', reject);
    req.end(payload);
  });
}

// One Bot API call. → its result · throws an error with .status, .description (Telegram's own words, without the token),
// .retryAfter (seconds, when Telegram says "too many") and .gone (the person blocked the bot or deleted their account, or the
// chat doesn't exist: forget them)
export async function tgCall(token, method, params = {}, { timeoutMs = 8000, files = null } = {}) {
  // (files: { name: { bytes, filename, type } } → sent as a form, for a file Telegram doesn't have yet: her buy GIF, and a
  // song Telegram couldn't fetch from our address, server/tg-music.js)
  let body = JSON.stringify(params), headers = { 'Content-Type': 'application/json' };
  if (files) {
    body = new FormData();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    for (const [k, f] of Object.entries(files)) body.append(k, new Blob([f.bytes], { type: f.type }), f.filename);
    headers = {};
  }
  const url = `${API}${token}/${method}`;
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (!IS_WORKERS && err instanceof TypeError && err.cause) {
      try {
        res = await httpsPostIpv4(url, headers, body, timeoutMs);
      } catch (v4Err) {
        const detail = [causeDetail(err), v4Err?.code || v4Err?.message].filter(Boolean).join(' | ');
        throw new Error(scrub(`telegram ${method}: ${err.message}${detail ? ` (${detail})` : ''}`, token));
      }
    } else {
      throw err;
    }
  }
  return answerOf(res, method, token);
}
async function answerOf(res, method, token) {
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  if (res.ok && body?.ok === true) return body.result;
  const said = scrub(body?.description, token);
  const err = new Error(`telegram ${method}: HTTP ${res.status}${said ? ` (${said})` : ''}`);
  err.status = res.status;
  err.description = said;
  err.retryAfter = Number(body?.parameters?.retry_after) > 0 ? Number(body.parameters.retry_after) : null;
  err.gone = res.status === 403 || (res.status === 400 && /chat not found|user is deactivated|bot was blocked|can't initiate/i.test(said));
  throw err;
}
// What people can send her besides text (she says she only reads text); anything else without text (service messages,
// like a pinned message) gets no answer
export const MEDIA = ['sticker', 'photo', 'voice', 'video', 'video_note', 'animation', 'audio', 'document', 'location', 'venue', 'contact', 'poll', 'dice'];

// Plain text only (no Telegram formatting, so nothing in it becomes a link or a mention by accident), no link previews
export const say = (token, chat, text, extra = {}, options = {}) =>
  tgCall(token, 'sendMessage', { chat_id: chat, text, link_preview_options: { is_disabled: true }, ...extra }, options);
