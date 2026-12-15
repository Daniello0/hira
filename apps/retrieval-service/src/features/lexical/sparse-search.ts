import type { BranchHit } from '../search/branch-hit';
import { hardFilterSql, type SearchFilters } from '../search/hard-filters';
import { BRANCH_LIMIT } from '../search/search.constants';
import type { SqlClient } from '../search/sql-client';
import { dotSparse, type SparseVector } from './sparse-vector';

interface StoredSparse {
  vacancyId: string;
  vector: SparseVector;
}

/** Ranks vacancies by sparse dot product. Higher is better. An empty query vector ranks nothing. */
export async function searchSparse(
  client: SqlClient,
  query: SparseVector,
  filters: SearchFilters,
): Promise<BranchHit[]> {
  if (query.indices.length === 0) return [];
  const rows = await loadSparse(client, filters);
  return rankSparse(rows.map((row) => ({ vacancyId: row.vacancyId, score: dotSparse(query, row.vector) })));
}

async function loadSparse(client: SqlClient, filters: SearchFilters): Promise<StoredSparse[]> {
  const filter = hardFilterSql(filters, 1);
  const result = await client.query(sparseSql(filter.sql), filter.params);
  return result.rows.map(readStored).filter((row): row is StoredSparse => row !== null);
}

function sparseSql(filterSql: string): string {
  return `SELECT v.id::text AS "vacancyId", v.sparse_embedding AS sparse
    FROM vacancies v
    WHERE v.sparse_embedding IS NOT NULL AND ${filterSql}`;
}

function readStored(row: Record<string, unknown>): StoredSparse | null {
  const vector = readVector(row.sparse);
  if (vector === null) return null;
  return { vacancyId: String(row.vacancyId), vector };
}

function readVector(value: unknown): SparseVector | null {
  if (!isRecord(value) || !numberList(value.indices) || !numberList(value.values)) return null;
  if (value.indices.length !== value.values.length) return null;
  return { indices: value.indices, values: value.values };
}

function rankSparse(rows: Array<{ vacancyId: string; score: number }>): BranchHit[] {
  return rows
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score || left.vacancyId.localeCompare(right.vacancyId))
    .slice(0, BRANCH_LIMIT)
    .map((row, index) => ({ vacancyId: row.vacancyId, rank: index + 1, score: row.score }));
}

function numberList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'number');
}

function isRecord(value: unknown): value is { indices?: unknown; values?: unknown } {
  return value !== null && typeof value === 'object';
}
