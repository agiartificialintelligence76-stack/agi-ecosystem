// AGI Studio, the video studio (2026-11-29): its web side, inside api/launch.js like the studio's before it (Vercel's 12
// functions are all used). server/vid-jobs.js and server/vid-uploads.js do the work.
//   GET  ?vid-info               → { on, open, keepDays, live (what the video service says about its routes right now),
//                                   top-ups (USDG: payTo, token, amounts), freeCredits, now } (the same for everyone)
//   GET  ?vid-video=<id>.mp4     → a finished video, played in parts (HTTP ranges: at most 4 MB an answer, from its stored part)
//   GET  ?vid-poster=<id>.webp   → its poster · ?vid-frame=<id>.jpg → its last frame (what Extend starts from)
//   GET  ?vid-dl=<id>.mp4        → a one-part video: a short-lived signed address to download it with its own name; a
//                                   bigger one: 409 { error: 'parts' } (the page puts its parts together itself)
//   POST { action: 'vid-me', session }                    → its credits (a holder's free ones given first), its videos, whether
//        it may make one (while AGI Studio is private), whether it's the owner, banned
//   POST { action: 'vid-more', session, before }          → older videos
//   POST { action: 'vid-look', session, ids }             → how its videos being made are going (each asked of the video
//        service at most every 12 s), with its credits when one was given back
//   POST { action: 'vid-make', session, shot, cost, adult: true, pass? | turnstileToken? } → { ok, job, cost, credits }
//   POST { action: 'vid-delete', session, job }           → one of its own videos off every page for good (its files deleted)
//   POST { action: 'vid-up-open', session, kind, type, bytes, seconds?, consent: true, adult: true, pass? | turnstileToken? }
//        → an upload's ticket; then POST ?vid-up=<ticket>&part=<n> (its bytes) | &frame=<n> (a clip's frames), then
//        { action: 'vid-up-done', session, ticket } (a clip or a sound: put together and looked at)
//   POST { action: 'vid-topup', session, tx? }            → "Check my payment" (USDG → credits: server/credits.js)
//   POST { action: 'vid-gift-peek', token } → a gift link as anyone with it sees it (no wallet needed); { action:
//        'vid-gift-claim', session, token } → claimed by this wallet (server/inf-gifts.js: the owner's gift links of free
//        credits, and people's; one of the owner's lets its wallet in while AGI Studio is private)
//   POST { action: 'vid-tickets' | 'vid-ticket' | 'vid-ticket-open' | 'vid-ticket-say' | 'vid-ticket-close', session, ticket?,
//        topic?, body? } → its support tickets (the studio's own: server/inf-team.js; the team answers at /studio/mod). They
//        work for a banned wallet too (to ask why), and without the video service
//   (2026-12-01) Canvas, its boards (server/vid-boards.js) and its timeline joined into one MP4 (server/vid-join.js):
//   POST { action: 'vid-boards' | 'vid-board' | 'vid-board-save' | 'vid-board-delete' | 'vid-plan' | 'vid-join-open' |
//        'vid-join-look', session, … }; GET ?vid-see=<an upload's link on a board> · ?vid-join-file=<id>.mp4 · ?vid-join-dl=<id>.mp4
// Every answer is "no-store" but ?vid-info and the files. POST answers carry `session` when the wallet's level was read again
// (the page keeps it), or `signedOut: true`. A visitor never sees the video service's name, its task ids or its own words.
import { clientIp, visitorCode, makePass, checkPass } from './security.js';
import { verifyHuman } from './turnstile.js';
import { makeBurstLimit } from './burst.js';
import { walletNow, studioWallet, newOrderId } from './studio.js';
import { rpc } from './limits.js';
import { vidOn, makeShot, jobView, tick, removeFiles, partPath, posterPath, framePath } from './vid-jobs.js';
import { fhSpecs } from './fh.js';
import { USDG } from './studio-chain.js';
import { TOPUPS, TOPUP_MIN, FREE_CREDITS } from '../src/studio/rules.js';
import { VID_ID } from '../src/video-studio/catalog.js';

