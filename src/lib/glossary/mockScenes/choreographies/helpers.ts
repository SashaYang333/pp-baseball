import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import type {
  PawnActorPreset,
  PawnPose,
  PawnRole,
  PawnTeam,
  ScoreboardCountState,
  SlideChoreography,
} from "@/types/baseball";
import type { GlossaryChoreographyId } from "@/data/glossary";
import type { ComicPanelId } from "@/data/rules";

export type CustomGlossaryChoreographyId = Exclude<GlossaryChoreographyId, ComicPanelId>;
export type GlossaryChoreographyMap = Partial<
  Record<CustomGlossaryChoreographyId, SlideChoreography>
>;
export type GlossaryScoreboardMap = Partial<Record<GlossaryChoreographyId, ScoreboardCountState>>;

export const toTuple = (coord: readonly [number, number, number]): [number, number, number] => [
  coord[0],
  coord[1],
  coord[2],
];

export const FIRST_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.first);
export const SECOND_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.second);
export const THIRD_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.third);
export const PITCHER_TUPLE: [number, number, number] = toTuple(STADIUM_DEFENSE_COORDS.P);
export const CATCHER_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.catcher);
export const BATTER_RIGHT_TUPLE: [number, number, number] = toTuple(
  STADIUM_BASE_COORDS.batterRightBox
);
export const MOUND_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.mound);

export const facePoint = (from: [number, number, number], target: [number, number, number]) =>
  Math.atan2(target[0] - from[0], target[2] - from[2]);

export function createDefenseLineup(
  pose: PawnPose = "idle",
  withBadges = false,
  team: PawnTeam = "defense"
): PawnActorPreset[] {
  const p = STADIUM_DEFENSE_COORDS;
  const defs: Array<{
    key: keyof typeof p;
    role: PawnRole;
    label: string;
    rotY: number;
    hasBall?: boolean;
  }> = [
    { key: "P", role: "pitcher", label: "1 投手 P", rotY: 0, hasBall: true },
    { key: "C", role: "catcher", label: "2 捕手 C", rotY: Math.PI },
    { key: "1B", role: "fielder", label: "3 一垒手 1B", rotY: -Math.PI * 0.25 },
    { key: "2B", role: "fielder", label: "4 二垒手 2B", rotY: -Math.PI * 0.1 },
    { key: "3B", role: "fielder", label: "5 三垒手 3B", rotY: Math.PI * 0.25 },
    { key: "SS", role: "fielder", label: "6 游击手 SS", rotY: Math.PI * 0.1 },
    { key: "LF", role: "fielder", label: "7 左外野 LF", rotY: Math.PI * 0.18 },
    { key: "CF", role: "fielder", label: "8 中外野 CF", rotY: 0 },
    { key: "RF", role: "fielder", label: "9 右外野 RF", rotY: -Math.PI * 0.18 },
  ];

  return defs.map((d) => ({
    id: `def-${d.key}`,
    role: d.role,
    team,
    position: toTuple(p[d.key]),
    rotationY: d.rotY,
    pose,
    hasBall: d.hasBall,
    badge: withBadges ? d.label : undefined,
  }));
}

export const BATTER_ACTOR: PawnActorPreset = {
  id: "batter",
  role: "batter",
  team: "offense",
  position: BATTER_RIGHT_TUPLE,
  rotationY: Math.PI * 0.5,
  pose: "action",
};
