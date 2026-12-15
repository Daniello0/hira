import type { ExtractedSkill } from '@hira/contracts';
import {
  DENSE_CHUNK_MAX_CHARS,
  MAX_DENSE_CHUNKS_PER_VACANCY,
} from '../ingestion.constants';
import type { EmbedPost } from '../embed/embed-client';
import type { SqlClient } from '../store/sql-client';
import { batchDenseSkillHits } from './batch-dense-skill-hits';
import { extractSkillsLocally } from './local-extract-skills';
import { loadSkillLexicon } from './load-lexicon';
import type { PendingSkillVacancy } from './process-skills';
import type { DenseChunkHit } from './local-extract-skills';

export interface LocalExtractorFactory {
  prime(vacancies: readonly PendingSkillVacancy[]): Promise<void>;
  extract(vacancy: PendingSkillVacancy): Promise<ExtractedSkill[]>;
}

/** Wires TEI and SQL into `extractSkillsLocally`. */
export function createLocalSkillExtractor(
  client: SqlClient,
  embedBaseUrl: string,
  http: EmbedPost,
): LocalExtractorFactory {
  const chunkLimits = { maxChars: DENSE_CHUNK_MAX_CHARS, maxChunks: MAX_DENSE_CHUNKS_PER_VACANCY };
  let lexicon: Awaited<ReturnType<typeof loadSkillLexicon>> = [];
  let denseByVacancy = new Map<string, DenseChunkHit[]>();
  return {
    prime: async (vacancies) => {
      lexicon = await loadSkillLexicon(client);
      denseByVacancy = await batchDenseSkillHits(
        client,
        http,
        embedBaseUrl,
        vacancies,
        chunkLimits,
      );
    },
    extract: async (vacancy) =>
      extractSkillsLocally(vacancy, lexicon, {
        chunkLimits,
        denseChunks: async () => denseByVacancy.get(vacancy.id) ?? [],
      }),
  };
}