import type * as THREE from "three";
import type { BallArcPreset, FlyOutStep } from "../../slideChoreography";
import type { BallFlightSample } from "./types";

export function applyFlyOutSequenceSample(
  sample: BallFlightSample,
  flySeq: readonly FlyOutStep[],
  seqIdx: number,
  subU: number
): void {
  const flyStep = flySeq[seqIdx];
  if (!flyStep) return;

  sample.ballTarget = flyStep.to;
  sample.flyOutSeqIndex = seqIdx;
  sample.flyOutSeqLen = flySeq.length;
  sample.flyOutSubU = subU;
  sample.flyOutTarget = flyStep.to;
  sample.flyOutCatcherId = flyStep.catcherId;
  sample.flyOutMoves = flyStep.fielderMoves;
  sample.flyOutUmpireCall = flyStep.umpireCall;
  sample.flyOutOutsAfter = flyStep.outsAfter;
  sample.flyOutPrevOuts = seqIdx > 0 ? flySeq[seqIdx - 1].outsAfter : 0;
  sample.flyOutExitAll = flyStep.exitAllToDugout;
}

export function stepFlyOutSequenceBall(
  flyingBall: THREE.Group,
  pitchCurve: THREE.QuadraticBezierCurve3,
  flyStep: FlyOutStep,
  subU: number
): void {
  if (subU >= 0.04 && subU < 0.12) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((subU - 0.04) / 0.08));
  } else if (subU >= 0.12 && subU < 0.52) {
    const ft = (subU - 0.12) / 0.4;
    const p0 = pitchCurve.v2;
    const p2 = flyStep.to;
    const midX = (p0.x + p2[0]) * 0.5;
    const midY = Math.max(p0.y, p2[1]) + flyStep.apexHeight;
    const midZ = (p0.z + p2[2]) * 0.5;
    const inv = 1 - ft;
    flyingBall.visible = true;
    flyingBall.position.set(
      inv * inv * p0.x + 2 * inv * ft * midX + ft * ft * p2[0],
      inv * inv * p0.y + 2 * inv * ft * midY + ft * ft * p2[1],
      inv * inv * p0.z + 2 * inv * ft * midZ + ft * ft * p2[2]
    );
  } else {
    flyingBall.visible = false;
  }
}

export function stepTagUpBall(
  flyingBall: THREE.Group,
  activeArc: BallArcPreset,
  pitchCurve: THREE.QuadraticBezierCurve3,
  mainCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3,
  u: number,
  pitchStartU: number,
  pitchSpanU: number,
  hitU: number,
  hitEndU: number,
  pickupEndU: number,
  relayEndU: number
): void {
  if (u >= pitchStartU && u < hitU) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
  } else if (u >= hitU && u < hitEndU) {
    const ft = (u - hitU) / Math.max(0.01, hitEndU - hitU);
    const horizT = 0.38 * ft + 0.62 * (1 - Math.pow(1 - ft, 1.65));
    const p0 = mainCurve.v0;
    const p2 = mainCurve.v2;
    flyingBall.visible = true;
    flyingBall.position.set(
      p0.x + (p2.x - p0.x) * horizT,
      p0.y + (p2.y - p0.y) * ft + 4 * ft * (1 - ft) * activeArc.apexHeight,
      p0.z + (p2.z - p0.z) * horizT
    );
  } else if (u >= pickupEndU && u < relayEndU) {
    const rt = (u - pickupEndU) / Math.max(0.01, relayEndU - pickupEndU);
    const r0 = relayCurve.v0;
    const r2 = relayCurve.v2;
    const hopTime = 0.7;
    const hopFrac = 0.74;
    const bx = r0.x + (r2.x - r0.x) * hopFrac;
    const by = 0.06;
    const bz = r0.z + (r2.z - r0.z) * hopFrac;
    flyingBall.visible = true;
    if (rt < hopTime) {
      const lt = rt / hopTime;
      const ls = 0.55 * lt + 0.45 * (1 - Math.pow(1 - lt, 1.35));
      flyingBall.position.set(
        r0.x + (bx - r0.x) * ls,
        r0.y + (by - r0.y) * lt + 4 * lt * (1 - lt) * 0.85,
        r0.z + (bz - r0.z) * ls
      );
    } else {
      const ht = (rt - hopTime) / (1 - hopTime);
      flyingBall.position.set(
        bx + (r2.x - bx) * ht,
        by + (r2.y - by) * ht + Math.sin(ht * Math.PI) * 0.22,
        bz + (r2.z - bz) * ht
      );
    }
  } else {
    flyingBall.visible = false;
  }
}
