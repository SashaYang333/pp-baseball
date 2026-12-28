import { setPawnPose } from "@/components/characters/3d";
import { lerpAngle, smoothstep01 } from "@/components/rules/3d/actorMotionPresets";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type { ThrowTimelineEvent, Vec3 } from "@/data/glossary/sceneSchema";
import { yawBetween } from "./resolveTimelineScene";
import { findActorById, type CompiledPlayTimeline } from "./timelineTypes";

/**
 * Animates a continuous catcher pop-time throw (recoil -> smooth rise & forward step ->
 * chest ball transfer "导手" -> cock & whip -> follow-through -> return to squat),
 * plus the pitcher's sidestep/duck when the throw crosses over the mound toward 2B.
 */
export function applyCatcherPopThrowAndPitcherDuck(
  compiled: CompiledPlayTimeline,
  actors: ActiveActorHandle[],
  sender: ActiveActorHandle,
  th: ThrowTimelineEvent,
  catcherPopCatchAt: number,
  targetPos: Vec3,
  playTime: number
): void {
  const stepPos: Vec3 = [0.12, sender.homePosition.y, 0.35];
  const throwYaw = yawBetween(stepPos, targetPos);
  const setCatcherStand = (standS: number) => {
    sender.rig.bodyPivot.position.set(0, 0.015 + 0.015 * standS, 0);
    sender.rig.torsoGroup.scale.set(
      1.06 - 0.06 * standS,
      0.76 + 0.24 * standS,
      1.08 - 0.08 * standS
    );
    sender.rig.torsoGroup.rotation.set(0.16 * (1 - standS), 0, 0);
    sender.rig.headGroup.position.set(
      0,
      0.701 + (0.837 - 0.701) * standS,
      0.05 * (1 - standS)
    );
    sender.rig.headGroup.rotation.set(-0.06 * (1 - standS), 0, 0);
    sender.rig.leftHandAnchor.rotation.set(
      0.04 * (1 - standS),
      -0.22 * (1 - standS),
      0
    );
    sender.rig.rightHandAnchor.rotation.set(0, 0, 0);
  };

  const followEnd = th.at + 0.24;
  const recoverEnd = followEnd + 0.34;
  const watchEnd = th.at + 2.0;
  const returnEnd = watchEnd + 0.8;

  if (playTime >= catcherPopCatchAt && playTime < th.at) {
    const popT =
      (playTime - catcherPopCatchAt) / Math.max(0.01, th.at - catcherPopCatchAt);
    const standS = smoothstep01(popT / 0.44);
    const stepS = smoothstep01(popT / 0.6);
    const yawS = smoothstep01(popT / 0.45);
    setCatcherStand(standS);
    sender.rig.root.position.set(
      sender.homePosition.x + (stepPos[0] - sender.homePosition.x) * stepS,
      sender.homePosition.y,
      sender.homePosition.z + (stepPos[2] - sender.homePosition.z) * stepS
    );
    sender.rig.root.rotation.y = lerpAngle(sender.homeRotationY, throwYaw, yawS);

    if (popT < 0.22) {
      // 1. Catch recoil while immediately rising out of the squat
      const ct = smoothstep01(popT / 0.22);
      const recoil = Math.sin(ct * Math.PI) * 0.07;
      sender.rig.bodyPivot.rotation.set(0, 0, 0);
      sender.rig.leftHandAnchor.position.set(0.18, 0.47 + 0.13 * ct, 0.4 - recoil);
      sender.rig.rightHandAnchor.position.set(
        -0.34,
        0.25 + 0.25 * ct,
        0.12 + 0.06 * ct
      );
    } else if (popT < 0.42) {
      // 2a. Ball transfer ("导手"): mitt & throwing hand meet cleanly in front of chest/shoulder
      const u1 = smoothstep01((popT - 0.22) / 0.2);
      sender.rig.bodyPivot.rotation.set(0, -0.14 * u1, 0);
      sender.rig.leftHandAnchor.position.set(
        0.18 - 0.14 * u1,
        0.6 + 0.06 * u1,
        0.4 - 0.06 * u1
      );
      sender.rig.rightHandAnchor.position.set(
        -0.34 + 0.3 * u1,
        0.5 + 0.16 * u1,
        0.18 + 0.14 * u1
      );
    } else if (popT < 0.62) {
      // 2b. Hands separate cleanly after transfer; throwing hand draws back, glove aligns toward target
      const u2 = smoothstep01((popT - 0.42) / 0.2);
      sender.rig.bodyPivot.rotation.set(-0.03 * u2, -0.14 - 0.18 * u2, 0);
      sender.rig.leftHandAnchor.position.set(
        0.04 + 0.3 * u2,
        0.66 - 0.14 * u2,
        0.34
      );
      sender.rig.rightHandAnchor.position.set(
        -0.04 - 0.38 * u2,
        0.66 + 0.18 * u2,
        0.32 - 0.46 * u2
      );
    } else if (popT < 0.8) {
      // 3a. Full throwing-arm cock
      const u3 = smoothstep01((popT - 0.62) / 0.18);
      sender.rig.bodyPivot.rotation.set(-0.03 - 0.01 * u3, -0.32 - 0.04 * u3, 0);
      sender.rig.leftHandAnchor.position.set(0.34, 0.52 - 0.04 * u3, 0.34);
      sender.rig.rightHandAnchor.position.set(
        -0.42,
        0.84 + 0.04 * u3,
        -0.14 - 0.12 * u3
      );
    } else {
      // 3b. Accelerating arm whip right into release at th.at
      const d = (popT - 0.8) / 0.2;
      const s = d * d;
      sender.rig.bodyPivot.rotation.set(-0.04 + 0.12 * s, -0.36 + 0.54 * s, 0);
      sender.rig.leftHandAnchor.position.set(0.34, 0.48, 0.34 - 0.1 * s);
      sender.rig.rightHandAnchor.position.set(
        -0.42 + 0.16 * s,
        0.88 - 0.04 * s,
        -0.26 + 0.56 * s
      );
    }
  } else if (playTime >= th.at && playTime < followEnd) {
    // 4. Crisp follow-through right after release
    const f = (playTime - th.at) / Math.max(0.01, followEnd - th.at);
    setCatcherStand(1);
    sender.rig.root.position.set(stepPos[0], stepPos[1], stepPos[2]);
    sender.rig.root.rotation.y = throwYaw;
    sender.rig.bodyPivot.rotation.set(
      0.08 + 0.08 * Math.sin(f * Math.PI),
      0.18 + 0.18 * f,
      0
    );
    sender.rig.leftHandAnchor.position.set(0.34, 0.48, 0.24);
    sender.rig.rightHandAnchor.position.set(
      -0.26 + 0.12 * f,
      0.84 - 0.38 * f,
      0.3 + 0.06 * f
    );
  } else if (playTime >= followEnd && playTime < recoverEnd) {
    // 5. Smooth arm & torso recovery into upright watching stance
    const r = smoothstep01(
      (playTime - followEnd) / Math.max(0.01, recoverEnd - followEnd)
    );
    setCatcherStand(1);
    sender.rig.root.position.set(stepPos[0], stepPos[1], stepPos[2]);
    sender.rig.root.rotation.y = throwYaw;
    sender.rig.bodyPivot.rotation.set(0.08 * (1 - r), 0.36 * (1 - r), 0);
    sender.rig.leftHandAnchor.position.set(0.34 + 0.02 * r, 0.48 - 0.06 * r, 0.24);
    sender.rig.rightHandAnchor.position.set(
      -0.14 - 0.22 * r,
      0.46 - 0.1 * r,
      0.36 - 0.24 * r
    );
  } else if (playTime >= recoverEnd && playTime < watchEnd) {
    // 6. Watch play at base in relaxed upright stance
    setCatcherStand(1);
    sender.rig.root.position.set(stepPos[0], stepPos[1], stepPos[2]);
    sender.rig.root.rotation.y = throwYaw;
    sender.rig.bodyPivot.rotation.set(0, 0, 0);
    sender.rig.leftHandAnchor.position.set(0.36, 0.42, 0.24);
    sender.rig.rightHandAnchor.position.set(-0.36, 0.36, 0.12);
  } else if (playTime >= watchEnd && playTime < returnEnd) {
    // 7. Smoothly step back behind home plate and settle back into squat
    const b = smoothstep01(
      (playTime - watchEnd) / Math.max(0.01, returnEnd - watchEnd)
    );
    setCatcherStand(1 - b);
    sender.rig.root.position.set(
      stepPos[0] + (sender.homePosition.x - stepPos[0]) * b,
      sender.homePosition.y,
      stepPos[2] + (sender.homePosition.z - stepPos[2]) * b
    );
    sender.rig.root.rotation.y = lerpAngle(throwYaw, sender.homeRotationY, b);
    sender.rig.bodyPivot.rotation.set(0, 0, 0);
    sender.rig.leftHandAnchor.position.set(
      0.36 - 0.18 * b,
      0.42 + 0.05 * b,
      0.24 + 0.16 * b
    );
    sender.rig.rightHandAnchor.position.set(
      -0.36 + 0.02 * b,
      0.36 - 0.11 * b,
      0.12
    );
  } else if (playTime >= returnEnd) {
    setPawnPose(sender.rig, "action");
    sender.rig.root.position.copy(sender.homePosition);
    sender.rig.root.rotation.y = sender.homeRotationY;
  }

  // Pitcher ducks & sidesteps toward 3B side when catcher fires over the mound to 2B
  const pitcher = findActorById(actors, "def-P");
  const throwCrossesMound = targetPos[2] < -6.0 && Math.abs(targetPos[0]) < 2.2;
  const pitcherHasMove = Boolean(compiled.movesByActor.get("def-P")?.length);
  if (pitcher && throwCrossesMound && !pitcherHasMove) {
    const duckStart = th.at - 0.32;
    const duckEnd = th.at + th.duration + 0.32;
    const duckedX = pitcher.homePosition.x - 0.78;
    const duckedY = pitcher.homePosition.y - 0.04;
    const duckedPos: Vec3 = [duckedX, duckedY, pitcher.homePosition.z];
    if (playTime >= duckStart && playTime <= duckEnd) {
      const dtDuck = (playTime - duckStart) / Math.max(0.01, duckEnd - duckStart);
      const stepS = smoothstep01(dtDuck / 0.42);
      const duckS = Math.sin(dtDuck * Math.PI);
      pitcher.rig.root.position.set(
        pitcher.homePosition.x + (duckedX - pitcher.homePosition.x) * stepS,
        pitcher.homePosition.y + (duckedY - pitcher.homePosition.y) * stepS,
        pitcher.homePosition.z
      );
      pitcher.rig.root.rotation.y = pitcher.homeRotationY;
      pitcher.rig.bodyPivot.rotation.set(0, 0, 0);
      pitcher.rig.torsoGroup.scale.set(
        1 + 0.06 * duckS,
        1 - 0.28 * duckS,
        1 + 0.06 * duckS
      );
      pitcher.rig.torsoGroup.rotation.set(0.24 * duckS, 0, 0);
      pitcher.rig.headGroup.position.set(0, 0.837 - 0.16 * duckS, 0.06 * duckS);
      pitcher.rig.headGroup.rotation.set(0.2 * duckS, 0.25 * duckS, 0);
      pitcher.rig.leftHandAnchor.position.set(
        0.34 - 0.02 * duckS,
        0.48 - 0.06 * duckS,
        0.24
      );
      pitcher.rig.rightHandAnchor.position.set(
        -0.38 + 0.06 * duckS,
        0.42 + 0.02 * duckS,
        0.14 + 0.06 * duckS
      );
    } else if (playTime > duckEnd) {
      const lookS = smoothstep01((playTime - duckEnd) / 0.35);
      const watchYaw = yawBetween(duckedPos, targetPos);
      pitcher.rig.root.position.set(duckedX, duckedY, pitcher.homePosition.z);
      pitcher.rig.root.rotation.y = lerpAngle(
        pitcher.homeRotationY,
        watchYaw,
        lookS
      );
      pitcher.rig.bodyPivot.rotation.set(0, 0, 0);
      pitcher.rig.torsoGroup.scale.set(1, 1, 1);
      pitcher.rig.torsoGroup.rotation.set(0, 0, 0);
      pitcher.rig.headGroup.position.set(0, 0.837, 0);
      pitcher.rig.headGroup.rotation.set(0, 0, 0);
      pitcher.rig.leftHandAnchor.position.set(0.34, 0.48, 0.24);
      pitcher.rig.rightHandAnchor.position.set(-0.38, 0.42, 0.14);
    }
  }
}
