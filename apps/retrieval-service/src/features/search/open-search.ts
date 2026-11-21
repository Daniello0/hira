import { DenseEncoder } from '@hira/contracts';
import type { Pool } from 'pg';
import { ENV } from '../../common/constants/app.constants';
import { EmbedQueryError, embedQuery, embedTexts, type EmbedPost } from '../dense/embed-query';
import { searchMiniLm } from '../dense/minilm-search';
import { searchDense } from '../dense/hnsw-search';
import { parseSparseBatch } from '../lexical/sparse-vector';
import { searchSparse } from '../lexical/sparse-search';
import { explainVacancies } from '../explain/explain-skills';
import { coverageFor, searchGraph } from '../graph/graph-search';
import { loadKnownIds, loadLinkHits, resolveQuerySkills } from '../graph/load-link-hits';
import { searchBm25 } from '../lexical/bm25-search';
import { loadPersonalContext } from '../personalize/load-profile';
import { rerankTexts, type RerankPost } from '../rerank/rerank-client';
import { loadVacancies } from './load-vacancy';
import { EMBEDDING_WIDTH, MINILM_WIDTH, RERANK_PASSAGE_CHARS, RERANK_REST_MS } from './search.constants';
import type { BranchSearch, DenseMode } from './run-branches';
import type { SearchPorts } from './run-search';
import { withClient } from './with-client';

/** Read-only search bound to Postgres, the encoder, and the reranker. */
export function openSearch(pool: Pool, env: NodeJS.ProcessEnv): SearchPorts {
  const embedUrl = env[ENV.teiEmbedUrl]?.trim() ?? '';
  const minilmUrl = env[ENV.teiMinilmUrl]?.trim() ?? '';
  const rerankUrl = env[ENV.teiRerankUrl]?.trim() ?? '';
  return { ...branchPorts(pool, embedUrl, minilmUrl), ...cardPorts(pool, rerankUrl) };
}

function branchPorts(pool: Pool, embedUrl: string, minilmUrl: string): BranchSearch {
  return {
    searchBm25: (query, filters) =>
      withClient(pool, (russian) =>
        withClient(pool, (english) => searchBm25(russian, query, filters, english)),
      ),
    searchDense: (vector, filters, mode) =>
      withClient(pool, (client) => denseOf(client, vector, filters, mode)),
    embedQuery: (text, encoder) => embedFor(embedUrl, minilmUrl, text, encoder),
    embedSparse: (text) => embedSparseLive(embedUrl, text),
    searchSparse: (vector, filters) =>
      withClient(pool, (client) => searchSparse(client, vector, filters)),
    resolveSkills: (mentions) =>
      withClient(pool, (client) => resolveLive(client, embedUrl, mentions)),
    searchGraph: (ids, filters) => withClient(pool, (client) => searchGraph(client, ids, filters)),
  };
}

function denseOf(
  client: Parameters<typeof searchDense>[0],
  vector: readonly number[],
  filters: Parameters<typeof searchDense>[2],
  mode: DenseMode | undefined,
): Promise<Awaited<ReturnType<typeof searchDense>>> {
  if (mode?.encoder === DenseEncoder.MiniLm) {
    return searchMiniLm(client, vector, filters, mode.query, mode.domainBoost);
  }
  return searchDense(client, vector, filters);
}

function embedFor(
  embedUrl: string,
  minilmUrl: string,
  text: string,
  encoder: DenseEncoder = DenseEncoder.BgeM3,
): Promise<number[]> {
  if (encoder === DenseEncoder.MiniLm) return embedLive(minilmUrl, text, MINILM_WIDTH);
  return embedLive(embedUrl, text, EMBEDDING_WIDTH);
}

function cardPorts(pool: Pool, rerankUrl: string): Omit<SearchPorts, keyof BranchSearch> {
  return {
    loadVacancies: (ids) => withClient(pool, (client) => loadVacancies(client, ids)),
    coverageFor: (skillIds, vacancyIds) =>
      withClient(pool, (client) => coverageFor(client, skillIds, vacancyIds)),
    explainVacancies: (query) => withClient(pool, (client) => explainVacancies(client, query)),
    personalContext: (userId, vacancyIds) =>
      withClient(pool, (client) => loadPersonalContext(client, userId, vacancyIds)),
    rerank: (query, documents) => rerankLive(rerankUrl, query, documents),
  };
}

async function resolveLive(
  client: Parameters<typeof loadKnownIds>[0],
  embedUrl: string,
  mentions: Parameters<typeof resolveQuerySkills>[0],
): Promise<Awaited<ReturnType<typeof resolveQuerySkills>>> {
  return resolveQuerySkills(mentions, {
    knownIds: (ids) => loadKnownIds(client, ids),
    hits: (surface, vector) => loadLinkHits(client, surface, vector),
    embed: (texts) => embedLiveTexts(embedUrl, texts),
  });
}

async function embedLive(baseUrl: string, text: string, width: number): Promise<number[]> {
  if (baseUrl.length === 0) throw new EmbedQueryError('TEI_EMBED_URL is not set');
  return embedQuery(livePost(), baseUrl, text, width);
}

async function embedSparseLive(baseUrl: string, text: string) {
  if (baseUrl.length === 0) throw new EmbedQueryError('TEI_EMBED_URL is not set');
  const body = await livePost().post(`${baseUrl.replace(/\/$/, '')}/embed_sparse`, {
    inputs: [text],
    truncate: true,
  });
  const row = parseSparseBatch(body, 1)[0];
  if (row === undefined) throw new EmbedQueryError('sparse response is not a batch');
  return row;
}

async function embedLiveTexts(baseUrl: string, texts: readonly string[]): Promise<number[][]> {
  if (baseUrl.length === 0) throw new EmbedQueryError('TEI_EMBED_URL is not set');
  return embedTexts(livePost(), baseUrl, texts);
}

/** Until this moment a failed reranker rests and searches keep the fused order at once. */
let rerankRestsUntil = 0;

async function rerankLive(
  baseUrl: string,
  query: string,
  documents: readonly string[],
): Promise<number[]> {
  if (baseUrl.length === 0) throw new Error('TEI_RERANK_URL is not set');
  if (Date.now() < rerankRestsUntil) throw new Error('the reranker rests after a failure');
  try {
    return await rerankTexts(liveRerankPost(), baseUrl, query, documents.map((text) => text.slice(0, RERANK_PASSAGE_CHARS)));
  } catch (error) {
    rerankRestsUntil = Date.now() + RERANK_REST_MS;
    throw error;
  }
}

function livePost(): EmbedPost {
  return { post: (url, body) => postJson(url, body) };
}

function liveRerankPost(): RerankPost {
  return { post: (url, body, timeoutMs) => postJson(url, body, timeoutMs) };
}

async function postJson(url: string, body: unknown, timeoutMs?: number): Promise<unknown> {
  const controller = new AbortController();
  const timer =
    timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`request failed with status ${response.status}`);
    return response.json() as Promise<unknown>;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
