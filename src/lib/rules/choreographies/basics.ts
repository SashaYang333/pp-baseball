import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import type {
  PawnActorPreset,
  PawnPose,
  PawnRole,
  PawnTeam,
  SlideChoreography,
} from "@/types/baseball";

export type BasicsPanelId =
  | "catch"
  | "intruder"
  | "hit-far"
  | "duel"
  | "helpers"
  | "square-run"
  | "three-bases"
  | "teammate-drive"
  | "uniforms"
  | "nine-innings"
  | "offense-vs-defense"
  | "win-and-mercy"
  | "finale";

export const toTuple = (coord: readonly [number, number, number]): [number, number, number] => [
  coord[0],
  coord[1],
  coord[2],
];

export const HOME_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.home);
export const FIRST_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.first);
export const SECOND_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.second);
export const THIRD_TUPLE: [number, number, number] = toTuple(STADIUM_BASE_COORDS.third);

export function createFullDefense(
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

export const CORE_BATTERY: PawnActorPreset[] = [
  {
    id: "pitcher",
    role: "pitcher",
    team: "defense",
    position: toTuple(STADIUM_BASE_COORDS.mound),
    rotationY: 0,
    pose: "action",
    hasBall: true,
    badge: "投手",
  },
  {
    id: "catcher",
    role: "catcher",
    team: "defense",
    position: toTuple(STADIUM_BASE_COORDS.catcher),
    rotationY: Math.PI,
    pose: "action",
    badge: "捕手",
  },
  {
    id: "batter",
    role: "batter",
    team: "offense",
    position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
    rotationY: Math.PI * 0.5,
    pose: "action",
    badge: "打者",
  },
];

export const BASICS_CHOREOGRAPHIES: Record<BasicsPanelId, SlideChoreography> = {
  catch: {
    cameraPos: [-0.71, 1.83, 4.41],
    cameraTarget: [0.09, 0.72, -1.8],
    actors: [
      {
        id: "p1",
        role: "fielder",
        team: "defense",
        position: toTuple(STADIUM_BASE_COORDS.mound),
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
        position: toTuple(STADIUM_BASE_COORDS.mound),
        rotationY: 0,
        pose: "action",
        hasBall: true,
        badge: "甲",
      },
      {
        id: "p2",
        role: "fielder",
        team: "defense",
        position: toTuple(STADIUM_BASE_COORDS.catcher),
        rotationY: Math.PI,
        pose: "action",
        badge: "乙",
      },
      {
        id: "batter",
        role: "batter",
        team: "offense",
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
        rotationY: Math.PI * 0.5,
        pose: "action",
      },
    ],
    highlightBases: ["home", "first", "second", "third"],
    baseBadges: { home: "本垒（起点/终点）" },
    fieldBadges: [
      {
        id: "run-scored",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.64,
        visibleUntilU: 0.735,
      },
    ],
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
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.LF), [-4.2, 0, -14.6]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [-3.6, 0, -13.2],
        throwAtPickup: [-2.55, 0, -9.35],
      },
      "def-CF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.CF), [-1.6, 0, -15.6]],
        startU: 0.18,
        endU: 0.38,
        lookAtEnd: [-4.2, 0, -14.6],
      },
      "def-SS": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.SS), [-2.55, 0, -9.35]],
        startU: 0.24,
        endU: 0.38,
        lookAtEnd: [-4.2, 0, -14.6],
        catchAtRelayEnd: true,
        relayPivotTo: [0, 0, -0.35],
      },
      "def-C": {
        waypoints: [toTuple(STADIUM_BASE_COORDS.catcher), [0, 0, -0.35]],
        startU: 0.4,
        endU: 0.54,
        lookAtEnd: [-2.55, 0, -9.35],
        catchAtRelay2End: true,
      },
    },
    runnerPath: {
      waypoints: [
        toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
    highlightActorIds: ["off-bat", "off-r3"],
    fieldBadges: [
      {
        id: "run-scored",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.48,
        visibleUntilU: 0.586,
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
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.LF), [-6.1, 0, -9.9]],
        startU: 0.16,
        endU: 0.44,
        lookAtEnd: [0, 0, -9.0],
        pickupBallAtEnd: true,
      },
      "def-3B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.38,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-SS": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.SS), [-4.5, 0, -8.8]],
        startU: 0.16,
        endU: 0.52,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-CF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.CF), [-4.2, 0, -12.4]],
        startU: 0.16,
        endU: 0.54,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "def-2B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["2B"]), [-0.35, 0, -8.85]],
        startU: 0.16,
        endU: 0.48,
        lookAtEnd: [-6.1, 0, -9.7],
      },
      "off-bat": {
        waypoints: [toTuple(STADIUM_BASE_COORDS.batterRightBox), FIRST_TUPLE],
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
    highlightActorIds: ["batter-hr", "hr-r2", "hr-r3"],
    fieldBadges: [
      {
        id: "run-scored-1",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.31,
        visibleUntilU: 0.385,
      },
      {
        id: "run-scored-2",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.47,
        visibleUntilU: 0.545,
      },
      {
        id: "run-scored-3",
        label: "得1分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-float",
        visibleFromU: 0.74,
        visibleUntilU: 0.815,
      },
      {
        id: "run-scored-total",
        label: "累计得3分",
        position: [HOME_TUPLE[0], 1.15, HOME_TUPLE[2]],
        kind: "score-summary",
        visibleFromU: 0.835,
        visibleUntilU: 0.975,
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
        toTuple(STADIUM_BASE_COORDS.batterRightBox),
        FIRST_TUPLE,
        SECOND_TUPLE,
        THIRD_TUPLE,
        HOME_TUPLE,
      ],
      duration: 9.2,
      startU: 0.16,
      arriveU: 0.74,
      celebrateUntilU: 0.74,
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.umpire),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.SS), [-2.6, 0, -8.2]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [4.15, 0, -4.55],
      },
      "def-1B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["1B"]), [4.15, 0, -4.55]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
      },
      "def-3B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.36,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-2B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["2B"]), [-0.35, 0, -8.85]],
        startU: 0.16,
        endU: 0.48,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-RF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.RF), [6.2, 0, -7.2]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: FIRST_TUPLE,
      },
      "def-LF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.LF), [-5.6, 0, -9.6]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-CF": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.CF), [-2.8, 0, -12.0]],
        startU: 0.16,
        endU: 0.56,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      batter: {
        waypoints: [toTuple(STADIUM_BASE_COORDS.batterRightBox), FIRST_TUPLE],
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
      ...Array.from({ length: 9 }, (_, i) => ({
        id: `win-red-${i}`,
        role: "spectator" as const,
        team: "offense" as const,
        hasCap: true,
        position: [-1.25, 0, -1.0 - i * 0.78] as [number, number, number],
        rotationY: Math.PI * 0.5,
        pose: "idle" as const,
      })),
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
        badge: "GAME SET!",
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
};
