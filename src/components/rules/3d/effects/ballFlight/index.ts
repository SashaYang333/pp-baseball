import * as THREE from "three";
import type { BallArcPreset } from "../../slideChoreography";

export type {
  BallFlightEngineHandle,
  BallFlightSample,
  BallTrailContext,
} from "./types";
export {
  applyPitchSequenceSample,
  inferSequencePitchType,
  stepCaughtStealingBall,
  stepPitchSequenceBall,
  stepSimplePitchHitBall,
} from "./pitchSequence";
export {
  applyFlyOutSequenceSample,
  stepFlyOutSequenceBall,
  stepTagUpBall,
} from "./flyOutSequence";
export {
  applyBattedBallSequenceSample,
  stepBattedBallSequenceBall,
  stepHitBounceRelayBall,
} from "./battedBallSequence";
export {
  applyHighlightSequenceSample,
  stepHighlightSequenceBall,
} from "./highlightSequence";

export const isBatContactKind = (kind: BallArcPreset["kind"]) =>
  kind === "hit" ||
  kind === "homerun" ||
  kind === "fly-out" ||
  kind === "foul" ||
  kind === "tag-up";

export interface BallFlightCurves {
  pitchCurve: THREE.QuadraticBezierCurve3 | null;
  mainCurve: THREE.QuadraticBezierCurve3;
  returnCurve: THREE.QuadraticBezierCurve3 | null;
  bounceCurve: THREE.QuadraticBezierCurve3 | null;
  relayCurve: THREE.QuadraticBezierCurve3 | null;
  relay2Curve: THREE.QuadraticBezierCurve3 | null;
}

