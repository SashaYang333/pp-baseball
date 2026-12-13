"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { setPawnPose } from "@/components/characters/3d";
import { RULE_ANIM_DEFAULTS } from "@/components/rules/3d/actorMotionPresets";
import { applyBatterSwingPose, applyThrowPose } from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type { UmpireCallGesture } from "@/components/shared/3d/umpirePose";
import {
  getPitchingCameraPreset,
  PITCH_PHYSICS_CONFIG,
  STRIKE_ZONE_CONFIG,
} from "@/config/games";
import { applyPitchSpinRotation, samplePitchPosition } from "@/lib/games/pitchPhysics";
import type { PitchingBatterDecision, PitchTrajectory } from "@/lib/games/types";
import {
  buildLiveTrajectory,
  createPitchDeliveryState,
  MITT_CATCH_WORLD_Z,
  PITCH_PRE_RELEASE_SEC,
  PITCH_THROW_RELEASE_U,
  resetCatcherPose,
  resetPitchDeliveryState,
  stepCatcherTrackAndCatch,
  stepPitcherDelivery,
  stepUmpireGesture,
} from "../shared/pitchMotion";
import {
  stepCameraReturnToPreset,
  stepHitBallCameraTrack,
} from "../shared/hitCamera";
import {
  projectUmpireSpeechBubble,
  UmpireSpeechBubble,
} from "../shared/UmpireSpeechBubble";
import { useGameStadiumScene } from "../shared/useGameStadiumScene";

export type PitchingPhase =
  | "select-pitcher"
  | "intro"
  | "aiming"
  | "charging"
  | "flight"
  | "batter-result"
  | "won";

interface PitchingCanvasProps {
  phase: PitchingPhase;
  trajectory: PitchTrajectory | null;
  previewTrajectory: PitchTrajectory | null;
  zoneOpacity: number;
  aimTarget: { x: number; y: number };
  batterDecision: PitchingBatterDecision | null;
  umpireGesture: UmpireCallGesture;
  onAimChange?: (target: { x: number; y: number }) => void;
  onPitchReachedPlate: () => void;
  onReady?: () => void;
}

const PREVIEW_DASH_COUNT = 22;
const tmpPreviewVec = new THREE.Vector3();
const tmpPreviewNext = new THREE.Vector3();
const tmpPreviewDir = new THREE.Vector3();
const tmpPreviewMid = new THREE.Vector3();
const tmpPreviewScale = new THREE.Vector3();
const tmpPreviewQuat = new THREE.Quaternion();
const tmpPreviewMat = new THREE.Matrix4();
const Y_UP = new THREE.Vector3(0, 1, 0);
const tmpRayHit = new THREE.Vector3();
const tmpPointerNdc = new THREE.Vector2();

