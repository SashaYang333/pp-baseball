export type GameId = "umpire" | "batting" | "pitching";

export type Difficulty = "easy" | "hard";

export type PitchTypeId =
  | "four-seam"
  | "curve"
  | "slider"
  | "slurve"
  | "sinker"
  | "cutter"
  | "splitter"
  | "changeup"
  | "sweeper"
  | "knuckle"
  | "screwball";

export type PitcherArchetypeId = "power" | "breaking" | "all-rounder";

export interface PitchPhysicsSpec {
  id: PitchTypeId;
  name: string;
  shortName: string;
  description: string;
  /** Flight duration from pitcher release to home plate in seconds */
  flightDuration: number;
  /** Horizontal break in meters for RHP (+X = 1B / glove-side, -X = 3B / arm-side) */
  breakX: number;
  /** Vertical break in meters (negative = drop) */
  breakY: number;
  /** Normalized progress [0..1] when late break accelerates */
  breakStartU: number;
  /** Display speed in km/h for HUD */
  speedKmh: number;
  /** Accent color for badges & trails */
  color: string;
}

export interface PitcherProfile {
  id: PitcherArchetypeId;
  name: string;
  emoji: string;
  roleLabel: string;
  description: string;
  accentColor: string;
  /** Velocity multiplier relative to base pitch spec */
  speedMultiplier: number;
  /** Break movement multiplier relative to base pitch spec */
  breakMultiplier: number;
  /** Optional per-pitch break overrides (multiplied on top of breakMultiplier) */
  pitchBreakMultipliers?: Partial<Record<PitchTypeId, number>>;
  /** Available pitch repertoire */
  pitches: PitchTypeId[];
}

export interface GameCatalogItem {
  id: GameId;
  href: string;
  title: string;
  tagline: string;
  description: string;
  accentColor: string;
  bgGradient: string;
}

export interface PitchTrajectory {
  pitchType: PitchTypeId;
  startPos: [number, number, number];
  targetX: number;
  targetY: number;
  targetZ: number;
  breakX: number;
  breakY: number;
  breakStartU: number;
  flightDuration: number;
  speedKmh: number;
  isStrike: boolean;
}

export type BattingOutcome = "whiff" | "foul" | "single" | "homerun";

export type PitchingBatterDecision = "take" | "whiff" | "foul" | "hit" | "hbp";
