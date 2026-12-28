"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createBat3D, setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { RULE_ANIM_DEFAULTS } from "@/components/rules/3d/actorMotionPresets";
import {
  applyBatterSwingPose,
  type BatterSwingTarget,
} from "@/components/rules/3d/canvas/poses";
import {
  BATTING_GAME_CONFIG,
  getBattingCameraPreset,
  STRIKE_ZONE_CONFIG,
} from "@/config/games";
import type { BattingEvaluation } from "@/lib/games/battingJudge";
import { isCameraDebugQueryEnabled } from "@/lib/games/cameraDebug";
import { applyPitchSpinRotation, samplePitchPosition } from "@/lib/games/pitchPhysics";
import type { PitchTrajectory } from "@/lib/games/types";
import {
  stepCameraReturnToPreset,
  stepHitBallCameraTrack,
} from "../shared/hitCamera";
import {
  createPitchDeliveryState,
  resetCatcherPose,
  resetPitchDeliveryState,
  stepCatcherTrackAndCatch,
  stepPitcherDelivery,
} from "../shared/pitchMotion";
import { UmpireSpeechBubble } from "../shared/UmpireSpeechBubble";
import { useGameStadiumScene } from "../shared/useGameStadiumScene";

export type BattingPhase = "intro" | "flight" | "hit-flight" | "won";

interface BattingCanvasProps {
  phase: BattingPhase;
  trajectory: PitchTrajectory | null;
  /** Latest pointer NDC coordinates (-1..1) for zero-latency 1:1 raycast bat tracking */
  pointerNdcRef: React.RefObject<{ x: number; y: number } | null>;
  /** Shared world (x, y) ref of the bat's sweet spot at home plate */
  batTargetRef: React.RefObject<{ x: number; y: number }>;
  /** Synchronously tests if pointer NDC hits the bat body and starts relative drag */
  tryGrabBatRef?: React.RefObject<((nx: number, ny: number) => boolean) | null>;
  isHoldingBat: boolean;
  /** Normalized swing target locked on pointer release */
  swingTarget: BatterSwingTarget | null;
  evaluation: BattingEvaluation | null;
  umpireGesture: "idle" | "strike" | "ball";
  onPitchTimeUpdate: (timingToPlateSec: number) => void;
  onPitchMissed: () => void;
  onHomeRunCleared: () => void;
  onHitSequenceComplete: () => void;
  onReady?: () => void;
}

const PLATE_AIM_Z = STRIKE_ZONE_CONFIG.plateZ + 0.04;
const PLATE_CUE_Z = STRIKE_ZONE_CONFIG.plateZ + 0.015;
const PLATE_AIM_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), -PLATE_AIM_Z);
const tmpRaycaster = new THREE.Raycaster();
const tmpNdcVec = new THREE.Vector2();
const tmpPlaneHit = new THREE.Vector3();

/**
 * Builds the aiming ghost bat by reusing the batter's `createBat3D()` model,
 * centered on the sweet spot (y = 0.49m along the 0.62m bat) with a green sweet-spot ring
 * that pulses gold when a pitch enters the ideal swing window.
 */
function createAimingBatFromPawn(): {
  root: THREE.Group;
  sweetRing: THREE.Mesh;
  sweetRingMat: THREE.MeshBasicMaterial;
} {
  const root = new THREE.Group();
  const bat = createBat3D();

  bat.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cloned = mat.clone();
        cloned.transparent = true;
        cloned.opacity = 0.52;
        cloned.depthWrite = false;
        obj.material = cloned;
      }
    }
  });

  // Orient +Y bat axis horizontally toward +X (away from right-handed batter) and center sweet spot at (0,0,0)
  bat.rotation.z = -Math.PI / 2;
  bat.position.set(-0.49, 0, 0);
  root.add(bat);

  // Green circular sweet-spot ring slightly larger than the bat barrel (radius 0.046m -> ring 0.068m)
  const ringGeom = new THREE.TorusGeometry(0.068, 0.007, 16, 40);
  const sweetRingMat = new THREE.MeshBasicMaterial({
    color: "#22c55e",
    transparent: true,
    opacity: 0.92,
    depthTest: false,
  });
  const sweetRing = new THREE.Mesh(ringGeom, sweetRingMat);
  sweetRing.position.set(0, 0, 0.02);
  root.add(sweetRing);

  return { root, sweetRing, sweetRingMat };
}

