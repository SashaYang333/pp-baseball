import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import type { SlideChoreography } from "@/types/baseball";
import {
  createFullDefense,
  FIRST_TUPLE,
  SECOND_TUPLE,
  THIRD_TUPLE,
  toTuple,
} from "./basics";

export type FieldPanelId =
  | "fan-field"
  | "four-bases"
  | "lineup-9v4"
  | "force-play"
  | "field-finale";

export const FIELD_CHOREOGRAPHIES: Record<FieldPanelId, SlideChoreography> = {
  "fan-field": {
    cameraPos: [0, 16.5, 13.5],
    cameraTarget: [0, 0, -8.0],
    mobileCameraPos: [0, 23.5, 14.5],
    mobileCameraTarget: [0, 0, -8.8],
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        position: toTuple(STADIUM_BASE_COORDS.umpire),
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
        position: toTuple(STADIUM_BASE_COORDS.batterRightBox),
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
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS.SS), [-2.6, 0, -8.2]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-1.3, 0, -4.2],
        throwAtPickup: [-0.2, 0, -8.9],
      },
      "def-2B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["2B"]), [-0.2, 0, -8.9]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
        catchAtRelayEnd: true,
      },
      "def-1B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["1B"]), [4.15, 0, -4.55]],
        startU: 0.16,
        endU: 0.34,
        lookAtEnd: [-2.6, 0, -8.2],
      },
      "def-3B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["3B"]), [-4.45, 0, -4.65]],
        startU: 0.16,
        endU: 0.36,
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
      r1: {
        waypoints: [FIRST_TUPLE, SECOND_TUPLE],
        startU: 0.2,
        endU: 0.56,
        lookAtEnd: [-4.5, 0, -4.5],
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

  "field-finale": {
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
    highlightBases: ["home", "first", "second", "third"],
    celebrateSafe: true,
    celebrateBanner: {
      main: "CONGRATS!",
      sub: "恭喜看完「球场阵型」 继续推进吧！",
    },
  },
};
