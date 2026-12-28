import { BASERUNNING_TERMS } from "./terms-baserunning";
import { BATTING_TERMS } from "./terms-batting";
import { DEFENSE_TERMS } from "./terms-defense";
import { GENERAL_TERMS } from "./terms-general";
import { PITCHING_TERMS } from "./terms-pitching";
import { STATS_TERMS } from "./terms-stats";
import type { GlossaryCategoryId, GlossaryTermSeed } from "./types";

export * from "./types";
export { GLOSSARY_CATEGORIES } from "./categories";
export { GLOSSARY_OVERVIEW_CONFIG } from "./overview";

export const GLOSSARY_TERMS: GlossaryTermSeed[] = [
  ...GENERAL_TERMS,
  ...PITCHING_TERMS,
  ...BATTING_TERMS,
  ...DEFENSE_TERMS,
  ...BASERUNNING_TERMS,
  ...STATS_TERMS,
];

export const GLOSSARY_TERM_MAP: Record<string, GlossaryTermSeed> = Object.fromEntries(
  GLOSSARY_TERMS.map((t) => [t.id, t])
);

export const GLOSSARY_BY_CATEGORY: Record<GlossaryCategoryId, GlossaryTermSeed[]> = {
  general: GENERAL_TERMS,
  pitching: PITCHING_TERMS,
  batting: BATTING_TERMS,
  defense: DEFENSE_TERMS,
  baserunning: BASERUNNING_TERMS,
  stats: STATS_TERMS,
};
