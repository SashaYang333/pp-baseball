"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { setPawnPose } from "@/components/characters/3d";
import { RULE_ANIM_DEFAULTS } from "@/components/rules/3d/actorMotionPresets";
import { applyBatterSwingPose } from "@/components/rules/3d/canvas/poses";
import { getLobbyCameraPreset } from "@/config/games";
import { applyPitchSpinRotation, buildPitchTrajectory, samplePitchPosition } from "@/lib/games/pitchPhysics";
import type { GameId, PitchTrajectory } from "@/lib/games/types";
import {
  createPitchDeliveryState,
  resetCatcherPose,
  resetPitchDeliveryState,
  stepCatcherTrackAndCatch,
  stepPitcherDelivery,
  stepUmpireGesture,
} from "../shared/pitchMotion";
import { projectUmpireSpeechBubble, UmpireSpeechBubble } from "../shared/UmpireSpeechBubble";
import { useGameStadiumScene } from "../shared/useGameStadiumScene";

interface LobbyPreviewCanvasProps {
  activeGame: GameId;
  demoActive: boolean;
  onReady?: () => void;
}

const ORBIT_PIVOT_X = 0;
const ORBIT_PIVOT_Z = -2.0;

function toOrbitCylindrical(pos: readonly [number, number, number]) {
  const dx = pos[0] - ORBIT_PIVOT_X;
  const dz = pos[2] - ORBIT_PIVOT_Z;
  return {
    angle: Math.atan2(dx, dz),
    radius: Math.hypot(dx, dz),
    y: pos[1],
  };
}

const tmpDesiredLook = new THREE.Vector3();

function buildDemoPitch(gameId: GameId, loopIdx: number): PitchTrajectory {
  const step = loopIdx % 3;
  if (gameId === "batting") {
    return buildPitchTrajectory({ pitchType: "four-seam", targetX: 0.0, targetY: 0.56 });
  }
  if (gameId === "pitching") {
    if (step === 1) {
      return buildPitchTrajectory({ pitchType: "slider", targetX: 0.42, targetY: 0.42 });
    }
    if (step === 2) {
      // Whiff chase pitch (low/outside slider)
      return buildPitchTrajectory({ pitchType: "slider", targetX: 0.36, targetY: 0.34 });
    }
    return buildPitchTrajectory({ pitchType: "curve", targetX: -0.15, targetY: 0.5 });
  }
  if (step === 1) {
    return buildPitchTrajectory({ pitchType: "slider", targetX: 0.44, targetY: 0.46 });
  }
  if (step === 2) {
    // Whiff chase pitch (late-breaking splitter)
    return buildPitchTrajectory({ pitchType: "splitter", targetX: 0.12, targetY: 0.24 });
  }
  return buildPitchTrajectory({ pitchType: "slider", targetX: 0.14, targetY: 0.56 });
}

function computeSwingWithHold(postT: number, holdEndSec: number) {
  const rawSwingU =
    RULE_ANIM_DEFAULTS.SWING_IMPACT_U + postT / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
  if (rawSwingU <= 0.02) return 0;
  if (rawSwingU < 0.6) return rawSwingU;
  if (postT < holdEndSec) return 0.6;
  const returnProgress = (postT - holdEndSec) / 0.24;
  return returnProgress < 1 ? 0.64 + returnProgress * (0.8 - 0.64) : 0;
}

/**
 * Live 3D background preview for the PS5-style lobby.
 * Smoothly interpolates camera to the selected game's vantage point,
 * and plays a looping 3D gameplay demo when `demoActive` is true.
 */
