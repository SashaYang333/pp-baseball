import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { calcSwingU } from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  setRunnerIdlePose,
  updateDroppedBatToss,
} from "../poses";
import type { ActiveActorHandle, SyncActorsContext } from "../types";

/**
 * Handles dugout exit and scripted waypoint paths (grounders, relays, tag-outs).
 * Returns true if the actor was handled and should skip further sync handlers.
 */
export function syncDugoutAndScriptedPath(
  actor: ActiveActorHandle,
  idx: number,
  ctx: SyncActorsContext
): boolean {
  const { u, elapsed, flight, dugoutExit, actorPaths, actorDroppedBat, isBatSlide } = ctx;

  if (dugoutExit && u >= dugoutExit.startU && (actor.team === "defense" || actor.team === "offense")) {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
    if (u >= dugoutExit.endU) {
      actor.rig.root.visible = false;
      return true;
    }
    actor.rig.root.visible = true;
    const t = (u - dugoutExit.startU) / Math.max(0.01, dugoutExit.endU - dugoutExit.startU);
    const tx = actor.team === "defense" ? 5.8 + ((idx % 3) - 1) * 0.45 : -5.8;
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

  if (dugoutExit) {
    actor.rig.root.visible = true;
    actor.dugoutStartPos.copy(actor.rig.root.position);
  }

  const scriptedPath = actorPaths?.[actor.id];
  if (!scriptedPath || scriptedPath.waypoints.length < 2) {
    return false;
  }

  if (actor.rig.role === "pitcher" && scriptedPath.catchAtRelay2End && u < flight.relayEndU) {
    applyThrowPose(actor, u, flight.pitchReleaseU ?? 0.16, true);
    return true;
  }

  const wps = scriptedPath.waypoints;
  if (u < scriptedPath.startU) {
    actor.rig.root.visible = true;
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (actor.rig.role === "batter" && isBatSlide) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      const swingU =
        flight.hitU === 0.42
          ? u
          : calcSwingU(u, flight.hitU, flight.cycleDuration);
      applyBatterSwingPose(actor.rig, swingU);
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
    }
    if (scriptedPath.dropBatOnStart && actorDroppedBat) {
      actorDroppedBat.visible = false;
    }
    return true;
  }

  if (u < scriptedPath.endU) {
    actor.rig.root.visible = true;
    if (scriptedPath.dropBatOnStart && actor.rig.batGroup) {
      actor.rig.batGroup.visible = false;
    }
    if (scriptedPath.dropBatOnStart && actorDroppedBat) {
      updateDroppedBatToss(actorDroppedBat, u, scriptedPath.startU);
    }

    const runT = (u - scriptedPath.startU) / Math.max(0.01, scriptedPath.endU - scriptedPath.startU);
    const totalSegs = wps.length - 1;
    const scaled = runT * totalSegs;
    const segIdx = Math.min(Math.floor(scaled), totalSegs - 1);
    const segT = scaled - segIdx;
    const a = wps[segIdx];
    const b = wps[segIdx + 1];
    const segLen = Math.hypot(b[0] - a[0], b[2] - a[2]);
    actor.rig.root.position.set(
      a[0] + (b[0] - a[0]) * segT,
      a[1] + (b[1] - a[1]) * segT,
      a[2] + (b[2] - a[2]) * segT
    );
    if (segLen >= 0.05) {
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    }
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  if (scriptedPath.exitAfter && u >= scriptedPath.exitAfter.startU) {
    const ex = scriptedPath.exitAfter;
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
    if (u >= ex.endU) {
      actor.rig.root.visible = false;
      return true;
    }
    actor.rig.root.visible = true;
    const endWp = wps[wps.length - 1];
    const t = (u - ex.startU) / Math.max(0.01, ex.endU - ex.startU);
    actor.rig.root.position.set(
      endWp[0] + (ex.to[0] - endWp[0]) * t,
      endWp[1] + (ex.to[1] - endWp[1]) * t,
      endWp[2] + (ex.to[2] - endWp[2]) * t
    );
    actor.rig.root.rotation.y = Math.atan2(ex.to[0] - endWp[0], ex.to[2] - endWp[2]);
    if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
    updatePawnAnimation(actor.rig, elapsed * 1.35, idx * 0.35);
    return true;
  }

  if (scriptedPath.hideAtEnd) {
    actor.rig.root.visible = false;
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  actor.rig.root.visible = true;
  if (scriptedPath.dropBatOnStart) {
    if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
  } else if (actor.rig.pose !== "idle") {
    setPawnPose(actor.rig, "idle");
  }
  const endWp = wps[wps.length - 1];
  actor.rig.root.position.set(endWp[0], endWp[1], endWp[2]);
  if (scriptedPath.lookAtEnd) {
    actor.rig.root.rotation.y = Math.atan2(
      scriptedPath.lookAtEnd[0] - endWp[0],
      scriptedPath.lookAtEnd[2] - endWp[2]
    );
  }
  if (scriptedPath.dropBatOnStart && actor.rig.batGroup) {
    actor.rig.batGroup.visible = false;
  }

  if (scriptedPath.pickupBallAtEnd) {
    actor.rig.rightHandAnchor.position.set(-0.42, 0.64, 0.24);
    actor.handBall.visible = true;
    actor.gloveBall.visible = false;
  } else if (scriptedPath.throwAtPickup) {
    const fieldU = flight.bounceEndU;
    const relU = flight.pickupEndU;
    if (u < fieldU) {
      // Waiting for grounder with glove ready low
      actor.rig.leftHandAnchor.position.set(0.32, 0.34, 0.38);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else {
      // Turn toward 1B and execute throw pose releasing right at pickupEndU
      actor.rig.root.rotation.y = Math.atan2(
        scriptedPath.throwAtPickup[0] - endWp[0],
        scriptedPath.throwAtPickup[2] - endWp[2]
      );
      const throwPhase = Math.max(
        0,
        Math.min(1, 0.24 + (u - relU) * (flight.cycleDuration / 1.16))
      );
      applyThrowPose(actor, throwPhase, 0.24, true);
      actor.gloveBall.visible = false;
    }
  } else if (scriptedPath.catchAtRelayEnd) {
    if (u < flight.relayEndU) {
      // Stretch glove toward incoming throw
      actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42);
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else if (
      scriptedPath.relayPivotTo &&
      flight.relay2PickupU !== undefined
    ) {
      const catchEnd = Math.min(flight.relay2PickupU - 0.02, flight.relayEndU + 0.03);
      if (u < catchEnd) {
        const catchAge = Math.min(1, (u - flight.relayEndU) / Math.max(0.01, catchEnd - flight.relayEndU));
        const recoil = Math.sin(catchAge * Math.PI) * 0.09;
        actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - recoil);
        actor.rig.bodyPivot.rotation.x = -0.05 * Math.sin(catchAge * Math.PI);
        actor.gloveBall.visible = true;
        actor.handBall.visible = false;
      } else {
        // Smoothly pivot from catch direction toward relayPivotTo, then fire throw at relay2PickupU
        const startYaw = scriptedPath.lookAtEnd
          ? Math.atan2(
              scriptedPath.lookAtEnd[0] - endWp[0],
              scriptedPath.lookAtEnd[2] - endWp[2]
            )
          : actor.homeRotationY;
        const targetYaw = Math.atan2(
          scriptedPath.relayPivotTo[0] - endWp[0],
          scriptedPath.relayPivotTo[2] - endWp[2]
        );
        let diff = targetYaw - startYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnT = Math.min(
          1,
          (u - catchEnd) / Math.max(0.01, flight.relay2PickupU - catchEnd)
        );
        const turnS = turnT * turnT * (3 - 2 * turnT);
        actor.rig.root.rotation.y = startYaw + diff * turnS;
        const throwPhase2 = Math.max(
          0,
          Math.min(1, 0.24 + (u - flight.relay2PickupU) * (flight.cycleDuration / 1.16))
        );
        applyThrowPose(actor, throwPhase2, 0.24, true);
        actor.gloveBall.visible = false;
      }
    } else if (scriptedPath.tagAtRelayEnd) {
      const tagAge = Math.min(1, (u - flight.relayEndU) / 0.11);
      if (tagAge < 0.25) {
        const ct = tagAge / 0.25;
        const recoil = Math.sin(ct * Math.PI) * 0.08;
        actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - recoil);
        actor.rig.bodyPivot.rotation.x = -0.05 * Math.sin(ct * Math.PI);
      } else if (tagAge < 0.9) {
        // Sweep glove down & toward incoming runner at [0.58, 0, -8.62] to tag out
        const st = (tagAge - 0.25) / 0.65;
        const sweep = Math.sin(st * Math.PI);
        const tagYaw = Math.atan2(0.58 - endWp[0], -8.62 - endWp[2]);
        const baseYaw = scriptedPath.lookAtEnd
          ? Math.atan2(scriptedPath.lookAtEnd[0] - endWp[0], scriptedPath.lookAtEnd[2] - endWp[2])
          : 0;
        actor.rig.root.rotation.y = baseYaw + (tagYaw - baseYaw) * sweep;
        actor.rig.leftHandAnchor.position.set(
          0.24 + 0.14 * sweep,
          0.54 - 0.24 * sweep,
          0.42 + 0.16 * sweep
        );
        actor.rig.bodyPivot.rotation.x = 0.2 * sweep;
      } else {
        actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42);
        actor.rig.bodyPivot.rotation.x = 0;
      }
      actor.gloveBall.visible = true;
      actor.handBall.visible = false;
    } else {
      // Catch recoil as ball snaps into glove
      const catchAge = Math.min(1, (u - flight.relayEndU) / 0.08);
      const recoil = Math.sin(catchAge * Math.PI) * 0.09;
      actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - recoil);
      actor.rig.bodyPivot.rotation.x = -0.05 * Math.sin(catchAge * Math.PI);
      actor.gloveBall.visible = true;
      actor.handBall.visible = false;
    }
  } else if (scriptedPath.catchAtRelay2End && flight.relay2EndU !== undefined) {
    if (u < flight.relay2EndU) {
      actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42);
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else {
      const catchAge = Math.min(1, (u - flight.relay2EndU) / 0.08);
      const recoil = Math.sin(catchAge * Math.PI) * 0.09;
      actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - recoil);
      actor.rig.bodyPivot.rotation.x = -0.05 * Math.sin(catchAge * Math.PI);
      actor.gloveBall.visible = true;
      actor.handBall.visible = false;
    }
  } else {
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
  }

  return true;
}
