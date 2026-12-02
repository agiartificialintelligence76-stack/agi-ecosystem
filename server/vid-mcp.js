// AGI Studio, the video studio (2026-12-02): remote Streamable HTTP MCP server (/mcp/v1 → /api/launch?mcp=1).
// Lets users connect ChatGPT, Claude, Cursor, Claude Code, Antigravity or any MCP client directly to their AGI Studio
// wallet credits to browse models & prices, check balance, upload reference images by public URL, generate/extend/edit/upscale
// videos, and check progress & download links. Every safety check, rate limit, ban check and at-cost credit rule applies here
// just as on the Studio website. Never exposes the video service's name, its task ids, or its wholesale costs.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { clientIp, visitorCode } from './security.js';
import { makeBurstLimit } from './burst.js';
import { studioWallet, newOrderId } from './studio.js';
import { rpc } from './limits.js';
import { vidOn, makeShot, jobView, tick, readShot } from './vid-jobs.js';
import { fhSpecs } from './fh.js';
import {
  MODELS, MODEL_ORDER, ROUTES, TOOLS, RES, RATIOS, UPSCALE, EDIT, MAX_REFS, VID_ID,
  pickRoute, modelSpan, secondsAt, toCredits, usdText, creditsUsd, upscaleUsd,
} from '../src/video-studio/catalog.js';
import { errorText, failText } from '../src/video-studio/words.js';

export const MCP_URL = 'https://www.agi1.app/mcp/v1';
export const STUDIO_ORIGIN = 'https://www.agi1.app';
export const MCP_DAYS = 90;
export const MCP_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2025-03-20', '2024-11-05'];
const MCP_DEFAULT_VERSION = '2025-03-26';
const MCP_MAX_BODY = 48_000;
const KEY_PREFIX = 'agis_';

export const mcpReadBurst = makeBurstLimit({ max: 120, windowMs: 60_000 });
export const mcpActBurst = makeBurstLimit({ max: 20, windowMs: 60_000 });

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
};

const resp = (status, body = null, extraHeaders = {}) => {
  const headers = { ...CORS_HEADERS, ...extraHeaders };
  if (body === null) return new Response(null, { status, headers });
  return Response.json(body, { status, headers });
};

// ---------- signed wallet-linked MCP keys (no extra SQL migration required) ----------
const b64url = (data) => Buffer.from(data).toString('base64url');
const sign = (secret, payload) => createHmac('sha256', String(secret)).update(`vid-mcp:${payload}`).digest('base64url');
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export function makeMcpKey(secret, { wallet, level = 1 }, now = Date.now(), days = MCP_DAYS) {
  const exp = now + days * 864e5;
  const w = String(wallet || '').toLowerCase();
  const l = [1, 2, 3].includes(Number(level)) ? Number(level) : 1;
  const j = randomBytes(6).toString('base64url');
  const payload = b64url(JSON.stringify({ v: 1, w, l, iat: now, exp, j }));
  return { key: `${KEY_PREFIX}${payload}.${sign(secret, payload)}`, expiresAt: exp };
}

export function readMcpKey(secret, token, now = Date.now()) {
  if (typeof secret !== 'string' || secret.length < 32) return null;
  if (typeof token !== 'string' || !token.startsWith(KEY_PREFIX) || token.length > 600) return null;
  const raw = token.slice(KEY_PREFIX.length);
  const [payload, sig, extra] = raw.split('.');
  if (!payload || !sig || extra !== undefined || !same(sig, sign(secret, payload))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (d.v !== 1 || typeof d.exp !== 'number' || d.exp <= now) return null;
    if (!/^0x[0-9a-f]{40}$/.test(d.w)) return null;
    const level = [1, 2, 3].includes(d.l) ? d.l : 1;
    return { wallet: d.w, level, issuedAt: Number(d.iat) || 0, expiresAt: d.exp };
  } catch {
    return null;
  }
}

export function extractMcpToken(request) {
  const auth = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S+)$/i.exec(auth.trim());
  if (m) return m[1];
  try {
    const u = new URL(request.url);
    return (u.searchParams.get('key') || u.searchParams.get('token') || '').trim() || null;
  } catch {
    return null;
  }
}

const shortWallet = (w) => (w ? `${w.slice(0, 6)}...${w.slice(-4)}` : '');

