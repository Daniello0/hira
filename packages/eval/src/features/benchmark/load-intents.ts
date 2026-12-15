import { readFileSync } from 'node:fs';
import type { SearchIntent } from '@hira/contracts';

export interface BenchmarkIntentFile {
  version: number;
  model: string;
  generatedAt: string;
  intents: Record<string, SearchIntent>;
}

/**
 * Loads `benchmark/intents.json` produced by `npm run eval:intents-init`.
 * Every query id in `queryIds` must have an entry (ADR-067).
 */
export function loadIntentMap(filePath: string, queryIds: readonly string[]): Map<string, SearchIntent> {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed) || typeof parsed.version !== 'number' || !isRecord(parsed.intents)) {
    throw new Error('intents file: bad shape');
  }
  const map = new Map<string, SearchIntent>();
  for (const [id, intent] of Object.entries(parsed.intents)) {
    if (!isSearchIntent(intent)) throw new Error(`intents file: bad intent for ${id}`);
    map.set(id, intent);
  }
  const missing = queryIds.filter((id) => !map.has(id));
  if (missing.length > 0) {
    throw new Error(`intents file missing query ids: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`);
  }
  return map;
}

export function readIntentFileMeta(filePath: string): Pick<BenchmarkIntentFile, 'model' | 'generatedAt'> {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed) || typeof parsed.model !== 'string' || typeof parsed.generatedAt !== 'string') {
    throw new Error('intents file: missing model or generatedAt');
  }
  return { model: parsed.model, generatedAt: parsed.generatedAt };
}

function isSearchIntent(value: unknown): value is SearchIntent {
  if (!isRecord(value)) return false;
  return typeof value.rewrittenQuery === 'string' && Array.isArray(value.skills);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}