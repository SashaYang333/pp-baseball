import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { PAWN_MODEL_HMR_KEY } from "@/components/characters/3d";
import {
  EFFECTS_HMR_KEY,
  createStadiumEffects3D,
} from "@/components/rules/3d/StadiumEffects";
import {
  projectFloatingBadges,
  updateCameraMotion,
} from "@/components/rules/3d/canvas/frameUpdates";
import { syncActorsWithBall } from "@/components/rules/3d/canvas/sync/syncActorsWithBall";
import type {
  FloatingBadgeItem,
  SceneController,
} from "@/components/rules/3d/canvas/types";
import {
  applyAdaptivePullback,
  createStadiumStage,
  type StadiumStageHandle,
} from "@/components/shared/3d/createStadiumStage";
import { STADIUM_HMR_KEY } from "@/components/stadium/3d/StadiumField";
import type { GlossaryTerm, StadiumSceneJson } from "@/data/glossary";
import { disposeObject3D } from "@/lib/three/dispose";
import {
  createPitchLabRuntime,
  setupPitchLabMode,
  stepPitchLabFrame,
  type PitchLabCameraAngle,
  type PitchLabRuntime,
} from "./controllers/pitchLabController";
import {
  setupScoreboardMode,
  updateScoreboardDisplay,
} from "./controllers/scoreboardController";
import {
  createGlossarySceneController,
  resetGlossaryStageState,
  setupStadiumSceneMode,
  stepLegacyStadiumFrame,
  transitionGlossaryCamera,
} from "./controllers/stadiumTimelineController";
import type { StatSliderValues } from "./scoreboardAnalytics";
import type { TimelinePlayRuntime } from "./timeline/timelinePlayEngine";

export type { PitchLabCameraAngle };

interface UseGlossary3DSceneParams {
  term: GlossaryTerm;
  scene?: StadiumSceneJson;
  claimId?: number;
  paused?: boolean;
  replayTrigger: number;
  pitchLabAngle: PitchLabCameraAngle;
  pitchLabSlowMo: boolean;
  statSliders: StatSliderValues;
  badgeItems: FloatingBadgeItem[];
  badgeElsRef: MutableRefObject<Record<string, HTMLDivElement | null>>;
  enableWheelZoom?: boolean;
  onReady?: (readyKey: string) => void;
  onError?: (err: unknown) => void;
}

