import { STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import {
  BATTER_ACTOR,
  CATCHER_TUPLE,
  createDefenseLineup,
  SECOND_TUPLE,
  THIRD_TUPLE,
  toTuple,
  type GlossaryChoreographyMap,
  type GlossaryScoreboardMap,
} from "./helpers";

export const PITCHING_CHOREOGRAPHIES: GlossaryChoreographyMap = {
  /** 5. 暴投 / 捕逸（Wild Pitch / Passed Ball） */
  "glossary-wild-pitch": {
    cameraPos: [3.2, 4.6, 7.6],
    cameraTarget: [-0.8, 0.55, -2.8],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: undefined },
      {
        id: "off-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: Math.atan2(THIRD_TUPLE[0] - SECOND_TUPLE[0], THIRD_TUPLE[2] - SECOND_TUPLE[2]),
        pose: "idle",
        badge: "跑者趁机推进",
        badgeStartU: 0.18,
        badgeEndU: 0.92,
      },
    ],
    ballArc: {
      kind: "hit",
      noBatterSwing: true,
      from: [1.15, 0.46, 0.35],
      to: [1.95, 0.06, 1.85],
      apexHeight: 0,
      duration: 0.44,
      cycleDuration: 6.0,
      hitU: 0.16,
      bounceTo: [2.75, 0.06, 2.65],
      bounceApex: 0.28,
      bounceDuration: 0.68,
      multiBounce: true,
      pickupDelay: 0.92,
      relayDuration: 1.25,
      relayThrowTo: [-4.1, 0.72, -4.05],
    },
    actorPaths: {
      "def-C": {
        waypoints: [CATCHER_TUPLE, [2.52, 0, 2.42]],
        startU: 0.15,
        endU: 0.325,
        lookAtEnd: [-4.1, 0, -4.05],
        throwAtPickup: [-4.1, 0, -4.05],
      },
      "def-3B": {
        waypoints: [toTuple(STADIUM_DEFENSE_COORDS["3B"]), [-4.1, 0, -4.05]],
        startU: 0.2,
        endU: 0.295,
        lookAtEnd: [2.52, 0, 2.42],
        catchAtRelayEnd: true,
      },
      "off-r2": {
        waypoints: [SECOND_TUPLE, THIRD_TUPLE],
        startU: 0.16,
        endU: 0.514,
        lookAtEnd: THIRD_TUPLE,
      },
    },
  },

  /** 12. 四坏保送（BB） */
  "glossary-walk": {
    cameraPos: [4.88, 4.44, 6.63],
    cameraTarget: [0.26, 0.69, -3.08],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, id: "batter", badge: undefined },
    ],
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.52, 1.1],
      apexHeight: 0.08,
      duration: 1.0,
      cycleDuration: 5.5,
      pitchSequence: [
        {
          targetOffsetX: 0.95,
          targetOffsetY: -0.05,
          pitchStartU: 0.06,
          pitchEndU: 0.22,
          umpirePose: "walk",
          isStrike: false,
          umpireCall: "BALL FOUR!",
          balls: 3,
          strikes: 0,
        },
      ],
    },
  },

  /** 13. 触身球（HBP） */
  "glossary-hbp": {
    cameraPos: [4.88, 4.44, 6.63],
    cameraTarget: [0.26, 0.69, -3.08],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, id: "batter", badge: undefined },
    ],
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.52, 1.1],
      apexHeight: 0.08,
      duration: 1.0,
      cycleDuration: 5.8,
      pitchSequence: [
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

  /** 14. 挖地瓜（Pitch in the Dirt） */
  "glossary-pitch-in-the-dirt": {
    cameraPos: [3.6, 1.85, 2.95],
    cameraTarget: [-0.1, 0.48, -1.15],
    actors: [
      ...createDefenseLineup("idle", false).map((a) =>
        a.id === "pitcher"
          ? { ...a, badge: "指叉球下坠", badgeStartU: 0.08, badgeEndU: 0.42 }
          : a.id === "def-C"
            ? { ...a, badge: "捕手跪地挡球", badgeStartU: 0.24, badgeEndU: 0.88 }
            : a
      ),
      { ...BATTER_ACTOR, badge: undefined },
    ],
    ballArc: {
      kind: "hit",
      noBatterSwing: true,
      catcherBlockInDirt: true,
      from: [0, 0.05, -0.55],
      to: [0, 0.19, 0.76],
      apexHeight: 0.12,
      duration: 0.42,
      cycleDuration: 4.4,
      hitU: 0.26,
      bounceTo: [0.06, 0.05, 0.42],
      bounceApex: 0.04,
      pickupDelay: 2.0,
    },
  },

  /** 15. 投手板（Pitcher's Plate） */
  "glossary-pitchers-plate": {
    cameraPos: [0, 7.6, 2.2],
    cameraTarget: [0, 0.16, -4.5],
    actors: [],
    highlightSpots: [[0, 0.18, -4.5]],
    fieldBadges: [{ id: "pitchers-plate", label: "投手板", position: [0, 0.85, -4.5] }],
  },

  /** 16. 投手丘（Pitcher's Mound） */
  "glossary-pitchers-mound": {
    cameraPos: [0, 9.6, 3.8],
    cameraTarget: [0, 0.12, -4.5],
    actors: [],
    highlightBases: ["mound"],
    fieldBadges: [{ id: "pitchers-mound", label: "投手丘", position: [0, 0.9, -4.5] }],
  },

  /** 17. 好球带（Case 1：进带好球） */
  "glossary-strike-zone-strike": {
    cameraPos: [2.84, 1.96, 4.68],
    cameraTarget: [-0.02, 0.53, -0.38],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: undefined },
    ],
    showStrikeZone: "grid",
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.36, 0.15],
      apexHeight: 0.05,
      duration: 1.16,
      cycleDuration: 2.8,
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
      ],
    },
  },

  /** 18. 好球带（Case 2：偏出坏球） */
  "glossary-strike-zone-ball": {
    cameraPos: [2.84, 1.96, 4.68],
    cameraTarget: [-0.02, 0.53, -0.38],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: undefined },
    ],
    showStrikeZone: "grid",
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.36, 0.15],
      apexHeight: 0.05,
      duration: 1.16,
      cycleDuration: 2.8,
      pitchSequence: [
        {
          targetOffsetX: 1.05,
          targetOffsetY: -0.06,
          swingMiss: false,
          isStrike: false,
          umpireCall: "Ball",
          balls: 1,
          strikes: 0,
        },
      ],
    },
  },

  /** 19. 好球带（Case 3：挥棒落空） */
  "glossary-strike-zone-swing": {
    cameraPos: [2.84, 1.96, 4.68],
    cameraTarget: [-0.02, 0.53, -0.38],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: undefined },
    ],
    showStrikeZone: "grid",
    ballArc: {
      kind: "pitch",
      from: [0, 0.92, -4.25],
      to: [0, 0.36, 0.15],
      apexHeight: 0.05,
      duration: 1.16,
      cycleDuration: 2.8,
      pitchSequence: [
        {
          targetOffsetX: 0.7,
          targetOffsetY: -0.1,
          swingMiss: true,
          isStrike: true,
          umpireCall: "Strike!",
          balls: 0,
          strikes: 1,
        },
      ],
    },
  },
};

export const PITCHING_SCOREBOARDS: GlossaryScoreboardMap = {
  "glossary-wild-pitch": {
    active: true,
    balls: 1,
    strikes: 2,
    outs: 1,
    inning: 6,
    half: "TOP",
    awayInnings: [0, 0, 1, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-walk": {
    active: true,
    balls: 3,
    strikes: 0,
    outs: 0,
    inning: 3,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-hbp": {
    active: true,
    balls: 0,
    strikes: 0,
    outs: 0,
    inning: 3,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-pitch-in-the-dirt": {
    active: true,
    balls: 1,
    strikes: 2,
    outs: 1,
    inning: 5,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-strike-zone-strike": {
    active: true,
    balls: 0,
    strikes: 0,
    outs: 0,
    inning: 1,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-strike-zone-ball": {
    active: true,
    balls: 0,
    strikes: 0,
    outs: 0,
    inning: 1,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  "glossary-strike-zone-swing": {
    active: true,
    balls: 0,
    strikes: 0,
    outs: 0,
    inning: 1,
    half: "TOP",
    awayInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    homeInnings: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
};