export function LobbyPreviewCanvas({
  activeGame,
  demoActive,
  onReady,
}: LobbyPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [bubbleCall, setBubbleCall] = useState<"idle" | "strike" | "ball">("idle");

  const stateRef = useRef({
    activeGame,
    demoActive,
    demoLoop: 0,
    pitch: buildDemoPitch(activeGame, 0),
    delivery: createPitchDeliveryState(),
    fireworkTriggered: false,
    lastBubbleCall: "idle" as "idle" | "strike" | "ball",
    camInitialized: false,
    camOrbit: toOrbitCylindrical(getLobbyCameraPreset(activeGame).position),
    camLook: new THREE.Vector3(...getLobbyCameraPreset(activeGame).lookAt),
  });

  useEffect(() => {
    const st = stateRef.current;
    st.activeGame = activeGame;
    st.demoActive = demoActive;
    st.demoLoop = 0;
    st.fireworkTriggered = false;
    resetPitchDeliveryState(st.delivery);
    st.pitch = buildDemoPitch(activeGame, 0);
    if (st.lastBubbleCall !== "idle") {
      st.lastBubbleCall = "idle";
      setBubbleCall("idle");
    }
  }, [activeGame, demoActive]);

  useGameStadiumScene(containerRef, {
    mode: "lobby",
    showStrikeZoneGrid: true,
    onReady,
    onFrame: (dt, _elapsed, ctx) => {
      const st = stateRef.current;
      const targetPreset = getLobbyCameraPreset(
        st.activeGame,
        containerRef.current?.clientWidth
      );
      const desiredOrbit = toOrbitCylindrical(targetPreset.position);
      const desiredLook = tmpDesiredLook.set(...targetPreset.lookAt);

      if (!st.camInitialized) {
        st.camInitialized = true;
        st.camOrbit = { ...desiredOrbit };
        st.camLook.copy(desiredLook);
        ctx.camera.position.set(...targetPreset.position);
        ctx.camera.lookAt(desiredLook);
        if (ctx.camera.fov !== targetPreset.fov) {
          ctx.camera.fov = targetPreset.fov;
          ctx.camera.updateProjectionMatrix();
        }
      } else {
        const camAlpha = 1 - Math.exp(-4.5 * dt);
        st.camOrbit.angle = THREE.MathUtils.lerp(st.camOrbit.angle, desiredOrbit.angle, camAlpha);
        st.camOrbit.radius = THREE.MathUtils.lerp(st.camOrbit.radius, desiredOrbit.radius, camAlpha);
        st.camOrbit.y = THREE.MathUtils.lerp(st.camOrbit.y, desiredOrbit.y, camAlpha);
        st.camLook.lerp(desiredLook, camAlpha);

        ctx.camera.position.set(
          ORBIT_PIVOT_X + Math.sin(st.camOrbit.angle) * st.camOrbit.radius,
          st.camOrbit.y,
          ORBIT_PIVOT_Z + Math.cos(st.camOrbit.angle) * st.camOrbit.radius
        );
        ctx.camera.lookAt(st.camLook);
        if (Math.abs(ctx.camera.fov - targetPreset.fov) > 0.05) {
          ctx.camera.fov = THREE.MathUtils.lerp(
            ctx.camera.fov,
            targetPreset.fov,
            camAlpha
          );
          ctx.camera.updateProjectionMatrix();
        }
      }

      ctx.strikeZone.setOpacity(st.demoActive ? 0.85 : 0.45);

      const syncBubbleState = (next: "idle" | "strike" | "ball") => {
        if (st.lastBubbleCall !== next) {
          st.lastBubbleCall = next;
          setBubbleCall(next);
        }
        projectUmpireSpeechBubble(
          bubbleRef.current,
          containerRef.current,
          ctx.camera,
          next
        );
      };

      if (!st.demoActive) {
        ctx.ball.visible = false;
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = true;
        setPawnPose(ctx.batter, "idle");
        stepUmpireGesture(ctx, "idle", 0);
        resetCatcherPose(ctx);
        syncBubbleState("idle");
        return;
      }

      const cycleDuration = st.activeGame === "batting" ? 3.05 : 2.6;
      if (st.delivery.pitchElapsed + dt >= cycleDuration) {
        resetPitchDeliveryState(st.delivery);
        st.demoLoop += 1;
        st.fireworkTriggered = false;
        st.pitch = buildDemoPitch(st.activeGame, st.demoLoop);
      }

      const step = stepPitcherDelivery(ctx, st.delivery, st.pitch, dt);
      const shouldDemoWhiff =
        (st.activeGame === "umpire" || st.activeGame === "pitching") &&
        st.demoLoop % 3 === 2;

      const postPlateT = step.released ? step.flightSec - step.liveTraj.flightDuration : -1;
      if (st.activeGame === "batting") {
        applyBatterSwingPose(ctx.batter, computeSwingWithHold(postPlateT, 0.85));
      } else if (shouldDemoWhiff) {
        applyBatterSwingPose(ctx.batter, computeSwingWithHold(postPlateT, 0.7));
      } else {
        applyBatterSwingPose(ctx.batter, 0);
      }

      if (!step.released) {
        setPawnPose(ctx.umpire, "idle");
        ctx.umpire.bodyPivot.rotation.set(0.08, 0, 0);
        ctx.umpire.headGroup.rotation.set(0, 0, 0);
        ctx.ball.visible = false;
        resetCatcherPose(ctx);
        syncBubbleState("idle");
      } else if (
        (st.activeGame === "batting" && step.u < 1) ||
        (st.activeGame !== "batting" && step.u < step.uCatch)
      ) {
        ctx.ball.visible = true;
        samplePitchPosition(step.liveTraj, step.u, ctx.ball.position);
        applyPitchSpinRotation(ctx.ball, step.liveTraj.pitchType, dt);

        const trackFactor = THREE.MathUtils.smoothstep(step.u, 0.05, step.uCatch * 0.88);
        stepCatcherTrackAndCatch(
          ctx,
          st.delivery,
          step.liveTraj,
          step.uCatch,
          trackFactor,
          false,
          dt
        );
        syncBubbleState("idle");
      } else {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = false;

        if (st.activeGame === "batting") {
          const postT = step.flightSec - step.liveTraj.flightDuration;
          // Keep catcher in current crouch/tracking pose rather than snapping back immediately
          ctx.catcherGloveBall.visible = false;
          syncBubbleState("idle");
          const hitU = Math.min(1, postT / 1.45);
          ctx.ball.visible = true;
          ctx.ball.position.set(
            THREE.MathUtils.lerp(0, 3.5, hitU),
            0.54 + Math.sin(hitU * Math.PI) * 6.5 + hitU * 1.2,
            THREE.MathUtils.lerp(0, -22, hitU)
          );
          if (!st.fireworkTriggered && postT >= 0.25) {
            st.fireworkTriggered = true;
            ctx.fireworks.triggerFireworks("light");
          }
        } else {
          const postT = step.flightSec - step.liveTraj.flightDuration * step.uCatch;
          ctx.ball.visible = false;
          stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, 1, true, dt);

          // Umpire Strike / Ball gesture & speech bubble (a batter whiff is always Strike!)
          const callGesture = step.liveTraj.isStrike || shouldDemoWhiff ? "strike" : "ball";
          stepUmpireGesture(ctx, callGesture, postT);
          syncBubbleState(callGesture);
        }
      }
    },
  });

  return (
    <div className="absolute inset-0 h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <UmpireSpeechBubble ref={bubbleRef} call={bubbleCall} />
    </div>
  );
}