export function useGlossary3DScene({
  term,
  scene: stageScene,
  claimId = 0,
  paused = false,
  replayTrigger,
  pitchLabAngle,
  pitchLabSlowMo,
  statSliders,
  badgeItems,
  badgeElsRef,
  enableWheelZoom = false,
  onReady,
  onError,
}: UseGlossary3DSceneParams) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<StadiumStageHandle | null>(null);
  const sceneCtrlRef = useRef<SceneController | null>(null);
  const pitchLabRef = useRef<PitchLabRuntime | null>(null);
  const timelineRuntimeRef = useRef<TimelinePlayRuntime | null>(null);
  const lastHmrRef = useRef<{ stadium: object; pawn: object; effects: object } | null>(null);
  const webglUnavailableRef = useRef(false);
  const stageModeRef = useRef<NonNullable<GlossaryTerm["stage"]>["mode"]>(
    term.stage?.mode ?? "stadium"
  );
  const isStaticView = Boolean(
    term.stage?.mode === "scoreboard" && term.stage.staticView
  );
  const isStaticViewRef = useRef(isStaticView);
  const enableWheelZoomRef = useRef(enableWheelZoom);
  const isPausedRef = useRef(paused);
  const lastClaimIdRef = useRef<number | null>(null);
  const pendingReadyKeyRef = useRef<string | null>(null);
  const readyFramesRef = useRef(0);

  const termRef = useRef(term);
  const stageSceneRef = useRef(stageScene);
  const statSlidersRef = useRef(statSliders);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const badgeItemsRef = useRef<FloatingBadgeItem[]>(badgeItems);
  const pitchSlowMoRef = useRef(pitchLabSlowMo);
  const frameSyncRef = useRef(syncActorsWithBall);

  useEffect(() => {
    termRef.current = term;
    stageSceneRef.current = stageScene;
    statSlidersRef.current = statSliders;
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
    badgeItemsRef.current = badgeItems;
    frameSyncRef.current = syncActorsWithBall;
  });

  useEffect(() => {
    isStaticViewRef.current = isStaticView;
    const ctrl = sceneCtrlRef.current;
    if (ctrl) {
      ctrl.controls.enabled = !isStaticView;
      ctrl.controls.enableRotate = !isStaticView;
      ctrl.controls.enablePan = !isStaticView;
      ctrl.controls.enableZoom = !isStaticView && enableWheelZoomRef.current;
    }
  }, [isStaticView]);

  useEffect(() => {
    enableWheelZoomRef.current = enableWheelZoom;
    if (sceneCtrlRef.current) {
      sceneCtrlRef.current.controls.enableZoom =
        !isStaticViewRef.current && enableWheelZoom;
    }
  }, [enableWheelZoom]);

  useEffect(() => {
    isPausedRef.current = paused;
    if (paused) {
      pendingReadyKeyRef.current = null;
      readyFramesRef.current = 0;
    }
    stageRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    pitchSlowMoRef.current = pitchLabSlowMo;
    if (pitchLabRef.current) {
      pitchLabRef.current.slowMo = pitchLabSlowMo;
    }
  }, [pitchLabSlowMo]);

  // 1. Initialize persistent WebGL stadium stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const projVec = new THREE.Vector3();
    const tmpBallPos = new THREE.Vector3();

    const flushPendingReady = () => {
      if (pendingReadyKeyRef.current !== null) {
        const readyKey = pendingReadyKeyRef.current;
        pendingReadyKeyRef.current = null;
        onReadyRef.current?.(readyKey);
      }
    };

    const { stage, dispose } = createStadiumStage(container, {
      initialCameraPosition: [0, 11, 10],
      minDistance: 1.8,
      lensConfig: { baseMaxDistance: 48 },
      controls: {
        enabled: !isStaticViewRef.current,
        enableRotate: !isStaticViewRef.current,
        enablePan: !isStaticViewRef.current,
        enableZoom: !isStaticViewRef.current && enableWheelZoomRef.current,
      },
      initialPaused: isPausedRef.current,
      onUserDragStart: () => {
        if (sceneCtrlRef.current) {
          sceneCtrlRef.current.userHasDragged = true;
          sceneCtrlRef.current.camTransition.active = false;
          sceneCtrlRef.current.cameraIntro.active = false;
        }
      },
      onContextLost: flushPendingReady,
      onError: (err) => onErrorRef.current?.(err),
      onResize: (_w, _h, aspect, lens, activeStage) => {
        const ctrl = sceneCtrlRef.current;
        if (!ctrl || !ctrl.hasInitializedCam) return;
        const pull = ctrl.hasExplicitMobileOverride && aspect >= 1 ? 1 : lens.distScale;
        applyAdaptivePullback(ctrl.baseCamPos, ctrl.baseCamTarget, pull, ctrl.targetCamPos);
        activeStage.controls.maxDistance = Math.max(
          lens.maxDistance,
          ctrl.targetCamPos.distanceTo(ctrl.targetLookAt) * 1.45
        );
        if (!ctrl.userHasDragged && !ctrl.cameraIntro.active) {
          ctrl.camTransition.active = false;
          activeStage.camera.position.copy(ctrl.targetCamPos);
          activeStage.controls.target.copy(ctrl.targetLookAt);
          activeStage.controls.update();
        }
      },
      onFrame: ({ dt, elapsed, stage: activeStage }) => {
        const ctrl = sceneCtrlRef.current;
        const pitchLab = pitchLabRef.current;

        if (ctrl) {
          updateCameraMotion(ctrl, dt);
          ctrl.bleachers.update(elapsed);

          if (stageModeRef.current === "pitch-lab" && pitchLab && pitchLab.trajectory) {
            stepPitchLabFrame(ctrl, pitchLab, dt, tmpBallPos);
            ctrl.effects.update(dt, elapsed);
          } else if (stageModeRef.current === "stadium" && timelineRuntimeRef.current) {
            ctrl.effects.update(dt, elapsed);
            timelineRuntimeRef.current.update(dt, elapsed, ctrl, badgeElsRef.current);
          } else {
            stepLegacyStadiumFrame({
              ctrl,
              dt,
              elapsed,
              badgeItems: badgeItemsRef.current,
              badgeEls: badgeElsRef.current,
              syncActors: frameSyncRef.current,
            });
          }
        }

        activeStage.controls.update();
        activeStage.renderer.render(activeStage.scene, activeStage.camera);

        projectFloatingBadges(
          ctrl,
          activeStage.camera,
          container,
          badgeItemsRef.current,
          badgeElsRef.current,
          projVec
        );

        if (ctrl && pendingReadyKeyRef.current !== null) {
          readyFramesRef.current += 1;
          if (readyFramesRef.current >= 2) {
            flushPendingReady();
          }
        }
      },
    });

    if (!stage) {
      webglUnavailableRef.current = true;
      const errRaf = requestAnimationFrame(flushPendingReady);
      return () => {
        cancelAnimationFrame(errRaf);
        dispose();
        webglUnavailableRef.current = false;
      };
    }

    webglUnavailableRef.current = false;
    stageRef.current = stage;

    const effects = createStadiumEffects3D();
    stage.effectsGroup.add(effects.group);

    pitchLabRef.current = createPitchLabRuntime(stage.scene, pitchSlowMoRef.current);
    sceneCtrlRef.current = createGlossarySceneController(stage, effects);
    lastHmrRef.current = {
      stadium: STADIUM_HMR_KEY,
      pawn: PAWN_MODEL_HMR_KEY,
      effects: EFFECTS_HMR_KEY,
    };

    return () => {
      effects.dispose();
      dispose();
      stageRef.current = null;
      sceneCtrlRef.current = null;
      pitchLabRef.current = null;
      timelineRuntimeRef.current = null;
      lastHmrRef.current = null;
      pendingReadyKeyRef.current = null;
      readyFramesRef.current = 0;
      webglUnavailableRef.current = false;
    };
  }, [badgeElsRef]);

  // 2. Rebuild stadium & effects ONLY when HMR actually invalidates module keys (skips initial mount)
  const hmrStadium = STADIUM_HMR_KEY;
  const hmrPawn = PAWN_MODEL_HMR_KEY;
  const hmrEffects = EFFECTS_HMR_KEY;

  useEffect(() => {
    const prev = lastHmrRef.current;
    if (
      prev &&
      Object.is(prev.stadium, hmrStadium) &&
      Object.is(prev.pawn, hmrPawn) &&
      Object.is(prev.effects, hmrEffects)
    ) {
      return;
    }
    lastHmrRef.current = { stadium: hmrStadium, pawn: hmrPawn, effects: hmrEffects };
    const ctrl = sceneCtrlRef.current;
    const stage = stageRef.current;
    if (!ctrl || !stage) return;

    const rebuilt = stage.rebuildStadium();
    ctrl.bleachers = rebuilt.bleachers;
    ctrl.scoreboard = rebuilt.scoreboard;

    ctrl.effects.dispose();
    disposeObject3D(ctrl.effectsGroup, { removeChildren: true });
    const effects = createStadiumEffects3D();
    ctrl.effectsGroup.add(effects.group);
    ctrl.effects = effects;
  }, [hmrStadium, hmrPawn, hmrEffects]);

  // 3. Rebuild active term / case / pitch-lab scene on term, scene, claim, replay, or angle change
  useEffect(() => {
    const currentTerm = termRef.current;
    const currentStageScene = stageSceneRef.current;
    const activeKey = `${claimId}:${term.id}`;
    if (webglUnavailableRef.current && !paused) {
      const errRaf = requestAnimationFrame(() => {
        onReadyRef.current?.(activeKey);
      });
      return () => cancelAnimationFrame(errRaf);
    }

    const ctrl = sceneCtrlRef.current;
    const pitchLab = pitchLabRef.current;
    const stage = stageRef.current;
    if (!ctrl || !pitchLab || !currentTerm.stage || paused) return;

    if (lastClaimIdRef.current !== claimId) {
      lastClaimIdRef.current = claimId;
      ctrl.hasInitializedCam = false;
      stage?.syncSize();
      stage?.reobserveViewport();
      stage?.startLoop();
    }

    pendingReadyKeyRef.current = activeKey;
    readyFramesRef.current = 0;

    stageModeRef.current = currentTerm.stage.mode;
    const containerWidth = containerRef.current?.clientWidth ?? 1080;
    const isNarrowViewport = ctrl.camera.aspect < 1;
    const isMobileViewport = isNarrowViewport || containerWidth < 640;

    timelineRuntimeRef.current = null;
    resetGlossaryStageState(ctrl, pitchLab, badgeElsRef.current);

    if (currentTerm.stage.mode === "pitch-lab") {
      setupPitchLabMode({
        ctrl,
        pitchLab,
        pitchType: currentTerm.stage.pitchType,
        pitchLabAngle,
        isNarrowViewport,
        transitionCamera: transitionGlossaryCamera,
      });
      stage?.startLoop();
      return;
    }

    if (currentTerm.stage.mode === "scoreboard") {
      setupScoreboardMode({
        ctrl,
        metricKey: currentTerm.stage.metricKey,
        statSliders: statSlidersRef.current,
        isNarrowViewport,
        transitionCamera: transitionGlossaryCamera,
      });
      stage?.startLoop();
      return;
    }

    const resolvedScene =
      currentStageScene ??
      (currentTerm.stage.cases
        ? currentTerm.stage.cases[0].scene
        : currentTerm.stage.scene);
    if (!resolvedScene) return;

    timelineRuntimeRef.current = setupStadiumSceneMode({
      ctrl,
      resolvedScene,
      isMobileViewport,
      badgeEls: badgeElsRef.current,
    });
    stage?.startLoop();
  }, [
    term.id,
    stageScene?.id,
    claimId,
    paused,
    replayTrigger,
    pitchLabAngle,
    hmrStadium,
    hmrPawn,
    hmrEffects,
    badgeElsRef,
  ]);

  // 4. Real-time scoreboard slider updates without resetting camera or scene
  useEffect(() => {
    if (term.stage?.mode !== "scoreboard") return;
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;
    updateScoreboardDisplay(ctrl, term.stage.metricKey, statSliders);
  }, [term.stage, statSliders]);

  return { containerRef };
}
