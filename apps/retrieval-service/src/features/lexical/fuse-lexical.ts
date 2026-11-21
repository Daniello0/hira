import type { BranchHit } from '../search/branch-hit';
import { BRANCH_LIMIT, RRF_K } from '../search/search.constants';

/** One lexical ranking from BM25 and sparse BGE-M3. Reciprocal rank, higher first. */
export function fuseLexical(left: readonly BranchHit[], right: readonly BranchHit[]): BranchHit[] {
  const scores = new Map<string, number>();
  addRanks(scores, left);
  addRanks(scores, right);
  return [...scores.entries()]
    .sort(byScoreThenId)
    .slice(0, BRANCH_LIMIT)
    .map(([vacancyId, score], index) => ({ vacancyId, rank: index + 1, score }));
}

function addRanks(scores: Map<string, number>, hits: readonly BranchHit[]): void {
  for (const hit of hits) {
    scores.set(hit.vacancyId, (scores.get(hit.vacancyId) ?? 0) + 1 / (RRF_K + hit.rank));
  }
}

function byScoreThenId(left: [string, number], right: [string, number]): number {
  return right[1] - left[1] || left[0].localeCompare(right[0]);
}
