import { useImperativeHandle, type Ref, type RefObject } from "react";
import * as THREE from "three";
import type { PawnPose } from "@/components/characters/3d";
import type { HighlightedSpot } from "@/components/rules/3d/effects/fieldHighlights";
import type { createFireworksEffect } from "@/components/rules/3d/effects/fireworks";
import { updateDroppedBatToss } from "@/components/rules/3d/canvas/poses";
import {
  UMPIRE_BUBBLE_BASE,
  UMPIRE_TAIL_BASE,
  type ActiveActorHandle,
  type CameraPoseSnapshot,
} from "@/components/rules/3d/canvas/types";
import {
  applyAdaptivePullback,
  computeAdaptiveLens,
  type AdaptiveLensConfig,
  type StadiumStageHandle,
} from "@/components/shared/3d/createStadiumStage";
import {
  projectWorldPointToBadge,
  type Floating3DBadgeItem,
} from "@/components/shared/3d/Floating3DBadges";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { gameSfx } from "@/lib/games/soundEffects";
import type { QuizQuestionItem, QuizSituation } from "@/lib/quiz/types";
import {
  evaluateQuizFrame,
  situationToScoreboardState,
  type QuizPlaybackMode,
} from "./QuizActorEvaluator";
import type { createQuizGuideRenderer } from "./QuizGuideRenderer";
import type { CompiledGuide, CompiledQuizScene } from "./timelineCompiler";

export interface QuizPlaybackTelemetry {
  mode: QuizPlaybackMode;
  phase: "prompt" | "resolution";
  localSec: number;
  durationSec: number;
  activeStepIndex: number;
  paused: boolean;
  situation: QuizSituation;
}

export interface Quiz3DHandle {
  playPrompt: () => void;
  playResolution: () => void;
  playStep: (stepId: string) => void;
  seek: (phase: "prompt" | "resolution", sec: number, pauseAfter?: boolean) => void;
  setPaused: (paused: boolean) => void;
  setPlaybackRate: (rate: 0.5 | 1) => void;
  resetCamera: () => void;
  readCameraSnapshot: () => CameraPoseSnapshot | null;
}

export interface ActorBadgeMeta extends Floating3DBadgeItem {
  actorId: string;
}

export interface QuizSceneRuntime {
  stage: StadiumStageHandle;
  activeActors: ActiveActorHandle[];
  actorInitMap: Map<
    string,
    { pose: PawnPose; rotY: number; pos: [number, number, number]; hasBall: boolean }
  >;
  droppedBat: THREE.Group | null;
  highlights: {
    setStrikeZoneVisible: (visible: boolean | "prism" | "grid") => void;
    setHighlightedBases: (bases: Parameters<ReturnType<typeof import("@/components/rules/3d/effects/fieldHighlights").createFieldHighlights>["setHighlightedBases"]>[0]) => void;
    setHighlightedSpots: (spots: HighlightedSpot[]) => void;
    update: (elapsed: number) => void;
    dispose: () => void;
  };
  guides: ReturnType<typeof createQuizGuideRenderer>;
  fireworks: ReturnType<typeof createFireworksEffect>;
  baseCamPos: THREE.Vector3;
  baseCamTarget: THREE.Vector3;
  targetCamPos: THREE.Vector3;
  targetLookAt: THREE.Vector3;
  userHasDragged: boolean;
  hasInitializedCam: boolean;
  camTransition: {
    active: boolean;
    elapsed: number;
    duration: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
  };
  playback: {
    mode: QuizPlaybackMode;
    localSec: number;
    paused: boolean;
    rate: 0.5 | 1;
    inspectEndSec: number;
    lastSituationKey: string;
    lastGuidesKey: string;
    lastCelebrateStep: number;
    lastHitSoundKey: string;
    lastCatchSoundKey: string;
    lastTelemetryAt: number;
  };
  activeGuides: CompiledGuide[];
}

export const QUIZ_LENS_CONFIG: Partial<AdaptiveLensConfig> = {
  baseFov: 42,
  maxMobileFov: 50,
  refDesktopAspect: 1.28,
  baseMaxDistance: 34,
  minAspect: 0.45,
  maxGain: 2.05,
  gainExponent: 0.74,
};

