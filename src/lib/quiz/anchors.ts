import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import type {
  PositionRef,
  QuizActorSpec,
  QuizAnchorName,
  QuizCameraConfig,
  QuizCameraPreset,
  QuizDefensePreset,
} from "./types";

export const QUIZ_ANCHORS: Record<QuizAnchorName, readonly [number, number, number]> = {
  HOME: STADIUM_BASE_COORDS.home,
  "1B": STADIUM_BASE_COORDS.first,
  "2B": STADIUM_BASE_COORDS.second,
  "3B": STADIUM_BASE_COORDS.third,
  "1B_COVER": [4.15, 0, -4.55],
  "2B_COVER": [0, 0, -8.62],
  "3B_COVER": [-4.15, 0, -4.55],
  HOME_COVER: [-0.18, 0, -0.42],
  MOUND: STADIUM_BASE_COORDS.mound,
  BATTER_R: STADIUM_BASE_COORDS.batterRightBox,
  BATTER_L: STADIUM_BASE_COORDS.batterLeftBox,
  UMPIRE_HOME: STADIUM_BASE_COORDS.umpire,
  P: STADIUM_DEFENSE_COORDS.P,
  C: STADIUM_DEFENSE_COORDS.C,
  "1B_POS": STADIUM_DEFENSE_COORDS["1B"],
  "2B_POS": STADIUM_DEFENSE_COORDS["2B"],
  SS: STADIUM_DEFENSE_COORDS.SS,
  "3B_POS": STADIUM_DEFENSE_COORDS["3B"],
  LF: STADIUM_DEFENSE_COORDS.LF,
  CF: STADIUM_DEFENSE_COORDS.CF,
  RF: STADIUM_DEFENSE_COORDS.RF,
  "1B_LEAD": [3.85, 0, -5.15],
  "2B_LEAD": [-1.05, 0, -8.05],
  "3B_LEAD": [-3.85, 0, -3.85],
  "3B_FOUL_LEAD": [-4.95, 0, -3.95],
  SS_DEEP: [-3.5, 0, -9.6],
  LF_DEEP: [-8.8, 0, -14.8],
  CF_DEEP: [0, 0, -16.8],
  RF_DEEP: [8.8, 0, -14.8],
  LF_LINE: [-10.2, 0, -11.4],
  RF_LINE: [10.2, 0, -11.4],
  CUTOFF_SS: [-2.6, 0, -9.2],
  CUTOFF_1B: [2.6, 0, -6.2],
  CUTOFF_3B: [-2.4, 0, -5.6],
  INFIELD_IN_1B: [3.4, 0, -3.9],
  INFIELD_IN_2B: [1.5, 0, -6.9],
  INFIELD_IN_SS: [-1.5, 0, -6.9],
  INFIELD_IN_3B: [-3.4, 0, -3.9],
  DUGOUT_OFFENSE: [-6.4, 0, 0.4],
  DUGOUT_DEFENSE: [6.4, 0, 0.4],
};

export const QUIZ_CAMERA_PRESETS: Record<
  QuizCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0, 12.2, 11.2], target: [0, 0, -6.2] },
  infield: { pos: [0, 8.8, 7.2], target: [0, 0.2, -5.2] },
  home_plate: { pos: [2.5, 2.3, 4.2], target: [-0.2, 0.6, -1.0] },
  mound: { pos: [2.1, 3.3, 0.9], target: [0, 0.55, -4.6] },
  left_field: { pos: [-2.4, 9.6, 8.2], target: [-3.2, 0.2, -8.5] },
  right_field: { pos: [2.4, 9.6, 8.2], target: [3.2, 0.2, -8.5] },
};

export function isQuizAnchorName(value: unknown): value is QuizAnchorName {
  return typeof value === "string" && value in QUIZ_ANCHORS;
}

export function resolvePositionRef(ref: PositionRef): [number, number, number] {
  if (Array.isArray(ref)) {
    return [ref[0], ref[1], ref[2]];
  }
  if (typeof ref === "string") {
    const base = QUIZ_ANCHORS[ref];
    return [base[0], base[1], base[2]];
  }
  const base = QUIZ_ANCHORS[ref.anchor];
  const off = ref.offset ?? [0, 0, 0];
  return [base[0] + off[0], base[1] + off[1], base[2] + off[2]];
}

export function resolveCameraConfig(
  cfg?: QuizCameraConfig,
  fallbackPreset: QuizCameraPreset = "infield"
): {
  pos: [number, number, number];
  target: [number, number, number];
  mobilePos?: [number, number, number];
  mobileTarget?: [number, number, number];
} {
  const preset = QUIZ_CAMERA_PRESETS[cfg?.preset ?? fallbackPreset] ?? QUIZ_CAMERA_PRESETS.infield;
  return {
    pos: cfg?.pos ?? [...preset.pos],
    target: cfg?.target ?? [...preset.target],
    mobilePos: cfg?.mobilePos,
    mobileTarget: cfg?.mobileTarget,
  };
}

export function buildDefensePresetActors(preset: QuizDefensePreset = "standard"): QuizActorSpec[] {
  const pos1B: PositionRef =
    preset === "infield_in"
      ? "INFIELD_IN_1B"
      : preset === "dp_depth"
        ? [4.5, 0, -5.8]
        : preset === "guard_lines"
          ? [4.3, 0, -4.8]
          : "1B_POS";
  const pos2B: PositionRef =
    preset === "infield_in"
      ? "INFIELD_IN_2B"
      : preset === "dp_depth"
        ? [1.5, 0, -8.6]
        : "2B_POS";
  const posSS: PositionRef =
    preset === "infield_in"
      ? "INFIELD_IN_SS"
      : preset === "dp_depth"
        ? [-1.5, 0, -8.6]
        : "SS";
  const pos3B: PositionRef =
    preset === "infield_in"
      ? "INFIELD_IN_3B"
      : preset === "dp_depth"
        ? [-4.5, 0, -5.8]
        : preset === "guard_lines"
          ? [-4.3, 0, -4.8]
          : "3B_POS";

  return [
    { id: "def-P", role: "pitcher", team: "defense", at: "P", faceTo: "HOME", pose: "idle" },
    { id: "def-C", role: "catcher", team: "defense", at: "C", faceTo: "MOUND", pose: "action" },
    { id: "def-1B", role: "fielder", team: "defense", at: pos1B, faceTo: "HOME", pose: "idle" },
    { id: "def-2B", role: "fielder", team: "defense", at: pos2B, faceTo: "HOME", pose: "idle" },
    { id: "def-SS", role: "fielder", team: "defense", at: posSS, faceTo: "HOME", pose: "idle" },
    { id: "def-3B", role: "fielder", team: "defense", at: pos3B, faceTo: "HOME", pose: "idle" },
    { id: "def-LF", role: "fielder", team: "defense", at: "LF", faceTo: "HOME", pose: "idle" },
    { id: "def-CF", role: "fielder", team: "defense", at: "CF", faceTo: "HOME", pose: "idle" },
    { id: "def-RF", role: "fielder", team: "defense", at: "RF", faceTo: "HOME", pose: "idle" },
  ];
}
