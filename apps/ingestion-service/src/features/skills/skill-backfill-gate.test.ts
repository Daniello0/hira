import { describe, expect, it, vi } from 'vitest';
import { shouldPauseGraphForSkillBackfill } from './skill-backfill-gate';
import type { SqlClient } from '../store/sql-client';

function client(count: number): SqlClient {
  return {
    query: vi.fn().mockResolvedValue({ rows: [{ count }] }),
  };
}

describe('shouldPauseGraphForSkillBackfill', () => {
  it('pauses when pending exceeds threshold', async () => {
    const env = { PAUSE_GRAPH_DURING_SKILL_BACKFILL: 'true', SKILL_BACKFILL_GRAPH_PAUSE_MIN: '100' };
    await expect(shouldPauseGraphForSkillBackfill(client(150), env)).resolves.toBe(true);
    await expect(shouldPauseGraphForSkillBackfill(client(50), env)).resolves.toBe(false);
  });

  it('never pauses when flag is off', async () => {
    const env = { PAUSE_GRAPH_DURING_SKILL_BACKFILL: 'false' };
    await expect(shouldPauseGraphForSkillBackfill(client(9999), env)).resolves.toBe(false);
  });
});