// Pure-JS core feed, buy-bot, and games handlers shared by api/feed.js (Node/Render/Vercel) and
// functions/[[path]].js (Cloudflare Pages Functions). Keeps all ffmpeg/sharp/gltf-transform Studio
// jobs out of the Cloudflare Edge bundle so Supabase Cron (?buys, ?games) and daily feed crons run
// 100% on Cloudflare's $0 free tier without waking Render Free.
import { createHash, timingSafeEqual } from 'node:crypto';
import { getConfig } from './config.js';
import { tgToken } from './tg-api.js';
import { buyKey, checkBuys } from './buys.js';
import { gameKey, gamesTick, gamesOn } from './games.js';

const feedParts = () => Promise.all([import('./telegram.js'), import('./feed.js'), import('./tg-groups.js')]);
export const ROLES_SCHEDULE = '*/5 * * * *';

const fingerprint = (text) => createHash('sha256').update(String(text)).digest();
export const sameSecret = (a, b) => timingSafeEqual(fingerprint(a), fingerprint(b));
export const answer = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const IS_WORKERS = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
const EDGE_FEED_HOURS = new Set([1, 4, 7, 10, 13, 16, 19, 22]);
const EDGE_DIARY_HOURS = new Set([3, 11, 19]);
let lastGamesAiNewsAt = 0;
let lastGamesStrangersAt = 0;
let lastEdgeFeedSlot = '';
let lastEdgeDiarySlot = '';

// the buy bot's check: the key first (from the database), then clank.trade, then her groups
export async function buysCheck(request) {
  const cfg = getConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseKey) {
    console.error('[buys] SUPABASE_URL or SUPABASE_SECRET_KEY is missing');
    return answer({ error: 'not_configured' }, 503);
  }
  let key;
  try { key = await buyKey(cfg); } catch (err) {
    console.error(`[buys] couldn't read the buy bot's key: ${err.message}`);
    return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 503);
  }
  if (!key || !sameSecret(request.headers.get('authorization') || '', `Bearer ${key}`)) return answer({ error: 'unauthorized' }, 401);
  const now = Date.now();
  try {
    const out = await checkBuys(cfg, tgToken(), { now, deadline: now + 19_000 });
    if (out.posted || out.failed || out.skipped || out.stopped) {
      console.log(`[buys] ${out.buys} new $AGI buy(s): posted ${out.posted}, failed ${out.failed}, skipped ${out.skipped}${out.stopped ? `, stopped (${out.stopped})` : ''}`);
    }
    return answer({ ok: true, ...out });
  } catch (err) {
    console.warn(`[buys] couldn't check $AGI's buys: ${err.message}`);
    return answer({ error: 'unavailable' }, 502);
  }
}