export function applyQuizCameraTarget(
  runtime: QuizSceneRuntime,
  camPos: [number, number, number],
  camTarget: [number, number, number],
  forceCut = false
): void {
  const { camera, controls } = runtime.stage;
  const lens = computeAdaptiveLens(camera.aspect, QUIZ_LENS_CONFIG);
  const basePos = new THREE.Vector3(...camPos);
  const baseTgt = new THREE.Vector3(...camTarget);
  runtime.baseCamPos.copy(basePos);
  runtime.baseCamTarget.copy(baseTgt);

  const pulled = applyAdaptivePullback(basePos, baseTgt, lens.distScale, new THREE.Vector3());
  const prevTgt = runtime.targetLookAt.clone();
  runtime.targetCamPos.copy(pulled);
  runtime.targetLookAt.copy(baseTgt);
  runtime.userHasDragged = false;

  if (!runtime.hasInitializedCam || forceCut) {
    runtime.camTransition.active = false;
    camera.position.copy(pulled);
    controls.target.copy(baseTgt);
    controls.update();
    runtime.hasInitializedCam = true;
    return;
  }

  const fromPos = camera.position.clone();
  const fromTarget = controls.target.clone();
  const dPos = fromPos.distanceTo(pulled);
  const fromDir = fromPos.clone().sub(prevTgt).normalize();
  const toDir = pulled.clone().sub(baseTgt).normalize();

  if (dPos < 0.05 && fromTarget.distanceTo(baseTgt) < 0.05) {
    runtime.camTransition.active = false;
  } else if (fromDir.dot(toDir) < 0.18 || dPos > 14) {
    runtime.camTransition.active = false;
    camera.position.copy(pulled);
    controls.target.copy(baseTgt);
    controls.update();
  } else {
    runtime.camTransition.active = true;
    runtime.camTransition.elapsed = 0;
    runtime.camTransition.duration = Math.min(0.65, Math.max(0.35, 0.32 + dPos * 0.025));
    runtime.camTransition.fromPos.copy(fromPos);
    runtime.camTransition.fromTarget.copy(fromTarget);
  }
}

