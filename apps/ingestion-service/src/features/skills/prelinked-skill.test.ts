import { SkillImportance, SkillType } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { readCanonicalSkillId, type PrelinkedSkill } from './prelinked-skill';

describe('readCanonicalSkillId', () => {
  it('reads a finite id and ignores junk', () => {
    const skill: PrelinkedSkill = {
      surface: 'Python',
      skillType: SkillType.Hard,
      importance: SkillImportance.Required,
      evidenceSpan: 'Python',
      weight: 0.8,
      canonicalSkillId: 42,
    };
    expect(readCanonicalSkillId(skill)).toBe(42);
    expect(readCanonicalSkillId({ ...skill, canonicalSkillId: NaN })).toBeUndefined();
  });
});