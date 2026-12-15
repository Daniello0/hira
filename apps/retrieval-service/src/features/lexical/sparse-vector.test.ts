import { describe, expect, it } from 'vitest';
import { dotSparse, parseSparseBatch } from './sparse-vector';

describe('sparse vectors', () => {
  it('dots only the token indexes the query and the document share', () => {
    const score = dotSparse(
      { indices: [1, 4], values: [0.5, 2] },
      { indices: [4, 9], values: [0.25, 1] },
    );
    expect(score).toBeCloseTo(0.5);
  });

  it('reads a TEI sparse batch and refuses a short one', () => {
    const rows = parseSparseBatch([[{ index: 3, value: 0.2 }]], 1);
    expect(rows).toEqual([{ indices: [3], values: [0.2] }]);
    expect(() => parseSparseBatch([[{ index: 1 }]], 1)).toThrow(/sparse response/);
  });
});