export const vidLookBurst = makeBurstLimit({ max: 90, windowMs: 60_000 });
export const vidActBurst = makeBurstLimit({ max: 24, windowMs: 60_000 });
export const vidUpBurst = makeBurstLimit({ max: 120, windowMs: 60_000 });
export const vidFileBurst = makeBurstLimit({ max: 600, windowMs: 60_000 });
// (2026-12-01) a board saves itself as it's changed (a few seconds apart at most)
export const vidBoardBurst = makeBurstLimit({ max: 90, windowMs: 60_000 });

const json = (status, body, cache = 'no-store') => Response.json(body, { status, headers: { 'Cache-Control': cache } });
const ready = (cfg) => Boolean(cfg.supabaseUrl && cfg.supabaseKey && cfg.passSecret.length >= 32);
const MEDIA = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" };
const SERVE_MAX = 4_000_000;                                  // Vercel answers at most 4.5 MB
let warned = false;
function dbTrouble(err, what) {
  if (err?.code === 'PGRST202') {
    if (!warned) { warned = true; console.error(`[videos] ${err.message} (run supabase/videos.sql)`); }
    return json(503, { error: 'not_ready' });
  }
  console.error(`[videos] ${what}: ${err?.message}`);
  return json(503, { error: 'busy' });
}
export const _resetVidApi = () => { warned = false; infoCache = null; };

