import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { SearchIntent, UnderstandRequest, UnderstandResponse } from '@hira/contracts';
import { loadQueries } from './features/benchmark/load-benchmark';

const ROOT = path.resolve(__dirname, '../../..');

/**
 * Calls llm-service `/understand` once per benchmark query and writes `benchmark/intents.json`.
 */
async function main(): Promise<void> {
  const queries = loadQueries(path.join(ROOT, 'benchmark/queries.json'));
  const baseUrl = process.env.LLM_SERVICE_URL?.trim() || 'http://127.0.0.1:4002';
  const token = process.env.INTERNAL_API_TOKEN?.trim() ?? '';
  if (token.length === 0) throw new Error('Set INTERNAL_API_TOKEN. The script does not read .env.');
  const model = process.env.OPENROUTER_MODEL?.trim() || 'z-ai/glm-5.3-flash';
  const intents: Record<string, SearchIntent> = {};
  for (const query of queries) {
    process.stderr.write(`${query.id}…\n`);
    intents[query.id] = (await postUnderstand(baseUrl, token, query.text)).intent;
  }
  const outPath = path.join(ROOT, 'benchmark/intents.json');
  mkdirSync(path.dirname(outPath), { recursive: true });
  const payload = {
    version: 1,
    model,
    generatedAt: new Date().toISOString(),
    intents,
  };
  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
  process.stdout.write(`wrote ${outPath}\n`);
}

async function postUnderstand(baseUrl: string, token: string, query: string): Promise<UnderstandResponse> {
  const body: UnderstandRequest = { query, history: [], memory: [] };
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/internal/v1/understand`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Internal-Token': token },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`understand ${response.status}: ${detail.slice(0, 200)}`);
  }
  return (await response.json()) as UnderstandResponse;
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});