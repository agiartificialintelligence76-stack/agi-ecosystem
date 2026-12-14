// GET /api/health: health probe; ?ainews=1 serves /api/ainews; ?market=1 serves live $AGI market numbers; ?tg=1 serves PII-free Telegram webhook health (kept inside the 12-function cap, lazy-loaded).
let tgInfoCache = { at: 0, data: null };

export async function GET(request) {
  const url = request?.url ? new URL(request.url) : null;
  if (url?.searchParams.has('ainews')) {
    const { handleAiNewsRequest } = await import('../server/ainews.js');
    return handleAiNewsRequest(request);
  }
  if (url?.searchParams.has('market')) {
    const { agiNumbers } = await import('../server/market.js');
    const market = await agiNumbers();
    if (!market) {
      return Response.json(
        { ok: false, error: 'market_unavailable' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    return Response.json(
      { ok: true, market },
      { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=30' } },
    );
  }
  if (url?.searchParams.has('tg')) {
    const [{ getConfig }, { tgToken, tgCall, siteBase, scrub }, { recentTgUpdates }, { lastGroupSendError }] = await Promise.all([
      import('../server/config.js'),
      import('../server/tg-api.js'),
      import('./telegram.js'),
      import('../server/tg-groups.js'),
    ]);
    const cfg = getConfig();
    const token = tgToken();
    const now = Date.now();
    if (token && (!tgInfoCache.data || now - tgInfoCache.at >= 60_000)) {
      try {
        const info = await tgCall(token, 'getWebhookInfo', {}, { timeoutMs: 5000 });
        tgInfoCache = {
          at: now,
          data: {
            url: info?.url ? scrub(info.url, token) : '',
            pending: Number(info?.pending_update_count || 0),
            lastError: info?.last_error_message ? scrub(info.last_error_message, token) : null,
            lastErrorAt: info?.last_error_date ? new Date(Number(info.last_error_date) * 1000).toISOString() : null,
            allowedUpdates: Array.isArray(info?.allowed_updates) ? info.allowed_updates : null,
          },
        };
      } catch (err) {
        tgInfoCache = { at: now, data: { error: scrub(err.message, token) } };
      }
    }
    return Response.json(
      {
        ok: true,
        hasToken: Boolean(token),
        hasPassSecret: cfg.passSecret.length >= 32,
        hasGroups: Boolean(cfg.tgGroups),
        groupCount: cfg.tgGroups ? cfg.tgGroups.ids.size + cfg.tgGroups.names.size : 0,
        siteBase: siteBase(),
        webhook: tgInfoCache.data,
        lastGroupSendError: lastGroupSendError(),
        recent: recentTgUpdates(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return Response.json(
    { ok: true, time: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