export function buildBallFlightCurves(preset: BallArcPreset): BallFlightCurves {
  let pitchCurve: THREE.QuadraticBezierCurve3 | null = null;
  let returnCurve: THREE.QuadraticBezierCurve3 | null = null;
  let bounceCurve: THREE.QuadraticBezierCurve3 | null = null;
  let relayCurve: THREE.QuadraticBezierCurve3 | null = null;
  let relay2Curve: THREE.QuadraticBezierCurve3 | null = null;

  const p0 = new THREE.Vector3(...preset.from);
  const p2 = new THREE.Vector3(...preset.to);
  const mid = p0.clone().lerp(p2, 0.5);
  mid.y = Math.max(p0.y, p2.y) + preset.apexHeight;
  let mainCurve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

  if (preset.roundTrip) {
    const midRet = p2.clone().lerp(p0, 0.5);
    midRet.y = Math.max(p0.y, p2.y) + preset.apexHeight * 0.95;
    returnCurve = new THREE.QuadraticBezierCurve3(p2.clone(), midRet, p0.clone());
  }

  if (isBatContactKind(preset.kind)) {
    const moundStart = new THREE.Vector3(0, 0.92, -4.25);
    const plateContact =
      preset.noBatterSwing || preset.batterSwingMiss
        ? p0.clone()
        : new THREE.Vector3(0.02, 0.5, -0.03);
    const pitchMid = moundStart.clone().lerp(plateContact, 0.5);
    pitchMid.y += preset.catcherBlockInDirt ? 0.2 : preset.noBatterSwing ? 0.04 : 0.05;
    pitchCurve = new THREE.QuadraticBezierCurve3(moundStart, pitchMid, plateContact);

    const hitMid = plateContact.clone().lerp(p2, 0.5);
    hitMid.y = preset.noBatterSwing
      ? (plateContact.y + p2.y) * 0.5 + preset.apexHeight
      : Math.max(plateContact.y, p2.y) + preset.apexHeight;
    mainCurve = new THREE.QuadraticBezierCurve3(plateContact.clone(), hitMid, p2);

    const firstBattedRelay = preset.battedBallSequence?.find((s) => s.relayTo);
    if (firstBattedRelay?.relayTo) {
      const rFrom = new THREE.Vector3(...(firstBattedRelay.bounceTo ?? firstBattedRelay.to));
      rFrom.y = 0.84;
      const rTo = new THREE.Vector3(...firstBattedRelay.relayTo);
      const rMid = rFrom.clone().lerp(rTo, 0.5);
      rMid.y = Math.max(rFrom.y, rTo.y) + 0.32;
      relayCurve = new THREE.QuadraticBezierCurve3(rFrom, rMid, rTo);
    } else if (preset.kind === "tag-up" && preset.relayThrowTo) {
      const pRelay = new THREE.Vector3(...preset.relayThrowTo);
      const relayMid = p2.clone().lerp(pRelay, 0.5);
      relayMid.y = Math.max(p2.y, pRelay.y) + 1.35;
      relayCurve = new THREE.QuadraticBezierCurve3(p2.clone(), relayMid, pRelay);
    } else if (preset.highlightSequence?.some((s) => s.kind === "single")) {
      const rFrom = new THREE.Vector3(-3.0, 0.72, -15.0);
      const rTo = new THREE.Vector3(0.15, 0.56, -8.95);
      const rMid = rFrom.clone().lerp(rTo, 0.5);
      rMid.y = Math.max(rFrom.y, rTo.y) + 0.65;
      relayCurve = new THREE.QuadraticBezierCurve3(rFrom, rMid, rTo);
    }
  }

  if (preset.kind === "caught-stealing") {
    const moundStart = new THREE.Vector3(0, 0.92, -4.25);
    const catcherTarget = new THREE.Vector3(...preset.to);
    const pitchMid = moundStart.clone().lerp(catcherTarget, 0.5);
    pitchMid.y += 0.05;
    pitchCurve = new THREE.QuadraticBezierCurve3(moundStart, pitchMid, catcherTarget);

    if (preset.relayThrowTo) {
      const pRelay = new THREE.Vector3(...preset.relayThrowTo);
      const relayStart = new THREE.Vector3(0.12, 0.78, 0.35);
      const relayMid = relayStart.clone().lerp(pRelay, 0.5);
      const relayLift =
        preset.relayDuration !== undefined && preset.relayDuration <= 0.68 ? 0.2 : 0.42;
      relayMid.y = Math.max(relayStart.y, pRelay.y) + relayLift;
      relayCurve = new THREE.QuadraticBezierCurve3(relayStart, relayMid, pRelay);
    }
  }

  if (preset.bounceTo) {
    const pBounce = new THREE.Vector3(...preset.bounceTo);
    const bounceMid = p2.clone().lerp(pBounce, 0.5);
    bounceMid.y = Math.max(p2.y, pBounce.y) + (preset.bounceApex ?? 0.8);
    bounceCurve = new THREE.QuadraticBezierCurve3(p2.clone(), bounceMid, pBounce);

    if (preset.relayThrowTo) {
      const pRelay = new THREE.Vector3(...preset.relayThrowTo);
      const relayStart = pBounce.clone();
      relayStart.y = 0.68;
      const relayMid = relayStart.clone().lerp(pRelay, 0.5);
      const relayLift =
        preset.relayDuration !== undefined && preset.relayDuration <= 0.68 ? 0.2 : 0.42;
      relayMid.y = Math.max(relayStart.y, pRelay.y) + relayLift;
      relayCurve = new THREE.QuadraticBezierCurve3(relayStart, relayMid, pRelay);

      if (preset.relay2ThrowTo) {
        const pRelay2 = new THREE.Vector3(...preset.relay2ThrowTo);
        const r2Start = pRelay.clone();
        r2Start.y = 0.68;
        const r2Mid = r2Start.clone().lerp(pRelay2, 0.5);
        r2Mid.y = Math.max(r2Start.y, pRelay2.y) + 0.45;
        relay2Curve = new THREE.QuadraticBezierCurve3(r2Start, r2Mid, pRelay2);
      }
    }
  } else if (preset.kind === "hit" && preset.relayThrowTo) {
    const pRelay = new THREE.Vector3(...preset.relayThrowTo);
    const relayStart = p2.clone();
    relayStart.y = Math.max(0.72, p2.y);
    const relayDist = relayStart.distanceTo(pRelay);
    const relayMid = relayStart.clone().lerp(pRelay, 0.5);
    relayMid.y = Math.max(relayStart.y, pRelay.y) + (relayDist > 7 ? 0.95 : 0.42);
    relayCurve = new THREE.QuadraticBezierCurve3(relayStart, relayMid, pRelay);
  }

  return { pitchCurve, mainCurve, returnCurve, bounceCurve, relayCurve, relay2Curve };
}