// ---------- MCP tool definitions ----------
export const MCP_TOOLS = [
  {
    name: 'list_models',
    title: 'List AGI Studio video models and prices',
    description: 'List all AGI Studio AI video models (including Seedance 2.5 up to 4K at $0.09/s, Seedance 2.5 Official, Seedance 2.5 Flash Official, MiniMax H3, MAGI-2, WAN 3.0, Seedance 2.0, and 4K Upscale), their supported resolutions, durations, aspect ratios, reference limits, and live prices. 1 credit = $0.01. Public read-only tool.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'estimate_video',
    title: 'Estimate video credit cost',
    description: 'Calculate the exact credit and USD cost for an AGI Studio video before generating it, and check whether the requested settings are supported by the chosen model. 1 credit = $0.01. Public read-only tool.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        tool: { type: 'string', enum: ['text', 'image', 'frames', 'refs', 'motion', 'audio', 'edit', 'extend', 'upscale'], description: 'Generation tool (default: text).' },
        model: { type: 'string', enum: MODEL_ORDER, description: 'Video model id (default: seedance). Ignored when tool is upscale.' },
        res: { type: 'string', enum: ['480p', '720p', '768p', '1080p', '2k', '4k'], description: 'Output resolution (default: 720p, or 4k for upscale).' },
        seconds: { type: 'integer', minimum: 1, maximum: 60, description: 'Video duration in seconds (default: 5). For upscale/edit, pass source clip duration.' },
        ratio: { type: 'string', enum: Object.keys(RATIOS), description: 'Aspect ratio (default: 16:9).' },
        images_count: { type: 'integer', minimum: 0, maximum: 30, description: 'Number of reference images (default: 0).' },
        videos_count: { type: 'integer', minimum: 0, maximum: 10, description: 'Number of reference video clips (default: 0).' },
        video_ref_seconds: { type: 'integer', minimum: 0, maximum: 30, description: 'Total duration in seconds of reference video clips (default: 0).' },
        audios_count: { type: 'integer', minimum: 0, maximum: 10, description: 'Number of reference audio clips (default: 0).' },
        draft: { type: 'boolean', description: 'Set true for a 480p draft on seedance-pro.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_account',
    title: 'Get AGI Studio account and credit balance',
    description: 'Check the connected wallet credit balance (paid, monthly free, bonus, and total credits; 1 credit = $0.01) and Studio access status. Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_videos',
    title: 'List recent AGI Studio videos',
    description: 'List your wallet’s recent AGI Studio videos with status, progress, model, resolution, duration, cost, watch URL, and direct download URL for finished clips. Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', minimum: 1, maximum: 30, description: 'Maximum number of recent videos to return (default: 10, max: 30).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_video',
    title: 'Check video generation status and links',
    description: 'Check live status and progress of a specific AGI Studio video by its 22-character id. When finished, returns the watch page URL, video stream URL, poster URL, last frame URL, and download URL. Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'The 22-character video id returned by create_video or list_videos.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'upload_reference_image',
    title: 'Import a reference image from a public HTTPS URL',
    description: 'Download a public HTTPS image (JPEG, PNG, or WebP, under 12 MB), run the AGI Studio safety check, and return an upload_id valid for 2 days. Pass the returned upload_id in create_video images[] for image-to-video, start & end frames, references, or edits. Only use images you have permission to use (PG-13, adults only, no public figures or copyrighted mascots). Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Direct public https:// URL to a JPEG, PNG, or WebP image file.' },
        consent: { type: 'boolean', description: 'Must be true: confirms you have permission to use this image and any real person depicted is an adult who consented.' },
      },
      required: ['url', 'consent'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_video',
    title: 'Generate, extend, edit, or upscale a video',
    description: 'Start a new AGI Studio video job using your wallet credits (1 credit = $0.01; credits are refunded automatically if a video fails or is refused by safety checks). Supports text-to-video (tool: "text"), image-to-video ("image"), start & end frames ("frames"), multi-image references ("refs"), continuing an existing video from its last frame ("extend"), editing an existing video ("edit" with seedance-pro or seedance-flash), and upscaling ("upscale" up to 4k). Call estimate_video first if you want to confirm exact credits, or pass max_credits as a spending safeguard. Most videos take 3 to 15 minutes — poll with get_video.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Detailed description of the shot: subject, action, camera movement, lighting, lens, and mood. Refer to uploaded images as @image1, @image2, etc. Not required for tool "upscale".' },
        tool: { type: 'string', enum: ['text', 'image', 'frames', 'refs', 'extend', 'edit', 'upscale'], description: 'Tool to run (default: "text").' },
        model: { type: 'string', enum: MODEL_ORDER, description: 'Model id (default: "seedance"). For "edit", use "seedance-pro" or "seedance-flash". Ignored for "upscale".' },
        res: { type: 'string', enum: ['480p', '720p', '768p', '1080p', '2k', '4k'], description: 'Output resolution (default: "720p", or "4k" for upscale).' },
        seconds: { type: 'integer', minimum: 1, maximum: 30, description: 'Duration in seconds (default: 5). Seedance 2.5 supports 4–30s; MiniMax H3 1–15s; WAN 3.0 2–30s; MAGI-2 5–30s.' },
        ratio: { type: 'string', enum: Object.keys(RATIOS), description: 'Aspect ratio (default: "16:9").' },
        images: { type: 'array', items: { type: 'string' }, maxItems: 30, description: 'Array of upload_id strings returned by upload_reference_image. Required for tool "image" (1+), "frames" (2+), or "refs" (1+).' },
        from: { type: 'string', description: '22-character id of one of your finished videos. Required for tool "extend", "edit", or "upscale" (or to render a seedance-pro 480p draft in 720p/1080p).' },
        draft: { type: 'boolean', description: 'Set true with model "seedance-pro" and res "480p" to make a quick draft you can later render in HD.' },
        max_credits: { type: 'integer', minimum: 1, maximum: 50000, description: 'Optional safeguard: refuse before charging if the video would cost more than this many credits.' },
      },
      additionalProperties: false,
    },
  },
];

