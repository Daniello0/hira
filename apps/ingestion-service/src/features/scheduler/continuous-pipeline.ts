import type { VacancySource } from '@hira/contracts';
import type { Job, Queue, Worker } from 'bullmq';
import { CONTINUOUS_IDLE_POLL_MS } from '../ingestion.constants';
import { cronJobId, type EnqueueOptions } from './cron-job-id';
import { cronJobOptions } from './skill-jobs';

export type PipelineJob = { jobType: string; source?: VacancySource };

export type PipelineQueue = Queue<PipelineJob, unknown, string>;
export type PipelineWorker = Worker<PipelineJob, unknown, string>;

/** Enqueues pipeline jobs that are not already waiting (one active chain per stable id). */
export async function seedPipelineJobs(
  queue: PipelineQueue,
  jobs: readonly PipelineJob[],
): Promise<void> {
  const waiting = await waitingJobIds(queue);
  for (const job of jobs) {
    const jobId = cronJobId(job.jobType, job.source);
    if (waiting.has(jobId)) continue;
    await queue.add(job.jobType, job, cronJobOptions(jobId));
  }
}

/** After each worker cycle, immediately schedules the next one for the same source and job type. */
export function wireContinuousRequeue(worker: PipelineWorker, queue: PipelineQueue): void {
  worker.on('completed', (job, result) => {
    if (job?.data === undefined) return;
    void enqueue(queue, job.data, idlePipelineDelayMs(result));
  });
  worker.on('failed', (job) => {
    if (job?.data === undefined) return;
    void enqueue(queue, job.data, CONTINUOUS_IDLE_POLL_MS);
  });
}

function enqueue(
  queue: PipelineQueue,
  job: PipelineJob,
  delayMs = 0,
  options?: EnqueueOptions,
): Promise<Job<PipelineJob>> {
  const jobId = options?.jobId ?? cronJobId(job.jobType, job.source);
  return queue.add(job.jobType, job, cronJobOptions(jobId, delayMs));
}

/** Exported for tests. */
export function idlePipelineDelayMs(result: unknown): number {
  if (typeof result !== 'object' || result === null) return 0;
  const updated = readCount(result, 'updated');
  const fetched = readCount(result, 'fetched');
  if (updated === null || fetched === null) return 0;
  return updated + fetched === 0 ? CONTINUOUS_IDLE_POLL_MS : 0;
}

function readCount(value: object, key: 'updated' | 'fetched'): number | null {
  const field = Reflect.get(value, key);
  return typeof field === 'number' ? field : null;
}

async function waitingJobIds(queue: PipelineQueue): Promise<Set<string>> {
  const active = await queue.getJobs(['waiting', 'delayed', 'paused', 'active']);
  return new Set(active.map((job) => job.id).filter((id): id is string => id !== undefined));
}