// ---------- GET ----------
export const VID_GETS = ['vid-info', 'vid-video', 'vid-poster', 'vid-frame', 'vid-dl', 'vid-up-view', 'vid-see', 'vid-join-file', 'vid-join-dl'];
let infoCache = null;
export async function vidGet(cfg, request, key, value) {
  if (key === 'vid-info') {
    const now = Date.now();
    if (infoCache && now - infoCache.at < 30_000) return json(200, infoCache.body, 'public, max-age=20, s-maxage=30');
    const on = ready(cfg) && vidOn(cfg);
    const specs = on ? await fhSpecs(cfg, { now, wait: !infoCache }).catch(() => null) : null;
    const body = {
      on, open: cfg.studioOpen === true, keepDays: cfg.vidKeepDays,
      live: specs ? { routes: specs.routes, down: [...specs.down] } : null,
      topups: TOPUPS, topupMin: TOPUP_MIN, usdg: Boolean(cfg.studioPayTo), payTo: cfg.studioPayTo || null, token: USDG,
      freeCredits: FREE_CREDITS, now,
    };
    infoCache = { at: now, body };
    return json(200, body, 'public, max-age=20, s-maxage=30');
  }
  if (!ready(cfg)) return json(503, { error: 'not_ready' });
  const who = visitorCode(cfg.passSecret, clientIp(request));
  if (!vidFileBurst(who)) return json(429, { error: 'too_fast' });
  // (2026-12-01) an upload on a board (its 12-hour link, signed for the board's page) and a joined timeline's file
  if (key === 'vid-see') {
    const { readSee, seeFile } = await import('./vid-boards.js');
    const ref = readSee(cfg.passSecret, value);
    if (!ref) return json(401, { error: 'ticket' });
    try {
      const r = await seeFile(cfg, ref, request.headers.get('range'));
      if (!r.body) return new Response(null, { status: r.status, headers: { 'Cache-Control': 'no-store', ...(r.headers || {}) } });
      return new Response(r.body, { status: r.status, headers: { ...MEDIA, ...r.headers } });
    } catch (err) {
      if (err?.code) return dbTrouble(err, 'a board\'s file');
      console.warn(`[videos] a board's file: ${err.message}`);
      return json(502, { error: 'storage' });
    }
  }
  if (key === 'vid-join-file' || key === 'vid-join-dl') {
    const { joinFile } = await import('./vid-join.js');
    try { return await joinFile(cfg, request, key, value); } catch (err) {
      if (err?.code) return dbTrouble(err, 'a joined film');
      console.warn(`[videos] a joined film's file: ${err.message}`);
      return json(502, { error: 'storage' });
    }
  }
  // (2026-11-30) a link's file, back to its own page (its ticket is the only key): its length and frames are read there
  if (key === 'vid-up-view') {
    const { readTicket, viewUpload } = await import('./vid-uploads.js');
    const t = readTicket(cfg.passSecret, value);
    if (!t || t.l !== 1) return json(401, { error: 'ticket' });
    try {
      const r = await viewUpload(cfg, t, request.headers.get('range'));
      if (!r.body) return new Response(null, { status: r.status, headers: { 'Cache-Control': 'no-store', ...(r.headers || {}) } });
      return new Response(r.body, { status: r.status, headers: { ...MEDIA, ...r.headers } });
    } catch (err) {
      if (err?.code) return dbTrouble(err, "a link's file");
      console.warn(`[videos] a link's file: ${err.message}`);
      return json(502, { error: 'storage' });
    }
  }
  const m = /^([A-Za-z0-9_-]{22})\.(mp4|webp|jpg)$/.exec(value || '');
  const ext = { 'vid-video': 'mp4', 'vid-dl': 'mp4', 'vid-poster': 'webp', 'vid-frame': 'jpg' }[key];
  if (!m || m[2] !== ext) return json(400, { error: 'bad_request' });
  let j;
  try { j = await rpc(cfg, 'vid_get', { p_id: m[1] }, 'videos'); } catch (err) { return dbTrouble(err, 'a video'); }
  if (!j || j.status !== 'done') return json(404, { error: 'gone' });
  const F = await import('./studio-files.js');
  try {
    if (key === 'vid-poster' || key === 'vid-frame') {
      if (key === 'vid-poster' && !j.poster) return json(404, { error: 'gone' });
      const bytes = await F.getFile(cfg, key === 'vid-poster' ? posterPath(j.id) : framePath(j.id, 'last'), { max: SERVE_MAX });
      if (!bytes) return json(404, { error: 'gone' });
      return new Response(bytes, { status: 200, headers: { ...MEDIA, 'Content-Type': key === 'vid-poster' ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
    }
    const total = Number(j.bytes), ps = Number(j.part_size), parts = Number(j.parts);
    if (!(total > 0 && ps > 0 && parts > 0)) return json(404, { error: 'gone' });
    if (key === 'vid-dl') {
      if (parts !== 1) return json(409, { error: 'parts', parts, bytes: total });
      const name = `AGI-Studio-${String(j.model).replace(/[^a-z0-9-]/g, '')}-${j.res}-${j.id.slice(0, 8)}.mp4`;
      const url = await F.signedUrl(cfg, partPath(j.id, 0), { expiresIn: 2 * 3600, download: name });
      if (!url) return json(404, { error: 'gone' });
      return new Response(null, { status: 302, headers: { Location: url, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'private, max-age=300' } });
    }
    // played in parts: the range asked for, cut at its stored part's end and at SERVE_MAX
    const r = F.byteRange(request.headers.get('range') || 'bytes=0-', total);
    if (r === 'bad') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}`, 'Cache-Control': 'no-store' } });
    const n = Math.min(parts - 1, Math.floor(r.start / ps));
    const partEnd = n === parts - 1 ? total - 1 : (n + 1) * ps - 1;
    const end = Math.min(r.end, partEnd, r.start + SERVE_MAX - 1);
    const bytes = await F.getRange(cfg, partPath(j.id, n), { start: r.start - n * ps, end: end - n * ps });
    if (!bytes) return json(404, { error: 'gone' });
    return new Response(bytes, {
      status: 206,
      headers: { ...MEDIA, 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${r.start}-${end}/${total}`,
        'Content-Length': String(bytes.length), 'Cache-Control': 'private, max-age=86400' },
    });
  } catch (err) {
    console.warn(`[videos] a video's file: ${err.message}`);
    return json(502, { error: 'storage' });
  }
}

