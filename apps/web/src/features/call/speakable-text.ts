const CYRILLIC = /[Ѐ-ӿ]/;

/**
 * Text as it should be heard: Markdown marks, links, code fences, and emoji are not read out,
 * and Hira's name is spelt the way it is said (Хайра).
 */
export function speakableText(text: string): string {
  const russian = CYRILLIC.test(text);
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$/gm, '')
    .replace(/\|/g, ', ')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\bHira\b/g, russian ? 'Хайра' : 'Hyra')
    .replace(/Хира/g, 'Хайра')
    .replace(/[ \t]+/g, ' ')
    .replace(/ $/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
