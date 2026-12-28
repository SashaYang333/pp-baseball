import * as THREE from "three";
import { createBaseball3D } from "@/components/characters/3d";
import { applyPitchSpinRotation } from "@/lib/games/pitchPhysics";
import { disposeObject3D } from "@/lib/three/dispose";
import type { BallArcPreset } from "../slideChoreography";
import {
  applyBattedBallSequenceSample,
  applyFlyOutSequenceSample,
  applyHighlightSequenceSample,
  applyPitchSequenceSample,
  buildBallFlightCurves,
  computeBallFlightTimings,
  inferSequencePitchType,
  stepBattedBallSequenceBall,
  stepCaughtStealingBall,
  stepFlyOutSequenceBall,
  stepHighlightSequenceBall,
  stepHitBounceRelayBall,
  stepPitchSequenceBall,
  stepSimplePitchHitBall,
  stepTagUpBall,
  type BallFlightCurves,
  type BallFlightEngineHandle,
  type BallFlightSample,
  type BallTrailContext,
} from "./ballFlight";

export type { BallFlightEngineHandle, BallFlightSample };

export function createBallFlightEngine(group: THREE.Group): BallFlightEngineHandle {
  const ballArcGroup = new THREE.Group();
  group.add(ballArcGroup);

  const flyingBall = createBaseball3D(0.9);
  flyingBall.visible = false;
  ballArcGroup.add(flyingBall);

  const TRAIL_COUNT = 26;
  const trailMeshes: THREE.Mesh[] = [];
  const trailGeom = new THREE.SphereGeometry(0.055, 10, 8);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: "#FACC15",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(trailGeom, mat);
    m.visible = false;
    ballArcGroup.add(m);
    trailMeshes.push(m);
  }
  const trailHistory: THREE.Vector3[] = [];
  const trail: BallTrailContext = {
    meshes: trailMeshes,
    history: trailHistory,
    maxCount: TRAIL_COUNT,
    lastSeqIdx: -1,
    clear: () => {
      trailHistory.length = 0;
      for (let i = 0; i < TRAIL_COUNT; i++) {
        trailMeshes[i].visible = false;
      }
    },
  };

  let curves: BallFlightCurves | null = null;
  let activeArc: BallArcPreset | null = null;
  let arcElapsed = 0;

  const setBallArc = (preset: BallArcPreset | null) => {
    curves = null;
    activeArc = preset;
    arcElapsed = 0;
    trail.clear();
    trail.lastSeqIdx = -1;

    if (!preset) {
      flyingBall.visible = false;
      return;
    }

    curves = buildBallFlightCurves(preset);
    flyingBall.visible = false;
    flyingBall.position.copy(
      curves.pitchCurve ? curves.pitchCurve.getPoint(0) : curves.mainCurve.v0
    );
  };

  const setDynamicFlightEndpoints = (
    forwardFrom: THREE.Vector3,
    forwardTo: THREE.Vector3,
    returnFrom?: THREE.Vector3,
    returnTo?: THREE.Vector3
  ) => {
    if (!activeArc || !curves) return;
    const { pitchCurve, mainCurve, returnCurve } = curves;
    if (pitchCurve) {
      pitchCurve.v0.copy(forwardFrom);
      if (activeArc.kind === "caught-stealing") {
        pitchCurve.v2.copy(forwardTo);
      }
      pitchCurve.v1.copy(forwardFrom).lerp(pitchCurve.v2, 0.5);
      pitchCurve.v1.y += activeArc.catcherBlockInDirt
        ? 0.2
        : activeArc.noBatterSwing
          ? 0.04
          : 0.24;
    } else {
      mainCurve.v0.copy(forwardFrom);
      mainCurve.v2.copy(forwardTo);
      mainCurve.v1.copy(forwardFrom).lerp(forwardTo, 0.5);
      mainCurve.v1.y = Math.max(forwardFrom.y, forwardTo.y) + activeArc.apexHeight;
    }
    if (returnCurve && returnFrom && returnTo) {
      returnCurve.v0.copy(returnFrom);
      returnCurve.v2.copy(returnTo);
      returnCurve.v1.copy(returnFrom).lerp(returnTo, 0.5);
      returnCurve.v1.y = Math.max(returnFrom.y, returnTo.y) + activeArc.apexHeight;
    }
  };

  const setDynamicPitchStart = (from: THREE.Vector3) => {
    if (curves?.pitchCurve) {
      curves.pitchCurve.v0.copy(from);
      curves.pitchCurve.v1.copy(from).lerp(curves.pitchCurve.v2, 0.5);
      curves.pitchCurve.v1.y += 0.05;
    }
  };

  const setDynamicRelayEndpoints = (from: THREE.Vector3, to: THREE.Vector3) => {
    const relayCurve = curves?.relayCurve;
    if (!relayCurve) return;
    relayCurve.v0.copy(from);
    relayCurve.v2.copy(to);
    relayCurve.v1.copy(from).lerp(to, 0.5);
    relayCurve.v1.y =
      Math.max(from.y, to.y) + (activeArc?.kind === "tag-up" ? 1.35 : 0.42);
  };

  const setDynamicRelay2Endpoints = (from: THREE.Vector3, to: THREE.Vector3) => {
    const relay2Curve = curves?.relay2Curve;
    if (!relay2Curve) return;
    relay2Curve.v0.copy(from);
    relay2Curve.v2.copy(to);
    relay2Curve.v1.copy(from).lerp(to, 0.5);
    relay2Curve.v1.y = Math.max(from.y, to.y) + 0.45;
  };

  const update = (dt: number): BallFlightSample => {
    if (!activeArc || !curves) {
      return {
        active: false,
        kind: null,
        roundTrip: false,
        batterSwingMiss: false,
        cyclePhase: 0,
        cycleDuration: 1,
        hitU: 0.42,
        flyEndU: 0.92,
        bounceEndU: 0.82,
        pickupEndU: 0.87,
        relayEndU: 0.62,
      };
    }

    const { pitchCurve, mainCurve, returnCurve, bounceCurve, relayCurve, relay2Curve } = curves;
    const t = computeBallFlightTimings(activeArc, curves);

    arcElapsed += dt;
    const u = (arcElapsed % t.cycleDuration) / t.cycleDuration;

    const seq = activeArc.pitchSequence;
    const seqLen = seq?.length ?? 0;
    const flySeq = activeArc.flyOutSequence;
    const flySeqLen = flySeq?.length ?? 0;
    const hlSeq = activeArc.highlightSequence;
    const hlSeqLen = hlSeq?.length ?? 0;
    const battedSeq = activeArc.battedBallSequence;
    const battedSeqLen = battedSeq?.length ?? 0;
    const activeSeqLen =
      seqLen > 0 ? seqLen : flySeqLen > 0 ? flySeqLen : hlSeqLen > 0 ? hlSeqLen : battedSeqLen;

    let seqIdx = 0;
    let subU = u;
    if (hlSeqLen === 2 && seqLen === 0 && flySeqLen === 0) {
      const splitU = 0.38;
      if (u < splitU) {
        seqIdx = 0;
        subU = u / splitU;
      } else {
        seqIdx = 1;
        subU = (u - splitU) / (1 - splitU);
      }
    } else if (activeSeqLen > 0) {
      const seqPos = u * activeSeqLen;
      seqIdx = Math.min(activeSeqLen - 1, Math.floor(seqPos));
      subU = seqPos - seqIdx;
    }

    const seqStep = seqLen > 0 ? seq![seqIdx] : undefined;
    const flyStep = flySeqLen > 0 ? flySeq![seqIdx] : undefined;
    const hlStep = hlSeqLen > 0 ? hlSeq![seqIdx] : undefined;
    const battedStep = battedSeqLen > 0 ? battedSeq![seqIdx] : undefined;
    const hlStepDuration =
      hlSeqLen === 2
        ? t.cycleDuration * (seqIdx === 0 ? 0.38 : 0.62)
        : t.cycleDuration / Math.max(1, hlSeqLen);
    const battedStepDuration = t.cycleDuration / Math.max(1, battedSeqLen);

    const pitchThrowPhase = flyStep
      ? Math.max(0, Math.min(1, 0.24 + (subU - 0.04) * (t.cycleDuration / flySeqLen / 1.16)))
      : hlStep
        ? Math.max(0, Math.min(1, 0.24 + (subU - 0.06) * (hlStepDuration / 0.72)))
        : battedStep
          ? Math.max(0, Math.min(1, 0.24 + (subU - 0.06) * (battedStepDuration / 0.9)))
          : t.isSinglePickoff
            ? Math.max(0, Math.min(1, 0.24 + (u - t.pickoffReleaseU) * (t.cycleDuration / 0.68)))
            : pitchCurve
              ? Math.max(0, Math.min(1, 0.24 + (u - t.pitchStartU) * (t.cycleDuration / 1.16)))
              : seqStep?.pitchStartU !== undefined && seqStep.pitchStartU > 0.35
                ? Math.max(
                    0,
                    Math.min(
                      1,
                      0.24 +
                        (subU - seqStep.pitchStartU) *
                          (t.cycleDuration / Math.max(1, seqLen) / 1.16)
                    )
                  )
                : undefined;

    const sample: BallFlightSample = {
      active: true,
      kind: activeArc.kind,
      roundTrip: Boolean(activeArc.roundTrip),
      isBunt: Boolean(activeArc.isBunt),
      batterSwingMiss: Boolean(activeArc.batterSwingMiss),
      noBatterSwing: Boolean(activeArc.noBatterSwing),
      catchOutFirst: Boolean(activeArc.catchOutFirst),
      singleOutAtRelay2: Boolean(activeArc.singleOutAtRelay2),
      infieldFlyCallU: activeArc.infieldFlyCallU,
      catcherBlockInDirt: Boolean(activeArc.catcherBlockInDirt),
      cyclePhase: u,
      cycleDuration: t.cycleDuration,
      hitU: t.hitU,
      flyEndU: t.flyEndU,
      bounceEndU: t.bounceEndU,
      pickupEndU: t.pickupEndU,
      relayEndU: t.relayEndU,
      relay2PickupU: t.relay2PickupU,
      relay2EndU: t.relay2EndU,
      pitchReleaseU: t.isSinglePickoff
        ? t.pickoffReleaseU
        : pitchCurve
          ? t.pitchStartU
          : undefined,
      pitchThrowPhase,
      pickupActorId: activeArc.pickupActorId,
      chaseActorIds: activeArc.chaseActorIds,
      watchActorIds: activeArc.watchActorIds,
      pickupTarget: activeArc.bounceTo ?? activeArc.to,
      ballTarget: activeArc.to,
      foulCallU: t.foulCallU,
    };

    if (seq) applyPitchSequenceSample(sample, seq, seqIdx, subU, t.cycleDuration);
    if (flySeq) applyFlyOutSequenceSample(sample, flySeq, seqIdx, subU);
    if (hlSeq) applyHighlightSequenceSample(sample, hlSeq, seqIdx, subU);
    if (battedSeq) applyBattedBallSequenceSample(sample, battedSeq, seqIdx, subU, battedStepDuration);

    let shouldSpinBall = true;
    if (activeArc.roundTrip && returnCurve) {
      if (u >= 0.14 && u < 0.3) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - 0.14) / 0.16));
      } else if (u >= 0.64 && u < 0.8) {
        flyingBall.visible = true;
        flyingBall.position.copy(returnCurve.getPoint((u - 0.64) / 0.16));
      } else {
        flyingBall.visible = false;
      }
    } else if (pitchCurve && bounceCurve) {
      ({ shouldSpinBall } = stepHitBounceRelayBall(
        flyingBall,
        activeArc,
        pitchCurve,
        mainCurve,
        bounceCurve,
        relayCurve,
        relay2Curve,
        u,
        t.cycleDuration,
        t.pitchStartU,
        t.pitchSpanU,
        t.hitU,
        t.hitEndU,
        t.bounceEndU,
        t.pickupEndU,
        t.relayEndU,
        t.relay2PickupU,
        t.relay2EndU
      ));
    } else if (flySeqLen > 0 && flyStep && pitchCurve) {
      stepFlyOutSequenceBall(flyingBall, pitchCurve, flyStep, subU);
    } else if (activeArc.kind === "tag-up" && pitchCurve && relayCurve) {
      stepTagUpBall(
        flyingBall,
        activeArc,
        pitchCurve,
        mainCurve,
        relayCurve,
        u,
        t.pitchStartU,
        t.pitchSpanU,
        t.hitU,
        t.hitEndU,
        t.pickupEndU,
        t.relayEndU
      );
    } else if (activeArc.kind === "caught-stealing" && pitchCurve && relayCurve) {
      stepCaughtStealingBall(
        flyingBall,
        pitchCurve,
        relayCurve,
        u,
        t.pitchStartU,
        t.pitchSpanU,
        t.hitU,
        t.pickupEndU,
        t.relayEndU
      );
    } else if (hlSeqLen > 0 && hlStep && pitchCurve) {
      stepHighlightSequenceBall(flyingBall, pitchCurve, relayCurve, hlStep, subU);
    } else if (battedSeqLen > 0 && battedStep && pitchCurve) {
      ({ shouldSpinBall } = stepBattedBallSequenceBall(
        flyingBall,
        pitchCurve,
        relayCurve,
        battedStep,
        seqIdx,
        subU,
        trail
      ));
    } else if (pitchCurve) {
      ({ shouldSpinBall } = stepSimplePitchHitBall(
        flyingBall,
        activeArc,
        pitchCurve,
        mainCurve,
        relayCurve,
        u,
        t.cycleDuration,
        t.pitchStartU,
        t.pitchSpanU,
        t.hitU,
        t.hitEndU,
        t.pickupEndU,
        t.relayEndU
      ));
    } else if (seqLen > 0) {
      stepPitchSequenceBall(flyingBall, mainCurve, seqStep, subU);
    } else if (t.isSinglePickoff) {
      if (u >= t.pickoffReleaseU && u < t.pickoffEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(
          mainCurve.getPoint(
            (u - t.pickoffReleaseU) / Math.max(0.01, t.pickoffEndU - t.pickoffReleaseU)
          )
        );
      } else {
        flyingBall.visible = false;
      }
    } else if (u >= 0.24 && u < 0.72) {
      flyingBall.visible = true;
      flyingBall.position.copy(mainCurve.getPoint((u - 0.24) / 0.48));
    } else {
      flyingBall.visible = false;
    }

    if (flyingBall.visible && shouldSpinBall) {
      if (seqLen > 0 || activeArc.kind === "pitch") {
        applyPitchSpinRotation(flyingBall, inferSequencePitchType(seqStep), dt);
      } else {
        applyPitchSpinRotation(flyingBall, "four-seam", dt * 0.65);
      }
    }

    return sample;
  };

  const dispose = () => {
    trail.clear();
    disposeObject3D(ballArcGroup);
    trailGeom.dispose();
  };

  return {
    setBallArc,
    setDynamicFlightEndpoints,
    setDynamicPitchStart,
    setDynamicRelayEndpoints,
    setDynamicRelay2Endpoints,
    update,
    dispose,
  };
}
