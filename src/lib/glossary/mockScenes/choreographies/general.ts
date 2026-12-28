import {
  BATTER_ACTOR,
  createDefenseLineup,
  facePoint,
  FIRST_TUPLE,
  MOUND_TUPLE,
  PITCHER_TUPLE,
  SECOND_TUPLE,
  THIRD_TUPLE,
  type GlossaryChoreographyMap,
  type GlossaryScoreboardMap,
} from "./helpers";

export const GENERAL_CHOREOGRAPHIES: GlossaryChoreographyMap = {
  /** 3. 得点圈（RISP）：二垒和三垒亮起金色圈与站位跑者 */
  "glossary-risp": {
    cameraPos: [-0.15, 7.6, 8.8],
    cameraTarget: [-0.25, 0.5, -5.8],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: "机会轮到打者" },
      {
        id: "risp-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: Math.atan2(THIRD_TUPLE[0] - SECOND_TUPLE[0], THIRD_TUPLE[2] - SECOND_TUPLE[2]),
        pose: "action",
        badge: "得点圈（二垒）",
      },
      {
        id: "risp-r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: Math.atan2(-THIRD_TUPLE[0], -THIRD_TUPLE[2]),
        pose: "action",
        badge: "得点圈（三垒）",
      },
    ],
    highlightBases: ["second", "third"],
    highlightSpots: [SECOND_TUPLE, THIRD_TUPLE],
    fieldBadges: [
      { id: "risp-zone", label: "得点圈 RISP（一棒安打即可得分）", position: [-1.5, 1.35, -7.2] },
    ],
  },

  /** 满垒（Bases Loaded）：一、二、三垒全部亮起并站满跑者 */
  "glossary-bases-loaded": {
    cameraPos: [0, 8.8, 10.6],
    cameraTarget: [0, 0.5, -5.6],
    actors: [
      ...createDefenseLineup("idle", false),
      { ...BATTER_ACTOR, badge: "打者" },
      {
        id: "bl-r1",
        role: "runner",
        team: "offense",
        position: FIRST_TUPLE,
        rotationY: facePoint(FIRST_TUPLE, PITCHER_TUPLE),
        pose: "action",
        badge: "一垒跑者",
      },
      {
        id: "bl-r2",
        role: "runner",
        team: "offense",
        position: SECOND_TUPLE,
        rotationY: facePoint(SECOND_TUPLE, PITCHER_TUPLE),
        pose: "action",
        badge: "二垒跑者",
      },
      {
        id: "bl-r3",
        role: "runner",
        team: "offense",
        position: THIRD_TUPLE,
        rotationY: facePoint(THIRD_TUPLE, PITCHER_TUPLE),
        pose: "action",
        badge: "三垒跑者",
      },
    ],
    highlightBases: ["first", "second", "third"],
    highlightSpots: [FIRST_TUPLE, SECOND_TUPLE, THIRD_TUPLE],
  },

  /** 4. 牛棚（Bullpen）：镜头转向外野右侧界外牛棚热身区，两名牛棚投捕传接热身 */
  "glossary-bullpen": {
    cameraPos: [10.4, 3.2, -3.5],
    cameraTarget: [7.6, 0.75, -9.2],
    actors: [
      {
        id: "bp-pitcher",
        role: "pitcher",
        team: "defense",
        position: [7.8, 0, -11.4],
        rotationY: 0.18,
        pose: "action",
        hasBall: true,
        badge: "牛棚热身投手",
      },
      {
        id: "bp-catcher",
        role: "catcher",
        team: "defense",
        position: [8.4, 0, -7.2],
        rotationY: Math.PI + 0.18,
        pose: "action",
        badge: "牛棚蹲捕手",
      },
      {
        id: "mound-p",
        role: "fielder",
        team: "defense",
        position: MOUND_TUPLE,
        rotationY: 0,
        pose: "idle",
      },
    ],
    highlightSpots: [
      [7.8, 0, -11.4],
      [8.4, 0, -7.2],
    ],
    ballArc: {
      kind: "pitch",
      from: [7.8, 0.9, -11.4],
      to: [8.4, 0.56, -7.2],
      apexHeight: 0.25,
      duration: 1.5,
      roundTrip: true,
    },
    fieldBadges: [{ id: "bp-area", label: "外野牛棚热身区", position: [8.1, 1.8, -9.3] }],
  },

  /** 11. 全垒打标杆（Foul Pole）：干净空场俯视全景，直接高亮并标注左、右外野两根黄色全垒打标杆 */
  "glossary-foul-pole": {
    cameraPos: [0, 12.8, 12.2],
    cameraTarget: [0, 1.8, -11.5],
    mobileCameraPos: [0, 16.2, 18.8],
    mobileCameraTarget: [0, 2.2, -11.2],
    actors: [],
    highlightSpots: [
      [-13.19, 0.08, -13.19],
      [13.19, 0.08, -13.19],
    ],
    fieldBadges: [
      { id: "foul-pole-lf", label: "左外野全垒打标杆", position: [-13.19, 5.6, -13.19] },
      { id: "foul-pole-rf", label: "右外野全垒打标杆", position: [13.19, 5.6, -13.19] },
    ],
  },
};

export const GENERAL_SCOREBOARDS: GlossaryScoreboardMap = {};
