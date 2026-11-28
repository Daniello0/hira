import { SkillImportance, SkillType, type ExtractedSkill } from '@hira/contracts';
import { guessImportanceNear } from './importance-near-match';
import { type LexiconEntry, matchLexiconInText } from './match-lexicon-in-text';
import { surfacesFromSkillsText } from './parse-skills-text';
import type { PendingSkillVacancy } from './process-skills';
import { splitVacancyChunks, type ChunkLimits } from './split-vacancy-chunks';
import type { PrelinkedSkill } from './prelinked-skill';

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
  const bySurface = lexiconIdsBySurface(lexicon);
  const merged = new Map<string, PrelinkedSkill>();
  for (const surface of surfacesFromSkillsText(vacancy.skillsText)) {
    put(merged, structuredSkill(surface, bySurface));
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
        hit.skillId,
      ),
    );
  }
  const chunks = splitVacancyChunks(vacancy.title, vacancy.description, deps.chunkLimits);
  for (const chunkHit of await deps.denseChunks(vacancy, chunks)) {
    for (const neighbour of chunkHit.neighbours) {
      put(
        merged,
        denseSkill(neighbour.canonicalName, chunkHit.evidenceSpan, neighbour.cosine, neighbour.skillId),
      );
    }
  }
  return [...merged.values()];
}

function put(merged: Map<string, PrelinkedSkill>, skill: PrelinkedSkill): void {
  const key = skill.surface.trim().toLowerCase();
  const existing = merged.get(key);
  if (existing === undefined || skill.weight > existing.weight) {
    merged.set(key, skill);
    return;
  }
  if (
    skill.weight === existing.weight &&
    skill.canonicalSkillId !== undefined &&
    existing.canonicalSkillId === undefined
  ) {
    merged.set(key, { ...existing, canonicalSkillId: skill.canonicalSkillId });
  }
}

function lexiconIdsBySurface(lexicon: readonly LexiconEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const entry of lexicon) map.set(entry.surface.trim().toLowerCase(), entry.skillId);
  return map;
}

function structuredSkill(surface: string, bySurface: Map<string, number>): PrelinkedSkill {
  const id = bySurface.get(surface.trim().toLowerCase());
  return withId(baseSkill(surface, surface, SkillImportance.Preferred, STRUCTURED_WEIGHT), id);
}

function lexiconSkill(
  surface: string,
  evidenceSpan: string,
  importance: SkillImportance,
  weight: number,
  skillId: number,
): PrelinkedSkill {
  const scaled = importance === SkillImportance.Required ? Math.min(1, weight + 0.08) : weight;
  return {
    ...withId(baseSkill(surface, evidenceSpan, importance, scaled), skillId),
    importance,
  };
}

function denseSkill(surface: string, evidenceSpan: string, cosine: number, skillId: number): PrelinkedSkill {
  const weight = Math.min(DENSE_WEIGHT, cosine);
  return withId(baseSkill(surface, evidenceSpan, SkillImportance.Preferred, weight), skillId);
}

function withId(skill: ExtractedSkill, skillId: number | undefined): PrelinkedSkill {
  return skillId === undefined ? skill : { ...skill, canonicalSkillId: skillId };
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