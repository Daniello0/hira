/** One searchable label for a skill node. */
export interface LexiconEntry {
  skillId: number;
  surface: string;
}

export interface LexiconHit {
  skillId: number;
  surface: string;
  evidenceSpan: string;
}

/** Drops labels that cannot appear in the text before boundary checks. */
export function filterLexiconCandidates(
  text: string,
  lexicon: readonly LexiconEntry[],
): LexiconEntry[] {
  const lower = text.toLowerCase();
  const tokens = new Set(
    lower.match(/[\p{L}\p{N}][\p{L}\p{N}+#./-]*/gu)?.map((part) => part.trim()) ?? [],
  );
  return lexicon.filter((entry) => {
    const needle = entry.surface.trim().toLowerCase();
    if (needle.length < 2) return false;
    if (needle.includes(' ')) return lower.includes(needle);
    return tokens.has(needle) || lower.includes(needle);
  });
}

/** Longest labels first so "React Native" wins over "React". */
export function matchLexiconInText(text: string, lexicon: readonly LexiconEntry[]): LexiconHit[] {
  if (text.trim().length === 0 || lexicon.length === 0) return [];
  const candidates = filterLexiconCandidates(text, lexicon);
  if (candidates.length === 0) return [];
  const lower = text.toLowerCase();
  const sorted = [...candidates].sort(
    (left, right) => right.surface.length - left.surface.length || left.skillId - right.skillId,
  );
  const taken: Array<{ start: number; end: number }> = [];
  const hits: LexiconHit[] = [];
  for (const entry of sorted) {
    const needle = entry.surface.trim().toLowerCase();
    if (needle.length < 2) continue;
    for (let index = 0; index <= lower.length - needle.length; index += 1) {
      if (!lower.startsWith(needle, index)) continue;
      if (!hasBoundary(lower, index, index + needle.length)) continue;
      if (taken.some((range) => overlaps(range, index, index + needle.length))) continue;
      const span = text.slice(index, index + needle.length);
      taken.push({ start: index, end: index + needle.length });
      hits.push({ skillId: entry.skillId, surface: span, evidenceSpan: span });
      break;
    }
  }
  return hits;
}

function hasBoundary(text: string, start: number, end: number): boolean {
  const before = start > 0 ? text[start - 1] : ' ';
  const after = end < text.length ? text[end] : ' ';
  return !isWordChar(before) && !isWordChar(after);
}

function overlaps(range: { start: number; end: number }, start: number, end: number): boolean {
  return start < range.end && end > range.start;
}

function isWordChar(char: string): boolean {
  return /[\p{L}\p{N}_]/u.test(char);
}