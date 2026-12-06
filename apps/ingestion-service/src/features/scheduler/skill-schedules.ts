import { VacancySource } from '@hira/contracts';
import { isSourceEnabled } from '../connectors/registry';
import {
  EMBED_QUEUE,
  EXTRACT_SKILLS_QUEUE,
  GRAPH_QUEUE,
  JOB_EMBED,
  JOB_EXTRACT_SKILLS,
  JOB_GRAPH,
  STAGE_SOURCES,
} from '../ingestion.constants';
import type { EnqueueOptions } from './cron-job-id';
import { isSkillExtractionEnabled } from './skill-flags';

export interface SkillIndexPipeline {
  queue: string;
  jobType: string;
  sources: readonly VacancySource[];
}

export interface SkillIndexJob {
  jobType: string;
  source?: VacancySource;
}

export interface SkillIndexQueue {
  add(queue: string, job: SkillIndexJob, options?: EnqueueOptions): Promise<void>;
}

/** Skill extraction, vacancy embeddings, and graph refresh — each runs continuously. */
export function skillIndexPipelines(): SkillIndexPipeline[] {
  return [
    pipeline(EXTRACT_SKILLS_QUEUE, JOB_EXTRACT_SKILLS, STAGE_SOURCES),
    pipeline(EMBED_QUEUE, JOB_EMBED, STAGE_SOURCES),
    pipeline(GRAPH_QUEUE, JOB_GRAPH, []),
  ];
}

/** One queued job per enabled source (plus a single graph job). */
export function skillPipelineJobs(
  env: NodeJS.ProcessEnv = process.env,
): Array<{ queue: string; job: SkillIndexJob }> {
  const jobs: Array<{ queue: string; job: SkillIndexJob }> = [];
  for (const item of skillIndexPipelines()) {
    if (item.jobType === JOB_EXTRACT_SKILLS && !isSkillExtractionEnabled(env)) continue;
    if (item.sources.length === 0) {
      jobs.push({ queue: item.queue, job: { jobType: item.jobType } });
      continue;
    }
    for (const source of item.sources.filter((one) => isSourceEnabled(one, env))) {
      jobs.push({ queue: item.queue, job: { jobType: item.jobType, source } });
    }
  }
  return jobs;
}

function pipeline(
  queue: string,
  jobType: string,
  sources: readonly VacancySource[],
): SkillIndexPipeline {
  return { queue, jobType, sources };
}