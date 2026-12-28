import * as THREE from "three";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type {
  BallBounceSegment,
  BallRollSegment,
  Vec3,
} from "@/data/glossary/sceneSchema";
import { resolveSpot } from "./resolveTimelineScene";
import { getBallOwnerAt } from "./timelineCompiler";
import {
  findActorById,
  sampleQuadraticBezier,
  type CompiledPlayTimeline,
} from "./timelineTypes";

export interface BallFlightVisualRefs {
  airBall: THREE.Group;
  ballShadow: THREE.Mesh;
  throwReleasePos: Map<number, Vec3>;
  tmpA: THREE.Vector3;
  tmpB: THREE.Vector3;
  tmpPos: THREE.Vector3;
}

/** Updates actor hand/glove ball visibility and renders airborne, bouncing, rolling, or resting baseballs. */
export function updateBallFlight(
  compiled: CompiledPlayTimeline,
  actors: ActiveActorHandle[],
  playTime: number,
  refs: BallFlightVisualRefs
): void {
  const { airBall, ballShadow, throwReleasePos, tmpA, tmpB, tmpPos } = refs;

  // 1. Update actor handBall / gloveBall visibility from deterministic ownership
  const owner = getBallOwnerAt(compiled.ownerTimeline, playTime);
  for (const a of actors) {
    if (a.id === owner.holderId) {
      a.gloveBall.visible = owner.inGlove;
      a.handBall.visible = !owner.inGlove;
    } else {
      a.gloveBall.visible = false;
      a.handBall.visible = false;
    }
  }

  // 2. Check active airborne flights, multi-hop bounces, friction ground rolls & dirt resting
  let inAir = false;
  let isRollingOrResting = false;
  let rollSpeedRatio = 0;
  let fromVec: Vec3 = [0, 0.9, -4.2];
  let toVec: Vec3 = [0, 0.55, 0.8];
  let apex = 0.14;
  let t = 0;
  const ballPosOut = tmpPos;

  const evalBounceRollChain = (
    startSpot: Vec3,
    startTime: number,
    bounces: BallBounceSegment[] | undefined,
    roll: BallRollSegment | undefined
  ): boolean => {
    let cursorSpot = startSpot;
    let cursorTime = startTime;

    if (bounces && bounces.length > 0) {
      for (const b of bounces) {
        const endSpot = resolveSpot(b.to);
        const segEnd = cursorTime + b.duration;
        if (playTime >= cursorTime && playTime < segEnd) {
          inAir = true;
          fromVec = cursorSpot;
          toVec = endSpot;
          apex = b.apex;
          t = (playTime - cursorTime) / Math.max(0.001, b.duration);
          sampleQuadraticBezier(fromVec, toVec, apex, t, ballPosOut);
          return true;
        }
        cursorSpot = endSpot;
        cursorTime = segEnd;
      }
    }

    if (roll) {
      const endSpot = resolveSpot(roll.to);
      const rollEnd = cursorTime + roll.duration;
      if (playTime >= cursorTime && playTime < rollEnd) {
        isRollingOrResting = true;
        const rawT = (playTime - cursorTime) / Math.max(0.001, roll.duration);
        // Realistic friction deceleration: fast entry, smooth exponential slowdown to stop on dirt
        const easedRoll = 1 - Math.pow(1 - rawT, 2.2);
        rollSpeedRatio = Math.pow(1 - rawT, 1.2);
        fromVec = cursorSpot;
        toVec = endSpot;
        t = easedRoll;
        ballPosOut.set(
          cursorSpot[0] + (endSpot[0] - cursorSpot[0]) * easedRoll,
          0.055,
          cursorSpot[2] + (endSpot[2] - cursorSpot[2]) * easedRoll
        );
        return true;
      }
      cursorSpot = endSpot;
      cursorTime = rollEnd;
    }

    // If no actor owns the ball yet after bounces/roll complete, rest visibly on the dirt until scooped
    if (
      (bounces?.length || roll) &&
      playTime >= cursorTime &&
      owner.holderId === null
    ) {
      isRollingOrResting = true;
      rollSpeedRatio = 0;
      ballPosOut.set(cursorSpot[0], 0.055, cursorSpot[2]);
      return true;
    }

    return false;
  };

  for (const p of compiled.pitchEvents) {
    const pitchEnd = p.at + p.duration;
    const pitchTo = p.to ?? [0, 0.55, 0.78];
    if (playTime >= p.at && playTime < pitchEnd) {
      inAir = true;
      t = (playTime - p.at) / Math.max(0.001, p.duration);
      const pitcher = findActorById(actors, "def-P");
      if (p.from) {
        fromVec = p.from;
      } else if (pitcher) {
        pitcher.rig.root.updateMatrixWorld(true);
        pitcher.handBall.getWorldPosition(tmpA);
        fromVec = [tmpA.x, tmpA.y, tmpA.z];
      } else {
        fromVec = [0, 0.92, -4.25];
      }
      toVec = pitchTo;
      apex = p.apex ?? 0.1;
      sampleQuadraticBezier(fromVec, toVec, apex, t, ballPosOut);
      break;
    }
    if (
      (p.bounces?.length || p.roll) &&
      playTime >= pitchEnd &&
      evalBounceRollChain(pitchTo, pitchEnd, p.bounces, p.roll)
    ) {
      break;
    }
  }

  if (!inAir && !isRollingOrResting) {
    for (const h of compiled.hitEvents) {
      const flyEnd = h.at + h.duration;
      const hitTo = resolveSpot(h.to);
      if (playTime >= h.at && playTime < flyEnd) {
        inAir = true;
        t = (playTime - h.at) / Math.max(0.001, h.duration);
        fromVec = h.from ?? [0, 0.72, 0];
        toVec = hitTo;
        apex = h.apex;
        sampleQuadraticBezier(fromVec, toVec, apex, t, ballPosOut);
        break;
      }
      if (h.bounces?.length || h.roll) {
        if (
          playTime >= flyEnd &&
          evalBounceRollChain(hitTo, flyEnd, h.bounces, h.roll)
        ) {
          break;
        }
      } else if (h.bounceTo) {
        const bounceDur = h.bounceDuration ?? 0.56;
        const bounceEnd = flyEnd + bounceDur;
        if (playTime >= flyEnd && playTime < bounceEnd) {
          inAir = true;
          t = (playTime - flyEnd) / Math.max(0.001, bounceDur);
          fromVec = hitTo;
          toVec = resolveSpot(h.bounceTo);
          apex = h.bounceApex ?? 0.45;
          sampleQuadraticBezier(fromVec, toVec, apex, t, ballPosOut);
          break;
        }
      }
    }
  }

  if (!inAir && !isRollingOrResting) {
    for (let ti = 0; ti < compiled.throwEvents.length; ti++) {
      const th = compiled.throwEvents[ti];
      if (playTime >= th.at && playTime < th.at + th.duration) {
        inAir = true;
        t = (playTime - th.at) / Math.max(0.001, th.duration);
        const sender = findActorById(actors, th.from);
        const receiver =
          typeof th.to === "string" ? findActorById(actors, th.to) : undefined;
        const cachedFrom = throwReleasePos.get(ti);
        if (cachedFrom) {
          fromVec = cachedFrom;
        } else if (sender) {
          sender.rig.root.updateMatrixWorld(true);
          sender.handBall.getWorldPosition(tmpA);
          fromVec = [tmpA.x, Math.max(0.68, tmpA.y), tmpA.z];
          throwReleasePos.set(ti, fromVec);
        }
        if (receiver) {
          receiver.rig.root.updateMatrixWorld(true);
          receiver.gloveBall.getWorldPosition(tmpB);
          toVec = [tmpB.x, Math.max(0.55, tmpB.y), tmpB.z];
        } else {
          toVec = th.to as Vec3;
        }
        apex = th.apex ?? 0.16;
        sampleQuadraticBezier(fromVec, toVec, apex, t, ballPosOut);
        break;
      }
    }
  }

  if (inAir) {
    airBall.visible = true;
    airBall.position.copy(ballPosOut);
    airBall.rotation.x += 0.35;

    ballShadow.visible = true;
    ballShadow.position.set(ballPosOut.x, 0.025, ballPosOut.z);
    const heightScale = Math.max(0.45, 1 - ballPosOut.y * 0.12);
    ballShadow.scale.set(heightScale, heightScale, 1);
  } else if (isRollingOrResting) {
    airBall.visible = true;
    airBall.position.copy(ballPosOut);
    airBall.rotation.x += 0.28 * rollSpeedRatio;
    airBall.rotation.z -= 0.1 * rollSpeedRatio;

    ballShadow.visible = true;
    ballShadow.position.set(ballPosOut.x, 0.025, ballPosOut.z);
    ballShadow.scale.set(0.95, 0.95, 1);
  } else {
    airBall.visible = false;
    ballShadow.visible = false;
  }
}