// ---------- POST: an upload's bytes ----------
const UP_MAX = 4_300_000;
export async function vidBinary(cfg, request, url) {
  if (!ready(cfg) || !vidOn(cfg)) return json(503, { error: 'not_ready' });
  const who = visitorCode(cfg.passSecret, clientIp(request));
  if (!vidUpBurst(who)) return json(429, { error: 'too_fast' });
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > UP_MAX) return json(413, { error: 'size' });
  const body = Buffer.from(await request.arrayBuffer());
  if (!body.length) return json(400, { error: 'bad_request' });
  if (body.length > UP_MAX) return json(413, { error: 'size' });
  const { readTicket, receive } = await import('./vid-uploads.js');
  const t = readTicket(cfg.passSecret, url.searchParams.get('vid-up'));
  if (!t) return json(401, { error: 'ticket' });
  const num = (k) => (url.searchParams.has(k) && /^\d{1,2}$/.test(url.searchParams.get(k)) ? Number(url.searchParams.get(k)) : null);
  const part = num('part'), frame = num('frame');
  if ((part === null) === (frame === null)) return json(400, { error: 'bad_request' });
  try {
    const r = await receive(cfg, t, { part, frame, body });
    return json(r.status, r.body);
  } catch (err) {
    if (err?.code) return dbTrouble(err, 'an upload');
    console.warn(`[videos] an upload: ${err.message}`);
    return json(502, { error: 'storage' });
  }
}

// ---------- POST: the app's actions ----------
export const VID_TICKETS = ['vid-tickets', 'vid-ticket', 'vid-ticket-open', 'vid-ticket-say', 'vid-ticket-close'];
export const VID_BOARDS = ['vid-boards', 'vid-board', 'vid-board-save', 'vid-board-delete', 'vid-plan', 'vid-direct', 'vid-join-open', 'vid-join-look'];
export const VID_POSTS = ['vid-me', 'vid-more', 'vid-look', 'vid-make', 'vid-delete', 'vid-frame', 'vid-mcp-key', 'vid-up-open', 'vid-up-done', 'vid-up-link', 'vid-topup', ...VID_TICKETS,
  'vid-gift-peek', 'vid-gift-claim', ...VID_BOARDS];
const WHY_STATUS = {
  closed: 403, banned: 403, short: 402, too_many: 429, cooldown: 429, busy_day: 429, price: 409, price_list: 409, from: 409,
  no_frame: 409, draft_old: 409, too_big: 409, upload: 409, expired: 409, refs_long: 422, tags: 422, settings: 422, prompt_no: 422,
  edit_length: 422, edit_not_ready: 503, link: 400, link_down: 422, link_kind: 415,
  model_busy: 503, ai: 503, busy: 503, failed: 422, bad: 400, tool: 400, model: 400, prompt: 400, res: 400, seconds: 400, ratio: 400,
  refs: 400, needs: 400, kind: 400, type: 415, size: 413, length: 422, consent: 400, gone: 404, making: 409, done: 409, frames: 409,
  parts: 409, refused: 422, picture: 422, video: 422, audio: 422, used: 409, not_ready: 503,
  ticket_topic: 400, ticket_empty: 400, ticket_long: 400, ticket_too_many: 429, ticket_busy_day: 429, ticket_closed: 409,
  too_many_open: 429, secret: 422, not_yours: 404,
  gifts_off: 403, gift_gone: 404, gift_claimed: 409, gift_canceled: 409, gift_expired: 409, gift_own: 409, gift_held: 409, gift_state: 409,
  big: 413, version: 409, boards_many: 429, plan_short: 400, plan_long: 400, plan_many: 429, plan_shots: 400, plan_film_long: 400,
  direct_short: 400, direct_long: 400, direct_many: 429,
  join_empty: 400, join_many: 400, join_long: 422, join_big: 422, join_not_made: 409, join_making: 409,
};
const TICKET_WHY = { topic: 'ticket_topic', empty: 'ticket_empty', long: 'ticket_long', too_many: 'ticket_too_many', busy_day: 'ticket_busy_day', closed: 'ticket_closed', bad: 'bad_request' };
async function human(cfg, body, ip, who) {
  if (checkPass(cfg.passSecret, body.pass, who)) return { ok: true, pass: null };
  if (!(await verifyHuman(cfg, body.turnstileToken, ip, 'studio'))) return { ok: false };
  return { ok: true, pass: makePass(cfg.passSecret, who) };
}
const views = (list) => (Array.isArray(list) ? list : []).map(jobView);

