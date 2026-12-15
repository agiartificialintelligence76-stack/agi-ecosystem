// Compare like-for-like runs only. Exclude narrative results and games with
// custom bests. Bound both the number of modes and the samples per mode.
export function addResult(history, options) {
  const { bestKey = 'best', score, lower = false, best } = options;
  if (best !== undefined || !Number.isFinite(score) || score < 0) return null;
  const key = (lower ? 'low:' : 'high:') + bestKey;
  const rows = Array.isArray(history) ? history.filter(row =>
    typeof row?.key === 'string' && Array.isArray(row.scores) &&
    row.scores.every(v => Number.isFinite(v) && v >= 0)) : [];
  const past = rows.find(row => row.key === key)?.scores || [];
  const scores = [...past.slice(-4), score];
  const next = [{ key, scores }, ...rows.filter(row => row.key !== key).slice(0, 7)];
  const last = past.at(-1);
  const change = last == null ? null : (lower ? last - score : score - last);
  return { next, scores, last, change };
}
