import {
  DenseEncoder,
  LexicalMode,
  RetrievalBranch,
  type RetrievalOptions,
} from '@hira/contracts';

export interface AblationConfig {
  id: string;
  label: string;
  options: RetrievalOptions;
}

const DENSE = [RetrievalBranch.Dense];
const LEXICAL = [RetrievalBranch.Lexical];
const LEXICAL_DENSE = [RetrievalBranch.Lexical, RetrievalBranch.Dense];
const ALL = [RetrievalBranch.Lexical, RetrievalBranch.Dense, RetrievalBranch.Graph];

/** Rows from Wiki/08. Production search is row 7 without the explicit knobs. */
export const ABLATIONS: readonly AblationConfig[] = [
  row('0', '2026 baseline: MiniLM dense, domain boost, no rerank', {
    branches: DENSE,
    encoder: DenseEncoder.MiniLm,
    domainBoost: true,
    rerank: false,
    personalize: false,
  }),
  row('1a', 'BM25 only', { branches: LEXICAL, lexical: LexicalMode.Bm25, rerank: false, personalize: false }),
  row('1b', 'sparse BGE-M3 only', {
    branches: LEXICAL,
    lexical: LexicalMode.Sparse,
    rerank: false,
    personalize: false,
  }),
  row('1c', 'BM25 + sparse BGE-M3', {
    branches: LEXICAL,
    lexical: LexicalMode.Both,
    rerank: false,
    personalize: false,
  }),
  row('2', 'dense MiniLM only', {
    branches: DENSE,
    encoder: DenseEncoder.MiniLm,
    rerank: false,
    personalize: false,
  }),
  row('3', 'dense BGE-M3 only', {
    branches: DENSE,
    encoder: DenseEncoder.BgeM3,
    rerank: false,
    personalize: false,
  }),
  row('4', 'graph only', { branches: [RetrievalBranch.Graph], rerank: false, personalize: false }),
  row('5', 'lexical + dense, RRF', {
    branches: LEXICAL_DENSE,
    encoder: DenseEncoder.MiniLm,
    rerank: false,
    personalize: false,
  }),
  row('6', 'lexical + dense + graph, RRF', {
    branches: ALL,
    encoder: DenseEncoder.MiniLm,
    rerank: false,
    personalize: false,
  }),
  row('7', 'full pipeline with rerank', {
    branches: ALL,
    encoder: DenseEncoder.MiniLm,
    rerank: true,
    personalize: false,
  }),
  row('8', 'full pipeline with personalization', {
    branches: ALL,
    encoder: DenseEncoder.MiniLm,
    rerank: true,
    personalize: true,
  }),
];

/** Rows 1b/1c sparse off scope (ADR-064); row 3 needs BGE `tei` — cite historical run (ADR-070). */
export const EXCLUDED_ABLATION_IDS = new Set(['1b', '1c', '3']);

/** Ablation table and default `npm run eval` / `eval:pool` set. */
export const BENCHMARK_ABLATIONS: readonly AblationConfig[] = ABLATIONS.filter(
  (item) => !EXCLUDED_ABLATION_IDS.has(item.id),
);

/** Whether `npm run eval` and the qrels pool may use this row. */
export function isBenchmarkAblation(id: string): boolean {
  return !EXCLUDED_ABLATION_IDS.has(id);
}

/** How many vacancies a metric run asks for. Recall@50 needs the service maximum. */
export const EVAL_LIMIT = 50;

/** Pool depth per configuration before the author labels pairs. */
export const POOL_LIMIT = 8;

export function ablationById(id: string): AblationConfig | undefined {
  return ABLATIONS.find((item) => item.id === id);
}

function row(id: string, label: string, options: RetrievalOptions): AblationConfig {
  return { id, label, options };
}
