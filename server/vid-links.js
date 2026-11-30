// AGI Studio, the video studio (2026-11-30, the owner, after the video service's own studio: "theres a tool you can add
// images, audio, reference … check what framerush do too"): a picture, clip or sound attached by its link instead of its file.
// Our server downloads it here, and from then on it's an upload like any other (server/vid-uploads.js fromLink): looked at
// by the AI before anything can use it, kept 2 days.
//
// A link is somebody else's address, so it's read with care (a server asked to fetch any address could be pointed at places
// only it can reach):
//   • https only, on its usual port, no user name or password in it, at most LINK.MAX_URL characters, a real host name;
//   • every address its name resolves to must be a public one (never this machine, a private network, link-local such as
//     the clouds' metadata service, carrier-grade NAT, multicast or reserved ranges, IPv4 inside IPv6 included); the
//     connection is then made to that very address (its name pinned, so a second answer can't point elsewhere), with the
//     certificate checked for the name;
//   • at most LINK.HOPS redirects, each one checked again the same way;
//   • at most maxBytes, and LINK.TIMEOUT_MS in all; its own "Content-Type" is never trusted (the bytes say what it is).
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';

export const LINK = { MAX_URL: 2048, HOPS: 3, TIMEOUT_MS: 10_000 };   // (10 s: its check and keeping it must fit Vercel's 25)
const UA = 'AGI-Studio/1.0 (+https://agi1.app/studio)';

