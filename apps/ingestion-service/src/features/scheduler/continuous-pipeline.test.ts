import { VacancySource } from '@hira/contracts';
import type { Job, Queue, Worker } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import {
  JOB_INCREMENTAL,
  JOB_LIVENESS,
  JOB_RECONCILE,
} from '../ingestion.constants';
import { IngestionStatus } from '@hira/contracts';
import { CONTINUOUS_IDLE_POLL_MS } from '../ingestion.constants';
import { cronJobId } from './cron-job-id';
import type { IngestJob } from './schedules';
import { idlePipelineDelayMs, seedPipelineJobs, wireContinuousRequeue } from './continuous-pipeline';

describe('continuous pipeline', () => {
  it('seeds one waiting job per pipeline item with a stable id', async () => {
    const added: Array<{ name: string; job: IngestJob; jobId?: string }> = [];
    const queue = mockQueue(added);
    const jobs: IngestJob[] = [
      { source: VacancySource.RabotaBy, jobType: JOB_INCREMENTAL },
      { source: VacancySource.Gsz, jobType: JOB_LIVENESS },
    ];
    await seedPipelineJobs(queue, jobs);
    expect(added).toEqual([
      {
        name: JOB_INCREMENTAL,
        job: { source: VacancySource.RabotaBy, jobType: JOB_INCREMENTAL },
        jobId: cronJobId(JOB_INCREMENTAL, VacancySource.RabotaBy),
      },
      {
        name: JOB_LIVENESS,
        job: { source: VacancySource.Gsz, jobType: JOB_LIVENESS },
        jobId: cronJobId(JOB_LIVENESS, VacancySource.Gsz),
      },
    ]);
  });

  it('re-enqueues the same job after the worker finishes or fails', () => {
    const added: Array<{ name: string; job: IngestJob; jobId?: string }> = [];
    const queue = mockQueue(added);
    const handlers: Record<string, (job: Job<IngestJob>) => void> = {};
    const worker = {
      on: (event: string, handler: (job: Job<IngestJob>) => void) => {
        handlers[event] = handler;
      },
    } as unknown as Worker<IngestJob>;

    wireContinuousRequeue(worker, queue);

    const data: IngestJob = { source: VacancySource.HabrCareer, jobType: JOB_RECONCILE };
    handlers.completed?.({ data } as Job<IngestJob>);
    handlers.failed?.({ data } as Job<IngestJob>);

    expect(added).toHaveLength(2);
    expect(added.every((item) => item.job === data)).toBe(true);
    expect(added[0]?.jobId).toBe(cronJobId(JOB_RECONCILE, VacancySource.HabrCareer));
  });

  it('uses a short idle poll when a tick processed nothing', () => {
    expect(
      idlePipelineDelayMs({
        status: IngestionStatus.Success,
        fetched: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        errors: null,
        finishedAt: new Date(),
      }),
    ).toBe(CONTINUOUS_IDLE_POLL_MS);
    expect(
      idlePipelineDelayMs({
        status: IngestionStatus.Success,
        fetched: 3,
        created: 1,
        updated: 1,
        skipped: 1,
        failed: 0,
        errors: null,
        finishedAt: new Date(),
      }),
    ).toBe(0);
  });

  it('skips seeding when the same pipeline job is already waiting', async () => {
    const added: Array<{ name: string; job: IngestJob; jobId?: string }> = [];
    const waitingId = cronJobId(JOB_INCREMENTAL, VacancySource.PracaBy);
    const queue = mockQueue(added, new Set([waitingId]));
    await seedPipelineJobs(queue, [
      { source: VacancySource.PracaBy, jobType: JOB_INCREMENTAL },
    ]);
    expect(added).toHaveLength(0);
  });
});

function mockQueue(
  added: Array<{ name: string; job: IngestJob; jobId?: string }>,
  waiting = new Set<string>(),
): Queue<IngestJob> {
  return {
    getJobs: vi.fn(async (states: string[]) => {
      if (!states.includes('waiting')) return [];
      return [...waiting].map((id) => ({ id }));
    }),
    add: vi.fn(async (name: string, job: IngestJob, options?: { jobId?: string }) => {
      added.push({ name, job, jobId: options?.jobId });
      return {} as Job<IngestJob>;
    }),
  } as unknown as Queue<IngestJob>;
}