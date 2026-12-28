import * as THREE from "three";
import {
  HEAD_REST_Y,
  applyBatGrip,
  setPawnPose,
  type PawnRig,
} from "@/components/characters/3d";
import { smoothstep01 } from "../actorMotionPresets";
import { tmpBatDir, tmpHandPos, type ActiveActorHandle } from "./types";

/**
 * Sets an unarmed base-runner idle pose (even on a `batter` rig that normally grips a bat).
 */
export function setRunnerIdlePose(rig: PawnRig): void {
  setPawnPose(rig, "idle");
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftHandAnchor.position.set(0.37, 0.34, 0.08);
  rig.leftHandAnchor.rotation.set(0, 0, 0);
  rig.rightHandAnchor.position.set(-0.37, 0.34, 0.08);
  rig.rightHandAnchor.rotation.set(0, 0, 0);
  if (rig.batGroup) rig.batGroup.visible = false;
}

/**
 * Applies a clearly distinguishable feet-first slide (reclined backward, braking onto the bag)
 * or head-first dive (belly-flat forward with arms extended to touch the bag).
 * `amount` ∈ [0, 1] blends smoothly between upright stance and full slide/dive;
 * `leap` ∈ [0, 1] adds the brief airborne launch right at dive entry.
 */
export function applyRunnerSlidePose(
  rig: PawnRig,
  style: "feet-first" | "head-first",
  amount: number,
  leap = 0
): void {
  const s = Math.max(0, Math.min(1, amount));
  const { bodyPivot, torsoGroup, headGroup, leftHandAnchor, rightHandAnchor, shadowMesh } = rig;
  rig.pose = "idle";
  torsoGroup.position.set(0, 0, 0);
  torsoGroup.rotation.set(0, 0, 0);
  torsoGroup.scale.set(1, 1, 1);
  headGroup.position.set(0, HEAD_REST_Y, 0);
  leftHandAnchor.rotation.set(0, 0, 0);
  rightHandAnchor.rotation.set(0, 0, 0);
  if (rig.batGroup) rig.batGroup.visible = false;

  if (style === "feet-first") {
    // Feet-first slide: recline backward low to the red dirt, chin tucked forward, arms out for balance
    bodyPivot.position.set(0, 0.03 + 0.12 * s, 0.18 * s);
    bodyPivot.rotation.set(-1.12 * s, 0.14 * s, 0.18 * s);
    headGroup.rotation.set(0.62 * s, -0.1 * s, -0.1 * s);
    leftHandAnchor.position.set(0.37 + 0.05 * s, 0.34 + 0.1 * s, 0.08 + 0.04 * s);
    rightHandAnchor.position.set(-0.37 - 0.05 * s, 0.34 + 0.1 * s, 0.08 + 0.04 * s);
    shadowMesh.scale.set(1.04 + 0.1 * s, 1, 0.92 + 0.66 * s);
  } else {
    // Head-first dive: launch forward & skim flat across the dirt with both hands reaching squarely onto the bag
    const leapY = Math.max(0, leap) * 0.14;
    bodyPivot.position.set(0, 0.03 + 0.21 * s + leapY, -0.68 * s);
    bodyPivot.rotation.set(1.36 * s, 0, 0);
    headGroup.rotation.set(-0.88 * s, 0, 0);
    leftHandAnchor.position.set(0.37 - 0.19 * s, 0.34 + 0.62 * s, 0.08 + 0.22 * s);
    rightHandAnchor.position.set(-0.37 + 0.19 * s, 0.34 + 0.62 * s, 0.08 + 0.22 * s);
    shadowMesh.scale.set(1.04 + 0.06 * s, 1, 0.92 + 0.78 * s);
  }
}

