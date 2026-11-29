import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { IntentType, QueryComplexity, type RetrievalRequest, type RetrievalResponse, type SearchIntent } from '@hira/contracts';
import {
  BENCHMARK_ABLATIONS,
  EVAL_LIMIT,
  ablationById,
  isBenchmarkAblation,
  type AblationConfig,
} from './features/benchmark/ablation-config';
import { loadJudgments, loadQueries, type BenchmarkQuery } from './features/benchmark/load-benchmark';
import { scoreRun, type RankedQuery } from './features/benchmark/score-run';

const ROOT = path.resolve(__dirname, '../../..');

/**
 * Runs one ablation, or all of them, against retrieval-service and writes JSON plus a Markdown table.
 * Judgments stay empty until the author labels `benchmark/qrels.json`. This command does not call the LLM.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const configId = readFlag(args, '--config');
  const configs = configId === undefined ? [...BENCHMARK_ABLATIONS] : selected(configId);
  const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
  const judgments = loadJudgments(path.join(ROOT, 'benchmark/qrels.json'));
  const baseUrl = process.env.RETRIEVAL_URL?.trim() || 'http://127.0.0.1:4001';
  const token = process.env.INTERNAL_API_TOKEN?.trim() ?? '';
  if (token.length === 0) throw new Error('Set INTERNAL_API_TOKEN. The script does not read .env.');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const directory = path.join(ROOT, 'benchmark/results');
  mkdirSync(directory, { recursive: true });
  for (const config of configs) {
    const ranked = await runConfig(config, queries, baseUrl, token);
    const scored = scoreRun(ranked, judgments);
    const payload = { configId: config.id, intentSource: 'standalone', ranked, scored };
    const jsonPath = path.join(directory, `${stamp}-${config.id}.json`);
    writeFileSync(jsonPath, `${JSON.stringify(payload, null, 2)}\n`);
    writeFileSync(jsonPath.replace(/\.json$/, '.md'), render(config, scored, ranked));
    process.stdout.write(`${config.id}\t${jsonPath}\n`);
  }
}

function selected(id: string): AblationConfig[] {
  if (!isBenchmarkAblation(id)) throw new Error(`ablation ${id} is excluded from benchmark (ADR-064)`);
  const config = ablationById(id);
  if (config === undefined) throw new Error(`unknown ablation ${id}`);
  return [config];
}

async function runConfig(
  config: AblationConfig,
  queries: readonly BenchmarkQuery[],
  baseUrl: string,
  token: string,
): Promise<RankedQuery[]> {
  const ranked: RankedQuery[] = [];
  for (const query of queries) ranked.push(await oneQuery(config, query, baseUrl, token));
  return ranked;
}

async function oneQuery(
  config: AblationConfig,
  query: BenchmarkQuery,
  baseUrl: string,
  token: string,
): Promise<RankedQuery> {
  const started = Date.now();
  try {
    const response = await postSearch(baseUrl, token, bodyOf(query, config));
    return {
      queryId: query.id,
      category: query.category,
      vacancyIds: response.results.map((result) => result.vacancy.id),
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    return {
      queryId: query.id,
      category: query.category,
      vacancyIds: [],
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function bodyOf(query: BenchmarkQuery, config: AblationConfig): RetrievalRequest {
  return { intent: standaloneIntent(query.text), limit: EVAL_LIMIT, options: config.options };
}

function standaloneIntent(text: string): SearchIntent {
  return {
    rewrittenQuery: text,
    role: null,
    skills: [],
    seniority: null,
    hardConstraints: {},
    softConstraints: {},
    complexity: QueryComplexity.Simple,
    intentType: IntentType.Search,
  };
}

async function postSearch(baseUrl: string, token: string, body: RetrievalRequest): Promise<RetrievalResponse> {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/internal/v1/search`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Internal-Token': token },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`retrieval ${response.status}`);
  return (await response.json()) as RetrievalResponse;
}

function render(
  config: AblationConfig,
  scored: ReturnType<typeof scoreRun>,
  ranked: readonly RankedQuery[],
): string {
  const failures = ranked.filter((row) => row.error !== undefined).length;
  const mean = scored.mean;
  const line = mean === null
    ? 'No judgments in benchmark/qrels.json, so quality metrics are empty.'
    : `nDCG@10 ${mean.ndcgAt10.toFixed(3)} (queries ${scored.judged}, unlabeled ${scored.unlabeled})`;
  return `# ${config.id} ${config.label}\n\n${line}\n\nFailed queries: ${failures}. Intent source: standalone, no LLM.\n`;
}

function readFlag(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
