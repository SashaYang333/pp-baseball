"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { setPawnPose } from "@/components/characters/3d";
import { RULE_ANIM_DEFAULTS, smoothstep01 } from "@/components/rules/3d/actorMotionPresets";
import { applyBatterSwingPose } from "@/components/rules/3d/canvas/poses";
import type { UmpireBatterSwingPlan } from "@/lib/games/aiBatter";
import { applyPitchSpinRotation, samplePitchPosition } from "@/lib/games/pitchPhysics";
import type { PitchTrajectory } from "@/lib/games/types";
import {
  buildLiveTrajectory,
  createPitchDeliveryState,
  MITT_CATCH_WORLD_Z,
  PITCH_PRE_RELEASE_SEC,
  resetCatcherPose,
  resetPitchDeliveryState,
  stepCatcherTrackAndCatch,
  stepPitcherDelivery,
  stepUmpireGesture,
} from "../shared/pitchMotion";
import {
  projectUmpireSpeechBubble,
  UmpireSpeechBubble,
} from "../shared/UmpireSpeechBubble";
import { useGameStadiumScene } from "../shared/useGameStadiumScene";

export type UmpirePhase = "intro" | "windup" | "flight" | "awaiting" | "feedback" | "won" | "lost";

interface UmpireCanvasProps {
  phase: UmpirePhase;
  trajectory: PitchTrajectory | null;
  batterSwing: UmpireBatterSwingPlan | null;
  zoneOpacity: number;
  umpireGesture: "idle" | "strike" | "ball";
  onBallCaught: () => void;
  onReady?: () => void;
}

/**
 * 3D Canvas for Game 1 (Umpire Call).
 * Single continuous timeline for pitcher windup -> release -> flight -> catcher catch,
 * realistic batter take / check-swing / whiff, and Rules-style 3D umpire call speech bubble.
 */
