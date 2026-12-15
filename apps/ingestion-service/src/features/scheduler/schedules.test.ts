import { VacancySource } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { JOB_INCREMENTAL, JOB_LIVENESS, JOB_RECONCILE, QUEUE_PREFIX } from '../ingestion.constants';
import { bullQueueName, ingestionPipelineJobs, ingestionPipelines } from './schedules';

describe('ingestion schedules', () => {
  it('lists incremental, liveness, and reconcile pipelines for stage sources', () => {
    const pipelines = ingestionPipelines();
    expect(pipelines.map((item) => item.jobType)).toEqual([
      JOB_INCREMENTAL,
      JOB_LIVENESS,
      JOB_RECONCILE,
    ]);
    expect(pipelines[0]?.sources).toEqual([
      VacancySource.RabotaBy,
      VacancySource.Gsz,
      VacancySource.HabrCareer,
      VacancySource.PracaBy,
      VacancySource.LinkedIn,
      VacancySource.Indeed,
    ]);
    expect(pipelines[2]?.sources).toEqual([
      VacancySource.RabotaBy,
      VacancySource.Gsz,
      VacancySource.HabrCareer,
      VacancySource.PracaBy,
    ]);
  });

  it('builds one job per enabled source for each pipeline stage', () => {
    const jobs = ingestionPipelineJobs({
      SOURCE_RABOTA_BY_ENABLED: 'true',
      SOURCE_GSZ_ENABLED: 'false',
      SOURCE_HABR_CAREER_ENABLED: 'true',
      SOURCE_PRACA_BY_ENABLED: 'true',
      SOURCE_LINKEDIN_ENABLED: 'false',
      SOURCE_INDEED_ENABLED: 'false',
    });
    const incremental = jobs.filter((job) => job.jobType === JOB_INCREMENTAL);
    const liveness = jobs.filter((job) => job.jobType === JOB_LIVENESS);
    expect(incremental.map((job) => job.source)).toEqual([
      VacancySource.RabotaBy,
      VacancySource.HabrCareer,
      VacancySource.PracaBy,
    ]);
    expect(liveness).toHaveLength(3);
    expect(jobs.filter((job) => job.jobType === JOB_RECONCILE)).toHaveLength(3);
    expect(bullQueueName()).toBe(`${QUEUE_PREFIX}:ingest`);
  });
});