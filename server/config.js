// Settings for the chat server, read from environment variables
// (Vercel → Project → Settings → Environment Variables). Secrets never have defaults.

// Her speech models, in order (2026-09-26, the owner's choice): Google gives each model its own limits, so when the first
// says "wait" or "used up" the next one speaks that reply. GEMINI_TTS_MODELS = a comma-separated list; else GEMINI_TTS_MODEL
// (or Flash-Lite) first and 3.8 Flash as the backup (same Despina voice, about 1.5x the price).
const MODEL_NAME = /^[a-z0-9][a-z0-9.-]{2,60}$/;
export const BACKUP_VOICE_MODEL = 'gemini-3.8-flash-tts';
function voiceModels(env) {
  const listed = String(env.GEMINI_TTS_MODELS || '').split(',').map((m) => m.trim()).filter((m) => MODEL_NAME.test(m));
  const chosen = listed.length ? listed : [env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts', BACKUP_VOICE_MODEL];
  const models = [...new Set(chosen.filter((m) => MODEL_NAME.test(m)))];
  return models.length ? models : ['gemini-3.8-flash-lite-tts', BACKUP_VOICE_MODEL];
}

// "0.001" (ETH) → wei, as a BigInt; anything else (empty, negative, more than 18 decimals) → the fallback
export function ethToWei(text, fallback) {
  const m = /^(\d{1,6})(?:\.(\d{1,18}))?$/.exec(String(text ?? '').trim());
  if (!m) return fallback;
  const wei = BigInt(m[1]) * 10n ** 18n + BigInt((m[2] || '').padEnd(18, '0'));
  return wei > 0n ? wei : fallback;
}

// "Launch with AGI-1" in private (2026-10-01, the owner: "id like to be my first launch to be private"): LAUNCH_ONLY_FOR,
// Telegram usernames (with or without @) or numeric Telegram ids, separated by commas. → null (not set: launching is for
// everyone once it's set up) · { ids, names } (set: only they may launch; a setting with nothing usable in it lets nobody in,
// so a typo never opens it to everyone)
export function launchTesters(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  const ids = new Set(), names = new Set();
  for (const part of raw.split(/[\s,]+/)) {
    const p = part.replace(/^@/, '');
    if (/^\d{1,20}$/.test(p)) ids.add(p);
    else if (/^[A-Za-z0-9_]{3,32}$/.test(p)) names.add(p.toLowerCase());
  }
  return { ids, names };
}

// Her Telegram groups (2026-10-03, the owner: "can i add agi-1 bot to our public tg group"; server/tg-groups.js):
// TELEGRAM_GROUPS, the groups she may be in, separated by commas or spaces: a public group's @username (also "username" or
// "t.me/username") or a group's id (a negative number, e.g. -1001234567890). → null (not set: group mode is off, and she
// ignores groups as before) · { ids, names } (names in lowercase; a setting with nothing usable in it lets her stay in no
// group, so a typo never makes her talk in someone else's)
export function telegramGroups(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  const ids = new Set(), names = new Set();
  for (const part of raw.split(/[\s,]+/)) {
    const p = part.replace(/^https?:\/\//i, '').replace(/^(?:www\.)?(?:t|telegram)\.me\//i, '').replace(/^@/, '').replace(/\/+$/, '');
    if (/^-\d{5,20}$/.test(p)) ids.add(p);
    else if (/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(p)) names.add(p.toLowerCase());
  }
  return { ids, names };
}
// "off" (or false, no, 0) switches a part off; anything else, or nothing, leaves it on
const isOff = (v) => /^(?:off|false|no|0)$/i.test(String(v ?? '').trim());

// Her Discord server (2026-10-28, the owner: "add agi1 bot to my discord server … like in the telegram bot"; server/discord.js):
// DISCORD_GUILDS, the servers she answers in: their ids (the long number Discord's "Copy Server ID" gives), separated by commas
// or spaces. → null (not set: she answers in no server) · a Set of ids as text (a Discord id is too big for a JS number; a
// setting with nothing usable in it lets her answer in none, so a typo never makes her talk in someone else's server)
export function discordGuilds(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  return new Set(raw.split(/[\s,]+/).filter((p) => /^\d{17,20}$/.test(p)));
}
// DISCORD_PUBLIC_KEY: her app's public key (Developer Portal → General Information → Public Key: 64 hex characters, not a
// secret), which checks that a request really comes from Discord → lowercase, or '' (not one: her endpoint is off)
export function discordKey(text) {
  const t = String(text ?? '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(t) ? t : '';
}
// DISCORD_FEED_WEBHOOK (secret: whoever has it can post in that channel): the webhook of the channel her diary and $AGI's
// market moments go to (the channel's settings → Integrations → Webhooks → Copy Webhook URL) → its plain address
// (https://discord.com/api/webhooks/<id>/<token>), or '' (not one: she posts nothing)
export function discordWebhook(text) {
  const m = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d{1,2}\/)?webhooks\/(\d{17,20})\/([A-Za-z0-9_-]{50,100})\/?$/
    .exec(String(text ?? '').trim());
  return m ? `https://discord.com/api/webhooks/${m[1]}/${m[2]}` : '';
}

// A wallet's private key, as a setting: 64 hex characters, with or without "0x" → "0x…" (lowercase), or '' (not one)
export function gasKey(text) {
  const m = /^(?:0x)?([0-9a-fA-F]{64})$/.exec(String(text ?? '').trim());
  return m ? `0x${m[1].toLowerCase()}` : '';
}

// An address setting (STUDIO_PAY_TO): "0x" and 40 hex characters → lowercase, or '' (not one)
export function studioAddress(text) {
  const t = String(text ?? '').trim();
  return /^0x[0-9a-fA-F]{40}$/.test(t) && !/^0x0{40}$/.test(t) ? t.toLowerCase() : '';
}
// A whole number setting that may be 0 (STUDIO_BURNS_A_MONTH=0: no burns), else the fallback
const wholeOrZero = (text, fallback) => (/^\d{1,6}$/.test(String(text ?? '').trim()) ? Number(String(text).trim()) : fallback);
// The studio's video model on fal.ai (STUDIO_VIDEO_MODEL): "owner/name[/path…]" in lowercase, else Seedance 2.5's
// reference-to-video (server/fal.js)
export const falModel = (text) => {
  const t = String(text ?? '').trim();
  return /^[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*){1,3}$/.test(t) ? t : 'bytedance/seedance-2.5/reference-to-video';
};

export function getConfig(env = process.env) {
  const number = (name, fallback) => {
    const n = Number(env[name]);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const models = voiceModels(env);
  const studioOnlyFor = new Set(String(env.STUDIO_ONLY_FOR || '').toLowerCase().split(/[\s,]+/).filter((a) => /^0x[0-9a-f]{40}$/.test(a)));
  const tgGroupDailyCap = Math.min(2000, Math.floor(number('TELEGRAM_GROUP_DAILY_CAP', 100)) || 100);
  return {
    geminiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    supabaseUrl: (env.SUPABASE_URL || '').replace(/\/+$/, ''),
    supabaseKey: env.SUPABASE_SECRET_KEY || '',
    turnstileSecret: env.TURNSTILE_SECRET_KEY || '',
    passSecret: env.PASS_SECRET || '',
    dailyCap: number('CHAT_DAILY_CAP', 1000),      // AGI-1 replies per day for the whole site
    minGapMs: number('CHAT_MIN_GAP_MS', 3000),     // at least 3 seconds between one visitor's messages
    // AGI-1's voice (2026-09-25, api/voice.js): Gemini's speech model, her voice, and how many times a day the whole site
    // may ask it for a reply's voice (2026-09-26: in requests, like Google counts them; 5,000 a day since 2026-09-30, the
    // owner's choice (4,000 before): each is at most about $0.003 ($0.0045 on the backup model), so about $15 a day at most,
    // $22.50 if all went to the backup, double from January 2027.
    // Google's own limit for the project comes on top: 100 a day per model on Tier 1, more on Tier 2. VOICE_DAILY_CAP, the
    // old cap in characters, isn't used any more)
    voiceModel: models[0],
    voiceModels: models,
    voiceName: env.AGI1_VOICE || 'Despina',
    voiceDailyRequests: number('VOICE_DAILY_REQUESTS', 5000),
    voiceStream: env.VOICE_STREAM !== 'off',      // stream her replies (starts faster); "off" = one whole clip each
    // Her Telegram bot (2026-09-29): Telegram's share of the day's AI replies (inside the site's CHAT_DAILY_CAP), so
    // Telegram alone can't use up the website's chat
    telegramDailyCap: number('TELEGRAM_DAILY_CAP', 400),
    // …and her Telegram groups (2026-10-03, server/tg-groups.js): the groups she may be in (telegramGroups() above; not
    // set = group mode off), her replies a day in each (inside Telegram's share), and whether she posts her diary and
    // $AGI's market moments there and welcomes people who join ("off" = no)
    tgGroups: telegramGroups(env.TELEGRAM_GROUPS),
    tgGroupDailyCap,
    tgGroupPosts: !isOff(env.TELEGRAM_GROUP_POSTS),
    tgGroupWelcome: !isOff(env.TELEGRAM_GROUP_WELCOME),
    // …and the $AGI buy bot there (2026-10-06, server/buys.js): on unless "off", and the smallest buy it posts, in
    // dollars (50 by default, the owner's: "can you make the minimum to 50$"; $100 at first)
    tgBuys: !isOff(env.TELEGRAM_BUYS),
    tgBuyMin: Math.min(1_000_000, number('TELEGRAM_BUY_MIN', 50)),
    // …and her games there (2026-10-09, server/games.js): on unless "off" (and only once supabase/games.sql has set up their
    // clock), about how many a day in each group (10, the owner's: "About 10 a day"), the prize in whole $AGI (250, the
    // owner's) and the prizes the whole site gives a day (10, the owner's), and the private key of the prize wallet that
    // sends them (secret; a wallet made only for this, holding only the $AGI for prizes and a little ETH: never the launch
    // gas wallet). Without the key, or with the gas wallet's, her games are just for fun.
    tgGames: !isOff(env.TELEGRAM_GAMES),
    gamesADay: Math.min(48, Math.max(1, Math.floor(number('GAMES_A_DAY', 10)))),
    gamePrize: Math.min(1_000_000, Math.floor(number('GAME_PRIZE', 250)) || 250),
    gameWinsADay: Math.min(1000, Math.floor(number('GAME_WINS_A_DAY', 10)) || 10),
    prizeKey: gasKey(env.PRIZE_WALLET_KEY),
    // …and her songs there and in her private chat (2026-10-14, server/tg-music.js: /music): on unless "off" (since
    // 2026-10-28 in her Discord server too)
    tgMusic: !isOff(env.TELEGRAM_MUSIC),
    // Her Discord server (2026-10-28, server/discord.js): the servers she answers in (discordGuilds() above; not set = none),
    // her app's public key (not set = her endpoint is off), the webhook of the channel her diary and $AGI's market moments
    // go to (secret; not set = no posts), whether she posts there ("off" = no), and her replies a day in each server (inside
    // her chat apps' share, TELEGRAM_DAILY_CAP; TELEGRAM_GROUP_DAILY_CAP's number unless set). DISCORD_BOT_TOKEN (secret) is
    // read by server/discord.js itself (dcToken), like Telegram's token, so it's never in this object.
    dcGuilds: discordGuilds(env.DISCORD_GUILDS),
    dcPublicKey: discordKey(env.DISCORD_PUBLIC_KEY),
    dcFeedWebhook: discordWebhook(env.DISCORD_FEED_WEBHOOK),
    dcPosts: !isOff(env.DISCORD_POSTS),
    dcGuildDailyCap: Math.min(2000, Math.floor(number('DISCORD_GUILD_DAILY_CAP', tgGroupDailyCap)) || tgGroupDailyCap),
    // (2026-10-29, round 3) her holder roles (server/dc-holders.js): on unless "off" (then her verify button says they're
    // taking a break, agi1.app/discord/verify gives none, and the cron re-checks nobody; roles already given stay)
    dcHolders: !isOff(env.DISCORD_HOLDERS),
    // (2026-10-29, round 4) 👤 Stranger for everyone without a holder role, given by her bot by itself (server/dc-holders.js,
    // strangersClock): on unless "off" (then her bot neither gives nor takes it; roles already given stay)
    dcStrangers: !isOff(env.DISCORD_STRANGERS),
    // Messages paid for by burning $AGI (2026-09-30, server/burn.js): whole $AGI a message (10 by default: 1,000 $AGI =
    // 100 messages), and the burned messages the whole site may use a day, on top of the free ones (1,000: about $0.80 of
    // AI replies at most)
    burnPrice: Math.min(1e9, Math.floor(number('BURN_PER_MESSAGE', 10)) || 10),
    burnDailyCap: Math.floor(number('BURN_DAILY_CAP', 1000)) || 1000,
    // "Launch with AGI-1" (2026-10-01, server/launch.js): the owner's Pinata key (a JWT, secret: it puts each coin's
    // picture on IPFS), and the pictures the whole site may upload a day (Pinata's free plan holds 500 files)
    pinataJwt: String(env.PINATA_JWT || '').trim(),
    launchDailyCap: Math.floor(number('LAUNCH_DAILY_CAP', 30)) || 30,
    // while it's set, only these Telegram accounts may launch (the owner's private first launch): launchTesters() above
    launchTesters: launchTesters(env.LAUNCH_ONLY_FOR),
    // …and paying each launch's network fee back (the owner's choice): the private key of the owner's small gas wallet on
    // Robinhood Chain (secret; a wallet made only for this, holding a little ETH), the most paid back for one launch and
    // in a day for the whole site, in ETH. Without the key, no fee is paid back. (With or without its "0x": MetaMask's "Show
    // private key" leaves it out.)
    launchGasKey: gasKey(env.LAUNCH_GAS_KEY),
    launchGasMaxWei: ethToWei(env.LAUNCH_GAS_MAX, 10n ** 15n),          // 0.001 ETH
    launchGasDailyWei: ethToWei(env.LAUNCH_GAS_DAILY, 10n ** 16n),      // 0.01 ETH
    // AGI-1's 3D character studio (2026-10-10, server/studio.js): Meshy's API key (secret, "msy_…": without it the studio is
    // off), the owner's wallet that USDG payments go to (an address, not a secret: without it only burns and a Soulmate's free
    // one), the prices for a Stranger (5 USDG or 15,000 $AGI burned: src/studio/rules.js gives Crush 20% off and Soulmate
    // 40% off), the characters a month for the whole site (15: each costs the owner about 59 of Meshy's credits) and of them
    // paid by burning (5: a burn pays nobody), who may make one (STUDIO_OPEN=yes: everyone; else only the wallets in
    // STUDIO_ONLY_FOR), and characters the owner hides (their ids). (Round 2 of AGI Studio, 2026-10-10: 10 a month may be
    // paid by burning, was 5: a free 3D model for a big burn is one of them.)
    meshyKey: String(env.MESHY_API_KEY || '').trim(),
    studioPayTo: studioAddress(env.STUDIO_PAY_TO),
    studioUsdCents: Math.max(50, Math.round(Math.min(10_000, number('STUDIO_PRICE_USD', 5)) * 100)),
    studioAgi: Math.max(100, Math.min(1e9, Math.floor(number('STUDIO_PRICE_AGI', 15_000)) || 15_000)),
    studioMonthCap: Math.min(100_000, Math.floor(number('STUDIO_A_MONTH', 15)) || 15),
    studioBurnCap: Math.min(100_000, wholeOrZero(env.STUDIO_BURNS_A_MONTH, 10)),
    studioOpen: /^(?:yes|on|true|1)$/i.test(String(env.STUDIO_OPEN ?? '').trim()),
    studioOnlyFor,
    studioHide: new Set(String(env.STUDIO_HIDE || '').split(/[\s,]+/).filter((a) => /^[A-Za-z0-9_-]{22}$/.test(a))),
    // …and its characters' videos (2026-10-10, server/studio-video.js): fal.ai's key (secret, "<id>:<secret>": without it, no
    // videos), the video model on fal (Seedance 2.5's reference-to-video; another one must take the same inputs), a video's
    // price in USDG for a Stranger (4: Crush 20% off, Soulmate 40% off, like a character), and the videos a month for the
    // whole site (30: each costs the owner about $2.40 at fal)
    falKey: String(env.FAL_KEY || '').trim(),
    // (round 4, 2026-10-11: the owner's tab reads fal.ai's balance with its billing API, which needs a key allowed to read
    // billing: FAL_BILLING_KEY, a second key made with that permission, else FAL_KEY if it has it. Secret, optional)
    falBillingKey: String(env.FAL_BILLING_KEY || '').trim(),
    videoModel: falModel(env.STUDIO_VIDEO_MODEL),
    videoUsdCents: Math.max(100, Math.round(Math.min(10_000, number('STUDIO_VIDEO_PRICE_USD', 4)) * 100)),
    videoMonthCap: Math.min(100_000, Math.floor(number('STUDIO_VIDEOS_A_MONTH', 30)) || 30),
    // …and AGI Studio, the AI influencer app (2026-10-10, studio.agi1.app: server/influencer.js; on once FAL_KEY is set): the
    // owner's wallet for its owner's page (trend moves, reports: STUDIO_OWNER, else the first wallet in STUDIO_ONLY_FOR), the
    // free credits the whole site gives holders a month (5,000 = $50 of AI costs at most; 0 = none), the AI jobs a day for the
    // whole site (2,000: each paid in credits, a guard against a runaway), and photos of real people (round 2: uploaded with
    // their uploader's consent; STUDIO_FACES "off" = only drawings and characters, as "Use my face" was before it went)
    studioOwner: studioAddress(env.STUDIO_OWNER) || [...studioOnlyFor][0] || '',
    infFreeCap: Math.min(10_000_000, wholeOrZero(env.STUDIO_FREE_CREDITS_A_MONTH, 5000)),
    infDayCap: Math.min(100_000, Math.floor(number('STUDIO_JOBS_A_DAY', 2000)) || 2000),
    infPhotos: !isOff(env.STUDIO_FACES),
    // …round 2 (2026-10-10): burns (the owner: "large burns can make free 3d model", 25,000 $AGI; 0 = off) and burn unlocks
    // (one more influencer than STUDIO_SLOTS for 5,000; a 24-hour boost in Explore for 10,000; 0 = off), and the weekly
    // spotlight's prize in whole $AGI from the prize wallet (PRIZE_WALLET_KEY, her quizzes' own; 0 = for glory only)
    infModelBurnAgi: Math.min(100_000_000, wholeOrZero(env.STUDIO_MODEL_BURN_AGI, 25_000)),
    infSlots: Math.max(1, Math.min(1000, wholeOrZero(env.STUDIO_SLOTS, 5) || 5)),
    infSlotAgi: Math.min(100_000_000, wholeOrZero(env.STUDIO_SLOT_AGI, 5_000)),
    infBoostAgi: Math.min(100_000_000, wholeOrZero(env.STUDIO_BOOST_AGI, 10_000)),
    infWeeklyPrize: Math.min(1_000_000, wholeOrZero(env.STUDIO_WEEKLY_PRIZE, 10_000)),
    // (2026-10-12) the $AGI a creation's maker holds (or burned) to download its own without our pill (0: never)
    infCleanAgi: Math.min(1_000_000_000, wholeOrZero(env.STUDIO_CLEAN_AGI, 1000)),
    // …round 4, phase 3 (2026-10-11): gifts of bought credits (STUDIO_GIFTS "off": none; STUDIO_GIFTS_A_DAY: the most one wallet
    // gives a day, 50,000 by default: the owner's) and invites (STUDIO_REFERRALS "off": none; a friend's welcome credits with
    // its first top-up of $5 or more, 100; its inviter's percent of each of its top-ups, 10; at most 500 from one friend and
    // 5,000 a month: the owner's). The same numbers as src/studio/rules.js GIFTS and REFERRALS (a test checks them).
    infGifts: !isOff(env.STUDIO_GIFTS),
    infGiftDayMax: Math.max(10, Math.min(999_999, wholeOrZero(env.STUDIO_GIFTS_A_DAY, 50_000) || 50_000)),
    infRefs: !isOff(env.STUDIO_REFERRALS),
    infRefWelcome: Math.min(100_000, wholeOrZero(env.STUDIO_REF_WELCOME, 100)),
    infRefPercent: Math.min(100, wholeOrZero(env.STUDIO_REF_PERCENT, 10)),
    infRefPerFriend: Math.min(999_999, wholeOrZero(env.STUDIO_REF_PER_FRIEND, 500)),
    infRefMonth: Math.min(999_999, wholeOrZero(env.STUDIO_REF_A_MONTH, 5000)),
    // (2026-11-29) AGI Studio, the video studio (server/vid-api.js, server/vid-jobs.js): the video service's API key (secret:
    // without it the studio says it opens soon), how many days a finished video's files are kept (STUDIO_VIDEO_KEEP_DAYS,
    // 14), the videos one wallet may have being made at once (STUDIO_VIDEOS_AT_ONCE, 4) and the whole site's a day
    // (STUDIO_VIDEOS_A_DAY, 1000: each is paid for in credits, so this is only a brake on something going wrong)
    fhKey: String(env.FRAMEHUSH_API_KEY || '').trim(),
    vidKeepDays: Math.max(1, Math.min(3650, wholeOrZero(env.STUDIO_VIDEO_KEEP_DAYS, 14) || 14)),
    vidActiveCap: Math.max(1, Math.min(50, wholeOrZero(env.STUDIO_VIDEOS_AT_ONCE, 4) || 4)),
    vidDayCap: Math.max(1, Math.min(1_000_000, wholeOrZero(env.STUDIO_VIDEOS_A_DAY, 1000) || 1000)),
    // Her live show (2026-10-02, server/live.js): the secret her stream runner (on the owner's own server) and our server
    // share (32+ characters); the owner's phone link is made from it. Without it, agi1.app/live says her show is coming soon
    liveSecret: String(env.LIVE_SECRET || '').trim(),
    // ClankChecker (2026-09-26): coins whose picture the owner doesn't want on the site (contract addresses, separated by
    // commas); their letter shows instead. Optional
    checkerHidePictures: new Set(String(env.CHECKER_HIDE_PICTURES || '').toLowerCase().split(/[\s,]+/).filter((a) => /^0x[0-9a-f]{40}$/.test(a))),
    // AI News World (agi1.app/ainews): 30-minute shared Gemini Google-Search web pulse (server/ainews-pulse.js),
    // plus /ainews interactive command and automatic breaking group posts in her Telegram bot (server/tg-ainews.js).
    ainewsPulse: !isOff(env.AINEWS_PULSE),
    tgAiNews: !isOff(env.TELEGRAM_AINEWS),
    tgAiNewsPosts: !isOff(env.TELEGRAM_AINEWS_POSTS),
  };
}

// Names of required settings that are missing (never their values).
export function missingSettings(cfg) {
  const missing = [];
  if (!cfg.geminiKey) missing.push('GEMINI_API_KEY');
  if (!cfg.supabaseUrl) missing.push('SUPABASE_URL');
  if (!cfg.supabaseKey) missing.push('SUPABASE_SECRET_KEY');
  if (!cfg.turnstileSecret) missing.push('TURNSTILE_SECRET_KEY');
  if (cfg.passSecret.length < 32) missing.push('PASS_SECRET (32+ characters)');
  return missing;
}

// The voice needs the same settings as the chat, except Turnstile (its tickets come from a chat that already checked).
export const missingVoiceSettings = (cfg) => missingSettings(cfg).filter((name) => name !== 'TURNSTILE_SECRET_KEY');
