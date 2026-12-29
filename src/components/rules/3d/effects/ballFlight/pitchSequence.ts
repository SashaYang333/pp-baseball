import type * as THREE from "three";
import type { PitchTypeId } from "@/lib/games/types";
import type { BallArcPreset, PitchSequenceStep } from "../../slideChoreography";
import type { BallFlightSample } from "./types";

export function applyPitchSequenceSample(
  sample: BallFlightSample,
  seq: readonly PitchSequenceStep[],
  seqIdx: number,
  subU: number,
  cycleDuration: number
): void {
  const seqStep = seq[seqIdx];
  if (!seqStep) return;

  sample.batterSwingMiss = Boolean(seqStep.swingMiss);
  sample.pitchSeqIndex = seqIdx;
  sample.pitchSeqSubU = subU;
  sample.pitchSeqStepDuration = cycleDuration / seq.length;
  sample.pitchSeqTargetOffsetX = seqStep.targetOffsetX;
  sample.pitchSeqTargetOffsetY = seqStep.targetOffsetY ?? 0;
  sample.pitchSeqIsStrike = seqStep.isStrike;
  sample.pitchSeqCall = seqStep.umpireCall;
  sample.pitchSeqStrikeoutCall = seqStep.strikeoutCall;
  sample.pitchSeqFollowUpCall = seqStep.followUpCall;
  sample.pitchSeqBalls = seqStep.balls;
  sample.pitchSeqStrikes = seqStep.strikes;
  sample.pitchSeqOutsAfter = seqStep.outsAfter;
  sample.pitchSeqPrevBalls = seqIdx > 0 ? seq[seqIdx - 1].balls : 0;
  sample.pitchSeqPrevStrikes = seqIdx > 0 ? seq[seqIdx - 1].strikes : 0;
  sample.pitchSeqPrevOuts = seqIdx > 0 ? (seq[seqIdx - 1].outsAfter ?? 0) : 0;
  sample.pitchSeqUmpirePose = seqStep.umpirePose;
  sample.pitchSeqHitBatter = seqStep.hitBatter;
  sample.pitchSeqCapTip = seqStep.pitcherCapTip;
  sample.pitchSeqPitchStartU = seqStep.pitchStartU;
  sample.pitchSeqPitchEndU = seqStep.pitchEndU;
}

export function stepPitchSequenceBall(
  flyingBall: THREE.Group,
  mainCurve: THREE.QuadraticBezierCurve3,
  seqStep: PitchSequenceStep | undefined,
  subU: number
): void {
  const seqPitchStart = seqStep?.pitchStartU ?? 0.24;
  const seqPitchEnd = seqStep?.pitchEndU ?? 0.72;

  if (seqStep?.hitBatter) {
    const hitPointX = -0.64;
    const hitPointY = 0.56;
    const hitPointZ = 0.04;
    if (subU >= seqPitchStart && subU < seqPitchEnd) {
      const t = (subU - seqPitchStart) / Math.max(0.01, seqPitchEnd - seqPitchStart);
      flyingBall.visible = true;
      flyingBall.position.set(
        mainCurve.v0.x + (hitPointX - mainCurve.v0.x) * t,
        mainCurve.v0.y + (hitPointY - mainCurve.v0.y) * t + Math.sin(t * Math.PI) * 0.04,
        mainCurve.v0.z + (hitPointZ - mainCurve.v0.z) * t
      );
    } else if (subU >= seqPitchEnd && subU < seqPitchEnd + 0.09) {
      const dtHit = (subU - seqPitchEnd) / 0.09;
      flyingBall.visible = true;
      flyingBall.position.set(
        hitPointX + (-0.36 - hitPointX) * dtHit,
        hitPointY * (1 - dtHit) + 0.045 * dtHit + Math.sin(dtHit * Math.PI) * 0.14,
        hitPointZ + (0.28 - hitPointZ) * dtHit
      );
    } else {
      flyingBall.visible = false;
    }
  } else if (subU >= seqPitchStart && subU < seqPitchEnd) {
    const t = (subU - seqPitchStart) / Math.max(0.01, seqPitchEnd - seqPitchStart);
    flyingBall.visible = true;
    flyingBall.position.copy(mainCurve.getPoint(t));
    const bx = seqStep?.curveBreakX ?? 0;
    const by = seqStep?.curveBreakY ?? 0;
    const breakArc = Math.sin(t * Math.PI) * Math.max(0, 1 - t / 0.85);
    flyingBall.position.x += bx * breakArc;
    flyingBall.position.y += by * breakArc;
  } else {
    flyingBall.visible = false;
  }
}

