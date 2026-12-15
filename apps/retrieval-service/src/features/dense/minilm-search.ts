import type { BranchHit } from '../search/branch-hit';
import { hardFilterSql, type SearchFilters } from '../search/hard-filters';
import { BRANCH_LIMIT, MINILM_WIDTH } from '../search/search.constants';
import type { SqlClient } from '../search/sql-client';
import { vectorLiteral } from './embed-query';
import { domainBoost } from './domain-boost';

interface MiniLmRow {
  vacancyId: string;
  distance: number;
  text: string;
}

/** Cosine search on the 384-d column. Domain boost, when asked, subtracts from the distance. */
export async function searchMiniLm(
  client: SqlClient,
  vector: readonly number[],
  filters: SearchFilters,
  query: string,
  boost: boolean,
): Promise<BranchHit[]> {
  if (vector.length !== MINILM_WIDTH) throw new Error(`MiniLM width must be ${MINILM_WIDTH}`);
  const rows = await readRows(client, vectorLiteral(vector, MINILM_WIDTH), filters);
  return rankRows(rows, query, boost);
}

async function readRows(
  client: SqlClient,
  literal: string,
  filters: SearchFilters,
): Promise<MiniLmRow[]> {
  const filter = hardFilterSql(filters, 3);
  const result = await client.query(pageSql(filter.sql), [literal, BRANCH_LIMIT, ...filter.params]);
  return result.rows.map(readRow);
}

function pageSql(filterSql: string): string {
  return `SELECT v.id::text AS "vacancyId", v.embedding_minilm <=> $1::vector AS distance,
      v.title || ' ' || COALESCE(v.description, '') AS text
    FROM vacancies v
    WHERE v.embedding_minilm IS NOT NULL AND ${filterSql}
    ORDER BY v.embedding_minilm <=> $1::vector
    LIMIT $2`;
}

function readRow(row: Record<string, unknown>): MiniLmRow {
  return {
    vacancyId: String(row.vacancyId),
    distance: Number(row.distance),
    text: String(row.text ?? ''),
  };
}

function rankRows(rows: readonly MiniLmRow[], query: string, boost: boolean): BranchHit[] {
  return rows
    .map((row) => ({ ...row, distance: adjusted(row, query, boost) }))
    .sort((left, right) => left.distance - right.distance || left.vacancyId.localeCompare(right.vacancyId))
    .map((row, index) => ({ vacancyId: row.vacancyId, rank: index + 1, score: row.distance }));
}

function adjusted(row: MiniLmRow, query: string, boost: boolean): number {
  if (!boost) return row.distance;
  return Math.max(0, row.distance - domainBoost(query, row.text));
}
