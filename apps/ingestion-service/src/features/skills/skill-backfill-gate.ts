import { readBooleanEnv, readCountEnv } from '../../common/utils/env-flags';
import { INGESTION_ENV, SKILL_MAX_FAILURES } from '../ingestion.constants';
import type { SqlClient } from '../store/sql-client';

const DEFAULT_PAUSE_MIN = 500;

/** True when too many vacancies still need skills; graph refresh competes for CPU and locks. */
export async function shouldPauseGraphForSkillBackfill(
  client: SqlClient,
  env: NodeJS.ProcessEnv,
): Promise<boolean> {
  if (!readBooleanEnv(env, INGESTION_ENV.pauseGraphDuringSkillBackfill, true)) return false;
  const minPending = readCountEnv(env, INGESTION_ENV.skillBackfillGraphPauseMin, DEFAULT_PAUSE_MIN);
  const pending = await countPendingSkillExtractions(client);
  return pending >= minPending;
}

async function countPendingSkillExtractions(client: SqlClient): Promise<number> {
  const result = await client.query(PENDING_SQL, [SKILL_MAX_FAILURES]);
  return Number(result.rows[0]?.count ?? 0);
}

const PENDING_SQL = `SELECT COUNT(*)::int AS count
  FROM vacancies
  WHERE status = 'ACTIVE'
    AND skills_extracted_at IS NULL
    AND skill_extract_failures < $1`;