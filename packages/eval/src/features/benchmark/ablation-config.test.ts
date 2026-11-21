import { DenseEncoder, LexicalMode } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { ABLATIONS, ablationById } from './ablation-config';

describe('ablation configs', () => {
  it('lists the eleven Wiki rows and keeps sparse off the production rerank row', () => {
    expect(ABLATIONS.map((item) => item.id)).toEqual([
      '0',
      '1a',
      '1b',
      '1c',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ]);
    expect(ablationById('0')?.options.encoder).toBe(DenseEncoder.MiniLm);
    expect(ablationById('0')?.options.domainBoost).toBe(true);
    expect(ablationById('1b')?.options.lexical).toBe(LexicalMode.Sparse);
    expect(ablationById('7')?.options.rerank).toBe(true);
    expect(ablationById('7')?.options.lexical).toBeUndefined();
  });
});
