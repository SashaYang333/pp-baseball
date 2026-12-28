import type { PawnPose, PawnRole, PawnTeam } from "@/types/baseball";

export type QuizLevel = 1 | 2 | 3;

export type QuizTag = "rules" | "defense" | "baserunning" | "strategy";

export type QuizCameraPreset =
  | "overview"
  | "infield"
  | "home_plate"
  | "mound"
  | "left_field"
  | "right_field";

export type QuizDefensePreset =
  | "standard"
  | "infield_in"
  | "dp_depth"
  | "guard_lines";

export type QuizAnchorName =
  | "HOME"
  | "1B"
  | "2B"
  | "3B"
  | "1B_COVER"
  | "2B_COVER"
  | "3B_COVER"
  | "HOME_COVER"
  | "MOUND"
  | "BATTER_R"
  | "BATTER_L"
  | "UMPIRE_HOME"
  | "P"
  | "C"
  | "1B_POS"
  | "2B_POS"
  | "SS"
  | "3B_POS"
  | "LF"
  | "CF"
  | "RF"
  | "1B_LEAD"
  | "2B_LEAD"
  | "3B_LEAD"
  | "3B_FOUL_LEAD"
  | "SS_DEEP"
  | "LF_DEEP"
  | "CF_DEEP"
  | "RF_DEEP"
  | "LF_LINE"
  | "RF_LINE"
  | "CUTOFF_SS"
  | "CUTOFF_1B"
  | "CUTOFF_3B"
  | "INFIELD_IN_1B"
  | "INFIELD_IN_2B"
  | "INFIELD_IN_SS"
  | "INFIELD_IN_3B"
  | "DUGOUT_OFFENSE"
  | "DUGOUT_DEFENSE";

export type PositionRef =
  | QuizAnchorName
  | { anchor: QuizAnchorName; offset?: [number, number, number] }
  | [number, number, number];

export type BaseKey = "home" | "first" | "second" | "third" | "mound";

export interface QuizSituation {
  inning: number;
  half: "TOP" | "BOT";
  awayScore: number;
  homeScore: number;
  balls: number;
  strikes: number;
  outs: number;
  bases: {
    first: boolean;
    second: boolean;
    third: boolean;
  };
}

export interface QuizOption {
  id: "A" | "B" | "C" | "D";
  text: string;
  isCorrect: boolean;
  rebuttal: string;
}

export interface QuizExplanationStep {
  stepId: string;
  title: string;
  detail: string;
}

export interface QuizCameraConfig {
  preset?: QuizCameraPreset;
  pos?: [number, number, number];
  target?: [number, number, number];
  mobilePos?: [number, number, number];
  mobileTarget?: [number, number, number];
}

export interface QuizActorSpec {
  id: string;
  role: PawnRole;
  team: PawnTeam;
  at: PositionRef;
  faceTo?: PositionRef;
  pose?: PawnPose;
  hasBall?: boolean;
  hasGlove?: boolean;
  hasCap?: boolean;
  badge?: string;
  badgeKind?: "actor" | "actor-offense" | "actor-defense" | "actor-umpire";
  highlight?: boolean;
}

export type QuizActorAction =
  | "run"
  | "throw"
  | "swing"
  | "catch"
  | "tag"
  | "idle"
  | "celebrate"
  | "umpire-out"
  | "umpire-safe"
  | "umpire-foul";

export interface QuizActorMove {
  actorId: string;
  from?: PositionRef;
  to?: PositionRef;
  waypoints?: PositionRef[];
  faceTo?: PositionRef;
  startSec: number;
  durationSec: number;
  action?: QuizActorAction;
  endPose?: PawnPose;
  cadence?: number;
  dropBat?: boolean;
  pickupBallAtEnd?: boolean;
  hasBallDuring?: boolean;
  gloveBallAtEnd?: boolean;
  hideAtEnd?: boolean;
}

export interface QuizBallEvent {
  kind: "pitch" | "grounder" | "fly" | "liner" | "throw";
  from: PositionRef;
  to: PositionRef;
  startSec: number;
  durationSec: number;
  apex?: number;
  bounces?: number;
  color?: string;
}

export interface QuizGuideSpec {
  type: "dashed_arc" | "dashed_arrow" | "ground_ring" | "base_ring";
  from?: PositionRef;
  to?: PositionRef;
  at?: PositionRef;
  base?: BaseKey;
  apex?: number;
  color?: string;
  pulse?: boolean;
  label?: string;
  showWhen?: "always" | "frozen" | "active";
}