export async function vidPost(cfg, request, body) {
  if (!ready(cfg)) return json(503, { error: 'not_ready' });
  const ticketing = VID_TICKETS.includes(body.action) || body.action === 'vid-gift-peek' || body.action === 'vid-gift-claim';
  if (!ticketing && body.action !== 'vid-mcp-key' && !vidOn(cfg)) {
    if (!cfg.fhKey) console.error('[videos] FRAMEHUSH_API_KEY is missing: the video studio is off');
    return json(503, { error: 'not_ready' });
  }
  const ip = clientIp(request), who = visitorCode(cfg.passSecret, ip);
  const now = Date.now();
  const looking = ['vid-me', 'vid-more', 'vid-look', 'vid-tickets', 'vid-ticket', 'vid-gift-peek', 'vid-boards', 'vid-board', 'vid-join-look'].includes(body.action);
  // (2026-11-30) attaching many files at once (References takes up to 50): uploads count against the uploads' own limit
  const uploading = ['vid-up-open', 'vid-up-done', 'vid-up-link'].includes(body.action);
  // (2026-12-01) a board saving itself as it's changed: its own limit
  const saving = body.action === 'vid-board-save' || body.action === 'vid-board-delete';
  if (!(looking ? vidLookBurst(who) : uploading ? vidUpBurst(who) : saving ? vidBoardBurst(who) : vidActBurst(who))) return json(429, { error: 'too_fast' });
  // a gift link, as anyone with it sees it: what it is and from whom (its secret only ever in a POST's body)
  if (body.action === 'vid-gift-peek') {
    const G = await import('./inf-gifts.js');
    try {
      const gift = await G.peekGift(cfg, body.token);
      if (!G.giftsOn(cfg) && !gift?.owner) return json(200, { gift: null, off: true });
      return json(200, { gift });
    } catch (err) { return dbTrouble(err, 'a gift link'); }
  }
  let w;
  try { w = await walletNow(cfg, body.session, { now }); } catch (err) { return dbTrouble(err, 'reading the wallet'); }
  if (!w) return json(401, { error: 'signed_out', signedOut: true });
  const extra = w.session ? { session: w.session, level: w.level } : { level: w.level };
  const code = studioWallet(cfg.passSecret, w.wallet);
  const refuse = (r, more = {}) => {
    const { ok, why, ...rest } = r;
    return json(WHY_STATUS[why] || 422, { error: why, ...rest, ...more, ...extra });
  };
  const { canUse, whoIs } = await import('./inf-team.js');
  try {
    if (body.action === 'vid-gift-claim') {
      const G = await import('./inf-gifts.js');
      const { creditsOf } = await import('./credits.js');
      const r = await G.claimGift(cfg, { wallet: w.wallet, token: body.token });
      if (!r.ok) return refuse({ why: r.why || 'busy' });
      // one of the owner's gift links lets its wallet in while AGI Studio is private (as the app before it did)
      let letIn = false;
      if (r.owner && !(await canUse(cfg, w.wallet, { now }))) {
        const { accessSet } = await import('./inf-team.js');
        try { letIn = (await accessSet(cfg, { address: w.wallet, via: 'link' })).ok === true; } catch (err) { console.warn(`[videos] letting a gift link's claimer in: ${err?.message}`); }
      }
      return json(200, { ok: true, got: r.credits, from: r.from, owner: r.owner, letIn, credits: await creditsOf(cfg, code), ...extra });
    }
    if (ticketing) return await tickets(cfg, body, w, extra);
    if (VID_BOARDS.includes(body.action)) return await boards(cfg, body, { w, code, extra, refuse, canUse, whoIs, now });
    if (body.action === 'vid-me') {
      const { me } = await import('./vid-me.js');
      return json(200, { ...await me(cfg, { wallet: w.wallet, level: w.level, code, now }), ...extra });
    }
    if (body.action === 'vid-more') {
      const before = Number(body.before);
      if (!Number.isFinite(before) || before <= 0) return json(400, { error: 'bad_request', ...extra });
      const list = await rpc(cfg, 'vid_mine', { p_wallet: code, p_limit: 30, p_before: new Date(before).toISOString() }, 'videos');
      return json(200, { jobs: views(list), ...extra });
    }
    if (body.action === 'vid-look') {
      const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string' && VID_ID.test(x)).slice(0, 40) : [];
      if (!ids.length) return json(400, { error: 'bad_request', ...extra });
      let list = await rpc(cfg, 'vid_some', { p_wallet: code, p_ids: ids }, 'videos');
      // at most 6 asked of the video service in one look (each at most every 12 s)
      const making = (Array.isArray(list) ? list : []).filter((j) => j.status === 'making').slice(0, 6);
      let changed = false;
      for (const j of making) {
        const r = await tick(cfg, j.id, { now, look: true }).catch(() => null);
        if (r && (r.state !== 'making' || r.rerouted)) changed = true;
      }
      if (changed) list = await rpc(cfg, 'vid_some', { p_wallet: code, p_ids: ids }, 'videos');
      const out = { jobs: views(list), now, ...extra };
      if (changed && (Array.isArray(list) ? list : []).some((j) => j.status === 'failed')) {
        const { creditsOf } = await import('./credits.js');
        out.credits = await creditsOf(cfg, code);
      }
      return json(200, out);
    }
    if (body.action === 'vid-delete') {
      if (typeof body.job !== 'string' || !VID_ID.test(body.job)) return json(400, { error: 'bad_request', ...extra });
      const r = await rpc(cfg, 'vid_delete', { p_id: body.job, p_wallet: code }, 'videos');
      if (!r?.ok) return refuse({ why: r?.why || 'gone' });
      await removeFiles(cfg, body.job, r.parts).catch((err) => console.warn(`[videos] a deleted video's files: ${err.message}`));
      return json(200, { ok: true, ...extra });
    }
    if (body.action === 'vid-frame') {
      if (typeof body.job !== 'string' || !VID_ID.test(body.job)) return json(400, { error: 'bad_request', ...extra });
      if (!(await canUse(cfg, w.wallet, { now }))) return refuse({ why: 'closed' });
      const t = await whoIs(cfg, w.wallet, { now }).catch(() => null);
      if (t?.banned) return refuse({ why: 'banned' });
      const j = await rpc(cfg, 'vid_get', { p_id: body.job }, 'videos');
      if (!j || j.wallet_code !== code || j.status !== 'done') return refuse({ why: 'from' });
      if (j.frame === true) return json(200, { ok: true, ready: true, ...extra });
      const { FRAME, frameTicket } = await import('./vid-frames.js');
      if (!(Number(j.parts) >= 1)) return refuse({ why: 'no_frame' });
      if (Number(j.bytes) > FRAME.MAX_BYTES) return refuse({ why: 'too_big' });
      return json(200, { ok: true, ready: false, ticket: frameTicket(cfg.passSecret, { i: j.id, w: code }, now), ...extra });
    }
    if (body.action === 'vid-mcp-key') {
      if (body.adult !== true) return json(400, { error: 'adult', ...extra });
      if (!(await canUse(cfg, w.wallet, { now }))) return refuse({ why: 'closed' });
      const t = await whoIs(cfg, w.wallet, { now }).catch(() => null);
      if (t?.banned) return refuse({ why: 'banned' });
      const { makeMcpKey, MCP_DAYS, MCP_URL } = await import('./vid-mcp.js');
      const { key, expiresAt } = makeMcpKey(cfg.passSecret, { wallet: w.wallet, level: w.level }, now);
      return json(200, { ok: true, key, expiresAt, days: MCP_DAYS, url: MCP_URL, ...extra });
    }
    if (body.action === 'vid-topup') {
      if (!(await canUse(cfg, w.wallet, { now }))) return refuse({ why: 'closed' });
      const { checkTopup, creditsOf } = await import('./credits.js');
      const { txFrom } = await import('./burn.js');
      const tx = body.tx === undefined || body.tx === null || body.tx === '' ? null : txFrom(body.tx);
      if (body.tx && !tx) return json(400, { error: 'bad_tx', ...extra });
      let r;
      try { r = await checkTopup(cfg, { wallet: w.wallet, tx, now }); } catch (err) {
        if (err.why === 'chain' || err.why === 'explorer') {
          console.warn(`[videos] checking a top-up (${err.why}): ${err.message}`);
          return json(503, { error: err.why, ...extra });
        }
        throw err;
      }
      if (!r.ok) return refuse(r);
      return json(200, { ...r, credits: await creditsOf(cfg, code), ...extra });
    }
    if (body.action === 'vid-up-done') {
      const { readTicket, finish } = await import('./vid-uploads.js');
      const t = readTicket(cfg.passSecret, body.ticket);
      if (!t || t.w !== code) return json(401, { error: 'ticket', ...extra });
      let r;
      try { r = await finish(cfg, t, { seconds: body.seconds }); } catch (err) {
        if (err.why === 'ai') { console.warn(`[videos] an upload couldn't be looked at: ${err.message}`); return json(503, { error: 'ai', ...extra }); }
        throw err;
      }
      return r.ok ? json(200, { ...r, ...extra }) : refuse({ why: ['gone', 'done', 'parts', 'frames'].includes(r.why) ? r.why : 'refused', reason: r.why });
    }
    if (body.action === 'vid-up-open' || body.action === 'vid-up-link' || body.action === 'vid-make') {
      if (body.adult !== true) return json(400, { error: 'adult', ...extra });
      if (!(await canUse(cfg, w.wallet, { now }))) return refuse({ why: 'closed' });
      const t = await whoIs(cfg, w.wallet, { now }).catch(() => null);
      if (t?.banned) return refuse({ why: 'banned' });
      const h = await human(cfg, body, ip, who);
      if (!h.ok) return json(401, { error: 'human_check', ...extra });
      const pass = h.pass ? { pass: h.pass } : {};
      if (body.action === 'vid-up-open') {
        const { openUpload } = await import('./vid-uploads.js');
        const r = await openUpload(cfg, { code, kind: body.kind, type: body.type, bytes: body.bytes, seconds: body.seconds, consent: body.consent, id: newOrderId() });
        if (!r.ok) return refuse(r, pass);
        const { ok, ...rest } = r;
        return json(200, { ok, ...rest, ...pass, ...extra });
      }
      if (body.action === 'vid-up-link') {
        const { fromLink } = await import('./vid-uploads.js');
        let r;
        try { r = await fromLink(cfg, { code, kind: body.kind, url: body.url, consent: body.consent, id: newOrderId() }); } catch (err) {
          if (err?.code) return dbTrouble(err, 'a link');
          if (err?.why === 'ai') { console.warn(`[videos] a link couldn't be looked at: ${err.message}`); return json(503, { error: 'ai', ...pass, ...extra }); }
          throw err;
        }
        if (!r.ok) return refuse(r, pass);
        const { ok, ...rest } = r;
        return json(200, { ok, ...rest, ...pass, ...extra });
      }
      let r;
      try { r = await makeShot(cfg, { wallet: w.wallet, input: body.shot, cost: body.cost ?? null, now }); } catch (err) {
        if (err?.code) return dbTrouble(err, 'a new video');
        if (err?.why === 'key' || err?.why === 'balance') {
          console.error(`[videos] the video service can't take videos (${err.why}): ${err.message}`);
          return json(503, { error: 'service', ...pass, ...extra });
        }
        throw err;
      }
      if (!r.ok) return refuse(r, pass);
      const j = await rpc(cfg, 'vid_get', { p_id: r.id }, 'videos');
      return json(200, { ok: true, job: j ? jobView(j) : null, cost: r.cost, credits: r.credits, queued: r.queued === true, ...pass, ...extra });
    }
    return json(400, { error: 'bad_request', ...extra });
  } catch (err) {
    if (err?.code) return dbTrouble(err, body.action);
    console.error(`[videos] ${body.action}: ${err?.message}`);
    return json(503, { error: 'busy', ...extra });
  }
}

