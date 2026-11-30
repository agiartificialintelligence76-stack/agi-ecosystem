// AGI Studio, the video studio (2026-11-29): one wallet's own page (vid-me): its credits (a holder's free ones for this month
// given first: Crush 100, Soulmate 400, "a thank-you for holding, not an investment"), its newest videos, whether it may make
// videos (while AGI Studio is private: the owner's list), whether it's the owner, on the team or banned.
import { rpc } from './limits.js';
import { creditsOf, grantFree } from './credits.js';
import { jobView } from './vid-jobs.js';

export async function me(cfg, { wallet, level, code, now = Date.now() }) {
  const { canUse, whoIs } = await import('./inf-team.js');
  const free = level >= 2 ? await grantFree(cfg, code, level).catch((err) => { console.warn(`[videos] free credits: ${err.message}`); return null; }) : null;
  const [credits, list, allowed, t] = await Promise.all([
    creditsOf(cfg, code), rpc(cfg, 'vid_mine', { p_wallet: code, p_limit: 40, p_before: null }, 'videos'), canUse(cfg, wallet, { now }),
    whoIs(cfg, wallet, { now }).catch(() => null),
  ]);
  return {
    credits, free, allowed, owner: t?.role === 'owner', team: t?.role || null, banned: t?.banned === true,
    jobs: (Array.isArray(list) ? list : []).map(jobView), now,
  };
}