/**
 * Builds a translucent solid circle projected onto the home plate plane that follows
 * the live ball's (x, y) position in real time.
 * Radius matches `createBaseball3D(0.9)` (0.084 * 0.9 = 0.0756m) so the ball and shadow
 * appear identical in size right at the plate (perfect swing timing).
 */
function createPlateProjectionCue(): THREE.Mesh {
  const geom = new THREE.CircleGeometry(0.084 * 0.9, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.visible = false;
  return mesh;
}

export function BattingCanvas({
  phase,
  trajectory,
  pointerNdcRef,
  batTargetRef,
  tryGrabBatRef,
  isHoldingBat,
  swingTarget,
  evaluation,
  umpireGesture,
  onPitchTimeUpdate,
  onPitchMissed,
  onHomeRunCleared,
  onHitSequenceComplete,
  onReady,
}: BattingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const aimingBatRef = useRef<ReturnType<typeof createAimingBatFromPawn> | null>(null);
  const plateCueRef = useRef<THREE.Mesh | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const debugModeRef = useRef(false);

  useEffect(() => {
    debugModeRef.current = isCameraDebugQueryEnabled();
  }, []);

  useEffect(() => {
    if (!tryGrabBatRef) return;
    tryGrabBatRef.current = (nx: number, ny: number) => {
      const cam = cameraRef.current;
      if (!cam) return false;
      tmpNdcVec.set(nx, ny);
      tmpRaycaster.setFromCamera(tmpNdcVec, cam);
      if (!tmpRaycaster.ray.intersectPlane(PLATE_AIM_PLANE, tmpPlaneHit)) return false;

      const localX = tmpPlaneHit.x - batTargetRef.current.x;
      const localY = tmpPlaneHit.y - batTargetRef.current.y;
      // Hit-test along the entire bat body (knob at -0.49m to barrel tip at +0.13m, with touch padding)
      const hitsBat = localX >= -0.56 && localX <= 0.2 && Math.abs(localY) <= 0.14;
      if (!hitsBat) return false;

      dragOffsetRef.current = { x: localX, y: localY };
      return true;
    };
    return () => {
      tryGrabBatRef.current = null;
    };
  }, [batTargetRef, tryGrabBatRef]);

  const stateRef = useRef({
    phase,
    trajectory,
    isHoldingBat,
    swingTarget,
    evaluation,
    umpireGesture,
    delivery: createPitchDeliveryState(),
    hitElapsed: 0,
    gestureElapsed: 0,
    missedNotified: false,
    hrClearedNotified: false,
    hrCelebrateElapsed: 0,
    fireworkBurstCount: 0,
    hitCompleteNotified: false,
    camLook: new THREE.Vector3(...getBattingCameraPreset().lookAt),
    camFollowActive: false,
  });

  const onPitchTimeRef = useRef(onPitchTimeUpdate);
  const onPitchMissedRef = useRef(onPitchMissed);
  const onHrClearedRef = useRef(onHomeRunCleared);
  const onHitCompleteRef = useRef(onHitSequenceComplete);
  useEffect(() => {
    onPitchTimeRef.current = onPitchTimeUpdate;
    onPitchMissedRef.current = onPitchMissed;
    onHrClearedRef.current = onHomeRunCleared;
    onHitCompleteRef.current = onHitSequenceComplete;
  }, [onPitchTimeUpdate, onPitchMissed, onHomeRunCleared, onHitSequenceComplete]);

  useEffect(() => {
    const prev = stateRef.current;
    if (trajectory !== prev.trajectory) {
      resetPitchDeliveryState(prev.delivery);
      prev.missedNotified = false;
      prev.hitElapsed = 0;
      prev.hrClearedNotified = false;
      prev.hrCelebrateElapsed = 0;
      prev.fireworkBurstCount = 0;
      prev.hitCompleteNotified = false;
      prev.camFollowActive = false;
    }
    if (phase === "hit-flight" && prev.phase !== "hit-flight") {
      prev.hitElapsed = 0;
      prev.hrClearedNotified = false;
      prev.hrCelebrateElapsed = 0;
      prev.fireworkBurstCount = 0;
      prev.hitCompleteNotified = false;
      prev.camFollowActive = Boolean(evaluation && evaluation.outcome !== "whiff");
    }
    if (umpireGesture !== prev.umpireGesture) {
      prev.gestureElapsed = 0;
    }
    prev.phase = phase;
    prev.trajectory = trajectory;
    prev.isHoldingBat = isHoldingBat;
    prev.swingTarget = swingTarget;
    prev.evaluation = evaluation;
    prev.umpireGesture = umpireGesture;
  }, [phase, trajectory, isHoldingBat, swingTarget, evaluation, umpireGesture]);

  useGameStadiumScene(containerRef, {
    mode: "batting",
    showBatter: true,
    showCatcher: false,
    showUmpire: false,
    showStrikeZoneGrid: true,
    onReady,
    onFrame: (dt, elapsed, ctx) => {
      cameraRef.current = ctx.camera;
      if (!aimingBatRef.current || aimingBatRef.current.root.parent !== ctx.scene) {
        const batObj = createAimingBatFromPawn();
        ctx.scene.add(batObj.root);
        aimingBatRef.current = batObj;
      }
      if (!plateCueRef.current || plateCueRef.current.parent !== ctx.scene) {
        const cueMesh = createPlateProjectionCue();
        ctx.scene.add(cueMesh);
        plateCueRef.current = cueMesh;
      }

      const st = stateRef.current;
      const batObj = aimingBatRef.current;
      const batMesh = batObj.root;
      const plateCue = plateCueRef.current;
      ctx.strikeZone.setOpacity(0.75);
      // Sweet-spot ring stays clean green without timing flash
      batObj.sweetRingMat.color.set("#22c55e");
      batObj.sweetRing.scale.setScalar(1);
      plateCue.visible = false;

      const debugMode = debugModeRef.current;
      const preset = getBattingCameraPreset(containerRef.current?.clientWidth);

      // Helper to smoothly return camera to preset
      const lerpCameraToPreset = (speed: number) => {
        if (debugMode) return true;
        return stepCameraReturnToPreset({
          camera: ctx.camera,
          camLook: st.camLook,
          preset,
          dt,
          speed,
        });
      };

      // Sync raycasted bat position with preserved grab offset for zero-latency tracking
      const canAimBat = st.phase !== "hit-flight" && st.phase !== "won";
      const ndc = pointerNdcRef.current;
      if (ndc && st.isHoldingBat && canAimBat) {
        tmpNdcVec.set(ndc.x, ndc.y);
        tmpRaycaster.setFromCamera(tmpNdcVec, ctx.camera);
        if (tmpRaycaster.ray.intersectPlane(PLATE_AIM_PLANE, tmpPlaneHit)) {
          const maxX = STRIKE_ZONE_CONFIG.pitchBoundsHalfWidth * 0.92;
          const maxY = STRIKE_ZONE_CONFIG.pitchBoundsHalfHeight * 0.92;
          batTargetRef.current.x = THREE.MathUtils.clamp(
            tmpPlaneHit.x - dragOffsetRef.current.x,
            -maxX,
            maxX
          );
          batTargetRef.current.y = THREE.MathUtils.clamp(
            tmpPlaneHit.y - dragOffsetRef.current.y,
            STRIKE_ZONE_CONFIG.centerY - maxY,
            STRIKE_ZONE_CONFIG.centerY + maxY
          );
        }
      }

      // Aiming bat stays visible except during active swing ("hit-flight") and victory modal ("won")
      batMesh.visible = canAimBat;
      batMesh.position.set(batTargetRef.current.x, batTargetRef.current.y, PLATE_AIM_Z);
      batMesh.scale.setScalar(st.isHoldingBat ? 1.05 : 0.96);

      if (st.phase === "intro") {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = true;
        ctx.ball.visible = false;
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcherPose(ctx);
        lerpCameraToPreset(8);
      } else if (st.phase === "flight" && st.trajectory) {
        const step = stepPitcherDelivery(ctx, st.delivery, st.trajectory, dt);
        if (!debugMode) {
          lerpCameraToPreset(8);
        }

        // Batter loads into coil while player holds to aim
        const holdTarget: BatterSwingTarget = {
          normX: (batTargetRef.current.x - STRIKE_ZONE_CONFIG.centerX) / STRIKE_ZONE_CONFIG.halfWidth,
          normY: (batTargetRef.current.y - STRIKE_ZONE_CONFIG.centerY) / STRIKE_ZONE_CONFIG.halfHeight,
        };
        applyBatterSwingPose(ctx.batter, st.isHoldingBat ? 0.22 : 0, holdTarget);

        if (!step.released) {
          ctx.ball.visible = false;
          resetCatcherPose(ctx);
        } else {
          const timingToPlateSec = step.flightSec - step.liveTraj.flightDuration;
          onPitchTimeRef.current(timingToPlateSec);

          const trackFactor = THREE.MathUtils.smoothstep(step.u, 0.05, step.uCatch * 0.88);
          if (!st.delivery.caught && step.u < step.uCatch) {
            ctx.ball.visible = true;
            samplePitchPosition(step.liveTraj, step.u, ctx.ball.position);
            applyPitchSpinRotation(ctx.ball, step.liveTraj.pitchType, dt);

            // Perspective projection from camera through ball onto the home-plate plane
            if (step.u <= 1.04 && ctx.ball.position.z < ctx.camera.position.z - 0.05) {
              const tProj =
                (PLATE_CUE_Z - ctx.camera.position.z) /
                (ctx.ball.position.z - ctx.camera.position.z);
              plateCue.visible = true;
              plateCue.position.set(
                THREE.MathUtils.lerp(ctx.camera.position.x, ctx.ball.position.x, tProj),
                THREE.MathUtils.lerp(ctx.camera.position.y, ctx.ball.position.y, tProj),
                PLATE_CUE_Z
              );
            }

            stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, trackFactor, false, dt);
          } else {
            ctx.ball.visible = false;
            st.delivery.caught = true;
            stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, 1, true, dt);
            if (!st.missedNotified) {
              st.missedNotified = true;
              onPitchMissedRef.current();
            }
          }
        }
      } else if (st.phase === "hit-flight" && st.evaluation) {
        st.hitElapsed += dt;

        // Finish pitcher follow-through if still mid-throw
        if (st.trajectory) {
          const step = stepPitcherDelivery(ctx, st.delivery, st.trajectory, dt);
          // Multi-angle batter swing starting right from coil (0.28 -> 0.80); celebrate after HR swing
          const swingU = 0.28 + st.hitElapsed / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
          if (st.evaluation.outcome === "homerun" && swingU >= 0.72) {
            if (ctx.batter.pose !== "celebrate") {
              setPawnPose(ctx.batter, "celebrate");
            }
            updatePawnAnimation(ctx.batter, elapsed);
          } else {
            applyBatterSwingPose(ctx.batter, swingU < 0.82 ? swingU : 0, st.swingTarget ?? undefined);
          }

          if (st.evaluation.outcome === "whiff") {
            if (!step.released) {
              ctx.ball.visible = false;
              resetCatcherPose(ctx);
            } else if (!st.delivery.caught && step.u < step.uCatch) {
              ctx.ball.visible = true;
              samplePitchPosition(step.liveTraj, step.u, ctx.ball.position);
              applyPitchSpinRotation(ctx.ball, step.liveTraj.pitchType, dt);
              if (step.u <= 1.04 && ctx.ball.position.z < ctx.camera.position.z - 0.05) {
                const tProj =
                  (PLATE_CUE_Z - ctx.camera.position.z) /
                  (ctx.ball.position.z - ctx.camera.position.z);
                plateCue.visible = true;
                plateCue.position.set(
                  THREE.MathUtils.lerp(ctx.camera.position.x, ctx.ball.position.x, tProj),
                  THREE.MathUtils.lerp(ctx.camera.position.y, ctx.ball.position.y, tProj),
                  PLATE_CUE_Z
                );
              }
              const trackFactor = THREE.MathUtils.smoothstep(step.u, 0.05, step.uCatch * 0.88);
              stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, trackFactor, false, dt);
            } else {
              ctx.ball.visible = false;
              st.delivery.caught = true;
              stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, 1, true, dt);
            }
            // Wait until the full pitch delivery finishes (ball caught + brief settle) AND swing finishes
            if (
              st.delivery.caught &&
              st.delivery.catchElapsed >= 0.45 &&
              st.hitElapsed >= 0.9 &&
              !st.hitCompleteNotified
            ) {
              st.hitCompleteNotified = true;
              onHitCompleteRef.current();
            }
          } else {
            // Batted ball in flight + realistic ground bounce & deceleration roll (keep catcher pose)
            ctx.catcherGloveBall.visible = false;
            const flyDuration = st.evaluation.flyDuration;
            const [tx, ty, tz] = st.evaluation.hitTarget;
            const startX = batTargetRef.current.x;
            const startY = batTargetRef.current.y;
            const startZ = STRIKE_ZONE_CONFIG.plateZ;

            ctx.ball.visible = true;
            if (st.hitElapsed <= flyDuration) {
              const hu = st.hitElapsed / flyDuration;
              ctx.ball.position.set(
                THREE.MathUtils.lerp(startX, tx, hu),
                THREE.MathUtils.lerp(startY, ty, hu) +
                  Math.sin(hu * Math.PI) * st.evaluation.arcPeakY,
                THREE.MathUtils.lerp(startZ, tz, hu)
              );
              ctx.ball.rotation.x -= dt * 34;
            } else {
              const bt = st.hitElapsed - flyDuration;
              const damp = 2.6;
              const rollFactor = (1 - Math.exp(-bt * damp)) / damp;
              const vx = ((tx - startX) / flyDuration) * 0.42;
              const vz = ((tz - startZ) / flyDuration) * 0.42;

              const firstBounceH =
                st.evaluation.outcome === "homerun"
                  ? 0.95
                  : st.evaluation.outcome === "foul"
                    ? 0.7
                    : 0.55;
              let bounceY = 0;
              if (bt < 0.34) {
                bounceY = Math.sin((bt / 0.34) * Math.PI) * firstBounceH;
              } else if (bt < 0.56) {
                bounceY = Math.sin(((bt - 0.34) / 0.22) * Math.PI) * (firstBounceH * 0.42);
              } else if (bt < 0.7) {
                bounceY = Math.sin(((bt - 0.56) / 0.14) * Math.PI) * (firstBounceH * 0.15);
              }

              ctx.ball.position.set(
                tx + vx * rollFactor,
                ty + bounceY,
                tz + vz * rollFactor
              );
              ctx.ball.rotation.x -= dt * 26 * Math.exp(-bt * 3.0);
            }

            // Detect Home Run clearing the outfield wall -> trigger multi-burst HR celebration
            if (
              st.evaluation.outcome === "homerun" &&
              !st.hrClearedNotified &&
              Math.hypot(ctx.ball.position.x, ctx.ball.position.z) >=
                BATTING_GAME_CONFIG.outfieldWallRadius
            ) {
              st.hrClearedNotified = true;
              st.hrCelebrateElapsed = 0;
              st.fireworkBurstCount = 1;
              ctx.fireworks.triggerFireworks("normal");
              onHrClearedRef.current();
            }

            if (st.hrClearedNotified) {
              st.hrCelebrateElapsed += dt;
              if (st.fireworkBurstCount === 1 && st.hrCelebrateElapsed >= 0.36) {
                st.fireworkBurstCount = 2;
                ctx.fireworks.triggerFireworks("normal");
              } else if (st.fireworkBurstCount === 2 && st.hrCelebrateElapsed >= 0.72) {
                st.fireworkBurstCount = 3;
                ctx.fireworks.triggerFireworks("normal");
              }
            }

            // HR: wide elevated side-stand broadcast angle; Single/Foul: gentle pan & slight zoom
            const isHr = st.evaluation.outcome === "homerun";
            const settleEnd = flyDuration + (isHr ? 0.75 : 0.35);
            if (st.camFollowActive && !debugMode) {
              if (st.hitElapsed < 0.14) {
                // Brief pause at contact to show full bat-ball impact
              } else if (st.hitElapsed < settleEnd) {
                stepHitBallCameraTrack({
                  camera: ctx.camera,
                  camLook: st.camLook,
                  ballPos: ctx.ball.position,
                  preset,
                  dt,
                  variant: isHr ? "batting-hr" : "batting-hit",
                  targetX: tx,
                });
              } else {
                const resetDone = lerpCameraToPreset(6.5);
                if ((resetDone || st.hitElapsed >= settleEnd + 0.65) && !st.hitCompleteNotified) {
                  st.hitCompleteNotified = true;
                  onHitCompleteRef.current();
                }
              }
            } else if (st.hitElapsed >= settleEnd && !st.hitCompleteNotified) {
              st.hitCompleteNotified = true;
              onHitCompleteRef.current();
            }
          }
        }
      } else {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = false;
        ctx.ball.visible = false;
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcherPose(ctx);
        lerpCameraToPreset(6.5);
      }

      // Umpire & bubble hidden while showUmpire is false
      const bubbleEl = bubbleRef.current;
      if (bubbleEl) {
        bubbleEl.style.display = "none";
        bubbleEl.style.opacity = "0";
      }
    },
  });

  return (
    <div className="absolute inset-0 h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <UmpireSpeechBubble ref={bubbleRef} call={umpireGesture} />
    </div>
  );
}
