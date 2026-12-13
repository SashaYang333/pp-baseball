"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { setPawnPose } from "@/components/characters/3d";
import { RULE_ANIM_DEFAULTS } from "@/components/rules/3d/actorMotionPresets";
import { applyBatterSwingPose, applyThrowPose } from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import { UmpireSpeechBubble } from "../shared/UmpireSpeechBubble";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { getLobbyCameraPreset, STRIKE_ZONE_CONFIG } from "@/config/games";
import {
  applyPitchSpinRotation,
  buildPitchTrajectory,
  samplePitchPosition,
} from "@/lib/games/pitchPhysics";
import type { GameId, PitchTrajectory } from "@/lib/games/types";
import { useGameStadiumScene } from "../shared/useGameStadiumScene";

interface LobbyPreviewCanvasProps {
  activeGame: GameId;
  demoActive: boolean;
  onReady?: () => void;
}

const THROW_RELEASE_U = 0.24;
const PRE_RELEASE_SEC = 0.48;
const MITT_CATCH_WORLD_Z = FIELD_COORDS.catcher.z - 0.4 - 0.052;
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

const tmpReleasePos = new THREE.Vector3();
const tmpCatchPos = new THREE.Vector3();
const tmpBubbleProj = new THREE.Vector3();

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
    demoClock: 0,
    demoLoop: 0,
    pitch: buildDemoPitch(activeGame, 0),
    fireworkTriggered: false,
    lastBubbleCall: "idle" as "idle" | "strike" | "ball",
    releasePos: new THREE.Vector3(...STRIKE_ZONE_CONFIG.pitchReleasePos),
    hasReleasePos: false,
    camInitialized: false,
    camOrbit: toOrbitCylindrical(getLobbyCameraPreset(activeGame).position),
    camLook: new THREE.Vector3(...getLobbyCameraPreset(activeGame).lookAt),
  });

  useEffect(() => {
    const st = stateRef.current;
    st.activeGame = activeGame;
    st.demoActive = demoActive;
    st.demoClock = 0;
    st.demoLoop = 0;
    st.fireworkTriggered = false;
    st.hasReleasePos = false;
    st.releasePos.set(...STRIKE_ZONE_CONFIG.pitchReleasePos);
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
      const desiredLook = new THREE.Vector3(...targetPreset.lookAt);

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

      const pitcherActor = {
        rig: ctx.pitcher,
        handBall: ctx.pitcherHandBall,
      } as unknown as ActiveActorHandle;

      const resetCatcher = () => {
        ctx.catcher.root.position.copy(FIELD_COORDS.catcher);
        setPawnPose(ctx.catcher, "idle");
        ctx.catcherGloveBall.visible = false;
      };

      const syncBubbleState = (next: "idle" | "strike" | "ball") => {
        if (st.lastBubbleCall !== next) {
          st.lastBubbleCall = next;
          setBubbleCall(next);
        }
        const bubbleEl = bubbleRef.current;
        const containerEl = containerRef.current;
        if (!bubbleEl || !containerEl) return;

        if (next === "idle") {
          bubbleEl.style.display = "none";
          bubbleEl.style.opacity = "0";
          return;
        }
        const cw = containerEl.clientWidth || 800;
        const ch = containerEl.clientHeight || 500;
        tmpBubbleProj
          .set(FIELD_COORDS.umpire.x + 0.12, 1.32, FIELD_COORDS.umpire.z)
          .project(ctx.camera);
        if (tmpBubbleProj.z > 1) {
          bubbleEl.style.display = "none";
          bubbleEl.style.opacity = "0";
        } else {
          const rawSx = (tmpBubbleProj.x * 0.5 + 0.5) * cw;
          const rawSy = (-tmpBubbleProj.y * 0.5 + 0.5) * ch;
          const sx = THREE.MathUtils.clamp(rawSx, 64, cw - 64);
          const sy = THREE.MathUtils.clamp(rawSy, 88, ch - 120);
          bubbleEl.style.display = "";
          bubbleEl.style.opacity = "1";
          bubbleEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
        }
      };

      if (!st.demoActive) {
        ctx.ball.visible = false;
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = true;
        setPawnPose(ctx.batter, "idle");
        setPawnPose(ctx.umpire, "idle");
        ctx.umpire.headGroup.rotation.set(0, 0, 0);
        resetCatcher();
        syncBubbleState("idle");
        return;
      }

      const cycleDuration = st.activeGame === "batting" ? 3.05 : 2.6;
      st.demoClock += dt;
      if (st.demoClock >= cycleDuration) {
        st.demoClock = 0;
        st.demoLoop += 1;
        st.fireworkTriggered = false;
        st.hasReleasePos = false;
        st.pitch = buildDemoPitch(st.activeGame, st.demoLoop);
      }

      const t = st.demoClock;
      const liveTraj: PitchTrajectory = {
        ...st.pitch,
        startPos: [st.releasePos.x, st.releasePos.y, st.releasePos.z],
      };
      const uCatch =
        (MITT_CATCH_WORLD_Z - liveTraj.startPos[2]) /
        Math.max(0.1, liveTraj.targetZ - liveTraj.startPos[2]);
      const flightDurationToCatch = liveTraj.flightDuration * uCatch;
      const catchTime = PRE_RELEASE_SEC + flightDurationToCatch;
      const plateTime = PRE_RELEASE_SEC + liveTraj.flightDuration;

      const shouldDemoWhiff =
        (st.activeGame === "umpire" || st.activeGame === "pitching") &&
        st.demoLoop % 3 === 2;

      const computeSwingWithHold = (postT: number, holdEndSec: number) => {
        const rawSwingU =
          RULE_ANIM_DEFAULTS.SWING_IMPACT_U + postT / RULE_ANIM_DEFAULTS.SWING_CYCLE_SEC;
        if (rawSwingU <= 0.02) return 0;
        if (rawSwingU < 0.6) return rawSwingU;
        if (postT < holdEndSec) return 0.6;
        const returnProgress = (postT - holdEndSec) / 0.24;
        return returnProgress < 1 ? 0.64 + returnProgress * (0.8 - 0.64) : 0;
      };

      if (st.activeGame === "batting") {
        applyBatterSwingPose(ctx.batter, computeSwingWithHold(t - plateTime, 0.85));
      } else if (shouldDemoWhiff) {
        applyBatterSwingPose(ctx.batter, computeSwingWithHold(t - plateTime, 0.7));
      } else {
        applyBatterSwingPose(ctx.batter, 0);
      }

      if (t < PRE_RELEASE_SEC) {
        const throwPhase = (t / PRE_RELEASE_SEC) * THROW_RELEASE_U;
        applyThrowPose(pitcherActor, throwPhase, THROW_RELEASE_U, true);
        ctx.pitcher.root.updateMatrixWorld(true);
        ctx.pitcherHandBall.getWorldPosition(tmpReleasePos);
        st.releasePos.copy(tmpReleasePos);
        st.hasReleasePos = true;

        setPawnPose(ctx.umpire, "idle");
        ctx.umpire.bodyPivot.rotation.set(0.08, 0, 0);
        ctx.umpire.headGroup.rotation.set(0, 0, 0);
        ctx.ball.visible = false;
        resetCatcher();
        syncBubbleState("idle");
      } else if (
        (st.activeGame === "batting" && t < plateTime) ||
        (st.activeGame !== "batting" && t < catchTime)
      ) {
        if (!st.hasReleasePos) {
          applyThrowPose(pitcherActor, THROW_RELEASE_U - 0.001, THROW_RELEASE_U, true);
          ctx.pitcher.root.updateMatrixWorld(true);
          ctx.pitcherHandBall.getWorldPosition(tmpReleasePos);
          st.releasePos.copy(tmpReleasePos);
          st.hasReleasePos = true;
        }

        const flightSec = t - PRE_RELEASE_SEC;
        const throwPhase = THROW_RELEASE_U + flightSec * 0.85;
        if (throwPhase < 0.68) {
          applyThrowPose(pitcherActor, throwPhase, THROW_RELEASE_U, true);
        } else {
          setPawnPose(ctx.pitcher, "idle");
          ctx.pitcherHandBall.visible = false;
        }

        const u = flightSec / liveTraj.flightDuration;
        ctx.ball.visible = true;
        samplePitchPosition(liveTraj, u, ctx.ball.position);
        applyPitchSpinRotation(ctx.ball, liveTraj.pitchType, dt);

        // Catcher tracks pitch smoothly
        samplePitchPosition(liveTraj, uCatch, tmpCatchPos);
        const trackFactor = THREE.MathUtils.smoothstep(u, 0.05, uCatch * 0.88);
        const targetRootX =
          FIELD_COORDS.catcher.x + THREE.MathUtils.clamp(tmpCatchPos.x * 0.45, -0.35, 0.35);
        setPawnPose(ctx.catcher, "action");
        ctx.catcher.root.position.x = THREE.MathUtils.lerp(
          FIELD_COORDS.catcher.x,
          targetRootX,
          trackFactor
        );
        ctx.catcher.leftHandAnchor.position.set(
          THREE.MathUtils.lerp(0.18, targetRootX - tmpCatchPos.x - 0.006, trackFactor),
          THREE.MathUtils.lerp(
            0.45,
            THREE.MathUtils.clamp(tmpCatchPos.y - 0.011, 0.16, 0.92),
            trackFactor
          ),
          THREE.MathUtils.lerp(0.38, 0.4, trackFactor)
        );
        ctx.catcherGloveBall.visible = false;
        syncBubbleState("idle");
      } else {
        setPawnPose(ctx.pitcher, "idle");
        ctx.pitcherHandBall.visible = false;

        if (st.activeGame === "batting") {
          const postT = t - plateTime;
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
          const postT = t - catchTime;
          ctx.ball.visible = false;
          samplePitchPosition(liveTraj, uCatch, tmpCatchPos);
          const targetRootX =
            FIELD_COORDS.catcher.x + THREE.MathUtils.clamp(tmpCatchPos.x * 0.45, -0.35, 0.35);
          const recoil = postT < 0.18 ? Math.sin((postT / 0.18) * Math.PI) * 0.08 : 0;
          setPawnPose(ctx.catcher, "action");
          ctx.catcher.root.position.x = targetRootX;
          ctx.catcher.leftHandAnchor.position.set(
            targetRootX - tmpCatchPos.x - 0.006,
            THREE.MathUtils.clamp(tmpCatchPos.y - 0.011, 0.16, 0.92),
            0.4 - recoil
          );
          ctx.catcherGloveBall.visible = true;

          // Umpire Strike / Ball gesture & speech bubble (a batter whiff is always Strike!)
          if (liveTraj.isStrike || shouldDemoWhiff) {
            const s = Math.min(1, postT / 0.16);
            const smooth = s * s * (3 - 2 * s);
            setPawnPose(ctx.umpire, "idle");
            ctx.umpire.headGroup.rotation.set(-0.05 * smooth, -0.42 * smooth, 0);
            ctx.umpire.bodyPivot.rotation.set(-0.06 * smooth, -0.14 * smooth, 0);
            ctx.umpire.rightHandAnchor.position.set(
              -0.38 - 0.32 * smooth,
              0.35 + 0.69 * smooth,
              0.1 + 0.14 * smooth
            );
            syncBubbleState("strike");
          } else {
            setPawnPose(ctx.umpire, "idle");
            const bt = Math.min(1, postT / 0.55);
            ctx.umpire.bodyPivot.rotation.set(0, 0, 0);
            ctx.umpire.headGroup.rotation.set(0, Math.sin(bt * Math.PI * 4) * 0.3, 0);
            syncBubbleState("ball");
          }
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
