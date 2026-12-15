import { describe, expect, it } from 'vitest';
import { fuseLexical } from './fuse-lexical';

describe('fuseLexical', () => {
  it('puts a vacancy found by both lists ahead of one found by one', () => {
    const fused = fuseLexical(
      [{ vacancyId: 'a', rank: 1, score: -1 }],
      [
        { vacancyId: 'b', rank: 1, score: 0.4 },
        { vacancyId: 'a', rank: 2, score: 0.1 },
      ],
    );
    expect(fused[0]?.vacancyId).toBe('a');
    expect(fused.map((hit) => hit.rank)).toEqual([1, 2]);
  });
});
