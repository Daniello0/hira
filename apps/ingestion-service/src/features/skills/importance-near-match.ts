import { SkillImportance } from '@hira/contracts';

const REQUIRED = /(обязательн|must have|required|необходим)/iu;
const PREFERRED = /(будет плюсом|желательн|preferred|nice to have)/iu;

/** Reads a short window around a match to guess required vs preferred. */
export function guessImportanceNear(
  text: string,
  start: number,
  length: number,
): SkillImportance {
  const radius = 48;
  const windowStart = Math.max(0, start - radius);
  const windowEnd = Math.min(text.length, start + length + radius);
  const window = text.slice(windowStart, windowEnd);
  if (REQUIRED.test(window)) return SkillImportance.Required;
  if (PREFERRED.test(window)) return SkillImportance.Preferred;
  return SkillImportance.Preferred;
}