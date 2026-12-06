import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const composePath = path.resolve(__dirname, '../../../../../docker-compose.yml');

describe('tei compose runtime', () => {
  const compose = readFileSync(composePath, 'utf8');

  it('keeps MiniLM on tei and the production reranker (ADR-070)', () => {
    expect(compose).toContain("'sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2'");
    expect(compose).toContain("'BAAI/bge-reranker-v2-m3'");
    expect(compose).toContain("TEI_EMBED_EXPECTED_DIMENSION: '384'");
  });

  it('starts retrieval-service only after both TEI /health checks', () => {
    const retrieval = serviceBlock(compose, 'retrieval-service');
    expect(retrieval).toMatch(/tei:\n\s+condition: service_healthy/);
    expect(retrieval).toMatch(/tei-rerank:\n\s+condition: service_healthy/);
    expect(retrieval).not.toContain('condition: service_started');
    expect(compose).toContain('http://127.0.0.1:80/health');
    expect(compose).toContain('start_period: 600s');
  });

  it('does not block the encoder on the reranker (ingestion only needs /embed)', () => {
    const encoder = serviceBlock(compose, 'tei');
    expect(encoder).not.toContain('tei-rerank:');
  });

  it('sets batch token limits to each model context', () => {
    const tei = serviceBlock(compose, 'tei');
    const rerank = serviceBlock(compose, 'tei-rerank');
    expect(tei).toContain("'--max-batch-tokens'");
    expect(tei).toContain("'512'");
    expect(rerank).toContain("'--max-batch-tokens', '8192'");
  });
});

function serviceBlock(compose: string, name: string): string {
  const start = compose.indexOf(`\n  ${name}:\n`);
  if (start < 0) throw new Error(`service ${name} is missing`);
  const rest = compose.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z0-9-]+:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}