export function applyThrowPose(
  actor: ActiveActorHandle,
  phase: number,
  releaseU: number,
  showHandBallBeforeRelease: boolean
) {
  const { rig, handBall } = actor;
  const { bodyPivot, rightHandAnchor, leftHandAnchor } = rig;
  if (rig.pose !== "idle" && rig.pose !== "action") {
    setPawnPose(rig, "idle");
  }
  const accelStart = releaseU * 0.68;
  if (phase < accelStart) {
    const w = Math.sin((phase / Math.max(0.01, accelStart)) * Math.PI * 0.5);
    bodyPivot.rotation.y = -0.36 * w;
    bodyPivot.rotation.x = -0.04 * w;
    rightHandAnchor.position.set(-0.42, 0.72 + w * 0.16, -0.14 - w * 0.12);
    leftHandAnchor.position.set(0.34, 0.48, 0.34);
    handBall.visible = showHandBallBeforeRelease;
  } else if (phase < releaseU) {
    // Whip arm forward from back-swing to crisp release point in front of right shoulder
    const d = (phase - accelStart) / Math.max(0.01, releaseU - accelStart);
    const s = d * d;
    bodyPivot.rotation.y = -0.36 + 0.54 * s;
    bodyPivot.rotation.x = -0.04 + 0.12 * s;
    rightHandAnchor.position.set(
      -0.42 + 0.16 * s,
      0.88 - 0.04 * s,
      -0.26 + 0.56 * s
    );
    leftHandAnchor.position.set(0.34, 0.48, 0.34 - 0.1 * s);
    handBall.visible = showHandBallBeforeRelease;
  } else if (phase < releaseU + 0.18) {
    const f = (phase - releaseU) / 0.18;
    bodyPivot.rotation.y = 0.18 + 0.18 * f;
    bodyPivot.rotation.x = 0.08 + 0.08 * Math.sin(f * Math.PI);
    rightHandAnchor.position.set(
      -0.26 + 0.12 * f,
      0.84 - 0.38 * f,
      0.3 + 0.06 * f
    );
    handBall.visible = false;
  } else {
    const r = Math.min(1, (phase - (releaseU + 0.18)) / 0.22);
    bodyPivot.rotation.y = 0.36 * (1 - r);
    bodyPivot.rotation.x = 0.08 * (1 - r);
    rightHandAnchor.position.set(-0.38, 0.42, 0.14);
    handBall.visible = false;
  }
}

/** 3-point Lagrange quadratic interpolation passing through (0, y0), (xMid, yMid), (1, y1). */
function quad3(t: number, y0: number, xMid: number, yMid: number, y1: number): number {
  const l0 = ((t - xMid) * (t - 1)) / xMid;
  const l1 = (t * (t - 1)) / (xMid * (xMid - 1));
  const l2 = (t * (t - xMid)) / (1 - xMid);
  return y0 * l0 + yMid * l1 + y1 * l2;
}

function setBatDirFromAngles(out: THREE.Vector3, yaw: number, pitch: number): THREE.Vector3 {
  const cp = Math.cos(pitch);
  return out.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).normalize();
}

export interface BatterSwingTarget {
  /** Normalized horizontal target in strike-zone frame [-1, 1]: -1 inside (near right-handed batter), +1 outside */
  normX: number;
  /** Normalized vertical target in strike-zone frame [-1, 1]: -1 low, +1 high */
  normY: number;
}

/**
 * Body-driven kinetic-chain batting swing across normalized pitch/hit cycle u ∈ [0, 1):
 * - Stance [0..0.14, 0.80..1): slightly closed stance (-0.16 rad), head locked on pitcher, bat cocked behind right shoulder.
 * - Coil   [0.14..0.30): torso coils back to -0.54 rad (-31°), weight shifts back, hands/bat load.
 * - Swing  [0.30..0.54): torso leads first (-0.54 -> +1.96 rad = 143° total rotation!), hands follow,
 *          bat lags into the slot then whips cleanly through (0.02, 0.68, -0.03) at u=0.42 and wraps high over left shoulder.
 * - Follow [0.54..0.80): holds full rotated follow-through, then smoothly returns along chest arc.
 * Optional `target` bends the swing plane & arm extension for high/low and inside/outside pitches while keeping
 * the default (no target) identical to Game 1.
 */
