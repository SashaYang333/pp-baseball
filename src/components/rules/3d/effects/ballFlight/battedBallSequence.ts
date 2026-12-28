import * as THREE from "three";
import type { BallArcPreset, BattedBallStep } from "../../slideChoreography";
import type { BallFlightSample, BallTrailContext } from "./types";

function stepMultiBounceY(bt: number, apex: number): number {
  let by = 0.055;
  if (bt < 0.44) {
    by += Math.sin((bt / 0.44) * Math.PI) * apex;
  } else if (bt < 0.74) {
    by += Math.sin(((bt - 0.44) / 0.3) * Math.PI) * (apex * 0.38);
  } else if (bt < 0.92) {
    by += Math.sin(((bt - 0.74) / 0.18) * Math.PI) * (apex * 0.12);
  }
  return by;
}

export function applyBattedBallSequenceSample(
  sample: BallFlightSample,
  battedSeq: readonly BattedBallStep[],
  seqIdx: number,
  subU: number,
  stepDuration: number
): void {
  const battedStep = battedSeq[seqIdx];
  if (!battedStep) return;

  const flyEnd = battedStep.flyEndU ?? 0.54;
  sample.battedBallSeqIndex = seqIdx;
  sample.battedBallSubU = subU;
  sample.battedBallFlyEndU = flyEnd;
  sample.battedBallBounceEndU = battedStep.bounceTo
    ? (battedStep.bounceEndU ?? Math.min(0.86, flyEnd + 0.27))
    : flyEnd;
  sample.battedBallTarget = battedStep.bounceTo ?? battedStep.to;
  sample.battedBallPickupId = battedStep.pickupActorId;
  sample.battedBallCatchInAir = battedStep.catchInAir;
  sample.battedBallJumpCatch = battedStep.jumpCatch;
  sample.battedBallBatterOut = battedStep.batterOut;
  sample.battedBallBackupMoves = battedStep.backupMoves;
  sample.battedBallRelayTo = battedStep.relayTo;
  sample.battedBallRelayReceiverId = battedStep.relayReceiverId;
  sample.battedBallRelayStartU = battedStep.relayStartU;
  sample.battedBallRelayEndU = battedStep.relayEndU;
  sample.battedBallApexHeight = battedStep.apexHeight;
  sample.battedBallStepDuration = stepDuration;
  sample.battedBallOutsAfter = battedStep.outsAfter;
  sample.battedBallPrevOuts = seqIdx > 0 ? battedSeq[seqIdx - 1].outsAfter : undefined;
  sample.battedBallOutU =
    battedStep.relayTo && battedStep.relayEndU !== undefined
      ? battedStep.relayEndU
      : battedStep.catchInAir
        ? flyEnd
        : undefined;
  sample.battedBallUmpireCall = battedStep.umpireCall;
}

