// AGI Studio, the video studio (2026-11-29): its addresses. On agi1.app it lives under /studio, on studio.agi1.app at the
// top (base ''). Pure (no page needed): src/video-studio/main.js uses it, and tests/video-studio.test.js checks it.
export const ID = '[A-Za-z0-9_-]{22}';
export const baseOf = (pathname) => (/^\/studio(?:\/|$)/.test(String(pathname || '')) ? '/studio' : '');
export const hrefFor = (base, path = '/') => `${base}${path === '/' && base ? '' : path}` || '/';

// → { view, id?, q }: home, create, canvas (and one board: id), library (and one video: id), pricing, help, owner (the owner's
// tools, 2026-12-01), team (the team's tools: their own page, studio-team.html, opened by vercel.json's rewrites), moved (an
// address from before the video studio), missing
export function parseRoute(pathname, search = '', base = '') {
  let p = String(pathname || '/');
  if (base && (p === base || p.startsWith(`${base}/`))) p = p.slice(base.length);
  p = p.replace(/\/+$/, '') || '/';
  const q = new URLSearchParams(search);
  if (p === '/' || p === '/explore' || p === '/learn') return { view: 'home', q };
  if (p === '/create') return { view: 'create', q };
  if (p === '/library' || p === '/me') return { view: 'library', q };
  if (p === '/pricing') return { view: 'pricing', q };
  if (p === '/help') return { view: 'help', q };
  // (2026-12-02) MCP: connect AGI Studio to ChatGPT, Claude, Cursor, Claude Code and other AI apps
  if (p === '/mcp') return { view: 'mcp', q };
  // (2026-12-02) Film Studio (reworked from Canvas; /canvas & /canvas/<id> kept as aliases for existing links)
  if (p === '/film' || p === '/canvas') return { view: 'canvas', q };
  const b = new RegExp(`^/(?:film|canvas)/(${ID})$`).exec(p);
  if (b) return { view: 'canvas', id: b[1], q };
  const m = new RegExp(`^/v/(${ID})$`).exec(p);
  if (m) return { view: 'library', id: m[1], q };
  if (p === '/owner') return { view: 'owner', q };
  if (p === '/mod') return { view: 'team', q };
  // AGI Studio before it was a video studio: an influencer, a 3D model
  if (new RegExp(`^/(?:i|3d)/${ID}$`).test(p) || new RegExp(`^/${ID}$`).test(p)) return { view: 'moved', q };
  return { view: 'missing', q };
}