// her quizzes' clock: the key first (from the database), then her groups
export async function gamesCheck(request) {
  const cfg = getConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseKey) {
    console.error('[games] SUPABASE_URL or SUPABASE_SECRET_KEY is missing');
    return answer({ error: 'not_configured' }, 503);
  }
  let key;
  try { key = await gameKey(cfg); } catch (err) {
    console.error(`[games] couldn't read the games' key: ${err.message}`);
    return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 503);
  }
  if (!key || !sameSecret(request.headers.get('authorization') || '', `Bearer ${key}`)) return answer({ error: 'unauthorized' }, 401);
  const token = tgToken();
  // off: TELEGRAM_GAMES=off, no group in TELEGRAM_GROUPS, or no bot (the clock keeps calling; nothing is read or posted)
  if (!gamesOn(cfg) || !token) return answer({ ok: true, off: !cfg.tgGames ? 'off' : !token ? 'no_bot' : 'no_groups' });
  const now = Date.now();
  try {
    const out = await gamesTick(cfg, token, { now, deadline: now + 19_000 });
    // (2026-11-23) Wake up AI News Telegram alerts (groups + DM subs) on the Supabase clock
    // whenever time remains (2m in-memory gate + 3m/5m Supabase cooldown; Gemini Pulse still strictly 30m).
    if (cfg.tgAiNews && cfg.ainewsPulse && cfg.geminiKey && now - lastGamesAiNewsAt >= 2 * 60_000 && now + 19_000 - Date.now() >= 7_000) {
      lastGamesAiNewsAt = now;
      try {
        const { tickTelegramAiNews } = await import('./tg-ainews.js');
        const an = await tickTelegramAiNews(cfg, token, { now: Date.now(), deadline: now + 18_000 });
        if (an.posted) {
          console.log(`[games] sent ${an.posted} breaking AI news alert(s) on Telegram (${an.dmPosted} DM, ${an.groupPosted} group)`);
        }
      } catch (err) {
        console.warn(`[games] AI news Telegram alert tick skipped: ${err.message}`);
      }
    }
    // Check Discord 👤 Stranger role on the Supabase clock (~every 10 min)
    if (process.env.DISCORD_BOT_TOKEN && cfg.dcGuilds?.size && cfg.dcStrangers && now - lastGamesStrangersAt >= 10 * 60_000 && now + 19_000 - Date.now() >= 6_000) {
      lastGamesStrangersAt = now;
      try {
        const { strangersClock } = await import('./dc-holders.js');
        const s = await strangersClock(cfg, { env: process.env, now: Date.now(), deadline: Math.min(now + 18_000, Date.now() + 5_000) });
        if (s.given || s.taken) console.log(`[games] 👤 Stranger: given to ${s.given}, taken off ${s.taken}`);
      } catch (err) {
        console.warn(`[games] 👤 Stranger check skipped: ${err.message}`);
      }
    }
    // On Cloudflare Pages Functions ($0 Edge), piggyback nightly diary (3x/day) and daily feed/connectBot (8x/day)
    // onto Supabase's existing 5-minute ?games clock so everything stays automated with zero Render hours.
    if (IS_WORKERS && cfg.passSecret.length >= 32) {
      const utc = new Date();
      const h = utc.getUTCHours();
      const m = utc.getUTCMinutes();
      const slot = `${utc.getUTCFullYear()}-${utc.getUTCMonth() + 1}-${utc.getUTCDate()}-${h}`;
      if (m < 5 && EDGE_DIARY_HOURS.has(h) && lastEdgeDiarySlot !== slot && now + 19_000 - Date.now() >= 6_000) {
        lastEdgeDiarySlot = slot;
        try {
          const [{ writeDiary }, { tidyLive }] = await Promise.all([import('./diary.js'), import('./live.js')]);
          await writeDiary(cfg);
          await tidyLive(cfg);
        } catch (err) {
          console.warn(`[games] edge diary/tidy tick skipped: ${err.message}`);
        }
      }
      if (m < 5 && EDGE_FEED_HOURS.has(h) && lastEdgeFeedSlot !== slot && now + 19_000 - Date.now() >= 7_000) {
        lastEdgeFeedSlot = slot;
        try {
          const [{ connectBot }, { gatherMoments, textFirst }, { postToGroups }] = await feedParts();
          const feedDeadline = Date.now() + 14_000;
          await connectBot(cfg).catch((e) => console.warn(`[games] edge connectBot skipped: ${e.message}`));
          const added = await gatherMoments(cfg, Date.now(), { deadline: feedDeadline - 5_000 });
          if (added.length && cfg.tgGroups) {
            await postToGroups(cfg, token, added, { deadline: feedDeadline - 2_000 });
          }
          await textFirst(cfg, token, Date.now(), { deadline: feedDeadline });
        } catch (err) {
          console.warn(`[games] edge feed tick skipped: ${err.message}`);
        }
      }
    }
    return answer({ ok: true, ...out });
  } catch (err) {
    console.warn(`[games] her quizzes' check stopped: ${err.message}`);
    return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 502);
  }
}

// (round 4) the 5-minute clock: her Discord server's 👤 Stranger role, and nothing else (no Supabase, no Telegram)
export async function strangersCheck() {
  const cfg = getConfig();
  if (!process.env.DISCORD_BOT_TOKEN || !cfg.dcGuilds?.size || !cfg.dcStrangers) return answer({ ok: true, off: true });
  const { strangersClock } = await import('./dc-holders.js');
  const now = Date.now();
  try {
    const s = await strangersClock(cfg, { env: process.env, now, deadline: now + 18_000 });
    if (s.given || s.taken) console.log(`[feed] 👤 Stranger: given to ${s.given}, taken off ${s.taken}`);
    return answer({ ok: true, strangers: s });
  } catch (err) {
    console.warn(`[feed] 👤 Stranger wasn't checked: ${err.message}`);
    return answer({ error: 'discord' }, 502);
  }
}