export function stepBattedBallSequenceBall(
  flyingBall: THREE.Group,
  pitchCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3 | null,
  battedStep: BattedBallStep,
  seqIdx: number,
  subU: number,
  trail: BallTrailContext
): { shouldSpinBall: boolean } {
  let shouldSpinBall = true;
  const stepFlyEnd = battedStep.flyEndU ?? 0.54;
  const bounceEnd = battedStep.bounceTo
    ? (battedStep.bounceEndU ?? Math.min(0.86, stepFlyEnd + 0.27))
    : stepFlyEnd;
  const relayStart = battedStep.relayStartU ?? bounceEnd + 0.14;
  const relayEnd = battedStep.relayEndU ?? relayStart + 0.2;
  let recordTrail = false;

  if (subU >= 0.06 && subU < 0.18) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((subU - 0.06) / 0.12));
    trail.clear();
  } else if (subU >= 0.18 && subU < stepFlyEnd) {
    const ft = (subU - 0.18) / Math.max(0.01, stepFlyEnd - 0.18);
    const p0 = pitchCurve.v2;
    const p2 = battedStep.to;
    const midX = (p0.x + p2[0]) * 0.5;
    const midY =
      battedStep.apexHeight <= 0
        ? (p0.y + p2[1]) * 0.5 + battedStep.apexHeight
        : Math.max(p0.y, p2[1]) + battedStep.apexHeight;
    const midZ = (p0.z + p2[2]) * 0.5;
    const inv = 1 - ft;
    flyingBall.visible = true;
    flyingBall.position.set(
      inv * inv * p0.x + 2 * inv * ft * midX + ft * ft * p2[0],
      inv * inv * p0.y + 2 * inv * ft * midY + ft * ft * p2[1],
      inv * inv * p0.z + 2 * inv * ft * midZ + ft * ft * p2[2]
    );
    recordTrail = true;
  } else if (battedStep.bounceTo && subU >= stepFlyEnd && subU < bounceEnd) {
    const bt = (subU - stepFlyEnd) / Math.max(0.01, bounceEnd - stepFlyEnd);
    const ease = 1 - Math.pow(1 - bt, 1.45);
    const p0 = battedStep.to;
    const p2 = battedStep.bounceTo;
    const bounceCount = battedStep.bounces ?? 1;
    const hopIdx = Math.min(bounceCount - 1, Math.floor(bt * bounceCount));
    const hopT = bt * bounceCount - hopIdx;
    const hopAmp = (battedStep.bounceApex ?? 0.22) * Math.pow(0.48, hopIdx);
    const by = p0[1] * (1 - bt) + p2[1] * bt + Math.sin(hopT * Math.PI) * hopAmp;
    flyingBall.visible = true;
    flyingBall.position.set(
      p0[0] + (p2[0] - p0[0]) * ease,
      by,
      p0[2] + (p2[2] - p0[2]) * ease
    );
    recordTrail = true;
  } else if (battedStep.relayTo && subU >= relayStart && subU < relayEnd) {
    const rt = (subU - relayStart) / Math.max(0.01, relayEnd - relayStart);
    if (relayCurve) {
      flyingBall.visible = true;
      flyingBall.position.copy(relayCurve.getPoint(rt));
    } else {
      const from = battedStep.bounceTo ?? battedStep.to;
      const to = battedStep.relayTo;
      const p0y = Math.max(from[1], 0.84);
      const arcY = Math.sin(rt * Math.PI) * 0.28;
      flyingBall.visible = true;
      flyingBall.position.set(
        from[0] + (to[0] - from[0]) * rt,
        p0y * (1 - rt) + to[1] * rt + arcY,
        from[2] + (to[2] - from[2]) * rt
      );
    }
  } else if (!battedStep.catchInAir && !battedStep.relayTo && subU >= bounceEnd) {
    const restPos = battedStep.bounceTo ?? battedStep.to;
    flyingBall.visible = true;
    flyingBall.position.set(restPos[0], restPos[1], restPos[2]);
    shouldSpinBall = false;
  } else {
    flyingBall.visible = false;
    if (subU < 0.06) trail.clear();
  }

  if (seqIdx !== trail.lastSeqIdx) {
    trail.lastSeqIdx = seqIdx;
    trail.clear();
  }

  if (subU >= 0.18) {
    if (
      recordTrail &&
      (trail.history.length === 0 ||
        flyingBall.position.distanceTo(trail.history[trail.history.length - 1]) >= 0.34)
    ) {
      trail.history.push(flyingBall.position.clone());
      if (trail.history.length > trail.maxCount) {
        trail.history.shift();
      }
    }
    const trailHex = battedStep.trailColor ?? "#FACC15";
    for (let i = 0; i < trail.maxCount; i++) {
      const m = trail.meshes[i];
      const pt = trail.history[i];
      if (pt) {
        const age = (i + 1) / trail.history.length;
        m.visible = true;
        m.position.copy(pt);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(trailHex);
        mat.opacity = 0.2 + 0.55 * age;
        m.scale.setScalar(0.55 + 0.45 * age);
      } else {
        m.visible = false;
      }
    }
  }

  return { shouldSpinBall };
}

