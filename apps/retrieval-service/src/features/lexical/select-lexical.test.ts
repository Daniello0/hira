import { LexicalMode } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { selectLexical } from './select-lexical';

describe('selectLexical', () => {
  it('does not call BM25 when the ablation is sparse only', async () => {
    let bm25 = 0;
    const hits = await selectLexical(LexicalMode.Sparse, {
      bm25: async () => {
        bm25 += 1;
        return [];
      },
      sparse: async () => [{ vacancyId: 's', rank: 1, score: 0.4 }],
    });
    expect(bm25).toBe(0);
    expect(hits[0]?.vacancyId).toBe('s');
  });
});
