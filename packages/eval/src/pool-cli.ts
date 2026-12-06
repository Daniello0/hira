import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { RetrievalRequest, RetrievalResponse } from '@hira/contracts';
import { BENCHMARK_ABLATIONS } from './features/benchmark/ablation-config';
import { loadQueries, type BenchmarkQuery } from './features/benchmark/load-benchmark';
import { intentForQuery, resolveEvalIntents } from './features/benchmark/resolve-eval-intent';
import { selectJudgmentPairs } from './features/benchmark/select-judgment-pairs';

const ROOT = path.resolve(__dirname, '../../..');
const POOL_TOP_K = 8;
const TARGET_PAIRS = 100;

/**
 * Builds `benchmark/qrels-pool.json`: union of top-8 hits per ablation, then 100 pairs for manual grading.
 * Does not call the LLM. Requires retrieval-service and `INTERNAL_API_TOKEN`.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
  const intentCtx = resolveEvalIntents(
    queries.map((query) => query.id),
    args,
  );
  const baseUrl = process.env.RETRIEVAL_URL?.trim() || 'http://127.0.0.1:4001';
  const token = process.env.INTERNAL_API_TOKEN?.trim() ?? '';
  if (token.length === 0) throw new Error('Set INTERNAL_API_TOKEN. The script does not read .env.');
  const pools = new Map<string, string[]>();
  const queryText = new Map(queries.map((query) => [query.id, query.text]));
  for (const query of queries) pools.set(query.id, await poolForQuery(query, baseUrl, token, intentCtx));
  const pairs = selectJudgmentPairs(pools, TARGET_PAIRS);
  const outPath = path.join(ROOT, 'benchmark/qrels-pool.json');
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    `${JSON.stringify(
      {
        version: 1,
        targetJudgments: TARGET_PAIRS,
        poolTopK: POOL_TOP_K,
        note: 'Label grades in benchmark/qrels.json; see benchmark/LABELING.md. Pool uses BENCHMARK_ABLATIONS (ADR-064: no sparse 1b/1c).',
        pairs: pairs.map((pair, index) => ({
          order: index + 1,
          queryId: pair.queryId,
          vacancyId: pair.vacancyId,
          queryText: queryText.get(pair.queryId) ?? '',
        })),
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`wrote ${pairs.length} pairs to ${outPath}\n`);
}

async function poolForQuery(
  query: BenchmarkQuery,
  baseUrl: string,
  token: string,
  intentCtx: ReturnType<typeof resolveEvalIntents>,
): Promise<string[]> {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const config of BENCHMARK_ABLATIONS) {
    if (config.options.rerank === true) continue;
    const ids = await searchTop(query, config.options, baseUrl, token, intentCtx);
    for (const id of ids.slice(0, POOL_TOP_K)) {
      if (seen.has(id)) continue;
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
}

async function searchTop(
  query: BenchmarkQuery,
  options: RetrievalRequest['options'],
  baseUrl: string,
  token: string,
  intentCtx: ReturnType<typeof resolveEvalIntents>,
): Promise<string[]> {
  const body: RetrievalRequest = {
    intent: intentForQuery(intentCtx, query.id, query.text),
    limit: POOL_TOP_K,
    options,
  };
  const response = await postSearch(baseUrl, token, body);
  return response.results.map((row) => row.vacancy.id);
}

async function postSearch(baseUrl: string, token: string, body: RetrievalRequest): Promise<RetrievalResponse> {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/internal/v1/search`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Internal-Token': token },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`retrieval ${response.status} for pool`);
  return (await response.json()) as RetrievalResponse;
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});