export async function mainFeedCheck(request) {
  const secret = process.env.CRON_SECRET || '';
  if (secret.length < 16) {
    console.error('[feed] CRON_SECRET is missing or shorter than 16 characters: add it in environment settings, then redeploy');
    return answer({ error: 'not_configured' }, 503);
  }
  if (!sameSecret(request.headers.get('authorization') || '', `Bearer ${secret}`)) return answer({ error: 'unauthorized' }, 401);
  if (request.headers.get('x-vercel-cron-schedule') === ROLES_SCHEDULE) return strangersCheck();

  const cfg = getConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseKey || cfg.passSecret.length < 32) {
    console.error('[feed] SUPABASE_URL, SUPABASE_SECRET_KEY or PASS_SECRET is missing');
    return answer({ error: 'not_configured' }, 503);
  }
  const [{ connectBot }, { gatherMoments, textFirst }, { postToGroups }] = await feedParts();
  const now = Date.now();
  const deadline = Date.now() + 19_000;
  const token = tgToken();
  const out = { ok: true, telegram: Boolean(token) };

  if (token) {
    try { out.bot = await connectBot(cfg); } catch (err) {
      console.error(`[feed] couldn't connect the Telegram bot: ${err.message}${err.status === 401 || err.status === 404 ? ' (TELEGRAM_BOT_TOKEN is wrong: copy it again from @BotFather, then Redeploy)' : ''}`);
      out.bot = { error: err.status === 401 || err.status === 404 ? 'token' : 'telegram' };
    }
  } else if (process.env.TELEGRAM_BOT_TOKEN) {
    console.error("[feed] TELEGRAM_BOT_TOKEN doesn't look like a bot token (digits, a colon, then about 35 letters): copy it again from @BotFather");
  }

  let added;
  try {
    added = await gatherMoments(cfg, now, { deadline: deadline - 8_000 });
    out.moments = added.map((m) => m.key);
    if (added.length) console.log(`[feed] new: ${out.moments.join(', ')}`);
  } catch (err) {
    console.error(`[feed] couldn't use the feed's database: ${err.message}`);
    return answer({ error: 'database' }, 502);
  }

  if (token && !out.bot?.error && cfg.tgGroups) {
    out.groups = await postToGroups(cfg, token, added, { deadline: deadline - 4_000 });
    if (out.groups.posted) console.log(`[feed] posted ${out.groups.posted} in her Telegram groups`);
  }
  if (token && !out.bot?.error && cfg.tgAiNews && deadline - Date.now() >= 6_000) {
    try {
      const { tickTelegramAiNews } = await import('./tg-ainews.js');
      const an = await tickTelegramAiNews(cfg, token, { now, deadline: deadline - 3_000 });
      if (an.posted) {
        out.ainews = { posted: an.posted, dmPosted: an.dmPosted, groupPosted: an.groupPosted, failed: an.failed };
        console.log(`[feed] sent ${an.posted} breaking AI news alert(s) on Telegram (${an.dmPosted} DM, ${an.groupPosted} group)`);
      }
    } catch (err) {
      console.warn(`[feed] AI news Telegram pulse skipped: ${err.message}`);
    }
  }

  if (process.env.DISCORD_BOT_TOKEN || cfg.dcFeedWebhook) {
    const { connectDiscord, postToDiscord } = await import('./discord.js');
    out.discord = {};
    if (process.env.DISCORD_BOT_TOKEN) {
      try { out.discord.app = await connectDiscord(cfg, process.env, { deadline: deadline - 6_000 }); } catch (err) {
        console.error(`[feed] couldn't connect her Discord app: ${err.message}${err.status === 401 ? ' (DISCORD_BOT_TOKEN is wrong: Developer Portal → Bot → Reset Token)' : ''}`);
        out.discord.app = { error: err.status === 401 ? 'token' : 'discord' };
      }
    }
    if (cfg.dcFeedWebhook) {
      out.discord.posts = await postToDiscord(cfg, added, { deadline: deadline - 4_000 });
      if (out.discord.posts.posted) console.log(`[feed] posted ${out.discord.posts.posted} in her Discord channel`);
    }
    if (process.env.DISCORD_BOT_TOKEN && cfg.dcHolders) {
      try {
        const { holdersClock } = await import('./dc-holders.js');
        const h = await holdersClock(cfg, { env: process.env, deadline: Math.min(deadline - 4_000, Date.now() + 6_000) });
        out.discord.holders = h;
        if (h.changed || h.removed || h.gone) console.log(`[feed] her holder roles: ${h.changed} changed, ${h.removed} taken back, ${h.gone} left the server`);
      } catch (err) {
        console.warn(`[feed] her holder roles weren't checked: ${err.message}`);
        out.discord.holders = { error: err.code === 'PGRST202' ? 'not_set_up' : 'database' };
      }
    }
    if (process.env.DISCORD_BOT_TOKEN && cfg.dcStrangers) {
      try {
        const { strangersClock } = await import('./dc-holders.js');
        const s = await strangersClock(cfg, { env: process.env, deadline: Math.min(deadline - 4_000, Date.now() + 4_000) });
        out.discord.strangers = s;
        if (s.given || s.taken) console.log(`[feed] 👤 Stranger: given to ${s.given}, taken off ${s.taken}`);
      } catch (err) {
        console.warn(`[feed] 👤 Stranger wasn't checked: ${err.message}`);
        out.discord.strangers = { error: 'discord' };
      }
    }
  }

  if (token && !out.bot?.error) {
    try {
      out.texts = await textFirst(cfg, token, now, { deadline });
      if (out.texts.sent || out.texts.gone) console.log(`[feed] texted ${out.texts.sent} (forgot ${out.texts.gone} who blocked her)`);
    } catch (err) {
      console.error(`[feed] texting stopped: ${err.message}`);
      out.texts = { error: 'database' };
    }
  }
  return answer(out);
}

export async function edgeFeedGet(request) {
  const search = new URL(request.url).search;
  if (search === '?buys') return buysCheck(request);
  if (search === '?games') return gamesCheck(request);
  return mainFeedCheck(request);
}
