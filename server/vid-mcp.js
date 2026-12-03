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
import { KINDS, STYLES, STYLE_CATS, SKILLS, DETAIL_ORDER, FLOW, STORY_ELEMENTS } from '../src/video-studio/canvas/ideas.js';
import { BOARD, BOARD_ID, takeOf, cleanTitle } from '../src/video-studio/canvas/doc.js';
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
  {
    name: 'list_film_presets',
    title: 'List Film Studio skills, visual styles, genres, and story elements',
    description: 'List all 12 Film Studio Director Skills (Narrated Drama Scriptwriter, Eastern Mythology, Novel Breakdown, Script Doctor, Shot-by-Shot Analysis, Clay Render, Partial Video Retouching, Emotion Director, Cinematography Enhancer, Prop Size Optimization, Clip Scoring, Creative Script Generation), all 29 Visual Styles (Live-action, 2D, and 3D), all 13 Story Genres, and all 6 Story Elements categories (Themes, Genres, Occupations, Relationships, Vibe, Audience) for use with plan_film and update_film. Public read-only tool.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'plan_film',
    title: 'Plan, polish, or score a multi-shot Film Studio storyboard (Free)',
    description: 'Free AI director for AGI Film Studio: turn an idea, pasted script, novel excerpt, or existing storyboard into a locked multi-shot Production Bible, Episode Outline, Cast/Locations/Props asset breakdown, Director Notes, optional Clip Scores (1–10), and Seedance-ready shot prompts using any of the 12 Director Skills, 29 Visual Styles, and 6-category Story Elements. Set save_project: true to save it straight to the user’s Film Studio (returns studio_url and records Version 1 in Script Edit History). Does not spend video credits.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        idea: { type: 'string', description: 'Story premise, pasted script, novel excerpt, or existing storyboard summary to plan, polish, or score (12–1200 chars for ideas, up to 4000 chars when source is "script").' },
        skill: { type: 'string', enum: SKILLS.map((s) => s.id), description: 'Optional Film Studio Director Skill (e.g. "narrated-drama", "eastern-mythology", "novel-breakdown", "script-doctor", "shot-analysis", "clay-render", "video-retouching", "emotion-director", "cinematography-enhancer", "prop-optimization", "clip-scoring", "creative-script").' },
        style: { type: 'string', enum: STYLES.map((s) => s.id), description: 'Optional official visual style id (call list_film_presets for all 29 ids, e.g. "glossy-kdrama", "cel-90s", "retro-neon", "hollywood-tech", "eastern", "clay").' },
        custom_style: { type: 'string', description: 'Optional custom visual style description (up to 160 chars) used when no official style id is selected.' },
        genre: { type: 'string', enum: KINDS.map((k) => k.id), description: 'Optional story genre (e.g. "drama", "anime-fight", "trailer", "scifi", "fantasy", "romance", "horror", "comedy", "action").' },
        story_elements: { type: 'array', items: { type: 'string' }, maxItems: 8, description: 'Optional up to 8 Story Element tags (from list_film_presets story_elements, e.g. ["Time loop", "Suspense", "Sworn rivals", "Plot twists"]).' },
        source: { type: 'string', enum: ['idea', 'script', 'remake'], description: 'Input mode: "idea" (AI scriptwriter, default), "script" (adapt/diagnose/score a supplied script or storyboard), or "remake" (restyle a reference clip/concept).' },
        shots: { type: 'integer', minimum: 1, maximum: BOARD.PLAN_SHOTS, description: 'Number of shots (default: 4, max: 20, or max 12 for detail "very").' },
        seconds: { type: 'integer', minimum: 1, maximum: 30, description: 'Seconds per shot (default: 5). Total film length (shots × seconds) must be <= 180s.' },
        ratio: { type: 'string', enum: Object.keys(RATIOS), description: 'Aspect ratio (default: "16:9"; use "9:16" for vertical mini-dramas).' },
        flow: { type: 'string', enum: Object.keys(FLOW), description: 'Continuity mode: "cuts" (edited drama cuts anchored to Shot 1, default) or "one" (continuous single-take extend chain).' },
        detail: { type: 'string', enum: DETAIL_ORDER, description: 'Prompt detail level: "short", "normal", "detailed" (default), or "very".' },
        dialogue: { type: 'boolean', description: 'Include short natural spoken dialogue lines when dramatic (default: true).' },
        character_name: { type: 'string', description: 'Optional lead character name.' },
        reference_images: { type: 'array', items: { type: 'string' }, maxItems: 3, description: 'Optional up to 3 upload_ids (from upload_reference_image) of your lead character/subject so the AI director sees them and wires them automatically.' },
        save_project: { type: 'boolean', description: 'If true, saves the planned storyboard directly as a Film Studio project in your wallet and returns project_id and studio_url (default: true).' },
        model: { type: 'string', enum: MODEL_ORDER, description: 'Default video model stored on the saved Film Studio project (default: "seedance").' },
        res: { type: 'string', enum: ['720p', '1080p', '4k'], description: 'Default render quality stored on the saved Film Studio project (default: "1080p").' },
      },
      required: ['idea'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_films',
    title: 'List saved Film Studio projects',
    description: 'List your wallet’s saved AGI Film Studio projects with project id, title, card count, last updated timestamp, and direct studio_url. Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_film',
    title: 'Inspect a saved Film Studio project, memory, history & clips',
    description: 'Load a saved Film Studio project by its 22-character project_id, returning its title, stage, Episode Outline, Project Memory (text + enabled flag), Story Elements, Script Edit History versions, Production Bible, Director Notes, Characters/Locations/Props asset cards, Smart Preview clip selection, and every Storyboard clip (prompt, dialogue, sound, score, critique, and live video render status + watch/download links). Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'The 22-character Film Studio project id from plan_film or list_films.' },
      },
      required: ['project_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_film',
    title: 'Live-edit a saved Film Studio project (script, memory, history, renames & clips, Free)',
    description: 'Co-direct a saved AGI Film Studio project directly from your AI chat: globally rename characters/locations/props across all clips, outline, memory, and Bible; update title, logline, Episode Outline, persistent Project Memory (enable/pause/edit), Story Elements, style, Production Bible, or Director Notes; upsert cast/locations/props (including attaching upload_reference_image upload_ids to wire them automatically); patch, add, remove, or rewrite clips; or restore any Script Edit History version. Automatically records a new Script Edit History snapshot and saves live to the user’s Film Studio URL for free.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'The 22-character Film Studio project id from plan_film or list_films.' },
        title: { type: 'string', description: 'Optional updated film title.' },
        logline: { type: 'string', description: 'Optional updated 1-sentence logline.' },
        outline: { type: 'string', description: 'Optional Episode Outline (e.g. 【Hook】, 【Conflict】, 【Turning Point】, 【Ending】 beats, up to 3200 chars).' },
        project_memory: { type: 'string', description: 'Optional persistent Project Memory creative rules followed on every Drama Agent turn (up to 4000 chars; pass "" to clear).' },
        memory_enabled: { type: 'boolean', description: 'Optional flag to enable (true) or pause (false) Project Memory.' },
        story_elements: { type: 'array', items: { type: 'string' }, maxItems: 8, description: 'Optional Story Element tags for this project (up to 8).' },
        stage: { type: 'string', enum: ['script', 'assets', 'storyboard'], description: 'Optional workspace stage to open in Film Studio ("script", "assets", or "storyboard").' },
        restore_version: { type: 'integer', minimum: 1, maximum: 999, description: 'Optional Script Edit History version number (from get_film script_history) to restore cleanly while keeping uploaded photos and rendered takes.' },
        history_label: { type: 'string', description: 'Optional short summary label stored in Script Edit History for this revision.' },
        style: { type: 'string', enum: STYLES.map((s) => s.id), description: 'Optional official visual style id.' },
        custom_style: { type: 'string', description: 'Optional custom visual style description (up to 160 chars).' },
        flow: { type: 'string', enum: Object.keys(FLOW), description: 'Optional continuity flow: "cuts" or "one".' },
        dialogue: { type: 'boolean', description: 'Optional spoken dialogue flag.' },
        director_notes: { type: 'string', description: 'Optional Director Notes summary shown in Film Studio.' },
        bible: {
          type: 'object',
          properties: { style: { type: 'string' }, world: { type: 'string' }, sound: { type: 'string' } },
          additionalProperties: false,
          description: 'Optional Production Bible fields to update.',
        },
        renames: {
          type: 'array',
          maxItems: 8,
          items: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, required: ['from', 'to'], additionalProperties: false },
          description: 'Global character/location/prop renames propagated across asset cards, @tags, prompts, dialogue, outline, memory, Bible, and logline.',
        },
        assets: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            properties: {
              op: { type: 'string', enum: ['upsert', 'remove'] },
              name: { type: 'string' },
              role: { type: 'string', enum: ['character', 'scene', 'prop'] },
              desc: { type: 'string' },
              upload_ids: { type: 'array', items: { type: 'string' }, maxItems: BOARD.CHAR_FILES, description: 'Optional upload_ids (from upload_reference_image) to attach to this asset and auto-wire as @Name references into matching clips.' },
            },
            required: ['name'],
            additionalProperties: false,
          },
          description: 'Add, update, or remove character/location/prop cards (upserts preserve existing uploaded files unless upload_ids is provided).',
        },
        shot_mode: { type: 'string', enum: ['none', 'patch', 'replace_all'], description: 'Use "patch" for targeted clip edits/adds/removes (default when shots is passed) or "replace_all" to rewrite the whole storyboard.' },
        shots: {
          type: 'array',
          maxItems: BOARD.PLAN_SHOTS,
          items: {
            type: 'object',
            properties: {
              op: { type: 'string', enum: ['update', 'add', 'remove'] },
              index: { type: 'integer', minimum: 1, maximum: BOARD.PLAN_SHOTS },
              title: { type: 'string' },
              shot_type: { type: 'string' },
              seconds: { type: 'integer', minimum: 1, maximum: 30 },
              starts_from: { type: 'string' },
              dialogue: { type: 'string' },
              audio: { type: 'string' },
              ends_on: { type: 'string' },
              score: { type: 'integer', minimum: 1, maximum: 10 },
              critique: { type: 'string' },
              assets: { type: 'array', items: { type: 'string' }, maxItems: 8 },
              prompt: { type: 'string' },
            },
            additionalProperties: false,
          },
          description: 'Clip edits (1-based index for update/remove, or new clip data for add/replace_all).',
        },
      },
      required: ['project_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'join_film',
    title: 'Join finished shots into one MP4 (Free) or check join status',
    description: 'Join 1 to 24 finished AGI Studio videos (up to 3 minutes total) into one seamless MP4 for free. Pass video_ids in order, OR pass project_id to join all finished shots of a Film Studio project, OR pass join_id to check progress and get the final MP4 download link. Requires your AGI Studio MCP key.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        video_ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: BOARD.JOIN_CLIPS, description: 'Ordered array of finished 22-character video ids to join into one MP4.' },
        project_id: { type: 'string', description: 'Alternatively, pass a 22-character Film Studio project_id to join all of its finished timeline shots in order.' },
        join_id: { type: 'string', description: 'Pass an existing 22-character join_id returned earlier to check progress and retrieve the download link.' },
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

  if (name === 'list_film_presets') {
    if (!mcpReadBurst(ipCode, now)) return toolErr('Too many requests. Slow down a little and try again.');
    const data = {
      film_studio_url: `${STUDIO_ORIGIN}/studio/film`,
      skills: SKILLS.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.desc,
        default_source: s.source || 'idea',
        default_style: s.style || null,
        default_genre: s.kind || null,
        works_on_existing_storyboard: s.inProject === true,
        produces_scores: s.scores === true,
      })),
      style_categories: STYLE_CATS.filter((c) => c.id !== 'mine'),
      styles: STYLES.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.cat === 'live' ? 'Live-action' : s.cat.toUpperCase(),
        hint: s.hint,
        preview_url: `${STUDIO_ORIGIN}${s.img}`,
      })),
      genres: KINDS.map((k) => ({ id: k.id, name: k.name })),
      story_elements: STORY_ELEMENTS.map((c) => ({ id: c.id, label: c.label, items: c.items })),
      flows: FLOW,
    };
    return toolOk(data, `AGI Film Studio has ${SKILLS.length} Director Skills, ${STYLES.length} Visual Styles, ${KINDS.length} Genres, and ${STORY_ELEMENTS.length} Story Elements categories.`);
  }

  // Authenticated tools
  const authRes = await requireAuth(cfg, request, now);
  if (authRes.err) return authRes.err;
  const { auth, code } = authRes;
  const isAct = name === 'create_video' || name === 'upload_reference_image' || name === 'plan_film' || name === 'join_film';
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

    if (name === 'list_films') {
      const { boardList } = await import('./vid-boards.js');
      const rows = await boardList(cfg, code);
      const films = rows.map((b) => ({
        project_id: b.id,
        title: b.title,
        cards: b.nodes,
        created_at: b.created ? new Date(b.created).toISOString() : null,
        updated_at: b.updated ? new Date(b.updated).toISOString() : null,
        studio_url: `${STUDIO_ORIGIN}/studio/film/${b.id}`,
      }));
      return toolOk({ count: films.length, max: BOARD.MAX, films }, films.length ? `Found ${films.length} saved Film Studio project(s).` : 'No Film Studio projects saved yet. Call plan_film to create one for free.');
    }

    if (name === 'get_film') {
      const projectId = String(input.project_id || '').trim();
      if (!BOARD_ID.test(projectId)) return toolErr('Invalid project_id. Pass the 22-character id returned by plan_film or list_films.');
      const { boardGet } = await import('./vid-boards.js');
      const g = await boardGet(cfg, code, projectId, { now });
      if (!g.ok) return toolErr('Film Studio project not found for this wallet.');
      const { board } = g;
      const doc = board.doc;
      const assets = doc.nodes.filter((n) => n.type === 'character').map((a) => ({
        id: a.id,
        name: a.name,
        role: a.role || 'character',
        description: a.desc || '',
        uploaded_files: (a.ups || []).length,
        upload_ids: a.ups || [],
      }));
      const shotNodes = doc.timeline.length
        ? doc.timeline.map((t) => doc.nodes.find((n) => n.id === t.node && n.type === 'video')).filter(Boolean)
        : doc.nodes.filter((n) => n.type === 'video');
      const takeIds = [...new Set(shotNodes.map(takeOf).filter(Boolean))];
      const jobRows = takeIds.length ? await rpc(cfg, 'vid_some', { p_wallet: code, p_ids: takeIds }, 'videos') : [];
      const jobMap = new Map((Array.isArray(jobRows) ? jobRows : []).map((j) => [j.id, formatJob(j)]));
      const shots = shotNodes.map((n, i) => {
        const tid = takeOf(n);
        const video = tid ? (jobMap.get(tid) || { id: tid, status: 'unknown' }) : null;
        return {
          index: i + 1,
          title: n.title || `Shot ${i + 1}`,
          tool: n.tool,
          model: n.model,
          res: n.res,
          seconds: n.seconds,
          ratio: n.ratio,
          prompt: n.prompt,
          ...(n.meta?.shotType ? { shot_type: n.meta.shotType } : {}),
          ...(n.meta?.startsFrom ? { starts_from: n.meta.startsFrom } : {}),
          ...(n.meta?.dialogue ? { dialogue: n.meta.dialogue } : {}),
          ...(n.meta?.audio ? { audio: n.meta.audio } : {}),
          ...(n.meta?.endsOn ? { ends_on: n.meta.endsOn } : {}),
          ...(n.meta?.score ? { score: n.meta.score } : {}),
          ...(n.meta?.critique ? { critique: n.meta.critique } : {}),
          ...(n.meta?.assets ? { assets: n.meta.assets } : {}),
          video,
        };
      });
      const doneCount = shots.filter((s) => s.video?.status === 'done').length;
      const f = doc.film || {};
      const scriptHistory = Array.isArray(f.history)
        ? f.history.map((h) => ({
          version: h.v,
          label: h.label,
          saved_at: h.at ? new Date(h.at).toISOString() : null,
          title: h.title || '',
          shots_count: Array.isArray(h.shots) ? h.shots.length : 0,
        }))
        : [];
      const spSet = new Set(Array.isArray(f.spClips) ? f.spClips : []);
      const smartPreviewClips = shotNodes.map((n, i) => (spSet.has(n.id) ? i + 1 : null)).filter(Boolean);
      const data = {
        project_id: board.id,
        title: board.title,
        stage: f.stage || 'script',
        studio_url: `${STUDIO_ORIGIN}/studio/film/${board.id}`,
        updated_at: board.updated ? new Date(board.updated).toISOString() : null,
        logline: f.logline || '',
        outline: f.outline || '',
        project_memory: {
          text: f.memory || '',
          enabled: f.memoryOn !== false,
        },
        story_elements: Array.isArray(f.tags) ? f.tags : [],
        style: f.style || null,
        custom_style: f.customStyle || null,
        genre: f.kind || null,
        skill: f.skill || null,
        flow: f.flow || 'cuts',
        bible: f.bible || null,
        director_notes: f.notes || null,
        script_history: scriptHistory,
        smart_preview_clips: smartPreviewClips,
        assets,
        shots_done: doneCount,
        shots_total: shots.length,
        shots,
      };
      return toolOk(data, `Film "${board.title}" (${doneCount}/${shots.length} clips rendered). Open in Film Studio: ${data.studio_url}`);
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

    if (name === 'plan_film') {
      const { makePlan, readPlan, buildStudioProjectDoc, boardSave } = await import('./vid-boards.js');
      const { recordHistoryVersion } = await import('../src/video-studio/canvas/actions.js');
      const pics = Array.isArray(input.reference_images) ? input.reference_images : [];
      const storyElements = Array.isArray(input.story_elements)
        ? [...new Set(input.story_elements.map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean))].slice(0, 8)
        : [];
      const rawIdea = typeof input.idea === 'string' ? input.idea.trim() : '';
      const enrichedIdea = storyElements.length ? `${rawIdea}\n\nStory elements: ${storyElements.join(', ')}` : rawIdea;
      const planIn = {
        idea: enrichedIdea,
        skill: input.skill || null,
        style: input.style || null,
        customStyle: input.custom_style || '',
        kind: input.genre || null,
        source: input.source || 'idea',
        shots: Number.isInteger(Number(input.shots)) ? Number(input.shots) : 4,
        seconds: Number.isInteger(Number(input.seconds)) ? Number(input.seconds) : 5,
        ratio: input.ratio || '16:9',
        flow: input.flow === 'one' ? 'one' : 'cuts',
        detail: input.detail || 'detailed',
        dialogue: input.dialogue !== false,
        character: true,
        name: input.character_name || '',
        refs: pics.length > 0,
        pics,
        inline: !pics.length,
      };
      const r = await makePlan(cfg, code, planIn);
      if (!r.ok) return toolErr(errorText({ error: r.why, ...r }));
      const plan = r.plan;
      const ask = readPlan(planIn).ask;
      let savedProject = null;
      if (input.save_project !== false) {
        const specs = await fhSpecs(cfg, { now, wait: false }).catch(() => ({ down: new Set() }));
        const doc = buildStudioProjectDoc(plan, ask, {
          model: input.model || 'seedance',
          res: input.res || '1080p',
          ups: pics,
          down: specs.down,
          tags: storyElements,
          stage: 'script',
        });
        if (doc) {
          recordHistoryVersion(doc, cleanTitle(plan.title), 'Initial AI script');
          const pid = newOrderId();
          const saved = await boardSave(cfg, code, { board: pid, title: cleanTitle(plan.title), doc, version: null });
          if (saved.ok) savedProject = { project_id: pid, studio_url: `${STUDIO_ORIGIN}/studio/film/${pid}` };
        }
      }
      const data = {
        ok: true,
        free: true,
        ...(savedProject || {}),
        title: plan.title,
        logline: plan.logline,
        skill: ask.skill || null,
        style: ask.style || null,
        custom_style: ask.customStyle || null,
        genre: ask.kind || null,
        story_elements: storyElements,
        flow: ask.flow,
        ratio: ask.ratio,
        bible: plan.bible || null,
        director_notes: plan.notes || null,
        cast: plan.cast || [],
        scenes: plan.scenes || [],
        props: plan.props || [],
        shots: plan.shots,
        next_step: savedProject
          ? `Open ${savedProject.studio_url} to review Script, Production assets & 4-pane Clip Editor — OR call update_film to set Project Memory, update Episode Outlines, rename cast, attach reference photos, or refine clips for free.`
          : 'Call create_video with these shot prompts (or re-run plan_film with skill: "script-doctor", "clip-scoring", or "cinematography-enhancer" to refine them for free).',
      };
      const head = savedProject
        ? `Planned "${plan.title}" (${plan.shots.length} clips × ${ask.seconds}s, free) and saved to Film Studio: ${savedProject.studio_url}`
        : `Planned "${plan.title}" (${plan.shots.length} clips × ${ask.seconds}s, free).`;
      return toolOk(data, head);
    }

    if (name === 'update_film') {
      const projectId = String(input.project_id || '').trim();
      if (!BOARD_ID.test(projectId)) return toolErr('Invalid project_id. Pass the 22-character id returned by plan_film or list_films.');
      const { boardGet, boardSave } = await import('./vid-boards.js');
      const { applyDirectorActions, recordHistoryVersion, restoreHistoryVersion } = await import('../src/video-studio/canvas/actions.js');
      const g = await boardGet(cfg, code, projectId, { now });
      if (!g.ok) return toolErr('Film Studio project not found for this wallet.');
      const doc = g.board.doc;
      doc.film = { at: Date.now(), auto: false, join: null, key: '', ...(doc.film || {}) };
      const extraChanges = [];
      let baseTitle = g.board.title;

      // Optional Script Edit History version restore
      if (input.restore_version !== undefined && input.restore_version !== null) {
        const verNum = Number(input.restore_version);
        const hist = Array.isArray(doc.film.history) ? doc.film.history : [];
        const snap = hist.find((h) => Number(h.v) === verNum);
        if (!snap) return toolErr(`Version ${verNum} not found in Script Edit History. Call get_film to inspect available script_history versions.`);
        const restored = restoreHistoryVersion(doc, snap);
        if (restored.title) baseTitle = restored.title;
        extraChanges.push(`Restored Version ${verNum}`);
      }

      // Optional Project Memory, Story Elements, and Stage updates
      if (typeof input.project_memory === 'string') {
        const nextMem = input.project_memory.trim().slice(0, 4000);
        if (nextMem !== (doc.film.memory || '')) {
          doc.film.memory = nextMem;
          extraChanges.push(nextMem ? 'Updated Project Memory' : 'Cleared Project Memory');
        }
      }
      if (typeof input.memory_enabled === 'boolean' && (doc.film.memoryOn !== false) !== input.memory_enabled) {
        doc.film.memoryOn = input.memory_enabled;
        extraChanges.push(input.memory_enabled ? 'Enabled Project Memory' : 'Paused Project Memory');
      }
      if (Array.isArray(input.story_elements)) {
        const nextTags = [...new Set(input.story_elements.map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean))].slice(0, 8);
        doc.film.tags = nextTags;
        extraChanges.push('Updated Story Elements');
      }
      if (['script', 'assets', 'storyboard'].includes(input.stage)) {
        doc.film.stage = input.stage;
      }

      // Verify ownership of any upload_ids attached to assets via upload_reference_image
      const requestedUps = [...new Set(
        (Array.isArray(input.assets) ? input.assets : [])
          .flatMap((a) => (Array.isArray(a?.upload_ids) ? a.upload_ids : []))
          .map((u) => String(u || '').trim())
          .filter((u) => VID_ID.test(u)),
      )];
      let verifiedUps = new Set();
      if (requestedUps.length) {
        const rows = await rpc(cfg, 'vid_uploads_some', { p_wallet: code, p_ids: requestedUps }, 'videos');
        verifiedUps = new Set((Array.isArray(rows) ? rows : []).filter((u) => u && u.status === 'ok').map((u) => u.id));
        const missing = requestedUps.filter((u) => !verifiedUps.has(u));
        if (missing.length) {
          return toolErr(`Reference upload_id(s) not found or not ready for this wallet: ${missing.join(', ')}. Upload them first with upload_reference_image.`);
        }
      }
      const assetsIn = Array.isArray(input.assets)
        ? input.assets.map((a) => ({
          op: a?.op || 'upsert',
          name: a?.name,
          role: a?.role,
          desc: a?.desc,
          ...(Array.isArray(a?.upload_ids) ? { ups: a.upload_ids.map((u) => String(u || '').trim()).filter((u) => verifiedUps.has(u)) } : {}),
        }))
        : [];

      const shotsIn = Array.isArray(input.shots)
        ? input.shots.map((s) => ({
          op: s?.op || 'update',
          index: s?.index,
          title: s?.title,
          shotType: s?.shot_type,
          seconds: s?.seconds,
          startsFrom: s?.starts_from,
          dialogue: s?.dialogue,
          audio: s?.audio,
          endsOn: s?.ends_on,
          score: s?.score,
          critique: s?.critique,
          assets: s?.assets,
          prompt: s?.prompt,
        }))
        : [];
      const actions = {
        ...(input.title ? { title: input.title } : {}),
        ...(input.logline ? { logline: input.logline } : {}),
        ...(typeof input.outline === 'string' && input.outline.trim() ? { outline: input.outline } : {}),
        ...(input.style ? { style: input.style } : {}),
        ...(input.custom_style ? { customStyle: input.custom_style } : {}),
        ...(input.flow ? { flow: input.flow } : {}),
        ...(typeof input.dialogue === 'boolean' ? { dialogue: input.dialogue } : {}),
        ...(input.director_notes ? { notes: input.director_notes } : {}),
        ...(input.bible ? { bible: input.bible } : {}),
        ...(Array.isArray(input.renames) && input.renames.length ? { renames: input.renames } : {}),
        ...(assetsIn.length ? { assets: assetsIn } : {}),
        shotMode: input.shot_mode || (shotsIn.length ? 'patch' : 'none'),
        ...(shotsIn.length ? { shots: shotsIn } : {}),
      };
      const specs = await fhSpecs(cfg, { now, wait: false }).catch(() => ({ down: new Set() }));
      const applied = applyDirectorActions(doc, actions, { title: baseTitle, down: specs.down });
      const allChanges = [...extraChanges, ...applied.changes];
      const finalTitle = cleanTitle(applied.title || baseTitle);
      const customLabel = typeof input.history_label === 'string' ? input.history_label.trim().slice(0, 90) : '';
      const historySnap = allChanges.length || customLabel
        ? recordHistoryVersion(doc, finalTitle, customLabel || allChanges.slice(0, 2).join(' · ') || 'MCP revision')
        : null;
      const saved = await boardSave(cfg, code, {
        board: projectId,
        title: finalTitle,
        doc,
        version: g.board.version,
      });
      if (!saved.ok) return toolErr(errorText({ error: saved.why }));
      const studioUrl = `${STUDIO_ORIGIN}/studio/film/${projectId}`;
      const shotNodes = doc.timeline.length
        ? doc.timeline.map((t) => doc.nodes.find((n) => n.id === t.node && n.type === 'video')).filter(Boolean)
        : doc.nodes.filter((n) => n.type === 'video');
      const data = {
        ok: true,
        free: true,
        project_id: projectId,
        version: saved.version,
        ...(historySnap ? { script_history_version: historySnap.v } : {}),
        title: finalTitle,
        studio_url: studioUrl,
        outline: doc.film.outline || '',
        project_memory: {
          text: doc.film.memory || '',
          enabled: doc.film.memoryOn !== false,
        },
        story_elements: Array.isArray(doc.film.tags) ? doc.film.tags : [],
        changes: allChanges,
        shots_total: shotNodes.length,
        shots: shotNodes.map((n, i) => ({
          index: i + 1,
          title: n.title || `Clip ${i + 1}`,
          seconds: n.seconds,
          prompt: n.prompt,
          ...(n.meta?.dialogue ? { dialogue: n.meta.dialogue } : {}),
          ...(n.meta?.score ? { score: n.meta.score } : {}),
        })),
      };
      return toolOk(data, `Updated "${data.title}" (${allChanges.length ? allChanges.join(' · ') : 'saved'}). Open in Film Studio: ${studioUrl}`);
    }

    if (name === 'join_film') {
      const { openJoin, lookJoin } = await import('./vid-join.js');
      const base = `${STUDIO_ORIGIN}/api/launch`;
      const formatJoin = (j) => {
        const out = {
          join_id: j.id,
          status: j.status,
          progress: j.progress ?? null,
          seconds: j.seconds ?? null,
        };
        if (j.status === 'done') {
          out.bytes = j.bytes;
          out.parts = j.parts;
          out.stream_url = `${base}?vid-join-file=${j.id}.mp4`;
          out.download_url = j.parts === 1 ? `${base}?vid-join-dl=${j.id}.mp4` : `${base}?vid-join-file=${j.id}.mp4`;
        }
        if (j.status === 'failed') out.error = errorText({ error: j.why || 'busy' });
        return out;
      };

      const checkId = typeof input.join_id === 'string' && input.join_id.trim() ? input.join_id.trim() : null;
      if (checkId) {
        const j = await lookJoin(cfg, { code, id: checkId });
        if (!j) return toolErr('Join job not found for this wallet.');
        const out = formatJoin(j);
        const msg = out.status === 'done'
          ? `Joined MP4 ready! Download: ${out.download_url}`
          : out.status === 'failed'
            ? `Join failed: ${out.error}`
            : `Joining in progress (${out.progress ?? 0}%). Call join_film with join_id "${out.join_id}" again shortly.`;
        return toolOk(out, msg);
      }

      let clips = Array.isArray(input.video_ids) ? input.video_ids.map((x) => String(x || '').trim()).filter(Boolean) : [];
      if (!clips.length && typeof input.project_id === 'string' && input.project_id.trim()) {
        const pid = input.project_id.trim();
        if (!BOARD_ID.test(pid)) return toolErr('Invalid project_id.');
        const { boardGet } = await import('./vid-boards.js');
        const g = await boardGet(cfg, code, pid, { now });
        if (!g.ok) return toolErr('Film Studio project not found for this wallet.');
        const doc = g.board.doc;
        const shotNodes = doc.timeline.length
          ? doc.timeline.map((t) => doc.nodes.find((n) => n.id === t.node && n.type === 'video')).filter(Boolean)
          : doc.nodes.filter((n) => n.type === 'video');
        clips = shotNodes.map(takeOf).filter(Boolean);
        if (!clips.length || clips.length < shotNodes.length) {
          return toolErr(`Only ${clips.length} of ${shotNodes.length} shots in this project have rendered takes. Render every shot first before joining.`);
        }
      }
      if (!clips.length) return toolErr('Provide video_ids (ordered finished video ids), project_id, or join_id.');

      const opened = await openJoin(cfg, { code, clips, id: newOrderId(), now });
      if (!opened.ok) return toolErr(errorText({ error: opened.why }));

      // Kick off ffmpeg join worker on /api/feed?vid-join; wait up to 20s so fast stream-copy joins return done immediately
      let doneNow = null;
      try {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), 20_000);
        try {
          const jr = await fetch(`${STUDIO_ORIGIN}/api/feed?vid-join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ticket: opened.ticket }),
            signal: ac.signal,
          });
          const jd = await jr.json().catch(() => null);
          if (jr.ok && jd?.ok) {
            doneNow = { id: opened.id, status: 'done', progress: 100, bytes: jd.bytes, parts: jd.parts, seconds: opened.seconds };
          } else if (!jr.ok && jd?.error) {
            return toolErr(errorText({ error: jd.error }));
          }
        } finally {
          clearTimeout(timer);
        }
      } catch { /* longer re-encoded join continues on /api/feed — caller can poll join_id */ }

      const state = doneNow || (await lookJoin(cfg, { code, id: opened.id })) || { id: opened.id, status: 'making', progress: 5, seconds: opened.seconds };
      const out = { ok: true, free: true, clips_count: clips.length, ...formatJoin(state) };
      const msg = out.status === 'done'
        ? `Joined ${clips.length} clip(s) into one MP4 (free)! Download: ${out.download_url}`
        : `Started joining ${clips.length} clip(s) into one MP4 (free). Call join_film with join_id "${out.join_id}" in 15–30 seconds to get the download link.`;
      return toolOk(out, msg);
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
      serverInfo: { name: 'agi-studio', title: 'AGI Studio', version: '1.3.0' },
      instructions: 'AGI Studio lets you co-direct multi-shot films in AGI Film Studio (free AI scriptwriter with 12 Director Skills, 29 Visual Styles, 6-category Story Elements, Episode Outlines, persistent Project Memory, Script Edit History versioning & restore, Production Bible, Characters/Locations/Props assets with reference photo wiring, global character renaming, live project editing via update_film, Director Notes & Clip Scoring), generate/extend/edit/upscale AI videos (including Seedance 2.5 up to 4K at $0.09/s) at cost using the user’s wallet credits (1 credit = $0.01), and join finished clips into one MP4 for free. Call list_film_presets for all 12 Skills, 29 Styles, 13 Genres & 6 Story Elements tabs, plan_film to create a storyboard (free), get_film and update_film to inspect, set Project Memory, update Episode Outlines, rename cast, attach reference photos, restore history versions, and live-edit saved projects (free), list_models or estimate_video before spending credits, poll get_video after create_video until status is "done", and join_film to merge finished clips.',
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
      version: '1.3.0',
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
