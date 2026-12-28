import * as THREE from "three";
import { HEAD_REST_Y, type PawnPose, type PawnRig } from "../types";

// Crouched torso height scale (0.76 * 0.565 = 0.429) + 0.032 gap + 0.24 head radius
const CATCHER_CROUCH_HEAD_Y = 0.701;

const BAT_UP_AXIS = new THREE.Vector3(0, 1, 0);
const tmpHandPos = new THREE.Vector3();
const tmpBatDir = new THREE.Vector3();

/**
 * Aligns both batter hands cleanly onto the bat grip (default: top right hand at y=0.175,
 * bottom left hand at y=0.065 just above the knob) along `batDir` in bodyPivot space.
 */
export function applyBatGrip(
  rig: PawnRig,
  topHandPos: THREE.Vector3,
  batDir: THREE.Vector3,
  topOffset = 0.175,
  handSpread = 0.11
): void {
  const { rightHandAnchor, leftHandAnchor, batGroup } = rig;
  rightHandAnchor.position.copy(topHandPos);
  rightHandAnchor.rotation.set(0, 0, 0);
  leftHandAnchor.position.copy(topHandPos).addScaledVector(batDir, -handSpread);
  leftHandAnchor.rotation.set(0, 0, 0);
  if (batGroup) {
    batGroup.position.copy(batDir).multiplyScalar(-topOffset);
    batGroup.quaternion.setFromUnitVectors(BAT_UP_AXIS, batDir);
  }
}

export function setPawnPose(rig: PawnRig, pose: PawnPose): void {
  rig.pose = pose;
  const { role, bodyPivot, torsoGroup, headGroup, leftHandAnchor, rightHandAnchor, batGroup } = rig;

  bodyPivot.position.set(0, 0.03, 0);
  bodyPivot.rotation.set(0, 0, 0);
  bodyPivot.scale.set(1, 1, 1);
  torsoGroup.position.set(0, 0, 0);
  torsoGroup.rotation.set(0, 0, 0);
  torsoGroup.scale.set(1, 1, 1);
  headGroup.position.set(0, HEAD_REST_Y, 0);
  headGroup.rotation.set(0, 0, 0);
  leftHandAnchor.rotation.set(0, 0, 0);
  rightHandAnchor.rotation.set(0, 0, 0);

  if (pose === "celebrate") {
    bodyPivot.position.y = 0.08;
    headGroup.rotation.x = -0.1;
    leftHandAnchor.position.set(0.38, 0.82, 0.1);
    leftHandAnchor.rotation.set(-0.2, 0.2, -0.25);
    rightHandAnchor.position.set(-0.38, 0.82, 0.1);
    rightHandAnchor.rotation.set(-0.2, -0.2, 0.25);
    if (batGroup) {
      batGroup.visible = true;
      batGroup.position.set(0, 0.03, 0);
      batGroup.rotation.set(0.15, 0, 0.32);
    }
    return;
  }

  if (pose === "run") {
    bodyPivot.rotation.x = 0.16;
    headGroup.rotation.x = -0.12;
    leftHandAnchor.position.set(0.38, 0.36, 0.2);
    rightHandAnchor.position.set(-0.38, 0.36, -0.16);
    if (batGroup) {
      batGroup.visible = false;
    }
    return;
  }

  if (batGroup) batGroup.visible = true;

  if (pose === "action") {
    switch (role) {
      case "pitcher":
        bodyPivot.rotation.y = -0.26;
        bodyPivot.rotation.x = 0.06;
        headGroup.rotation.y = 0.26;
        leftHandAnchor.position.set(0.34, 0.45, 0.34);
        leftHandAnchor.rotation.set(-0.08, -0.22, 0);
        rightHandAnchor.position.set(-0.4, 0.72, -0.14);
        rightHandAnchor.rotation.set(-0.2, 0.15, 0.2);
        return;

      case "batter":
        bodyPivot.rotation.set(0.07, -0.18, 0);
        headGroup.rotation.set(-0.04, 0.88, 0);
        tmpHandPos.set(-0.3, 0.57, 0.12);
        tmpBatDir.set(-0.42, 0.82, -0.39).normalize();
        applyBatGrip(rig, tmpHandPos, tmpBatDir);
        return;

      case "fielder":
        bodyPivot.rotation.x = 0.06;
        leftHandAnchor.position.set(0.4, 0.46, 0.32);
        leftHandAnchor.rotation.set(-0.06, -0.16, -0.05);
        rightHandAnchor.position.set(-0.36, 0.34, 0.12);
        return;

      case "catcher":
        // Catcher's squat crouch: compress ONLY torsoGroup so head/mask/mitt stay 100% undistorted!
        bodyPivot.position.y = 0.015;
        torsoGroup.scale.set(1.06, 0.76, 1.08);
        torsoGroup.rotation.x = 0.16;
        headGroup.position.set(0, CATCHER_CROUCH_HEAD_Y, 0.05);
        headGroup.rotation.x = -0.06;
        leftHandAnchor.position.set(0.18, 0.47, 0.4);
        leftHandAnchor.rotation.set(0.04, -0.22, 0);
        rightHandAnchor.position.set(-0.34, 0.25, 0.12);
        return;

      case "umpire":
        bodyPivot.rotation.y = -0.14;
        headGroup.rotation.y = 0.14;
        leftHandAnchor.position.set(0.37, 0.35, 0.1);
        rightHandAnchor.position.set(-0.42, 0.78, 0.18);
        return;

      default:
        leftHandAnchor.position.set(0.37, 0.34, 0.08);
        rightHandAnchor.position.set(-0.37, 0.34, 0.08);
        return;
    }
  }

  // Cozy "idle" stance
  switch (role) {
    case "pitcher":
      leftHandAnchor.position.set(0.4, 0.38, 0.18);
      leftHandAnchor.rotation.set(0.06, -0.2, 0);
      rightHandAnchor.position.set(-0.38, 0.34, 0.12);
      break;

    case "batter":
      bodyPivot.rotation.set(0.03, -0.08, 0);
      headGroup.rotation.set(-0.02, 0.55, 0);
      tmpHandPos.set(-0.31, 0.49, 0.14);
      tmpBatDir.set(-0.28, 0.9, -0.33).normalize();
      applyBatGrip(rig, tmpHandPos, tmpBatDir);
      break;

    case "catcher":
      bodyPivot.position.y = 0.015;
      torsoGroup.scale.set(1.06, 0.78, 1.08);
      torsoGroup.rotation.x = 0.14;
      headGroup.position.set(0, CATCHER_CROUCH_HEAD_Y + 0.01, 0.04);
      headGroup.rotation.x = -0.05;
      leftHandAnchor.position.set(0.18, 0.45, 0.38);
      leftHandAnchor.rotation.set(0.04, -0.22, 0);
      rightHandAnchor.position.set(-0.34, 0.24, 0.1);
      break;

    case "fielder":
      leftHandAnchor.position.set(0.41, 0.37, 0.2);
      leftHandAnchor.rotation.set(0.08, -0.18, 0);
      rightHandAnchor.position.set(-0.38, 0.32, 0.08);
      break;

    default:
      leftHandAnchor.position.set(0.37, 0.31, 0.06);
      rightHandAnchor.position.set(-0.37, 0.31, 0.06);
      break;
  }
}

