import path from 'node:path';
import type { SearchIntent } from '@hira/contracts';
import { loadIntentMap, readIntentFileMeta } from './load-intents';
import { standaloneIntent } from './standalone-intent';

const ROOT = path.resolve(__dirname, '../../../../../');

export type EvalIntentSource = 'cached' | 'standalone';

export interface EvalIntentContext {
  source: EvalIntentSource;
  model: string | null;
  intents: Map<string, SearchIntent>;
}

/**
 * Resolves intents for eval: cached file (ADR-067) or `--standalone` for regression.
 */
export function resolveEvalIntents(queryIds: readonly string[], args: readonly string[]): EvalIntentContext {
  const intentsPath = path.join(ROOT, 'benchmark/intents.json');
  if (args.includes('--standalone')) {
    return { source: 'standalone', model: null, intents: new Map() };
  }
  const meta = readIntentFileMeta(intentsPath);
  return {
    source: 'cached',
    model: meta.model,
    intents: loadIntentMap(intentsPath, queryIds),
  };
}

export function intentForQuery(
  ctx: EvalIntentContext,
  queryId: string,
  queryText: string,
): SearchIntent {
  if (ctx.source === 'cached') {
    const intent = ctx.intents.get(queryId);
    if (intent === undefined) throw new Error(`missing cached intent for ${queryId}`);
    return intent;
  }
  return standaloneIntent(queryText);
}