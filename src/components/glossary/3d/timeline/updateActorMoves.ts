import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import {
  RULE_ANIM_DEFAULTS,
  lerpAngle,
  smoothstep01,
} from "@/components/rules/3d/actorMotionPresets";
import {
  applyBatterSwingPose,
  applyRunnerSlidePose,
  setRunnerIdlePose,
  updateDroppedBatToss,
} from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle, SceneController } from "@/components/rules/3d/canvas/types";
import { resolveSpot, yawBetween } from "./resolveTimelineScene";
import {
  applyEasing,
  sampleArcLengthPolyline,
  type CompiledPlayTimeline,
} from "./timelineTypes";

/** Raised-ball MLB rundown chase posture: fielder sprints showing the ball clearly in throwing hand. */
function applyChaseBallCarryPose(actor: ActiveActorHandle): void {
  actor.rig.rightHandAnchor.position.set(-0.36, 0.7, 0.24);
  actor.rig.leftHandAnchor.position.set(0.36, 0.42, 0.2);
}

/** Evaluates an actor's position, rotation, and pose along its compiled move tracks at `playTime`. */
export function updateActorMoves(
  compiled: CompiledPlayTimeline,
  actor: ActiveActorHandle,
  idx: number,
  playTime: number,
  globalElapsed: number,
  ctrl: SceneController
): void {
  const moves = compiled.movesByActor.get(actor.id);
  actor.rig.root.visible = true;

  if (!moves || moves.length === 0) {
    // Static default pose
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    if (actor.rig.role === "batter") {
      applyBatterSwingPose(actor.rig, 0);
    } else if (actor.rig.role === "catcher") {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    } else if (actor.rig.role === "runner") {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.bodyPivot.rotation.x = 0.12;
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.bodyPivot.rotation.set(0, 0, 0);
      actor.rig.torsoGroup.rotation.set(0, 0, 0);
    }
    return;
  }

  // Check dropped bat if any move drops bat
  for (const m of moves) {
    if (m.ev.dropBatOnStart && ctrl.actorDroppedBat) {
      const startU = m.ev.start / Math.max(0.01, compiled.duration);
      const u = playTime / Math.max(0.01, compiled.duration);
      updateDroppedBatToss(ctrl.actorDroppedBat, u, startU, 0.96);
    }
  }

  // Before first move
  if (playTime < moves[0].ev.start) {
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    if (actor.rig.role === "batter") {
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      applyBatterSwingPose(actor.rig, 0);
    } else if (actor.rig.role === "catcher") {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    } else if (actor.rig.role === "runner") {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.bodyPivot.rotation.set(0.12, 0, 0);
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.bodyPivot.rotation.set(0, 0, 0);
      actor.rig.torsoGroup.rotation.set(0, 0, 0);
    }
    return;
  }

  // Find active or most-recently-completed move
  let activeIdx = 0;
  for (let i = 0; i < moves.length; i++) {
    if (playTime >= moves[i].ev.start) {
      activeIdx = i;
    }
  }
  const cur = moves[activeIdx];
  const { ev, waypoints } = cur;
  const cadence =
    ev.speed === "jog"
      ? RULE_ANIM_DEFAULTS.RUN_CADENCE.JOG
      : RULE_ANIM_DEFAULTS.RUN_CADENCE.SPRINT;

  if (ev.dropBatOnStart && actor.rig.batGroup) {
    actor.rig.batGroup.visible = false;
  }

  if (playTime < ev.end) {
    const rawT = (playTime - ev.start) / Math.max(0.001, ev.end - ev.start);

    if (ev.leadOff) {
      const steps = Math.max(1, ev.leadOff.steps);
      const stepFloat = rawT * steps;
      const stepIdx = Math.min(steps - 1, Math.floor(stepFloat));
      const stepLocal = stepFloat - stepIdx;
      const stepEase = smoothstep01(stepLocal);
      const progress = (stepIdx + stepEase) / steps;
      const sample = sampleArcLengthPolyline(waypoints, progress);
      actor.rig.root.position.set(sample.pos[0], sample.pos[1], sample.pos[2]);
      const facePos = cur.leadFace ?? resolveSpot("P");
      actor.rig.root.rotation.y = yawBetween(sample.pos, facePos);
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      const lift = Math.sin(stepLocal * Math.PI);
      actor.rig.bodyPivot.position.set(0, 0.03 + 0.032 * lift, 0);
      actor.rig.bodyPivot.rotation.set(0.14, 0, 0);
      return;
    }

    if (ev.slide) {
      const { style, startFrac, hold = 0, standUp = 0.45 } = ev.slide;
      const isPopUpSlide = style === "feet-first" && hold === 0;
      const moveDur = Math.max(0.001, ev.end - ev.start);
      const runDur = moveDur * startFrac;
      const slideStartTime = ev.start + runDur;

      let pathT = rawT;
      if (rawT >= startFrac) {
        const slideRaw = (rawT - startFrac) / Math.max(0.001, 1 - startFrac);
        const decelPow = isPopUpSlide ? 1.18 : 1.55;
        const slideDecel = 1 - Math.pow(1 - slideRaw, decelPow);
        pathT = startFrac + (1 - startFrac) * slideDecel;
      }
      const sample = sampleArcLengthPolyline(waypoints, pathT);
      actor.rig.root.position.set(sample.pos[0], sample.pos[1], sample.pos[2]);
      actor.rig.root.rotation.y = sample.yaw;

      if (playTime < slideStartTime) {
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        updatePawnAnimation(actor.rig, globalElapsed * cadence, idx * 0.35);
      } else {
        const slideFrac =
          (playTime - slideStartTime) / Math.max(0.001, ev.end - slideStartTime);
        if (isPopUpSlide) {
          const popStart = ev.end - Math.min(ev.end - slideStartTime, standUp * 0.55);
          const popEnd = ev.end + standUp * 0.55;
          if (playTime >= popStart) {
            const popT = smoothstep01(
              (playTime - popStart) / Math.max(0.001, popEnd - popStart)
            );
            applyRunnerSlidePose(actor.rig, "feet-first", 1 - popT, 0);
            actor.rig.bodyPivot.position.y += Math.sin(popT * Math.PI) * 0.05;
          } else {
            const dropIn = smoothstep01(slideFrac / 0.2);
            applyRunnerSlidePose(actor.rig, "feet-first", dropIn, 0);
          }
        } else {
          const dropIn = smoothstep01(slideFrac / 0.24);
          const leap =
            style === "head-first"
              ? Math.sin(Math.min(1, slideFrac / 0.45) * Math.PI)
              : 0;
          applyRunnerSlidePose(actor.rig, style, dropIn, leap);
        }
      }
      return;
    }

    // Standard uniform arc-length move
    const eased = applyEasing(rawT, ev.easing);
    const sample = sampleArcLengthPolyline(waypoints, eased);
    actor.rig.root.position.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    actor.rig.root.rotation.y = cur.face ? yawBetween(sample.pos, cur.face) : sample.yaw;
    if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
    updatePawnAnimation(actor.rig, globalElapsed * cadence, idx * 0.35);
    if (ev.carryBall) {
      applyChaseBallCarryPose(actor);
    }
    return;
  }

  // Move has finished (`playTime >= ev.end`)
  if (ev.hideAtEnd) {
    actor.rig.root.visible = false;
    return;
  }

  const endPos = waypoints[waypoints.length - 1];
  const prevWp = waypoints[Math.max(0, waypoints.length - 2)];
  const arrivalYaw = yawBetween(prevWp, endPos);
  const finalYaw = cur.faceEnd
    ? yawBetween(endPos, cur.faceEnd)
    : cur.leadFace
      ? yawBetween(endPos, cur.leadFace)
      : arrivalYaw;

  actor.rig.root.position.set(endPos[0], endPos[1], endPos[2]);

  // Handle post-arrival slide hold & stand-up
  if (ev.slide) {
    const { style, hold = 0, standUp = 0.45 } = ev.slide;
    const isPopUpSlide = style === "feet-first" && hold === 0;
    if (isPopUpSlide) {
      const moveDur = Math.max(0.001, ev.end - ev.start);
      const slideDur = moveDur * (1 - ev.slide.startFrac);
      const popStart = ev.end - Math.min(slideDur, standUp * 0.55);
      const popEnd = ev.end + standUp * 0.55;
      if (playTime < popEnd) {
        const popT = smoothstep01(
          (playTime - popStart) / Math.max(0.001, popEnd - popStart)
        );
        applyRunnerSlidePose(actor.rig, "feet-first", 1 - popT, 0);
        actor.rig.bodyPivot.position.y += Math.sin(popT * Math.PI) * 0.05;
        actor.rig.root.rotation.y = lerpAngle(arrivalYaw, finalYaw, popT);
        return;
      }
    } else {
      const holdEnd = ev.end + hold;
      const standEnd = holdEnd + standUp;
      if (playTime < holdEnd) {
        applyRunnerSlidePose(actor.rig, style, 1, 0);
        actor.rig.root.rotation.y = arrivalYaw;
        return;
      }
      if (playTime < standEnd) {
        const standT = smoothstep01((playTime - holdEnd) / Math.max(0.001, standUp));
        applyRunnerSlidePose(actor.rig, style, 1 - standT, 0);
        actor.rig.root.rotation.y = lerpAngle(arrivalYaw, finalYaw, standT);
        return;
      }
    }
    setRunnerIdlePose(actor.rig);
    actor.rig.root.rotation.y = finalYaw;
    return;
  }

  // Standard arrived idle stance
  if (actor.rig.role === "catcher") {
    actor.rig.pose = "idle";
    actor.rig.bodyPivot.position.set(0, 0.03, 0);
    actor.rig.bodyPivot.rotation.set(0, 0, 0);
    actor.rig.torsoGroup.scale.set(1, 1, 1);
    actor.rig.torsoGroup.rotation.set(0, 0, 0);
    actor.rig.headGroup.position.set(0, 0.837, 0);
    actor.rig.headGroup.rotation.set(0, 0, 0);
  } else if (actor.rig.role === "batter" && ev.dropBatOnStart) {
    setRunnerIdlePose(actor.rig);
  } else {
    if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
    actor.rig.bodyPivot.position.set(0, 0.03, 0);
    actor.rig.bodyPivot.rotation.set(ev.leadOff ? 0.14 : 0, 0, 0);
    actor.rig.torsoGroup.rotation.set(0, 0, 0);
  }
  actor.rig.root.rotation.y = finalYaw;
}
