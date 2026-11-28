import { requestEmbeddings, vectorLiteral, type EmbedPost } from '../embed/embed-client';
import {
  DENSE_CHUNK_MAX_CHARS,
  MAX_DENSE_CHUNKS_PER_VACANCY,
  VECTOR_NEIGHBOURS_PER_CHUNK,
} from '../ingestion.constants';
import type { SqlClient } from '../store/sql-client';
import { extractSkillsLocally, type DenseChunkHit } from './local-extract-skills';
import { loadSkillsByVector } from './load-skills-by-vector';
import { loadSkillLexicon } from './load-lexicon';
import type { ExtractedSkill } from '@hira/contracts';
import type { PendingSkillVacancy } from './process-skills';

export interface LocalExtractorFactory {
  prime(): Promise<void>;
  extract(vacancy: PendingSkillVacancy): Promise<ExtractedSkill[]>;
}

/** Wires TEI and SQL into `extractSkillsLocally`. */
export function createLocalSkillExtractor(
  client: SqlClient,
  embedBaseUrl: string,
  http: EmbedPost,
): LocalExtractorFactory {
  let lexicon: Awaited<ReturnType<typeof loadSkillLexicon>> | null = null;
  const chunkLimits = { maxChars: DENSE_CHUNK_MAX_CHARS, maxChunks: MAX_DENSE_CHUNKS_PER_VACANCY };
  return {
    prime: async () => {
      lexicon = await loadSkillLexicon(client);
    },
    extract: async (vacancy) =>
      extractSkillsLocally(vacancy, lexicon ?? [], {
        chunkLimits,
        denseChunks: async (_vacancy, chunks) => denseHits(client, http, embedBaseUrl, chunks),
      }),
  };
}

async function denseHits(
  client: SqlClient,
  http: EmbedPost,
  embedBaseUrl: string,
  chunks: readonly string[],
): Promise<readonly DenseChunkHit[]> {
  if (chunks.length === 0 || embedBaseUrl.trim().length === 0) return [];
  const vectors = await requestEmbeddings(http, embedBaseUrl, [...chunks]);
  const hits: DenseChunkHit[] = [];
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const vector = vectors[index];
    if (chunk === undefined || vector === undefined) continue;
    hits.push({
      evidenceSpan: chunk,
      neighbours: await loadSkillsByVector(
        client,
        vectorLiteral(vector),
        VECTOR_NEIGHBOURS_PER_CHUNK,
      ),
    });
  }
  return hits;
}