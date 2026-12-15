import { describe, expect, it } from 'vitest';
import { scoreRun } from './score-run';

describe('scoreRun', () => {
  it('skips a query with no judgments and averages the ones that have them', () => {
    const scored = scoreRun(
      [
        { queryId: 'q1', category: 'FACTUAL', vacancyIds: ['a'] },
        { queryId: 'q2', category: 'FACTUAL', vacancyIds: ['b'] },
      ],
      [{ queryId: 'q1', vacancyId: 'a', grade: 3 }],
    );
    expect(scored.judged).toBe(1);
    expect(scored.unlabeled).toBe(1);
    expect(scored.mean?.hitAt1).toBe(1);
    expect(scored.mean?.ndcgAt10).toBeCloseTo(1);
  });

  it('returns an empty mean when nobody has labeled yet', () => {
    const scored = scoreRun([{ queryId: 'q1', category: 'FACTUAL', vacancyIds: ['a'] }], []);
    expect(scored.mean).toBeNull();
    expect(scored.unlabeled).toBe(1);
  });
});
