import type { PitchTypeId } from "@/lib/games/types";

export type PawnRole =
  | "pitcher"
  | "batter"
  | "fielder"
  | "catcher"
  | "runner"
  | "umpire"
  | "spectator";

export type PawnPose = "idle" | "action" | "run" | "celebrate";

export type PawnTeam =
  | "offense"
  | "defense"
  | "umpire"
  | "spectator-red"
  | "spectator-navy"
  | "spectator-white";

export interface PawnOptions {
  role: PawnRole;
  team?: PawnTeam;
  skinColor?: string;
  pose?: PawnPose;
  hasBall?: boolean;
  hasGlove?: boolean;
  /** Whether the pawn wears a cap/helmet. Defaults to true for players, false for spectators unless specified. */
  hasCap?: boolean;
}

export interface ScoreboardCountState {
  active?: boolean; // false/omitted = powered-off standby screen
  balls: number; // 0..3 (3 green bulbs)
  strikes: number; // 0..2 (2 amber/yellow bulbs)
  outs: number; // 0..2 (2 red bulbs)
  inning?: number; // 1..9
  half?: "TOP" | "BOT";
  awayInnings?: number[];
  homeInnings?: number[];
  awayHits?: number;
  homeHits?: number;
  awayErrors?: number;
  homeErrors?: number;
}

export interface ScoreboardAnalyticsDisplay {
  code: string;
  title: string;
  valueText: string;
  formulaText: string;
  tierLabel: string;
  tierColor: string;
  benchmarkText: string;
  accentColor?: string;
}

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
  badgeStartU?: number;
  badgeEndU?: number;
  badgeAfter?: { startU: number; label: string };
  badgeStages?: Array<{ startU: number; label: string }>;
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
  followUpCall?: string;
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

export interface BattedBallStep {
  to: [number, number, number];
  apexHeight: number;
  flyEndU?: number;
  bounceTo?: [number, number, number];
  bounceEndU?: number;
  bounceApex?: number;
  bounces?: number;
  trailColor?: string;
  pickupActorId?: string;
  catchInAir?: boolean;
  jumpCatch?: boolean;
  batterOut?: boolean;
  backupMoves?: Partial<Record<string, [number, number, number]>>;
  relayTo?: [number, number, number];
  relayReceiverId?: string;
  relayStartU?: number;
  relayEndU?: number;
  outsAfter?: number;
  umpireCall?: string;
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
  isBunt?: boolean;
  batterSwingMiss?: boolean;
  noBatterSwing?: boolean;
  catchOutFirst?: boolean;
  singleOutAtRelay2?: boolean;
  infieldFlyCallU?: number;
  catcherBlockInDirt?: boolean;
  pitchSequence?: PitchSequenceStep[];
  flyOutSequence?: FlyOutStep[];
  highlightSequence?: HighlightStep[];
  battedBallSequence?: BattedBallStep[];
  bounceTo?: [number, number, number];
  bounceApex?: number;
  bounceDuration?: number;
  multiBounce?: boolean;
  relayThrowTo?: [number, number, number];
  relay2ThrowTo?: [number, number, number];
  pickupDelay?: number;
  relayDuration?: number;
  relayPivotDuration?: number;
  relay2Duration?: number;
  pickupActorId?: string;
  chaseActorIds?: string[];
  watchActorIds?: string[];
  hitU?: number;
  pitchDuration?: number;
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
  tagAtRelayEnd?: boolean | [number, number, number];
  catchAtRelay2End?: boolean;
  tagAtRelay2End?: [number, number, number];
  relayPivotTo?: [number, number, number];
  throwAtPickup?: [number, number, number];
  dropBatOnStart?: boolean;
  hideAtEnd?: boolean;
  leadOffSteps?: { count: number; faceTarget: [number, number, number] };
  slideFinish?: {
    style: "feet-first" | "head-first";
    startFrac: number;
    holdU?: number;
    standUpU?: number;
  };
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
  fieldBadges?: Array<{
    id: string;
    label: string;
    position: [number, number, number];
    kind?: "base" | "umpire-out" | "umpire-safe" | "score-float" | "score-summary";
    visibleFromU?: number;
    visibleUntilU?: number;
  }>;
}
