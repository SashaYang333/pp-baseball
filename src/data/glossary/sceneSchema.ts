import type {
  PawnPose,
  ScoreboardCountState,
  SlideChoreography,
} from "@/types/baseball";

export type Vec3 = [number, number, number];

export type DefensePositionKey = "P" | "C" | "1B" | "2B" | "3B" | "SS" | "LF" | "CF" | "RF";

export type BaseHighlightKey = "home" | "first" | "second" | "third" | "mound";

export type SemanticSpot =
  | "home"
  | "1B"
  | "2B"
  | "3B"
  | "P"
  | "C"
  | "umpire"
  | "batter-right"
  | "def-P"
  | "def-C"
  | "def-1B"
  | "def-2B"
  | "def-3B"
  | "def-SS"
  | "def-LF"
  | "def-CF"
  | "def-RF"
  | Vec3;

export type CameraPresetName = "broadcast" | "infield" | "home-plate";

export type PlayCameraSpec =
  | CameraPresetName
  | {
      pos: Vec3;
      target: Vec3;
      mobilePos?: Vec3;
      mobileTarget?: Vec3;
      intro?: {
        fromPos: Vec3;
        fromTarget: Vec3;
        holdSeconds?: number;
        durationSeconds?: number;
      };
    };

export interface PlayBadgeSpec {
  label: string;
  /** Visible start time in seconds (inclusive). Defaults to 0. */
  from?: number;
  /** Visible end time in seconds (exclusive). Defaults to scene duration. */
  until?: number;
  /** Optional label switch at a later second. */
  after?: {
    at: number;
    label: string;
  };
}

export interface DefenseOverrideSpec {
  at?: SemanticSpot;
  face?: SemanticSpot;
  pose?: PawnPose;
  badge?: PlayBadgeSpec;
}

export interface PlayRunnerSetup {
  id: string;
  at: SemanticSpot;
  face?: SemanticSpot;
  pose?: PawnPose;
  badge?: PlayBadgeSpec;
}

export interface PlaySetupJson {
  defense?:
    | "standard"
    | "none"
    | {
        overrides?: Partial<Record<DefensePositionKey, DefenseOverrideSpec>>;
      };
  batter?:
    | "right"
    | "none"
    | {
        at?: SemanticSpot;
        face?: SemanticSpot;
        pose?: PawnPose;
        badge?: PlayBadgeSpec;
      };
  umpire?:
    | "home"
    | "none"
    | {
        at?: SemanticSpot;
        face?: SemanticSpot;
      };
  runners?: PlayRunnerSetup[];
  highlights?: {
    actors?: string[];
    actorsByTeam?: boolean;
    bases?: BaseHighlightKey[];
    spot?: Vec3;
    spots?: Vec3[];
    fanField?: boolean;
    strikeZone?: boolean | "prism" | "grid";
  };
  baseBadges?: Partial<Record<BaseHighlightKey, string>>;
  fieldBadges?: Array<{
    id: string;
    label: string;
    position: Vec3;
    kind?: "base" | "umpire-out" | "umpire-safe";
    visibleFrom?: number;
    visibleUntil?: number;
  }>;
}

export interface BallBounceSegment {
  to: SemanticSpot;
  apex: number;
  duration: number;
}

export interface BallRollSegment {
  to: SemanticSpot;
  duration: number;
}

export interface PitchTimelineEvent {
  type: "pitch";
  /** Ball release time in seconds. */
  at: number;
  /** Flight time from mound to home plate (or dirt impact spot) in seconds. */
  duration: number;
  from?: Vec3;
  to?: Vec3;
  apex?: number;
  /** Pre-release windup duration in seconds (default 0.52). */
  windup?: number;
  swing?: "none" | "contact" | "miss" | "bunt";
  /** Catcher receives ball in glove after flight (default true when swing !== "contact"). */
  catcherCatch?: boolean;
  /** Optional post-impact bounces (e.g., wild pitch / pitch in the dirt skipping past catcher). */
  bounces?: BallBounceSegment[];
  /** Optional decelerating ground roll along the dirt after the final bounce. */
  roll?: BallRollSegment;
  color?: string;
}

export interface HitTimelineEvent {
  type: "hit";
  /** Bat contact time in seconds. */
  at: number;
  from?: Vec3;
  to: SemanticSpot;
  apex: number;
  duration: number;
  bounceTo?: SemanticSpot;
  bounceApex?: number;
  bounceDuration?: number;
  /** Optional multi-hop ground bounce chain (overrides single bounceTo when provided). */
  bounces?: BallBounceSegment[];
  /** Optional decelerating ground roll after the final bounce. */
  roll?: BallRollSegment;
  /** Defender who fields the ball after landing/bouncing. */
  pickupBy?: string;
  /** Time in seconds when pickup completes (defaults to end of flight/bounce). */
  pickupAt?: number;
  /** Glove-to-hand transfer duration in seconds after pickup. */
  transferDuration?: number;
  color?: string;
}

