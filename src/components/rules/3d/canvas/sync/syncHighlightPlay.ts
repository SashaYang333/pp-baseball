import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import {
  RULE_ANIM_DEFAULTS,
  calcSwingU,
  lerpAngle,
  movePawnAlongWaypoints,
} from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  setRunnerIdlePose,
  updateDroppedBatToss,
} from "../poses";
import { tmpV3, type ActiveActorHandle, type SyncActorsContext } from "../types";

export function syncHighlightPlay(
  actor: ActiveActorHandle,
  idx: number,
  ctx: SyncActorsContext
): boolean {
  const { flight, elapsed, actorDroppedBat } = ctx;
  if (flight.highlightSubU === undefined) return false;

  const subU = flight.highlightSubU;
  const isHR = flight.highlightKind === "homerun";
  const hlStepDuration = flight.cycleDuration * (isHR ? 0.62 : 0.38);
  const ballDest = flight.highlightBounceTarget ?? flight.highlightTarget ?? [-2.5, 0.5, -20.5];
  actor.rig.root.visible = true;

  if (actor.rig.role === "pitcher") {
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    applyThrowPose(actor, flight.pitchThrowPhase ?? subU, 0.24, true);
    actor.handBall.visible = subU < 0.06;
    actor.gloveBall.visible = false;
  } else if (actor.rig.role === "batter") {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (subU < 0.135) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      if (actorDroppedBat) actorDroppedBat.visible = false;
      const swingU = calcSwingU(subU, 0.105, hlStepDuration);
      applyBatterSwingPose(actor.rig, swingU);
    } else {
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      if (actorDroppedBat) updateDroppedBatToss(actorDroppedBat, subU, 0.135, 0.85);
      if (!isHR) {
        if (subU < 0.44) {
          const rt = (subU - 0.135) / 0.305;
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
          updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
        } else {
          if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
          actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
          actor.rig.root.rotation.y = Math.atan2(
            FIELD_COORDS.second.x - FIELD_COORDS.first.x,
            FIELD_COORDS.second.z - FIELD_COORDS.first.z
          );
        }
      } else {
        const loopWps: [number, number, number][] = [
          [actor.homePosition.x, 0, actor.homePosition.z],
          [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
          [FIELD_COORDS.second.x, 0, FIELD_COORDS.second.z],
          [FIELD_COORDS.third.x, 0, FIELD_COORDS.third.z],
          [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
        ];
        if (subU < 0.72) {
          movePawnAlongWaypoints(
            actor.rig,
            loopWps,
            (subU - 0.135) / 0.585,
            elapsed,
            idx * 0.35,
            RULE_ANIM_DEFAULTS.RUN_CADENCE.NORMAL
          );
          // Raise right arm high in a celebratory homerun trot (batter only)
          actor.rig.rightHandAnchor.position.set(-0.4, 0.88, 0.16);
        } else if (subU < 0.78) {
          if (actor.rig.pose !== "celebrate") setPawnPose(actor.rig, "celebrate");
          actor.rig.root.position.set(FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z);
          actor.rig.root.rotation.y = 0;
          updatePawnAnimation(actor.rig, elapsed * 1.5, idx * 0.35);
          if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
        } else if (subU < 0.88) {
          const et = (subU - 0.78) / 0.1;
          const dugoutX = -5.8;
          const dugoutZ = 0.2;
          if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
          actor.rig.root.position.set(
            FIELD_COORDS.home.x + (dugoutX - FIELD_COORDS.home.x) * et,
            0,
            FIELD_COORDS.home.z + (dugoutZ - FIELD_COORDS.home.z) * et
          );
          actor.rig.root.rotation.y = Math.atan2(
            dugoutX - FIELD_COORDS.home.x,
            dugoutZ - FIELD_COORDS.home.z
          );
          updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
        } else {
          actor.rig.root.visible = false;
        }
      }
    }
  } else if (actor.rig.role === "runner") {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (!isHR) {
      actor.rig.root.visible = false;
    } else {
      const homeWp: [number, number, number] = [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z];
      const firstWp: [number, number, number] = [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z];
      const secondWp: [number, number, number] = [FIELD_COORDS.second.x, 0, FIELD_COORDS.second.z];
      const thirdWp: [number, number, number] = [FIELD_COORDS.third.x, 0, FIELD_COORDS.third.z];
      const isR3 = actor.id === "gs-r3";
      const isR2 = actor.id === "gs-r2";
      const wps: [number, number, number][] = isR3
        ? [thirdWp, homeWp]
        : isR2
          ? [secondWp, thirdWp, homeWp]
          : [firstWp, secondWp, thirdWp, homeWp];
      const arriveU = isR3 ? 0.32 : isR2 ? 0.44 : 0.58;
      const exitEndU = arriveU + 0.12;
      const dugoutZ = isR3 ? 0.2 : isR2 ? 0.5 : 0.8;
      if (subU < 0.16) {
        if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y = actor.homeRotationY;
      } else if (subU < arriveU) {
        movePawnAlongWaypoints(
          actor.rig,
          wps,
          (subU - 0.16) / (arriveU - 0.16),
          elapsed,
          idx * 0.35,
          RULE_ANIM_DEFAULTS.RUN_CADENCE.NORMAL
        );
      } else if (subU < exitEndU) {
        const et = (subU - arriveU) / (exitEndU - arriveU);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        actor.rig.root.position.set(
          homeWp[0] + (-5.8 - homeWp[0]) * et,
          0,
          homeWp[2] + (dugoutZ - homeWp[2]) * et
        );
        actor.rig.root.rotation.y = Math.atan2(-5.8 - homeWp[0], dugoutZ - homeWp[2]);
        updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
      } else {
        actor.rig.root.visible = false;
      }
    }
  } else if (actor.rig.role === "catcher") {
    if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = Math.PI;
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
  } else if (!isHR && flight.highlightPickupId === actor.id) {
    const stopPos = tmpV3.set(ballDest[0], 0, ballDest[2]);
    const lookYaw = Math.atan2(
      ballDest[0] - actor.homePosition.x,
      ballDest[2] - actor.homePosition.z
    );
    const secondCoverYaw = Math.atan2(0.15 - stopPos.x, -8.95 - stopPos.z);
    if (subU < 0.105) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (subU < 0.42) {
      const t = Math.max(0, Math.min(1, (subU - 0.12) / 0.3));
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, stopPos, s);
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, lookYaw, (subU - 0.105) / 0.09);
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (subU < 0.5) {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = lerpAngle(lookYaw, secondCoverYaw, (subU - 0.46) / 0.08);
      const b = (subU - 0.42) / 0.08;
      actor.rig.bodyPivot.rotation.set(0.28 * Math.sin(b * Math.PI), 0, 0);
      actor.handBall.visible = subU >= 0.46;
      actor.gloveBall.visible = false;
    } else if (subU < 0.64) {
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = secondCoverYaw;
      const throwU = Math.max(0, Math.min(1, 0.24 + (subU - 0.54) * 5.0));
      applyThrowPose(actor, throwU, 0.24, false);
      actor.handBall.visible = subU < 0.54;
      actor.gloveBall.visible = false;
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = secondCoverYaw;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    }
  } else if (!isHR) {
    // Other fielders in Single: smooth turn, SS tracks overhead ball & covers 2B, LF backs up, 2B receives throw
    const singleMove: Record<string, { to: [number, number, number]; start: number; end: number; look: [number, number, number] }> = {
      "def-LF": { to: [-4.8, 0, -14.2], start: 0.13, end: 0.44, look: [0, 0, -4] },
      "def-SS": { to: [-2.6, 0, -11.4], start: 0.14, end: 0.44, look: [0.15, 0, -8.95] },
      "def-2B": { to: [0.15, 0, -8.95], start: 0.14, end: 0.42, look: [ballDest[0], 0, ballDest[2]] },
      "def-1B": { to: [4.35, 0, -4.95], start: 0.14, end: 0.4, look: [ballDest[0], 0, ballDest[2]] },
    };
    const mv = singleMove[actor.id];
    const ballYaw = Math.atan2(
      ballDest[0] - actor.homePosition.x,
      ballDest[2] - actor.homePosition.z
    );
    if (mv) {
      const destV = tmpV3.set(mv.to[0], mv.to[1], mv.to[2]);
      const moveYaw = Math.atan2(mv.to[0] - actor.homePosition.x, mv.to[2] - actor.homePosition.z);
      const endYaw = Math.atan2(mv.look[0] - mv.to[0], mv.look[2] - mv.to[2]);
      if (subU < 0.11) {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y = actor.homeRotationY;
      } else if (subU < mv.start) {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(actor.homePosition);
        const turnT = (subU - 0.11) / Math.max(0.01, mv.start - 0.11);
        actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, ballYaw, turnT);
        if (actor.id === "def-SS") {
          actor.rig.headGroup.rotation.x = -0.32 * Math.sin(turnT * Math.PI);
        }
      } else if (subU < mv.end) {
        const t = (subU - mv.start) / (mv.end - mv.start);
        const s = t * t * (3 - 2 * t);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        actor.rig.root.position.lerpVectors(actor.homePosition, destV, s);
        actor.rig.root.rotation.y = lerpAngle(ballYaw, moveYaw, t * 2.5);
        updatePawnAnimation(actor.rig, elapsed * 1.3, idx * 0.35);
      } else {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        actor.rig.root.position.copy(destV);
        actor.rig.root.rotation.y = lerpAngle(moveYaw, endYaw, (subU - mv.end) / 0.12);
        if (actor.id === "def-2B") {
          if (subU < 0.68) {
            actor.rig.leftHandAnchor.position.set(0.24, 0.56, 0.42);
          } else {
            const ct = Math.min(1, (subU - 0.68) / 0.08);
            const recoil = Math.sin(ct * Math.PI) * 0.08;
            actor.rig.leftHandAnchor.position.set(0.24, 0.56, 0.42 - recoil);
          }
        }
      }
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y =
        subU < 0.11
          ? actor.homeRotationY
          : lerpAngle(actor.homeRotationY, ballYaw, (subU - 0.11) / 0.12);
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = actor.id === "def-2B" && subU >= 0.68;
  } else if (isHR && flight.highlightWatchIds?.includes(actor.id)) {
    const driftTo = tmpV3.set(
      actor.homePosition.x + (ballDest[0] - actor.homePosition.x) * 0.18,
      0,
      actor.homePosition.z - 2.2
    );
    const lookTarget = flight.highlightTarget ?? [-2.5, 0.5, -20.5];
    const lookYaw = Math.atan2(
      lookTarget[0] - actor.homePosition.x,
      lookTarget[2] - actor.homePosition.z
    );
    if (subU < 0.11) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
    } else if (subU < 0.34) {
      const t = (subU - 0.11) / 0.23;
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, driftTo, s);
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, lookYaw, t * 2.2);
      updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(driftTo);
      actor.rig.root.rotation.y = lookYaw;
      actor.rig.headGroup.rotation.x = -0.36;
      actor.rig.bodyPivot.rotation.x = -0.1;
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
  } else {
    if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
    actor.rig.root.position.copy(actor.homePosition);
    const ballYaw = Math.atan2(
      ballDest[0] - actor.homePosition.x,
      ballDest[2] - actor.homePosition.z
    );
    actor.rig.root.rotation.y =
      subU < 0.11
        ? actor.homeRotationY
        : lerpAngle(actor.homeRotationY, ballYaw, (subU - 0.11) / 0.12);
    if (isHR && subU >= 0.14 && subU < 0.55) {
      actor.rig.headGroup.rotation.x = -0.28;
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
  }

  return true;
}
