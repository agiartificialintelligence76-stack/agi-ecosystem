// GET /api/health: health probe; ?ainews=1 serves /api/ainews; ?market=1 serves live $AGI market numbers (kept inside the 12-function cap, lazy-loaded).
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
  return Response.json(
    { ok: true, time: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