export function computeBallFlightTimings(
  activeArc: BallArcPreset,
  curves: BallFlightCurves
) {
  const { pitchCurve, mainCurve, bounceCurve, relayCurve, relay2Curve } = curves;
  const cycleDuration =
    activeArc.cycleDuration ??
    (isBatContactKind(activeArc.kind)
      ? Math.max(bounceCurve ? 3.8 : 2.6, activeArc.duration + (bounceCurve ? 1.4 : 0.95))
      : Math.max(1.0, activeArc.duration));

  const hitU = activeArc.hitU ?? 0.42;
  const pitchSpanU = pitchCurve
    ? Math.min(hitU - 0.02, (activeArc.pitchDuration ?? 0.5568) / cycleDuration)
    : 0.26;
  const pitchStartU = hitU - pitchSpanU;

  const hitEndU =
    activeArc.kind === "tag-up"
      ? 0.4
      : activeArc.kind === "foul"
        ? Math.min(0.62, hitU + activeArc.duration / cycleDuration)
        : bounceCurve
          ? Math.min(0.76, hitU + (activeArc.duration * 0.48) / cycleDuration)
          : relayCurve && activeArc.kind === "hit"
            ? Math.min(0.62, hitU + activeArc.duration / cycleDuration)
            : 0.92;
  const flyEndU =
    bounceCurve || activeArc.kind === "foul" || activeArc.kind === "tag-up"
      ? hitEndU
      : activeArc.cycleDuration
        ? Math.min(0.92, hitU + activeArc.duration / cycleDuration)
        : 0.92;
  const bounceEndU =
    activeArc.kind === "foul" && bounceCurve
      ? Math.min(0.88, hitEndU + 1.35 / cycleDuration)
      : bounceCurve
        ? hitEndU + (activeArc.bounceDuration ?? 0.56) / cycleDuration
        : relayCurve && activeArc.kind === "hit"
          ? hitEndU
          : 0.82;
  const pickupEndU =
    activeArc.kind === "tag-up"
      ? 0.475
      : activeArc.kind === "caught-stealing"
        ? hitU + (activeArc.pickupDelay ?? 0.86) / cycleDuration
        : bounceCurve
          ? bounceEndU +
            (activeArc.pickupDelay ?? (relay2Curve ? 0.14 : 0.22)) / cycleDuration
          : relayCurve && activeArc.kind === "hit"
            ? hitEndU + (activeArc.pickupDelay ?? 0.24) / cycleDuration
            : 0.87;
  const isSinglePickoff = activeArc.kind === "throw-to-1b" && !activeArc.roundTrip;
  const pickoffReleaseU = activeArc.hitU ?? 0.28;
  const pickoffEndU = Math.min(0.68, pickoffReleaseU + activeArc.duration / cycleDuration);

  const relayEndU = isSinglePickoff
    ? pickoffEndU
    : relayCurve
      ? activeArc.kind === "tag-up"
        ? activeArc.relayDuration
          ? pickupEndU + activeArc.relayDuration / cycleDuration
          : 0.64
        : pickupEndU +
          (activeArc.relayDuration ??
            (activeArc.kind === "caught-stealing" ? 0.68 : relay2Curve ? 0.34 : 0.85)) /
            cycleDuration
      : 0.62;
  const relay2PickupU = relay2Curve
    ? relayEndU + (activeArc.relayPivotDuration ?? 0.2) / cycleDuration
    : undefined;
  const relay2EndU =
    relay2PickupU !== undefined
      ? relay2PickupU + (activeArc.relay2Duration ?? 0.54) / cycleDuration
      : undefined;
  const foulMomentU =
    activeArc.kind === "foul"
      ? Math.hypot(mainCurve.v2.x, mainCurve.v2.z) > 6.5
        ? hitEndU
        : bounceEndU
      : undefined;
  const foulCallU =
    foulMomentU !== undefined ? Math.min(0.9, foulMomentU + 0.5 / cycleDuration) : undefined;

  return {
    cycleDuration,
    hitU,
    pitchSpanU,
    pitchStartU,
    hitEndU,
    flyEndU,
    bounceEndU,
    pickupEndU,
    isSinglePickoff,
    pickoffReleaseU,
    pickoffEndU,
    relayEndU,
    relay2PickupU,
    relay2EndU,
    foulCallU,
  };
}
