import type { SqlClient } from '../store/sql-client';
import type { LexiconEntry } from './match-lexicon-in-text';

const LEXICON_SQL = `SELECT skill_id AS "skillId", surface
  FROM (
    SELECT id AS skill_id, trim(canonical_name) AS surface FROM skills
    UNION ALL
    SELECT skill_id, trim(alias) AS surface FROM skill_aliases
  ) labels
  WHERE length(surface) BETWEEN 2 AND 80`;

const LEXICON_TTL_MS = 15 * 60 * 1000;

let cached: { at: number; entries: LexiconEntry[] } | null = null;

/** Loads canonical names and aliases for substring scan, with an in-process TTL cache. */
export async function loadSkillLexicon(client: SqlClient): Promise<LexiconEntry[]> {
  if (cached !== null && Date.now() - cached.at < LEXICON_TTL_MS) return cached.entries;
  const result = await client.query(LEXICON_SQL);
  const entries = result.rows.map((row) => ({
    skillId: Number(row.skillId),
    surface: String(row.surface),
  }));
  cached = { at: Date.now(), entries };
  return entries;
}

/** Clears the in-process lexicon cache (tests). */
export function resetSkillLexiconCache(): void {
  cached = null;
}