import { HEAD_REST_Y, setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { calcSwingU, smoothstep01 } from "../../actorMotionPresets";
import {
  applyBatterBuntPose,
  applyBatterSwingPose,
  applyRunnerSlidePose,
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

  const scriptedPath = actorPaths?.[actor.id];
  if (dugoutExit) {
    actor.rig.root.visible = true;
    if (!scriptedPath || scriptedPath.waypoints.length < 2) {
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.pose === "run") {
        setPawnPose(actor.rig, "idle");
      }
      if (actor.rig.role === "catcher") {
        actor.handBall.visible = false;
        actor.gloveBall.visible = false;
      }
    }
    actor.dugoutStartPos.copy(actor.rig.root.position);
  }

  if (!scriptedPath || scriptedPath.waypoints.length < 2) {
    return false;
  }

  if (actor.rig.role === "pitcher" && scriptedPath.catchAtRelay2End && u < flight.relayEndU) {
    if (flight.pitchThrowPhase !== undefined) {
      applyThrowPose(actor, flight.pitchThrowPhase, 0.24, true);
    } else {
      applyThrowPose(actor, u, flight.pitchReleaseU ?? 0.16, true);
    }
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
      if (flight.isBunt) {
        applyBatterBuntPose(actor.rig, swingU);
      } else {
        applyBatterSwingPose(actor.rig, swingU);
      }
    } else if (actor.rig.role === "pitcher" && isBatSlide) {
      if (flight.pitchThrowPhase !== undefined) {
        applyThrowPose(actor, flight.pitchThrowPhase, 0.24, true);
      } else {
        applyThrowPose(actor, u, flight.pitchReleaseU ?? 0.16, true);
      }
    } else if (actor.rig.role === "catcher" && isBatSlide) {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.rotation.y = Math.PI;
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
    if (scriptedPath.leadOffSteps) {
      const { count, faceTarget } = scriptedPath.leadOffSteps;
      const startWp = wps[0];
      const endWp = wps[wps.length - 1];
      const steps = Math.max(1, count);
      const scaledStep = Math.min(steps - 0.0001, Math.max(0, runT) * steps);
      const stepIdx = Math.floor(scaledStep);
      const stepLocal = scaledStep - stepIdx;
      const moveWindow = 0.7;
      const moveT = Math.min(1, stepLocal / moveWindow);
      const smooth = moveT * moveT * (3 - 2 * moveT);
      const progress = (stepIdx + smooth) / steps;
      const px = startWp[0] + (endWp[0] - startWp[0]) * progress;
      const py = startWp[1] + (endWp[1] - startWp[1]) * progress;
      const pz = startWp[2] + (endWp[2] - startWp[2]) * progress;
      const hop = stepLocal < moveWindow ? Math.sin(moveT * Math.PI) * 0.032 : 0;

      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.set(px, py, pz);
      actor.rig.root.rotation.y = Math.atan2(faceTarget[0] - px, faceTarget[2] - pz);
      actor.rig.bodyPivot.position.set(0, 0.03 + hop, 0);
      actor.rig.bodyPivot.rotation.set(0.11, 0, (stepLocal < moveWindow ? Math.sin(moveT * Math.PI) * 0.05 : 0));
      actor.rig.leftHandAnchor.position.set(0.4, 0.36, 0.16);
      actor.rig.rightHandAnchor.position.set(-0.4, 0.36, 0.16);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
      return true;
    }

    const totalSegs = wps.length - 1;
    const sf = scriptedPath.slideFinish;
    let effectiveRunT = runT;
    let slideProgress = -1;
    if (sf && runT >= sf.startFrac) {
      const rawSt = (runT - sf.startFrac) / Math.max(0.01, 1 - sf.startFrac);
      slideProgress = Math.max(0, Math.min(1, rawSt));
      const decelPow = sf.style === "feet-first" ? 1.18 : 1.45;
      effectiveRunT =
        sf.startFrac + (1 - sf.startFrac) * (1 - Math.pow(1 - slideProgress, decelPow));
    }
    const scaled = effectiveRunT * totalSegs;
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
    if (sf && slideProgress >= 0 && segLen >= 0.05) {
      const slideYaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      const isPopUpSlide = sf.style === "feet-first" && (sf.holdU ?? 0) === 0;
      const slideStartU =
        scriptedPath.startU + (scriptedPath.endU - scriptedPath.startU) * sf.startFrac;
      const popStartU = scriptedPath.endU - (scriptedPath.endU - slideStartU) * 0.28;
      const popEndU = scriptedPath.endU + (sf.standUpU ?? 0.05);
      if (isPopUpSlide && u >= popStartU) {
        const popT = smoothstep01((u - popStartU) / Math.max(0.01, popEndU - popStartU));
        const yawT = smoothstep01((popT - 0.45) / 0.55);
        const targetYaw = scriptedPath.lookAtEnd
          ? Math.atan2(
              scriptedPath.lookAtEnd[0] - wps[wps.length - 1][0],
              scriptedPath.lookAtEnd[2] - wps[wps.length - 1][2]
            )
          : slideYaw;
        let diff = targetYaw - slideYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        actor.rig.root.rotation.y = slideYaw + diff * yawT;
        applyRunnerSlidePose(actor.rig, "feet-first", 1 - popT, 0);
        const popArc = Math.sin(popT * Math.PI);
        actor.rig.bodyPivot.position.y += popArc * 0.075;
        actor.rig.bodyPivot.rotation.x += popArc * 0.18;
      } else {
        actor.rig.root.rotation.y = slideYaw;
        const dropSpan = sf.style === "feet-first" ? 0.22 : 0.28;
        const dropS = smoothstep01(slideProgress / dropSpan);
        const leap =
          sf.style === "head-first" && slideProgress < 0.38
            ? Math.sin((slideProgress / 0.38) * Math.PI)
            : 0;
        applyRunnerSlidePose(actor.rig, sf.style, dropS, leap);
      }
    } else if (segLen >= 0.05) {
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      actor.rig.root.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      if (scriptedPath.lookAtEnd) {
        actor.rig.root.rotation.y = Math.atan2(
          scriptedPath.lookAtEnd[0] - a[0],
          scriptedPath.lookAtEnd[2] - a[2]
        );
      }
      if (flight.infieldFlyCallU !== undefined && u < flight.flyEndU) {
        actor.rig.headGroup.rotation.x = -0.32;
      }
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

  if (scriptedPath.leadOffSteps) {
    const endWp = wps[wps.length - 1];
    const { faceTarget } = scriptedPath.leadOffSteps;
    if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
    actor.rig.root.visible = true;
    actor.rig.root.position.set(endWp[0], endWp[1], endWp[2]);
    actor.rig.root.rotation.y = Math.atan2(faceTarget[0] - endWp[0], faceTarget[2] - endWp[2]);
    actor.rig.bodyPivot.position.set(0, 0.02, 0);
    actor.rig.bodyPivot.rotation.set(0.14, 0, 0);
    actor.rig.leftHandAnchor.position.set(0.42, 0.34, 0.18);
    actor.rig.rightHandAnchor.position.set(-0.42, 0.34, 0.18);
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;
    return true;
  }

  if (scriptedPath.slideFinish) {
    const sf = scriptedPath.slideFinish;
    const endWp = wps[wps.length - 1];
    const prevWp = wps[wps.length - 2];
    const slideYaw = Math.atan2(endWp[0] - prevWp[0], endWp[2] - prevWp[2]);
    const holdU = sf.holdU ?? 0.1;
    const standUpU = sf.standUpU ?? 0.12;
    const isPopUpSlide = sf.style === "feet-first" && holdU === 0;
    const slideStartU =
      scriptedPath.startU + (scriptedPath.endU - scriptedPath.startU) * sf.startFrac;
    const popStartU = scriptedPath.endU - (scriptedPath.endU - slideStartU) * 0.28;
    const holdEnd = scriptedPath.endU + holdU;
    const standEnd = holdEnd + standUpU;

    actor.rig.root.visible = true;
    actor.rig.root.position.set(endWp[0], endWp[1], endWp[2]);
    actor.handBall.visible = false;
    actor.gloveBall.visible = false;

    if (!isPopUpSlide && u < holdEnd) {
      actor.rig.root.rotation.y = slideYaw;
      applyRunnerSlidePose(actor.rig, sf.style, 1, 0);
      return true;
    }
    if (u < standEnd) {
      const standT = isPopUpSlide
        ? smoothstep01((u - popStartU) / Math.max(0.01, standEnd - popStartU))
        : smoothstep01((u - holdEnd) / Math.max(0.01, standUpU));
      const yawT = isPopUpSlide ? smoothstep01((standT - 0.45) / 0.55) : standT;
      const targetYaw = scriptedPath.lookAtEnd
        ? Math.atan2(
            scriptedPath.lookAtEnd[0] - endWp[0],
            scriptedPath.lookAtEnd[2] - endWp[2]
          )
        : slideYaw;
      let diff = targetYaw - slideYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.rig.root.rotation.y = slideYaw + diff * yawT;
      applyRunnerSlidePose(actor.rig, sf.style, 1 - standT, 0);
      if (sf.style === "feet-first") {
        // Momentum-driven pop-up lift right off the base bag
        const popArc = Math.sin(standT * Math.PI);
        actor.rig.bodyPivot.position.y += popArc * 0.075;
        actor.rig.bodyPivot.rotation.x += popArc * 0.18;
      }
      return true;
    }
  }

  actor.rig.root.visible = true;
  if (scriptedPath.dropBatOnStart) {
    if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
  } else if ((scriptedPath.throwAtPickup || scriptedPath.catchAtRelayEnd) && actor.rig.role === "catcher") {
    // Stand upright rather than catcher crouch when fielding/throwing a bunt or receiving a relay
    actor.rig.pose = "idle";
    actor.rig.bodyPivot.position.set(0, 0.03, 0);
    actor.rig.bodyPivot.rotation.set(0, 0, 0);
    actor.rig.torsoGroup.scale.set(1, 1, 1);
    actor.rig.torsoGroup.rotation.set(0, 0, 0);
    actor.rig.headGroup.position.set(0, HEAD_REST_Y, 0);
    actor.rig.headGroup.rotation.set(0, 0, 0);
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
    if (u >= flight.pickupEndU) {
      actor.rig.headGroup.rotation.x = 0;
      actor.rig.rightHandAnchor.position.set(-0.42, 0.64, 0.24);
      actor.handBall.visible = true;
      actor.gloveBall.visible = false;
    } else {
      if (flight.infieldFlyCallU !== undefined && u < flight.flyEndU) {
        const lt = Math.min(1, (u - scriptedPath.endU) / 0.08);
        actor.rig.headGroup.rotation.x = -0.32 * lt;
      } else {
        actor.rig.headGroup.rotation.x = 0;
      }
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    }
  } else if (scriptedPath.throwAtPickup) {
    const fieldU = flight.bounceEndU;
    const relU = flight.pickupEndU;
    const chasedLooseBall = !flight.catchOutFirst && scriptedPath.endU > fieldU && relU - scriptedPath.endU > 0.06;
    const scoopEndU = chasedLooseBall
      ? Math.max(scriptedPath.endU + 0.045, relU - 0.045)
      : fieldU;
    if (chasedLooseBall && u < scoopEndU) {
      // Bend down cleanly to scoop a stationary loose ball off the turf, then rise holding it
      const st = Math.max(0, Math.min(1, (u - scriptedPath.endU) / Math.max(0.01, scoopEndU - scriptedPath.endU)));
      const bend = Math.sin(st * Math.PI);
      const scoopYaw = flight.pickupTarget
        ? Math.atan2(flight.pickupTarget[0] - endWp[0], flight.pickupTarget[2] - endWp[2])
        : wps.length >= 2
          ? Math.atan2(endWp[0] - wps[wps.length - 2][0], endWp[2] - wps[wps.length - 2][2])
          : actor.homeRotationY;
      const throwYaw = Math.atan2(
        scriptedPath.throwAtPickup[0] - endWp[0],
        scriptedPath.throwAtPickup[2] - endWp[2]
      );
      let diff = throwYaw - scoopYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const pivotT = st > 0.6 ? smoothstep01((st - 0.6) / 0.4) : 0;
      actor.rig.root.rotation.y = scoopYaw + diff * pivotT;
      actor.rig.bodyPivot.position.set(0, 0.03 - 0.14 * bend, 0);
      actor.rig.bodyPivot.rotation.set(0.54 * bend, 0, 0);
      actor.rig.headGroup.rotation.set(0.24 * bend, 0, 0);
      actor.rig.leftHandAnchor.position.set(0.34, 0.35 - 0.12 * bend, 0.12 + 0.1 * bend);
      actor.rig.rightHandAnchor.position.set(-0.08, 0.35 - 0.28 * bend, 0.14 + 0.34 * bend);
      actor.handBall.visible = st >= 0.5;
      actor.gloveBall.visible = false;
    } else if (u < fieldU) {
      // Waiting for ball: high tracking catch pose for fly ball, low scoop for grounder
      if (flight.catchOutFirst) {
        const lt = Math.min(1, (u - scriptedPath.endU) / 0.08);
        actor.rig.headGroup.rotation.x = -0.34 * lt;
        actor.rig.leftHandAnchor.position.set(
          0.38 - 0.14 * lt,
          0.35 + 0.57 * lt,
          0.1 + 0.18 * lt
        );
      } else {
        actor.rig.leftHandAnchor.position.set(0.32, 0.34, 0.38);
      }
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (flight.catchOutFirst && u < fieldU + 0.03) {
      // Crisp air catch recoil in glove before pivoting to throw
      const ct = (u - fieldU) / 0.03;
      actor.rig.headGroup.rotation.x = -0.34 * (1 - ct);
      actor.rig.leftHandAnchor.position.set(
        0.24 + 0.02 * ct,
        0.92 - 0.36 * ct,
        0.28 + 0.04 * ct
      );
      actor.gloveBall.visible = true;
      actor.handBall.visible = false;
    } else {
      // Turn toward target base and execute throw pose releasing right at pickupEndU
      actor.rig.headGroup.rotation.x = 0;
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
        // Sweep glove down & toward incoming runner to attempt tag
        const st = (tagAge - 0.25) / 0.65;
        const sweep = Math.sin(st * Math.PI);
        const tagTarget = Array.isArray(scriptedPath.tagAtRelayEnd)
          ? scriptedPath.tagAtRelayEnd
          : [0.58, 0, -8.62];
        const tagYaw = Math.atan2(tagTarget[0] - endWp[0], tagTarget[2] - endWp[2]);
        const baseYaw = scriptedPath.lookAtEnd
          ? Math.atan2(scriptedPath.lookAtEnd[0] - endWp[0], scriptedPath.lookAtEnd[2] - endWp[2])
          : 0;
        let diff = tagYaw - baseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        actor.rig.root.rotation.y = baseYaw + diff * sweep;
        actor.rig.leftHandAnchor.position.set(
          0.24 + 0.14 * sweep,
          0.54 - 0.28 * sweep,
          0.42 + 0.16 * sweep
        );
        actor.rig.bodyPivot.rotation.x = 0.22 * sweep;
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
    } else if (scriptedPath.tagAtRelay2End) {
      const tagAge = Math.min(1, (u - flight.relay2EndU) / 0.13);
      if (tagAge < 0.2) {
        const ct = tagAge / 0.2;
        const recoil = Math.sin(ct * Math.PI) * 0.08;
        actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - recoil);
        actor.rig.bodyPivot.rotation.x = -0.05 * Math.sin(ct * Math.PI);
      } else if (tagAge < 0.92) {
        const st = (tagAge - 0.2) / 0.72;
        const sweep = Math.sin(st * Math.PI);
        const [tx, , tz] = scriptedPath.tagAtRelay2End;
        const tagYaw = Math.atan2(tx - endWp[0], tz - endWp[2]);
        const baseYaw = scriptedPath.lookAtEnd
          ? Math.atan2(scriptedPath.lookAtEnd[0] - endWp[0], scriptedPath.lookAtEnd[2] - endWp[2])
          : actor.homeRotationY;
        let diff = tagYaw - baseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        actor.rig.root.rotation.y = baseYaw + diff * sweep;
        actor.rig.leftHandAnchor.position.set(
          0.24 + 0.18 * sweep,
          0.54 - 0.28 * sweep,
          0.42 + 0.22 * sweep
        );
        actor.rig.bodyPivot.rotation.x = 0.28 * sweep;
      } else {
        actor.rig.leftHandAnchor.position.set(0.24, 0.54, 0.42);
        actor.rig.bodyPivot.rotation.x = 0;
      }
      actor.gloveBall.visible = true;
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
