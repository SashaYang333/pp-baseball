import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { applyUmpireOutGesture, calcSwingU } from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  updateDroppedBatToss,
} from "../poses";
import type { ActiveActorHandle, SyncActorsContext } from "../types";

export function syncFlyOutPlay(
  actor: ActiveActorHandle,
  idx: number,
  ctx: SyncActorsContext
): boolean {
  const { flight, elapsed, actorDroppedBat } = ctx;
  if (flight.flyOutSubU === undefined) return false;

  const subU = flight.flyOutSubU;
  const seqIdx = flight.flyOutSeqIndex ?? 0;
  const flyTarget = flight.flyOutTarget ?? [-2.6, 0.85, -14.0];

  // On 3rd out (exitAllToDugout), all 9 defenders jog off to 1B dugout after 0.68
  if (flight.flyOutExitAll && actor.team === "defense") {
    if (subU >= 0.68) {
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
      if (subU >= 0.94) {
        actor.rig.root.visible = false;
        return true;
      }
      actor.rig.root.visible = true;
      const t = (subU - 0.68) / 0.26;
      const tx = 5.8 + ((idx % 3) - 1) * 0.45;
      const tz = 0.2 + (idx % 3) * 0.4;
      const sx = actor.dugoutStartPos.x;
      const sy = actor.dugoutStartPos.y;
      const sz = actor.dugoutStartPos.z;
      actor.rig.root.position.set(sx + (tx - sx) * t, sy * (1 - t), sz + (tz - sz) * t);
      actor.rig.root.rotation.y = Math.atan2(tx - sx, tz - sz);
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
      return true;
    }
    actor.rig.root.visible = true;
    actor.dugoutStartPos.copy(actor.rig.root.position);
  }

  if (actor.rig.role === "pitcher") {
    actor.gloveBall.visible = false;
    actor.rig.root.visible = true;
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    applyThrowPose(actor, flight.pitchThrowPhase ?? subU, 0.24, true);
    return true;
  }

  if (actor.rig.role === "catcher") {
    actor.rig.root.visible = true;
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    actor.gloveBall.visible = false;
    actor.handBall.visible = false;
    if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    return true;
  }

  if (actor.rig.role === "batter") {
    const activeBatterId = seqIdx === 0 ? "batter" : seqIdx === 1 ? "batter-2" : "batter-3";
    if (actor.id !== activeBatterId) {
      actor.rig.root.visible = false;
      return true;
    }
    if (subU < 0.14) {
      updateDroppedBatToss(actorDroppedBat, subU, 0.14, 0.94);
      actor.rig.root.visible = true;
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      const swingU = calcSwingU(subU, 0.12, flight.cycleDuration / 3);
      applyBatterSwingPose(actor.rig, swingU);
    } else if (subU < 0.58) {
      updateDroppedBatToss(actorDroppedBat, subU, 0.14, 0.94);
      actor.rig.root.visible = true;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      setPawnPose(actor.rig, "run");
      const rt = (subU - 0.14) / 0.44;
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
      } else if (rt < 0.84) {
        ax = FIELD_COORDS.home.x;
        az = FIELD_COORDS.home.z;
        bx = FIELD_COORDS.first.x;
        bz = FIELD_COORDS.first.z;
        st = (rt - 0.14) / 0.7;
      } else {
        ax = FIELD_COORDS.first.x;
        az = FIELD_COORDS.first.z;
        bx = 4.1;
        bz = -5.2;
        st = (rt - 0.84) / 0.16;
      }
      actor.rig.root.position.set(ax + (bx - ax) * st, 0, az + (bz - az) * st);
      actor.rig.root.rotation.y = Math.atan2(bx - ax, bz - az);
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
    } else if (subU < 0.9) {
      updateDroppedBatToss(actorDroppedBat, subU, 0.14, 0.94);
      actor.rig.root.visible = true;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      setPawnPose(actor.rig, "run");
      const et = (subU - 0.58) / 0.32;
      const sx = 4.1;
      const sz = -5.2;
      const ex = -5.8;
      const ez = 0.2;
      actor.rig.root.position.set(sx + (ex - sx) * et, 0, sz + (ez - sz) * et);
      actor.rig.root.rotation.y = Math.atan2(ex - sx, ez - sz);
      updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
    } else {
      updateDroppedBatToss(actorDroppedBat, subU, 0.14, 0.94);
      actor.rig.root.visible = false;
    }
    return true;
  }

  if (actor.rig.role === "umpire") {
    actor.rig.root.visible = true;
    if (subU < 0.52 || subU >= 0.92) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
    } else {
      actor.rig.root.rotation.y = Math.atan2(
        flyTarget[0] - FIELD_COORDS.umpire.x,
        flyTarget[2] - FIELD_COORDS.umpire.z
      );
      applyUmpireOutGesture(actor.rig, subU, 0.52, 0.06, 0.1);
    }
    return true;
  }

  if (actor.rig.role === "fielder") {
    actor.rig.root.visible = true;
    actor.handBall.visible = false;
    const isCatcher = actor.id === flight.flyOutCatcherId;
    const catchYaw = Math.atan2(-flyTarget[0], -flyTarget[2]);
    const gloveOffX = 0.24 * Math.cos(catchYaw) + 0.28 * Math.sin(catchYaw);
    const gloveOffZ = -0.24 * Math.sin(catchYaw) + 0.28 * Math.cos(catchYaw);
    const moveTarget = isCatcher
      ? [flyTarget[0] - gloveOffX, 0, flyTarget[2] - gloveOffZ]
      : flight.flyOutMoves?.[actor.id];
    if (!moveTarget) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.gloveBall.visible = false;
      return true;
    }
    const mx = moveTarget[0];
    const mz = moveTarget[2];
    const hx = actor.homePosition.x;
    const hz = actor.homePosition.z;

    if (subU < 0.12) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.gloveBall.visible = false;
    } else if (subU < (isCatcher ? 0.42 : 0.48)) {
      const endRun = isCatcher ? 0.42 : 0.48;
      const t = (subU - 0.12) / (endRun - 0.12);
      const s = t * t * (3 - 2 * t);
      setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(hx + (mx - hx) * s, 0, hz + (mz - hz) * s);
      actor.rig.root.rotation.y = Math.atan2(mx - hx, mz - hz);
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      actor.gloveBall.visible = false;
    } else if (subU < 0.68) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(mx, 0, mz);
      actor.rig.root.rotation.y = isCatcher
        ? catchYaw
        : Math.atan2(flyTarget[0] - mx, flyTarget[2] - mz);
      if (isCatcher) {
        if (subU < 0.52) {
          // Reach glove high & look up to track fly ball
          const lt = Math.min(1, (subU - 0.42) / 0.08);
          actor.rig.headGroup.rotation.x = -0.34 * lt;
          actor.rig.leftHandAnchor.position.set(
            0.38 - 0.14 * lt,
            0.35 + 0.57 * lt,
            0.1 + 0.18 * lt
          );
          actor.gloveBall.visible = false;
        } else {
          // Caught! Recoil glove slightly down to chest with ball inside
          const ct = Math.min(1, (subU - 0.52) / 0.08);
          actor.rig.headGroup.rotation.x = -0.34 * (1 - ct);
          actor.rig.leftHandAnchor.position.set(
            0.24 + 0.02 * ct,
            0.92 - 0.36 * ct,
            0.28 + 0.04 * ct
          );
          actor.gloveBall.visible = true;
        }
      } else {
        actor.gloveBall.visible = false;
      }
    } else if (!flight.flyOutExitAll && subU < 0.94) {
      const t = (subU - 0.68) / 0.26;
      const s = t * t * (3 - 2 * t);
      setPawnPose(actor.rig, "run");
      actor.rig.root.position.set(mx + (hx - mx) * s, 0, mz + (hz - mz) * s);
      actor.rig.root.rotation.y = Math.atan2(hx - mx, hz - mz);
      updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
      actor.gloveBall.visible = false;
    } else {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.gloveBall.visible = false;
    }
    return true;
  }

  return true;
}
