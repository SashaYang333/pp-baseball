import type { GlossaryChoreographyId } from "@/data/glossary";
import type { ComicPanelId } from "@/data/rules";
import { SLIDE_CHOREOGRAPHY } from "@/lib/rules/choreographies";
import { getScoreboardStateForSlide } from "@/lib/rules/scoreboardCount";
import type { ScoreboardCountState, SlideChoreography } from "@/types/baseball";
import { BASERUNNING_CHOREOGRAPHIES, BASERUNNING_SCOREBOARDS } from "./baserunning";
import { BATTING_CHOREOGRAPHIES, BATTING_SCOREBOARDS } from "./batting";
import { DEFENSE_CHOREOGRAPHIES, DEFENSE_SCOREBOARDS } from "./defense";
import { GENERAL_CHOREOGRAPHIES, GENERAL_SCOREBOARDS } from "./general";
import type { GlossaryChoreographyMap, GlossaryScoreboardMap } from "./helpers";
import { PITCHING_CHOREOGRAPHIES, PITCHING_SCOREBOARDS } from "./pitching";

export const GLOSSARY_CUSTOM_CHOREOGRAPHIES: GlossaryChoreographyMap = {
  ...GENERAL_CHOREOGRAPHIES,
  ...PITCHING_CHOREOGRAPHIES,
  ...BATTING_CHOREOGRAPHIES,
  ...DEFENSE_CHOREOGRAPHIES,
  ...BASERUNNING_CHOREOGRAPHIES,
};

const CUSTOM_SCOREBOARDS: GlossaryScoreboardMap = {
  ...GENERAL_SCOREBOARDS,
  ...PITCHING_SCOREBOARDS,
  ...BATTING_SCOREBOARDS,
  ...DEFENSE_SCOREBOARDS,
  ...BASERUNNING_SCOREBOARDS,
};

export function getGlossaryChoreography(id: GlossaryChoreographyId): SlideChoreography {
  const custom =
    GLOSSARY_CUSTOM_CHOREOGRAPHIES[id as Exclude<GlossaryChoreographyId, ComicPanelId>];
  if (custom) {
    return custom;
  }
  return SLIDE_CHOREOGRAPHY[id as ComicPanelId];
}

export function getGlossaryScoreboardState(id: GlossaryChoreographyId): ScoreboardCountState {
  if (id in CUSTOM_SCOREBOARDS) {
    return CUSTOM_SCOREBOARDS[id]!;
  }
  if (id in SLIDE_CHOREOGRAPHY) {
    return getScoreboardStateForSlide(id as ComicPanelId);
  }
  return { active: false, balls: 0, strikes: 0, outs: 0 };
}