export function stepQuizFrame(params: {
  runtime: QuizSceneRuntime;
  compiled: CompiledQuizScene;
  dt: number;
  elapsed: number;
  now: number;
  containerWidth: number;
  containerHeight: number;
  actorBadges: readonly ActorBadgeMeta[];
  guideBadges: readonly Floating3DBadgeItem[];
  badgeEls: Record<string, HTMLDivElement | null>;
  umpireBubbleEl: HTMLDivElement | null;
  projVec: THREE.Vector3;
  spotTmp: HighlightedSpot[];
  onTelemetry?: (telemetry: QuizPlaybackTelemetry) => void;
}): void {
  const {
    runtime,
    compiled,
    dt,
    elapsed,
    now,
    containerWidth,
    containerHeight,
    actorBadges,
    guideBadges,
    badgeEls,
    umpireBubbleEl,
    projVec,
    spotTmp,
    onTelemetry,
  } = params;
  const { camera, controls, bleachers, scoreboard } = runtime.stage;

  // 1. Camera glide
  if (runtime.camTransition.active) {
    runtime.camTransition.elapsed += dt;
    const tr = runtime.camTransition;
    const u = Math.min(1, tr.elapsed / Math.max(0.01, tr.duration));
    const smooth = u * u * (3 - 2 * u);
    camera.position.lerpVectors(tr.fromPos, runtime.targetCamPos, smooth);
    controls.target.lerpVectors(tr.fromTarget, runtime.targetLookAt, smooth);
    if (u >= 1) tr.active = false;
  }

  // 2. Advance timeline playback
  const pb = runtime.playback;
  const prevLocalSec = pb.localSec;
  if (!pb.paused) {
    const stepDt = dt * pb.rate;
    if (pb.mode === "prompt_playing") {
      pb.localSec += stepDt;
      if (pb.localSec >= compiled.prompt.freezeAtSec) {
        pb.localSec = compiled.prompt.freezeAtSec;
        pb.mode = "prompt_frozen";
      }
    } else if (pb.mode === "resolution_playing") {
      const prevStepIdx = compiled.resolution.steps.findIndex(
        (st) => prevLocalSec >= st.startSec && prevLocalSec <= st.endSec
      );
      pb.localSec += stepDt;
      const nextStep = compiled.resolution.steps.find(
        (st) => pb.localSec >= st.startSec && pb.localSec <= st.endSec
      );
      if (nextStep && nextStep.index !== prevStepIdx && !runtime.userHasDragged) {
        applyQuizCameraTarget(runtime, nextStep.camera.pos, nextStep.camera.target);
      }
      if (pb.localSec >= compiled.resolution.durationSec) {
        pb.localSec = compiled.resolution.durationSec;
        pb.mode = "resolution_done";
      }
    } else if (pb.mode === "step_inspecting") {
      pb.localSec += stepDt;
      if (pb.localSec >= pb.inspectEndSec) {
        pb.localSec = pb.inspectEndSec;
        pb.paused = true;
      }
    }
  }

  // 3. Evaluate deterministic frame
  const frame = evaluateQuizFrame(
    compiled,
    pb.mode,
    pb.localSec,
    elapsed,
    runtime.activeActors,
    runtime.actorInitMap
  );

  // 4. Sound triggers during normal forward playback
  if (
    !pb.paused &&
    (pb.mode === "prompt_playing" ||
      pb.mode === "resolution_playing" ||
      pb.mode === "step_inspecting")
  ) {
    const activeBallList =
      frame.phase === "prompt" ? compiled.prompt.ballEvents : compiled.resolution.ballEvents;
    activeBallList.forEach((bev, idx) => {
      const key = `${compiled.questionId}-${frame.phase}-${idx}`;
      if (
        (bev.kind === "grounder" || bev.kind === "fly" || bev.kind === "liner") &&
        prevLocalSec < bev.startSec &&
        pb.localSec >= bev.startSec &&
        pb.lastHitSoundKey !== key
      ) {
        pb.lastHitSoundKey = key;
        gameSfx.playBatCrack(false);
      }
      if (
        (bev.kind === "throw" || bev.kind === "pitch") &&
        prevLocalSec < bev.endSec &&
        pb.localSec >= bev.endSec &&
        pb.lastCatchSoundKey !== key
      ) {
        pb.lastCatchSoundKey = key;
        gameSfx.playCatchMitt();
      }
    });
  }

  // 5. Sync visual subsystems
  runtime.guides.updateBallVisual(frame.ballVisible, frame.ballPos, dt);

  if (runtime.droppedBat) {
    if (frame.droppedBatVisible) {
      updateDroppedBatToss(runtime.droppedBat, frame.droppedBatProgress, 0, 1);
    } else {
      runtime.droppedBat.visible = false;
    }
  }

  const guidesKey = frame.activeGuides.map((g) => g.id).join("|");
  if (pb.lastGuidesKey !== guidesKey) {
    pb.lastGuidesKey = guidesKey;
    runtime.activeGuides = frame.activeGuides;
    runtime.guides.setGuides(frame.activeGuides);
    for (const item of guideBadges) {
      const el = badgeEls[item.id];
      if (el) el.style.opacity = "0";
    }
  }

  runtime.highlights.setHighlightedBases(frame.highlightBases);

  spotTmp.length = 0;
  for (const actId of frame.highlightActors) {
    const act = runtime.activeActors.find((a) => a.id === actId);
    if (act && act.rig.root.visible) {
      spotTmp.push({
        position: [act.rig.root.position.x, act.rig.root.position.y, act.rig.root.position.z],
        color:
          act.team === "defense" ? "#2563EB" : act.team === "offense" ? "#E63946" : "#1D3557",
      });
    }
  }
  runtime.highlights.setHighlightedSpots(spotTmp);

  const sitKey = `${frame.situation.inning}-${frame.situation.half}-${frame.situation.awayScore}-${frame.situation.homeScore}-${frame.situation.balls}-${frame.situation.strikes}-${frame.situation.outs}`;
  if (pb.lastSituationKey !== sitKey) {
    pb.lastSituationKey = sitKey;
    scoreboard.setState(situationToScoreboardState(frame.situation));
  }

  if (frame.celebrateActive && pb.lastCelebrateStep !== frame.activeStepIndex) {
    pb.lastCelebrateStep = frame.activeStepIndex;
    runtime.fireworks.triggerFireworks("light");
    bleachers.triggerWave();
  }

  runtime.highlights.update(elapsed);
  runtime.guides.update(elapsed);
  runtime.fireworks.update(dt);
  bleachers.update(elapsed);

  controls.update();
  runtime.stage.renderer.render(runtime.stage.scene, camera);

  // 6. Project floating HTML badges
  for (const item of actorBadges) {
    const el = badgeEls[item.id];
    if (!el) continue;
    const actor = runtime.activeActors.find((a) => a.id === item.actorId);
    if (!actor || !actor.rig.root.visible) {
      el.style.opacity = "0";
      continue;
    }
    projectWorldPointToBadge(
      el,
      actor.rig.root.position.x,
      actor.rig.root.position.y + 1.48,
      actor.rig.root.position.z,
      camera,
      containerWidth,
      containerHeight,
      projVec
    );
  }

  for (const g of frame.activeGuides) {
    if (!g.label) continue;
    const el = badgeEls[`guide-${g.id}`];
    if (!el) continue;
    const anchorPt = g.at ?? g.to ?? g.from;
    if (!anchorPt) {
      el.style.opacity = "0";
      continue;
    }
    const midPt =
      g.from && g.to
        ? [
            (g.from[0] + g.to[0]) * 0.5,
            Math.max(g.from[1], g.to[1]) + g.apex * 0.65 + 0.35,
            (g.from[2] + g.to[2]) * 0.5,
          ]
        : [anchorPt[0], anchorPt[1] + 0.55, anchorPt[2]];
    projectWorldPointToBadge(
      el,
      midPt[0],
      midPt[1],
      midPt[2],
      camera,
      containerWidth,
      containerHeight,
      projVec
    );
  }

  if (umpireBubbleEl) {
    if (frame.umpireCallText && frame.umpireCallType) {
      const ump = runtime.activeActors.find((a) => a.rig.role === "umpire");
      const ux = ump ? ump.rig.root.position.x : FIELD_COORDS.umpire.x;
      const uy = (ump ? ump.rig.root.position.y : 0) + 1.58;
      const uz = ump ? ump.rig.root.position.z : FIELD_COORDS.umpire.z;
      projectWorldPointToBadge(
        umpireBubbleEl,
        ux,
        uy,
        uz,
        camera,
        containerWidth,
        containerHeight,
        projVec,
        { showDisplay: true }
      );
      const textEl = umpireBubbleEl.querySelector<HTMLElement>("[data-badge-text]");
      const tailEl = umpireBubbleEl.querySelector<HTMLElement>("[data-badge-tail]");
      if (textEl) textEl.textContent = frame.umpireCallText;
      const bgClass =
        frame.umpireCallType === "safe"
          ? "bg-emerald-400 text-[#1D3557]"
          : frame.umpireCallType === "out"
            ? "bg-[#E63946] text-white"
            : "bg-amber-400 text-[#1D3557]";
      const tailBg =
        frame.umpireCallType === "safe"
          ? "bg-emerald-400"
          : frame.umpireCallType === "out"
            ? "bg-[#E63946]"
            : "bg-amber-400";
      umpireBubbleEl.className = `pointer-events-none absolute left-0 top-0 whitespace-nowrap ${UMPIRE_BUBBLE_BASE} ${bgClass}`;
      if (tailEl) tailEl.className = `${UMPIRE_TAIL_BASE} ${tailBg}`;
    } else {
      umpireBubbleEl.style.display = "none";
    }
  }

  // 7. Telemetry callback (~15 Hz)
  if (now - pb.lastTelemetryAt >= 66) {
    pb.lastTelemetryAt = now;
    const durationSec =
      frame.phase === "prompt" ? compiled.prompt.durationSec : compiled.resolution.durationSec;
    onTelemetry?.({
      mode: pb.mode,
      phase: frame.phase,
      localSec: pb.localSec,
      durationSec,
      activeStepIndex: frame.activeStepIndex,
      paused: pb.paused,
      situation: frame.situation,
    });
  }
}

