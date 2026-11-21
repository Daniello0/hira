import { describe, expect, it } from 'vitest';
import { ndcgAt, scoreRanking } from './rank-metrics';

describe('rank metrics', () => {
  it('gives nDCG 1 when the best grade is already first', () => {
    const grades = new Map([
      ['best', 3],
      ['ok', 1],
    ]);
    expect(ndcgAt(['best', 'ok'], grades, 2)).toBeCloseTo(1);
  });

  it('lowers nDCG when a weak hit is ranked above a strong one', () => {
    const grades = new Map([
      ['best', 3],
      ['ok', 1],
    ]);
    const swapped = ndcgAt(['ok', 'best'], grades, 2);
    expect(swapped).toBeGreaterThan(0.7);
    expect(swapped).toBeLessThan(0.72);
  });

  it('counts a hit only when the grade is above zero', () => {
    const scores = scoreRanking(['miss', 'hit'], new Map([['hit', 2], ['miss', 0]]));
    expect(scores.hitAt1).toBe(0);
    expect(scores.hitAt5).toBe(1);
    expect(scores.mrr).toBeCloseTo(0.5);
    expect(scores.recallAt50).toBe(1);
    expect(scores.precisionAt5).toBeCloseTo(0.2);
  });
});
