import { readFileSync } from 'node:fs';
import { QueryCategory } from '../../common/enums/query-category.enum';

export interface BenchmarkQuery {
  id: string;
  text: string;
  category: QueryCategory;
  from2026: boolean;
}

const EXPECTED = {
  [QueryCategory.Factual]: 8,
  [QueryCategory.Synonym]: 6,
  [QueryCategory.MultiFactor]: 6,
  [QueryCategory.Descriptive]: 5,
  [QueryCategory.Career]: 5,
} as const;

/** Reads `benchmark/queries.json` and refuses a set that is not the Wiki/08 mix. */
export function loadQueries(filePath: string): BenchmarkQuery[] {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed) || !Array.isArray(parsed.queries)) throw new Error('queries file has no queries');
  const queries = parsed.queries.map(readQuery);
  assertMix(queries);
  return queries;
}

export function loadJudgments(filePath: string): Array<{ queryId: string; vacancyId: string; grade: number }> {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed) || !Array.isArray(parsed.judgments)) return [];
  return parsed.judgments.filter(isJudgment);
}

function readQuery(value: unknown): BenchmarkQuery {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.text !== 'string') {
    throw new Error('a query is missing id or text');
  }
  if (!isCategory(value.category) || typeof value.from2026 !== 'boolean') {
    throw new Error(`query ${value.id} has a bad category`);
  }
  return { id: value.id, text: value.text, category: value.category, from2026: value.from2026 };
}

function assertMix(queries: readonly BenchmarkQuery[]): void {
  if (queries.length !== 30) throw new Error(`expected 30 queries, found ${queries.length}`);
  const from2026 = queries.filter((query) => query.from2026).length;
  if (from2026 !== 16) throw new Error(`expected 16 queries from 2026, found ${from2026}`);
  for (const category of Object.values(QueryCategory)) {
    const count = queries.filter((query) => query.category === category).length;
    if (count !== EXPECTED[category]) throw new Error(`${category} expected ${EXPECTED[category]}, found ${count}`);
  }
}

function isCategory(value: unknown): value is QueryCategory {
  return Object.values(QueryCategory).includes(value as QueryCategory);
}

function isJudgment(value: unknown): value is { queryId: string; vacancyId: string; grade: number } {
  if (!isRecord(value)) return false;
  return typeof value.queryId === 'string' && typeof value.vacancyId === 'string' && typeof value.grade === 'number';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}