export function useQuizPlaybackControls(
  ref: Ref<Quiz3DHandle> | undefined,
  runtimeRef: RefObject<QuizSceneRuntime | null>,
  compiledRef: RefObject<CompiledQuizScene>
): void {
  useImperativeHandle(
    ref,
    () => ({
      playPrompt: () => {
        const s = runtimeRef.current;
        const c = compiledRef.current;
        if (!s) return;
        s.fireworks.clear();
        s.stage.bleachers.setContinuousCheer(false);
        s.playback.paused = false;
        s.playback.lastCelebrateStep = -1;
        s.playback.lastHitSoundKey = "";
        s.playback.lastCatchSoundKey = "";
        if (c.prompt.mode === "static_diagram" || c.prompt.durationSec <= 0.01) {
          s.playback.mode = "prompt_frozen";
          s.playback.localSec = 0;
        } else {
          s.playback.mode = "prompt_playing";
          s.playback.localSec = 0;
        }
        applyQuizCameraTarget(s, c.defaultCamera.pos, c.defaultCamera.target);
      },
      playResolution: () => {
        const s = runtimeRef.current;
        const c = compiledRef.current;
        if (!s) return;
        s.fireworks.clear();
        s.stage.bleachers.setContinuousCheer(false);
        s.playback.mode = "resolution_playing";
        s.playback.localSec = 0;
        s.playback.paused = false;
        s.playback.lastCelebrateStep = -1;
        s.playback.lastHitSoundKey = "";
        s.playback.lastCatchSoundKey = "";
        const firstStepCam = c.resolution.steps[0]?.camera ?? c.defaultCamera;
        applyQuizCameraTarget(s, firstStepCam.pos, firstStepCam.target);
      },
      playStep: (stepId: string) => {
        const s = runtimeRef.current;
        const c = compiledRef.current;
        if (!s) return;
        const st = c.resolution.steps.find((item) => item.stepId === stepId);
        if (!st) return;
        s.fireworks.clear();
        s.stage.bleachers.setContinuousCheer(false);
        s.playback.mode = "step_inspecting";
        s.playback.localSec = st.startSec;
        s.playback.inspectEndSec = st.endSec;
        s.playback.paused = false;
        s.playback.lastCelebrateStep = -1;
        s.playback.lastHitSoundKey = "";
        s.playback.lastCatchSoundKey = "";
        applyQuizCameraTarget(s, st.camera.pos, st.camera.target);
      },
      seek: (phase, sec, pauseAfter = true) => {
        const s = runtimeRef.current;
        const c = compiledRef.current;
        if (!s) return;
        if (phase === "prompt") {
          s.playback.mode =
            sec >= c.prompt.freezeAtSec - 0.005 ? "prompt_frozen" : "prompt_playing";
          s.playback.localSec = Math.max(0, Math.min(c.prompt.durationSec, sec));
        } else {
          s.playback.mode =
            sec >= c.resolution.durationSec - 0.005 ? "resolution_done" : "resolution_playing";
          s.playback.localSec = Math.max(0, Math.min(c.resolution.durationSec, sec));
        }
        s.playback.paused = pauseAfter;
      },
      setPaused: (paused) => {
        const s = runtimeRef.current;
        if (s) s.playback.paused = paused;
      },
      setPlaybackRate: (rate) => {
        const s = runtimeRef.current;
        if (s) s.playback.rate = rate;
      },
      resetCamera: () => {
        const s = runtimeRef.current;
        const c = compiledRef.current;
        if (!s) return;
        const isRes =
          s.playback.mode === "resolution_playing" ||
          s.playback.mode === "resolution_done" ||
          s.playback.mode === "step_inspecting";
        const activeStep = isRes
          ? c.resolution.steps.find(
              (st) => s.playback.localSec >= st.startSec && s.playback.localSec <= st.endSec
            )
          : undefined;
        const cam = activeStep?.camera ?? c.defaultCamera;
        applyQuizCameraTarget(s, cam.pos, cam.target);
      },
      readCameraSnapshot: () => {
        const s = runtimeRef.current;
        if (!s) return null;
        const r = (n: number) => Math.round(n * 100) / 100;
        const { camera, controls } = s.stage;
        return {
          cameraPos: [r(camera.position.x), r(camera.position.y), r(camera.position.z)],
          cameraTarget: [r(controls.target.x), r(controls.target.y), r(controls.target.z)],
        };
      },
    }),
    [runtimeRef, compiledRef]
  );
}

export function formatQuizPlaybackLabel(
  telemetry: QuizPlaybackTelemetry | null,
  question: QuizQuestionItem | null
): string {
  if (!telemetry) return "正在加载 3D 沙盘...";
  if (telemetry.mode === "prompt_playing") return "局势演绎中...";
  if (telemetry.mode === "prompt_frozen") {
    return question?.scene.promptPhase.mode === "static_diagram"
      ? "局势站位示意 · 请作答"
      : "关键瞬间定格 · 请作答";
  }
  if (telemetry.mode === "resolution_playing" || telemetry.mode === "step_inspecting") {
    const totalSteps = question?.explanation.steps.length ?? 1;
    const curStep = Math.max(1, telemetry.activeStepIndex + 1);
    return `正解拆解 · 步骤 ${curStep}/${totalSteps}`;
  }
  return "正解演示完毕 · 点击步骤可逐拍复盘";
}
