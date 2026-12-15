import { SkillImportance, SkillType } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import type { PendingSkillVacancy } from './process-skills';
import { extractSkillsLocally } from './local-extract-skills';
import type { LexiconEntry } from './match-lexicon-in-text';

const lexicon: LexiconEntry[] = [
  { skillId: 1, surface: 'Python' },
  { skillId: 2, surface: 'Docker' },
];

function vacancy(patch: Partial<PendingSkillVacancy> = {}): PendingSkillVacancy {
  return {
    id: 'v1',
    externalId: 'v1',
    title: 'Backend',
    description: 'обязательно Python и Docker',
    contentHash: 'a'.repeat(64),
    skillsText: '',
    ...patch,
  };
}

describe('extractSkillsLocally', () => {
  it('merges lexicon hits and structured skills, deduping by surface', async () => {
    const skills = await extractSkillsLocally(vacancy({ skillsText: 'Python' }), lexicon, {
      chunkLimits: { maxChars: 400, maxChunks: 8 },
      denseChunks: async () => [],
    });
    expect(skills).toHaveLength(2);
    expect(skills.find((item) => item.surface === 'Python')).toMatchObject({
      skillType: SkillType.Hard,
      importance: SkillImportance.Required,
      canonicalSkillId: 1,
    });
  });

  it('adds dense neighbours when TEI returns vectors', async () => {
    const skills = await extractSkillsLocally(vacancy({ description: 'работа с данными' }), [], {
      chunkLimits: { maxChars: 400, maxChunks: 8 },
      denseChunks: async () => [
        {
          evidenceSpan: 'работа с данными',
          neighbours: [{ canonicalName: 'SQL', skillId: 9, cosine: 0.9 }],
        },
      ],
    });
    expect(skills).toEqual([
      expect.objectContaining({
        surface: 'SQL',
        weight: 0.75,
        evidenceSpan: 'работа с данными',
        canonicalSkillId: 9,
      }),
    ]);
  });
});