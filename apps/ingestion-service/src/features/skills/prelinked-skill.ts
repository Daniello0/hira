import type { ExtractedSkill } from '@hira/contracts';

/** Local extract may already know the ESCO node id; linking can skip SQL cascade. */
export type PrelinkedSkill = ExtractedSkill & { canonicalSkillId?: number };

/** Returns a known skill id when local extract resolved the surface upfront. */
export function readCanonicalSkillId(skill: ExtractedSkill): number | undefined {
  const id = (skill as PrelinkedSkill).canonicalSkillId;
  return typeof id === 'number' && Number.isFinite(id) ? id : undefined;
}