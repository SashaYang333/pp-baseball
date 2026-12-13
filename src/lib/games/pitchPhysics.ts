import * as THREE from "three";
import {
  PITCH_PHYSICS_CONFIG,
  STRIKE_ZONE_CONFIG,
} from "@/config/games";
import type { PitchTrajectory, PitchTypeId } from "./types";

/**
 * Checks whether any part of the 3D baseball (radius = ballRadius) intersects the strike zone.
 */
export function isPointInStrikeZone(x: number, y: number): boolean {
  const dx = Math.max(0, Math.abs(x - STRIKE_ZONE_CONFIG.centerX) - STRIKE_ZONE_CONFIG.halfWidth);
  const dy = Math.max(0, Math.abs(y - STRIKE_ZONE_CONFIG.centerY) - STRIKE_ZONE_CONFIG.halfHeight);
  return dx * dx + dy * dy <= STRIKE_ZONE_CONFIG.ballRadius * STRIKE_ZONE_CONFIG.ballRadius;
}

/**
 * Builds a complete 3D pitch trajectory from release point to home plate.
 */
export function buildPitchTrajectory(params: {
  pitchType: PitchTypeId;
  targetX: number;
  targetY: number;
  speedMultiplier?: number;
  breakMultiplier?: number;
}): PitchTrajectory {
  const spec = PITCH_PHYSICS_CONFIG[params.pitchType];
  const speedMul = params.speedMultiplier ?? 1;
  const breakMul = params.breakMultiplier ?? 1;

  return {
    pitchType: params.pitchType,
    startPos: [...STRIKE_ZONE_CONFIG.pitchReleasePos],
    targetX: params.targetX,
    targetY: params.targetY,
    targetZ: STRIKE_ZONE_CONFIG.plateZ,
    breakX: spec.breakX * breakMul,
    breakY: spec.breakY * breakMul,
    breakStartU: spec.breakStartU,
    flightDuration: spec.flightDuration / speedMul,
    speedKmh: Math.round(spec.speedKmh * speedMul),
    isStrike: isPointInStrikeZone(params.targetX, params.targetY),
  };
}

/**
 * Samples the 3D world position of a pitch at normalized progress u.
 * When u > 1, the ball continues smoothly along its final tangent toward catcher's mitt.
 * To ensure the pitch crosses (targetX, targetY) at u = 1, the pre-break aim line
 * compensates for the late-break offset.
 */
export function samplePitchPosition(
  trajectory: PitchTrajectory,
  u: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const [sx, sy, sz] = trajectory.startPos;
  const aimX = trajectory.targetX - trajectory.breakX;
  const aimY = trajectory.targetY - trajectory.breakY;
  const clampedU = Math.min(u, 1.28);

  const baseX = THREE.MathUtils.lerp(sx, aimX, clampedU);
  const baseY = THREE.MathUtils.lerp(sy, aimY, clampedU);
  const baseZ = THREE.MathUtils.lerp(sz, trajectory.targetZ, clampedU);

  // Gravity arc scales with flight duration (fastballs stay flat; slow curves arc higher)
  const liftScale = THREE.MathUtils.clamp((trajectory.flightDuration - 0.54) / 0.24, 0.15, 1.0);
  const arcLift = Math.sin(Math.min(1, Math.max(0, clampedU)) * Math.PI) * 0.08 * liftScale;

  // Late break curve: 0 before breakStartU, smoothly ramps to 1 at u = 1
  const breakSpan = Math.max(0.05, 1 - trajectory.breakStartU);
  const rawBreakT = Math.max(0, (clampedU - trajectory.breakStartU) / breakSpan);
  const breakT = rawBreakT <= 1 ? rawBreakT * rawBreakT : 1 + (rawBreakT - 1) * 1.1;

  // Knuckleball dances unpredictably mid-flight while converging back onto the target at u = 1
  const flutterEnvelope =
    trajectory.pitchType === "knuckle"
      ? Math.sin(Math.min(1, Math.max(0, clampedU)) * Math.PI)
      : 0;
  const flutterX = flutterEnvelope * Math.sin(clampedU * Math.PI * 5) * 0.065;
  const flutterY = flutterEnvelope * Math.cos(clampedU * Math.PI * 4) * 0.05;

  return out.set(
    baseX + trajectory.breakX * breakT + flutterX,
    baseY + trajectory.breakY * breakT + arcLift + flutterY,
    baseZ
  );
}