export function UmpireCanvas({
  phase,
  trajectory,
  batterSwing,
  zoneOpacity,
  umpireGesture,
  onBallCaught,
  onReady,
}: UmpireCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    phase,
    trajectory,
    batterSwing,
    zoneOpacity,
    currentZoneOpacity: zoneOpacity,
    umpireGesture,
    delivery: createPitchDeliveryState(),
    gestureElapsed: 0,
    caughtNotified: false,
  });

  const onCaughtRef = useRef(onBallCaught);
  useEffect(() => {
    onCaughtRef.current = onBallCaught;
  }, [onBallCaught]);

  useEffect(() => {
    const prev = stateRef.current;
    if (trajectory !== prev.trajectory) {
      resetPitchDeliveryState(prev.delivery);
      prev.caughtNotified = false;
    }
    if (umpireGesture !== prev.umpireGesture) {
      prev.gestureElapsed = 0;
    }
    prev.phase = phase;
    prev.trajectory = trajectory;
    prev.batterSwing = batterSwing;
    prev.zoneOpacity = zoneOpacity;
    prev.umpireGesture = umpireGesture;
  }, [phase, trajectory, batterSwing, zoneOpacity, umpireGesture]);

  useGameStadiumScene(containerRef, {
    mode: "umpire",
    showCatcher: true,
    showUmpire: true,
    showBatter: true,
    showStrikeZoneGrid: true,
    onReady,
    onFrame: (dt, _elapsed, ctx) => {
      const st = stateRef.current;
      const fadeRate = st.zoneOpacity < st.currentZoneOpacity ? 2.8 : 12.0;
      st.currentZoneOpacity +=
        (st.zoneOpacity - st.currentZoneOpacity) * Math.min(1, dt * fadeRate);
      if (Math.abs(st.zoneOpacity - st.currentZoneOpacity) < 0.004) {
        st.currentZoneOpacity = st.zoneOpacity;
      }
      ctx.strikeZone.setOpacity(st.currentZoneOpacity);

      const updateBatterMotion = (traj: PitchTrajectory | null, pitchElapsedSec: number) => {
        if (!traj || !st.batterSwing || st.batterSwing.action === "take") {
          applyBatterSwingPose(ctx.batter, 0);
          return;
        }

        const impactTimeSec = PITCH_PRE_RELEASE_SEC + st.batterSwing.impactU * traj.flightDuration;
        const rawSwingU =
          RULE_ANIM_DEFAULTS.SWING_IMPACT_U +
          (pitchElapsedSec - impactTimeSec) / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;

        if (st.batterSwing.action === "whiff") {
          const swingU = rawSwingU > 0.02 && rawSwingU < 0.84 ? rawSwingU : 0;
          applyBatterSwingPose(ctx.batter, swingU);
        } else {
          // Smooth check-swing strictly inside the [0.14, 0.29] coil branch (no 0.30 boundary jump):
          // coil 0.14 -> 0.29 over 0.20s, pause 0.10s, then smoothly return to 0.14 stance over 0.24s.
          const checkStartSec = impactTimeSec - 0.22;
          const tCheck = pitchElapsedSec - checkStartSec;
          const COIL_MIN = 0.14;
          const COIL_MAX = 0.29;
          let swingU = 0;
          if (tCheck > 0 && tCheck < 0.2) {
            swingU = COIL_MIN + (COIL_MAX - COIL_MIN) * smoothstep01(tCheck / 0.2);
          } else if (tCheck >= 0.2 && tCheck < 0.3) {
            swingU = COIL_MAX;
          } else if (tCheck >= 0.3 && tCheck < 0.54) {
            swingU = COIL_MAX - (COIL_MAX - COIL_MIN) * smoothstep01((tCheck - 0.3) / 0.24);
          }
          applyBatterSwingPose(ctx.batter, swingU);
        }
      };

      if (st.phase === "intro") {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = true;
        ctx.ball.visible = false;
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcherPose(ctx);
      } else if ((st.phase === "flight" || st.phase === "awaiting") && st.trajectory) {
        const step = stepPitcherDelivery(ctx, st.delivery, st.trajectory, dt);
        updateBatterMotion(st.trajectory, st.delivery.pitchElapsed);

        if (!step.released) {
          ctx.ball.visible = false;
          resetCatcherPose(ctx);
        } else {
          const trackFactor = THREE.MathUtils.smoothstep(step.u, 0.05, step.uCatch * 0.88);

          if (!st.delivery.caught && step.u < step.uCatch) {
            ctx.ball.visible = true;
            samplePitchPosition(step.liveTraj, step.u, ctx.ball.position);
            applyPitchSpinRotation(ctx.ball, step.liveTraj.pitchType, dt);
            stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, trackFactor, false, dt);
          } else {
            ctx.ball.visible = false;
            st.delivery.caught = true;
            stepCatcherTrackAndCatch(ctx, st.delivery, step.liveTraj, step.uCatch, 1, true, dt);
            if (!st.caughtNotified) {
              st.caughtNotified = true;
              onCaughtRef.current();
            }
          }
        }
      } else if (st.phase === "feedback") {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = false;
        ctx.ball.visible = false;
        applyBatterSwingPose(ctx.batter, 0);
        if (st.trajectory) {
          const liveTraj = buildLiveTrajectory(st.trajectory, st.delivery);
          const uCatch =
            (MITT_CATCH_WORLD_Z - liveTraj.startPos[2]) /
            Math.max(0.1, liveTraj.targetZ - liveTraj.startPos[2]);
          stepCatcherTrackAndCatch(ctx, st.delivery, liveTraj, uCatch, 1, true, dt);
        } else {
          resetCatcherPose(ctx);
        }
      } else {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = false;
        ctx.ball.visible = false;
        applyBatterSwingPose(ctx.batter, 0);
        resetCatcherPose(ctx);
      }

      // Umpire gestures: Strike = extend right arm up-right; Ball = head shake
      if (st.umpireGesture !== "idle") {
        st.gestureElapsed += dt;
      }
      stepUmpireGesture(ctx, st.umpireGesture, st.gestureElapsed);

      // Project 3D Rules-style Umpire Speech Bubble above umpire's head
      projectUmpireSpeechBubble(
        bubbleRef.current,
        containerRef.current,
        ctx.camera,
        st.umpireGesture
      );
    },
  });

  return (
    <div className="absolute inset-0 h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <UmpireSpeechBubble ref={bubbleRef} call={umpireGesture} />
    </div>
  );
}
