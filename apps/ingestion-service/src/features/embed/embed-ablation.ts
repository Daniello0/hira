import type { VacancySource } from '@hira/contracts';
import { ENV } from '../../common/constants/app.constants';
import type { SqlClient } from '../store/sql-client';
import {
  MINILM_WIDTH,
  requestEmbeddings,
  vectorLiteral,
  type EmbedPost,
} from './embed-client';
import { EMBED_CLAIM_LIMIT } from './pending-kind';

export interface AblationEmbedCounts {
  updated: number;
  failed: number;
  errors: Array<{ message: string }>;
}

interface PendingRow {
  id: string;
  text: string;
}

/** Fills sparse BGE-M3 weights and, when `TEI_MINILM_URL` is set, the 384-d baseline column. */
export async function embedAblationVectors(
  client: SqlClient,
  source: VacancySource,
  env: NodeJS.ProcessEnv,
  post: EmbedPost,
): Promise<AblationEmbedCounts> {
  const sparseUrl = env[ENV.teiSparseUrl]?.trim() ?? '';
  const sparse =
    sparseUrl.length === 0 ? none() : await fillSparse(client, source, sparseUrl, post);
  const minilmUrl = env[ENV.teiMinilmUrl]?.trim() ?? '';
  const minilm = minilmUrl.length === 0 ? none() : await fillMinilm(client, source, minilmUrl, post);
  return mergeCounts(sparse, minilm);
}

async function fillSparse(
  client: SqlClient,
  source: VacancySource,
  baseUrl: string,
  post: EmbedPost,
): Promise<AblationEmbedCounts> {
  if (baseUrl.length === 0) return none();
  try {
    const rows = await pending(client, PENDING_SPARSE, source);
    const vectors = await requestSparse(post, baseUrl, rows.map((row) => row.text));
    await writeSparse(client, rows, vectors);
    return { updated: rows.length, failed: 0, errors: [] };
  } catch (error) {
    return failed(error);
  }
}

async function fillMinilm(
  client: SqlClient,
  source: VacancySource,
  baseUrl: string,
  post: EmbedPost,
): Promise<AblationEmbedCounts> {
  try {
    const rows = await pending(client, PENDING_MINILM, source);
    const vectors = await requestEmbeddings(post, baseUrl, rows.map((row) => row.text), MINILM_WIDTH);
    await writeMinilm(client, rows, vectors);
    return { updated: rows.length, failed: 0, errors: [] };
  } catch (error) {
    return failed(error);
  }
}

async function pending(client: SqlClient, sql: string, source: VacancySource): Promise<PendingRow[]> {
  const result = await client.query(sql, [source, EMBED_CLAIM_LIMIT]);
  return result.rows.map((row) => ({
    id: String(row.id),
    text: `${String(row.title)}\n${String(row.description ?? '')}`,
  }));
}

async function requestSparse(
  post: EmbedPost,
  baseUrl: string,
  inputs: readonly string[],
): Promise<Array<{ indices: number[]; values: number[] }>> {
  if (inputs.length === 0) return [];
  const body = await post.post(`${baseUrl.replace(/\/$/, '')}/embed_sparse`, {
    inputs: [...inputs],
    truncate: true,
  });
  if (!Array.isArray(body) || body.length !== inputs.length) throw new Error('sparse response is not a batch');
  return body.map(readSparse);
}

function readSparse(row: unknown): { indices: number[]; values: number[] } {
  if (!Array.isArray(row)) throw new Error('sparse response is not a batch');
  const indices: number[] = [];
  const values: number[] = [];
  for (const item of row) {
    if (!isWeight(item)) throw new Error('sparse response is not a batch');
    indices.push(item.index);
    values.push(item.value);
  }
  return { indices, values };
}

async function writeSparse(
  client: SqlClient,
  rows: readonly PendingRow[],
  vectors: ReadonlyArray<{ indices: number[]; values: number[] }>,
): Promise<void> {
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const vector = vectors[index];
    if (row === undefined || vector === undefined) continue;
    await client.query('UPDATE vacancies SET sparse_embedding = $2::jsonb WHERE id = $1', [
      row.id,
      JSON.stringify(vector),
    ]);
  }
}

async function writeMinilm(
  client: SqlClient,
  rows: readonly PendingRow[],
  vectors: readonly (readonly number[])[],
): Promise<void> {
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const vector = vectors[index];
    if (row === undefined || vector === undefined) continue;
    await client.query('UPDATE vacancies SET embedding_minilm = $2::vector WHERE id = $1', [
      row.id,
      vectorLiteral(vector, MINILM_WIDTH),
    ]);
  }
}

function mergeCounts(left: AblationEmbedCounts, right: AblationEmbedCounts): AblationEmbedCounts {
  return {
    updated: left.updated + right.updated,
    failed: left.failed + right.failed,
    errors: [...left.errors, ...right.errors],
  };
}

function none(): AblationEmbedCounts {
  return { updated: 0, failed: 0, errors: [] };
}

function failed(error: unknown): AblationEmbedCounts {
  const message = error instanceof Error ? error.message : String(error);
  return { updated: 0, failed: 1, errors: [{ message }] };
}

function isWeight(item: unknown): item is { index: number; value: number } {
  if (item === null || typeof item !== 'object') return false;
  const record = item as { index?: unknown; value?: unknown };
  return Number.isInteger(record.index) && typeof record.value === 'number';
}

const PENDING_SPARSE = `SELECT id::text AS id, title, description
  FROM vacancies
  WHERE source = $1 AND status = 'ACTIVE' AND embedding IS NOT NULL AND sparse_embedding IS NULL
  ORDER BY id
  LIMIT $2`;

const PENDING_MINILM = `SELECT id::text AS id, title, description
  FROM vacancies
  WHERE source = $1 AND status = 'ACTIVE' AND embedding_minilm IS NULL
  ORDER BY id
  LIMIT $2`;
