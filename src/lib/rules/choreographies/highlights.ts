import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import type { SlideChoreography } from "@/types/baseball";
import {
  CORE_BATTERY,
  createFullDefense,
  FIRST_TUPLE,
  HOME_TUPLE,
  SECOND_TUPLE,
  THIRD_TUPLE,
  toTuple,
} from "./basics";

export type HighlightsPanelId =
  | "hits-homerun"
  | "stealing"
  | "tag-up"
  | "catcher-signs"
  | "coach-signs"
  | "highlights-finale";

export const HIGHLIGHTS_CHOREOGRAPHIES: Record<HighlightsPanelId, SlideChoreography> = {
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
    fieldBadges: [
      {
        id: "run-scored-1",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.578,
        visibleUntilU: 0.616,
      },
      {
        id: "run-scored-2",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.653,
        visibleUntilU: 0.691,
      },
      {
        id: "run-scored-3",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.74,
        visibleUntilU: 0.778,
      },
      {
        id: "run-scored-4",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.826,
        visibleUntilU: 0.864,
      },
      {
        id: "run-scored-total",
        label: "累计得4分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-summary",
        visibleFromU: 0.876,
        visibleUntilU: 0.948,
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
        {
          kind: "single",
          to: [-2.4, 0.08, -12.8],
          apexHeight: 2.8,
          bounceTo: [-3.0, 0.06, -15.0],
          pickupActorId: "def-CF",
          hitsAfter: 1,
          runsAfter: 0,
        },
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
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["2B"]), [-0.18, 0, -8.62]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [0.12, 0, 0.35],
        catchAtRelayEnd: true,
        tagAtRelayEnd: true,
      },
      "def-SS": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.SS), [-0.95, 0, -9.85]],
        startU: 0.16,
        endU: 0.38,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-1B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["1B"]), [4.25, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-3B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.32,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-LF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.LF), [-5.8, 0, -10.8]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-CF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.CF), [0.0, 0, -12.6]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
      "def-RF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.RF), [5.8, 0, -7.8]],
        startU: 0.18,
        endU: 0.45,
        lookAtEnd: SECOND_TUPLE,
      },
    },
  },

  "tag-up": {
    cameraPos: [0, 6.8, 10.0],
    cameraTarget: [0, 0.7, -5.6],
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
        badge: "返回垒包",
        badgeKind: "actor-offense",
        badgeStartU: 0.14,
        badgeEndU: 0.665,
        badgeStages: [
          { startU: 0.24, label: "确认接杀" },
          { startU: 0.412, label: "冲向本垒" },
        ],
      },
      {
        id: "ump",
        role: "umpire",
        team: "umpire",
        position: toTuple(STADIUM_BASE_COORDS.umpire),
        rotationY: Math.PI,
        pose: "idle",
      },
    ],
    highlightActorIds: ["off-r3"],
    fieldBadges: [
      {
        id: "run-scored",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.666,
        visibleUntilU: 0.746,
      },
    ],
    ballArc: {
      kind: "tag-up",
      from: [0, 0.92, -4.25],
      to: [-6.4, 0.94, -12.6],
      apexHeight: 3.8,
      duration: 1.9,
      cycleDuration: 8.6,
      hitU: 0.14,
      relayThrowTo: [-0.18, 0.65, -0.45],
      relayDuration: 1.86,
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
        position: toTuple(STADIUM_BASE_COORDS.umpire),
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
    highlightSpot: toTuple(STADIUM_BASE_COORDS.catcher),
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
        position: toTuple(STADIUM_BASE_COORDS.umpire),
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
    highlightSpots: [toTuple(STADIUM_BASE_COORDS.batterRightBox), FIRST_TUPLE, SECOND_TUPLE],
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
