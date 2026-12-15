/** Picks up to `target` unique (queryId, vacancyId) pairs, round-robin across queries. */
export function selectJudgmentPairs(
  pools: ReadonlyMap<string, readonly string[]>,
  target: number,
): Array<{ queryId: string; vacancyId: string }> {
  const queryIds = [...pools.keys()].sort();
  const seen = new Set<string>();
  const out: Array<{ queryId: string; vacancyId: string }> = [];
  for (let round = 0; round < 50 && out.length < target; round += 1) {
    let added = false;
    for (const queryId of queryIds) {
      if (out.length >= target) break;
      const vacancyId = pools.get(queryId)?.[round];
      if (vacancyId === undefined) continue;
      const key = `${queryId}\t${vacancyId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ queryId, vacancyId });
      added = true;
    }
    if (!added) break;
  }
  return out;
}