export function applyBatterSwingPose(
  rig: PawnRig,
  u: number,
  target?: BatterSwingTarget
) {
  const { bodyPivot, headGroup } = rig;
  const nx = target ? THREE.MathUtils.clamp(target.normX, -1, 1) : 0;
  const ny = target ? THREE.MathUtils.clamp(target.normY, -1, 1) : 0;
  const lowTilt = -0.12 * Math.min(0, ny);
  const bodyHeightDelta = 0.02 * ny;

  // Key yaw/pitch/hand constants in bodyPivot space
  const STANCE_TORSO_Y = -0.16;
  const COIL_TORSO_Y = -0.54;
  const FINISH_TORSO_Y = 1.96; // +112° follow-through -> 143° total torso turn!

  const STANCE_HAND_ANGLE = Math.atan2(-0.3, 0.12); // -1.190 rad
  const STANCE_HAND_R = Math.hypot(-0.3, 0.12); // 0.323
  const COIL_HAND_ANGLE = Math.atan2(-0.35, 0.04); // -1.457 rad
  const COIL_HAND_R = Math.hypot(-0.35, 0.04); // 0.352
  const IMPACT_HAND_ANGLE = Math.atan2(-0.25, 0.37); // -0.594 rad
  const FINISH_HAND_ANGLE = Math.atan2(0.26, 0.24); // +0.825 rad
  const FINISH_HAND_R = Math.hypot(0.26, 0.24); // 0.354

  const STANCE_BAT_YAW = Math.atan2(-0.38, -0.39); // -2.369 rad
  const STANCE_BAT_PITCH = Math.asin(0.84 / Math.hypot(0.38, 0.84, 0.39)); // 0.849 rad
  const COIL_BAT_YAW = Math.atan2(-0.54, -0.4); // -2.207 rad
  const COIL_BAT_PITCH = 0.92; // ~53 deg compact MLB load behind rear shoulder
  const IMPACT_BAT_YAW = -1.2 + 0.22 * nx; // meets (0.02, 0.63, -0.03) squarely at u=0.42
  const IMPACT_BAT_PITCH = 0.14 + (ny >= 0 ? 0.24 : 0.34) * ny; // level for mid, steeper/flatter for low/high
  const FINISH_BAT_YAW = 1.75 + 0.1 * nx; // +100 deg wrapped cleanly over front shoulder
  const FINISH_BAT_PITCH = 0.18 + 0.16 * ny; // compact follow-through adapted to pitch height
  const IMPACT_HAND_Y = 0.43 + 0.11 * ny;
  const FINISH_HAND_Y = 0.44 + 0.05 * ny;

  if (u >= 0.14 && u < 0.3) {
    // 1. Compact MLB Load / Coil back onto rear hip while hands stay at chest height
    const c = smoothstep01((u - 0.14) / 0.16);
    const torsoY = STANCE_TORSO_Y + (COIL_TORSO_Y - STANCE_TORSO_Y) * c;
    bodyPivot.position.y = 0.03 - 0.015 * c;
    bodyPivot.rotation.set(0.06 + 0.04 * c, torsoY, -0.06 * c);
    headGroup.rotation.set(-0.04 - 0.01 * c, 0.74 - torsoY, 0);

    const hAng = STANCE_HAND_ANGLE + (COIL_HAND_ANGLE - STANCE_HAND_ANGLE) * c;
    const hRad = STANCE_HAND_R + (COIL_HAND_R - STANCE_HAND_R) * c;
    tmpHandPos.set(Math.sin(hAng) * hRad, 0.41 + 0.03 * c, Math.cos(hAng) * hRad);

    const bYaw = STANCE_BAT_YAW + (COIL_BAT_YAW - STANCE_BAT_YAW) * c;
    const bPitch = STANCE_BAT_PITCH + (COIL_BAT_PITCH - STANCE_BAT_PITCH) * c;
    setBatDirFromAngles(tmpBatDir, bYaw, bPitch);
    applyBatGrip(rig, tmpHandPos, tmpBatDir);
  } else if (u >= 0.3 && u < 0.54) {
    // 2. MLB kinetic chain: hips lead -> hands drop into the slot (y ~ 0.45..0.50) -> barrel whips on-plane
    const raw = (u - 0.3) / 0.24; // 0.50 right at u = 0.42 impact
    const s = smoothstep01(raw);
    const torsoP = s + 0.38 * s * (1 - s); // 0.595 at impact -> body leads!
    const batP = s - 0.36 * s * (1 - s); // 0.410 at impact -> bat lags behind torso, then whips!

    const torsoY = COIL_TORSO_Y + (FINISH_TORSO_Y - COIL_TORSO_Y) * torsoP - 0.12 * nx * Math.sin(Math.PI * s);
    bodyPivot.position.y = 0.015 + 0.02 * torsoP + bodyHeightDelta * Math.sin(Math.PI * s * 0.75);
    bodyPivot.rotation.set(
      0.1 * (1 - torsoP) + 0.04 * torsoP + lowTilt * Math.sin(Math.PI * s),
      torsoY,
      -0.06 * (1 - torsoP) + 0.06 * torsoP
    );

    const worldHeadTarget =
      raw < 0.5
        ? 0.74 - 0.24 * (raw / 0.5)
        : 0.5 + 0.85 * smoothstep01((raw - 0.5) / 0.5);
    headGroup.rotation.set(-0.05 * (1 - s) + 0.02 * s, worldHeadTarget - torsoY, 0);

    const hAng = quad3(s, COIL_HAND_ANGLE, 0.5, IMPACT_HAND_ANGLE, FINISH_HAND_ANGLE);
    const hRad = COIL_HAND_R + (0.095 + 0.075 * nx) * Math.sin(Math.PI * s);
    // Keep hands at waist/ribcage level adjusted smoothly for pitch height
    const hY = quad3(s, 0.44, 0.5, IMPACT_HAND_Y, FINISH_HAND_Y) - 0.03 * Math.sin(Math.PI * Math.min(1, s * 1.4));
    tmpHandPos.set(Math.sin(hAng) * hRad, hY, Math.cos(hAng) * hRad);

    const bYaw = quad3(batP, COIL_BAT_YAW, 0.41, IMPACT_BAT_YAW, FINISH_BAT_YAW);
    const bPitch = quad3(batP, COIL_BAT_PITCH, 0.41, IMPACT_BAT_PITCH, FINISH_BAT_PITCH);
    setBatDirFromAngles(tmpBatDir, bYaw, bPitch);
    applyBatGrip(rig, tmpHandPos, tmpBatDir);
  } else if (u >= 0.54 && u < 0.8) {
    // 3. Hold full follow-through cleanly (0.54..0.64), then smoothly reset
    const r = u < 0.64 ? 0 : smoothstep01((u - 0.64) / 0.16);
    const torsoY = FINISH_TORSO_Y + (STANCE_TORSO_Y - FINISH_TORSO_Y) * r;
    bodyPivot.position.y = 0.035 - 0.005 * r + bodyHeightDelta * 0.5 * (1 - r);
    bodyPivot.rotation.set(0.04 + 0.02 * r + lowTilt * 0.5 * (1 - r), torsoY, 0.06 * (1 - r));
    headGroup.rotation.set(
      0.02 - 0.06 * r,
      1.35 * (1 - r) + 0.74 * r - torsoY,
      0
    );

    const hAng = FINISH_HAND_ANGLE + (STANCE_HAND_ANGLE - FINISH_HAND_ANGLE) * r;
    const hRad = FINISH_HAND_R + (STANCE_HAND_R - FINISH_HAND_R) * r;
    tmpHandPos.set(Math.sin(hAng) * hRad, FINISH_HAND_Y + (0.41 - FINISH_HAND_Y) * r, Math.cos(hAng) * hRad);

    const bYaw = FINISH_BAT_YAW + (STANCE_BAT_YAW - FINISH_BAT_YAW) * r;
    const bPitch = FINISH_BAT_PITCH + (STANCE_BAT_PITCH - FINISH_BAT_PITCH) * r;
    setBatDirFromAngles(tmpBatDir, bYaw, bPitch);
    applyBatGrip(rig, tmpHandPos, tmpBatDir);
  } else {
    // 4. Clean athletic ready batting stance
    bodyPivot.position.y = 0.03;
    bodyPivot.rotation.set(0.06, STANCE_TORSO_Y, 0);
    headGroup.rotation.set(-0.04, 0.74 - STANCE_TORSO_Y, 0);
    tmpHandPos.set(-0.3, 0.41, 0.12);
    tmpBatDir.set(-0.38, 0.84, -0.39).normalize();
    applyBatGrip(rig, tmpHandPos, tmpBatDir);
  }
}

