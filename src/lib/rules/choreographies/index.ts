import type { ComicPanelId } from "@/data/rules";
import type { SlideChoreography } from "@/types/baseball";
import { BASICS_CHOREOGRAPHIES } from "./basics";
import { FIELD_CHOREOGRAPHIES } from "./field";
import { HIGHLIGHTS_CHOREOGRAPHIES } from "./highlights";
import { OUTS_COUNT_CHOREOGRAPHIES } from "./outsCount";

export const SLIDE_CHOREOGRAPHY: Record<ComicPanelId, SlideChoreography> = {
  ...BASICS_CHOREOGRAPHIES,
  ...FIELD_CHOREOGRAPHIES,
  ...OUTS_COUNT_CHOREOGRAPHIES,
  ...HIGHLIGHTS_CHOREOGRAPHIES,
};
