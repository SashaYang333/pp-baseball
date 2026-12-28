import { setPawnPose, type PawnRig } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";

export type UmpireCallGesture = "idle" | "strike" | "ball" | "foul" | "strikeout" | "walk" | "hbp";

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Default crouched home-plate umpire stance facing home plate.
 */
export function applyUmpireIdlePose(rig: PawnRig): void {
  setPawnPose(rig, "idle");
  rig.root.rotation.y = Math.PI;
  rig.bodyPivot.rotation.set(0.08, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
}

/**
 * Strike call: extend right arm up and to the right.
 */
export function applyUmpireStrikePose(rig: PawnRig, t01: number): void {
  const s = smoothstep01(t01);
  setPawnPose(rig, "idle");
  rig.root.rotation.y = Math.PI;
  rig.headGroup.rotation.set(-0.05 * s, -0.42 * s, 0);
  rig.bodyPivot.rotation.set(-0.06 * s, -0.14 * s, 0);
  rig.rightHandAnchor.position.set(
    -0.38 - 0.32 * s,
    0.35 + 0.69 * s,
    0.1 + 0.14 * s
  );
}

/**
 * Calm Ball call: upright stance with a clear left-right head shake.
 */
export function applyUmpireBallPose(rig: PawnRig, t01: number): void {
  const bt = Math.max(0, Math.min(1, t01));
  setPawnPose(rig, "idle");
  rig.root.rotation.y = Math.PI;
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, Math.sin(bt * Math.PI * 4) * 0.3, 0);
}

/**
 * Foul Ball / Dead Ball call: raise both arms high.
 */
export function applyUmpireFoulPose(rig: PawnRig, t01: number, facingRad = Math.PI): void {
  const s = smoothstep01(t01);
  setPawnPose(rig, "idle");
  rig.root.rotation.y = facingRad;
  rig.bodyPivot.rotation.set(-0.04 * s, 0, 0);
  rig.headGroup.rotation.set(-0.1 * s, 0, 0);
  rig.leftHandAnchor.position.set(0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
  rig.leftHandAnchor.rotation.set(-0.2 * s, 0.2 * s, -0.25 * s);
  rig.rightHandAnchor.position.set(-0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
  rig.rightHandAnchor.rotation.set(-0.2 * s, -0.2 * s, 0.25 * s);
}

/**
 * Walk (Ball Four) call: turn and point decisively toward first base.
 */
export function applyUmpireWalkPose(rig: PawnRig, t01: number): void {
  const s = smoothstep01(t01);
  setPawnPose(rig, "idle");
  rig.root.rotation.y = Math.atan2(
    FIELD_COORDS.first.x - FIELD_COORDS.umpire.x,
    FIELD_COORDS.first.z - FIELD_COORDS.umpire.z
  );
  rig.bodyPivot.rotation.set(-0.04 * s, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.rightHandAnchor.position.set(-0.38 + 0.1 * s, 0.35 + 0.34 * s, 0.1 + 0.34 * s);
}

/**
 * Strikeout (Strike 3) call: raise right arm (0..0.36) then chop decisively downward (0.36..1).
 */
export function applyUmpireStrikeoutPose(rig: PawnRig, t01: number): void {
  const p = Math.max(0, Math.min(1, t01));
  setPawnPose(rig, "idle");
  rig.root.rotation.y = Math.PI;
  rig.headGroup.rotation.set(0, 0, 0);

  if (p < 0.36) {
    const s = smoothstep01(p / 0.36);
    rig.rightHandAnchor.position.set(-0.38 - 0.04 * s, 0.35 + 0.69 * s, 0.1 + 0.04 * s);
    rig.bodyPivot.rotation.set(-0.06 * s, 0, 0);
  } else {
    const ct = (p - 0.36) / 0.64;
    const s = smoothstep01(ct);
    rig.rightHandAnchor.position.set(-0.42, 1.04 - 0.74 * s, 0.14 + 0.32 * s);
    rig.bodyPivot.rotation.set(-0.06 + 0.2 * Math.sin(ct * Math.PI), 0, 0);
  }
}

/**
 * Infield Fly call: face the pop-up and point right arm straight skyward.
 */
export function applyUmpireInfieldFlyPose(
  rig: PawnRig,
  t01: number,
  facingRad = Math.PI
): void {
  const s = smoothstep01(t01);
  setPawnPose(rig, "idle");
  rig.root.rotation.y = facingRad;
  rig.bodyPivot.rotation.set(-0.06 * s, 0, 0);
  rig.headGroup.rotation.set(-0.22 * s, 0, 0);
  rig.rightHandAnchor.position.set(-0.36 + 0.08 * s, 0.35 + 0.78 * s, 0.1 + 0.08 * s);
  rig.rightHandAnchor.rotation.set(-0.18 * s, 0, 0.12 * s);
}