// ---------- formatting helpers ----------
function formatJob(j) {
  const v = jobView(j);
  const done = v.status === 'done';
  const base = `${STUDIO_ORIGIN}/api/launch`;
  const out = {
    id: v.id,
    status: v.status,
    progress: v.progress,
    tool: v.tool,
    model: v.model,
    model_name: v.model === 'upscale' ? 'Upscale' : MODELS[v.model]?.name || v.model,
    res: v.res,
    seconds: v.seconds,
    ratio: v.ratio,
    cost_credits: v.cost,
    cost_usd: creditsUsd(v.cost),
    prompt: v.prompt.length > 320 ? `${v.prompt.slice(0, 317)}...` : v.prompt,
    created_at: v.created ? new Date(v.created).toISOString() : null,
    done_at: v.done ? new Date(v.done).toISOString() : null,
    watch_url: `${STUDIO_ORIGIN}/studio/v/${v.id}`,
  };
  if (done) {
    out.video_url = `${base}?vid-video=${v.id}.mp4`;
    out.download_url = v.parts === 1 ? `${base}?vid-dl=${v.id}.mp4` : `${STUDIO_ORIGIN}/studio/v/${v.id}`;
    if (v.poster) out.poster_url = `${base}?vid-poster=${v.id}.webp`;
    if (v.frame) out.last_frame_url = `${base}?vid-frame=${v.id}.jpg`;
    out.can_extend = v.frame === true;
    out.hevc = v.hevc === true;
    out.c2pa = v.c2pa === true;
    out.bytes = v.bytes;
  }
  if (v.status === 'failed') {
    out.error = failText(v.error);
    out.refunded = true;
  }
  return out;
}

const toolOk = (data, summary = null) => ({
  content: [{ type: 'text', text: summary ? `${summary}\n\n${JSON.stringify(data, null, 2)}` : JSON.stringify(data, null, 2) }],
  structuredContent: data,
});

const toolErr = (message, details = null) => ({
  content: [{ type: 'text', text: details ? `${message}\n${JSON.stringify(details)}` : message }],
  isError: true,
});

const ready = (cfg) => Boolean(cfg.supabaseUrl && cfg.supabaseKey && cfg.passSecret.length >= 32);

