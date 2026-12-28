import { setPawnPose } from "@/components/characters/3d";
import {
  RULE_ANIM_DEFAULTS,
  lerpAngle,
  smoothstep01,
} from "@/components/rules/3d/actorMotionPresets";
import {
  applyBatterBuntPose,
  applyBatterSwingPose,
  applyThrowPose,
} from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type { Vec3 } from "@/data/glossary/sceneSchema";
import { resolveSpot, yawBetween } from "./resolveTimelineScene";
import { getCatcherPopThrowCatchTime } from "./timelineCompiler";
import { findActorById, type CompiledPlayTimeline } from "./timelineTypes";
import { applyCatcherPopThrowAndPitcherDuck } from "./updateCatcherThrow";

/** Applies pitch, hit-transfer, ground-ball pickup, throw, receiver-ready, and crisp 2-beat tag poses. */
export function updateActionPoses(
  compiled: CompiledPlayTimeline,
  actors: ActiveActorHandle[],
  playTime: number
): void {
  // 1. Pitch events (pitcher windup + batter swing)
  for (const p of compiled.pitchEvents) {
    const windup = p.windup ?? 0.52;
    const follow = 0.42;
    const pitcher = findActorById(actors, "def-P");
    if (pitcher && playTime >= p.at - windup && playTime <= p.at + follow) {
      const phase = Math.max(
        0,
        Math.min(1, 0.24 + (playTime - p.at) / Math.max(0.35, windup / 0.24))
      );
      pitcher.rig.root.rotation.y = 0;
      applyThrowPose(pitcher, phase, 0.24, true);
    }

    if (p.swing && p.swing !== "none") {
      const batter = findActorById(actors, "batter");
      if (batter) {
        const impactT = p.at + p.duration;
        const swingCycle = RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
        const swingStart = impactT - swingCycle * RULE_ANIM_DEFAULTS.SWING_IMPACT_U;
        const swingEnd = swingStart + swingCycle;
        const batterMoves = compiled.movesByActor.get("batter");
        const dropped = Boolean(
          batterMoves?.some((m) => m.ev.dropBatOnStart && playTime >= m.ev.start)
        );
        if (!dropped && playTime >= swingStart && playTime <= swingEnd) {
          const swingU =
            RULE_ANIM_DEFAULTS.SWING_IMPACT_U + (playTime - impactT) / swingCycle;
          const clampedU = Math.max(0, Math.min(1, swingU));
          if (p.swing === "bunt") {
            applyBatterBuntPose(batter.rig, clampedU);
          } else {
            applyBatterSwingPose(batter.rig, clampedU);
          }
        }
      }
    }
  }

  // 2. Hit pickup & transfer poses
  for (const h of compiled.hitEvents) {
    if (!h.pickupBy) continue;
    const fielder = findActorById(actors, h.pickupBy);
    if (!fielder) continue;
    const endOfFlight =
      h.at + h.duration + (h.bounceTo ? h.bounceDuration ?? 0.56 : 0);
    const pickupAt = h.pickupAt ?? endOfFlight;
    const transferDur = h.transferDuration ?? 0.16;
    if (playTime >= pickupAt && playTime < pickupAt + transferDur) {
      const ct = (playTime - pickupAt) / Math.max(0.01, transferDur);
      if (fielder.rig.pose !== "idle") setPawnPose(fielder.rig, "idle");
      fielder.rig.leftHandAnchor.position.set(
        0.24 - 0.1 * Math.sin(ct * Math.PI),
        0.54,
        0.38
      );
      fielder.rig.rightHandAnchor.position.set(
        -0.34 + 0.38 * Math.sin(ct * Math.PI),
        0.52,
        0.28
      );
    }
  }

  // 2b. Explicit ground-ball pickup actions (bend waist, drop hips, scoop ball off dirt, rise & pivot)
  for (const pk of compiled.pickupEvents) {
    const fielder = findActorById(actors, pk.actor);
    if (!fielder) continue;
    const dur = pk.duration ?? 0.52;
    if (playTime >= pk.at && playTime < pk.at + dur) {
      const localT = (playTime - pk.at) / Math.max(0.001, dur);
      const fPos: Vec3 = [
        fielder.rig.root.position.x,
        fielder.rig.root.position.y,
        fielder.rig.root.position.z,
      ];
      const ballPos = resolveSpot(pk.target);
      const ballYaw = yawBetween(fPos, ballPos);
      const afterYaw = pk.faceAfter ? yawBetween(fPos, resolveSpot(pk.faceAfter)) : ballYaw;

      let bend = 0;
      if (localT < 0.4) {
        bend = smoothstep01(localT / 0.4);
      } else if (localT < 0.58) {
        bend = 1;
      } else {
        bend = 1 - smoothstep01((localT - 0.58) / 0.42);
      }

      if (fielder.rig.pose !== "idle") setPawnPose(fielder.rig, "idle");
      fielder.rig.torsoGroup.scale.set(1, 1, 1);
      fielder.rig.headGroup.position.set(0, 0.837, 0);
      const pivotT = localT > 0.58 ? smoothstep01((localT - 0.58) / 0.42) : 0;
      fielder.rig.root.rotation.y = lerpAngle(ballYaw, afterYaw, pivotT);
      fielder.rig.bodyPivot.position.set(0, 0.03 - 0.11 * bend, 0.06 * bend);
      fielder.rig.bodyPivot.rotation.set(0.66 * bend, 0, 0);
      fielder.rig.torsoGroup.rotation.set(
        0,
        (pk.hand === "glove" ? -0.14 : 0.16) * bend,
        0
      );

      if (pk.hand === "glove") {
        fielder.rig.leftHandAnchor.position.set(
          0.24 - 0.14 * bend,
          0.46 - 0.34 * bend,
          0.2 + 0.24 * bend
        );
        fielder.rig.rightHandAnchor.position.set(
          -0.34 + 0.1 * bend,
          0.46 - 0.22 * bend,
          0.14 + 0.2 * bend
        );
      } else {
        fielder.rig.rightHandAnchor.position.set(
          -0.34 + 0.24 * bend,
          0.48 - 0.36 * bend,
          0.14 + 0.3 * bend
        );
        fielder.rig.leftHandAnchor.position.set(
          0.34 + 0.04 * bend,
          0.46 - 0.12 * bend,
          0.2 + 0.06 * bend
        );
      }
    }
  }

  // 3. Throw events (sender windup/release + receiver smooth glove-ready / catch-transfer)
  for (const th of compiled.throwEvents) {
    const sender = findActorById(actors, th.from);
    const receiver =
      typeof th.to === "string" ? findActorById(actors, th.to) : undefined;

    const targetPos: Vec3 = receiver
      ? [
          receiver.rig.root.position.x,
          receiver.rig.root.position.y,
          receiver.rig.root.position.z,
        ]
      : (th.to as Vec3);

    const windup = th.windup ?? (th.style === "pickoff" ? 0.22 : 0.18);
    const follow = th.followThrough ?? 0.34;
    const turnLead = th.turnLead ?? (th.style === "pickoff" ? 0.36 : 0);
    const turnDur = th.turnDuration ?? 0.26;
    const catcherPopCatchAt = getCatcherPopThrowCatchTime(
      th,
      compiled.pitchEvents,
      compiled.movesByActor
    );

    if (sender && catcherPopCatchAt !== null) {
      applyCatcherPopThrowAndPitcherDuck(
        compiled,
        actors,
        sender,
        th,
        catcherPopCatchAt,
        targetPos,
        playTime
      );
    } else if (sender) {
      const senderPos: Vec3 = [
        sender.rig.root.position.x,
        sender.rig.root.position.y,
        sender.rig.root.position.z,
      ];
      const throwYaw = yawBetween(senderPos, targetPos);

      if (th.style === "pickoff" && playTime >= th.at - turnLead && playTime < th.at + follow) {
        const turnT = smoothstep01(
          (playTime - (th.at - turnLead)) / Math.max(0.01, turnDur)
        );
        sender.rig.root.rotation.y = lerpAngle(sender.homeRotationY, throwYaw, turnT);
        const throwPhase = Math.max(
          0,
          Math.min(1, 0.24 + (playTime - th.at) / 0.62)
        );
        applyThrowPose(sender, throwPhase, 0.24, true);
      } else if (
        th.style === "pickoff" &&
        playTime >= th.at + follow &&
        !(compiled.movesByActor.get(sender.id)?.some((m) => playTime >= m.ev.start))
      ) {
        // Pickoff pitcher stays watching 1B instead of snapping back
        sender.rig.root.rotation.y = throwYaw;
        if (sender.rig.pose !== "idle") setPawnPose(sender.rig, "idle");
        sender.rig.bodyPivot.rotation.set(0, 0, 0);
      } else if (
        th.style !== "pickoff" &&
        playTime >= th.at - windup &&
        playTime < th.at + follow
      ) {
        if (sender.rig.role === "catcher" && sender.rig.pose !== "idle") {
          setPawnPose(sender.rig, "idle");
          sender.rig.torsoGroup.scale.set(1, 1, 1);
          sender.rig.headGroup.position.set(0, 0.837, 0);
        }
        sender.rig.root.rotation.y = throwYaw;
        const throwPhase = Math.max(
          0,
          Math.min(1, 0.24 + (playTime - th.at) / 0.62)
        );
        applyThrowPose(sender, throwPhase, 0.24, true);
      }
    }

    if (receiver) {
      const catchAt = th.at + th.duration;
      const transferDur = th.transferDuration ?? 0.16;
      const receiverPos: Vec3 = [
        receiver.rig.root.position.x,
        receiver.rig.root.position.y,
        receiver.rig.root.position.z,
      ];
      const senderPos: Vec3 = sender
        ? [
            sender.rig.root.position.x,
            sender.rig.root.position.y,
            sender.rig.root.position.z,
          ]
        : resolveSpot("P");
      const receiverMoves = compiled.movesByActor.get(receiver.id);
      const isReceiverMoving = Boolean(
        receiverMoves?.some((m) => playTime >= m.ev.start && playTime < m.ev.end)
      );
      let lastMoveEnd = -1;
      if (receiverMoves) {
        for (const m of receiverMoves) {
          if (m.ev.end <= playTime + 1e-4 && m.ev.end > lastMoveEnd) {
            lastMoveEnd = m.ev.end;
          }
        }
      }
      const readyStart = Math.max(th.at - 0.22, lastMoveEnd);

      if (!isReceiverMoving && playTime >= readyStart && playTime < catchAt) {
        // Smoothly raise glove from idle stance to catch-ready target (zero sudden snap/twitch)
        if (receiver.rig.pose !== "idle") setPawnPose(receiver.rig, "idle");
        const raiseDur = Math.min(0.22, Math.max(0.08, catchAt - readyStart));
        const raiseT = smoothstep01((playTime - readyStart) / raiseDur);
        receiver.rig.root.rotation.y = lerpAngle(
          receiver.rig.root.rotation.y,
          yawBetween(receiverPos, senderPos),
          raiseT
        );
        receiver.rig.leftHandAnchor.position.set(
          0.41 + (0.26 - 0.41) * raiseT,
          0.37 + (0.54 - 0.37) * raiseT,
          0.2 + (0.38 - 0.2) * raiseT
        );
        receiver.rig.leftHandAnchor.rotation.set(
          0.08 * (1 - raiseT),
          -0.18 + (-0.1 - -0.18) * raiseT,
          0
        );
        receiver.rig.rightHandAnchor.position.set(
          -0.38 + (-0.34 - -0.38) * raiseT,
          0.32 + (0.44 - 0.32) * raiseT,
          0.08 + (0.14 - 0.08) * raiseT
        );
      } else if (
        !th.holdInGlove &&
        transferDur > 0 &&
        playTime >= catchAt &&
        playTime < catchAt + transferDur
      ) {
        const ct = (playTime - catchAt) / Math.max(0.01, transferDur);
        if (receiver.rig.pose !== "idle") setPawnPose(receiver.rig, "idle");
        const nextMove = receiverMoves?.find(
          (m) => m.ev.start >= catchAt && m.ev.start <= catchAt + transferDur + 0.1
        );
        if (nextMove && nextMove.waypoints.length >= 2) {
          const nextYaw = yawBetween(nextMove.waypoints[0], nextMove.waypoints[1]);
          receiver.rig.root.rotation.y = lerpAngle(
            yawBetween(receiverPos, senderPos),
            nextYaw,
            smoothstep01(ct)
          );
        }
        receiver.rig.leftHandAnchor.position.set(
          0.26 - 0.1 * Math.sin(ct * Math.PI),
          0.54,
          0.38
        );
        receiver.rig.rightHandAnchor.position.set(
          -0.34 + 0.38 * Math.sin(ct * Math.PI),
          0.48,
          0.24
        );
      } else if (th.holdInGlove && playTime >= catchAt) {
        const hasTagAfter = compiled.tagEvents.some(
          (tg) => tg.actor === receiver.id && playTime >= tg.at
        );
        if (!hasTagAfter && !isReceiverMoving) {
          receiver.rig.leftHandAnchor.position.set(0.26, 0.54, 0.38);
          receiver.rig.rightHandAnchor.position.set(-0.34, 0.44, 0.14);
        }
      }
    }
  }

  // 4. Crisp 2-beat tag actions (prep step+pivot -> fast jab -> readable contact hold -> retract)
  for (const tg of compiled.tagEvents) {
    const fielder = findActorById(actors, tg.actor);
    if (!fielder) continue;
    const prepDur = tg.prepDuration ?? 0.14;
    const jabDur = tg.jabDuration ?? 0.15;
    const holdDur = tg.holdDuration ?? 0.22;
    const retractDur = tg.retractDuration ?? 0.17;
    const jabStart = tg.at + prepDur;
    const totalDur = prepDur + jabDur + holdDur + retractDur;
    const tagEnd = tg.at + totalDur;

    const basePos: Vec3 = [
      fielder.rig.root.position.x,
      fielder.rig.root.position.y,
      fielder.rig.root.position.z,
    ];
    const stepPos: Vec3 = tg.stepTo ? resolveSpot(tg.stepTo) : basePos;
    const targetPos = resolveSpot(tg.target);
    const beforeYaw = tg.lookAtBefore
      ? yawBetween(basePos, resolveSpot(tg.lookAtBefore))
      : fielder.rig.root.rotation.y;
    const tagYaw = yawBetween(stepPos, targetPos);

    if (playTime >= tg.at && playTime < jabStart) {
      const prepT = smoothstep01((playTime - tg.at) / Math.max(0.001, prepDur));
      fielder.rig.root.position.set(
        basePos[0] + (stepPos[0] - basePos[0]) * prepT,
        basePos[1] + (stepPos[1] - basePos[1]) * prepT,
        basePos[2] + (stepPos[2] - basePos[2]) * prepT
      );
      if (fielder.rig.pose !== "idle") setPawnPose(fielder.rig, "idle");
      fielder.rig.root.rotation.y = lerpAngle(beforeYaw, tagYaw, prepT);
      fielder.rig.bodyPivot.rotation.set(0, 0, 0);
      fielder.rig.torsoGroup.rotation.set(0, 0, 0);
      fielder.rig.leftHandAnchor.position.set(0.26, 0.54, 0.38 - 0.06 * prepT);
      fielder.rig.leftHandAnchor.rotation.set(0, -0.1, 0);
      fielder.rig.rightHandAnchor.position.set(
        -0.34,
        0.44 + 0.02 * prepT,
        0.14 - 0.02 * prepT
      );
    } else if (playTime >= jabStart && playTime < tagEnd) {
      const dtTag = playTime - jabStart;
      let punch = 0;
      if (dtTag < jabDur) {
        const p = dtTag / Math.max(0.001, jabDur);
        punch = 1 - (1 - p) * (1 - p);
      } else if (dtTag < jabDur + holdDur) {
        punch = 1;
      } else {
        const r = (dtTag - jabDur - holdDur) / Math.max(0.001, retractDur);
        punch = 1 - smoothstep01(r);
      }
      fielder.rig.root.position.set(stepPos[0], stepPos[1], stepPos[2]);
      if (fielder.rig.pose !== "idle") setPawnPose(fielder.rig, "idle");
      fielder.rig.root.rotation.y = tagYaw;
      fielder.rig.leftHandAnchor.position.set(
        0.26 - 0.18 * punch,
        0.54 - 0.12 * punch,
        0.32 + 0.24 * punch
      );
      fielder.rig.leftHandAnchor.rotation.set(0, -0.1, 0);
      fielder.rig.rightHandAnchor.position.set(
        -0.34 - 0.04 * punch,
        0.46 + 0.06 * punch,
        0.12 - 0.2 * punch
      );
      fielder.rig.bodyPivot.rotation.x = 0.15 * punch;
      fielder.rig.torsoGroup.rotation.y = -0.26 * punch;
    } else if (playTime >= tagEnd) {
      const hasLaterMove = Boolean(
        compiled.movesByActor
          .get(fielder.id)
          ?.some((m) => m.ev.start >= tg.at && playTime >= m.ev.start)
      );
      if (!hasLaterMove) {
        fielder.rig.root.position.set(stepPos[0], stepPos[1], stepPos[2]);
        fielder.rig.root.rotation.y = tagYaw;
        if (fielder.rig.pose !== "idle") setPawnPose(fielder.rig, "idle");
        fielder.rig.bodyPivot.rotation.set(0, 0, 0);
        fielder.rig.torsoGroup.rotation.set(0, 0, 0);
        fielder.rig.leftHandAnchor.position.set(0.26, 0.54, 0.32);
        fielder.rig.leftHandAnchor.rotation.set(0, -0.1, 0);
        fielder.rig.rightHandAnchor.position.set(-0.34, 0.46, 0.12);
      }
    }
  }
}
