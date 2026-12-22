// Pure-JS Telegram alert link helpers for AGI Studio (extracted from server/inf-admin.js so Telegram webhook
// execution on Cloudflare Pages Functions / Workers never pulls in Studio's ffmpeg/sharp/gltf-transform modules).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { rpc } from './limits.js';

export const ALERTS_LINK_MS = 24 * 3600_000;

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (secret, body) => b64(createHmac('sha256', String(secret)).update(`agi-studio-alerts:${body}`).digest()).slice(0, 16);

export function alertsCode(cfg, { who, now = Date.now() }) {
  const until = Math.floor((now + ALERTS_LINK_MS) / 1000).toString(36).padStart(7, '0');
  const body = who === 'owner' ? `o${until}` : `s${until}${String(who).slice(0, 16)}`;
  return `a${body}${sign(cfg.passSecret, body)}`;
}

const CODE = /^a([os])([0-9a-z]{7})([A-Za-z0-9_-]{16})?([A-Za-z0-9_-]{16})$/;

// → { who: 'owner' } · { who: 'staff', prefix } · null (not one, or expired, or not ours)
export function readAlertsCode(cfg, text, now = Date.now()) {
  const m = CODE.exec(String(text ?? '').trim());
  if (!m || (m[1] === 'o') !== !m[3]) return null;
  const body = `${m[1]}${m[2]}${m[3] || ''}`;
  const want = Buffer.from(sign(cfg.passSecret, body)), got = Buffer.from(m[4]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (parseInt(m[2], 36) * 1000 < now) return null;
  return m[1] === 'o' ? { who: 'owner' } : { who: 'staff', prefix: m[3] };
}

export const ALERT_WORDS = {
  on: (who) => `AGI Studio alerts are on for this chat 💜 ${who === 'owner'
    ? 'You\'ll hear when a balance runs low, and about new support tickets and reports.'
    : who === 'mod' ? 'You\'ll hear about new support tickets and reports.' : 'You\'ll hear about new support tickets.'} /stop turns them off.`,
  expired: 'That alerts link expired (they last a day): get a new one on the page you got it from.',
  not_staff: "That alerts link is for someone who isn't on AGI Studio's team any more.",
  too_many: 'That account has 5 chats with alerts already: /stop in one of them first.',
};

// /start with an alerts code, in her bot's private chat. → what to say
export async function alertsStart(cfg, chat, text, now = Date.now()) {
  const c = readAlertsCode(cfg, text, now);
  if (!c) return ALERT_WORDS.expired;
  let who = 'owner', role = 'owner';
  if (c.who === 'staff') {
    const list = await rpc(cfg, 'inf_staff_list', {}, 'studio');
    const member = (Array.isArray(list) ? list : []).find((t) => String(t?.code).startsWith(c.prefix));
    if (!member) return ALERT_WORDS.not_staff;
    who = member.code;
    role = member.role;
  }
  const r = await rpc(cfg, 'inf_alert_add', { p_chat: chat, p_who: who }, 'studio');
  if (r?.ok === true) return ALERT_WORDS.on(role);
  return r?.why === 'too_many' ? ALERT_WORDS.too_many : ALERT_WORDS.not_staff;
}

// /stop: a chat's alerts off too (and a chat that blocked her bot). → true when it had them
export async function alertsOff(cfg, chat) {
  try { return (await rpc(cfg, 'inf_alert_off', { p_chat: chat }, 'studio')) === true; } catch (err) {
    if (err?.code !== 'PGRST202') console.warn(`[studio] turning a chat's alerts off: ${err?.message}`);
    return false;
  }
}
