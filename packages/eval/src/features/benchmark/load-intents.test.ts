import { writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IntentType, QueryComplexity } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { loadIntentMap } from './load-intents';

describe('loadIntentMap', () => {
  it('requires an intent per query id', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'hira-intents-'));
    const file = path.join(dir, 'intents.json');
    writeFileSync(
      file,
      JSON.stringify({
        version: 1,
        model: 'test-model',
        generatedAt: '2026-12-05T00:00:00.000Z',
        intents: {
          q01: {
            rewrittenQuery: 'x',
            role: null,
            skills: [{ surface: 'python', canonicalId: null, required: false }],
            seniority: null,
            hardConstraints: {},
            softConstraints: {},
            complexity: QueryComplexity.Simple,
            intentType: IntentType.Search,
          },
        },
      }),
    );
    const map = loadIntentMap(file, ['q01']);
    expect(map.get('q01')?.skills).toHaveLength(1);
    expect(() => loadIntentMap(file, ['q01', 'q02'])).toThrow(/missing query ids/);
  });
});