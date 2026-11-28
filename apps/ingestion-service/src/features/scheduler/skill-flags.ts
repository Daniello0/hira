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
