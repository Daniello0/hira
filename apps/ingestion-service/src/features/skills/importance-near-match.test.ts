import { SkillImportance } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { guessImportanceNear } from './importance-near-match';

describe('guessImportanceNear', () => {
  it('marks required skills from nearby markers', () => {
    const text = 'обязательно знание Python на уровне junior';
    expect(guessImportanceNear(text, text.indexOf('Python'), 'Python'.length)).toBe(
      SkillImportance.Required,
    );
  });

  it('defaults to preferred when no marker is present', () => {
    const text = 'иногда пользуемся Docker в проекте';
    expect(guessImportanceNear(text, text.indexOf('Docker'), 'Docker'.length)).toBe(
      SkillImportance.Preferred,
    );
  });
});