export function PitchingCanvas({
  phase,
  trajectory,
  previewTrajectory,
  zoneOpacity,
  aimTarget,
  batterDecision,
  umpireGesture,
  onAimChange,
  onPitchReachedPlate,
  onReady,
}: PitchingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const platePlaneRef = useRef(
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -STRIKE_ZONE_CONFIG.plateZ)
  );
  const isDraggingAimRef = useRef(false);

  const stateRef = useRef({
    phase,
    trajectory,
    previewTrajectory,
    zoneOpacity,
    aimTarget,
    batterDecision,
    umpireGesture,
    delivery: createPitchDeliveryState(),
    resultElapsed: 0,
    gestureElapsed: 0,
    plateReachedNotified: false,
    swingUAtPlateEnd: 0,
    lastSwingFlightDuration: 0.6,
    camLook: new THREE.Vector3(...getPitchingCameraPreset().lookAt),
    camTrackingHit: false,
    previewDashes: null as THREE.InstancedMesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial> | null,
    lastPreviewKey: "",
  });

  const onPlateRef = useRef(onPitchReachedPlate);
  useEffect(() => {
    onPlateRef.current = onPitchReachedPlate;
  }, [onPitchReachedPlate]);

  const onAimChangeRef = useRef(onAimChange);
  useEffect(() => {
    onAimChangeRef.current = onAimChange;
  }, [onAimChange]);

  useEffect(() => {
    const prev = stateRef.current;
    if (trajectory !== prev.trajectory) {
      resetPitchDeliveryState(prev.delivery);
      prev.plateReachedNotified = false;
    }
    if (phase === "batter-result" && prev.phase !== "batter-result") {
      prev.resultElapsed = 0;
    }
    if (umpireGesture !== prev.umpireGesture) {
      prev.gestureElapsed = 0;
    }
    prev.phase = phase;
    prev.trajectory = trajectory;
    prev.previewTrajectory = previewTrajectory;
    prev.zoneOpacity = zoneOpacity;
    prev.aimTarget = aimTarget;
    prev.batterDecision = batterDecision;
    prev.umpireGesture = umpireGesture;
  }, [phase, trajectory, previewTrajectory, zoneOpacity, aimTarget, batterDecision, umpireGesture]);

  useGameStadiumScene(containerRef, {
    mode: "pitching",
    showBatter: true,
    showCatcher: true,
    showUmpire: true,
    showStrikeZoneGrid: true,
    onReady,
    onFrame: (dt, _elapsed, ctx) => {
      cameraRef.current = ctx.camera;
      const st = stateRef.current;
      ctx.strikeZone.setOpacity(st.zoneOpacity);

      // Smoothly return camera to pitching preset after tracking a hit ball
      if (st.camTrackingHit && st.phase !== "batter-result") {
        const preset = getPitchingCameraPreset(containerRef.current?.clientWidth);
        const done = stepCameraReturnToPreset({
          camera: ctx.camera,
          camLook: st.camLook,
          preset,
          dt,
          speed: 6.2,
        });
        if (done) {
          st.camTrackingHit = false;
        }
      }

      const pitcherActor = {
        rig: ctx.pitcher,
        handBall: ctx.pitcherHandBall,
      } as unknown as ActiveActorHandle;
      const catcherGloveBall = ctx.catcherGloveBall;

      // Show aim marker on strike-zone plane during intro/aiming/charging
      const showAim = st.phase === "intro" || st.phase === "aiming" || st.phase === "charging";
      ctx.strikeZone.setLandingMarker(st.aimTarget.x, st.aimTarget.y, true, showAim);

      // Lazily create and update 3D dashed pitch-path preview curve during aiming/charging
      if (!st.previewDashes) {
        const geom = new THREE.CylinderGeometry(0.007, 0.007, 1, 8);
        const mat = new THREE.MeshBasicMaterial({
          color: "#38bdf8",
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const dashes = new THREE.InstancedMesh(geom, mat, PREVIEW_DASH_COUNT);
        dashes.renderOrder = 18;
        dashes.frustumCulled = false;
        dashes.visible = false;
        ctx.scene.add(dashes);
        st.previewDashes = dashes;
      }

      const showPreview =
        (st.phase === "aiming" || st.phase === "charging") && st.previewTrajectory !== null;
      if (showPreview && st.previewTrajectory) {
        const pt = st.previewTrajectory;
        const previewKey = `${pt.pitchType}:${pt.targetX.toFixed(3)}:${pt.targetY.toFixed(3)}:${pt.breakX.toFixed(3)}:${pt.breakY.toFixed(3)}`;
        if (previewKey !== st.lastPreviewKey) {
          st.lastPreviewKey = previewKey;
          const stepSpan = 1 / PREVIEW_DASH_COUNT;
          for (let i = 0; i < PREVIEW_DASH_COUNT; i++) {
            const u0 = i * stepSpan;
            const u1 = Math.min(1, u0 + stepSpan * 0.56);
            samplePitchPosition(pt, u0, tmpPreviewVec);
            samplePitchPosition(pt, u1, tmpPreviewNext);
            tmpPreviewDir.subVectors(tmpPreviewNext, tmpPreviewVec);
            const segLen = Math.max(0.001, tmpPreviewDir.length());
            tmpPreviewDir.divideScalar(segLen);
            tmpPreviewMid.addVectors(tmpPreviewVec, tmpPreviewNext).multiplyScalar(0.5);
            tmpPreviewQuat.setFromUnitVectors(Y_UP, tmpPreviewDir);
            tmpPreviewScale.set(1, segLen, 1);
            tmpPreviewMat.compose(tmpPreviewMid, tmpPreviewQuat, tmpPreviewScale);
            st.previewDashes.setMatrixAt(i, tmpPreviewMat);
          }
          st.previewDashes.instanceMatrix.needsUpdate = true;
          st.previewDashes.material.color.set(PITCH_PHYSICS_CONFIG[pt.pitchType].color);
        }
        st.previewDashes.visible = true;
      } else {
        st.previewDashes.visible = false;
      }

      // Reset catcher to ready crouch by default
      const resetCatcher = () => resetCatcherPose(ctx);

      if (
        st.phase === "aiming" ||
        st.phase === "intro" ||
        st.phase === "select-pitcher" ||
        st.phase === "won"
      ) {
        setPawnPose(ctx.pitcher, "idle");
        pitcherActor.handBall.visible = st.phase === "aiming" || st.phase === "intro";
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcher();
        ctx.ball.visible = false;
      } else if (st.phase === "charging") {
        // Pitcher holds set/windup start with ball in right hand
        applyThrowPose(pitcherActor, 0.04, PITCH_THROW_RELEASE_U, true);
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcher();
        ctx.ball.visible = false;
      } else if (st.phase === "flight" && st.trajectory) {
        const step = stepPitcherDelivery(ctx, st.delivery, st.trajectory, dt, 0.04);
        st.lastSwingFlightDuration = step.liveTraj.flightDuration;

        // Batter swing (coils & swings continuously through impact; skip swing on take or HBP)
        if (
          step.released &&
          st.batterDecision &&
          st.batterDecision !== "take" &&
          st.batterDecision !== "hbp"
        ) {
          const impactTimeSec = PITCH_PRE_RELEASE_SEC + step.liveTraj.flightDuration;
          const swingU =
            RULE_ANIM_DEFAULTS.SWING_IMPACT_U +
            (st.delivery.pitchElapsed - impactTimeSec) / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
          const clampedSwingU = swingU > 0.02 ? Math.min(0.84, swingU) : 0;
          st.swingUAtPlateEnd = clampedSwingU;
          applyBatterSwingPose(ctx.batter, clampedSwingU);
        } else {
          st.swingUAtPlateEnd = 0;
          applyBatterSwingPose(ctx.batter, 0);
        }

        // Catcher tracks incoming pitch X/Y laterally in crouch
        if (!step.released) {
          resetCatcher();
          ctx.ball.visible = false;
        } else {
          const trackFactor = THREE.MathUtils.smoothstep(step.u, 0.05, step.uCatch * 0.88);
          stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, trackFactor, false, dt);

          // Ball is ONLY visible in flight after pitcher releases it from hand
          if (step.u < 1.16) {
            ctx.ball.visible = true;
            samplePitchPosition(step.liveTraj, step.u, ctx.ball.position);
            applyPitchSpinRotation(ctx.ball, step.liveTraj.pitchType, dt);
          } else {
            ctx.ball.visible = false;
          }
        }

        const isContact = st.batterDecision === "hit" || st.batterDecision === "foul";
        const notifyU = st.batterDecision === "hbp" ? 0.96 : isContact ? 1.0 : 1.15;
        if (step.released && step.u >= notifyU && !st.plateReachedNotified) {
          st.plateReachedNotified = true;
          onPlateRef.current();
        }
      } else if (st.phase === "batter-result") {
        st.resultElapsed += dt;
        setPawnPose(ctx.pitcher, "idle");
        pitcherActor.handBall.visible = false;

        // Smooth continuous batter follow-through -> hold at 0.84 -> return to idle (zero twitch)
        if (st.batterDecision === "hbp") {
          setPawnPose(ctx.batter, "idle");
          const recoil = Math.sin(Math.min(1, st.resultElapsed / 0.35) * Math.PI);
          ctx.batter.bodyPivot.rotation.set(0, 0, -0.26 * recoil);
        } else if (st.batterDecision && st.batterDecision !== "take") {
          const rawFollowU =
            st.swingUAtPlateEnd + st.resultElapsed / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
          const FOLLOW_PEAK = 0.84;
          const HOLD_SPAN = 0.32;
          const RETURN_SPAN = 0.28;
          let poseU = 0;
          if (rawFollowU < FOLLOW_PEAK) {
            poseU = rawFollowU;
          } else {
            const afterPeakSec = (rawFollowU - FOLLOW_PEAK) * RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
            if (afterPeakSec < HOLD_SPAN) {
              poseU = FOLLOW_PEAK;
            } else if (afterPeakSec < HOLD_SPAN + RETURN_SPAN) {
              const tRet = (afterPeakSec - HOLD_SPAN) / RETURN_SPAN;
              poseU = THREE.MathUtils.lerp(FOLLOW_PEAK, 1.0, tRet);
            } else {
              poseU = 0;
            }
          }
          applyBatterSwingPose(ctx.batter, poseU);
        } else {
          applyBatterSwingPose(ctx.batter, 0);
        }

        if (st.batterDecision === "hbp") {
          resetCatcher();
          const dtHit = Math.min(1, st.resultElapsed / 0.38);
          if (dtHit < 1) {
            ctx.ball.visible = true;
            const startX = st.trajectory?.targetX ?? -0.45;
            const startY = st.trajectory?.targetY ?? 0.56;
            ctx.ball.position.set(
              THREE.MathUtils.lerp(startX, startX + 0.32, dtHit),
              THREE.MathUtils.lerp(startY, 0.045, dtHit) + Math.sin(dtHit * Math.PI) * 0.16,
              THREE.MathUtils.lerp(0.02, 0.32, dtHit)
            );
          } else {
            ctx.ball.visible = false;
          }
        } else if (st.batterDecision === "hit" || st.batterDecision === "foul") {
          resetCatcher();
          const flySec = 1.25;
          const endX = st.batterDecision === "foul" ? 7.5 : Math.sin(st.aimTarget.x * 10) * 5;
          const endZ = st.batterDecision === "foul" ? -3.0 : -13.5;
          ctx.ball.visible = true;
          if (st.resultElapsed <= flySec) {
            const hu = st.resultElapsed / flySec;
            ctx.ball.position.set(
              THREE.MathUtils.lerp(0, endX, hu),
              0.54 + Math.sin(hu * Math.PI) * 3.4,
              THREE.MathUtils.lerp(STRIKE_ZONE_CONFIG.plateZ, endZ, hu)
            );
          } else {
            const bt = Math.min(1, (st.resultElapsed - flySec) / 0.65);
            ctx.ball.position.set(
              endX + (endX >= 0 ? 0.6 : -0.6) * bt,
              0.08 + Math.sin(bt * Math.PI) * 0.45 * (1 - bt * 0.5),
              endZ + (st.batterDecision === "foul" ? -0.4 : -1.2) * bt
            );
          }

          // Shared broadcast-style camera tracking (matching Game 2)
          st.camTrackingHit = true;
          const preset = getPitchingCameraPreset(containerRef.current?.clientWidth);
          stepHitBallCameraTrack({
            camera: ctx.camera,
            camLook: st.camLook,
            ballPos: ctx.ball.position,
            preset,
            dt,
            variant: "pitching-hit",
          });
        } else {
          ctx.ball.visible = false;
          if (st.trajectory) {
            const liveTraj = buildLiveTrajectory(st.trajectory, st.delivery);
            const uCatch =
              (MITT_CATCH_WORLD_Z - liveTraj.startPos[2]) /
              Math.max(0.1, liveTraj.targetZ - liveTraj.startPos[2]);
            stepCatcherTrackAndCatch(ctx, st.delivery, liveTraj, uCatch, 1, true, dt);
          } else {
            resetCatcher();
          }
        }
      } else {
        pitcherActor.handBall.visible = false;
        catcherGloveBall.visible = false;
        ctx.ball.visible = false;
      }

      if (st.umpireGesture !== "idle") {
        st.gestureElapsed += dt;
      }
      stepUmpireGesture(ctx, st.umpireGesture, st.gestureElapsed);

      projectUmpireSpeechBubble(
        bubbleRef.current,
        containerRef.current,
        ctx.camera,
        st.umpireGesture
      );
    },
  });

  const projectPointerToAim = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stateRef.current.phase !== "aiming" || !onAimChangeRef.current) return;
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    tmpPointerNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycasterRef.current.setFromCamera(tmpPointerNdc, camera);
    const hit = raycasterRef.current.ray.intersectPlane(platePlaneRef.current, tmpRayHit);
    if (!hit) return;

    const clampedX = THREE.MathUtils.clamp(
      hit.x,
      STRIKE_ZONE_CONFIG.centerX - STRIKE_ZONE_CONFIG.pitchBoundsHalfWidth,
      STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.pitchBoundsHalfWidth
    );
    const clampedY = THREE.MathUtils.clamp(
      hit.y,
      STRIKE_ZONE_CONFIG.centerY - STRIKE_ZONE_CONFIG.pitchBoundsHalfHeight,
      STRIKE_ZONE_CONFIG.centerY + STRIKE_ZONE_CONFIG.pitchBoundsHalfHeight
    );
    onAimChangeRef.current({ x: clampedX, y: clampedY });
  };

  return (
    <div className="absolute inset-0 h-full w-full">
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          if (stateRef.current.phase !== "aiming" || e.altKey) return;
          isDraggingAimRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          projectPointerToAim(e);
        }}
        onPointerMove={(e) => {
          if (!isDraggingAimRef.current || stateRef.current.phase !== "aiming") return;
          projectPointerToAim(e);
        }}
        onPointerUp={(e) => {
          if (isDraggingAimRef.current && e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          isDraggingAimRef.current = false;
        }}
        onPointerCancel={() => {
          isDraggingAimRef.current = false;
        }}
        className={`h-full w-full ${
          phase === "aiming" ? "cursor-crosshair touch-none" : ""
        }`}
      />
      <UmpireSpeechBubble ref={bubbleRef} call={umpireGesture} />
    </div>
  );
}