export function stepHitBounceRelayBall(
  flyingBall: THREE.Group,
  activeArc: BallArcPreset,
  pitchCurve: THREE.QuadraticBezierCurve3,
  mainCurve: THREE.QuadraticBezierCurve3,
  bounceCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3 | null,
  relay2Curve: THREE.QuadraticBezierCurve3 | null,
  u: number,
  cycleDuration: number,
  pitchStartU: number,
  pitchSpanU: number,
  hitU: number,
  hitEndU: number,
  bounceEndU: number,
  pickupEndU: number,
  relayEndU: number,
  relay2PickupU: number | undefined,
  relay2EndU: number | undefined
): { shouldSpinBall: boolean } {
  let shouldSpinBall = true;

  if (relayCurve) {
    if (u >= pitchStartU && u < hitU) {
      flyingBall.visible = true;
      flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
    } else if (u >= hitU && u < hitEndU) {
      flyingBall.visible = true;
      flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (hitEndU - hitU)));
    } else if (u >= hitEndU && u < bounceEndU) {
      flyingBall.visible = true;
      const bt = (u - hitEndU) / Math.max(0.01, bounceEndU - hitEndU);
      if (activeArc.multiBounce) {
        const ease = 1 - Math.pow(1 - bt, 1.55);
        flyingBall.position.set(
          bounceCurve.v0.x + (bounceCurve.v2.x - bounceCurve.v0.x) * ease,
          stepMultiBounceY(bt, activeArc.bounceApex ?? 0.58),
          bounceCurve.v0.z + (bounceCurve.v2.z - bounceCurve.v0.z) * ease
        );
      } else {
        flyingBall.position.copy(bounceCurve.getPoint(bt));
      }
    } else if (u >= bounceEndU && u < pickupEndU) {
      const pickupSpanSec = (pickupEndU - bounceEndU) * cycleDuration;
      const ballRestEndU =
        pickupSpanSec > 0.55 ? pickupEndU - 0.56 / cycleDuration : bounceEndU;
      if (u < ballRestEndU) {
        shouldSpinBall = false;
        flyingBall.visible = true;
        flyingBall.position.copy(bounceCurve.v2);
      } else {
        flyingBall.visible = false;
      }
    } else if (u >= pickupEndU && u < relayEndU) {
      flyingBall.visible = true;
      flyingBall.position.copy(
        relayCurve.getPoint((u - pickupEndU) / Math.max(0.01, relayEndU - pickupEndU))
      );
    } else if (
      relay2Curve &&
      relay2PickupU !== undefined &&
      relay2EndU !== undefined &&
      u >= relay2PickupU &&
      u < relay2EndU
    ) {
      flyingBall.visible = true;
      flyingBall.position.copy(
        relay2Curve.getPoint((u - relay2PickupU) / Math.max(0.01, relay2EndU - relay2PickupU))
      );
    } else {
      flyingBall.visible = false;
    }
    return { shouldSpinBall };
  }

  if (activeArc.kind === "foul") {
    if (u >= pitchStartU && u < hitU) {
      flyingBall.visible = true;
      flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
    } else if (u >= hitU && u < hitEndU) {
      flyingBall.visible = true;
      flyingBall.position.copy(mainCurve.getPoint((u - hitU) / Math.max(0.01, hitEndU - hitU)));
    } else if (u >= hitEndU && u < bounceEndU) {
      flyingBall.visible = true;
      const bt = (u - hitEndU) / Math.max(0.01, bounceEndU - hitEndU);
      const ease = 1 - (1 - bt) * (1 - bt);
      let by = 0.045;
      if (bt < 0.35) by += Math.sin((bt / 0.35) * Math.PI) * 0.42;
      else if (bt < 0.62) by += Math.sin(((bt - 0.35) / 0.27) * Math.PI) * 0.16;
      else if (bt < 0.8) by += Math.sin(((bt - 0.62) / 0.18) * Math.PI) * 0.05;
      flyingBall.position.set(
        bounceCurve.v0.x + (bounceCurve.v2.x - bounceCurve.v0.x) * ease,
        by,
        bounceCurve.v0.z + (bounceCurve.v2.z - bounceCurve.v0.z) * ease
      );
    } else if (u >= bounceEndU) {
      shouldSpinBall = false;
      flyingBall.visible = true;
      flyingBall.position.set(bounceCurve.v2.x, 0.045, bounceCurve.v2.z);
    } else {
      flyingBall.visible = false;
    }
    return { shouldSpinBall };
  }

  if (u >= pitchStartU && u < hitU) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
  } else if (u >= hitU && u < hitEndU) {
    flyingBall.visible = true;
    flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (hitEndU - hitU)));
  } else if (u >= hitEndU && u < bounceEndU) {
    flyingBall.visible = true;
    const bt = (u - hitEndU) / Math.max(0.01, bounceEndU - hitEndU);
    if (activeArc.multiBounce) {
      const ease = 1 - Math.pow(1 - bt, 1.55);
      flyingBall.position.set(
        bounceCurve.v0.x + (bounceCurve.v2.x - bounceCurve.v0.x) * ease,
        stepMultiBounceY(bt, activeArc.bounceApex ?? 0.58),
        bounceCurve.v0.z + (bounceCurve.v2.z - bounceCurve.v0.z) * ease
      );
    } else {
      flyingBall.position.copy(bounceCurve.getPoint(bt));
    }
  } else if (u >= bounceEndU && u < pickupEndU) {
    shouldSpinBall = false;
    flyingBall.visible = true;
    flyingBall.position.copy(bounceCurve.v2);
  } else {
    flyingBall.visible = false;
  }

  return { shouldSpinBall };
}
