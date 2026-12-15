/** Graded relevance for one query. Missing ids are treated as grade 0. */
export type GradeMap = ReadonlyMap<string, number>;

export interface RankScores {
  ndcgAt10: number;
  ndcgAt5: number;
  mrr: number;
  recallAt50: number;
  precisionAt5: number;
  hitAt1: number;
  hitAt5: number;
}

/** nDCG, MRR, recall, precision, and hit for one ranked list. */
export function scoreRanking(rankedIds: readonly string[], grades: GradeMap): RankScores {
  return {
    ndcgAt10: ndcgAt(rankedIds, grades, 10),
    ndcgAt5: ndcgAt(rankedIds, grades, 5),
    mrr: reciprocalRank(rankedIds, grades),
    recallAt50: recallAt(rankedIds, grades, 50),
    precisionAt5: precisionAt(rankedIds, grades, 5),
    hitAt1: hitAt(rankedIds, grades, 1),
    hitAt5: hitAt(rankedIds, grades, 5),
  };
}

/** Discounted cumulative gain against the ideal order of the judged grades. */
export function ndcgAt(rankedIds: readonly string[], grades: GradeMap, k: number): number {
  const gained = rankedIds.slice(0, k).map((id) => grades.get(id) ?? 0);
  const ideal = [...grades.values()].filter((grade) => grade > 0).sort((left, right) => right - left);
  const idealGain = gain(ideal.slice(0, k));
  if (idealGain === 0) return 0;
  return gain(gained) / idealGain;
}

function gain(grades: readonly number[]): number {
  return grades.reduce((sum, grade, index) => sum + (2 ** grade - 1) / Math.log2(index + 2), 0);
}

function reciprocalRank(rankedIds: readonly string[], grades: GradeMap): number {
  const index = rankedIds.findIndex((id) => (grades.get(id) ?? 0) > 0);
  if (index < 0) return 0;
  return 1 / (index + 1);
}

function recallAt(rankedIds: readonly string[], grades: GradeMap, k: number): number {
  const relevant = [...grades.values()].filter((grade) => grade > 0).length;
  if (relevant === 0) return 0;
  const found = rankedIds.slice(0, k).filter((id) => (grades.get(id) ?? 0) > 0).length;
  return found / relevant;
}

function precisionAt(rankedIds: readonly string[], grades: GradeMap, k: number): number {
  const window = rankedIds.slice(0, k);
  if (window.length === 0) return 0;
  const found = window.filter((id) => (grades.get(id) ?? 0) > 0).length;
  return found / k;
}

function hitAt(rankedIds: readonly string[], grades: GradeMap, k: number): number {
  return rankedIds.slice(0, k).some((id) => (grades.get(id) ?? 0) > 0) ? 1 : 0;
}
