/** Structured skill list from a source card, if any. */
export function surfacesFromSkillsText(skillsText: string): string[] {
  return skillsText
    .split(/[;,]/u)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}