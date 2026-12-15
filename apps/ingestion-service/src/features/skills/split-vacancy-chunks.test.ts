import { describe, expect, it } from 'vitest';
import { splitVacancyChunks } from './split-vacancy-chunks';

describe('splitVacancyChunks', () => {
  it('merges title with description and caps chunk count', () => {
    const body = `${'строка. '.repeat(40)}Python.`;
    const chunks = splitVacancyChunks('Backend', body, { maxChars: 80, maxChunks: 3 });
    expect(chunks.length).toBeLessThanOrEqual(3);
    expect(chunks.join(' ')).toContain('Backend');
  });

  it('returns one chunk for short text', () => {
    expect(splitVacancyChunks('QA', 'знание SQL', { maxChars: 200, maxChunks: 8 })).toEqual([
      'QA\nзнание SQL',
    ]);
  });
});