/**
 * Batter squares around to bunt: pivots open toward the pitcher, crouches slightly,
 * keeps left hand on the bat knob/end (~0.065m) and slides right hand up to 50% (~0.31m on 0.62m bat).
 */
export function applyBatterBuntPose(rig: PawnRig, u: number): void {
  const { bodyPivot, headGroup } = rig;
  const STANCE_TORSO_Y = -0.16;
  const BUNT_TORSO_Y = 1.15;
  const STANCE_HAND_X = -0.3;
  const STANCE_HAND_Y = 0.41;
  const STANCE_HAND_Z = 0.12;
  const BUNT_HAND_X = -0.11;
  const BUNT_HAND_Y = 0.469;
  const BUNT_HAND_Z = 0.378;

  const STANCE_BAT_DIR = tmpBatDir.set(-0.38, 0.84, -0.39).normalize().clone();
  const BUNT_BAT_DIR_X = -0.94;
  const BUNT_BAT_DIR_Y = 0.12;
  const BUNT_BAT_DIR_Z = 0.32;

  if (u < 0.14) {
    bodyPivot.position.y = 0.03;
    bodyPivot.rotation.set(0.06, STANCE_TORSO_Y, 0);
    headGroup.rotation.set(-0.04, 0.74 - STANCE_TORSO_Y, 0);
    tmpHandPos.set(STANCE_HAND_X, STANCE_HAND_Y, STANCE_HAND_Z);
    applyBatGrip(rig, tmpHandPos, STANCE_BAT_DIR);
  } else {
    const sq = smoothstep01((u - 0.14) / 0.16);
    const tap =
      u >= 0.36 && u < 0.5
        ? Math.sin(((u - 0.36) / 0.14) * Math.PI) * 0.06
        : 0;
    const torsoY = STANCE_TORSO_Y + (BUNT_TORSO_Y - STANCE_TORSO_Y) * sq;
    bodyPivot.position.y = 0.03 - 0.015 * sq;
    bodyPivot.rotation.set(0.06 + 0.08 * sq, torsoY, 0);
    headGroup.rotation.set(
      -0.04 + 0.02 * sq,
      0.74 + (1.35 - 0.74) * sq - torsoY,
      0
    );
    tmpHandPos.set(
      STANCE_HAND_X + (BUNT_HAND_X - STANCE_HAND_X) * sq,
      STANCE_HAND_Y + (BUNT_HAND_Y - STANCE_HAND_Y) * sq,
      STANCE_HAND_Z + (BUNT_HAND_Z - STANCE_HAND_Z) * sq + tap
    );
    tmpBatDir
      .set(
        STANCE_BAT_DIR.x + (BUNT_BAT_DIR_X - STANCE_BAT_DIR.x) * sq,
        STANCE_BAT_DIR.y + (BUNT_BAT_DIR_Y - STANCE_BAT_DIR.y) * sq,
        STANCE_BAT_DIR.z + (BUNT_BAT_DIR_Z - STANCE_BAT_DIR.z) * sq
      )
      .normalize();
    // 0.62m bat: bottom left hand stays at 0.065m (knob end), top right hand slides to 0.31m (50%)
    const topOffset = 0.175 + (0.31 - 0.175) * sq;
    const handSpread = 0.11 + (0.245 - 0.11) * sq;
    applyBatGrip(rig, tmpHandPos, tmpBatDir, topOffset, handSpread);
  }
}

