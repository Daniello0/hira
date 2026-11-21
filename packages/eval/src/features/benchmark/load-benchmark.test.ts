import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadJudgments, loadQueries } from './load-benchmark';

const ROOT = path.resolve(__dirname, '../../../../../');

describe('benchmark files', () => {
  it('keeps the 30-query mix, including the 16 queries from 2026', () => {
    const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
    expect(queries).toHaveLength(30);
    expect(queries.filter((query) => query.from2026)).toHaveLength(16);
  });

  it('ships with an empty judgment file', () => {
    expect(loadJudgments(path.join(ROOT, 'benchmark/qrels.json'))).toEqual([]);
  });
});
