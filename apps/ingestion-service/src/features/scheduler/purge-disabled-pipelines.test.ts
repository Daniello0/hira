import { VacancySource } from '@hira/contracts';
import { describe, expect, it, vi } from 'vitest';
import { JOB_INCREMENTAL } from '../ingestion.constants';
import { purgeDisabledPipelineJobs } from './purge-disabled-pipelines';
import type { PipelineQueue } from './continuous-pipeline';

describe('purgeDisabledPipelineJobs', () => {
  it('removes queued jobs for sources that are disabled', async () => {
    const removed: string[] = [];
    const queue = mockQueue(removed);
    await purgeDisabledPipelineJobs(
      [queue],
      [{ source: VacancySource.LinkedIn, jobType: JOB_INCREMENTAL }],
    );
    expect(removed).toEqual(['cron-INCREMENTAL-LINKEDIN']);
  });
});

function mockQueue(removed: string[]): PipelineQueue {
  return {
    getJob: vi.fn(async (jobId: string) => ({ id: jobId, remove: async () => removed.push(jobId) })),
  } as unknown as PipelineQueue;
}