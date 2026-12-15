import { describe, expect, it } from 'vitest';
import { bootstrapMean } from './bootstrap-interval';

describe('bootstrapMean', () => {
  it('repeats the same interval for the same seed and covers the mean', () => {
    const values = [0, 1];
    const first = bootstrapMean(values, 200, 7);
    const second = bootstrapMean(values, 200, 7);
    expect(second).toEqual(first);
    expect(first.low).toBeLessThanOrEqual(0.5);
    expect(first.high).toBeGreaterThanOrEqual(0.5);
  });
});
