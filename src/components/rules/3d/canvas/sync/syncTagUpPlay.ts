import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import {
  RULE_ANIM_DEFAULTS,
  applyUmpireSafeGesture,
  calcSwingU,
  lerpAngle,
  movePawnAlongWaypoints,
} from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  updateDroppedBatToss,
} from "../poses";
import { tmpV3, type ActiveActorHandle, type SyncActorsContext } from "../types";

export function syncTagUpPlay(
  actor: ActiveActorHandle,
  idx: number,
  ctx: SyncActorsContext
): boolean {
  const { flight, u, elapsed, actorDroppedBat } = ctx;
  if (flight.kind !== "tag-up") return false;

  const catchU = flight.flyEndU; // 0.44
  const throwU = flight.pickupEndU; // 0.50
  const homeArriveU = flight.relayEndU; // 0.74
  const flyTarget = flight.ballTarget ?? [-6.4, 0.94, -12.6];
  actor.rig.root.visible = true;

  if (actor.rig.role === "pitcher") {
    actor.handBall.visible = u < (flight.pitchReleaseU ?? 0.08);
    actor.gloveBall.visible = false;
    if (u < 0.24) {
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      applyThrowPose(actor, flight.pitchThrowPhase ?? u, 0.24, true);
    } else if (u < 0.52) {
      // Back up home plate behind catcher
      const t = (u - 0.24) / 0.28;
      const s = t * t * (3 - 2 * t);
      const backupPos = tmpV3.set(0.9, 0, 1.8);
      const runYaw = Math.atan2(0.9 - actor.homePosition.x, 1.8 - actor.homePosition.z);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, backupPos, s);
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, runYaw, t * 2.5);
      updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.set(0.9, 0, 1.8);
      const homeYaw = Math.atan2(-0.18 - 0.9, -0.45 - 1.8);
      actor.rig.root.rotation.y = lerpAngle(
        Math.atan2(0.9 - actor.homePosition.x, 1.8 - actor.homePosition.z),
        homeYaw,
        (u - 0.52) / 0.12
      );
    }
  } else if (actor.rig.role === "batter") {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (u < 0.16) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      if (actorDroppedBat) actorDroppedBat.visible = false;
      const swingU = calcSwingU(u, flight.hitU, flight.cycleDuration);
      applyBatterSwingPose(actor.rig, swingU);
    } else if (u < 0.46) {
      // Drop bat & sprint to 1B
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      if (actorDroppedBat) updateDroppedBatToss(actorDroppedBat, u, 0.16, 0.85);
      const rt = (u - 0.16) / 0.3;
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(
        actor.homePosition.x + (FIELD_COORDS.first.x - actor.homePosition.x) * rt,
        0,
        actor.homePosition.z + (FIELD_COORDS.first.z - actor.homePosition.z) * rt
      );
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.first.x - actor.homePosition.x,
        FIELD_COORDS.first.z - actor.homePosition.z
      );
      updatePawnAnimation(actor.rig, elapsed * RULE_ANIM_DEFAULTS.RUN_CADENCE.SPRINT, idx * 0.35);
    } else if (u < 0.98) {
      // Caught out -> jog calmly around 1B foul side back toward 3B dugout
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      const exitWps: [number, number, number][] = [
        [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
        [4.2, 0, -2.0],
        [1.2, 0, 0.9],
        [...RULE_ANIM_DEFAULTS.OFFENSE_DUGOUT],
      ];
      movePawnAlongWaypoints(
        actor.rig,
        exitWps,
        (u - 0.46) / 0.52,
        elapsed,
        idx * 0.35,
        RULE_ANIM_DEFAULTS.RUN_CADENCE.JOG
      );
    } else {
      actor.rig.root.visible = false;
    }
  } else if (actor.id === "off-r3") {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (u < catchU) {
      // Tag-up stance: foot planted on 3rd base watching LF catch
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = Math.atan2(
        flyTarget[0] - actor.homePosition.x,
        flyTarget[2] - actor.homePosition.z
      );
      actor.rig.bodyPivot.rotation.x = 0.14;
    } else if (u < 0.62) {
      // Sprint fast from 3B to home plate right after catch!
      const rt = (u - catchU) / Math.max(0.01, 0.62 - catchU);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(
        actor.homePosition.x + (FIELD_COORDS.home.x - actor.homePosition.x) * rt,
        0,
        actor.homePosition.z + (FIELD_COORDS.home.z - actor.homePosition.z) * rt
      );
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.home.x - actor.homePosition.x,
        FIELD_COORDS.home.z - actor.homePosition.z
      );
      updatePawnAnimation(actor.rig, elapsed * 1.65, idx * 0.35);
    } else if (u < 0.86) {
      // Scored safely -> jog off to 3B dugout
      const et = (u - 0.62) / 0.24;
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(
        FIELD_COORDS.home.x + (-5.8 - FIELD_COORDS.home.x) * et,
        0,
        FIELD_COORDS.home.z + (0.2 - FIELD_COORDS.home.z) * et
      );
      actor.rig.root.rotation.y = Math.atan2(-5.8 - FIELD_COORDS.home.x, 0.2 - FIELD_COORDS.home.z);
      updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
    } else {
      actor.rig.root.visible = false;
    }
  } else if (actor.id === "def-LF") {
    const yawToCatch = Math.atan2(
      flyTarget[0] - actor.homePosition.x,
      flyTarget[2] - actor.homePosition.z
    );
    const rawX = flyTarget[0] - actor.homePosition.x;
    const rawZ = flyTarget[2] - actor.homePosition.z;
    const rawLen = Math.hypot(rawX, rawZ) || 1;
    const gloveOffX = (0.24 * rawZ + 0.472 * rawX) / rawLen;
    const gloveOffZ = (-0.24 * rawX + 0.472 * rawZ) / rawLen;
    const catchStandX = flyTarget[0] - gloveOffX;
    const catchStandZ = flyTarget[2] - gloveOffZ;

    if (u < 0.14) {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = yawToCatch;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < catchU) {
      const t = (u - 0.14) / Math.max(0.01, catchU - 0.14);
      const s = t * t * (3 - 2 * t);
      if (t < 0.82) {
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
      } else if (actor.rig.pose !== "idle") {
        setPawnPose(actor.rig, "idle");
      }
      actor.rig.root.position.set(
        actor.homePosition.x + (catchStandX - actor.homePosition.x) * s,
        0,
        actor.homePosition.z + (catchStandZ - actor.homePosition.z) * s
      );
      actor.rig.root.rotation.y = yawToCatch;
      if (t >= 0.72) {
        const lift = Math.min(1, (t - 0.72) / 0.28);
        actor.rig.leftHandAnchor.position.set(0.24, 0.46 + 0.48 * lift, 0.34 + 0.08 * lift);
        actor.rig.headGroup.rotation.x = -0.3 * lift;
      }
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < throwU) {
      // Caught fly ball -> pivot toward home plate & cock arm for throw
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(catchStandX, 0, catchStandZ);
      actor.rig.root.rotation.y = Math.atan2(-0.18 - catchStandX, -0.45 - catchStandZ);
      const pt = (u - catchU) / Math.max(0.01, throwU - catchU);
      if (pt < 0.4) {
        actor.rig.leftHandAnchor.position.set(0.24, 0.88, 0.4);
        actor.gloveBall.visible = true;
        actor.handBall.visible = false;
      } else {
        const throwPhase = 0.08 + 0.16 * ((pt - 0.4) / 0.6);
        applyThrowPose(actor, throwPhase, 0.24, true);
        actor.gloveBall.visible = false;
      }
    } else {
      actor.rig.root.position.set(catchStandX, 0, catchStandZ);
      actor.rig.root.rotation.y = Math.atan2(-0.18 - catchStandX, -0.45 - catchStandZ);
      const throwPhase = Math.max(
        0,
        Math.min(1, 0.24 + (u - throwU) * (flight.cycleDuration / 1.16))
      );
      applyThrowPose(actor, throwPhase, 0.24, true);
      actor.gloveBall.visible = false;
    }
  } else if (actor.rig.role === "catcher") {
    // Step out in front of home plate facing LF to receive throw, then sweep glove to attempt tag
    const standX = -0.18;
    const standZ = -0.45;
    if (u < 0.22) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = Math.PI;
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else {
      const moveT = Math.min(1, (u - 0.22) / 0.14);
      const moveS = moveT * moveT * (3 - 2 * moveT);
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.bodyPivot.position.y = 0.015 * (1 - moveS);
      actor.rig.torsoGroup.scale.set(
        1.06 - 0.06 * moveS,
        0.76 + 0.24 * moveS,
        1.08 - 0.08 * moveS
      );
      actor.rig.torsoGroup.rotation.x = 0.16 * (1 - moveS);
      actor.rig.headGroup.position.set(0, 0.701 + (0.837 - 0.701) * moveS, 0.05 * (1 - moveS));
      actor.rig.headGroup.rotation.x = -0.06 * (1 - moveS);
      actor.rig.root.position.set(
        actor.homePosition.x + (standX - actor.homePosition.x) * moveS,
        0,
        actor.homePosition.z + (standZ - actor.homePosition.z) * moveS
      );
      const faceLfYaw = Math.atan2(flyTarget[0] - standX, flyTarget[2] - standZ);
      if (u < homeArriveU) {
        actor.rig.root.rotation.y = faceLfYaw;
        actor.rig.leftHandAnchor.position.set(0.24, 0.62, 0.42);
        actor.gloveBall.visible = false;
      } else {
        const tagAge = Math.min(1, (u - homeArriveU) / 0.14);
        if (tagAge < 0.22) {
          const ct = tagAge / 0.22;
          const recoil = Math.sin(ct * Math.PI) * 0.08;
          actor.rig.root.rotation.y = faceLfYaw;
          actor.rig.leftHandAnchor.position.set(0.24, 0.62, 0.42 - recoil);
        } else if (tagAge < 0.88) {
          const st = (tagAge - 0.22) / 0.66;
          const sweep = Math.sin(st * Math.PI);
          const tagYaw = Math.atan2(0 - standX, 0 - standZ);
          actor.rig.root.rotation.y = faceLfYaw + (tagYaw - faceLfYaw) * sweep;
          actor.rig.leftHandAnchor.position.set(
            0.24 + 0.16 * sweep,
            0.62 - 0.34 * sweep,
            0.42 + 0.16 * sweep
          );
          actor.rig.bodyPivot.rotation.x = 0.22 * sweep;
        } else {
          actor.rig.root.rotation.y = faceLfYaw;
          actor.rig.leftHandAnchor.position.set(0.24, 0.62, 0.42);
          actor.rig.bodyPivot.rotation.x = 0;
        }
        actor.gloveBall.visible = true;
      }
      actor.handBall.visible = false;
    }
  } else if (actor.rig.role === "umpire") {
    if (u < 0.76) {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y =
        u < throwU
          ? Math.atan2(
              flyTarget[0] - FIELD_COORDS.umpire.x,
              flyTarget[2] - FIELD_COORDS.umpire.z
            )
          : Math.PI;
    } else {
      // Spread both arms wide horizontally for SAFE! at home plate
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
      applyUmpireSafeGesture(actor.rig, u, 0.76);
    }
  } else {
    // Other fielders in Tag-up: CF backs up LF, SS takes cutoff, 3B/2B/1B cover bases, RF shifts to back up
    const tagUpMove: Record<string, { to: [number, number, number]; start: number; end: number }> = {
      "def-CF": { to: [-3.2, 0, -14.0], start: 0.15, end: 0.46 },
      "def-SS": { to: [-3.2, 0, -8.8], start: 0.15, end: 0.44 },
      "def-3B": { to: [-4.1, 0, -4.6], start: 0.15, end: 0.38 },
      "def-2B": { to: [0.2, 0, -8.9], start: 0.15, end: 0.42 },
      "def-1B": { to: [4.2, 0, -4.6], start: 0.15, end: 0.4 },
      "def-RF": { to: [4.8, 0, -10.5], start: 0.16, end: 0.46 },
    };
    const mv = tagUpMove[actor.id];
    const lfYaw = Math.atan2(flyTarget[0] - actor.homePosition.x, flyTarget[2] - actor.homePosition.z);
    if (mv) {
      const destV = tmpV3.set(mv.to[0], mv.to[1], mv.to[2]);
      const moveYaw = Math.atan2(mv.to[0] - actor.homePosition.x, mv.to[2] - actor.homePosition.z);
      const homeYaw = Math.atan2(-0.18 - mv.to[0], -0.45 - mv.to[2]);
      const destLfYaw = Math.atan2(flyTarget[0] - mv.to[0], flyTarget[2] - mv.to[2]);
      if (u < mv.start) {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y =
          u < 0.11 ? actor.homeRotationY : lerpAngle(actor.homeRotationY, lfYaw, (u - 0.11) / 0.08);
      } else if (u < mv.end) {
        const t = (u - mv.start) / (mv.end - mv.start);
        const s = t * t * (3 - 2 * t);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        actor.rig.root.position.lerpVectors(actor.homePosition, destV, s);
        actor.rig.root.rotation.y = lerpAngle(lfYaw, moveYaw, t * 2.5);
        updatePawnAnimation(actor.rig, elapsed * 1.3, idx * 0.35);
      } else {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(destV);
        const targetYaw = u < throwU ? destLfYaw : homeYaw;
        actor.rig.root.rotation.y = lerpAngle(moveYaw, targetYaw, (u - mv.end) / 0.12);
        if (u >= throwU) {
          actor.rig.root.rotation.y = lerpAngle(destLfYaw, homeYaw, (u - throwU) / 0.12);
        }
      }
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y =
        u < 0.14 ? actor.homeRotationY : lerpAngle(actor.homeRotationY, lfYaw, (u - 0.14) / 0.1);
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
  }

  return true;
}