export interface PickupTimelineEvent {
  type: "pickup";
  actor: string;
  /** Start time of bending down to scoop the ball (seconds). */
  at: number;
  /** Total bend-scoop-rise duration in seconds (default 0.52). */
  duration?: number;
  /** Ground spot of the ball being scooped. */
  target: SemanticSpot;
  /** Whether the fielder scoops directly into bare throwing hand or glove (default "barehand"). */
  hand?: "barehand" | "glove";
  /** Optional target to smoothly rotate toward while rising (e.g., throw destination). */
  faceAfter?: SemanticSpot;
}

export interface ThrowTimelineEvent {
  type: "throw";
  from: string;
  /** Target actor ID (tracks live glove anchor) or fixed world spot. */
  to: string | Vec3;
  /** Release time in seconds. */
  at: number;
  /** Flight duration in seconds. */
  duration: number;
  style?: "normal" | "pickoff" | "relay" | "flip";
  apex?: number;
  /** Pre-release throw windup duration in seconds. */
  windup?: number;
  /** For pickoff jump-pivot: seconds before `at` to begin turning. */
  turnLead?: number;
  /** For pickoff jump-pivot: turn duration in seconds. */
  turnDuration?: number;
  /** Follow-through duration in seconds after release (default 0.36). */
  followThrough?: number;
  /** Receiver glove-to-hand transfer duration in seconds after catch. */
  transferDuration?: number;
  /** If true, receiver keeps the ball in glove (e.g. force/tag catch) instead of transferring to hand. */
  holdInGlove?: boolean;
  color?: string;
}

export interface MoveTimelineEvent {
  type: "move";
  actor: string;
  start: number;
  end: number;
  waypoints: SemanticSpot[];
  speed?: "jog" | "sprint";
  easing?: "soft-cruise" | "linear" | "smoothstep";
  /** Raised-ball rundown chase posture while running. */
  carryBall?: boolean;
  /** Optional constant facing target throughout the move (e.g. lead-off facing pitcher). */
  face?: SemanticSpot;
  /** Facing target once arrived at the final waypoint. */
  faceEnd?: SemanticSpot;
  dropBatOnStart?: boolean;
  hideAtEnd?: boolean;
  leadOff?: {
    steps: number;
    face: SemanticSpot;
  };
  slide?: {
    style: "feet-first" | "head-first";
    startFrac: number;
    /** Hold seconds at slide end (0 = continuous momentum pop-up slide for feet-first). */
    hold?: number;
    /** Stand-up duration in seconds. */
    standUp?: number;
  };
}

export interface TagTimelineEvent {
  type: "tag";
  actor: string;
  target: SemanticSpot;
  /** Start time of tag action in seconds (typically right at ball catch). */
  at: number;
  /** Optional small step into the tag lane during prep beat. */
  stepTo?: SemanticSpot;
  /** Optional starting facing target to smoothly pivot from during prep. */
  lookAtBefore?: SemanticSpot;
  /** Beat 1: step & pivot before jab (seconds, default 0.14). */
  prepDuration?: number;
  /** Beat 2a: fast glove jab-in (seconds, default 0.15). */
  jabDuration?: number;
  /** Beat 2b: readable contact hold (seconds, default 0.22). */
  holdDuration?: number;
  /** Beat 2c: clean retract (seconds, default 0.17). */
  retractDuration?: number;
}

export interface UmpireCallTimelineEvent {
  type: "umpireCall";
  call: "OUT" | "SAFE";
  label?: string;
  at: number;
  duration?: number;
  face?: SemanticSpot;
  outsDelta?: number;
  runsDelta?: number;
}

export type PlayTimelineEvent =
  | PitchTimelineEvent
  | HitTimelineEvent
  | PickupTimelineEvent
  | ThrowTimelineEvent
  | MoveTimelineEvent
  | TagTimelineEvent
  | UmpireCallTimelineEvent;

/**
 * Semantic atomic-action 3D baseball play JSON (API-deliverable, zero frontend ID lookup).
 */
export interface PlayTimelineSceneJson {
  schema: "baseball-play/v1";
  id: string;
  duration: number;
  camera: PlayCameraSpec;
  scoreboard: ScoreboardCountState;
  setup: PlaySetupJson;
  timeline: PlayTimelineEvent[];
}

/**
 * Declarative SlideChoreography JSON envelope (API-deliverable, zero frontend ID lookup).
 */
export interface ChoreographySceneJson {
  schema: "stadium-choreography/v1";
  id: string;
  choreography: SlideChoreography;
  scoreboard: ScoreboardCountState;
}

export type StadiumSceneJson = PlayTimelineSceneJson | ChoreographySceneJson;
