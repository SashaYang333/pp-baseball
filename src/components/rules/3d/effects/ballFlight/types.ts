import type * as THREE from "three";
import type { BallArcPreset } from "../../slideChoreography";

export interface BallFlightSample {
  active: boolean;
  kind: BallArcPreset["kind"] | null;
  roundTrip: boolean;
  isBunt?: boolean;
  batterSwingMiss: boolean;
  noBatterSwing?: boolean;
  catchOutFirst?: boolean;
  singleOutAtRelay2?: boolean;
  infieldFlyCallU?: number;
  catcherBlockInDirt?: boolean;
  cyclePhase: number; // 0..1 within current cycle
  cycleDuration: number;
  hitU: number;
  flyEndU: number;
  bounceEndU: number;
  pickupEndU: number;
  relayEndU: number;
  relay2PickupU?: number;
  relay2EndU?: number;
  pitchReleaseU?: number;
  pitchThrowPhase?: number;
  pitchSeqIndex?: number;
  pitchSeqSubU?: number;
  pitchSeqStepDuration?: number;
  pitchSeqTargetOffsetX?: number;
  pitchSeqTargetOffsetY?: number;
  pitchSeqIsStrike?: boolean;
  pitchSeqCall?: string;
  pitchSeqStrikeoutCall?: string;
  pitchSeqFollowUpCall?: string;
  pitchSeqBalls?: number;
  pitchSeqStrikes?: number;
  pitchSeqOutsAfter?: number;
  pitchSeqPrevBalls?: number;
  pitchSeqPrevStrikes?: number;
  pitchSeqPrevOuts?: number;
  pitchSeqUmpirePose?: "ball" | "strike" | "walk" | "hbp";
  pitchSeqHitBatter?: boolean;
  pitchSeqCapTip?: boolean;
  pitchSeqPitchStartU?: number;
  pitchSeqPitchEndU?: number;
  pickupActorId?: string;
  chaseActorIds?: string[];
  watchActorIds?: string[];
  pickupTarget?: [number, number, number];
  ballTarget?: [number, number, number];
  foulCallU?: number;
  flyOutSeqIndex?: number;
  flyOutSeqLen?: number;
  flyOutSubU?: number;
  flyOutTarget?: [number, number, number];
  flyOutCatcherId?: string;
  flyOutMoves?: Partial<Record<string, [number, number, number]>>;
  flyOutUmpireCall?: string;
  flyOutOutsAfter?: number;
  flyOutPrevOuts?: number;
  flyOutExitAll?: boolean;
  highlightSeqIndex?: number;
  highlightSubU?: number;
  highlightKind?: "single" | "homerun";
  highlightTarget?: [number, number, number];
  highlightBounceTarget?: [number, number, number];
  highlightPickupId?: string;
  highlightWatchIds?: string[];
  highlightHitsAfter?: number;
  highlightRunsAfter?: number;
  highlightPrevHits?: number;
  highlightPrevRuns?: number;
  battedBallSeqIndex?: number;
  battedBallSubU?: number;
  battedBallFlyEndU?: number;
  battedBallBounceEndU?: number;
  battedBallTarget?: [number, number, number];
  battedBallPickupId?: string;
  battedBallCatchInAir?: boolean;
  battedBallJumpCatch?: boolean;
  battedBallBatterOut?: boolean;
  battedBallBackupMoves?: Partial<Record<string, [number, number, number]>>;
  battedBallRelayTo?: [number, number, number];
  battedBallRelayReceiverId?: string;
  battedBallRelayStartU?: number;
  battedBallRelayEndU?: number;
  battedBallApexHeight?: number;
  battedBallStepDuration?: number;
  battedBallOutsAfter?: number;
  battedBallPrevOuts?: number;
  battedBallOutU?: number;
  battedBallUmpireCall?: string;
}

export interface BallFlightEngineHandle {
  setBallArc: (preset: BallArcPreset | null) => void;
  setDynamicFlightEndpoints: (
    forwardFrom: THREE.Vector3,
    forwardTo: THREE.Vector3,
    returnFrom?: THREE.Vector3,
    returnTo?: THREE.Vector3
  ) => void;
  setDynamicPitchStart: (from: THREE.Vector3) => void;
  setDynamicRelayEndpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  setDynamicRelay2Endpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  update: (dt: number) => BallFlightSample;
  dispose: () => void;
}

export interface BallTrailContext {
  meshes: THREE.Mesh[];
  history: THREE.Vector3[];
  maxCount: number;
  lastSeqIdx: number;
  clear: () => void;
}
