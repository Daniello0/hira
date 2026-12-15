import type { VacancySource } from '@hira/contracts';
import { JOB_EXTRACT_SKILLS } from '../ingestion.constants';
import { isSourceEnabled } from '../connectors/registry';
import type { PipelineJob, PipelineQueue } from './continuous-pipeline';
import { cronJobId } from './cron-job-id';
import { ingestionPipelines } from './schedules';
import { isSkillExtractionEnabled } from './skill-flags';
import { skillIndexPipelines } from './skill-schedules';

/** Drops BullMQ jobs for disabled sources so old Redis state cannot keep them running. */
export async function purgeDisabledPipelineJobs(
  queues: readonly PipelineQueue[],
  jobs: readonly PipelineJob[],
): Promise<void> {
  for (const queue of queues) {
    for (const job of jobs) {
      await removePipelineJob(queue, job);
    }
  }
}

async function removePipelineJob(queue: PipelineQueue, job: PipelineJob): Promise<void> {
  const jobId = cronJobId(job.jobType, job.source);
  const existing = await queue.getJob(jobId);
  if (existing === undefined) return;
  await existing.remove();
}

/** All pipeline jobs for sources turned off via env. */
export function disabledSourcePipelineJobs(env: NodeJS.ProcessEnv = process.env): PipelineJob[] {
  const jobs: PipelineJob[] = [];
  for (const item of ingestionPipelines()) {
    for (const source of item.sources) {
      if (!isSourceEnabled(source, env)) push(jobs, source, item.jobType);
    }
  }
  for (const item of skillIndexPipelines()) {
    if (item.jobType === JOB_EXTRACT_SKILLS && !isSkillExtractionEnabled(env)) {
      for (const source of item.sources) push(jobs, source, item.jobType);
      continue;
    }
    for (const source of item.sources) {
      if (!isSourceEnabled(source, env)) push(jobs, source, item.jobType);
    }
  }
  return dedupe(jobs);
}

function push(jobs: PipelineJob[], source: VacancySource, jobType: string): void {
  jobs.push({ source, jobType });
}

function dedupe(jobs: PipelineJob[]): PipelineJob[] {
  const seen = new Set<string>();
  return jobs.filter((job) => {
    const key = cronJobId(job.jobType, job.source);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
