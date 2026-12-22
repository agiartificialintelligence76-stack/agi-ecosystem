// $AGI's live market numbers on the server (2026-09-25), from DexScreener like the page's own prices (free, no key),
// with automatic fallbacks when a shared host IP is blocked or rate-limited by DexScreener:
//   1. DexScreener direct (Robinhood Chain pool)
//   2. GeckoTerminal direct (Robinhood Chain pools, no bot-management cookie wall)
//   3. Cloudflare Pages edge /api/market (when SITE_URL is set, runs off Render's shared NAT IP)
//   4. clank.trade tRPC API (live market cap from coins.detail + ETH/USDG rate, h24/liq as null)
// Used by /api/voice (?line=mcap-<step>), /api/feed market moments, /mc in Telegram & Discord, and /api/live.
// Kept 60 s per server copy.
import { TOKENS, CHAIN, pickStats } from '../src/prices/parse.js';
import { UA, clankApi } from './coins.js';

const KEEP_MS = 60_000;
const DEX_BACKOFF_MS = 5 * 60_000;
const TIMEOUT_MS = 4_000;
const ETH_ZERO = '0x0000000000000000000000000000000000000000';
const IS_WORKERS = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

let known = { at: 0, value: null };
let dexBlockedUntil = 0;
let inflight = null;

export const forgetMarket = () => {
  known = { at: 0, value: null };
  dexBlockedUntil = 0;
  inflight = null;
};   // for tests

const num = (v) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

// Pick the highest-liquidity Robinhood Chain pool from GeckoTerminal's token pools response.
// Also reused by server/checker.js when DexScreener fails from shared datacenter IPs.
export function pickGeckoPool(data, ca) {
  const pools = Array.isArray(data?.data) ? data.data : [];
  const wantId = `${CHAIN}_${String(ca || '').toLowerCase()}`;
  let best = null;
  let bestLiq = -1;
  for (const p of pools) {
    const a = p?.attributes;
    if (!a || typeof a !== 'object') continue;
    const baseId = p?.relationships?.base_token?.data?.id;
    if (typeof baseId === 'string' && baseId.toLowerCase() !== wantId) continue;
    const price = num(a.base_token_price_usd) ?? num(a.token_price_usd);
    if (price === null || price <= 0) continue;
    const liq = num(a.reserve_in_usd) ?? 0;
    if (liq > bestLiq) { best = a; bestLiq = liq; }
  }
  if (!best) return null;
  const mcap = num(best.market_cap_usd) ?? num(best.fdv_usd);
  const liq = num(best.reserve_in_usd);
  const vol24 = num(best.volume_usd?.h24);
  return {
    mcap: mcap !== null && mcap > 0 ? mcap : null,
    h24: num(best.price_change_percentage?.h24),
    liq: liq !== null && liq >= 0 ? liq : null,
    vol24: vol24 !== null && vol24 >= 0 ? vol24 : null,
  };
}

async function readDexScreener(ca, symbol) {
  const res = await fetch(`https://api.dexscreener.com/tokens/v1/${CHAIN}/${ca}`, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const s = pickStats(await res.json(), [TOKENS[0]])[symbol];
  if (!(s?.mcap > 0)) throw new Error('no market cap in the answer');
  return { mcap: s.mcap, h24: s.h24, liq: s.liq !== null && s.liq >= 0 ? s.liq : null, source: 'DexScreener' };
}

async function readGeckoTerminal(ca) {
  const res = await fetch(`https://api.geckoterminal.com/api/v2/networks/${CHAIN}/tokens/${ca}/pools?page=1`, {
    headers: { Accept: 'application/json;version=20230302', 'User-Agent': UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const s = pickGeckoPool(await res.json(), ca);
  if (!(s?.mcap > 0)) throw new Error('no market cap in the answer');
  return { mcap: s.mcap, h24: s.h24, liq: s.liq, source: 'GeckoTerminal' };
}

async function readSiteEdge() {
  const site = String(process.env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/[^/\s]+$/i.test(site)) throw new Error('SITE_URL not set');
  const res = await fetch(`${site}/api/market`, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const mcap = num(data?.mcap);
  if (!(mcap > 0)) throw new Error('no market cap in edge answer');
  const h24 = num(data?.h24);
  const liq = num(data?.liq);
  const source = data?.source === 'GeckoTerminal' ? 'GeckoTerminal' : 'DexScreener';
  return { mcap, h24, liq: liq !== null && liq >= 0 ? liq : null, source };
}

async function readClankTrade(ca) {
  const [detailRes, rateRes] = await clankApi(
    [['coins.detail', { address: ca }], ['exchangeRates.tokenUsdg', { token: ETH_ZERO }]],
    { timeoutMs: TIMEOUT_MS },
  );
  const detail = detailRes?.data;
  const ethUsd = num(rateRes?.data?.price);
  const mcInQuote = num(detail?.marketCap);
  const quote = String(detail?.quoteCurrency || ETH_ZERO).toLowerCase();
  if (quote !== ETH_ZERO || !(ethUsd > 0) || !(mcInQuote > 0)) throw new Error('no market cap in clank.trade answer');
  return { mcap: mcInQuote * ethUsd, h24: null, liq: null, source: 'clank.trade' };
}

// The biggest Robinhood Chain pool's numbers, as the page's ticker reads them (src/prices/parse.js) → { mcap, h24, liq, source }
// (h24 and liq null when left out) or null (no provider answered with a valid market cap). `who` names the log line's part of the site.
async function fetchLive(now, who) {
  const { ca, symbol } = TOKENS[0];
  let dexErr = null;
  let dexBlocked = false;

  if (now >= dexBlockedUntil) {
    try {
      const v = await readDexScreener(ca, symbol);
      dexBlockedUntil = 0;
      known = { at: now, value: v };
      return v;
    } catch (err) {
      dexErr = err.message;
      dexBlocked = err.status === 403 || err.status === 429 || err.name === 'TimeoutError' || err.name === 'AbortError';
    }
  } else {
    dexErr = 'backed off';
  }

  const fallbacks = [
    ['GeckoTerminal', () => readGeckoTerminal(ca)],
    ...(!IS_WORKERS ? [['Edge', () => readSiteEdge()]] : []),
    ['clank.trade', () => readClankTrade(ca)],
  ];
  for (const [, fn] of fallbacks) {
    try {
      const v = await fn();
      if (dexBlocked) dexBlockedUntil = now + DEX_BACKOFF_MS;
      known = { at: now, value: v };
      console.warn(`[${who}] DexScreener unavailable (${dexErr}), using ${v.source}`);
      return v;
    } catch {
      // try next fallback
    }
  }

  console.error(`[${who}] market numbers unavailable (DexScreener):`, dexErr || 'all providers failed');
  return null;
}

async function read(now, who) {
  if (known.value && now - known.at < KEEP_MS) return known.value;
  if (!inflight) {
    inflight = fetchLive(now, who).finally(() => { inflight = null; });
  }
  return inflight;
}

// → { mcap, h24 } or null (her voice's market lines and her feed, as before)
export async function agiMarket(now = Date.now()) {
  const v = await read(now, 'voice');
  return v && { mcap: v.mcap, h24: v.h24 };
}
// → { mcap, h24, liq, source } or null (/mc in her Telegram groups and Discord, 2026-10-05)
export const agiNumbers = (now = Date.now()) => read(now, 'telegram');
