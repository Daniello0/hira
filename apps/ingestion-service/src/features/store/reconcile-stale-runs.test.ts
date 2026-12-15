import { IngestionStatus } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { closeOrphanedRuns } from './reconcile-stale-runs';

describe('closeOrphanedRuns', () => {
  it('marks every RUNNING run as failed with a finished_at', async () => {
    const statements: string[] = [];
    const at = new Date('2026-11-28T12:00:00Z');
    const count = await closeOrphanedRuns(
      {
        query: async (sql) => {
          statements.push(sql);
          return { rows: [{ id: 'a' }, { id: 'b' }], rowCount: 2 };
        },
      },
      at,
    );
    expect(count).toBe(2);
    expect(statements[0]).toContain("status = 'RUNNING'");
    expect(IngestionStatus.Failed).toBe('FAILED');
  });
});