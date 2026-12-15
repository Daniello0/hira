import { readBooleanEnv } from '../../common/utils/env-flags';
import { INGESTION_ENV } from '../ingestion.constants';

/** Whether the EXTRACT_SKILLS job runs at all. */
export function isSkillExtractionEnabled(env: NodeJS.ProcessEnv): boolean {
  return readBooleanEnv(env, INGESTION_ENV.skillExtractionEnabled, true);
}

/** When false (default), skills come from lexicon + TEI, not `extract-skills` on llm-service. */
export function isSkillExtractionLlmEnabled(env: NodeJS.ProcessEnv): boolean {
  return readBooleanEnv(env, INGESTION_ENV.skillExtractionUseLlm, false);
}

/** TEI embed per surface in `loadLinkHits`; default off for local extract, on for LLM path. */
export function isSkillLinkTeiEnabled(env: NodeJS.ProcessEnv, useLlmExtraction: boolean): boolean {
  const fallback = useLlmExtraction;
  return readBooleanEnv(env, INGESTION_ENV.skillLinkUseTei, fallback);
}
