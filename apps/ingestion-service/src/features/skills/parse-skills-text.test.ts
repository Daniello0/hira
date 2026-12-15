import { describe, expect, it } from 'vitest';
import { surfacesFromSkillsText } from './parse-skills-text';

describe('surfacesFromSkillsText', () => {
  it('splits comma and semicolon lists', () => {
    expect(surfacesFromSkillsText('Python; Docker, CI/CD')).toEqual(['Python', 'Docker', 'CI/CD']);
  });

  it('ignores empty tokens', () => {
    expect(surfacesFromSkillsText('  , Python ,  ')).toEqual(['Python']);
  });
});