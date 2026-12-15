import { IngestionStatus } from '@hira/contracts';
import type { SqlClient } from './sql-client';

const STALE_MESSAGE = 'stale: worker restarted before run finished';

/** Closes `RUNNING` rows left by a crashed or replaced worker. */
export async function closeOrphanedRuns(client: SqlClient, at: Date): Promise<number> {
  const result = await client.query(
    `UPDATE ingestion_runs
     SET finished_at = $1,
         status = $2,
         failed = GREATEST(failed, 1),
         errors = $3::jsonb
     WHERE status = 'RUNNING'
     RETURNING id`,
    [at, IngestionStatus.Failed, JSON.stringify([{ message: STALE_MESSAGE }])],
  );
  return result.rowCount ?? 0;
}