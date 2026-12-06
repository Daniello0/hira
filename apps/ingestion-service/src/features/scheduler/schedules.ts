import type { VacancySource } from '@hira/contracts';
import { ConnectorCadence } from '../../common/enums/connector-cadence.enum';
import { isSourceEnabled, sourcesWithCadence } from '../connectors/registry';
import {
  INGEST_QUEUE,
  JOB_INCREMENTAL,
  JOB_LIVENESS,
  JOB_RECONCILE,
  QUEUE_PREFIX,
  STAGE_SOURCES,
} from '../ingestion.constants';

export interface IngestJob {
  source: VacancySource;
  jobType: string;
  runId?: string;
}

export interface IngestQueue {
  add(job: IngestJob, options?: { jobId?: string }): Promise<void>;
}

export interface IngestionPipeline {
  jobType: string;
  sources: readonly VacancySource[];
}

/**
 * Wiki/03 §3: incremental collection, nightly-cap sources, liveness, and weekly-scale reconcile
 * — each source runs in its own continuous loop while ingestion-service is up.
 */
export function ingestionPipelines(): IngestionPipeline[] {
  const sixHourly = sourcesWithCadence(ConnectorCadence.SixHourly);
  const nightly = sourcesWithCadence(ConnectorCadence.Nightly);
  return [
    { jobType: JOB_INCREMENTAL, sources: [...sixHourly, ...nightly] },
    { jobType: JOB_LIVENESS, sources: STAGE_SOURCES },
    { jobType: JOB_RECONCILE, sources: sixHourly },
  ];
}

/** One queued job per enabled source and pipeline stage. */
export function ingestionPipelineJobs(env: NodeJS.ProcessEnv = process.env): IngestJob[] {
  const jobs: IngestJob[] = [];
  for (const item of ingestionPipelines()) {
    for (const source of item.sources.filter((one) => isSourceEnabled(one, env))) {
      jobs.push({ source, jobType: item.jobType });
    }
  }
  return jobs;
}

/** BullMQ queue name, kept off the LLM cache and the login counters. */
export function bullQueueName(): string {
  return `${QUEUE_PREFIX}:${INGEST_QUEUE}`;
}