// ---------- tool execution ----------
async function requireAuth(cfg, request, now) {
  if (!ready(cfg)) return { err: toolErr('AGI Studio is not ready right now. Try again shortly.') };
  const raw = extractMcpToken(request);
  if (!raw) {
    return {
      err: toolErr('Authentication required. Add your personal AGI Studio MCP key (get one at https://www.agi1.app/studio/mcp) via the "Authorization: Bearer <key>" header or "?key=<key>" query parameter.'),
    };
  }
  const auth = readMcpKey(cfg.passSecret, raw, now);
  if (!auth) {
    return {
      err: toolErr('Invalid or expired AGI Studio MCP key. Generate a fresh key at https://www.agi1.app/studio/mcp.'),
    };
  }
  const code = studioWallet(cfg.passSecret, auth.wallet);
  return { auth, code };
}

async function runTool(cfg, request, name, args, now) {
  const input = args && typeof args === 'object' ? args : {};
  const ipCode = visitorCode(cfg.passSecret || 'anon', clientIp(request));

  // Public read-only tools (work without auth!)
  if (name === 'list_models') {
    if (!mcpReadBurst(ipCode, now)) return toolErr('Too many requests. Slow down a little and try again.');
    const specs = ready(cfg) && vidOn(cfg) ? await fhSpecs(cfg, { now, wait: false }).catch(() => null) : null;
    const down = specs?.down || new Set();
    const models = MODEL_ORDER.map((id) => {
      const m = MODELS[id];
      const span = modelSpan(id, { down });
      const pricing = {};
      for (const res of span.res) {
        const s = secondsAt(id, res, { down });
        const sampleSec = s ? Math.min(Math.max(5, s.min), s.max) : 5;
        const p = pickRoute(id, { res, seconds: sampleSec, ratio: span.ratios[0] || '16:9', img: 0, vid: 0, aud: 0, promptLength: 20 }, { down });
        if (p.route) {
          const r = ROUTES[p.route];
          pricing[res] = {
            billing: r.per,
            rate: r.per === 'second' ? `${usdText(r.rate[res])}/s`
              : r.per === 'clip' ? `${usdText(r.rate[res], 2)}/clip`
                : `~${usdText(p.usd / sampleSec, 2)}/s (token-billed)`,
            sample_5s_credits: sampleSec === 5 ? p.credits : undefined,
            min_seconds: s?.min ?? span.min,
            max_seconds: s?.max ?? span.max,
          };
        }
      }
      return {
        id,
        name: m.name,
        badge: m.badge,
        summary: m.line,
        available: !span.busy,
        resolutions: span.res,
        min_seconds: span.min,
        max_seconds: span.max,
        aspect_ratios: span.ratios,
        max_images: span.img,
        max_videos: span.vid,
        max_audios: span.aud,
        supports_draft: span.draft,
        supports_edit: span.edit,
        pricing,
      };
    });
    const data = {
      currency: '1 credit = $0.01 USD (at cost, pay as you go, no subscription)',
      studio_url: `${STUDIO_ORIGIN}/studio`,
      models,
      upscale: {
        resolutions: UPSCALE.res,
        max_seconds: UPSCALE.maxSeconds,
        rates_per_second: Object.fromEntries(UPSCALE.res.map((r) => [r, `${usdText(UPSCALE.rate[r])}/s`])),
      },
      tools: Object.fromEntries(Object.entries(TOOLS).map(([k, v]) => [k, v.line])),
    };
    return toolOk(data, 'AGI Studio models and live prices (1 credit = $0.01):');
  }

  if (name === 'estimate_video') {
    if (!mcpReadBurst(ipCode, now)) return toolErr('Too many requests. Slow down a little and try again.');
    const tool = String(input.tool || 'text');
    if (!Object.hasOwn(TOOLS, tool)) return toolErr(`Unknown tool "${tool}". Valid tools: ${Object.keys(TOOLS).join(', ')}.`);
    const specs = ready(cfg) && vidOn(cfg) ? await fhSpecs(cfg, { now, wait: false }).catch(() => null) : null;
    const down = specs?.down || new Set();
    const res = String(input.res || (tool === 'upscale' ? '4k' : '720p'));
    const seconds = Number.isInteger(Number(input.seconds)) ? Number(input.seconds) : 5;
    if (tool === 'upscale') {
      if (!UPSCALE.res.includes(res)) return toolErr(`Upscale supports resolutions: ${UPSCALE.res.join(', ')}.`);
      if (!(seconds >= 1 && seconds <= UPSCALE.maxSeconds)) return toolErr(`Upscale supports 1 to ${UPSCALE.maxSeconds} seconds.`);
      if (down.has('upscale')) return toolErr('Upscale is temporarily busy. Try again in a few minutes.');
      const u = upscaleUsd(res, seconds);
      const credits = toCredits(u);
      return toolOk({ ok: true, tool, model: 'upscale', res, seconds, credits, usd: creditsUsd(credits) },
        `Estimated cost: ${credits} credits (${creditsUsd(credits)}) to upscale a ${seconds}s clip to ${res}.`);
    }
    const model = String(input.model || (tool === 'edit' ? 'seedance-pro' : 'seedance'));
    if (!Object.hasOwn(MODELS, model)) return toolErr(`Unknown model "${model}". Valid models: ${MODEL_ORDER.join(', ')}.`);
    const ratio = String(input.ratio || '16:9');
    if (!Object.hasOwn(RATIOS, ratio)) return toolErr(`Unknown aspect ratio "${ratio}". Valid ratios: ${Object.keys(RATIOS).join(', ')}.`);
    const img = Math.max(0, Math.min(MAX_REFS.img, Number(input.images_count) || 0)) + (tool === 'extend' ? 1 : 0);
    const vid = Math.max(0, Math.min(MAX_REFS.vid, Number(input.videos_count) || 0)) + (tool === 'edit' ? 1 : 0);
    const aud = Math.max(0, Math.min(MAX_REFS.aud, Number(input.audios_count) || 0));
    const vidSeconds = tool === 'edit' ? seconds : Math.max(0, Math.min(MAX_REFS.vidSeconds, Number(input.video_ref_seconds) || 0));
    const q = { res, seconds, ratio, img, vid, aud, vidSeconds, promptLength: 100, draft: input.draft === true, edit: tool === 'edit' };
    const pick = pickRoute(model, q, { down });
    if (!pick.route) {
      const msg = pick.why === 'busy'
        ? errorText({ error: 'model_busy' }, { model, res })
        : errorText({ error: 'settings', field: pick.why }, { model, res });
      return toolErr(msg);
    }
    const data = {
      ok: true,
      tool,
      model,
      model_name: MODELS[model].name,
      res,
      seconds,
      ratio,
      credits: pick.credits,
      usd: creditsUsd(pick.credits),
      billing: ROUTES[pick.route].per,
    };
    return toolOk(data, `Estimated cost: ${pick.credits} credits (${creditsUsd(pick.credits)}) for ${seconds}s of ${MODELS[model].name} at ${res} (${ratio}).`);
  }

  // Authenticated tools
  const authRes = await requireAuth(cfg, request, now);
  if (authRes.err) return authRes.err;
  const { auth, code } = authRes;
  const isAct = name === 'create_video' || name === 'upload_reference_image';
  if (!(isAct ? mcpActBurst(code, now) : mcpReadBurst(code, now))) {
    return toolErr('Too many requests. Slow down a little and try again.');
  }

  try {
    if (name === 'get_account') {
      const [{ creditsOf }, { canUse, whoIs }] = await Promise.all([import('./credits.js'), import('./inf-team.js')]);
      const [credits, allowed, who] = await Promise.all([
        creditsOf(cfg, code),
        canUse(cfg, auth.wallet, { now }),
        whoIs(cfg, auth.wallet, { now }).catch(() => null),
      ]);
      const banned = who?.banned === true;
      const data = {
        wallet: shortWallet(auth.wallet),
        studio_online: vidOn(cfg),
        allowed: allowed && !banned,
        banned,
        credits: {
          paid: credits.paid,
          free: credits.free,
          bonus: credits.bonus,
          total: credits.total,
          usd: creditsUsd(credits.total),
        },
        keep_days: cfg.vidKeepDays,
        key_expires_at: new Date(auth.expiresAt).toISOString(),
        add_credits_url: `${STUDIO_ORIGIN}/studio/pricing`,
      };
      return toolOk(data, `Wallet ${data.wallet} has ${credits.total} credits (${creditsUsd(credits.total)}).`);
    }

    if (name === 'list_videos') {
      const limit = Math.max(1, Math.min(30, Number.isInteger(Number(input.limit)) ? Number(input.limit) : 10));
      const rows = await rpc(cfg, 'vid_mine', { p_wallet: code, p_limit: limit, p_before: null }, 'videos');
      const videos = (Array.isArray(rows) ? rows : []).map(formatJob);
      return toolOk({ count: videos.length, videos }, videos.length ? `Found ${videos.length} recent video(s).` : 'No videos yet for this wallet.');
    }

    if (name === 'get_video') {
      const id = String(input.id || '').trim();
      if (!VID_ID.test(id)) return toolErr('Invalid video id. Pass the 22-character id returned by create_video or list_videos.');
      let row = await rpc(cfg, 'vid_get', { p_id: id }, 'videos');
      if (!row || row.wallet_code !== code) return toolErr('Video not found for this wallet.');
      if (row.status === 'making' && vidOn(cfg)) {
        const r = await tick(cfg, id, { now, look: true }).catch(() => null);
        if (r && r.state !== 'making') {
          const fresh = await rpc(cfg, 'vid_get', { p_id: id }, 'videos');
          if (fresh && fresh.wallet_code === code) row = fresh;
        }
      }
      const video = formatJob(row);
      const hint = video.status === 'done'
        ? `Finished! Watch at ${video.watch_url} or download at ${video.download_url}`
        : video.status === 'failed'
          ? `Failed: ${video.error} Your credits were refunded.`
          : `Status: ${video.status}${video.progress !== null ? ` (${video.progress}%)` : ''}. Most videos take 3 to 15 minutes — check again shortly.`;
      return toolOk({ video, next_step: hint }, hint);
    }

    if (!vidOn(cfg)) return toolErr('AGI Studio video generation is temporarily offline. Check back shortly.');

    const { canUse, whoIs } = await import('./inf-team.js');
    if (!(await canUse(cfg, auth.wallet, { now }))) return toolErr(errorText({ error: 'closed' }));
    const who = await whoIs(cfg, auth.wallet, { now }).catch(() => null);
    if (who?.banned) return toolErr(errorText({ error: 'banned' }));

    if (name === 'upload_reference_image') {
      if (input.consent !== true) return toolErr('Set consent: true to confirm you have permission to use this image and any real person shown is an adult who consented.');
      const url = typeof input.url === 'string' ? input.url.trim() : '';
      if (!url) return toolErr('Provide a direct public https:// image URL.');
      const { fromLink } = await import('./vid-uploads.js');
      let r;
      try {
        r = await fromLink(cfg, { code, kind: 'image', url, consent: true, id: newOrderId() });
      } catch (err) {
        if (err?.why === 'ai') return toolErr(errorText({ error: 'ai' }));
        throw err;
      }
      if (!r.ok) return toolErr(errorText({ error: r.why, reason: r.reason }, { kind: 'image' }));
      const data = {
        ok: true,
        upload_id: r.id,
        kind: 'image',
        expires_in_days: 2,
        usage: `Pass images: ["${r.id}"] to create_video and reference it as @image1 in your prompt.`,
      };
      return toolOk(data, `Image checked and uploaded. upload_id: ${r.id}`);
    }

    if (name === 'create_video') {
      const tool = String(input.tool || 'text');
      const model = tool === 'upscale' ? 'upscale' : String(input.model || (tool === 'edit' ? 'seedance-pro' : 'seedance'));
      const res = String(input.res || (tool === 'upscale' ? '4k' : '720p'));
      const seconds = Number.isInteger(Number(input.seconds)) ? Number(input.seconds) : 5;
      const ratio = String(input.ratio || '16:9');
      const images = Array.isArray(input.images) ? input.images : [];
      const from = typeof input.from === 'string' && input.from.trim() ? input.from.trim() : null;
      const shotInput = {
        tool,
        ...(tool !== 'upscale' ? { model } : {}),
        res,
        ...(tool !== 'upscale' && tool !== 'edit' ? { seconds, ratio } : {}),
        ...(typeof input.prompt === 'string' ? { prompt: input.prompt } : {}),
        ...(images.length ? { images } : {}),
        ...(from ? { from } : {}),
        ...(input.draft === true ? { draft: true } : {}),
      };
      const parsed = readShot(shotInput);
      if (!parsed.ok) {
        const msg = parsed.why === 'prompt'
          ? 'Please provide a video prompt (at least 3 characters).'
          : parsed.why === 'needs'
            ? `Tool "${tool}" requires ${parsed.field === 'from' ? 'a finished video id in "from"' : parsed.field === 'source' ? 'a finished video id in "from"' : parsed.field === 'img' ? 'reference image upload_id(s) in "images"' : 'reference inputs'}.`
            : errorText({ error: parsed.why, field: parsed.field }, { model, res, tool });
        return toolErr(msg);
      }
      // Enforce optional max_credits safeguard before charging
      const maxCredits = input.max_credits !== undefined && input.max_credits !== null ? Number(input.max_credits) : null;
      if (maxCredits !== null) {
        if (!Number.isInteger(maxCredits) || maxCredits < 1) return toolErr('max_credits must be a positive integer.');
        const specs = await fhSpecs(cfg, { now, wait: false }).catch(() => ({ down: new Set() }));
        let estCredits = null;
        if (tool === 'upscale' && from) {
          const src = await rpc(cfg, 'vid_get', { p_id: from }, 'videos');
          if (src && src.wallet_code === code && src.status === 'done') {
            const u = upscaleUsd(res, Math.max(1, Math.ceil(Number(src.seconds) || 1)));
            if (u !== null) estCredits = toCredits(u);
          }
        } else if (tool === 'edit' && from) {
          const src = await rpc(cfg, 'vid_get', { p_id: from }, 'videos');
          if (src && src.wallet_code === code && src.status === 'done') {
            const sLen = Math.min(EDIT.maxSeconds, Math.max(EDIT.minSeconds, Math.ceil(Number(src.seconds) - 0.25)));
            const p = pickRoute(model, { res, seconds: sLen, ratio: src.ratio || '16:9', img: images.length, vid: 1, aud: 0, vidSeconds: sLen, promptLength: (input.prompt || '').length, edit: true }, { down: specs.down });
            if (p.route) estCredits = p.credits;
          }
        } else if (!parsed.shot.final) {
          const p = pickRoute(model, { res, seconds, ratio, img: images.length + (tool === 'extend' ? 1 : 0), vid: 0, aud: 0, vidSeconds: 0, promptLength: (input.prompt || '').length, draft: input.draft === true, edit: false }, { down: specs.down });
          if (p.route) estCredits = p.credits;
        }
        if (estCredits !== null && estCredits > maxCredits) {
          return toolErr(`This video costs ${estCredits} credits (${creditsUsd(estCredits)}), which exceeds your max_credits limit of ${maxCredits}. Nothing was charged.`, { cost_credits: estCredits, max_credits: maxCredits });
        }
      }

      let r;
      try {
        r = await makeShot(cfg, { wallet: auth.wallet, input: shotInput, cost: null, now });
      } catch (err) {
        if (err?.why === 'key' || err?.why === 'balance') return toolErr(errorText({ error: 'service' }));
        throw err;
      }
      if (!r.ok) {
        return toolErr(errorText({ error: r.why, ...r }, { model, res, tool }), { error: r.why, ...(r.cost ? { cost_credits: r.cost } : {}), ...(r.have !== undefined ? { have_credits: r.have } : {}) });
      }
      const row = await rpc(cfg, 'vid_get', { p_id: r.id }, 'videos');
      const video = row ? formatJob(row) : { id: r.id, status: r.queued ? 'queued' : 'making', watch_url: `${STUDIO_ORIGIN}/studio/v/${r.id}` };
      const data = {
        ok: true,
        id: r.id,
        status: video.status,
        queued: r.queued === true,
        cost_credits: r.cost,
        cost_usd: creditsUsd(r.cost),
        remaining_credits: r.credits?.total ?? null,
        watch_url: `${STUDIO_ORIGIN}/studio/v/${r.id}`,
        video,
        next_step: 'Most videos take 3 to 15 minutes. Call get_video with this id to check progress and retrieve download links when finished.',
      };
      return toolOk(data, `Started video ${r.id} (${r.cost} credits / ${creditsUsd(r.cost)}). Watch page: ${data.watch_url}`);
    }

    return toolErr(`Unknown tool "${name}". Call tools/list to see available AGI Studio tools.`);
  } catch (err) {
    if (err?.code === 'PGRST202') return toolErr('AGI Studio is still starting up. Try again shortly.');
    console.error(`[mcp] ${name}: ${err?.message}`);
    return toolErr('AGI Studio hit a temporary error. Try again in a moment.');
  }
}

