import { IntentType, QueryComplexity, type SearchIntent } from '@hira/contracts';

/** Benchmark fallback when no cached LLM intent exists (legacy standalone runs). */
export function standaloneIntent(text: string): SearchIntent {
  return {
    rewrittenQuery: text,
    role: null,
    skills: [],
    seniority: null,
    hardConstraints: {},
    softConstraints: {},
    complexity: QueryComplexity.Simple,
    intentType: IntentType.Search,
  };
}