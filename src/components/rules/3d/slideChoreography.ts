import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import type { PawnPose, PawnRole, PawnTeam } from "@/components/characters/3d";
import type { ComicPanelId } from "@/data/rules";
import type { PitchTypeId } from "@/lib/games/types";

export interface PawnActorPreset {
  id: string;
  role: PawnRole;
  team: PawnTeam;
  position: [number, number, number];
  rotationY: number;
  pose: PawnPose;
  hasBall?: boolean;
  hasCap?: boolean;
  hasGlove?: boolean;
  badge?: string;
  badgeKind?: "actor" | "actor-offense" | "actor-defense" | "actor-umpire" | "umpire-speech";
}

export interface PitchSequenceStep {
  pitchType?: PitchTypeId;
  targetOffsetX: number;
  targetOffsetY?: number;
  curveBreakX?: number;
  curveBreakY?: number;
  swingMiss?: boolean;
  hitBatter?: boolean;
  umpirePose?: "ball" | "strike" | "walk" | "hbp";
  pitcherCapTip?: boolean;
  pitchStartU?: number;
  pitchEndU?: number;
  isStrike: boolean;
  umpireCall: string;
  strikeoutCall?: string;
  balls: number;
  strikes: number;
  outsAfter?: number;
}

export interface FlyOutStep {
  to: [number, number, number];
  apexHeight: number;
  catcherId: string;
  fielderMoves: Partial<Record<string, [number, number, number]>>;
  umpireCall: string;
  outsAfter: number;
  exitAllToDugout?: boolean;
}

export interface HighlightStep {
  kind: "single" | "homerun";
  to: [number, number, number];
  apexHeight: number;
  bounceTo?: [number, number, number];
  pickupActorId?: string;
  watchActorIds?: string[];
  hitsAfter: number;
  runsAfter: number;
}

export interface BallArcPreset {
  kind:
    | "pitch"
    | "hit"
    | "homerun"
    | "throw-to-1b"
    | "throw-to-2b"
    | "fly-out"
    | "foul"
    | "caught-stealing"
    | "tag-up";
  from: [number, number, number];
  to: [number, number, number];
  apexHeight: number;
  duration: number;
  color?: string;
  roundTrip?: boolean;
  batterSwingMiss?: boolean;
  pitchSequence?: PitchSequenceStep[];
  flyOutSequence?: FlyOutStep[];
  highlightSequence?: HighlightStep[];
  bounceTo?: [number, number, number];
  bounceApex?: number;
  relayThrowTo?: [number, number, number];
  relay2ThrowTo?: [number, number, number];
  relayDuration?: number;
  relayPivotDuration?: number;
  relay2Duration?: number;
  pickupActorId?: string;
  chaseActorIds?: string[];
  watchActorIds?: string[];
  hitU?: number;
  cycleDuration?: number;
}

export interface RunnerPathPreset {
  waypoints: [number, number, number][];
  duration: number;
  team?: PawnTeam;
  badge?: string;
  startU?: number;
  arriveU?: number;
  celebrateUntilU?: number;
  celebrateWhileRunning?: boolean;
  exitTo?: [number, number, number];
}

export interface ActorPathPreset {
  waypoints: [number, number, number][];
  startU: number;
  endU: number;
  lookAtEnd?: [number, number, number];
  pickupBallAtEnd?: boolean;
  catchAtRelayEnd?: boolean;
  tagAtRelayEnd?: boolean;
  catchAtRelay2End?: boolean;
  relayPivotTo?: [number, number, number];
  throwAtPickup?: [number, number, number];
  dropBatOnStart?: boolean;
  hideAtEnd?: boolean;
  exitAfter?: { startU: number; endU: number; to: [number, number, number] };
}

export interface SlideChoreography {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  mobileCameraPos?: [number, number, number];
  mobileCameraTarget?: [number, number, number];
  cameraIntro?: {
    fromPos: [number, number, number];
    fromTarget: [number, number, number];
    holdSeconds?: number;
    durationSeconds?: number;
  };
  actors: PawnActorPreset[];
  showStrikeZone?: boolean | "prism" | "grid";
  highlightFanField?: boolean;
  highlightBases?: ("home" | "first" | "second" | "third" | "mound")[];
  highlightSpot?: [number, number, number];
  highlightSpots?: [number, number, number][];
  highlightActorIds?: string[];
  highlightActorByTeam?: boolean;
  ballArc?: BallArcPreset;
  runnerPath?: RunnerPathPreset;
  actorPaths?: Record<string, ActorPathPreset>;
  dugoutExit?: { startU: number; endU: number };
  umpireOutCall?: boolean | string;
  umpireSafeCall?: boolean | string;
  signAnimation?: "catcher" | "coach";
  celebrateSafe?: boolean;
  celebrateBanner?: { main: string; sub: string };
  baseBadges?: Partial<Record<"home" | "first" | "second" | "third" | "mound", string>>;
  fieldBadges?: Array<{ id: string; label: string; position: [number, number, number] }>;
}

const v = (vec: { x: number; y: number; z: number }): [number, number, number] => [
  vec.x,
  vec.y,
  vec.z,
];

function createFullDefense(
  pose: PawnPose = "idle",
  withBadges = false,
  team: PawnTeam = "defense"
): PawnActorPreset[] {
  const p = FIELD_COORDS.positions;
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
    position: v(p[d.key]),
    rotationY: d.rotY,
    pose,
    hasBall: d.hasBall,
    badge: withBadges ? d.label : undefined,
  }));
}

