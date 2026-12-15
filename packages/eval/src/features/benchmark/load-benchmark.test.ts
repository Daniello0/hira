import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadJudgments, loadQueries } from './load-benchmark';

const ROOT = path.resolve(__dirname, '../../../../../');

describe('benchmark files', () => {
  it('keeps the 30-query mix from Wiki/08', () => {
    const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
    expect(queries).toHaveLength(30);
  });

  it('ignores labeling rows until grade is set', () => {
    const rows = loadJudgments(path.join(ROOT, 'benchmark/qrels.json'));
    expect(rows.every((row) => Number.isInteger(row.grade) && row.grade >= 0 && row.grade <= 3)).toBe(true);
  });
});
