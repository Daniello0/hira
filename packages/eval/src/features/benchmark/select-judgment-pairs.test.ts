import { describe, expect, it } from 'vitest';
import { selectJudgmentPairs } from './select-judgment-pairs';

describe('selectJudgmentPairs', () => {
  it('round-robins until the target count', () => {
    const pools = new Map<string, string[]>([
      ['q01', ['a', 'b', 'c']],
      ['q02', ['d', 'e']],
    ]);
    expect(selectJudgmentPairs(pools, 4)).toEqual([
      { queryId: 'q01', vacancyId: 'a' },
      { queryId: 'q02', vacancyId: 'd' },
      { queryId: 'q01', vacancyId: 'b' },
      { queryId: 'q02', vacancyId: 'e' },
    ]);
  });

  it('stops when no query has another id at this round', () => {
    const pools = new Map([['q01', ['a']]]);
    expect(selectJudgmentPairs(pools, 2)).toEqual([{ queryId: 'q01', vacancyId: 'a' }]);
  });
});