import { VacancySource } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import type { SqlClient } from '../store/sql-client';
import { embedAblationVectors } from './embed-ablation';

describe('embedAblationVectors', () => {
  it('writes sparse weights and skips MiniLM when its URL is empty', async () => {
    const updates: string[] = [];
    const client = fakeClient(updates);
    const counts = await embedAblationVectors(
      client,
      VacancySource.RabotaBy,
      { TEI_SPARSE_URL: 'http://tei-sparse' },
      {
        post: async (url) => {
          expect(url).toContain('/embed_sparse');
          return [[{ index: 4, value: 0.5 }]];
        },
      },
    );
    expect(counts.failed).toBe(0);
    expect(counts.updated).toBe(1);
    expect(updates.some((sql) => sql.includes('sparse_embedding'))).toBe(true);
    expect(updates.some((sql) => sql.includes('embedding_minilm'))).toBe(false);
  });

  it('skips sparse when TEI_SPARSE_URL is unset', async () => {
    const postCalls: string[] = [];
    await embedAblationVectors(
      fakeClient([]),
      VacancySource.RabotaBy,
      { TEI_EMBED_URL: 'http://tei' },
      {
        post: async (url) => {
          postCalls.push(url);
          return [];
        },
      },
    );
    expect(postCalls.some((url) => url.includes('embed_sparse'))).toBe(false);
  });

  it('records a sparse failure and still writes MiniLM', async () => {
    const updates: string[] = [];
    const counts = await embedAblationVectors(
      fakeClient(updates),
      VacancySource.RabotaBy,
      { TEI_SPARSE_URL: 'http://tei-sparse', TEI_MINILM_URL: 'http://minilm' },
      {
        post: async (url) => {
          if (url.includes('embed_sparse')) throw new Error('sparse missing');
          return [Array.from({ length: 384 }, () => 0.01)];
        },
      },
    );
    expect(counts.failed).toBe(1);
    expect(counts.errors[0]?.message).toBe('sparse missing');
    expect(counts.updated).toBe(1);
    expect(updates.some((sql) => sql.includes('embedding_minilm'))).toBe(true);
  });
});

function fakeClient(updates: string[]): SqlClient {
  return {
    query: async (sql) => {
      updates.push(sql);
      if (sql.includes('SELECT')) {
        return { rows: [{ id: 'v1', title: 'Бариста', description: 'кофе' }] };
      }
      return { rows: [] };
    },
  };
}
