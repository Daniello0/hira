export const NOT_READY_ERROR_CODE = 'NOT_READY';
export const NOT_READY_MESSAGE = 'Dependencies are unavailable';
export const DEPENDENCY_PROBE_TIMEOUT_MS = 2000;
export const POSTGRES_DEFAULT_PORT = 5432;
/** BGE-M3 width for `vacancies.embedding`; coursework `tei` may serve MiniLM (ADR-070). */
export const EMBEDDING_DIMENSION = 1024;
export const ENV_TEI_EMBED_EXPECTED_DIMENSION = 'TEI_EMBED_EXPECTED_DIMENSION';

/** Width expected from `TEI_EMBED_URL` in readiness probes (compose sets 384 for MiniLM `tei`). */
export function expectedEmbedDimension(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env[ENV_TEI_EMBED_EXPECTED_DIMENSION]?.trim();
  if (raw === undefined || raw.length === 0) return EMBEDDING_DIMENSION;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) return EMBEDDING_DIMENSION;
  return value;
}
export const TEI_MODEL_PROBE_TIMEOUT_MS = 120_000;
export const TEI_PROBE_INPUT = 'вакансия';
export const TEI_PROBE_QUERY = 'вакансия';
export const TEI_PROBE_PASSAGE = 'разработчик Python';
