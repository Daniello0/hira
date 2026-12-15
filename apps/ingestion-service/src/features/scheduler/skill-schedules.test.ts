import { VacancySource } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { JOB_EMBED, JOB_EXTRACT_SKILLS, JOB_GRAPH, STAGE_SOURCES } from '../ingestion.constants';
import { skillIndexPipelines, skillPipelineJobs } from './skill-schedules';

describe('skill index schedules', () => {
  it('runs extract, embed, and graph as continuous pipelines', () => {
    expect(skillIndexPipelines()).toEqual([
      {
        queue: 'extract-skills',
        jobType: JOB_EXTRACT_SKILLS,
        sources: STAGE_SOURCES,
      },
      {
        queue: 'embed',
        jobType: JOB_EMBED,
        sources: STAGE_SOURCES,
      },
      { queue: 'graph', jobType: JOB_GRAPH, sources: [] },
    ]);
  });

  it('builds one source job per skill queue and a graph job without a source', () => {
    const queued = skillPipelineJobs({
      SOURCE_RABOTA_BY_ENABLED: 'true',
      SOURCE_GSZ_ENABLED: 'true',
      SOURCE_HABR_CAREER_ENABLED: 'true',
      SOURCE_PRACA_BY_ENABLED: 'false',
      SOURCE_LINKEDIN_ENABLED: 'false',
      SOURCE_INDEED_ENABLED: 'false',
      SKILL_EXTRACTION_ENABLED: 'true',
    });
    expect(queued.filter((job) => job.job.jobType === JOB_EXTRACT_SKILLS)).toHaveLength(3);
    expect(queued.filter((job) => job.job.jobType === JOB_EMBED)).toHaveLength(3);
    expect(queued.filter((job) => job.job.jobType === JOB_GRAPH)).toEqual([
      { queue: 'graph', job: { jobType: JOB_GRAPH } },
    ]);
    expect(queued.some((job) => job.job.source === VacancySource.PracaBy)).toBe(false);
  });
});