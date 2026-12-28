import {
  getGlossaryChoreography,
  getGlossaryScoreboardState,
} from "./choreographies";
import type {
  GlossaryChoreographyId,
  GlossaryStageCase,
  GlossaryStageConfig,
  GlossaryStageSeedConfig,
  GlossaryTerm,
  GlossaryTermSeed,
  GlossaryTermSummary,
  StadiumSceneJson,
} from "@/data/glossary";
import { BASERUNNING_TIMELINE_SCENES } from "./baserunningTimelineScenes";

/**
 * Mock backend scene repository:
 * Resolves any internal scene ID into a self-contained, 100% JSON-serializable `StadiumSceneJson` payload:
 * - Modern atomic-timeline plays return `schema: "baseball-play/v1"` directly.
 * - Existing declarative choreography scenes return `schema: "stadium-choreography/v1"` directly.
 *
 * When switching to a real remote CMS/database API, the backend simply serves this same JSON shape.
 */
export function resolveMockStadiumScene(id: GlossaryChoreographyId): StadiumSceneJson {
  const timelineScene = BASERUNNING_TIMELINE_SCENES[id];
  if (timelineScene) {
    return timelineScene;
  }

  return {
    schema: "stadium-choreography/v1",
    id,
    choreography: getGlossaryChoreography(id),
    scoreboard: getGlossaryScoreboardState(id),
  };
}

export function resolveMockStageConfig(
  seed: GlossaryStageSeedConfig | undefined
): GlossaryStageConfig | undefined {
  if (!seed) return undefined;
  if (seed.mode !== "stadium") return seed;

  if (seed.cases) {
    const cases = seed.cases.map((c) => ({
      id: c.choreographyId,
      label: c.label,
      scene: resolveMockStadiumScene(c.choreographyId),
    })) as [GlossaryStageCase, ...GlossaryStageCase[]];
    return { mode: "stadium", cases };
  }

  return {
    mode: "stadium",
    scene: resolveMockStadiumScene(seed.choreographyId),
  };
}

export function toGlossaryTermSummary(seed: GlossaryTermSeed | GlossaryTerm): GlossaryTermSummary {
  return {
    id: seed.id,
    term: seed.term,
    englishTerm: seed.englishTerm,
    abbreviation: seed.abbreviation,
    aka: seed.aka,
    category: seed.category,
    level: seed.level,
    oneLiner: seed.oneLiner,
    hasStage: Boolean(seed.stage),
  };
}

export function resolveMockGlossaryTerm(seed: GlossaryTermSeed): GlossaryTerm {
  return {
    ...seed,
    stage: resolveMockStageConfig(seed.stage),
  };
}
