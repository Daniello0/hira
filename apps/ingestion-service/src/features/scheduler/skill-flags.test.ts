import { describe, expect, it } from 'vitest';
import {
  isSkillExtractionEnabled,
  isSkillExtractionLlmEnabled,
  isSkillLinkTeiEnabled,
} from './skill-flags';

describe('skill-flags', () => {
  it('enables extraction by default', () => {
    expect(isSkillExtractionEnabled({})).toBe(true);
    expect(isSkillExtractionEnabled({ SKILL_EXTRACTION_ENABLED: 'false' })).toBe(false);
  });

  it('disables LLM extraction by default', () => {
    expect(isSkillExtractionLlmEnabled({})).toBe(false);
    expect(isSkillExtractionLlmEnabled({ SKILL_EXTRACTION_USE_LLM: 'true' })).toBe(true);
  });

  it('skips TEI on link when local extraction unless SKILL_LINK_USE_TEI=true', () => {
    expect(isSkillLinkTeiEnabled({}, false)).toBe(false);
    expect(isSkillLinkTeiEnabled({ SKILL_LINK_USE_TEI: 'true' }, false)).toBe(true);
    expect(isSkillLinkTeiEnabled({}, true)).toBe(true);
    expect(isSkillLinkTeiEnabled({ SKILL_LINK_USE_TEI: 'false' }, true)).toBe(false);
  });
});