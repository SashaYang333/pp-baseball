import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import type { PawnRig } from "@/components/characters/3d";

/**
 * Centralized default timing & position constants for 3D rule animations.
 * Adjust here to tune swing speed, throw cadence, running cadence, or dugout exits globally.
 */
export const RULE_ANIM_DEFAULTS = {
  SWING_CYCLE_SEC: 1.16,
  SWING_IMPACT_U: 0.42,
  THROW_CYCLE_SEC: 1.16,
  THROW_RELEASE_U: 0.24,
  OFFENSE_DUGOUT: [-5.8, 0, 0.2] as readonly [number, number, number],
  DEFENSE_DUGOUT: [5.8, 0, 0.2] as readonly [number, number, number],
  RUN_CADENCE: {
    JOG: 1.0,
    NORMAL: 1.25,
    SPRINT: 1.45,
    DASH: 1.65,
  },
} as const;

export function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function lerpAngle(from: number, to: number, t: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * Math.max(0, Math.min(1, t));
}

/**
 * Maps normalized cycle/step phase to batter swing progress u ∈ [0, 1],
 * aligning impact (0.42) with `impactPhase` at `swingCycleSec` speed.
 */
export function calcSwingU(
  phase: number,
  impactPhase: number,
  stepDurationSec: number,
  swingCycleSec: number = RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC
): number {
  return Math.max(
    0,
    Math.min(
      1,
      RULE_ANIM_DEFAULTS.SWING_IMPACT_U + (phase - impactPhase) * (stepDurationSec / swingCycleSec)
    )
  );
}

/**
 * Umpire OUT call: raises right arm then punches decisively downward.
 */
export function applyUmpireOutGesture(
  rig: PawnRig,
  phase: number,
  startPhase: number,
  raiseSpan = 0.04,
  chopSpan = 0.08
): void {
  const raiseEnd = startPhase + raiseSpan;
  const chopEnd = raiseEnd + chopSpan;
  if (phase < raiseEnd) {
    const s = smoothstep01((phase - startPhase) / Math.max(0.001, raiseSpan));
    rig.rightHandAnchor.position.set(-0.38 - 0.04 * s, 0.35 + 0.69 * s, 0.1 + 0.04 * s);
    rig.bodyPivot.rotation.x = -0.06 * s;
  } else {
    const ct = Math.min(1, (phase - raiseEnd) / Math.max(0.001, chopEnd - raiseEnd));
    const s = smoothstep01(ct);
    rig.rightHandAnchor.position.set(-0.42, 1.04 - 0.74 * s, 0.14 + 0.32 * s);
    rig.bodyPivot.rotation.x = -0.06 + 0.2 * Math.sin(ct * Math.PI);
  }
}

/**
 * Umpire SAFE call: spreads both arms wide horizontally.
 */
export function applyUmpireSafeGesture(
  rig: PawnRig,
  phase: number,
  startPhase: number,
  spreadSpan = 0.08
): void {
  const s = smoothstep01((phase - startPhase) / Math.max(0.001, spreadSpan));
  rig.bodyPivot.rotation.set(0.06 * s, 0, 0);
  rig.leftHandAnchor.position.set(0.38 + 0.44 * s, 0.35 + 0.38 * s, 0.1 + 0.06 * s);
  rig.leftHandAnchor.rotation.set(0, 0, -0.35 * s);
  rig.rightHandAnchor.position.set(-0.38 - 0.44 * s, 0.35 + 0.38 * s, 0.1 + 0.06 * s);
  rig.rightHandAnchor.rotation.set(0, 0, 0.35 * s);
}

/**
 * Moves a pawn along a multi-segment waypoint path with facing rotation and running animation.
 */
export function movePawnAlongWaypoints(
  rig: PawnRig,
  waypoints: readonly (readonly [number, number, number])[],
  t: number,
  elapsed: number,
  phaseOffset: number,
  cadence: number = RULE_ANIM_DEFAULTS.RUN_CADENCE.NORMAL
): void {
  if (waypoints.length < 2) return;
  const clamped = Math.max(0, Math.min(1, t));
  const segs = waypoints.length - 1;
  const scaled = clamped * segs;
  const segIdx = Math.min(Math.floor(scaled), segs - 1);
  const segT = scaled - segIdx;
  const a = waypoints[segIdx];
  const b = waypoints[segIdx + 1];
  if (rig.pose !== "run") setPawnPose(rig, "run");
  rig.root.position.set(
    a[0] + (b[0] - a[0]) * segT,
    a[1] + (b[1] - a[1]) * segT,
    a[2] + (b[2] - a[2]) * segT
  );
  rig.root.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
  updatePawnAnimation(rig, elapsed * cadence, phaseOffset);
}
