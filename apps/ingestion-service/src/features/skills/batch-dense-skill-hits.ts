import { chunkItems, requestEmbeddings, vectorLiteral, type EmbedPost } from '../embed/embed-client';
import { EMBED_CLAIM_LIMIT } from '../embed/pending-kind';
import type { SqlClient } from '../store/sql-client';
import type { DenseChunkHit } from './local-extract-skills';
import { loadSkillsByVector } from './load-skills-by-vector';
import type { PendingSkillVacancy } from './process-skills';
import { splitVacancyChunks, type ChunkLimits } from './split-vacancy-chunks';
import { VECTOR_NEIGHBOURS_PER_CHUNK } from '../ingestion.constants';

interface ChunkRef {
  vacancyId: string;
  text: string;
}

/** One TEI batch per tick for all claimed vacancies (fewer round-trips). */
export async function batchDenseSkillHits(
  client: SqlClient,
  http: EmbedPost,
  embedBaseUrl: string,
  vacancies: readonly PendingSkillVacancy[],
  limits: ChunkLimits,
): Promise<Map<string, DenseChunkHit[]>> {
  const byVacancy = new Map<string, DenseChunkHit[]>();
  if (embedBaseUrl.trim().length === 0) return byVacancy;
  const refs: ChunkRef[] = [];
  for (const vacancy of vacancies) {
    for (const text of splitVacancyChunks(vacancy.title, vacancy.description, limits)) {
      refs.push({ vacancyId: vacancy.id, text });
    }
  }
  for (const batch of chunkItems(refs, EMBED_CLAIM_LIMIT)) {
    const vectors = await requestEmbeddings(
      http,
      embedBaseUrl,
      batch.map((item) => item.text),
    );
    for (let index = 0; index < batch.length; index += 1) {
      const ref = batch[index];
      const vector = vectors[index];
      if (ref === undefined || vector === undefined) continue;
      const neighbours = await loadSkillsByVector(
        client,
        vectorLiteral(vector),
        VECTOR_NEIGHBOURS_PER_CHUNK,
      );
      const hit: DenseChunkHit = { evidenceSpan: ref.text, neighbours };
      const list = byVacancy.get(ref.vacancyId) ?? [];
      list.push(hit);
      byVacancy.set(ref.vacancyId, list);
    }
  }
  return byVacancy;
}