import type * as THREE from "three";
import type { HighlightStep } from "../../slideChoreography";
import type { BallFlightSample } from "./types";

export function applyHighlightSequenceSample(
  sample: BallFlightSample,
  hlSeq: readonly HighlightStep[],
  seqIdx: number,
  subU: number
): void {
  const hlStep = hlSeq[seqIdx];
  if (!hlStep) return;

  sample.highlightSeqIndex = seqIdx;
  sample.highlightSubU = subU;
  sample.highlightKind = hlStep.kind;
  sample.highlightTarget = hlStep.to;
  sample.highlightBounceTarget = hlStep.bounceTo;
  sample.highlightPickupId = hlStep.pickupActorId;
  sample.highlightWatchIds = hlStep.watchActorIds;
  sample.highlightHitsAfter = hlStep.hitsAfter;
  sample.highlightRunsAfter = hlStep.runsAfter;
  sample.highlightPrevHits = seqIdx > 0 ? hlSeq[seqIdx - 1].hitsAfter : 0;
  sample.highlightPrevRuns = seqIdx > 0 ? hlSeq[seqIdx - 1].runsAfter : 0;
}

export function stepHighlightSequenceBall(
  flyingBall: THREE.Group,
  pitchCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3 | null,
  hlStep: HighlightStep,
  subU: number
): void {
  // 2-step highlight sequence (single + grand slam): snappy pitch 0.06..0.105 -> batted ball flight
  if (subU >= 0.06 && subU < 0.105) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((subU - 0.06) / 0.045));
  } else if (hlStep.kind === "single") {
    if (subU >= 0.105 && subU < 0.26) {
      const ft = (subU - 0.105) / 0.155;
      const p0 = pitchCurve.v2;
      const p2 = hlStep.to;
      const midX = (p0.x + p2[0]) * 0.5;
      const midY = Math.max(p0.y, p2[1]) + hlStep.apexHeight;
      const midZ = (p0.z + p2[2]) * 0.5;
      const inv = 1 - ft;
      flyingBall.visible = true;
      flyingBall.position.set(
        inv * inv * p0.x + 2 * inv * ft * midX + ft * ft * p2[0],
        inv * inv * p0.y + 2 * inv * ft * midY + ft * ft * p2[1],
        inv * inv * p0.z + 2 * inv * ft * midZ + ft * ft * p2[2]
      );
    } else if (hlStep.bounceTo && subU >= 0.26 && subU < 0.42) {
      const bt = (subU - 0.26) / 0.16;
      const p0 = hlStep.to;
      const p2 = hlStep.bounceTo;
      const bounceY = Math.sin(bt * Math.PI) * 0.28 * (1 - bt * 0.6);
      flyingBall.visible = true;
      flyingBall.position.set(
        p0[0] + (p2[0] - p0[0]) * bt,
        p0[1] * (1 - bt) + p2[1] * bt + bounceY,
        p0[2] + (p2[2] - p0[2]) * bt
      );
    } else if (subU >= 0.54 && subU < 0.68) {
      // Outfielder (CF) throws the ball directly into 2B's glove
      const rt = (subU - 0.54) / 0.14;
      flyingBall.visible = true;
      if (relayCurve) {
        flyingBall.position.copy(relayCurve.getPoint(rt));
      }
    } else {
      flyingBall.visible = false;
    }
  } else {
    // Home run arc 0.105..0.34 soaring fast over the outfield fence
    if (subU >= 0.105 && subU < 0.34) {
      const ft = (subU - 0.105) / 0.235;
      const p0 = pitchCurve.v2;
      const p2 = hlStep.to;
      const midX = (p0.x + p2[0]) * 0.5;
      const midY = Math.max(p0.y, p2[1]) + hlStep.apexHeight;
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
}
