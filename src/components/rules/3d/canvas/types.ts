import type { MutableRefObject } from "react";
import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { PawnRig, PawnTeam } from "@/components/characters/3d";
import type { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import type {
  ScoreboardCountState,
  StadiumScoreboardHandle,
} from "@/components/stadium/3d/StadiumScoreboard";
import type { ComicPanelId } from "@/data/rules";
import type { BallFlightSample, StadiumEffectsHandle } from "../StadiumEffects";
import type { ActorPathPreset, RunnerPathPreset } from "../slideChoreography";

export interface CameraPoseSnapshot {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface Rules3DCanvasProps {
  slideId: ComicPanelId;
  replayTrigger: number;
  celebrateSignal: number;
  cameraReaderRef?: MutableRefObject<(() => CameraPoseSnapshot | null) | null>;
  onReady?: () => void;
}

export const UMPIRE_BUBBLE_BASE =
  "mb-2 rounded-2xl border-2 border-[#1D3557] px-5 py-2 text-xl font-black tracking-wide shadow-2xl sm:text-2xl";
export const UMPIRE_TAIL_BASE =
  "absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#1D3557]";

export interface FloatingBadgeItem {
  id: string;
  label: string;
  anchor: THREE.Vector3;
  kind:
    | "actor"
    | "actor-offense"
    | "actor-defense"
    | "actor-umpire"
    | "base"
    | "runner"
    | "umpire-out"
    | "umpire-safe"
    | "umpire-speech"
    | "score-float"
    | "score-summary";
  visibleFromU?: number;
  visibleUntilU?: number;
  altLabel?: string;
  altLabelFromU?: number;
  labelStages?: Array<{ startU: number; label: string }>;
}

export interface ActiveRunnerState {
  rig: PawnRig;
  preset: RunnerPathPreset;
  elapsed: number;
  celebratedCycle: number;
  droppedBat?: THREE.Group;
}

export interface ActiveActorHandle {
  id: string;
  team: PawnTeam;
  rig: PawnRig;
  handBall: THREE.Group;
  gloveBall: THREE.Group;
  homePosition: THREE.Vector3;
  homeRotationY: number;
  dugoutStartPos: THREE.Vector3;
}

export interface SceneController {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  baseCamPos: THREE.Vector3;
  baseCamTarget: THREE.Vector3;
  hasExplicitMobileOverride: boolean;
  userHasDragged: boolean;
  targetCamPos: THREE.Vector3;
  targetLookAt: THREE.Vector3;
  hasInitializedCam: boolean;
  camTransition: {
    active: boolean;
    elapsed: number;
    duration: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
  };
  cameraIntro: {
    active: boolean;
    elapsed: number;
    holdSeconds: number;
    durationSeconds: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
  };
  stadiumGroup: THREE.Group;
  effectsGroup: THREE.Group;
  actorsGroup: THREE.Group;
  activeActors: ActiveActorHandle[];
  runnerState: ActiveRunnerState | null;
  actorPaths?: Record<string, ActorPathPreset>;
  dugoutExit?: { startU: number; endU: number };
  actorDroppedBat: THREE.Group | null;
  umpireOutCall: boolean;
  umpireSafeCall: boolean;
  signAnimation?: "catcher" | "coach";
  highlightActorIds?: string[];
  highlightActorByTeam?: boolean;
  celebrateBanner?: { main: string; sub: string };
  effects: StadiumEffectsHandle;
  bleachers: ReturnType<typeof createStadiumBleachers3D>;
  scoreboard: StadiumScoreboardHandle;
  initialScoreboardState: ScoreboardCountState;
  isHomeRunScreenOn: boolean;
  isUniformsScoreUpdated: boolean;
  lastPitchSeqKey: string;
  lastCyclePhase?: number;
}

export interface SyncActorsContext {
  actors: ActiveActorHandle[];
  flight: BallFlightSample;
  elapsed: number;
  effects: StadiumEffectsHandle;
  runnerStartU?: number;
  actorPaths?: Record<string, ActorPathPreset>;
  actorDroppedBat?: THREE.Group | null;
  umpireOutCall?: boolean;
  umpireSafeCall?: boolean;
  dugoutExit?: { startU: number; endU: number };
  signAnimation?: "catcher" | "coach";
  u: number;
  isBatSlide: boolean;
}

export const tmpV1 = new THREE.Vector3();
export const tmpV2 = new THREE.Vector3();
export const tmpV3 = new THREE.Vector3();
export const tmpV4 = new THREE.Vector3();
export const tmpRelayFrom = new THREE.Vector3();
export const tmpRelayTo = new THREE.Vector3();
export const tmpRelay2From = new THREE.Vector3();
export const tmpRelay2To = new THREE.Vector3();
export const tmpCapVisorVec = new THREE.Vector3();
export const tmpHandPos = new THREE.Vector3();
export const tmpBatDir = new THREE.Vector3();