// ---------- JSON-RPC 2.0 dispatcher ----------
const rpcOk = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcErr = (id, code, message, data = undefined) => ({
  jsonrpc: '2.0',
  id: id ?? null,
  error: data !== undefined ? { code, message, data } : { code, message },
});

async function handleRpc(cfg, request, msg, now) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return rpcErr(null, -32600, 'Invalid Request');
  }
  const hasId = Object.hasOwn(msg, 'id') && msg.id !== undefined;
  const id = hasId ? msg.id : null;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return hasId ? rpcErr(id, -32600, 'Invalid Request') : null;
  }
  const { method, params } = msg;
  // Notifications (no id) require no JSON-RPC response payload
  if (!hasId) return null;

  if (method === 'initialize') {
    const reqVer = typeof params?.protocolVersion === 'string' ? params.protocolVersion : MCP_DEFAULT_VERSION;
    const protocolVersion = MCP_PROTOCOL_VERSIONS.includes(reqVer) ? reqVer : MCP_DEFAULT_VERSION;
    return rpcOk(id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'agi-studio', title: 'AGI Studio', version: '1.0.0' },
      instructions: 'AGI Studio lets you generate, extend, edit, and upscale AI videos (including Seedance 2.5 up to 4K at $0.09/s) at cost using the user’s wallet credits (1 credit = $0.01). Call list_models or estimate_video before generating if the user asks about prices, and poll get_video after create_video until status is "done".',
    });
  }
  if (method === 'ping') return rpcOk(id, {});
  if (method === 'tools/list') return rpcOk(id, { tools: MCP_TOOLS });
  if (method === 'resources/list') return rpcOk(id, { resources: [] });
  if (method === 'prompts/list') return rpcOk(id, { prompts: [] });
  if (method === 'tools/call') {
    const toolName = typeof params?.name === 'string' ? params.name : '';
    if (!toolName) return rpcErr(id, -32602, 'Missing tool name');
    const result = await runTool(cfg, request, toolName, params?.arguments, now);
    return rpcOk(id, result);
  }
  return rpcErr(id, -32601, `Method not found: ${method}`);
}

