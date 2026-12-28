import type { RuleRichContent } from "@/data/rules/types";
import type { ComicPanelId } from "@/data/rules/types";
import type { PitchTypeId } from "@/lib/games/types";
import type { StadiumSceneJson } from "./sceneSchema";

export type {
  BallBounceSegment,
  BallRollSegment,
  BaseHighlightKey,
  CameraPresetName,
  ChoreographySceneJson,
  DefenseOverrideSpec,
  DefensePositionKey,
  HitTimelineEvent,
  MoveTimelineEvent,
  PickupTimelineEvent,
  PitchTimelineEvent,
  PlayBadgeSpec,
  PlayCameraSpec,
  PlayRunnerSetup,
  PlaySetupJson,
  PlayTimelineEvent,
  PlayTimelineSceneJson,
  SemanticSpot,
  StadiumSceneJson,
  TagTimelineEvent,
  ThrowTimelineEvent,
  UmpireCallTimelineEvent,
  Vec3,
} from "./sceneSchema";

export type GlossaryCategoryId =
  | "general"
  | "pitching"
  | "batting"
  | "defense"
  | "baserunning"
  | "stats";

export type GlossaryDifficulty = "beginner" | "advanced";

export type GlossaryChoreographyId =
  | ComicPanelId
  | "glossary-bunt"
  | "glossary-grand-slam"
  | "glossary-risp"
  | "glossary-bases-loaded"
  | "glossary-bullpen"
  | "glossary-wild-pitch"
  | "glossary-pickoff"
  | "glossary-rundown"
  | "glossary-hit-and-run"
  | "glossary-squeeze-play"
  | "glossary-cutoff-relay"
  | "glossary-foul-pole"
  | "glossary-walk"
  | "glossary-hbp"
  | "glossary-pitch-in-the-dirt"
  | "glossary-pitchers-plate"
  | "glossary-pitchers-mound"
  | "glossary-strike-zone-strike"
  | "glossary-strike-zone-ball"
  | "glossary-strike-zone-swing"
  | "glossary-hit"
  | "glossary-homerun"
  | "glossary-batted-gb"
  | "glossary-batted-ld"
  | "glossary-batted-fb"
  | "glossary-force-out-empty"
  | "glossary-force-out-dp"
  | "glossary-fly-out-of"
  | "glossary-fly-out-if"
  | "glossary-fly-out-foul"
  | "glossary-dp-lineout"
  | "glossary-dp-strikeout-cs"
  | "glossary-fielders-choice"
  | "glossary-infield-fly"
  | "glossary-force-play"
  | "glossary-stolen-base"
  | "glossary-caught-stealing"
  | "glossary-lead"
  | "glossary-tag-up"
  | "glossary-slide"
  | "glossary-head-first-slide"
  | "glossary-overrun-1b"
  | "glossary-uncaught-third-strike";

export type ScoreboardMetricKey =
  | "rhe"
  | "bso"
  | "avg"
  | "obp"
  | "slg"
  | "ops"
  | "rbi"
  | "era"
  | "whip"
  | "sv"
  | "qs"
  | "war";

/** Internal mock-seed case reference (resolved into `GlossaryStageCase` JSON by the backend service). */
export interface GlossaryStageCaseSeed {
  label: string;
  choreographyId: GlossaryChoreographyId;
}

/** Internal mock-seed stage reference stored in local seed files before API serialization. */
export type GlossaryStageSeedConfig =
  | {
      mode: "stadium";
      choreographyId: GlossaryChoreographyId;
      cases?: never;
    }
  | {
      mode: "stadium";
      choreographyId?: never;
      cases: [GlossaryStageCaseSeed, ...GlossaryStageCaseSeed[]];
    }
  | {
      mode: "pitch-lab";
      pitchType: PitchTypeId;
    }
  | {
      mode: "scoreboard";
      metricKey: ScoreboardMetricKey;
      staticView?: boolean;
      caption?: string;
    };

/** API-delivered stadium case carrying self-contained 3D scene JSON. */
export interface GlossaryStageCase {
  id: string;
  label: string;
  scene: StadiumSceneJson;
}

/** API-delivered stage configuration consumed directly by the frontend 3D renderer. */
export type GlossaryStageConfig =
  | {
      mode: "stadium";
      scene: StadiumSceneJson;
      cases?: never;
    }
  | {
      mode: "stadium";
      scene?: never;
      cases: [GlossaryStageCase, ...GlossaryStageCase[]];
    }
  | {
      mode: "pitch-lab";
      pitchType: PitchTypeId;
    }
  | {
      mode: "scoreboard";
      metricKey: ScoreboardMetricKey;
      staticView?: boolean;
      caption?: string;
    };

export type GlossaryWidgetConfig =
  | {
      type: "pitch-lab";
      pitchType: PitchTypeId;
    }
  | {
      type: "calculator";
      preset: ScoreboardMetricKey;
    }
  | {
      type: "replay-tactic";
      actionLabel?: string;
    };

export interface GlossaryCategoryMeta {
  id: GlossaryCategoryId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
}

export type GlossaryOverviewTone = "navy" | "red" | "green" | "amber";

export interface GlossaryCuriosityHook {
  id: string;
  tag: string;
  tone?: GlossaryOverviewTone;
  /** @deprecated Legacy Tailwind dot class for remote CMS compatibility */
  dotColor?: string;
  question: string;
}

export interface GlossarySceneGroup {
  title: string;
  tone?: GlossaryOverviewTone;
  /** @deprecated Legacy Tailwind border class for remote CMS compatibility */
  accentBorderClass?: string;
  /** @deprecated Legacy Tailwind surface class for remote CMS compatibility */
  surfaceClass?: string;
  /** @deprecated Legacy Tailwind dot class for remote CMS compatibility */
  dotClass?: string;
  ids: string[];
}

export interface GlossaryOverviewConfig {
  curiosityHooks: GlossaryCuriosityHook[];
  sceneGroups: GlossarySceneGroup[];
}

/** Lightweight directory/index item returned by list API (`GET /api/glossary`) — omits heavy 3D scene JSON. */
export interface GlossaryTermSummary {
  id: string;
  term: string;
  englishTerm: string;
  abbreviation?: string;
  aka?: string[];
  category: GlossaryCategoryId;
  level: GlossaryDifficulty;
  oneLiner: string;
  hasStage: boolean;
}

export interface GlossaryPayload {
  version: string;
  source: "mock" | "remote" | "db";
  updatedAt: string;
  categories: GlossaryCategoryMeta[];
  terms: GlossaryTermSummary[];
  overview: GlossaryOverviewConfig;
}

/** Internal seed record stored in `src/data/glossary/terms-*.ts` for the mock backend. */
export interface GlossaryTermSeed {
  id: string;
  term: string;
  englishTerm: string;
  abbreviation?: string;
  aka?: string[];
  category: GlossaryCategoryId;
  level: GlossaryDifficulty;
  oneLiner: string;
  explanation: RuleRichContent;
  tip?: RuleRichContent;
  stage?: GlossaryStageSeedConfig;
  widget?: GlossaryWidgetConfig;
  interactiveLab?: "broadcast-scorebug" | "strike-zone-middle" | "bat-sweet-spot";
  relatedIds?: string[];
  practiceLink?: {
    label: string;
    href: string;
  };
}

/** Full detail term returned by detail API (`GET /api/glossary/[id]`) with resolved 3D scene JSON. */
export interface GlossaryTerm extends Omit<GlossaryTermSeed, "stage"> {
  stage?: GlossaryStageConfig;
}
