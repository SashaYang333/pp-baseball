import * as THREE from "three";
import { applyPitchSpinRotation } from "@/lib/games/pitchPhysics";
import type { PitchTypeId } from "@/lib/games/types";
import { createBaseball3D } from "@/components/characters/3d";
import type { BallArcPreset } from "../slideChoreography";

export interface BallFlightSample {
  active: boolean;
  kind: BallArcPreset["kind"] | null;
  roundTrip: boolean;
  batterSwingMiss: boolean;
  cyclePhase: number; // 0..1 within current cycle
  cycleDuration: number;
  hitU: number;
  flyEndU: number;
  bounceEndU: number;
  pickupEndU: number;
  relayEndU: number;
  relay2PickupU?: number;
  relay2EndU?: number;
  pitchReleaseU?: number;
  pitchThrowPhase?: number;
  pitchSeqIndex?: number;
  pitchSeqSubU?: number;
  pitchSeqStepDuration?: number;
  pitchSeqTargetOffsetX?: number;
  pitchSeqTargetOffsetY?: number;
  pitchSeqIsStrike?: boolean;
  pitchSeqCall?: string;
  pitchSeqStrikeoutCall?: string;
  pitchSeqBalls?: number;
  pitchSeqStrikes?: number;
  pitchSeqOutsAfter?: number;
  pitchSeqPrevBalls?: number;
  pitchSeqPrevStrikes?: number;
  pitchSeqPrevOuts?: number;
  pitchSeqUmpirePose?: "ball" | "strike" | "walk" | "hbp";
  pitchSeqHitBatter?: boolean;
  pitchSeqCapTip?: boolean;
  pitchSeqPitchStartU?: number;
  pitchSeqPitchEndU?: number;
  pickupActorId?: string;
  chaseActorIds?: string[];
  watchActorIds?: string[];
  pickupTarget?: [number, number, number];
  ballTarget?: [number, number, number];
  foulCallU?: number;
  flyOutSeqIndex?: number;
  flyOutSubU?: number;
  flyOutTarget?: [number, number, number];
  flyOutCatcherId?: string;
  flyOutMoves?: Partial<Record<string, [number, number, number]>>;
  flyOutUmpireCall?: string;
  flyOutOutsAfter?: number;
  flyOutPrevOuts?: number;
  flyOutExitAll?: boolean;
  highlightSeqIndex?: number;
  highlightSubU?: number;
  highlightKind?: "single" | "homerun";
  highlightTarget?: [number, number, number];
  highlightBounceTarget?: [number, number, number];
  highlightPickupId?: string;
  highlightWatchIds?: string[];
  highlightHitsAfter?: number;
  highlightRunsAfter?: number;
  highlightPrevHits?: number;
  highlightPrevRuns?: number;
}

export interface BallFlightEngineHandle {
  setBallArc: (preset: BallArcPreset | null) => void;
  setDynamicFlightEndpoints: (
    forwardFrom: THREE.Vector3,
    forwardTo: THREE.Vector3,
    returnFrom?: THREE.Vector3,
    returnTo?: THREE.Vector3
  ) => void;
  setDynamicPitchStart: (from: THREE.Vector3) => void;
  setDynamicRelayEndpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  setDynamicRelay2Endpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  update: (dt: number) => BallFlightSample;
}

const isBatContactKind = (kind: BallArcPreset["kind"]) =>
  kind === "hit" ||
  kind === "homerun" ||
  kind === "fly-out" ||
  kind === "foul" ||
  kind === "tag-up";

