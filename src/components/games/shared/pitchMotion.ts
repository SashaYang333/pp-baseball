import * as THREE from "three";
import { setPawnPose } from "@/components/characters/3d";
import { applyThrowPose } from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import {
  applyUmpireBallPose,
  applyUmpireFoulPose,
  applyUmpireIdlePose,
  applyUmpireStrikeoutPose,
  applyUmpireStrikePose,
  applyUmpireWalkPose,
  type UmpireCallGesture,
} from "@/components/shared/3d/umpirePose";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { STRIKE_ZONE_CONFIG } from "@/config/games";
import { samplePitchPosition } from "@/lib/games/pitchPhysics";
import type { PitchTrajectory } from "@/lib/games/types";
import type { GameSceneContext } from "./useGameStadiumScene";

export const PITCH_THROW_RELEASE_U = 0.24;
export const PITCH_PRE_RELEASE_SEC = 0.48;
export const MITT_CATCH_WORLD_Z = FIELD_COORDS.catcher.z - 0.4 - 0.052; // 0.868m

const tmpReleasePos = new THREE.Vector3();
const tmpCatchPos = new THREE.Vector3();

export interface PitchDeliveryState {
  pitchElapsed: number;
  catchElapsed: number;
  caught: boolean;
  hasReleasePos: boolean;
  releasePos: THREE.Vector3;
}

export function createPitchDeliveryState(): PitchDeliveryState {
  return {
    pitchElapsed: 0,
    catchElapsed: 0,
    caught: false,
    hasReleasePos: false,
    releasePos: new THREE.Vector3(...STRIKE_ZONE_CONFIG.pitchReleasePos),
  };
}

export function resetPitchDeliveryState(state: PitchDeliveryState): void {
  state.pitchElapsed = 0;
  state.catchElapsed = 0;
  state.caught = false;
  state.hasReleasePos = false;
  state.releasePos.set(...STRIKE_ZONE_CONFIG.pitchReleasePos);
}

export function buildLiveTrajectory(
  traj: PitchTrajectory,
  state: PitchDeliveryState
): PitchTrajectory {
  return {
    ...traj,
    startPos: [state.releasePos.x, state.releasePos.y, state.releasePos.z],
  };
}

export interface PitchDeliveryStepResult {
  released: boolean;
  flightSec: number;
  u: number;
  uCatch: number;
  liveTraj: PitchTrajectory;
}

/**
 * Advances the unified pitcher windup -> release -> follow-through timeline on a single continuous clock,
 * sampling the live world position of `ctx.pitcherHandBall` at release so the ball trajectory seamlessly
 * leaves the pitcher's hand.
 */
export function stepPitcherDelivery(
  ctx: GameSceneContext,
  state: PitchDeliveryState,
  traj: PitchTrajectory,
  dt: number,
  startPhase = 0
): PitchDeliveryStepResult {
  const pitcherActor = {
    rig: ctx.pitcher,
    handBall: ctx.pitcherHandBall,
  } as unknown as ActiveActorHandle;

  state.pitchElapsed += dt;
  const clampedStart = THREE.MathUtils.clamp(startPhase, 0, PITCH_THROW_RELEASE_U * 0.9);
  const preReleaseSec =
    PITCH_PRE_RELEASE_SEC * (1 - clampedStart / PITCH_THROW_RELEASE_U);

  if (state.pitchElapsed < preReleaseSec) {
    const throwPhase =
      clampedStart +
      (state.pitchElapsed / Math.max(0.01, preReleaseSec)) *
        (PITCH_THROW_RELEASE_U - clampedStart);
    applyThrowPose(pitcherActor, throwPhase, PITCH_THROW_RELEASE_U, true);
    ctx.pitcher.root.updateMatrixWorld(true);
    ctx.pitcherHandBall.getWorldPosition(tmpReleasePos);
    state.releasePos.copy(tmpReleasePos);
    state.hasReleasePos = true;

    const liveTraj = buildLiveTrajectory(traj, state);
    const uCatch =
      (MITT_CATCH_WORLD_Z - liveTraj.startPos[2]) /
      Math.max(0.1, liveTraj.targetZ - liveTraj.startPos[2]);

    return {
      released: false,
      flightSec: 0,
      u: 0,
      uCatch,
      liveTraj,
    };
  }

  if (!state.hasReleasePos) {
    applyThrowPose(pitcherActor, PITCH_THROW_RELEASE_U - 0.001, PITCH_THROW_RELEASE_U, true);
    ctx.pitcher.root.updateMatrixWorld(true);
    ctx.pitcherHandBall.getWorldPosition(tmpReleasePos);
    state.releasePos.copy(tmpReleasePos);
    state.hasReleasePos = true;
  }

  const flightSec = state.pitchElapsed - preReleaseSec;
  const throwPhase = PITCH_THROW_RELEASE_U + flightSec * 0.85;
  if (throwPhase < 0.68) {
    applyThrowPose(pitcherActor, throwPhase, PITCH_THROW_RELEASE_U, true);
  } else {
    setPawnPose(ctx.pitcher, "idle");
    ctx.pitcherHandBall.visible = false;
  }

  const liveTraj = buildLiveTrajectory(traj, state);
  const u = flightSec / liveTraj.flightDuration;
  const uCatch =
    (MITT_CATCH_WORLD_Z - liveTraj.startPos[2]) /
    Math.max(0.1, liveTraj.targetZ - liveTraj.startPos[2]);

  return {
    released: true,
    flightSec,
    u,
    uCatch,
    liveTraj,
  };
}