// (2026-12-01) Canvas: a wallet's boards (anyone signed in sees theirs; saving, "Plan it" and joining a timeline only for a
// wallet that may make videos), "Plan it", and a timeline joined into one MP4
async function boards(cfg, body, { w, code, extra, refuse, canUse, whoIs, now }) {
  const B = await import('./vid-boards.js');
  if (body.action === 'vid-boards') return json(200, { boards: await B.boardList(cfg, code), max: (await import('../src/video-studio/canvas/doc.js')).BOARD.MAX, ...extra });
  if (body.action === 'vid-board') {
    const r = await B.boardGet(cfg, code, body.board, { now });
    if (!r.ok) return refuse(r);
    return json(200, { board: r.board, files: r.files, ...extra });
  }
  if (body.action === 'vid-board-delete') {
    const r = await B.boardDelete(cfg, code, body.board);
    return r.ok ? json(200, { ok: true, ...extra }) : refuse(r);
  }
  if (body.action === 'vid-join-look') {
    const { lookJoin } = await import('./vid-join.js');
    const r = await lookJoin(cfg, { code, id: body.join });
    return r ? json(200, { join: r, ...extra }) : refuse({ why: 'gone' });
  }
  // what changes something: only a wallet that may make videos here, never a banned one
  if (!(await canUse(cfg, w.wallet, { now }))) return refuse({ why: 'closed' });
  const t = await whoIs(cfg, w.wallet, { now }).catch(() => null);
  if (t?.banned) return refuse({ why: 'banned' });
  if (body.action === 'vid-board-save') {
    const r = await B.boardSave(cfg, code, { board: body.board, title: body.title, doc: body.doc, version: body.version ?? null });
    if (!r.ok) return refuse(r.why === 'too_many' ? { ...r, why: 'boards_many' } : r);
    return json(200, { ok: true, version: r.version, ...extra });
  }
  if (body.action === 'vid-plan') {
    const r = await B.makePlan(cfg, code, body);
    return r.ok ? json(200, { plan: r.plan, ...extra }) : refuse(r);
  }
  if (body.action === 'vid-direct') {
    const r = await B.directFilm(cfg, code, body);
    return r.ok ? json(200, { reply: r.reply, actions: r.actions, ...extra }) : refuse(r);
  }
  // vid-join-open
  const { openJoin } = await import('./vid-join.js');
  const r = await openJoin(cfg, { code, clips: body.clips, id: newOrderId(), now });
  if (!r.ok) return refuse(r.why === 'making' ? { why: 'join_making' } : r);
  const { ok, ...rest } = r;
  return json(200, { ok, ...rest, ...extra });
}