/**
 * Symmetric zero-jump round-trip catch-and-throw state machine across localPhase ∈ [0, 1).
 */
export function applyRoundTripActorPose(actor: ActiveActorHandle, localPhase: number) {
  const { rig, handBall, gloveBall } = actor;
  const { bodyPivot, torsoGroup, headGroup, leftHandAnchor, rightHandAnchor } = rig;

  bodyPivot.position.set(0, 0.03, 0);
  torsoGroup.position.set(0, 0, 0);
  torsoGroup.rotation.set(0, 0, 0);
  torsoGroup.scale.set(1, 1, 1);
  headGroup.rotation.set(0, 0, 0);
  rightHandAnchor.rotation.set(0, 0, 0);

  if (localPhase < 0.08) {
    const t = localPhase / 0.08;
    const w = t * t * (3 - 2 * t);
    bodyPivot.rotation.set(0, -0.22 * w, 0);
    rightHandAnchor.position.set(-0.44 - 0.06 * w, 0.68 + 0.1 * w, 0.14 - 0.24 * w);
    leftHandAnchor.position.set(0.4 + 0.02 * w, 0.46, 0.32);
    leftHandAnchor.rotation.set(0, -0.06, 0);
    handBall.visible = true;
    gloveBall.visible = false;
  } else if (localPhase < 0.14) {
    const f = (localPhase - 0.08) / 0.06;
    // Accelerate smoothly into release so the arm whip matches the ball exit speed
    const p = 0.35 * f + 0.65 * f * f;
    bodyPivot.rotation.set(0.05 * p, -0.22 * (1 - p), 0);
    rightHandAnchor.position.set(-0.5 + 0.04 * p, 0.78 - 0.04 * p, -0.1 + 0.44 * p);
    leftHandAnchor.position.set(0.42, 0.46 + 0.01 * p, 0.32);
    leftHandAnchor.rotation.set(0, -0.06, 0);
    handBall.visible = true;
    gloveBall.visible = false;
  } else if (localPhase < 0.25) {
    const g = (localPhase - 0.14) / 0.11;
    const s = g * g * (3 - 2 * g);
    // Continue forward momentum past release before curving smoothly down into ready stance
    bodyPivot.rotation.set(0.05 * (1 - s) + 0.06 * Math.sin(g * Math.PI), 0, 0);
    rightHandAnchor.position.set(
      -0.46 + 0.08 * s,
      0.74 - 0.34 * s,
      0.34 + 0.11 * Math.sin(g * Math.PI) - 0.16 * s
    );
    leftHandAnchor.position.set(0.42 + 0.02 * s, 0.47 + 0.01 * s, 0.32 + 0.02 * s);
    leftHandAnchor.rotation.set(-0.04 * s, -0.06 * (1 - s), 0);
    handBall.visible = false;
    gloveBall.visible = false;
  } else if (localPhase < 0.8) {
    bodyPivot.rotation.set(0, 0, 0);
    rightHandAnchor.position.set(-0.38, 0.4, 0.18);
    leftHandAnchor.position.set(0.44, 0.48, 0.34);
    leftHandAnchor.rotation.set(-0.04, 0, 0);
    handBall.visible = false;
    gloveBall.visible = false;
  } else if (localPhase < 0.87) {
    const t = (localPhase - 0.8) / 0.07;
    const recoil = Math.sin(t * Math.PI) * 0.07;
    bodyPivot.rotation.set(-0.04 * Math.sin(t * Math.PI), 0, 0);
    leftHandAnchor.position.set(0.44, 0.48, 0.34 - recoil);
    leftHandAnchor.rotation.set(-0.04, 0, 0);
    rightHandAnchor.position.set(-0.38 + 0.14 * t, 0.4 + 0.08 * t, 0.18 + 0.12 * t);
    gloveBall.visible = true;
    handBall.visible = false;
  } else if (localPhase < 0.92) {
    const m = (localPhase - 0.87) / 0.05;
    const s = m * m * (3 - 2 * m);
    bodyPivot.rotation.set(0, 0, 0);
    leftHandAnchor.position.set(0.44 - 0.26 * s, 0.48 + 0.02 * s, 0.34);
    leftHandAnchor.rotation.set(-0.04 * (1 - s), 0, 0);
    rightHandAnchor.position.set(-0.24 + 0.424 * s, 0.48 - 0.019 * s, 0.3 + 0.002 * s);
    gloveBall.visible = true;
    handBall.visible = false;
  } else {
    const m = (localPhase - 0.92) / 0.08;
    const s = m * m * (3 - 2 * m);
    bodyPivot.rotation.set(0, 0, 0);
    leftHandAnchor.position.set(0.18 + 0.22 * s, 0.5 - 0.04 * s, 0.34 - 0.02 * s);
    leftHandAnchor.rotation.set(0, -0.06 * s, 0);
    rightHandAnchor.position.set(0.184 - 0.624 * s, 0.461 + 0.219 * s, 0.302 - 0.162 * s);
    gloveBall.visible = false;
    handBall.visible = true;
  }
}