export function resetCatcherPose(ctx: GameSceneContext): void {
  ctx.catcher.root.position.copy(FIELD_COORDS.catcher);
  setPawnPose(ctx.catcher, "idle");
  ctx.catcherGloveBall.visible = false;
}

/**
 * Tracks the catcher crouch laterally and moves the mitt to meet the ball at `uCatch`,
 * adding a brief 0.18s catch recoil when `isCaught` is true.
 */
export function stepCatcherTrackAndCatch(
  ctx: GameSceneContext,
  state: PitchDeliveryState,
  liveTraj: PitchTrajectory,
  uCatch: number,
  trackFactor: number,
  isCaught: boolean,
  dt: number
): void {
  samplePitchPosition(liveTraj, uCatch, tmpCatchPos);

  const targetRootX =
    FIELD_COORDS.catcher.x + THREE.MathUtils.clamp(tmpCatchPos.x * 0.45, -0.35, 0.35);
  const targetLocalHandX = targetRootX - tmpCatchPos.x - 0.006;
  const targetLocalHandY = THREE.MathUtils.clamp(tmpCatchPos.y - 0.015 + 0.004, 0.16, 0.92);
  const targetLocalHandZ = 0.4;

  let recoil = 0;
  if (isCaught) {
    state.catchElapsed += dt;
    if (state.catchElapsed < 0.18) {
      recoil = Math.sin((state.catchElapsed / 0.18) * Math.PI) * 0.08;
    }
  }

  setPawnPose(ctx.catcher, "action");
  ctx.catcher.root.position.x = THREE.MathUtils.lerp(
    FIELD_COORDS.catcher.x,
    targetRootX,
    trackFactor
  );
  ctx.catcher.leftHandAnchor.position.set(
    THREE.MathUtils.lerp(0.18, targetLocalHandX, trackFactor),
    THREE.MathUtils.lerp(0.45, targetLocalHandY, trackFactor),
    THREE.MathUtils.lerp(0.38, targetLocalHandZ, trackFactor) - recoil
  );
  ctx.catcherGloveBall.visible = isCaught;
}

/**
 * Drives the umpire's call gesture using the shared Rules/Games pose primitives.
 */
export function stepUmpireGesture(
  ctx: GameSceneContext,
  gesture: UmpireCallGesture,
  gestureElapsed: number
): void {
  if (gesture === "strike") {
    applyUmpireStrikePose(ctx.umpire, gestureElapsed / 0.16);
  } else if (gesture === "ball") {
    applyUmpireBallPose(ctx.umpire, gestureElapsed / 0.55);
  } else if (gesture === "foul" || gesture === "hbp") {
    applyUmpireFoulPose(ctx.umpire, gestureElapsed / 0.16, Math.PI);
  } else if (gesture === "walk") {
    applyUmpireWalkPose(ctx.umpire, gestureElapsed / 0.22);
  } else if (gesture === "strikeout") {
    applyUmpireStrikeoutPose(ctx.umpire, gestureElapsed / 0.42);
  } else {
    applyUmpireIdlePose(ctx.umpire);
  }
}