/**
 * Per-pitch 3D angular spin rates [rx, ry, rz] (rad/s) for a right-handed pitcher throwing toward +Z.
 * - Backspin (four-seam): rx < 0 (top moves toward pitcher -Z)
 * - Topspin (curve): rx > 0 (top moves toward plate +Z)
 * - Glove-side break (+X): ry < 0; Arm-side break (-X): ry > 0
 * - Gyro/bullet spiral: rz != 0
 * - Knuckleball: near-zero spin so seams visibly float
 */
export const PITCH_SPIN_RATES: Record<PitchTypeId, readonly [number, number, number]> = {
  "four-seam": [-28, 1.5, 0],
  sinker: [-12, 16, -12],
  cutter: [-22, -11, 14],
  splitter: [-8, 2, 3],
  slider: [6, -16, 28],
  slurve: [18, -14, 14],
  sweeper: [5, -24, 24],
  curve: [30, -2, -2],
  changeup: [-13, 12, -8],
  screwball: [18, 18, -14],
  knuckle: [0.9, 1.3, 0.7],
};

/**
 * Applies authentic per-pitch 3D spin rotation to the baseball mesh during flight.
 */
export function applyPitchSpinRotation(
  ball: THREE.Object3D,
  pitchType: PitchTypeId,
  dt: number
): void {
  const [rx, ry, rz] = PITCH_SPIN_RATES[pitchType];
  ball.rotation.x += rx * dt;
  ball.rotation.y += ry * dt;
  ball.rotation.z += rz * dt;
}

// Right-handed batter stands at x = -0.72 with torso/hands reaching ~ -0.46.
// Keep inside pitches >= -0.37 at plate and >= -0.39 across the entire batter-box flight envelope.
const BATTER_SAFE_INSIDE_TARGET_X = -0.37;
const BATTER_SAFE_ENVELOPE_MIN_X = -0.39;
const tmpCheckPos = new THREE.Vector3();

function isPitchSafeFromBatter(
  x: number,
  y: number,
  pitchType?: PitchTypeId
): boolean {
  if (x < BATTER_SAFE_INSIDE_TARGET_X) return false;
  if (!pitchType) return true;

  const traj = buildPitchTrajectory({ pitchType, targetX: x, targetY: y });
  for (const u of [0.65, 0.78, 0.9, 1.0, 1.12]) {
    samplePitchPosition(traj, u, tmpCheckPos);
    if (tmpCheckPos.x < BATTER_SAFE_ENVELOPE_MIN_X && tmpCheckPos.y < 1.12) {
      return false;
    }
  }
  return true;
}

/**
 * Generates a random pitch target either inside the strike zone or in the outer ball zone,
 * strictly avoiding hit-by-pitch (HBP) collisions with the right-handed batter on the inside.
 */
export function randomPitchTarget(
  wantStrike: boolean,
  pitchType?: PitchTypeId
): { x: number; y: number } {
  const {
    centerX,
    centerY,
    halfWidth,
    halfHeight,
    pitchBoundsHalfWidth,
    pitchBoundsHalfHeight,
  } = STRIKE_ZONE_CONFIG;

  if (wantStrike) {
    for (let i = 0; i < 12; i++) {
      const x = centerX + (Math.random() * 2 - 1) * (halfWidth * 0.88);
      const y = centerY + (Math.random() * 2 - 1) * (halfHeight * 0.88);
      if (isPitchSafeFromBatter(x, y, pitchType)) {
        return { x, y };
      }
    }
    return {
      x: centerX + Math.random() * (halfWidth * 0.75),
      y: centerY + (Math.random() * 2 - 1) * (halfHeight * 0.82),
    };
  }

  // Asymmetric outer ball bounds: wide outside (+X), tight non-HBP inside (-X), plus high/low
  // 3D baseball at scale=0.9 has radius 0.084 * 0.9 = 0.0756m; require >= 0.095m clearance
  // outside the wireframe so a Ball never visually clips the strike zone border.
  const minX = BATTER_SAFE_INSIDE_TARGET_X;
  const maxX = centerX + pitchBoundsHalfWidth + 0.06;
  const minY = Math.max(0.15, centerY - pitchBoundsHalfHeight - 0.02);
  const maxY = centerY + pitchBoundsHalfHeight + 0.04;
  const ballClearance = 0.095;

  for (let i = 0; i < 40; i++) {
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);
    const marginX = Math.abs(x - centerX) - halfWidth;
    const marginY = Math.abs(y - centerY) - halfHeight;
    if ((marginX > ballClearance || marginY > ballClearance) && isPitchSafeFromBatter(x, y, pitchType)) {
      return { x, y };
    }
  }

  // Fallback: clean outside ball away from the batter
  return {
    x: centerX + halfWidth + 0.18,
    y: centerY - halfHeight * 0.35,
  };
}