// Support tickets: the studio's own, read and written as the old app did (a person on the team answers at /studio/mod)
async function tickets(cfg, body, w, extra) {
  const T = await import('./inf-team.js');
  const no = (r) => {
    const error = TICKET_WHY[r.why] || r.why || 'busy';
    return json(WHY_STATUS[error] || (error === 'bad_request' ? 400 : 503), { error, ...extra });
  };
  if (body.action === 'vid-tickets') return json(200, { tickets: await T.ticketsMine(cfg, w.wallet), ...extra });
  if (body.action === 'vid-ticket-open') {
    const r = await T.ticketOpen(cfg, { wallet: w.wallet, topic: body.topic, body: body.body });
    if (!r.ok) return no(r);
    const t = await T.ticketThread(cfg, { id: r.id, wallet: w.wallet });
    return json(200, { ok: true, id: r.id, ticket: t.ok ? t.ticket : null, ...extra });
  }
  const id = typeof body.ticket === 'string' ? body.ticket : '';
  if (!VID_ID.test(id)) return json(400, { error: 'bad_request', ...extra });
  if (body.action === 'vid-ticket-say') {
    const r = await T.ticketSay(cfg, { id, wallet: w.wallet, body: body.body });
    if (!r.ok) return no(r);
  }
  if (body.action === 'vid-ticket-close') {
    const r = await T.ticketClose(cfg, { id, wallet: w.wallet });
    if (!r.ok) return no(r);
  }
  const t = await T.ticketThread(cfg, { id, wallet: w.wallet });
  return t.ok ? json(200, { ok: true, ticket: t.ticket, ...extra }) : no(t);
}
