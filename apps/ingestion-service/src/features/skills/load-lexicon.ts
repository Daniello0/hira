import type { SqlClient } from '../store/sql-client';
import type { LexiconEntry } from './match-lexicon-in-text';

const LEXICON_SQL = `SELECT skill_id AS "skillId", surface
  FROM (
    SELECT id AS skill_id, trim(canonical_name) AS surface FROM skills
    UNION ALL
    SELECT skill_id, trim(alias) AS surface FROM skill_aliases
  ) labels
  WHERE length(surface) BETWEEN 2 AND 80`;

/** Loads canonical names and aliases for substring scan. */
export async function loadSkillLexicon(client: SqlClient): Promise<LexiconEntry[]> {
  const result = await client.query(LEXICON_SQL);
  return result.rows.map((row) => ({
    skillId: Number(row.skillId),
    surface: String(row.surface),
  }));
}