const CORE_BATTERY: PawnActorPreset[] = [
  {
    id: "pitcher",
    role: "pitcher",
    team: "defense",
    position: v(FIELD_COORDS.mound),
    rotationY: 0,
    pose: "action",
    hasBall: true,
    badge: "投手",
  },
  {
    id: "catcher",
    role: "catcher",
    team: "defense",
    position: v(FIELD_COORDS.catcher),
    rotationY: Math.PI,
    pose: "action",
    badge: "捕手",
  },
  {
    id: "batter",
    role: "batter",
    team: "offense",
    position: v(FIELD_COORDS.batterRightBox),
    rotationY: Math.PI * 0.5,
    pose: "action",
    badge: "打者",
  },
];

const HOME_TUPLE: [number, number, number] = [0, 0, 0];
const FIRST_TUPLE: [number, number, number] = v(FIELD_COORDS.first);
const SECOND_TUPLE: [number, number, number] = v(FIELD_COORDS.second);
const THIRD_TUPLE: [number, number, number] = v(FIELD_COORDS.third);

export const SLIDE_CHOREOGRAPHY: Record<ComicPanelId, SlideChoreography> = {
  // ======================== Chapter 1: 棒球是怎么玩起来的 ========================
  catch: {
    cameraPos: [-0.71, 1.83, 4.41],
    cameraTarget: [0.09, 0.72, -1.8],
    actors: [
      {
        id: "p1",
        role: "fielder",
        team: "defense",
        position: v(FIELD_COORDS.mound),
        rotationY: 0,
        pose: "action",
        hasBall: true,
        badge: "甲",
      },
      {
        id: "p2",
        role: "fielder",
        team: "defense",
        position: [0, 0, 0.95],
        rotationY: Math.PI,
        pose: "action",
        badge: "乙",
      },
    ],
    ballArc: {
      kind: "pitch",
      from: [-0.46, 0.93, -4.03],
      to: [-0.44, 0.49, 0.55],
      apexHeight: 0.22,
      duration: 3.6,
      roundTrip: true,
    },
  },

  intruder: {
    cameraPos: [-0.71, 1.83, 4.41],
    cameraTarget: [0.09, 0.72, -1.8],
    actors: [
      {
        id: "pitcher",
        role: "pitcher",
        team: "defense",
        position: v(FIELD_COORDS.mound),
        rotationY: 0,
        pose: "action",
        hasBall: true,
        badge: "甲",
      },
      {
        id: "p2",
        role: "fielder",
        team: "defense",
        position: v(FIELD_COORDS.catcher),
        rotationY: Math.PI,
        pose: "action",
        badge: "乙",
      },
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
        badge: "打者",
      },
    ],
    ballArc: {
      kind: "hit",
      from: [0, 0.78, 0],
      to: [2.4, 0.05, -9.5],
      apexHeight: 2.8,
      duration: 1.45,
      cycleDuration: 3.6,
    },
  },

  duel: {
    cameraPos: [-0.71, 1.83, 4.41],
    cameraTarget: [0.09, 0.72, -1.8],
    actors: CORE_BATTERY.map((a) =>
      a.id === "pitcher"
        ? { ...a, badge: "甲" }
        : a.id === "catcher"
          ? { ...a, badge: "乙" }
          : a
    ),
    ballArc: {
      kind: "pitch",
      from: [0, 0.95, -4.2],
      to: [0, 0.72, 0.15],
      apexHeight: 0.05,
      duration: 1.16,
      batterSwingMiss: true,
    },
  },

  helpers: {
    cameraPos: [0, 12.48, 11.48],
    cameraTarget: [0, 0, -6.49],
    actors: [
      ...createFullDefense("idle", false),
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
    ],
    highlightActorIds: ["def-1B", "def-2B", "def-3B", "def-SS", "def-LF", "def-CF", "def-RF"],
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-5.4, 0.08, -10.4],
      apexHeight: 3.6,
      duration: 2.6,
      bounceTo: [-6.5, 0.08, -11.5],
      bounceApex: 0.85,
      pickupActorId: "def-LF",
    },
  },

  "square-run": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
    ],
    highlightBases: ["home", "first", "second", "third"],
    baseBadges: { home: "本垒（起点/终点）" },
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-3.6, 0.08, -13.2],
      apexHeight: 4.2,
      duration: 2.2,
      cycleDuration: 7.2,
      hitU: 0.16,
      bounceTo: [-4.2, 0.08, -14.6],
      bounceApex: 0.9,
      relayThrowTo: [-2.55, 0.78, -9.35],
      relay2ThrowTo: [0, 0.78, -0.35],
      relayDuration: 0.85,
      relayPivotDuration: 0.48,
      relay2Duration: 0.95,
    },
    actorPaths: {
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-4.2, 0, -14.6]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [-3.6, 0, -13.2],
        throwAtPickup: [-2.55, 0, -9.35],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-1.6, 0, -15.6]],
        startU: 0.18,
        endU: 0.38,
        lookAtEnd: [-4.2, 0, -14.6],
      },
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-2.55, 0, -9.35]],
        startU: 0.24,
        endU: 0.38,
        lookAtEnd: [-4.2, 0, -14.6],
        catchAtRelayEnd: true,
        relayPivotTo: [0, 0, -0.35],
      },
      "def-C": {
        waypoints: [v(FIELD_COORDS.catcher), [0, 0, -0.35]],
        startU: 0.4,
        endU: 0.54,
        lookAtEnd: [-2.55, 0, -9.35],
        catchAtRelay2End: true,
      },
    },
    runnerPath: {
      waypoints: [
        v(FIELD_COORDS.batterRightBox),
        FIRST_TUPLE,
        SECOND_TUPLE,
        THIRD_TUPLE,
        HOME_TUPLE,
      ],
      duration: 7.2,
      startU: 0.19,
      arriveU: 0.64,
      celebrateUntilU: 0.86,
      exitTo: [-2.6, 0, 1.8],
      badge: "跑垒中",
    },
  },

  "three-bases": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: -Math.PI * 0.75,
        pose: "idle",
        badge: "一垒安全区",
      },
      {
        id: "r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: -Math.PI * 0.25,
        pose: "idle",
        badge: "二垒安全区",
      },
      {
        id: "r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: Math.PI * 0.25,
        pose: "idle",
        badge: "三垒安全区",
      },
    ],
    highlightBases: ["first", "second", "third"],
  },

  "teammate-drive": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "off-bat",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: [3.75, 0, -5.25],
        rotationY: Math.atan2(-3.75, 0.75),
        pose: "idle",
      },
      {
        id: "off-r3",
        role: "runner",
        team: "offense",
        position: [-3.75, 0, -3.75],
        rotationY: Math.atan2(3.75, -0.75),
        pose: "idle",
      },
    ],
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-5.8, 0.08, -9.2],
      apexHeight: 2.3,
      duration: 1.5,
      cycleDuration: 6.4,
      hitU: 0.16,
      bounceTo: [-6.1, 0.08, -9.7],
      bounceApex: 0.45,
    },
    actorPaths: {
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-6.1, 0, -9.9]],
        startU: 0.16,
        endU: 0.44,
        lookAtEnd: [0, 0, -9.0],
        pickupBallAtEnd: true,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.38,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-4.5, 0, -8.8]],
        startU: 0.16,
        endU: 0.52,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-4.2, 0, -12.4]],
        startU: 0.16,
        endU: 0.54,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.35, 0, -8.85]],
        startU: 0.16,
        endU: 0.48,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "off-bat": {
        waypoints: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE],
        startU: 0.22,
        endU: 0.62,
        lookAtEnd: [0, 0, -9.0],
        dropBatOnStart: true,
      },
      "off-r1": {
        waypoints: [[3.75, 0, -5.25], SECOND_TUPLE],
        startU: 0.24,
        endU: 0.545,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "off-r3": {
        waypoints: [[-3.75, 0, -3.75], HOME_TUPLE, [-2.6, 0, 1.8]],
        startU: 0.24,
        endU: 0.72,
        hideAtEnd: true,
      },
    },
  },

  "hit-far": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "batter-hr",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
      {
        id: "hr-r2",
        role: "runner",
        team: "offense",
        position: [-0.85, 0, -8.15],
        rotationY: Math.atan2(0.85, 3.65),
        pose: "idle",
      },
      {
        id: "hr-r3",
        role: "runner",
        team: "offense",
        position: [-3.75, 0, -3.75],
        rotationY: Math.atan2(3.75, -0.75),
        pose: "idle",
      },
    ],
    ballArc: {
      kind: "homerun",
      from: [0, 0.85, 0],
      to: [3.5, 0.5, -20.5],
      apexHeight: 7.4,
      duration: 1.725,
      cycleDuration: 9.2,
      hitU: 0.12,
      watchActorIds: ["def-LF", "def-CF", "def-RF"],
      color: "#F4A261",
    },
    actorPaths: {
      "hr-r3": {
        waypoints: [[-3.75, 0, -3.75], HOME_TUPLE, [-2.6, 0, 1.8]],
        startU: 0.17,
        endU: 0.45,
        hideAtEnd: true,
      },
      "hr-r2": {
        waypoints: [[-0.85, 0, -8.15], THIRD_TUPLE, HOME_TUPLE, [-2.6, 0, 1.8]],
        startU: 0.17,
        endU: 0.62,
        hideAtEnd: true,
      },
    },
    runnerPath: {
      waypoints: [
        v(FIELD_COORDS.batterRightBox),
        FIRST_TUPLE,
        SECOND_TUPLE,
        THIRD_TUPLE,
        HOME_TUPLE,
      ],
      duration: 9.2,
      startU: 0.16,
      arriveU: 0.78,
      celebrateUntilU: 0.78,
      exitTo: [-2.6, 0, 1.8],
    },
  },

  uniforms: {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle", false, "defense").map((a) => ({
        ...a,
        badge: "防守方",
        badgeKind: "actor-defense" as const,
      })),
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
        badge: "进攻方",
        badgeKind: "actor-offense",
      },
      {
        id: "red-r2",
        role: "runner",
        team: "offense",
        position: [-0.85, 0, -8.15],
        rotationY: Math.atan2(0.85, 3.65),
        pose: "idle",
        badge: "进攻方",
        badgeKind: "actor-offense",
      },
      {
        id: "red-r3",
        role: "runner",
        team: "offense",
        position: [-3.75, 0, -3.75],
        rotationY: Math.atan2(3.75, -0.75),
        pose: "idle",
        badge: "进攻方",
        badgeKind: "actor-offense",
      },
      {
        id: "ump-home",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
        badge: "裁判",
        badgeKind: "actor-umpire",
      },
    ],
    highlightActorByTeam: true,
    highlightActorIds: [
      "def-P",
      "def-C",
      "def-1B",
      "def-2B",
      "def-3B",
      "def-SS",
      "def-LF",
      "def-CF",
      "def-RF",
      "batter",
      "red-r2",
      "red-r3",
      "ump-home",
    ],
  },

  "nine-innings": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    cameraIntro: {
      fromPos: [-0.37, 4.98, -4.03],
      fromTarget: [-0.08, 3.88, -15],
      holdSeconds: 1.4,
      durationSeconds: 2.2,
    },
    actors: [
      ...createFullDefense("idle", false, "offense"),
      {
        id: "batter",
        role: "batter",
        team: "defense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
      {
        id: "blue-r2",
        role: "runner",
        team: "defense",
        position: [-0.85, 0, -8.15],
        rotationY: Math.atan2(0.85, 3.65),
        pose: "idle",
      },
      {
        id: "blue-r3",
        role: "runner",
        team: "defense",
        position: [-3.75, 0, -3.75],
        rotationY: Math.atan2(3.75, -0.75),
        pose: "idle",
      },
    ],
  },

  "offense-vs-defense": {
    cameraPos: [0, 10.36, 8.95],
    cameraTarget: [0, 0, -5.22],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
    ],
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-1.3, 0.08, -4.2],
      apexHeight: 0.25,
      duration: 1.4,
      cycleDuration: 5.4,
      hitU: 0.16,
      bounceTo: [-2.6, 0.08, -8.2],
      bounceApex: 0.12,
      relayThrowTo: [4.15, 0.78, -4.55],
    },
    umpireOutCall: true,
    actorPaths: {
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-2.6, 0, -8.2]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [4.15, 0, -4.55],
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.15, 0, -4.55]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.35, 0, -8.85]],
        startU: 0.16,
        endU: 0.48,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [6.2, 0, -7.2]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: FIRST_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.6, 0, -9.6]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-2.8, 0, -12.0]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      batter: {
        waypoints: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE],
        startU: 0.22,
        endU: 0.68,
        lookAtEnd: [0, 0, -9.0],
        dropBatOnStart: true,
      },
    },
  },

  "win-and-mercy": {
    cameraPos: [0.01, 6.4, 9.32],
    cameraTarget: [0.33, 1.1, -5.6],
    actors: [
      // Left column (9 Red players) lined up perpendicular from home plate, facing right (defense cap, no gloves/bats)
      ...Array.from({ length: 9 }, (_, i) => ({
        id: `win-red-${i}`,
        role: "spectator" as const,
        team: "offense" as const,
        hasCap: true,
        position: [-1.25, 0, -1.0 - i * 0.78] as [number, number, number],
        rotationY: Math.PI * 0.5,
        pose: "idle" as const,
      })),
      // Right column (9 Blue players) lined up perpendicular from home plate, facing left (defense cap, no gloves/bats)
      ...Array.from({ length: 9 }, (_, i) => ({
        id: `win-blue-${i}`,
        role: "spectator" as const,
        team: "defense" as const,
        hasCap: true,
        position: [1.25, 0, -1.0 - i * 0.78] as [number, number, number],
        rotationY: -Math.PI * 0.5,
        pose: "idle" as const,
      })),
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: [0, 0, 1.2],
        rotationY: Math.PI,
        pose: "action",
        badge: "Game Set!",
      },
    ],
  },

  finale: {
    cameraPos: [-0.05, 4.6, 8.2],
    cameraTarget: [0, 1.0, -3.4],
    actors: [
      ...createFullDefense("celebrate"),
      {
        id: "champ",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI,
        pose: "celebrate",
      },
    ],
    celebrateSafe: true,
    celebrateBanner: {
      main: "CONGRATS!",
      sub: "恭喜看完「核心玩法」 继续推进吧！",
    },
  },

  // ======================== Chapter 2: 球场长啥样 & 9v9 怎么站 ========================
  "fan-field": {
    cameraPos: [0, 16.5, 13.5],
    cameraTarget: [0, 0, -8.0],
    actors: [],
    highlightFanField: true,
    baseBadges: { home: "90° 直角顶点" },
    fieldBadges: [
      { id: "infield", label: "内野", position: [0, 0.72, -5.8] },
      { id: "outfield", label: "外野", position: [0, 0.72, -13.6] },
      { id: "fair-extend", label: "界内扇形无限延伸", position: [0, 0.72, -17.8] },
    ],
  },

  "four-bases": {
    cameraPos: [0, 10.5, 7.5],
    cameraTarget: [0, 0, -4.5],
    actors: [],
    highlightBases: ["home", "first", "second", "third", "mound"],
    baseBadges: {
      home: "本垒",
      first: "一垒",
      second: "二垒",
      third: "三垒",
      mound: "投手丘",
    },
  },

  "lineup-9v4": {
    cameraPos: [0, 9.87, 13.63],
    cameraTarget: [0, 0.2, -7],
    actors: [
      ...createFullDefense("idle", true).map((a) => ({
        ...a,
        badgeKind: "actor-defense" as const,
      })),
      {
        id: "bat-1",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
        badge: "打者",
        badgeKind: "actor-offense",
      },
      {
        id: "r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: -Math.PI * 0.75,
        pose: "idle",
        badge: "跑垒员",
        badgeKind: "actor-offense",
      },
      {
        id: "r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: -Math.PI * 0.25,
        pose: "idle",
        badge: "跑垒员",
        badgeKind: "actor-offense",
      },
      {
        id: "r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: Math.PI * 0.25,
        pose: "idle",
        badge: "跑垒员",
        badgeKind: "actor-offense",
      },
      {
        id: "ump-home",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
        badge: "主审裁判",
        badgeKind: "actor",
      },
    ],
  },

  "force-play": {
    cameraPos: [6.8, 5.6, 5.8],
    cameraTarget: [0.8, 0.4, -5.0],
    actors: [
      ...createFullDefense("idle"),
      {
        id: "r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: -Math.PI * 0.75,
        pose: "idle",
        badge: "被强迫推进到二垒",
      },
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
        badge: "必须冲向一垒",
      },
    ],
    highlightBases: ["first", "second"],
    baseBadges: { first: "1个垒只能站1人" },
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-1.3, 0.08, -4.2],
      apexHeight: 0.25,
      duration: 1.4,
      cycleDuration: 5.4,
      hitU: 0.16,
      bounceTo: [-2.6, 0.08, -8.2],
      bounceApex: 0.12,
      relayThrowTo: [-0.2, 0.78, -8.9],
    },
    actorPaths: {
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-2.6, 0, -8.2]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [-0.2, 0, -8.9],
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.2, 0, -8.9]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.15, 0, -4.55]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [6.2, 0, -7.2]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: FIRST_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.6, 0, -9.6]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-2.8, 0, -12.0]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      r1: {
        waypoints: [FIRST_TUPLE, SECOND_TUPLE],
        startU: 0.2,
        endU: 0.56,
        lookAtEnd: [-4.5, 0, -4.5],
      },
      batter: {
        waypoints: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE],
        startU: 0.22,
        endU: 0.68,
        lookAtEnd: [0, 0, -9.0],
        dropBatOnStart: true,
      },
    },
  },

  "field-finale": {
    cameraPos: [-0.05, 4.6, 8.2],
    cameraTarget: [0, 1.0, -3.4],
    actors: [
      ...createFullDefense("celebrate"),
      {
        id: "champ",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI,
        pose: "celebrate",
      },
    ],
    highlightBases: ["home", "first", "second", "third"],
    celebrateSafe: true,
    celebrateBanner: {
      main: "CONGRATS!",
      sub: "恭喜看完「球场阵型」 继续推进吧！",
    },
  },

  // ======================== Chapter 3: 好坏球与 4 种出局大法 ========================
  "strike-zone": {
    cameraPos: [2.84, 1.96, 4.68],
    cameraTarget: [-0.02, 0.53, -0.38],
    actors: [
      ...CORE_BATTERY.map((a) => ({ ...a, badge: undefined })),
      ...createFullDefense("idle", false).filter((a) => a.id !== "def-P" && a.id !== "def-C"),
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
    ],
    showStrikeZone: true,
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.36, 0.15],
      apexHeight: 0.05,
      duration: 1.16,
      cycleDuration: 7.2,
      pitchSequence: [
        {
          targetOffsetX: 0.26,
          targetOffsetY: -0.33,
          swingMiss: false,
          isStrike: true,
          umpireCall: "Strike!",
          balls: 0,
          strikes: 1,
        },
        {
          targetOffsetX: 1.05,
          targetOffsetY: -0.06,
          swingMiss: false,
          isStrike: false,
          umpireCall: "Ball",
          balls: 1,
          strikes: 1,
        },
        {
          targetOffsetX: 0.7,
          targetOffsetY: -0.1,
          swingMiss: true,
          isStrike: true,
          umpireCall: "Strike!",
          balls: 1,
          strikes: 2,
        },
      ],
    },
  },

  "foul-battle": {
    cameraPos: [4.6, 3.2, 4.4],
    cameraTarget: [-1.8, 0.75, -3.2],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
    ],
    ballArc: {
      kind: "foul",
      from: [0, 0.8, 0],
      to: [-8.6, 0.06, -5.8],
      bounceTo: [-11.2, 0.045, -7.0],
      apexHeight: 2.6,
      duration: 1.25,
      hitU: 0.22,
      cycleDuration: 4.8,
      chaseActorIds: ["def-3B", "def-LF"],
      color: "#F4A261",
    },
  },

  "walk-hbp": {
    cameraPos: [4.88, 4.44, 6.63],
    cameraTarget: [0.26, 0.69, -3.08],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], id: "batter", badge: undefined },
      { ...CORE_BATTERY[2], id: "batter-2", badge: undefined },
    ],
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.52, 1.1],
      apexHeight: 0.08,
      duration: 1.0,
      cycleDuration: 10.0,
      pitchSequence: [
        // 1. 3-0 -> Ball 4 wide outside -> Walk to 1B
        {
          targetOffsetX: 0.95,
          targetOffsetY: -0.05,
          pitchStartU: 0.06,
          pitchEndU: 0.2,
          umpirePose: "walk",
          isStrike: false,
          umpireCall: "BALL FOUR!",
          balls: 3,
          strikes: 0,
        },
        // 2. 1B occupied, 0-0 -> Hit By Pitch -> Pitcher tips cap -> Both runners advance
        {
          targetOffsetX: -0.62,
          targetOffsetY: 0.08,
          pitchStartU: 0.06,
          pitchEndU: 0.19,
          hitBatter: true,
          umpirePose: "hbp",
          pitcherCapTip: true,
          isStrike: true,
          umpireCall: "DEAD BALL!",
          balls: 0,
          strikes: 0,
        },
      ],
    },
  },

  "three-outs": {
    cameraPos: [4.88, 4.44, 6.63],
    cameraTarget: [0.26, 0.69, -3.08],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
    ],
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-1.3, 0.08, -4.2],
      apexHeight: 0.25,
      duration: 1.4,
      cycleDuration: 7.6,
      hitU: 0.12,
      bounceTo: [-2.6, 0.08, -8.2],
      bounceApex: 0.12,
      relayThrowTo: [4.15, 0.78, -4.55],
    },
    umpireOutCall: "3 OUT! CHANGE!",
    dugoutExit: { startU: 0.58, endU: 0.94 },
    actorPaths: {
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-2.6, 0, -8.2]],
        startU: 0.12,
        endU: 0.26,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [4.15, 0, -4.55],
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.15, 0, -4.55]],
        startU: 0.12,
        endU: 0.26,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.12,
        endU: 0.28,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.35, 0, -8.85]],
        startU: 0.12,
        endU: 0.36,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [6.2, 0, -7.2]],
        startU: 0.12,
        endU: 0.42,
        lookAtEnd: FIRST_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.6, 0, -9.6]],
        startU: 0.12,
        endU: 0.42,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-2.8, 0, -12.0]],
        startU: 0.12,
        endU: 0.42,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      batter: {
        waypoints: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE],
        startU: 0.16,
        endU: 0.48,
        lookAtEnd: [0, 0, -9.0],
        dropBatOnStart: true,
      },
    },
  },

  "strikeout": {
    cameraPos: [2.84, 1.96, 4.68],
    cameraTarget: [-0.02, 0.53, -0.38],
    actors: [
      ...CORE_BATTERY.map((a) => ({ ...a, badge: undefined })),
      ...createFullDefense("idle", false).filter((a) => a.id !== "def-P" && a.id !== "def-C"),
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
    ],
    showStrikeZone: "grid",
    ballArc: {
      kind: "pitch",
      from: [0, 0.72, -4.25],
      to: [0, 0.36, 0.9],
      apexHeight: 0,
      duration: 1.16,
      cycleDuration: 11.4,
      pitchSequence: [
        // 1. Fastball cleanly through the heart of the strike zone -> Strike!
        {
          targetOffsetX: 0.26,
          targetOffsetY: -0.06,
          pitchStartU: 0.14,
          pitchEndU: 0.44,
          swingMiss: false,
          isStrike: true,
          umpireCall: "Strike!",
          balls: 0,
          strikes: 1,
        },
        // 2. 12-6 vertical curveball dropping into lower-middle heart -> Strike 2!
        {
          targetOffsetX: 0.0,
          targetOffsetY: -0.22,
          curveBreakX: 0.0,
          curveBreakY: 0.65,
          pitchStartU: 0.14,
          pitchEndU: 0.44,
          swingMiss: false,
          isStrike: true,
          umpireCall: "Strike 2!",
          balls: 0,
          strikes: 2,
        },
        // 3. Outside-middle chase ball -> batter swings & misses -> Strike 3! -> Batter out!
        {
          targetOffsetX: 0.52,
          targetOffsetY: -0.08,
          pitchStartU: 0.14,
          pitchEndU: 0.44,
          swingMiss: true,
          isStrike: true,
          umpireCall: "Strike 3!",
          strikeoutCall: "Batter out!",
          balls: 0,
          strikes: 3,
          outsAfter: 1,
        },
      ],
    },
  },

  "fly-out": {
    cameraPos: [-0.15, 7.5, 10.91],
    cameraTarget: [-0.06, 0.37, -6.82],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], id: "batter", badge: undefined },
      { ...CORE_BATTERY[2], id: "batter-2", badge: undefined },
      { ...CORE_BATTERY[2], id: "batter-3", badge: undefined },
    ],
    ballArc: {
      kind: "fly-out",
      from: [0, 0.8, 0],
      to: [-2.6, 0.85, -14.0],
      apexHeight: 5.2,
      duration: 2.2,
      cycleDuration: 16.5,
      flyOutSequence: [
        // Out 1: Outfield fly ball to Left-Center (closer to CF; LF & RF back up)
        {
          to: [-2.6, 0.94, -14.0],
          apexHeight: 7.2,
          catcherId: "def-CF",
          fielderMoves: {
            "def-LF": [-4.4, 0, -13.6],
            "def-RF": [3.2, 0, -13.8],
            "def-SS": [-1.8, 0, -10.5],
            "def-2B": [-0.35, 0, -8.85],
            "def-3B": [-4.6, 0, -4.9],
            "def-1B": [4.2, 0, -5.0],
          },
          umpireCall: "OUT!",
          outsAfter: 1,
        },
        // Out 2: Infield pop-up to SS
        {
          to: [-2.4, 0.94, -7.2],
          apexHeight: 11.5,
          catcherId: "def-SS",
          fielderMoves: {
            "def-3B": [-3.8, 0, -6.2],
            "def-2B": [-0.38, 0, -8.62],
            "def-LF": [-5.5, 0, -10.5],
            "def-CF": [-0.8, 0, -12.5],
            "def-1B": [4.3, 0, -4.8],
            "def-RF": [6.2, 0, -11.0],
          },
          umpireCall: "OUT!",
          outsAfter: 2,
        },
        // Out 3: 3B-side foul fly out handled by 3B -> 3 OUT! CHANGE!
        {
          to: [-6.8, 0.94, -4.6],
          apexHeight: 10.5,
          catcherId: "def-3B",
          fielderMoves: {
            "def-SS": [-4.2, 0, -6.8],
            "def-LF": [-6.8, 0, -8.6],
            "def-2B": [1.2, 0, -8.2],
            "def-1B": [4.3, 0, -4.8],
            "def-CF": [-2.2, 0, -13.8],
            "def-RF": [6.4, 0, -11.4],
          },
          umpireCall: "3 OUT! CHANGE!",
          outsAfter: 0,
          exitAllToDugout: true,
        },
      ],
    },
  },

  "tag-out": {
    cameraPos: [-0.15, 7.5, 10.91],
    cameraTarget: [-0.06, 0.37, -6.82],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
    ],
    highlightBases: ["first", "second"],
    ballArc: {
      kind: "caught-stealing",
      from: [0, 0.92, -4.25],
      to: [0, 0.55, 0.78],
      apexHeight: 0.1,
      duration: 0.56,
      cycleDuration: 6.8,
      hitU: 0.24,
      relayThrowTo: [0.18, 0.72, -9.05],
    },
    umpireOutCall: true,
    actorPaths: {
      "off-r1": {
        waypoints: [FIRST_TUPLE, [0.58, 0, -8.62]],
        startU: 0.15,
        endU: 0.53,
        lookAtEnd: SECOND_TUPLE,
        exitAfter: { startU: 0.65, endU: 0.94, to: [-5.8, 0, 0.2] },
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [0.18, 0, -9.05]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [0.12, 0, 0.35],
        catchAtRelayEnd: true,
        tagAtRelayEnd: true,
      },
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-0.95, 0, -9.85]],
        startU: 0.16,
        endU: 0.38,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.25, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [0.0, 0, -12.6]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [5.8, 0, -7.8]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.6, 0, -9.2]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
    },
  },

  "force-double-play": {
    cameraPos: [-0.15, 7.5, 10.91],
    cameraTarget: [-0.06, 0.37, -6.82],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
    ],
    highlightBases: ["first", "second"],
    ballArc: {
      kind: "hit",
      from: [0, 0.75, 0],
      to: [-1.3, 0.08, -4.2],
      apexHeight: 0.25,
      duration: 1.4,
      cycleDuration: 7.2,
      hitU: 0.14,
      bounceTo: [-2.6, 0.08, -8.2],
      bounceApex: 0.12,
      relayThrowTo: [-0.38, 0.78, -9.05],
      relay2ThrowTo: [4.15, 0.78, -4.55],
    },
    umpireOutCall: true,
    actorPaths: {
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-2.6, 0, -8.2]],
        startU: 0.14,
        endU: 0.26,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [-0.38, 0, -9.05],
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.38, 0, -9.05]],
        startU: 0.14,
        endU: 0.3,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
        relayPivotTo: [4.15, 0, -4.55],
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.15, 0, -4.55]],
        startU: 0.14,
        endU: 0.3,
        lookAtEnd: [-0.38, 0, -9.05],
        catchAtRelay2End: true,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.14,
        endU: 0.3,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [6.2, 0, -7.2]],
        startU: 0.14,
        endU: 0.44,
        lookAtEnd: FIRST_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.6, 0, -9.6]],
        startU: 0.14,
        endU: 0.44,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [-2.8, 0, -12.0]],
        startU: 0.14,
        endU: 0.44,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "off-r1": {
        waypoints: [FIRST_TUPLE, [0.45, 0, -8.55]],
        startU: 0.16,
        endU: 0.43,
        lookAtEnd: SECOND_TUPLE,
        exitAfter: { startU: 0.62, endU: 0.95, to: [-5.8, 0, 0.2] },
      },
      batter: {
        waypoints: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE],
        startU: 0.18,
        endU: 0.59,
        lookAtEnd: [0, 0, -9.0],
        dropBatOnStart: true,
        exitAfter: { startU: 0.62, endU: 0.95, to: [-5.8, 0, 0.2] },
      },
    },
  },

  "outs-finale": {
    cameraPos: [-0.05, 4.6, 8.2],
    cameraTarget: [0, 1.0, -3.4],
    actors: [
      ...createFullDefense("celebrate"),
      {
        id: "champ",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI,
        pose: "celebrate",
      },
    ],
    celebrateSafe: true,
    celebrateBanner: {
      main: "CONGRATS!",
      sub: "恭喜看完「好坏球与出局」 继续推进吧！",
    },
  },

  // ======================== Chapter 4: 高光名场面与场边暗号 ========================
  "hits-homerun": {
    cameraPos: [-0.02, 8.48, 10.64],
    cameraTarget: [-0.02, 1.09, -5.54],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "gs-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
      {
        id: "gs-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: Math.atan2(
          THIRD_TUPLE[0] - SECOND_TUPLE[0],
          THIRD_TUPLE[2] - SECOND_TUPLE[2]
        ),
        pose: "idle",
      },
      {
        id: "gs-r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: Math.atan2(-THIRD_TUPLE[0], -THIRD_TUPLE[2]),
        pose: "idle",
      },
    ],
    ballArc: {
      kind: "homerun",
      from: [0, 0.92, -4.25],
      to: [-2.5, 0.5, -20.5],
      apexHeight: 10.5,
      duration: 2.5,
      cycleDuration: 18.0,
      color: "#F4A261",
      highlightSequence: [
        // Case 1: Sharp liner over SS's head into left-center -> batter drops bat & sprints safely to 1B
        {
          kind: "single",
          to: [-2.4, 0.08, -12.8],
          apexHeight: 2.8,
          bounceTo: [-3.0, 0.06, -15.0],
          pickupActorId: "def-CF",
          hitsAfter: 1,
          runsAfter: 0,
        },
        // Case 2: Grand Slam (~45 deg launch) over left-center fence -> bases loaded runners + batter celebrate & exit!
        {
          kind: "homerun",
          to: [-2.5, 0.5, -20.5],
          apexHeight: 10.5,
          watchActorIds: ["def-LF", "def-CF", "def-RF"],
          hitsAfter: 2,
          runsAfter: 4,
        },
      ],
    },
  },

  stealing: {
    cameraPos: [3.74, 4.35, 8.17],
    cameraTarget: [0.26, 0.49, -4.71],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
    ],
    highlightBases: ["first", "second"],
    ballArc: {
      kind: "caught-stealing",
      from: [0, 0.92, -4.25],
      to: [0, 0.55, 0.78],
      apexHeight: 0.1,
      duration: 0.56,
      cycleDuration: 6.8,
      hitU: 0.24,
      relayThrowTo: [-0.18, 0.72, -8.62],
    },
    umpireSafeCall: "SAFE!",
    actorPaths: {
      "off-r1": {
        waypoints: [FIRST_TUPLE, SECOND_TUPLE],
        startU: 0.14,
        endU: 0.43,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-2B": {
        waypoints: [v(FIELD_COORDS.positions["2B"]), [-0.18, 0, -8.62]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [0.12, 0, 0.35],
        catchAtRelayEnd: true,
        tagAtRelayEnd: true,
      },
      "def-SS": {
        waypoints: [v(FIELD_COORDS.positions.SS), [-0.95, 0, -9.85]],
        startU: 0.16,
        endU: 0.38,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-1B": {
        waypoints: [v(FIELD_COORDS.positions["1B"]), [4.25, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-3B": {
        waypoints: [v(FIELD_COORDS.positions["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-LF": {
        waypoints: [v(FIELD_COORDS.positions.LF), [-5.8, 0, -10.8]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-CF": {
        waypoints: [v(FIELD_COORDS.positions.CF), [0.0, 0, -12.6]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-RF": {
        waypoints: [v(FIELD_COORDS.positions.RF), [5.8, 0, -7.8]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
    },
  },

  "tag-up": {
    cameraPos: [-3.5, 3.95, 8.36],
    cameraTarget: [-0.13, 0.7, -4.91],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "off-r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: Math.atan2(-THIRD_TUPLE[0], -THIRD_TUPLE[2]),
        pose: "idle",
      },
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
    ],
    ballArc: {
      kind: "tag-up",
      from: [0, 0.92, -4.25],
      to: [-6.4, 0.94, -12.6],
      apexHeight: 3.8,
      duration: 1.9,
      cycleDuration: 7.8,
      hitU: 0.14,
      relayThrowTo: [-0.18, 0.65, -0.45],
      pickupActorId: "def-LF",
    },
    umpireSafeCall: "SAFE!",
  },

  "catcher-signs": {
    cameraPos: [2.23, 1.65, -7.42],
    cameraTarget: [-1.21, 0.38, 0.42],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
      {
        id: "off-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: Math.atan2(
          THIRD_TUPLE[0] - SECOND_TUPLE[0],
          THIRD_TUPLE[2] - SECOND_TUPLE[2]
        ),
        pose: "idle",
      },
    ],
    highlightSpot: v(FIELD_COORDS.catcher),
    signAnimation: "catcher",
  },

  "coach-signs": {
    cameraPos: [-9.94, 2.6, -1.64],
    cameraTarget: [-4.41, 1.2, -2.82],
    actors: [
      ...createFullDefense("idle", false),
      { ...CORE_BATTERY[2], badge: undefined },
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: v(FIELD_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
      {
        id: "off-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: Math.atan2(
          SECOND_TUPLE[0] - FIRST_TUPLE[0],
          SECOND_TUPLE[2] - FIRST_TUPLE[2]
        ),
        pose: "idle",
      },
      {
        id: "off-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: Math.atan2(
          THIRD_TUPLE[0] - SECOND_TUPLE[0],
          THIRD_TUPLE[2] - SECOND_TUPLE[2]
        ),
        pose: "idle",
      },
      {
        id: "coach-3b",
        role: "fielder",
        team: "offense",
        position: [-5.6, 0, -3.2],
        rotationY: Math.PI * 0.45,
        pose: "idle",
        hasGlove: false,
        badge: "三垒指导教练",
      },
    ],
    highlightSpot: [-5.6, 0, -3.2],
    highlightSpots: [v(FIELD_COORDS.batterRightBox), FIRST_TUPLE, SECOND_TUPLE],
    signAnimation: "coach",
  },

  "highlights-finale": {
    cameraPos: [-0.05, 4.6, 8.2],
    cameraTarget: [0, 1.0, -3.4],
    actors: [
      ...createFullDefense("celebrate", false),
      {
        id: "champ",
        role: "batter",
        team: "offense",
        position: v(FIELD_COORDS.batterRightBox),
        rotationY: Math.PI,
        pose: "celebrate",
      },
    ],
    celebrateSafe: true,
    celebrateBanner: {
      main: "CONGRATS!",
      sub: "恭喜学完棒球全部核心规则！",
    },
  },
};
