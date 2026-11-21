import { bootstrapMean, type Interval } from '../metrics/bootstrap-interval';
import { scoreRanking, type RankScores } from '../metrics/rank-metrics';

export interface Judgment {
  queryId: string;
  vacancyId: string;
  grade: number;
}

export interface RankedQuery {
  queryId: string;
  category: string;
  vacancyIds: string[];
  latencyMs?: number;
  error?: string;
}

export interface ScoredRun {
  judged: number;
  unlabeled: number;
  mean: RankScores | null;
  ndcgAt10Interval: Interval | null;
}

const EMPTY: RankScores = {
  ndcgAt10: 0,
  ndcgAt5: 0,
  mrr: 0,
  recallAt50: 0,
  precisionAt5: 0,
  hitAt1: 0,
  hitAt5: 0,
};

/** Means over queries that have at least one judgment. Unlabeled queries are counted and skipped. */
export function scoreRun(ranked: readonly RankedQuery[], judgments: readonly Judgment[]): ScoredRun {
  const byQuery = groupJudgments(judgments);
  const scored = ranked.flatMap((query) => {
    const grades = byQuery.get(query.queryId);
    if (grades === undefined || grades.size === 0) return [];
    return [scoreRanking(query.vacancyIds, grades)];
  });
  return {
    judged: scored.length,
    unlabeled: ranked.length - scored.length,
    mean: scored.length === 0 ? null : average(scored),
    ndcgAt10Interval: scored.length === 0 ? null : bootstrapMean(scored.map((row) => row.ndcgAt10)),
  };
}

function groupJudgments(judgments: readonly Judgment[]): Map<string, Map<string, number>> {
  const grouped = new Map<string, Map<string, number>>();
  for (const judgment of judgments) {
    const grades = grouped.get(judgment.queryId) ?? new Map<string, number>();
    grades.set(judgment.vacancyId, judgment.grade);
    grouped.set(judgment.queryId, grades);
  }
  return grouped;
}

function average(rows: readonly RankScores[]): RankScores {
  const totals = { ...EMPTY };
  for (const row of rows) add(totals, row);
  const count = rows.length;
  return {
    ndcgAt10: totals.ndcgAt10 / count,
    ndcgAt5: totals.ndcgAt5 / count,
    mrr: totals.mrr / count,
    recallAt50: totals.recallAt50 / count,
    precisionAt5: totals.precisionAt5 / count,
    hitAt1: totals.hitAt1 / count,
    hitAt5: totals.hitAt5 / count,
  };
}

function add(totals: RankScores, row: RankScores): void {
  totals.ndcgAt10 += row.ndcgAt10;
  totals.ndcgAt5 += row.ndcgAt5;
  totals.mrr += row.mrr;
  totals.recallAt50 += row.recallAt50;
  totals.precisionAt5 += row.precisionAt5;
  totals.hitAt1 += row.hitAt1;
  totals.hitAt5 += row.hitAt5;
}
