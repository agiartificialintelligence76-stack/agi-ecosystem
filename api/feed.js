// GET /api/feed: AGI-1 texts first (2026-09-29, the owner's idea). Vercel's cron calls it 8 times a day (vercel.json):
//   1. connects her Telegram bot to the site (server/telegram.js, connectBot: every run, so it fixes itself);
//   2. looks for new moments (server/feed.js, gatherMoments: new egirl coins and copies of $AGI on clank.trade, $AGI's
//      market moments, her diary's new entry);
//   3. (2026-10-03) posts her diary and $AGI's market moments in her Telegram groups, the ones found this run (server/
//      tg-groups.js, postToGroups: only the groups in TELEGRAM_GROUPS; TELEGRAM_GROUP_POSTS=off: none);
//   4. texts them to the people who asked for it on Telegram (textFirst: at most 2 a day each, never at night their time).
//   (2026-10-28, between 3 and 4) her Discord server: her app connected and the same moments in her channel (server/discord.js),
//   and (2026-10-29) her holder roles re-checked (server/dc-holders.js).
// Only Vercel may call it: when CRON_SECRET is set, Vercel sends "Authorization: Bearer <CRON_SECRET>" (like /api/keepalive).
// To run it by hand (e.g. right after setting the bot up): Vercel → the project → Settings → Cron Jobs → /api/feed → Run.
// (2026-10-29, round 4) and every 5 minutes, its own cron (ROLES_SCHEDULE: Vercel sends each run's schedule as
// x-vercel-cron-schedule, so one path serves both): only her Discord server's 👤 Stranger role (server/dc-holders.js,
// strangersClock), nothing of the feed. A cron more often than daily needs Vercel Pro (the owner's plan since 2026-10-25):
// on Hobby, that line in vercel.json must go, or every deploy fails (the 8 runs a day still give 👤 Stranger).
//
// GET /api/feed?buys (2026-10-06): the $AGI buy bot's check (server/buys.js), every minute, from Supabase Cron
// (supabase/buys.sql): only with the key that file made ("Authorization: Bearer <key>", read from the database). Here and
// not in a file of its own: Vercel's Hobby plan allows 12 functions, and they're all used. Since it runs every minute, it
// starts light: the feed's own code (her bot, the moments, the chain's code they load) is loaded only for the feed itself.
// GET /api/feed?games (2026-10-09): her quizzes in her Telegram groups (server/games.js), every 2 minutes, from Supabase
// Cron (supabase/games.sql), the same way with that file's own key: a quiz in each group whose turn it is, quizzes that
// closed without Telegram telling us, the tidy-up.
// GET /api/feed?studio (2026-10-10): AGI-1's 3D character studio's clock (server/studio.js), every minute, from Supabase
// Cron (supabase/studio.sql), with that file's own key: the characters being made, one step along each (Meshy's steps,
// then their files kept). Loaded only for it. (The same day) and AGI Studio's, the AI influencer app (server/inf-jobs.js):
// its looks, photos and videos being made, in the time left, and its tidy-up every half hour; and since its round 2 last
// week's spotlight picked once (server/inf-week.js), and, with 14 s left, one done video given the share mark for its
// downloads (server/inf-mark.js: ffmpeg, which vercel.json ships with this function only); since its round 4 (phase 2,
// 2026-10-11) the owner's and the team's alerts on Telegram (server/inf-admin.js), with 6 s left.
import { getConfig } from '../server/config.js';
import { ROLES_SCHEDULE, sameSecret, answer, buysCheck, gamesCheck, mainFeedCheck } from '../server/feed-core.js';

export { ROLES_SCHEDULE };