export function createBallFlightEngine(group: THREE.Group): BallFlightEngineHandle {
  // Synchronized 2-Stage Pitch + Hit/Throw 3D Baseball (exact same 0.9 scale as hand-held ball!)
  const ballArcGroup = new THREE.Group();
  group.add(ballArcGroup);

  const flyingBall = createBaseball3D(0.9);
  flyingBall.visible = false;
  ballArcGroup.add(flyingBall);

  let pitchCurve: THREE.QuadraticBezierCurve3 | null = null;
  let mainCurve: THREE.QuadraticBezierCurve3 | null = null;
  let returnCurve: THREE.QuadraticBezierCurve3 | null = null;
  let bounceCurve: THREE.QuadraticBezierCurve3 | null = null;
  let relayCurve: THREE.QuadraticBezierCurve3 | null = null;
  let relay2Curve: THREE.QuadraticBezierCurve3 | null = null;
  let activeArc: BallArcPreset | null = null;
  let arcElapsed = 0;

  const setBallArc = (preset: BallArcPreset | null) => {
    pitchCurve = null;
    mainCurve = null;
    returnCurve = null;
    bounceCurve = null;
    relayCurve = null;
    relay2Curve = null;
    activeArc = preset;
    arcElapsed = 0;

    if (!preset) {
      flyingBall.visible = false;
      return;
    }

    const p0 = new THREE.Vector3(...preset.from);
    const p2 = new THREE.Vector3(...preset.to);
    const mid = p0.clone().lerp(p2, 0.5);
    mid.y = Math.max(p0.y, p2.y) + preset.apexHeight;
    mainCurve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

    if (preset.roundTrip) {
      const midRet = p2.clone().lerp(p0, 0.5);
      midRet.y = Math.max(p0.y, p2.y) + preset.apexHeight * 0.95;
      // Clone endpoints so mainCurve and returnCurve never share Vector3 instances
      returnCurve = new THREE.QuadraticBezierCurve3(p2.clone(), midRet, p0.clone());
    }

    if (isBatContactKind(preset.kind)) {
      const moundStart = new THREE.Vector3(0, 0.92, -4.25);
      const plateContact = new THREE.Vector3(0.02, 0.5, -0.03);
      const pitchMid = moundStart.clone().lerp(plateContact, 0.5);
      pitchMid.y += 0.05;
      pitchCurve = new THREE.QuadraticBezierCurve3(moundStart, pitchMid, plateContact);

      // Launch batted ball from the exact bat-barrel impact point for seamless solid contact
      const hitMid = plateContact.clone().lerp(p2, 0.5);
      hitMid.y = Math.max(plateContact.y, p2.y) + preset.apexHeight;
      mainCurve = new THREE.QuadraticBezierCurve3(plateContact.clone(), hitMid, p2);

      if (preset.kind === "tag-up" && preset.relayThrowTo) {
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
        relayMid.y = Math.max(relayStart.y, pRelay.y) + 0.42;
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
        relayMid.y = Math.max(relayStart.y, pRelay.y) + 0.42;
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
    }

    flyingBall.visible = false;
    flyingBall.position.copy(pitchCurve ? pitchCurve.getPoint(0) : p0);
  };

  const setDynamicFlightEndpoints = (
    forwardFrom: THREE.Vector3,
    forwardTo: THREE.Vector3,
    returnFrom?: THREE.Vector3,
    returnTo?: THREE.Vector3
  ) => {
    if (!activeArc) return;
    if (pitchCurve) {
      pitchCurve.v0.copy(forwardFrom);
      if (activeArc.kind === "caught-stealing") {
        pitchCurve.v2.copy(forwardTo);
      }
      pitchCurve.v1.copy(forwardFrom).lerp(pitchCurve.v2, 0.5);
      pitchCurve.v1.y += 0.24;
    } else if (mainCurve) {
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
    if (pitchCurve) {
      pitchCurve.v0.copy(from);
      pitchCurve.v1.copy(from).lerp(pitchCurve.v2, 0.5);
      pitchCurve.v1.y += 0.05;
    }
  };

  const setDynamicRelayEndpoints = (from: THREE.Vector3, to: THREE.Vector3) => {
    if (!relayCurve) return;
    relayCurve.v0.copy(from);
    relayCurve.v2.copy(to);
    relayCurve.v1.copy(from).lerp(to, 0.5);
    relayCurve.v1.y = Math.max(from.y, to.y) + (activeArc?.kind === "tag-up" ? 1.35 : 0.42);
  };

  const setDynamicRelay2Endpoints = (from: THREE.Vector3, to: THREE.Vector3) => {
    if (!relay2Curve) return;
    relay2Curve.v0.copy(from);
    relay2Curve.v2.copy(to);
    relay2Curve.v1.copy(from).lerp(to, 0.5);
    relay2Curve.v1.y = Math.max(from.y, to.y) + 0.45;
  };

  const update = (dt: number): BallFlightSample => {
    let sample: BallFlightSample = {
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

    if (!activeArc || !mainCurve) {
      return sample;
    }

    const cycleDuration =
      activeArc.cycleDuration ??
      (isBatContactKind(activeArc.kind)
        ? Math.max(bounceCurve ? 3.8 : 2.6, activeArc.duration + (bounceCurve ? 1.4 : 0.95))
        : Math.max(1.0, activeArc.duration));

    arcElapsed += dt;
    const u = (arcElapsed % cycleDuration) / cycleDuration;

    // Match 1-3 (duel) pitch air time (0.5568s) & 1.16s throw cadence across all mound-to-plate pitches
    const hitU = activeArc.hitU ?? 0.42;
    const pitchSpanU = pitchCurve ? Math.min(hitU - 0.02, 0.5568 / cycleDuration) : 0.26;
    const pitchStartU = hitU - pitchSpanU;

    const hitEndU =
      activeArc.kind === "tag-up"
        ? 0.4
        : activeArc.kind === "foul"
          ? Math.min(0.62, hitU + activeArc.duration / cycleDuration)
          : bounceCurve
            ? Math.min(0.76, hitU + (activeArc.duration * 0.48) / cycleDuration)
            : 0.92;
    const flyEndU =
      bounceCurve || activeArc.kind === "foul"
        ? hitEndU
        : activeArc.cycleDuration
          ? Math.min(0.92, hitU + activeArc.duration / cycleDuration)
          : 0.92;
    const bounceEndU =
      activeArc.kind === "foul" && bounceCurve
        ? Math.min(0.88, hitEndU + 1.35 / cycleDuration)
        : bounceCurve
          ? hitEndU + 0.56 / cycleDuration
          : 0.82;
    const pickupEndU =
      activeArc.kind === "tag-up"
        ? 0.46
        : activeArc.kind === "caught-stealing"
          ? hitU + 0.86 / cycleDuration
          : bounceCurve
            ? bounceEndU + (relay2Curve ? 0.14 : 0.22) / cycleDuration
            : 0.87;
    const relayEndU = relayCurve
      ? activeArc.kind === "tag-up"
        ? 0.64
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

    const seq = activeArc.pitchSequence;
    const seqLen = seq?.length ?? 0;
    const flySeq = activeArc.flyOutSequence;
    const flySeqLen = flySeq?.length ?? 0;
    const hlSeq = activeArc.highlightSequence;
    const hlSeqLen = hlSeq?.length ?? 0;
    const activeSeqLen = seqLen > 0 ? seqLen : flySeqLen > 0 ? flySeqLen : hlSeqLen;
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
    const hlStepDuration =
      hlSeqLen === 2 ? cycleDuration * (seqIdx === 0 ? 0.38 : 0.62) : cycleDuration / Math.max(1, hlSeqLen);
    const pitchThrowPhase = flyStep
      ? Math.max(0, Math.min(1, 0.24 + (subU - 0.04) * (cycleDuration / flySeqLen / 1.16)))
      : hlStep
        ? Math.max(0, Math.min(1, 0.24 + (subU - 0.06) * (hlStepDuration / 0.72)))
        : pitchCurve
          ? Math.max(0, Math.min(1, 0.24 + (u - pitchStartU) * (cycleDuration / 1.16)))
          : undefined;

    sample = {
      active: true,
      kind: activeArc.kind,
      roundTrip: Boolean(activeArc.roundTrip),
      batterSwingMiss: seqStep ? Boolean(seqStep.swingMiss) : Boolean(activeArc.batterSwingMiss),
      cyclePhase: u,
      cycleDuration,
      hitU,
      flyEndU,
      bounceEndU,
      pickupEndU,
      relayEndU,
      relay2PickupU,
      relay2EndU,
      pitchReleaseU: pitchCurve ? pitchStartU : undefined,
      pitchThrowPhase,
      pitchSeqIndex: seqStep ? seqIdx : undefined,
      pitchSeqSubU: seqStep ? subU : undefined,
      pitchSeqStepDuration: seqStep ? cycleDuration / seqLen : undefined,
      pitchSeqTargetOffsetX: seqStep?.targetOffsetX,
      pitchSeqTargetOffsetY: seqStep?.targetOffsetY ?? 0,
      pitchSeqIsStrike: seqStep?.isStrike,
      pitchSeqCall: seqStep?.umpireCall,
      pitchSeqStrikeoutCall: seqStep?.strikeoutCall,
      pitchSeqBalls: seqStep?.balls,
      pitchSeqStrikes: seqStep?.strikes,
      pitchSeqOutsAfter: seqStep?.outsAfter,
      pitchSeqPrevBalls: seqStep && seqIdx > 0 ? seq![seqIdx - 1].balls : 0,
      pitchSeqPrevStrikes: seqStep && seqIdx > 0 ? seq![seqIdx - 1].strikes : 0,
      pitchSeqPrevOuts: seqStep && seqIdx > 0 ? (seq![seqIdx - 1].outsAfter ?? 0) : 0,
      pitchSeqUmpirePose: seqStep?.umpirePose,
      pitchSeqHitBatter: seqStep?.hitBatter,
      pitchSeqCapTip: seqStep?.pitcherCapTip,
      pitchSeqPitchStartU: seqStep?.pitchStartU,
      pitchSeqPitchEndU: seqStep?.pitchEndU,
      pickupActorId: activeArc.pickupActorId,
      chaseActorIds: activeArc.chaseActorIds,
      watchActorIds: activeArc.watchActorIds,
      pickupTarget: activeArc.bounceTo ?? activeArc.to,
      ballTarget: flyStep ? flyStep.to : activeArc.to,
      foulCallU,
      flyOutSeqIndex: flyStep ? seqIdx : undefined,
      flyOutSubU: flyStep ? subU : undefined,
      flyOutTarget: flyStep?.to,
      flyOutCatcherId: flyStep?.catcherId,
      flyOutMoves: flyStep?.fielderMoves,
      flyOutUmpireCall: flyStep?.umpireCall,
      flyOutOutsAfter: flyStep?.outsAfter,
      flyOutPrevOuts: flyStep ? (seqIdx > 0 ? flySeq![seqIdx - 1].outsAfter : 0) : undefined,
      flyOutExitAll: flyStep?.exitAllToDugout,
      highlightSeqIndex: hlStep ? seqIdx : undefined,
      highlightSubU: hlStep ? subU : undefined,
      highlightKind: hlStep?.kind,
      highlightTarget: hlStep?.to,
      highlightBounceTarget: hlStep?.bounceTo,
      highlightPickupId: hlStep?.pickupActorId,
      highlightWatchIds: hlStep?.watchActorIds,
      highlightHitsAfter: hlStep?.hitsAfter,
      highlightRunsAfter: hlStep?.runsAfter,
      highlightPrevHits: hlStep ? (seqIdx > 0 ? hlSeq![seqIdx - 1].hitsAfter : 0) : undefined,
      highlightPrevRuns: hlStep ? (seqIdx > 0 ? hlSeq![seqIdx - 1].runsAfter : 0) : undefined,
    };

    let shouldSpinBall = true;
    if (activeArc.roundTrip && returnCurve) {
      // Symmetric 3.6s round-trip (0.58s crisp throws)
      if (u >= 0.14 && u < 0.3) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - 0.14) / 0.16));
      } else if (u >= 0.64 && u < 0.8) {
        flyingBall.visible = true;
        flyingBall.position.copy(returnCurve.getPoint((u - 0.64) / 0.16));
      } else {
        flyingBall.visible = false;
      }
    } else if (pitchCurve && bounceCurve && relayCurve) {
      // 5-stage groundout 6-3
      if (u >= pitchStartU && u < hitU) {
        flyingBall.visible = true;
        flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
      } else if (u >= hitU && u < hitEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (hitEndU - hitU)));
      } else if (u >= hitEndU && u < bounceEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(bounceCurve.getPoint((u - hitEndU) / (bounceEndU - hitEndU)));
      } else if (u >= bounceEndU && u < pickupEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(bounceCurve.v2);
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
    } else if (activeArc.kind === "foul" && pitchCurve && bounceCurve) {
      // Foul ball: pitch -> fly/line drive -> multi-bounce & grass roll -> rest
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
        const bx = bounceCurve.v0.x + (bounceCurve.v2.x - bounceCurve.v0.x) * ease;
        const bz = bounceCurve.v0.z + (bounceCurve.v2.z - bounceCurve.v0.z) * ease;
        let by = 0.045;
        if (bt < 0.35) {
          by += Math.sin((bt / 0.35) * Math.PI) * 0.42;
        } else if (bt < 0.62) {
          by += Math.sin(((bt - 0.35) / 0.27) * Math.PI) * 0.16;
        } else if (bt < 0.8) {
          by += Math.sin(((bt - 0.62) / 0.18) * Math.PI) * 0.05;
        }
        flyingBall.position.set(bx, by, bz);
      } else if (u >= bounceEndU) {
        flyingBall.visible = true;
        flyingBall.position.set(bounceCurve.v2.x, 0.045, bounceCurve.v2.z);
      } else {
        flyingBall.visible = false;
      }
    } else if (pitchCurve && bounceCurve) {
      // 4-stage hit + bounce + pickup
      if (u >= pitchStartU && u < hitU) {
        flyingBall.visible = true;
        flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
      } else if (u >= hitU && u < hitEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (hitEndU - hitU)));
      } else if (u >= hitEndU && u < bounceEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(bounceCurve.getPoint((u - hitEndU) / (bounceEndU - hitEndU)));
      } else if (u >= bounceEndU && u < pickupEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(bounceCurve.v2);
      } else {
        flyingBall.visible = false;
      }
    } else if (flySeqLen > 0 && flyStep && pitchCurve) {
      // 3-step fly-out sequence: pitch 0.04..0.12 -> fly arc 0.12..0.52 -> caught in glove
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
    } else if (activeArc.kind === "tag-up" && pitchCurve && relayCurve) {
      if (u >= pitchStartU && u < hitU) {
        flyingBall.visible = true;
        flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
      } else if (u >= hitU && u < hitEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(
          mainCurve.getPoint((u - hitU) / Math.max(0.01, hitEndU - hitU))
        );
      } else if (u >= pickupEndU && u < relayEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(
          relayCurve.getPoint((u - pickupEndU) / Math.max(0.01, relayEndU - pickupEndU))
        );
      } else {
        flyingBall.visible = false;
      }
    } else if (activeArc.kind === "caught-stealing" && pitchCurve && relayCurve) {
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
    } else if (hlSeqLen > 0 && hlStep && pitchCurve) {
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
    } else if (pitchCurve) {
      // 2-stage: pitchStartU..hitU pitch (0.56s) -> hitU..flyEndU batted ball flight
      const flyEndU = activeArc.cycleDuration
        ? Math.min(0.86, hitU + activeArc.duration / cycleDuration)
        : 0.84;
      if (u >= pitchStartU && u < hitU) {
        flyingBall.visible = true;
        flyingBall.position.copy(pitchCurve.getPoint((u - pitchStartU) / pitchSpanU));
      } else if (u >= hitU && u <= flyEndU) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - hitU) / (flyEndU - hitU)));
      } else if (activeArc.kind === "hit" && u > flyEndU) {
        // Keep landed ball visible on the grass with a subtle bounce after impact
        const postT = (u - flyEndU) / Math.max(0.01, 1 - flyEndU);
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
    } else if (seqLen > 0) {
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
    } else {
      // Single pitch / throw: 0.24..0.72 ball in air
      if (u >= 0.24 && u < 0.72) {
        flyingBall.visible = true;
        flyingBall.position.copy(mainCurve.getPoint((u - 0.24) / 0.48));
      } else {
        flyingBall.visible = false;
      }
    }

    if (flyingBall.visible && shouldSpinBall) {
      if (seqLen > 0 || activeArc.kind === "pitch") {
        const inferredPitchType: PitchTypeId =
          seqStep?.pitchType ??
          ((seqStep?.curveBreakY ?? 0) < -0.15
            ? "curve"
            : (seqStep?.curveBreakX ?? 0) > 0.1
              ? "slider"
              : (seqStep?.curveBreakX ?? 0) < -0.1
                ? "sinker"
                : "four-seam");
        applyPitchSpinRotation(flyingBall, inferredPitchType, dt);
      } else {
        applyPitchSpinRotation(flyingBall, "four-seam", dt * 0.65);
      }
    }

    return sample;
  };

  return {
    setBallArc,
    setDynamicFlightEndpoints,
    setDynamicPitchStart,
    setDynamicRelayEndpoints,
    setDynamicRelay2Endpoints,
    update,
  };
}