export function updateDroppedBatToss(
  bat: THREE.Group | null | undefined,
  phase: number,
  startU: number,
  hideAtU = 0.96
) {
  if (!bat) return;
  if (phase < startU || phase >= hideAtU) {
    bat.visible = false;
    return;
  }
  bat.visible = true;
  const tossEndU = Math.min(hideAtU, startU + 0.08);
  if (phase < tossEndU) {
    const bt = (phase - startU) / Math.max(0.01, tossEndU - startU);
    bat.position.set(
      -0.35 + (0.75 - -0.35) * bt,
      0.45 * (1 - bt) + 0.035 * bt + Math.sin(bt * Math.PI) * 0.35,
      0.22 + (-0.45 - 0.22) * bt
    );
    bat.rotation.set(
      Math.PI * 0.5,
      0,
      0.4 + (-Math.PI * 0.3 - 0.4) * bt + Math.sin(bt * Math.PI) * 1.4
    );
  } else {
    bat.position.set(0.75, 0.035, -0.45);
    bat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.3);
  }
}

/** Handles catcher/3B coach sign animations; returns true if the actor was handled. */
export function applySignPose(
  actor: ActiveActorHandle,
  signAnimation: "catcher" | "coach" | undefined,
  elapsed: number
): boolean {
  if (signAnimation === "catcher") {
    if (actor.rig.role === "catcher") {
      setPawnPose(actor.rig, "action");
      actor.rig.leftHandAnchor.position.set(0.24, 0.44, 0.34);
      const su = (elapsed % 3.6) / 3.6;
      let rx = -0.02;
      let ry = 0.24;
      let rz = 0.34;
      if (su >= 0.12 && su < 0.32) {
        const b = Math.sin(((su - 0.12) / 0.2) * Math.PI);
        ry -= 0.08 * b;
        rz += 0.06 * b;
      } else if (su >= 0.38 && su < 0.58) {
        const b = Math.sin(((su - 0.38) / 0.2) * Math.PI * 2);
        rx += 0.06 * b;
        ry = 0.2;
        rz += 0.05;
      } else if (su >= 0.64 && su < 0.84) {
        const b = Math.sin(((su - 0.64) / 0.2) * Math.PI);
        ry -= 0.09 * b;
        rz += 0.07 * b;
      }
      actor.rig.rightHandAnchor.position.set(rx, ry, rz);
      return true;
    }
    if (actor.rig.role === "pitcher") {
      setPawnPose(actor.rig, "idle");
      const su = (elapsed % 3.6) / 3.6;
      actor.rig.headGroup.rotation.x =
        su >= 0.78 && su < 0.94 ? Math.sin(((su - 0.78) / 0.16) * Math.PI * 2) * 0.12 : 0;
      return true;
    }
  } else if (signAnimation === "coach") {
    if (actor.id === "coach-3b") {
      setPawnPose(actor.rig, "idle");
      const cu = (elapsed % 4.8) / 4.8;
      if (cu >= 0.05 && cu < 0.25) {
        // 摸帽檐
        const s = Math.sin(((cu - 0.05) / 0.2) * Math.PI);
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.2 * s,
          0.35 + 0.61 * s,
          0.1 + 0.1 * s
        );
        actor.rig.headGroup.rotation.x = 0.08 * s;
      } else if (cu >= 0.28 && cu < 0.48) {
        // 拍胸口
        const s = Math.min(1, Math.sin(((cu - 0.28) / 0.2) * Math.PI) * 1.4);
        const tap = Math.abs(Math.sin(((cu - 0.28) / 0.2) * Math.PI * 2));
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.34 * s,
          0.35 + 0.27 * s,
          0.1 + 0.14 * s + 0.05 * tap
        );
      } else if (cu >= 0.52 && cu < 0.72) {
        // 摸手臂
        const s = Math.sin(((cu - 0.52) / 0.2) * Math.PI);
        actor.rig.leftHandAnchor.position.set(0.38 - 0.06 * s, 0.35 + 0.14 * s, 0.1 + 0.12 * s);
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.6 * s,
          0.35 + 0.19 * s,
          0.1 + 0.14 * s
        );
      } else if (cu >= 0.76 && cu < 0.94) {
        // 指向进攻方向
        const s = Math.sin(((cu - 0.76) / 0.18) * Math.PI);
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.1 * s,
          0.35 + 0.33 * s,
          0.1 + 0.26 * s
        );
      }
      return true;
    }
    if (actor.team === "offense" && actor.id !== "coach-3b") {
      setPawnPose(actor.rig, "idle");
      const lookToCoach = Math.atan2(
        -5.6 - actor.homePosition.x,
        -3.2 - actor.homePosition.z
      );
      actor.rig.root.rotation.y = lookToCoach;
      const cu = (elapsed % 4.8) / 4.8;
      actor.rig.headGroup.rotation.x =
        cu >= 0.72 && cu < 0.96
          ? Math.abs(Math.sin(((cu - 0.72) / 0.24) * Math.PI * 2)) * 0.28
          : 0;
      return true;
    }
  }
  return false;
}