// the studio's clock: the key first (from the database), then the characters being made
async function studioCheck(request) {
  const cfg = getConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseKey) {
    console.error('[studio] SUPABASE_URL or SUPABASE_SECRET_KEY is missing');
    return answer({ error: 'not_configured' }, 503);
  }
  const { studioKey, studioClock, studioOn } = await import('../server/studio.js');
  let key;
  try { key = await studioKey(cfg); } catch (err) {
    console.error(`[studio] couldn't read the studio's key: ${err.message}`);
    return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 503);
  }
  if (!key || !sameSecret(request.headers.get('authorization') || '', `Bearer ${key}`)) return answer({ error: 'unauthorized' }, 401);
  const { infOn, infClock } = await import('../server/inf-jobs.js');
  // (2026-11-29) the video studio's videos (server/vid-jobs.js: on once FRAMEHUSH_API_KEY is set)
  const { vidOn, vidClock } = await import('../server/vid-jobs.js');
  const meshy = studioOn(cfg), apps = infOn(cfg), vids = vidOn(cfg);
  if (!meshy && !apps && !vids) return answer({ ok: true, off: 'no_key' });   // no video or 3D service's key: nothing to move along
  const now = Date.now();
  const deadline = now + 19_000;
  let out = { ok: true };
  // (2026-11-29) first the videos being made, copied and looked at (most of the minute's time when there's a lot to copy;
  // what's left goes to the rest below)
  let vid = null;
  if (vids) {
    try { vid = await vidClock(cfg, { now, deadline: now + 16_000 }); } catch (err) {
      if (err.code !== 'PGRST202' || !warnedVids) console.warn(`[videos] the clock stopped: ${err.message}`);
      if (err.code === 'PGRST202') warnedVids = true;
      vid = { error: err.code === 'PGRST202' ? 'not_set_up' : 'database' };
    }
    if (!meshy && !apps) return answer({ ok: true, vid });
  }
  if (vid) out.vid = vid;
  if (meshy) {
    try {
      out = { ok: true, ...(vid ? { vid } : {}), ...await studioClock(cfg, { now, deadline }) };
    } catch (err) {
      console.warn(`[studio] the clock stopped: ${err.message}`);
      return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 502);
    }
    // (2026-10-10) and its characters' videos, in the time left (only once FAL_KEY is set: server/studio-video.js)
    const { videosOn, videoClock } = await import('../server/studio-video.js');
    if (videosOn(cfg)) {
      try {
        out.videos = Date.now() < deadline - 5000 ? await videoClock(cfg, { now: Date.now(), deadline }) : { due: 0, moved: 0, done: 0, failed: 0, later: true };
      } catch (err) {
        console.warn(`[studio] the videos' clock stopped: ${err.message}`);
        out.videos = { error: err.code === 'PGRST202' ? 'not_set_up' : 'database' };
      }
    }
  }
  // (2026-10-10) and AGI Studio's looks, photos and videos, in the time left (once FAL_KEY is set and influencers.sql run)
  if (apps) {
    try {
      out.inf = Date.now() < deadline - 5000 ? await infClock(cfg, { now: Date.now(), deadline }) : { due: 0, moved: 0, done: 0, failed: 0, later: true };
    } catch (err) {
      if (err.code !== 'PGRST202' || !warnedApps) console.warn(`[studio] the studio app's clock stopped: ${err.message}`);
      if (err.code === 'PGRST202') warnedApps = true;
      if (!meshy) return answer({ error: err.code === 'PGRST202' ? 'not_set_up' : 'database' }, 502);
      out.inf = { error: err.code === 'PGRST202' ? 'not_set_up' : 'database' };
      return answer(out);
    }
    // (round 2) last week's spotlight, picked once (one small question; then nothing more this week in this server copy)
    try {
      const { weekClock } = await import('../server/inf-week.js');
      const w = await weekClock(cfg, { now });
      if (w) out.week = { status: w.status ?? null, again: w.again === true };
    } catch (err) {
      console.warn(`[studio] picking last week's spotlight: ${err.message}`);
    }
    // (round 2) and one done video given the share mark for its downloads, when there's time for it (14 s)
    if (deadline - Date.now() >= 14_000) {
      try {
        const { markClock } = await import('../server/inf-mark.js');
        out.mark = await markClock(cfg, { deadline });
      } catch (err) {
        console.warn(`[studio] the share mark: ${err.message}`);
      }
    }
    // (round 4, phase 2) the owner's and the team's alerts on Telegram, in the time left: new support tickets and reports (at
    // most every 5 minutes), and a balance under the owner's level (read at most every 30 minutes; each at most every 6 hours)
    if (deadline - Date.now() >= 6000) {
      try {
        const { adminClock } = await import('../server/inf-admin.js');
        const a = await adminClock(cfg, { now: Date.now(), deadline });
        if (a?.news || a?.low) out.alerts = { news: a.news, low: a.low };
      } catch (err) {
        if (err.code !== 'PGRST202' || !warnedAlerts) console.warn(`[studio] the alerts: ${err.message}`);
        if (err.code === 'PGRST202') warnedAlerts = true;
      }
    }
  }
  return answer(out);
}
let warnedApps = false, warnedAlerts = false, warnedVids = false;

// (2026-12-01) POST /api/feed?vid-join { ticket }: a canvas timeline joined into one MP4 (server/vid-join.js).
// (2026-12-02) POST /api/feed?vid-frame { ticket }: extracts a finished video's last frame from storage (server/vid-frames.js).
// Both run here because this is the one function that ships ffmpeg (vercel.json), and each takes its own signed 10-minute ticket.
export async function POST(request) {
  const url = new URL(request?.url || 'https://agi1.app/api/feed');
  if (url.search === '?vid-join') {
    const { joinPost } = await import('../server/vid-join.js');
    return joinPost(getConfig(), request);
  }
  if (url.search === '?vid-frame') {
    const { framePost } = await import('../server/vid-frames.js');
    return framePost(getConfig(), request);
  }
  return answer({ error: 'method_not_allowed' }, 405);
}

export async function GET(request) {
  const search = new URL(request.url).search;
  if (search === '?buys') return buysCheck(request);
  if (search === '?games') return gamesCheck(request);
  if (search === '?studio') return studioCheck(request);
  return mainFeedCheck(request);
}

