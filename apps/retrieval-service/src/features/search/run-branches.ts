import {
  DenseEncoder,
  IntentType,
  LexicalMode,
  QueryComplexity,
  RetrievalBranch,
  type RetrievalOptions,
  type SearchIntent,
  type SkillMention,
} from '@hira/contracts';
import { seedIds, type LinkedSkill } from '../graph/link-query-skill';
import { selectLexical } from '../lexical/select-lexical';
import type { SparseVector } from '../lexical/sparse-vector';
import type { BranchHit } from './branch-hit';
import type { SearchFilters } from './hard-filters';

/** Which dense index to read, and whether the 2026 domain boost applies. */
export interface DenseMode {
  encoder: DenseEncoder;
  domainBoost: boolean;
  query: string;
}

export interface BranchSearch {
  searchBm25(query: string, filters: SearchFilters): Promise<BranchHit[]>;
  embedQuery(text: string, encoder?: DenseEncoder): Promise<number[]>;
  searchDense(
    vector: readonly number[],
    filters: SearchFilters,
    mode?: DenseMode,
  ): Promise<BranchHit[]>;
  embedSparse?(text: string): Promise<SparseVector>;
  searchSparse?(vector: SparseVector, filters: SearchFilters): Promise<BranchHit[]>;
  resolveSkills(mentions: readonly SkillMention[]): Promise<LinkedSkill[]>;
  searchGraph(skillIds: readonly number[], filters: SearchFilters): Promise<BranchHit[]>;
}

export interface BranchRun {
  lexical: BranchHit[];
  dense: BranchHit[];
  graph: BranchHit[];
  linked: LinkedSkill[];
  timings: Record<RetrievalBranch, number>;
}

interface Timed<T> {
  value: T;
  ms: number;
}

/**
 * Runs the lexical, dense, and graph branches selected for this request.
 * `filters` defaults to the intent's hard constraints; relaxation passes soft terms on top.
 */
export async function runBranches(
  intent: SearchIntent,
  options: RetrievalOptions | undefined,
  search: BranchSearch,
  filters: SearchFilters = intent.hardConstraints,
): Promise<BranchRun> {
  if (intent.rewrittenQuery.trim().length === 0) return emptyRun();
  const selected = selectedBranches(options);
  const started = startTasks(intent, filters, selected, search, options);
  const [lexical, embedded, linked] = await Promise.all([
    started.lexical,
    started.embed,
    started.link,
  ]);
  const [dense, graph] = await Promise.all([
    finishDense(search, filters, selected.dense, embedded, denseMode(intent.rewrittenQuery, options)),
    finishGraph(search, filters, selected.graph, linked),
  ]);
  return assembled(lexical, embedded, dense, graph, linked, selected.graph);
}

function assembled(
  lexical: Timed<BranchHit[]>,
  embedded: Timed<number[] | null>,
  dense: Timed<BranchHit[]>,
  graph: Timed<BranchHit[]>,
  linked: Timed<LinkedSkill[]>,
  graphOn: boolean,
): BranchRun {
  return {
    lexical: lexical.value,
    dense: dense.value,
    graph: graph.value,
    linked: graphOn ? linked.value : [],
    timings: timingsOf(lexical.ms, embedded.ms + dense.ms, linked.ms + graph.ms),
  };
}

/** Minimal intent used by tests and by a request that only carries a query. */
export function emptyIntent(query: string): SearchIntent {
  return {
    rewrittenQuery: query,
    role: null,
    skills: [],
    seniority: null,
    hardConstraints: {},
    softConstraints: {},
    complexity: QueryComplexity.Simple,
    intentType: IntentType.Search,
  };
}

function startTasks(
  intent: SearchIntent,
  filters: SearchFilters,
  selected: BranchChoice,
  search: BranchSearch,
  options: RetrievalOptions | undefined,
) {
  const query = intent.rewrittenQuery;
  const encoder = options?.encoder ?? DenseEncoder.BgeM3;
  return {
    lexical: selected.lexical
      ? timed(() => lexicalHits(search, query, filters, options?.lexical ?? LexicalMode.Bm25))
      : idle<BranchHit[]>([]),
    // A dead BGE encoder only turns the dense branch off. A missing MiniLM index fails the ablation.
    embed: selected.dense
      ? timed(() => search.embedQuery(query, encoder).catch((error: unknown) => failedEmbed(encoder, error)))
      : idle<number[] | null>(null),
    link: selected.graph
      ? timed(() => search.resolveSkills(intent.skills))
      : idle<LinkedSkill[]>([]),
  };
}

function lexicalHits(
  search: BranchSearch,
  query: string,
  filters: SearchFilters,
  mode: LexicalMode,
): Promise<BranchHit[]> {
  return selectLexical(mode, {
    bm25: () => search.searchBm25(query, filters),
    sparse: () => sparseHits(search, query, filters),
  });
}

async function sparseHits(
  search: BranchSearch,
  query: string,
  filters: SearchFilters,
): Promise<BranchHit[]> {
  if (search.embedSparse === undefined || search.searchSparse === undefined) {
    throw new Error('sparse search is not configured');
  }
  return search.searchSparse(await search.embedSparse(query), filters);
}

function failedEmbed(encoder: DenseEncoder, error: unknown): null {
  if (encoder === DenseEncoder.MiniLm) throw error;
  return null;
}

async function finishDense(
  search: BranchSearch,
  filters: SearchFilters,
  enabled: boolean,
  embedded: Timed<number[] | null>,
  mode: DenseMode,
): Promise<Timed<BranchHit[]>> {
  if (!enabled || embedded.value === null) return { value: [], ms: 0 };
  return timed(() => search.searchDense(embedded.value as number[], filters, mode));
}

function denseMode(query: string, options: RetrievalOptions | undefined): DenseMode {
  return {
    encoder: options?.encoder ?? DenseEncoder.BgeM3,
    domainBoost: options?.domainBoost === true,
    query,
  };
}

async function finishGraph(
  search: BranchSearch,
  filters: SearchFilters,
  enabled: boolean,
  linked: Timed<LinkedSkill[]>,
): Promise<Timed<BranchHit[]>> {
  if (!enabled) return { value: [], ms: 0 };
  return timed(() => search.searchGraph(seedIds(linked.value), filters));
}

function selectedBranches(options: RetrievalOptions | undefined): BranchChoice {
  const list = options?.branches;
  if (list === undefined) return { lexical: true, dense: true, graph: true };
  return {
    lexical: list.includes(RetrievalBranch.Lexical),
    dense: list.includes(RetrievalBranch.Dense),
    graph: list.includes(RetrievalBranch.Graph),
  };
}

function timingsOf(lexical: number, dense: number, graph: number): Record<RetrievalBranch, number> {
  return {
    [RetrievalBranch.Lexical]: lexical,
    [RetrievalBranch.Dense]: dense,
    [RetrievalBranch.Graph]: graph,
  };
}

function emptyRun(): BranchRun {
  return { lexical: [], dense: [], graph: [], linked: [], timings: timingsOf(0, 0, 0) };
}

async function timed<T>(run: () => Promise<T>): Promise<Timed<T>> {
  const started = Date.now();
  const value = await run();
  return { value, ms: Date.now() - started };
}

function idle<T>(value: T): Promise<Timed<T>> {
  return Promise.resolve({ value, ms: 0 });
}

interface BranchChoice {
  lexical: boolean;
  dense: boolean;
  graph: boolean;
}