// ---------- HTTP entry point (Streamable HTTP) ----------
export async function mcpHandle(cfg, request, { now = Date.now() } = {}) {
  const method = String(request.method || 'GET').toUpperCase();
  if (method === 'OPTIONS' || method === 'DELETE') return resp(204);
  if (method === 'GET') {
    const accept = request.headers.get('accept') || '';
    if (/\btext\/event-stream\b/i.test(accept) && !/\btext\/html\b/i.test(accept)) {
      return resp(405, { error: 'method_not_allowed', message: 'Use POST for JSON-RPC MCP messages.' }, { Allow: 'POST, OPTIONS, DELETE' });
    }
    return resp(200, {
      name: 'agi-studio',
      title: 'AGI Studio MCP',
      version: '1.0.0',
      transport: 'streamable-http',
      protocolVersions: MCP_PROTOCOL_VERSIONS,
      endpoint: MCP_URL,
      setup: `${STUDIO_ORIGIN}/studio/mcp`,
      auth: 'Authorization: Bearer <key> (or ?key=<key>)',
      tools: MCP_TOOLS.map((t) => t.name),
    });
  }
  if (method !== 'POST') {
    return resp(405, { error: 'method_not_allowed' }, { Allow: 'GET, POST, OPTIONS, DELETE' });
  }
  const raw = await request.text();
  if (raw.length > MCP_MAX_BODY) {
    return resp(413, rpcErr(null, -32600, 'Request body too large'));
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return resp(400, rpcErr(null, -32700, 'Parse error: invalid JSON'));
  }
  if (Array.isArray(parsed)) {
    if (!parsed.length || parsed.length > 20) return resp(400, rpcErr(null, -32600, 'Invalid batch request'));
    const results = [];
    for (const item of parsed) {
      const r = await handleRpc(cfg, request, item, now);
      if (r !== null) results.push(r);
    }
    if (!results.length) return resp(202);
    return resp(200, results);
  }
  const result = await handleRpc(cfg, request, parsed, now);
  if (result === null) return resp(202);
  return resp(200, result);
}
