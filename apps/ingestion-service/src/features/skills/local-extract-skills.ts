import { SkillImportance, SkillType, type ExtractedSkill } from '@hira/contracts';
import { guessImportanceNear } from './importance-near-match';
import { type LexiconEntry, matchLexiconInText } from './match-lexicon-in-text';
import { surfacesFromSkillsText } from './parse-skills-text';
import type { PendingSkillVacancy } from './process-skills';
import { splitVacancyChunks, type ChunkLimits } from './split-vacancy-chunks';

export interface DenseNeighbour {
  skillId: number;
  canonicalName: string;
  cosine: number;
}

export interface DenseChunkHit {
  evidenceSpan: string;
  neighbours: readonly DenseNeighbour[];
}

export interface LocalExtractDeps {
  chunkLimits: ChunkLimits;
  denseChunks: (
    vacancy: PendingSkillVacancy,
    chunks: readonly string[],
  ) => Promise<readonly DenseChunkHit[]>;
}

const STRUCTURED_WEIGHT = 0.82;
const LEXICON_WEIGHT = 0.86;
const DENSE_WEIGHT = 0.75;

/** Corpus skill extraction without generative LLM. */
export async function extractSkillsLocally(
  vacancy: PendingSkillVacancy,
  lexicon: readonly LexiconEntry[],
  deps: LocalExtractDeps,
): Promise<ExtractedSkill[]> {
  const corpus = `${vacancy.title}\n${vacancy.description}`;
  const merged = new Map<string, ExtractedSkill>();
  for (const surface of surfacesFromSkillsText(vacancy.skillsText)) {
    put(merged, structuredSkill(surface));
  }
  for (const hit of matchLexiconInText(corpus, lexicon)) {
    const start = corpus.toLowerCase().indexOf(hit.evidenceSpan.toLowerCase());
    put(
      merged,
      lexiconSkill(
        hit.surface,
        hit.evidenceSpan,
        guessImportanceNear(corpus, Math.max(start, 0), hit.evidenceSpan.length),
        LEXICON_WEIGHT,
      ),
    );
  }
  const chunks = splitVacancyChunks(vacancy.title, vacancy.description, deps.chunkLimits);
  for (const chunkHit of await deps.denseChunks(vacancy, chunks)) {
    for (const neighbour of chunkHit.neighbours) {
      put(
        merged,
        denseSkill(neighbour.canonicalName, chunkHit.evidenceSpan, neighbour.cosine),
      );
    }
  }
  return [...merged.values()];
}

function put(merged: Map<string, ExtractedSkill>, skill: ExtractedSkill): void {
  const key = skill.surface.trim().toLowerCase();
  const existing = merged.get(key);
  if (existing === undefined || skill.weight > existing.weight) merged.set(key, skill);
}

function structuredSkill(surface: string): ExtractedSkill {
  return baseSkill(surface, surface, SkillImportance.Preferred, STRUCTURED_WEIGHT);
}

function lexiconSkill(
  surface: string,
  evidenceSpan: string,
  importance: SkillImportance,
  weight: number,
): ExtractedSkill {
  const scaled = importance === SkillImportance.Required ? Math.min(1, weight + 0.08) : weight;
  return { ...baseSkill(surface, evidenceSpan, importance, scaled), importance };
}

function denseSkill(surface: string, evidenceSpan: string, cosine: number): ExtractedSkill {
  const weight = Math.min(DENSE_WEIGHT, cosine);
  return baseSkill(surface, evidenceSpan, SkillImportance.Preferred, weight);
}

function baseSkill(
  surface: string,
  evidenceSpan: string,
  importance: SkillImportance,
  weight: number,
): ExtractedSkill {
  return {
    surface: surface.trim(),
    skillType: SkillType.Hard,
    importance,
    evidenceSpan,
    weight,
  };
}