export function stepCaughtStealingBall(
  flyingBall: THREE.Group,
  pitchCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3,
  u: number,
  pitchStartU: number,
  pitchSpanU: number,
  hitU: number,
  pickupEndU: number,
  relayEndU: number
): void {
  if (u >= pitchStartU && u < hitU) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
  } else if (u >= pickupEndU && u < relayEndU) {
    flyingBall.visible = true;
    flyingBall.position.copy(
      relayCurve.getPoint((u - pickupEndU) / Math.max(0.01, relayEndU - pickupEndU))
    );
  } else {
    flyingBall.visible = false;
  }
}

export function stepSimplePitchHitBall(
  flyingBall: THREE.Group,
  activeArc: BallArcPreset,
  pitchCurve: THREE.QuadraticBezierCurve3,
  mainCurve: THREE.QuadraticBezierCurve3,
  relayCurve: THREE.QuadraticBezierCurve3 | null,
  u: number,
  cycleDuration: number,
  pitchStartU: number,
  pitchSpanU: number,
  hitU: number,
  hitEndU: number,
  pickupEndU: number,
  relayEndU: number
): { shouldSpinBall: boolean } {
  let shouldSpinBall = true;
  if (activeArc.kind === "hit" && relayCurve) {
    if (u >= pitchStartU && u < hitU) {
      flyingBall.visible = true;
      flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
    } else if (u >= hitU && u < hitEndU) {
      flyingBall.visible = true;
      flyingBall.position.copy(mainCurve.getPoint((u - hitU) / Math.max(0.01, hitEndU - hitU)));
    } else if (u >= pickupEndU && u < relayEndU) {
      flyingBall.visible = true;
      flyingBall.position.copy(
        relayCurve.getPoint((u - pickupEndU) / Math.max(0.01, relayEndU - pickupEndU))
      );
    } else {
      flyingBall.visible = false;
    }
    return { shouldSpinBall };
  }

  const flyEnd = activeArc.cycleDuration
    ? Math.min(0.86, hitU + activeArc.duration / cycleDuration)
    : 0.84;
  if (u >= pitchStartU && u < hitU) {
    flyingBall.visible = true;
    flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
  } else if (u >= hitU && u <= flyEnd) {
    flyingBall.visible = true;
    flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (flyEnd - hitU)));
  } else if (activeArc.kind === "hit" && u > flyEnd) {
    const postT = (u - flyEnd) / Math.max(0.01, 1 - flyEnd);
    const bounceSpan = 0.45;
    const bt = Math.min(1, postT / bounceSpan);
    const dirX = mainCurve.v2.x - mainCurve.v0.x;
    const dirZ = mainCurve.v2.z - mainCurve.v0.z;
    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    const rollDist = 0.45 * (1 - (1 - bt) * (1 - bt));
    const by = 0.045 + (postT < bounceSpan ? Math.sin(bt * Math.PI) * 0.22 : 0);
    if (postT >= bounceSpan) shouldSpinBall = false;
    flyingBall.visible = true;
    flyingBall.position.set(
      mainCurve.v2.x + (dirX / len) * rollDist,
      by,
      mainCurve.v2.z + (dirZ / len) * rollDist
    );
  } else {
    flyingBall.visible = false;
  }

  return { shouldSpinBall };
}

export function inferSequencePitchType(seqStep: PitchSequenceStep | undefined): PitchTypeId {
  return (
    seqStep?.pitchType ??
    ((seqStep?.curveBreakY ?? 0) < -0.15
      ? "curve"
      : (seqStep?.curveBreakX ?? 0) > 0.1
        ? "slider"
        : (seqStep?.curveBreakX ?? 0) < -0.1
          ? "sinker"
          : "four-seam")
  );
}