export function updatePawnAnimation(
  rig: PawnRig,
  elapsed: number,
  phaseOffset = 0
): void {
  const t = elapsed + phaseOffset;
  const { pose, bodyPivot, headGroup, leftHandAnchor, rightHandAnchor, shadowMesh } = rig;

  if (pose === "run") {
    const stride = Math.sin(t * 9.5);
    const hop = Math.abs(Math.sin(t * 9.5));
    bodyPivot.position.y = 0.03 + hop * 0.1;
    bodyPivot.rotation.z = stride * 0.06;
    headGroup.position.y = HEAD_REST_Y + hop * 0.006;
    leftHandAnchor.position.z = 0.02 + stride * 0.22;
    leftHandAnchor.position.y = 0.36 + Math.abs(stride) * 0.05;
    rightHandAnchor.position.z = 0.02 - stride * 0.22;
    rightHandAnchor.position.y = 0.36 + Math.abs(stride) * 0.05;
    const s = 1 - hop * 0.16;
    shadowMesh.scale.set(1.04 * s, 1, 0.92 * s);
    return;
  }

  if (pose === "celebrate") {
    const jump = Math.max(0, Math.sin(t * 6.2));
    bodyPivot.position.y = 0.03 + jump * 0.16;
    headGroup.position.y = HEAD_REST_Y + jump * 0.008;
    leftHandAnchor.position.y = 0.8 + jump * 0.09;
    rightHandAnchor.position.y = 0.8 + jump * 0.09;
    const s = 1 - jump * 0.2;
    shadowMesh.scale.set(1.04 * s, 1, 0.92 * s);
    return;
  }

  const bob = Math.sin(t * 2.5);
  const isCatcherCrouch = rig.role === "catcher" && (pose === "action" || pose === "idle");
  const baseY = isCatcherCrouch ? 0.015 : 0.03;
  const restHeadY = isCatcherCrouch ? CATCHER_CROUCH_HEAD_Y : HEAD_REST_Y;
  bodyPivot.position.y = baseY + bob * 0.01;
  headGroup.position.y = restHeadY + Math.sin(t * 2.5 - 0.25) * 0.004;
  shadowMesh.scale.set(1.04, 1, 0.92);
}
