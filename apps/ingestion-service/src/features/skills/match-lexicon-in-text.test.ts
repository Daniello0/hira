import { describe, expect, it } from 'vitest';
import { filterLexiconCandidates, type LexiconEntry, matchLexiconInText } from './match-lexicon-in-text';

const lexicon: LexiconEntry[] = [
  { skillId: 1, surface: 'Python' },
  { skillId: 2, surface: 'Docker' },
  { skillId: 3, surface: '1C' },
];

describe('filterLexiconCandidates', () => {
  it('keeps multi-word labels only when the phrase appears', () => {
    const lexicon: LexiconEntry[] = [
      { skillId: 1, surface: 'Python' },
      { skillId: 2, surface: 'Visual Basic' },
    ];
    expect(filterLexiconCandidates('стек Python', lexicon).map((e) => e.surface)).toEqual(['Python']);
  });
});

describe('matchLexiconInText', () => {
  it('finds longer skills first and skips overlaps', () => {
    const hits = matchLexiconInText('нужен Python и Docker', lexicon);
    expect(hits.map((hit) => hit.surface)).toEqual(['Python', 'Docker']);
  });

  it('respects word boundaries', () => {
    const hits = matchLexiconInText('программист 1C разработчик', lexicon);
    expect(hits.map((hit) => hit.surface)).toEqual(['1C']);
    expect(matchLexiconInText('программистpython', lexicon)).toEqual([]);
  });

  it('is case-insensitive but keeps the span from the source text', () => {
    const hits = matchLexiconInText('стек: python, docker', lexicon);
    expect(hits).toEqual([
      { skillId: 1, surface: 'python', evidenceSpan: 'python' },
      { skillId: 2, surface: 'docker', evidenceSpan: 'docker' },
    ]);
  });
});