// ---------- addresses ----------
const v4 = (ip) => {
  const p = String(ip).split('.');
  if (p.length !== 4 || !p.every((x) => /^\d{1,3}$/.test(x))) return null;
  const n = p.map(Number);
  return n.every((x) => x <= 255) ? n : null;
};
// A public IPv4 address (unicast, routed on the internet)?
export function v4Public(ip) {
  const n = v4(ip);
  if (!n) return false;
  const [a, b, c] = n;
  if (a === 0 || a === 10 || a === 127) return false;                    // "this network", private, loopback
  if (a === 100 && b >= 64 && b <= 127) return false;                    // carrier-grade NAT
  if (a === 169 && b === 254) return false;                              // link-local (cloud metadata lives here)
  if (a === 172 && b >= 16 && b <= 31) return false;                     // private
  if (a === 192 && b === 168) return false;                              // private
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;        // IETF protocol assignments, documentation
  if (a === 192 && b === 88 && c === 99) return false;                   // 6to4 relay
  if (a === 198 && (b === 18 || b === 19)) return false;                 // benchmarking
  if (a === 198 && b === 51 && c === 100) return false;                  // documentation
  if (a === 203 && b === 0 && c === 113) return false;                   // documentation
  if (a >= 224) return false;                                            // multicast, reserved, broadcast
  return true;
}
// An IPv6 address → its 8 groups (numbers), or null. Takes "::" and a dotted IPv4 tail; no zone ("%eth0").
function groups6(ip) {
  let s = String(ip).toLowerCase();
  if (!s || s.includes('%')) return null;
  const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (tail) {
    const n = v4(tail[2]);
    if (!n) return null;
    s = `${tail[1]}${((n[0] << 8) | n[1]).toString(16)}:${((n[2] << 8) | n[3]).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const part = (x) => (x ? x.split(':') : []);
  const head = part(halves[0]), back = halves.length === 2 ? part(halves[1]) : [];
  const fill = halves.length === 2 ? 8 - head.length - back.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const all = [...head, ...Array(fill).fill('0'), ...back];
  if (all.length !== 8 || !all.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return all.map((g) => parseInt(g, 16));
}
const embedded = (hi, lo) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
// A public IPv6 address (global unicast, and not an IPv4 one that isn't)?
export function v6Public(ip) {
  const g = groups6(ip);
  if (!g) return false;
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0 || g5 === 0xffff)) {
    if (g5 === 0 && g6 === 0 && (g7 === 0 || g7 === 1)) return false;    // ::, ::1
    return v4Public(embedded(g6, g7));                                    // ::a.b.c.d, ::ffff:a.b.c.d
  }
  if (g0 === 0x64 && g1 === 0xff9b) return v4Public(embedded(g6, g7));   // NAT64 (64:ff9b::/96 and 64:ff9b:1::/48)
  if (g0 === 0x2002) return v4Public(embedded(g1, g2));                  // 6to4
  if (g0 === 0x2001 && g1 === 0) return false;                           // Teredo
  if (g0 === 0x2001 && g1 === 0x0db8) return false;                      // documentation
  if (g0 === 0x2001 && (g1 & 0xfff0) === 0x0010) return false;           // ORCHID
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return false;   // discard-only
  return (g0 & 0xe000) === 0x2000;                                       // only 2000::/3: global unicast
}
export const ipPublic = (ip) => (net.isIP(String(ip)) === 4 ? v4Public(ip) : net.isIP(String(ip)) === 6 ? v6Public(ip) : false);

// ---------- the link itself ----------
// → { ok: true, url: URL, host } or { ok: false, why: 'link' }
export function linkUrl(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text || text.length > LINK.MAX_URL || /[\s\u0000-\u001f\u007f]/.test(text)) return { ok: false, why: 'link' };
  let u;
  try { u = new URL(text); } catch { return { ok: false, why: 'link' }; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return { ok: false, why: 'link' };
  const host = u.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!host) return { ok: false, why: 'link' };
  if (net.isIP(host)) return ipPublic(host) ? { ok: true, url: u, host } : { ok: false, why: 'link' };
  // a real name: labels of letters, digits and hyphens, a top-level one of letters, never one only this network knows
  if (host.length > 253 || !/^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(host)) return { ok: false, why: 'link' };
  if (/(?:^|\.)(?:localhost|local|localdomain|internal|intranet|lan|home|corp|arpa|test|invalid|example)$/.test(host)) return { ok: false, why: 'link' };
  return { ok: true, url: u, host };
}

// Its name's addresses, every one public → { address, family }, or null
export async function publicAddress(host, { lookup = dns.promises.lookup } = {}) {
  if (net.isIP(host)) return ipPublic(host) ? { address: host, family: net.isIP(host) } : null;
  let list;
  try { list = await lookup(host, { all: true, verbatim: true }); } catch { return null; }
  if (!Array.isArray(list) || !list.length || !list.every((a) => ipPublic(a?.address))) return null;
  return { address: list[0].address, family: list[0].family === 6 ? 6 : 4 };
}

// One GET to one pinned address → { status, headers, body (Buffer) } | { status, location } · throws (why 'link_down' |
// 'size')
function getOnce(u, host, addr, { maxBytes, deadline, request }) {
  return new Promise((resolve, reject) => {
    const left = deadline - Date.now();
    if (left <= 0) { reject(Object.assign(new Error('link: out of time'), { why: 'link_down' })); return; }
    let done = false;
    const finish = (fn, v) => { if (!done) { done = true; clearTimeout(timer); fn(v); } };
    const req = request({
      protocol: 'https:', hostname: host, port: 443, path: `${u.pathname}${u.search}`, method: 'GET',
      headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Encoding': 'identity' },
      servername: net.isIP(host) ? undefined : host,
      // the name was resolved and checked already: the connection goes to that address, whatever the resolver says now
      lookup: (_name, opts, cb) => (opts && opts.all ? cb(null, [{ address: addr.address, family: addr.family }]) : cb(null, addr.address, addr.family)),
      agent: false,
    }, (res) => {
      const status = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status)) {
        res.resume();
        finish(resolve, { status, location: typeof res.headers.location === 'string' ? res.headers.location : null });
        return;
      }
      if (status !== 200) { res.resume(); finish(reject, Object.assign(new Error(`link: ${status}`), { why: 'link_down' })); return; }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > maxBytes) { res.destroy(); finish(reject, Object.assign(new Error('link: too big'), { why: 'size' })); return; }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > maxBytes) { res.destroy(); finish(reject, Object.assign(new Error('link: too big'), { why: 'size' })); return; }
        chunks.push(c);
      });
      res.on('end', () => finish(resolve, { status, body: Buffer.concat(chunks) }));
      res.on('error', (err) => finish(reject, Object.assign(err, { why: 'link_down' })));
    });
    const timer = setTimeout(() => { req.destroy(); finish(reject, Object.assign(new Error('link: out of time'), { why: 'link_down' })); }, left);
    req.on('error', (err) => finish(reject, Object.assign(err, { why: err.why || 'link_down' })));
    req.end();
  });
}

// A link's file → { ok: true, bytes, url (where it ended up) } or { ok: false, why: 'link' (not a link we read) | 'link_down'
// (it didn't answer, or not with a file) | 'size' (bigger than maxBytes) }
export async function fetchLink(raw, { maxBytes, timeoutMs = LINK.TIMEOUT_MS, lookup = dns.promises.lookup, request = https.request } = {}) {
  let at = linkUrl(raw);
  if (!at.ok) return at;
  const deadline = Date.now() + timeoutMs;
  for (let hop = 0; hop <= LINK.HOPS; hop++) {
    const addr = await publicAddress(at.host, { lookup });
    if (!addr) return { ok: false, why: hop ? 'link_down' : 'link' };
    let r;
    try { r = await getOnce(at.url, at.host, addr, { maxBytes, deadline, request }); } catch (err) {
      return { ok: false, why: err.why === 'size' ? 'size' : 'link_down' };
    }
    if (r.body) return r.body.length ? { ok: true, bytes: r.body, url: at.url.href } : { ok: false, why: 'link_down' };
    if (!r.location) return { ok: false, why: 'link_down' };
    let next;
    try { next = new URL(r.location, at.url).href; } catch { return { ok: false, why: 'link_down' }; }
    at = linkUrl(next);
    if (!at.ok) return { ok: false, why: 'link_down' };
  }
  return { ok: false, why: 'link_down' };
}