export interface QuizResolutionStep {
  stepId: string;
  durationSec: number;
  camera?: QuizCameraConfig;
  ballEvents?: QuizBallEvent[];
  actorMoves?: QuizActorMove[];
  guides?: QuizGuideSpec[];
  umpireCall?: {
    type: "out" | "safe" | "foul" | "dead";
    label: string;
    atSec?: number;
    actorId?: string;
  };
  scoreboardPatch?: {
    balls?: number;
    strikes?: number;
    outs?: number;
    awayScore?: number;
    homeScore?: number;
    bases?: {
      first: boolean;
      second: boolean;
      third: boolean;
    };
  };
  highlights?: {
    bases?: BaseKey[];
    actors?: string[];
  };
  celebrate?: boolean;
}

export interface QuizQuestionItem {
  schemaVersion: "1.0";
  id: string;
  level: QuizLevel;
  tags: QuizTag[];
  ruleStandard: "OBR";
  title: string;
  situationSummary: string;
  situation: QuizSituation;
  question: {
    perspectiveRole: string;
    prompt: string;
    options: [QuizOption, QuizOption, QuizOption, QuizOption];
  };
  explanation: {
    summary: string;
    keyTakeaway: string;
    pitfall: string;
    relatedRuleSlideId?: string;
    relatedRuleLabel?: string;
    steps: QuizExplanationStep[];
  };
  scene: {
    defaultCamera: QuizCameraConfig;
    defensePreset?: QuizDefensePreset;
    showStrikeZone?: boolean | "prism" | "grid";
    actors: QuizActorSpec[];
    actorOverrides?: Record<string, Partial<Omit<QuizActorSpec, "id">>>;
    promptPhase: {
      mode: "freeze_play" | "static_diagram";
      durationSec: number;
      freezeAtSec: number;
      ballEvents?: QuizBallEvent[];
      actorMoves?: QuizActorMove[];
      guides?: QuizGuideSpec[];
    };
    resolutionPhase: {
      steps: QuizResolutionStep[];
    };
  };
}

export interface QuizLevelSummary {
  level: QuizLevel;
  slug: string;
  name: string;
  subtitle: string;
  audience: string;
  count: number;
  highlights: string[];
  items: Array<{
    id: string;
    title: string;
    tags: QuizTag[];
    situationSummary: string;
  }>;
}

export interface QuizCatalogResponse {
  schemaVersion: "1.0";
  ruleStandard: "OBR";
  ruleStandardLabel: string;
  ruleNotice: string;
  totalCount: number;
  levels: QuizLevelSummary[];
}

export interface QuizQuestionsResponse {
  schemaVersion: "1.0";
  ruleStandard: "OBR";
  level: QuizLevel;
  questions: QuizQuestionItem[];
  invalidCount?: number;
}

export const QUIZ_LEVEL_META: Record<
  QuizLevel,
  {
    level: QuizLevel;
    slug: string;
    name: string;
    subtitle: string;
    audience: string;
    accentColor: string;
    badgeClass: string;
    highlights: string[];
  }
> = {
  1: {
    level: 1,
    slug: "level-1",
    name: "小白入门",
    subtitle: "刚看完 3D 规则沙盘？把基本规则变成场上直觉",
    audience: "刚看完规则页的新人 · 建立“真看懂了”的正反馈",
    accentColor: "#10B981",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    highlights: ["封杀 vs 触杀", "飞球接杀回垒", "两出局跑垒", "界内外滚球"],
  },
  2: {
    level: 2,
    slug: "level-2",
    name: "初窥门径",
    subtitle: "看懂转播里“为什么传这里、为什么不直接硬拼”",
    audience: "看过几场球赛的爱好者 · 掌握核心配合与门道",
    accentColor: "#F59E0B",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    highlights: ["内野高飞必死球", "不死三振", "外野截断站位", "一三垒双盗"],
  },
  3: {
    level: 3,
    slug: "level-3",
    name: "大佬挑战",
    subtitle: "高阶规则边界与关键局比分博弈，欢迎老球迷查漏补缺",
    audience: "资深球迷 / 业余球员 · 挑战争议判罚与临场取舍",
    accentColor: "#C81E1E",
    badgeClass: "bg-rose-50 text-[#C81E1E] border-rose-200",
    highlights: ["时间出局 vs 强迫", "第四出局取消得分", "阻挡 vs 妨碍", "本垒无球封堵"],
  },
};

export const QUIZ_TAG_META: Record<QuizTag, { label: string; badgeClass: string }> = {
  rules: {
    label: "判罚与规则",
    badgeClass: "bg-slate-100 text-[#1D3557] border-slate-200",
  },
  defense: {
    label: "守备与传球",
    badgeClass: "bg-blue-50 text-[#1D4ED8] border-blue-200",
  },
  baserunning: {
    label: "跑垒决策",
    badgeClass: "bg-rose-50 text-[#E63946] border-rose-200",
  },
  strategy: {
    label: "局势与战术",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
};
