import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { applyUmpireIdlePose } from "@/components/shared/3d/umpirePose";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import {
  RULE_ANIM_DEFAULTS,
  applyUmpireOutGesture,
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
    } else {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      const lfYaw = Math.atan2(
        flyTarget[0] - actor.homePosition.x,
        flyTarget[2] - actor.homePosition.z
      );
      const homeYaw = Math.atan2(-actor.homePosition.x, -actor.homePosition.z);
      actor.rig.root.rotation.y =
        u < throwU
          ? lerpAngle(actor.homeRotationY, lfYaw, (u - 0.24) / 0.12)
          : lerpAngle(lfYaw, homeYaw, (u - throwU) / 0.14);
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
    } else if (u < 0.72) {
      // Caught out -> jog past the 1B coach's box into the 1B-side dugout without crossing home plate
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      const exitWps: [number, number, number][] = [
        [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
        [5.05, 0, -2.2],
        [6.6, 0, -0.3],
      ];
      movePawnAlongWaypoints(
        actor.rig,
        exitWps,
        (u - 0.46) / 0.26,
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
    const tagLeaveU = catchU + 0.012;
    const retreatEndU = Math.min(catchU - 0.1, flight.hitU + 0.1);
    const scoreU = Math.max(tagLeaveU + 0.12, homeArriveU - 0.025);
    const baseX = actor.homePosition.x;
    const baseZ = actor.homePosition.z;
    const leadX = baseX + (FIELD_COORDS.home.x - baseX) * 0.14;
    const leadZ = baseZ + (FIELD_COORDS.home.z - baseZ) * 0.14;
    const retreatYaw = Math.atan2(baseX - leadX, baseZ - leadZ);
    const lfYaw = Math.atan2(flyTarget[0] - baseX, flyTarget[2] - baseZ);

    if (u < flight.hitU) {
      // Already stationed in a compact static lead off 3rd base watching the pitcher
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(leadX, 0, leadZ);
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.mound.x - leadX,
        FIELD_COORDS.mound.z - leadZ
      );
      actor.rig.bodyPivot.rotation.x = 0.1;
      actor.rig.headGroup.rotation.x = 0;
    } else if (u < retreatEndU) {
      // Fly ball hit: quickly retreat back onto 3rd base to tag up
      const bt = (u - flight.hitU) / Math.max(0.01, retreatEndU - flight.hitU);
      const bs = bt * bt * (3 - 2 * bt);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(
        leadX + (baseX - leadX) * bs,
        0,
        leadZ + (baseZ - leadZ) * bs
      );
      actor.rig.root.rotation.y = retreatYaw;
      updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
    } else if (u < tagLeaveU) {
      // Foot planted on 3rd base: turn toward LF and look up watching the catch
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(baseX, 0, baseZ);
      const lookT = Math.min(1, (u - retreatEndU) / 0.05);
      actor.rig.root.rotation.y = lerpAngle(retreatYaw, lfYaw, lookT);
      actor.rig.bodyPivot.rotation.x = 0.14;
      actor.rig.headGroup.rotation.x =
        u < catchU ? -0.24 * lookT : -0.1 * (1 - (u - catchU) / 0.012);
    } else if (u < scoreU) {
      // Realistic sprint from 3B to home plate right after seeing the catch
      const rt = (u - tagLeaveU) / Math.max(0.01, scoreU - tagLeaveU);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(
        baseX + (FIELD_COORDS.home.x - baseX) * rt,
        0,
        baseZ + (FIELD_COORDS.home.z - baseZ) * rt
      );
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.home.x - baseX,
        FIELD_COORDS.home.z - baseZ
      );
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
    } else if (u < 0.9) {
      // Scored safely -> jog off to 3B dugout
      const et = (u - scoreU) / Math.max(0.01, 0.9 - scoreU);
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
    const catchYaw = Math.atan2(-flyTarget[0], -flyTarget[2]);
    const gloveOffX = 0.24 * Math.cos(catchYaw) + 0.42 * Math.sin(catchYaw);
    const gloveOffZ = -0.24 * Math.sin(catchYaw) + 0.42 * Math.cos(catchYaw);
    const catchStandX = flyTarget[0] - gloveOffX;
    const catchStandZ = flyTarget[2] - gloveOffZ;
    const readyHomeYaw = Math.atan2(-actor.homePosition.x, -actor.homePosition.z);
    const lfDist = Math.hypot(
      catchStandX - actor.homePosition.x,
      catchStandZ - actor.homePosition.z
    );
    const lfArriveU = Math.min(
      catchU - 0.04,
      0.14 + Math.max(0.04, lfDist / (2.8 * Math.max(1, flight.cycleDuration)))
    );

    if (u < 0.14) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = readyHomeYaw;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < lfArriveU) {
      // Sprint briskly (~2.8 u/s) to get under the fly ball
      const t = (u - 0.14) / Math.max(0.01, lfArriveU - 0.14);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      actor.rig.root.position.set(
        actor.homePosition.x + (catchStandX - actor.homePosition.x) * t,
        0,
        actor.homePosition.z + (catchStandZ - actor.homePosition.z) * t
      );
      actor.rig.root.rotation.y = lerpAngle(readyHomeYaw, yawToCatch, Math.min(1, t * 3));
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < catchU) {
      // Camped under the fly ball: square up toward infield, look up & raise glove
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(catchStandX, 0, catchStandZ);
      const settleT = Math.min(1, (u - lfArriveU) / 0.05);
      actor.rig.root.rotation.y = lerpAngle(yawToCatch, catchYaw, settleT);
      actor.rig.leftHandAnchor.position.set(0.24, 0.46 + 0.48 * settleT, 0.34 + 0.08 * settleT);
      actor.rig.headGroup.rotation.x = -0.3 * settleT;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < throwU) {
      // Caught fly ball -> bring glove to chest, reach right hand into glove, extract ball & cock to throw
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(catchStandX, 0, catchStandZ);
      const throwYaw = Math.atan2(-0.18 - catchStandX, -0.45 - catchStandZ);
      const pt = (u - catchU) / Math.max(0.01, throwU - catchU);
      actor.rig.root.rotation.y = lerpAngle(catchYaw, throwYaw, Math.min(1, pt * 2.2));
      if (pt < 0.36) {
        // Beat 1: Catch recoil + bring glove to chest while right hand reaches into glove pocket
        const t = pt / 0.36;
        const s = t * t * (3 - 2 * t);
        actor.rig.headGroup.rotation.x = -0.3 * (1 - s);
        actor.rig.bodyPivot.rotation.set(0.06 * s, -0.1 * s, 0);
        actor.rig.leftHandAnchor.position.set(
          0.24 - 0.18 * s,
          0.94 - 0.34 * s,
          0.42 - 0.06 * s
        );
        actor.rig.rightHandAnchor.position.set(
          -0.37 + 0.35 * s,
          0.34 + 0.26 * s,
          0.08 + 0.28 * s
        );
        actor.gloveBall.visible = true;
        actor.handBall.visible = false;
      } else if (pt < 0.62) {
        // Beat 2: Right hand pulls ball cleanly out of glove and loads back behind shoulder
        const t = (pt - 0.36) / 0.26;
        const s = t * t * (3 - 2 * t);
        actor.rig.headGroup.rotation.x = 0;
        actor.rig.bodyPivot.rotation.set(0.06 - 0.1 * s, -0.1 - 0.26 * s, 0);
        actor.rig.leftHandAnchor.position.set(
          0.06 + 0.28 * s,
          0.6 - 0.12 * s,
          0.36 - 0.02 * s
        );
        actor.rig.rightHandAnchor.position.set(
          -0.02 - 0.4 * s,
          0.6 + 0.28 * s,
          0.36 - 0.62 * s
        );
        actor.gloveBall.visible = false;
        actor.handBall.visible = true;
      } else {
        // Beat 3: Whip arm forward into crisp release at throwU
        const t = (pt - 0.62) / 0.38;
        const throwPhase = 0.163 + 0.077 * t;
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
    // Step out briskly (~2.6 u/s) in front of home plate facing LF to receive throw, then sweep glove to tag
    const standX = -0.18;
    const standZ = -0.45;
    const catcherDist = Math.hypot(standX - actor.homePosition.x, standZ - actor.homePosition.z);
    const catcherSpanU = Math.max(0.05, catcherDist / (2.6 * Math.max(1, flight.cycleDuration)));
    if (u < 0.22) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = Math.PI;
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else if (u < 0.22 + catcherSpanU) {
      const moveT = (u - 0.22) / catcherSpanU;
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
      actor.rig.root.position.set(
        actor.homePosition.x + (standX - actor.homePosition.x) * moveT,
        0,
        actor.homePosition.z + (standZ - actor.homePosition.z) * moveT
      );
      actor.rig.root.rotation.y = Math.atan2(
        standX - actor.homePosition.x,
        standZ - actor.homePosition.z
      );
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(standX, 0, standZ);
      const faceLfYaw = Math.atan2(flyTarget[0] - standX, flyTarget[2] - standZ);
      if (u < homeArriveU) {
        actor.rig.root.rotation.y = faceLfYaw;
        actor.rig.leftHandAnchor.position.set(0.24, 0.62, 0.42);
        actor.gloveBall.visible = false;
      } else {
        const tagAge = Math.min(1, (u - homeArriveU) / 0.1);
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
    const outCallU = catchU + 0.015;
    const outEndU = Math.min(homeArriveU - 0.03, outCallU + 0.16);
    const safeCallU = homeArriveU + 0.105;
    const safeEndU = Math.min(0.95, safeCallU + 0.16);
    const lfFacing = Math.atan2(
      flyTarget[0] - FIELD_COORDS.umpire.x,
      flyTarget[2] - FIELD_COORDS.umpire.z
    );

    if (u >= outCallU && u < outEndU) {
      // Call fly-out OUT! facing left field right after the catch
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = lfFacing;
      applyUmpireOutGesture(actor.rig, u, outCallU, 0.035, 0.065);
    } else if (u >= safeCallU && u < safeEndU) {
      // Call SAFE! at home plate after catcher finishes tag sweep
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
      applyUmpireSafeGesture(actor.rig, u, safeCallU, 0.055);
    } else {
      applyUmpireIdlePose(actor.rig);
      actor.rig.root.rotation.y = u < outCallU ? lfFacing : Math.PI;
    }
  } else {
    // Other fielders in Tag-up: move at ~2.8 u/s matching runner pace
    const tagUpMove: Record<string, { to: [number, number, number]; start: number }> = {
      "def-CF": { to: [-3.2, 0, -14.0], start: 0.15 },
      "def-SS": { to: [-3.2, 0, -8.8], start: 0.15 },
      "def-3B": { to: [-4.1, 0, -4.6], start: 0.15 },
      "def-2B": { to: [0.2, 0, -8.9], start: 0.15 },
      "def-1B": { to: [4.2, 0, -4.6], start: 0.15 },
      "def-RF": { to: [4.8, 0, -10.5], start: 0.16 },
    };
    const mv = tagUpMove[actor.id];
    const lfYaw = Math.atan2(flyTarget[0] - actor.homePosition.x, flyTarget[2] - actor.homePosition.z);
    if (mv) {
      const destV = tmpV3.set(mv.to[0], mv.to[1], mv.to[2]);
      const moveDist = Math.hypot(
        mv.to[0] - actor.homePosition.x,
        mv.to[2] - actor.homePosition.z
      );
      const mvEnd = mv.start + Math.max(0.03, moveDist / (2.8 * Math.max(1, flight.cycleDuration)));
      const moveYaw = Math.atan2(mv.to[0] - actor.homePosition.x, mv.to[2] - actor.homePosition.z);
      const homeYaw = Math.atan2(-0.18 - mv.to[0], -0.45 - mv.to[2]);
      const destLfYaw = Math.atan2(flyTarget[0] - mv.to[0], flyTarget[2] - mv.to[2]);
      if (u < mv.start) {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y =
          u < 0.11 ? actor.homeRotationY : lerpAngle(actor.homeRotationY, lfYaw, (u - 0.11) / 0.08);
      } else if (u < mvEnd) {
        const t = (u - mv.start) / Math.max(0.01, mvEnd - mv.start);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        actor.rig.root.position.lerpVectors(actor.homePosition, destV, t);
        actor.rig.root.rotation.y = lerpAngle(lfYaw, moveYaw, Math.min(1, t * 3));
        updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      } else {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(destV);
        const targetYaw = u < throwU ? destLfYaw : homeYaw;
        actor.rig.root.rotation.y = lerpAngle(moveYaw, targetYaw, (u - mvEnd) / 0.08);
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
