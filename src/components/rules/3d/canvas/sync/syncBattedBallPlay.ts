import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { applyUmpireOutGesture, calcSwingU, lerpAngle } from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  setRunnerIdlePose,
  updateDroppedBatToss,
} from "../poses";
import { tmpV3, type ActiveActorHandle, type SyncActorsContext } from "../types";

/**
 * Syncs pitcher, catcher, batter-runner, and defending fielders across multi-step batted-ball
 * comparisons (Ground Ball -> Line Drive -> Fly Ball), including jump catches, backups, and throws.
 */
export function syncBattedBallPlay(
  actor: ActiveActorHandle,
  ctx: SyncActorsContext
): boolean {
  const { flight, elapsed, actorDroppedBat } = ctx;
  if (flight.battedBallSubU === undefined) return false;

  const subU = flight.battedBallSubU;
  const flyEnd = flight.battedBallFlyEndU ?? 0.54;
  const bounceEnd = flight.battedBallBounceEndU ?? flyEnd;
  const relayStart = flight.battedBallRelayStartU ?? bounceEnd + 0.14;
  const relayEnd = flight.battedBallRelayEndU ?? relayStart + 0.2;
  const dest = flight.battedBallTarget ?? [-2.5, 0, -12];
  const stepDur = flight.battedBallStepDuration ?? flight.cycleDuration / 3;
  actor.rig.root.visible = true;

  if (actor.rig.role === "pitcher") {
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    applyThrowPose(actor, flight.pitchThrowPhase ?? subU, 0.24, true);
    actor.handBall.visible = subU < 0.06;
    actor.gloveBall.visible = false;
    return true;
  }

  if (actor.rig.role === "catcher") {
    if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = Math.PI;
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  if (actor.rig.role === "batter") {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    updateDroppedBatToss(actorDroppedBat, subU, 0.19, 0.94);
    const arriveFirstU = flight.battedBallBatterOut ? 0.76 : 0.74;

    if (subU < 0.19) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      applyBatterSwingPose(actor.rig, calcSwingU(subU, 0.18, stepDur));
    } else if (subU < arriveFirstU) {
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      const rt = (subU - 0.19) / Math.max(0.01, arriveFirstU - 0.19);
      let ax: number;
      let az: number;
      let bx: number;
      let bz: number;
      let st: number;
      if (rt < 0.14) {
        ax = actor.homePosition.x;
        az = actor.homePosition.z;
        bx = FIELD_COORDS.home.x;
        bz = FIELD_COORDS.home.z;
        st = rt / 0.14;
      } else {
        ax = FIELD_COORDS.home.x;
        az = FIELD_COORDS.home.z;
        bx = FIELD_COORDS.first.x;
        bz = FIELD_COORDS.first.z;
        st = (rt - 0.14) / 0.86;
      }
      actor.rig.root.position.set(ax + (bx - ax) * st, 0, az + (bz - az) * st);
      actor.rig.root.rotation.y = Math.atan2(bx - ax, bz - az);
      updatePawnAnimation(actor.rig, elapsed * 1.4, 0);
    } else if (flight.battedBallBatterOut) {
      if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.home.x - FIELD_COORDS.first.x,
        FIELD_COORDS.home.z - FIELD_COORDS.first.z
      );
    } else {
      if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.second.x - FIELD_COORDS.first.x,
        FIELD_COORDS.second.z - FIELD_COORDS.first.z
      );
    }
    return true;
  }

  if (actor.rig.role === "umpire") {
    actor.rig.root.visible = true;
    const outU = flight.battedBallOutU;
    const callEndU = outU !== undefined ? Math.min(0.95, outU + 0.24) : 0.95;
    if (outU === undefined || subU < outU || subU >= callEndU) {
      // Reset umpire pose cleanly to neutral ready stance at the start/end of every case
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
    } else {
      const lookTarget = flight.battedBallRelayTo ?? dest;
      actor.rig.root.rotation.y = Math.atan2(
        lookTarget[0] - FIELD_COORDS.umpire.x,
        lookTarget[2] - FIELD_COORDS.umpire.z
      );
      applyUmpireOutGesture(actor.rig, subU, outU, 0.05, 0.09);
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  const isPickup = actor.id === flight.battedBallPickupId;
  const isRelayReceiver = actor.id === flight.battedBallRelayReceiverId;
  const backupTarget = flight.battedBallBackupMoves?.[actor.id];

  // Jump catch for screaming line drives (e.g. SS lateral cross-step & angled leap to snag liner)
  if (isPickup && flight.battedBallJumpCatch) {
    const catchYaw = Math.atan2(-dest[0], -dest[2]);
    const dx = dest[0] - actor.homePosition.x;
    const dz = dest[2] - actor.homePosition.z;
    const sideSign = dx * Math.cos(catchYaw) - dz * Math.sin(catchYaw) >= 0 ? 1 : -1;
    const gloveLocalX = sideSign > 0 ? 0.36 : 0.14;
    const gloveOffX = gloveLocalX * Math.cos(catchYaw) + 0.24 * Math.sin(catchYaw);
    const gloveOffZ = -gloveLocalX * Math.sin(catchYaw) + 0.24 * Math.cos(catchYaw);
    const landX = dest[0] - gloveOffX;
    const landZ = dest[2] - gloveOffZ;
    const takeoffX = actor.homePosition.x + (landX - actor.homePosition.x) * 0.82;
    const takeoffZ = actor.homePosition.z + (landZ - actor.homePosition.z) * 0.82;
    const moveYaw = Math.atan2(landX - actor.homePosition.x, landZ - actor.homePosition.z);
    // Athletic open side-shuffle angle (~55% turned toward travel, head stays locked on home plate)
    const sideYaw = lerpAngle(actor.homeRotationY, moveYaw, 0.55);

    const jumpStart = Math.max(0.24, flyEnd - 0.075);
    const jumpEnd = Math.min(0.84, flyEnd + 0.075);
    const landEnd = Math.min(0.94, jumpEnd + 0.08);

    if (subU < 0.19) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.rig.shadowMesh.scale.set(1.04, 1, 0.92);
      actor.gloveBall.visible = false;
    } else if (subU < jumpStart) {
      const t = (subU - 0.19) / Math.max(0.01, jumpStart - 0.19);
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(
        actor.homePosition.x + (takeoffX - actor.homePosition.x) * s,
        0,
        actor.homePosition.z + (takeoffZ - actor.homePosition.z) * s
      );
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, sideYaw, Math.min(1, t * 1.8));
      // Keep eyes locked on home plate while body glides sideways
      actor.rig.headGroup.rotation.y = lerpAngle(actor.rig.root.rotation.y, catchYaw, 0.9) - actor.rig.root.rotation.y;
      actor.rig.headGroup.rotation.x = -0.06;

      // Low quick infielder side-shuffle + pre-jump gather dip at the end
      const stride = Math.sin(elapsed * 14);
      const hop = Math.abs(stride);
      const gather = t > 0.76 ? (t - 0.76) / 0.24 : 0;
      actor.rig.bodyPivot.position.y = 0.025 + hop * 0.055 * (1 - gather) - 0.045 * gather;
      actor.rig.bodyPivot.rotation.set(0.14 + 0.06 * gather, 0, -0.08 * sideSign);
      actor.rig.torsoGroup.scale.set(1 + 0.03 * gather, 1 - 0.08 * gather, 1 + 0.03 * gather);
      // Keep glove poised forward-sideways in front of chest rather than sprinter arm-swinging
      actor.rig.leftHandAnchor.position.set(
        0.36 + 0.04 * sideSign,
        0.44 + hop * 0.03 - 0.05 * gather,
        0.28 + stride * 0.06
      );
      actor.rig.leftHandAnchor.rotation.set(-0.08, -0.18, -0.06 * sideSign);
      actor.rig.rightHandAnchor.position.set(-0.36, 0.35 + hop * 0.02, 0.1 - stride * 0.07);
      const shadowS = 1 - hop * 0.12 * (1 - gather);
      actor.rig.shadowMesh.scale.set(1.04 * shadowS, 1, 0.92 * shadowS);
      actor.gloveBall.visible = false;
    } else if (subU < jumpEnd) {
      const jt = (subU - jumpStart) / Math.max(0.01, jumpEnd - jumpStart);
      // True gravity-like parabola (4t(1-t)) for crisp takeoff & snappy drop back to turf
      const jumpArc = 4 * jt * (1 - jt);
      const horzS = jt * jt * (3 - 2 * jt);
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      // Horizontal momentum carries SS diagonally through the air while shadow stays on turf
      actor.rig.root.position.set(
        takeoffX + (landX - takeoffX) * horzS,
        0,
        takeoffZ + (landZ - takeoffZ) * horzS
      );
      actor.rig.root.rotation.y = lerpAngle(sideYaw, catchYaw, Math.min(1, jt * 1.8));
      actor.rig.bodyPivot.position.y = 0.03 + 0.52 * jumpArc;
      actor.rig.bodyPivot.rotation.set(0.06 * (1 - jt), 0, -0.12 * sideSign * jumpArc);
      actor.rig.torsoGroup.scale.set(1, 1 + 0.05 * jumpArc, 1);
      actor.rig.headGroup.rotation.set(
        -0.18 * jumpArc,
        (lerpAngle(actor.rig.root.rotation.y, catchYaw, 1) - actor.rig.root.rotation.y) * (1 - jt),
        0
      );

      // Reach glove skyward & out toward ball at peak, then tuck smoothly after snagging it
      const reach =
        subU < flyEnd ? Math.min(1, jt / 0.5) : Math.max(0.32, 1 - (jt - 0.5) * 1.35);
      actor.rig.leftHandAnchor.position.set(
        0.34 - 0.06 * reach,
        0.38 + 0.6 * reach,
        0.2 + 0.06 * reach
      );
      actor.rig.leftHandAnchor.rotation.set(-0.32 * reach, -0.14 * reach, -0.22 * sideSign * reach);
      actor.rig.rightHandAnchor.position.set(
        -0.42 - 0.06 * jumpArc,
        0.42 + 0.18 * jumpArc,
        0.1
      );
      const shadowS = 1 - jumpArc * 0.28;
      actor.rig.shadowMesh.scale.set(1.04 * shadowS, 1, 0.92 * shadowS);
      actor.gloveBall.visible = subU >= flyEnd;
    } else if (subU < landEnd) {
      const lt = (subU - jumpEnd) / Math.max(0.01, landEnd - jumpEnd);
      const cushion = Math.sin(lt * Math.PI);
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.set(landX, 0, landZ);
      actor.rig.root.rotation.y = catchYaw;
      actor.rig.bodyPivot.position.y = 0.03 - 0.045 * cushion;
      actor.rig.bodyPivot.rotation.set(0.1 * cushion, 0, 0);
      actor.rig.torsoGroup.scale.set(1 + 0.03 * cushion, 1 - 0.07 * cushion, 1 + 0.03 * cushion);
      actor.rig.leftHandAnchor.position.set(0.24, 0.54 - 0.04 * cushion, 0.34);
      actor.rig.leftHandAnchor.rotation.set(-0.08, -0.16, 0);
      actor.rig.shadowMesh.scale.set(1.04, 1, 0.92);
      actor.gloveBall.visible = true;
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.set(landX, 0, landZ);
      actor.rig.root.rotation.y = catchYaw;
      actor.rig.bodyPivot.position.y = 0.03;
      actor.rig.bodyPivot.rotation.set(0.06, 0, 0);
      actor.rig.torsoGroup.scale.set(1, 1, 1);
      actor.rig.leftHandAnchor.position.set(0.24, 0.55, 0.34);
      actor.rig.leftHandAnchor.rotation.set(-0.06, -0.16, 0);
      actor.rig.shadowMesh.scale.set(1.04, 1, 0.92);
      actor.gloveBall.visible = true;
    }
    actor.handBall.visible = false;
    return true;
  }

  // Standard midair outfield fly-ball catch
  if (isPickup && flight.battedBallCatchInAir) {
    const catchYaw = Math.atan2(-dest[0], -dest[2]);
    const gloveOffX = 0.24 * Math.cos(catchYaw) + 0.28 * Math.sin(catchYaw);
    const gloveOffZ = -0.24 * Math.sin(catchYaw) + 0.28 * Math.cos(catchYaw);
    const stopPos = tmpV3.set(dest[0] - gloveOffX, 0, dest[2] - gloveOffZ);
    const moveYaw = Math.atan2(stopPos.x - actor.homePosition.x, stopPos.z - actor.homePosition.z);

    if (subU < 0.19) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.gloveBall.visible = false;
    } else if (subU < flyEnd - 0.08) {
      const t = (subU - 0.19) / Math.max(0.01, flyEnd - 0.27);
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, stopPos, s);
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, moveYaw, t * 2);
      updatePawnAnimation(actor.rig, elapsed * 1.35, 0);
      actor.gloveBall.visible = false;
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = catchYaw;
      if (subU < flyEnd) {
        const lt = Math.min(1, (subU - (flyEnd - 0.08)) / 0.06);
        actor.rig.headGroup.rotation.x = -0.34 * lt;
        actor.rig.leftHandAnchor.position.set(
          0.38 - 0.14 * lt,
          0.35 + 0.57 * lt,
          0.1 + 0.18 * lt
        );
        actor.gloveBall.visible = false;
      } else {
        const ct = Math.min(1, (subU - flyEnd) / 0.08);
        actor.rig.headGroup.rotation.x = -0.34 * (1 - ct);
        actor.rig.leftHandAnchor.position.set(
          0.24 + 0.02 * ct,
          0.92 - 0.36 * ct,
          0.28 + 0.04 * ct
        );
        actor.gloveBall.visible = true;
      }
    }
    actor.handBall.visible = false;
    return true;
  }

  // Grounder pickup + full windup & follow-through throw to 1B
  if (isPickup) {
    const relayTarget = flight.battedBallRelayTo ?? [4.25, 0.72, -4.55];
    const lookBallYaw = Math.atan2(dest[0] - actor.homePosition.x, dest[2] - actor.homePosition.z);
    const throwYaw = Math.atan2(relayTarget[0] - dest[0], relayTarget[2] - dest[2]);
    const stopPos = tmpV3.set(dest[0], 0, dest[2]);
    const pickupEnd = bounceEnd + (relayStart - bounceEnd) * 0.45;

    if (subU < 0.19) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (subU < bounceEnd) {
      const t = (subU - 0.19) / Math.max(0.01, bounceEnd - 0.19);
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, stopPos, s);
      actor.rig.root.rotation.y = lookBallYaw;
      updatePawnAnimation(actor.rig, elapsed * 1.4, 0);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (subU < pickupEnd) {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(stopPos);
      const p = (subU - bounceEnd) / Math.max(0.01, pickupEnd - bounceEnd);
      actor.rig.root.rotation.y = lerpAngle(lookBallYaw, throwYaw, p);
      actor.rig.bodyPivot.rotation.set(0.28 * Math.sin(p * Math.PI), 0, 0);
      actor.rig.leftHandAnchor.position.set(0.32, 0.24, 0.36);
      actor.handBall.visible = p >= 0.45;
      actor.gloveBall.visible = false;
    } else {
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = throwYaw;
      actor.rig.bodyPivot.rotation.z = 0;
      const throwPhase =
        subU < relayStart
          ? ((subU - pickupEnd) / Math.max(0.01, relayStart - pickupEnd)) * 0.24
          : Math.min(1, 0.24 + ((subU - relayStart) / Math.max(0.01, relayEnd - relayStart)) * 0.55);
      applyThrowPose(actor, throwPhase, 0.24, true);
      actor.gloveBall.visible = false;
    }
    return true;
  }

  // Relay receiver (e.g. 1B covering first base)
  if (isRelayReceiver && flight.battedBallRelayTo) {
    const rTo = flight.battedBallRelayTo;
    const coverPos = tmpV3.set(rTo[0], 0, rTo[2]);
    const moveYaw = Math.atan2(coverPos.x - actor.homePosition.x, coverPos.z - actor.homePosition.z);
    const faceThrowerYaw = Math.atan2(dest[0] - coverPos.x, dest[2] - coverPos.z);
    const arriveU = Math.min(relayStart - 0.06, 0.54);

    if (subU < 0.2) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.gloveBall.visible = false;
    } else if (subU < arriveU) {
      const t = (subU - 0.2) / Math.max(0.01, arriveU - 0.2);
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, coverPos, s);
      actor.rig.root.rotation.y = moveYaw;
      updatePawnAnimation(actor.rig, elapsed * 1.35, 0);
      actor.gloveBall.visible = false;
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(coverPos);
      actor.rig.root.rotation.y = faceThrowerYaw;
      if (subU < relayEnd) {
        actor.rig.leftHandAnchor.position.set(0.24, 0.56, 0.42);
        actor.gloveBall.visible = false;
      } else {
        const ct = Math.min(1, (subU - relayEnd) / 0.08);
        const recoil = Math.sin(ct * Math.PI) * 0.08;
        actor.rig.leftHandAnchor.position.set(0.24, 0.56, 0.42 - recoil);
        actor.gloveBall.visible = true;
      }
    }
    actor.handBall.visible = false;
    return true;
  }

  // Backup fielders (e.g. CF backing up LF on high fly balls)
  if (backupTarget) {
    const destPos = tmpV3.set(backupTarget[0], backupTarget[1], backupTarget[2]);
    const moveYaw = Math.atan2(destPos.x - actor.homePosition.x, destPos.z - actor.homePosition.z);
    const ballYaw = Math.atan2(dest[0] - destPos.x, dest[2] - destPos.z);
    const arriveU = Math.max(0.45, flyEnd - 0.06);

    if (subU < 0.2) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
    } else if (subU < arriveU) {
      const t = (subU - 0.2) / Math.max(0.01, arriveU - 0.2);
      const s = t * t * (3 - 2 * t);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.position.lerpVectors(actor.homePosition, destPos, s);
      actor.rig.root.rotation.y = lerpAngle(actor.homeRotationY, moveYaw, t * 2);
      updatePawnAnimation(actor.rig, elapsed * 1.3, 0);
      actor.rig.headGroup.rotation.x = -0.25;
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(destPos);
      actor.rig.root.rotation.y = ballYaw;
      actor.rig.headGroup.rotation.x = subU < flyEnd ? -0.32 : 0;
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  // Remaining fielders track the ball cleanly
  if (subU < 0.19 || actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
  actor.rig.root.position.copy(actor.homePosition);
  const ballYaw = Math.atan2(
    dest[0] - actor.homePosition.x,
    dest[2] - actor.homePosition.z
  );
  actor.rig.root.rotation.y =
    subU < 0.19 ? actor.homeRotationY : lerpAngle(actor.homeRotationY, ballYaw, (subU - 0.19) / 0.14);
  actor.rig.headGroup.rotation.x =
    (flight.battedBallApexHeight ?? 0) > 2.5 && subU >= 0.2 && subU < flyEnd ? -0.34 : 0;
  actor.handBall.visible = false;
  actor.gloveBall.visible = false;
  return true;
}
