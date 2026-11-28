import { VECTOR_MATCH_THRESHOLD } from '../ingestion.constants';
import type { SqlClient } from '../store/sql-client';
import type { DenseNeighbour } from './local-extract-skills';

/** Top skills for one chunk embedding. */
export async function loadSkillsByVector(
  client: SqlClient,
  vector: string,
  limit: number,
): Promise<DenseNeighbour[]> {
  const result = await client.query(NEIGHBOURS_SQL, [vector, VECTOR_MATCH_THRESHOLD, limit]);
  return result.rows.map((row) => ({
    skillId: Number(row.skillId),
    canonicalName: String(row.canonicalName),
    cosine: Number(row.cosine),
  }));
}

const NEIGHBOURS_SQL = `SELECT s.id AS "skillId",
  s.canonical_name AS "canonicalName",
  1 - (s.embedding <=> $1::vector) AS cosine
  FROM skills s
  WHERE s.embedding IS NOT NULL
    AND 1 - (s.embedding <=> $1::vector) >= $2
  ORDER BY cosine DESC
  LIMIT $3`;