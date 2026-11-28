import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadJudgments, loadQueries } from './load-benchmark';

const ROOT = path.resolve(__dirname, '../../../../../');

describe('benchmark files', () => {
  it('keeps the 30-query mix from Wiki/08', () => {
    const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
    expect(queries).toHaveLength(30);
  });

  it('ships with an empty judgment file', () => {
    expect(loadJudgments(path.join(ROOT, 'benchmark/qrels.json'))).toEqual([]);
  });
});
