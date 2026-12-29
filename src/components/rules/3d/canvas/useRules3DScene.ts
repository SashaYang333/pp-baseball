import { useCallback, useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import {
  PAWN_MODEL_HMR_KEY,
  createBaseballPawn,
  createBat3D,
} from "@/components/characters/3d";
import {
  applyAdaptivePullback,
  computeAdaptiveLens,
  createStadiumStage,
  type StadiumStageHandle,
} from "@/components/shared/3d/createStadiumStage";
import { spawnBaseballActor } from "@/components/shared/3d/spawnBaseballActor";
import { FIELD_COORDS, STADIUM_HMR_KEY } from "@/components/stadium/3d/StadiumField";
import type { ComicPanelId } from "@/data/rules";
import { disposeObject3D } from "@/lib/three/dispose";
import {
  EFFECTS_HMR_KEY,
  createStadiumEffects3D,
  type HighlightedSpot,
} from "../StadiumEffects";
import { getScoreboardStateForSlide } from "../scoreboardCount";
import type { SlideChoreography } from "../slideChoreography";
import {
  projectFloatingBadges,
  updateCameraMotion,
  updateRunnerState,
  updateScoreboardAndUmpireBadges,
} from "./frameUpdates";
import { applyRoundTripActorPose, applyThrowPose } from "./poses";
import { syncActorsWithBall } from "./sync/syncActorsWithBall";
import {
  tmpV1,
  tmpV2,
  tmpV3,
  tmpV4,
  type CameraPoseSnapshot,
  type FloatingBadgeItem,
  type SceneController,
} from "./types";

interface UseRules3DSceneParams {
  slideId: ComicPanelId;
  choreography: SlideChoreography;
  replayTrigger: number;
  celebrateSignal: number;
  cameraReaderRef?: MutableRefObject<(() => CameraPoseSnapshot | null) | null>;
  badgeItems: FloatingBadgeItem[];
  badgeElsRef: MutableRefObject<Record<string, HTMLDivElement | null>>;
  onReady?: () => void;
  onError?: (err: unknown) => void;
}

const RULES_LENS_CONFIG = { baseMaxDistance: 34 };

export function useRules3DScene({
  slideId,
  choreography,
  replayTrigger,
  celebrateSignal,
  cameraReaderRef,
  badgeItems,
  badgeElsRef,
  onReady,
  onError,
}: UseRules3DSceneParams) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<StadiumStageHandle | null>(null);

  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const cameraReaderPropRef = useRef(cameraReaderRef);
  const badgeItemsRef = useRef<FloatingBadgeItem[]>(badgeItems);
  const frameSyncRef = useRef(syncActorsWithBall);
  const updateRunnerRef = useRef(updateRunnerState);
  const updateScoreboardRef = useRef(updateScoreboardAndUmpireBadges);
  const projectBadgesRef = useRef(projectFloatingBadges);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
    cameraReaderPropRef.current = cameraReaderRef;
    badgeItemsRef.current = badgeItems;
    frameSyncRef.current = syncActorsWithBall;
    updateRunnerRef.current = updateRunnerState;
    updateScoreboardRef.current = updateScoreboardAndUmpireBadges;
    projectBadgesRef.current = projectFloatingBadges;
  });

  const sceneCtrlRef = useRef<SceneController | null>(null);
  const lastHmrRef = useRef<{ stadium: object; pawn: object; effects: object } | null>(null);

  const buildStadiumArchitecture = useCallback(
    (hmrStadium: object, hmrPawn: object, hmrEffects: object) => {
      void hmrStadium;
      void hmrPawn;
      void hmrEffects;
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
    },
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let readyNotified = false;
    let renderedFrames = 0;
    const projVec = new THREE.Vector3();

    const notifyReadyOnce = () => {
      if (readyNotified) return;
      readyNotified = true;
      onReadyRef.current?.();
    };

    const { stage, dispose } = createStadiumStage(container, {
      initialCameraPosition: [0, 11, 10],
      minDistance: 2.2,
      lensConfig: RULES_LENS_CONFIG,
      onUserDragStart: () => {
        if (sceneCtrlRef.current) {
          sceneCtrlRef.current.userHasDragged = true;
          sceneCtrlRef.current.camTransition.active = false;
          sceneCtrlRef.current.cameraIntro.active = false;
        }
      },
      onContextLost: () => {
        notifyReadyOnce();
      },
      onError: (err) => {
        onErrorRef.current?.(err);
      },
      onResize: (_w, _h, _aspect, lens, activeStage) => {
        const ctrl = sceneCtrlRef.current;
        if (!ctrl || !ctrl.hasInitializedCam) return;
        const pull = ctrl.hasExplicitMobileOverride ? 1 : lens.distScale;
        applyAdaptivePullback(ctrl.baseCamPos, ctrl.baseCamTarget, pull, ctrl.targetCamPos);
        if (!ctrl.userHasDragged && !ctrl.cameraIntro.active) {
          ctrl.camTransition.active = false;
          activeStage.camera.position.copy(ctrl.targetCamPos);
          activeStage.controls.target.copy(ctrl.targetLookAt);
          activeStage.controls.update();
        }
      },
      onFrame: ({ dt, elapsed, stage: activeStage }) => {
        const ctrl = sceneCtrlRef.current;
        if (ctrl) {
          updateCameraMotion(ctrl, dt);

          const ballFlight = ctrl.effects.update(dt, elapsed);
          const runnerStartU = ctrl.runnerState?.preset.startU;
          frameSyncRef.current(
            ctrl.activeActors,
            ballFlight,
            elapsed,
            ctrl.effects,
            runnerStartU,
            ctrl.actorPaths,
            ctrl.actorDroppedBat,
            ctrl.umpireOutCall,
            ctrl.umpireSafeCall,
            ctrl.dugoutExit,
            ctrl.signAnimation
          );

          updateRunnerRef.current(ctrl, dt, elapsed, badgeItemsRef.current, badgeElsRef.current);

          if (ctrl.highlightActorIds?.length) {
            const liveSpots: HighlightedSpot[] = [];
            ctrl.highlightActorIds.forEach((id) => {
              const a = ctrl.activeActors.find((act) => act.id === id);
              if (a) {
                const targetRig = a.rig.root.visible
                  ? a.rig
                  : a.rig.role === "batter" && ctrl.runnerState?.rig.root.visible
                    ? ctrl.runnerState.rig
                    : null;
                if (targetRig) {
                  const pos: [number, number, number] = [
                    targetRig.root.position.x,
                    targetRig.root.position.y,
                    targetRig.root.position.z,
                  ];
                  if (ctrl.highlightActorByTeam) {
                    const color =
                      a.team === "defense"
                        ? "#2563EB"
                        : a.team === "offense"
                          ? "#E63946"
                          : "#111827";
                    liveSpots.push({ position: pos, color });
                  } else {
                    liveSpots.push(pos);
                  }
                }
              }
            });
            ctrl.effects.setHighlightedSpots(liveSpots);
          }

          updateScoreboardRef.current(ctrl, ballFlight, dt, elapsed, badgeElsRef.current);
          ctrl.bleachers.update(elapsed);
        }

        activeStage.controls.update();
        activeStage.renderer.render(activeStage.scene, activeStage.camera);

        projectBadgesRef.current(
          ctrl,
          activeStage.camera,
          container,
          badgeItemsRef.current,
          badgeElsRef.current,
          projVec
        );

        if (!readyNotified && ctrl) {
          renderedFrames += 1;
          if (renderedFrames >= 2) {
            notifyReadyOnce();
          }
        }
      },
    });

    if (!stage) {
      const errRaf = requestAnimationFrame(notifyReadyOnce);
      return () => {
        cancelAnimationFrame(errRaf);
        dispose();
      };
    }

    stageRef.current = stage;

    const readerRef = cameraReaderPropRef.current;
    if (readerRef) {
      const round2 = (n: number) => Math.round(n * 100) / 100;
      readerRef.current = () => ({
        cameraPos: [
          round2(stage.camera.position.x),
          round2(stage.camera.position.y),
          round2(stage.camera.position.z),
        ],
        cameraTarget: [
          round2(stage.controls.target.x),
          round2(stage.controls.target.y),
          round2(stage.controls.target.z),
        ],
      });
    }

    const effects = createStadiumEffects3D();
    stage.effectsGroup.add(effects.group);

    sceneCtrlRef.current = {
      camera: stage.camera,
      controls: stage.controls,
      baseCamPos: new THREE.Vector3(0, 11, 10),
      baseCamTarget: new THREE.Vector3(0, 0, -4.5),
      hasExplicitMobileOverride: false,
      userHasDragged: false,
      targetCamPos: new THREE.Vector3(0, 11, 10),
      targetLookAt: new THREE.Vector3(0, 0, -4.5),
      hasInitializedCam: false,
      camTransition: {
        active: false,
        elapsed: 0,
        duration: 0.55,
        fromPos: new THREE.Vector3(),
        fromTarget: new THREE.Vector3(),
      },
      cameraIntro: {
        active: false,
        elapsed: 0,
        holdSeconds: 1.4,
        durationSeconds: 2.2,
        fromPos: new THREE.Vector3(),
        fromTarget: new THREE.Vector3(),
      },
      stadiumGroup: stage.stadiumGroup,
      effectsGroup: stage.effectsGroup,
      actorsGroup: stage.actorsGroup,
      activeActors: [],
      runnerState: null,
      actorPaths: undefined,
      dugoutExit: undefined,
      actorDroppedBat: null,
      umpireOutCall: false,
      umpireSafeCall: false,
      signAnimation: undefined,
      highlightActorIds: undefined,
      highlightActorByTeam: false,
      celebrateBanner: undefined,
      effects,
      bleachers: stage.bleachers,
      scoreboard: stage.scoreboard,
      initialScoreboardState: { active: false, balls: 0, strikes: 0, outs: 0 },
      isHomeRunScreenOn: false,
      isUniformsScoreUpdated: false,
      lastPitchSeqKey: "",
    };
    lastHmrRef.current = {
      stadium: STADIUM_HMR_KEY,
      pawn: PAWN_MODEL_HMR_KEY,
      effects: EFFECTS_HMR_KEY,
    };

    const currentReaderPropRef = cameraReaderPropRef.current;

    return () => {
      effects.dispose();
      dispose();
      if (currentReaderPropRef) {
        currentReaderPropRef.current = null;
      }
      stageRef.current = null;
      sceneCtrlRef.current = null;
      lastHmrRef.current = null;
    };
  }, [badgeElsRef]);

  // Auto-rebuild 3D stadium & effects when StadiumField / StadiumEffects / Pawn modules hot-reload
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
    buildStadiumArchitecture(hmrStadium, hmrPawn, hmrEffects);
  }, [buildStadiumArchitecture, hmrStadium, hmrPawn, hmrEffects]);

  useEffect(() => {
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;

    const prevLookAt = ctrl.targetLookAt.clone();
    const aspect = ctrl.camera.aspect;
    const lens = computeAdaptiveLens(aspect, RULES_LENS_CONFIG);
    ctrl.camera.fov = lens.fov;
    ctrl.camera.updateProjectionMatrix();
    ctrl.controls.maxDistance = lens.maxDistance;

    const isNarrowViewport = aspect < 1;
    const hasExplicitMobileOverride = Boolean(
      isNarrowViewport && (choreography.mobileCameraPos || choreography.mobileCameraTarget)
    );
    const rawCamPos =
      isNarrowViewport && choreography.mobileCameraPos
        ? choreography.mobileCameraPos
        : choreography.cameraPos;
    const rawCamLookAt =
      isNarrowViewport && choreography.mobileCameraTarget
        ? choreography.mobileCameraTarget
        : choreography.cameraTarget;

    ctrl.baseCamPos.set(...rawCamPos);
    ctrl.baseCamTarget.set(...rawCamLookAt);
    ctrl.hasExplicitMobileOverride = hasExplicitMobileOverride;
    ctrl.userHasDragged = false;

    const pullScale = hasExplicitMobileOverride ? 1 : lens.distScale;
    applyAdaptivePullback(ctrl.baseCamPos, ctrl.baseCamTarget, pullScale, ctrl.targetCamPos);
    ctrl.targetLookAt.copy(ctrl.baseCamTarget);
    if (choreography.cameraIntro) {
      ctrl.cameraIntro.active = true;
      ctrl.cameraIntro.elapsed = 0;
      ctrl.cameraIntro.holdSeconds = choreography.cameraIntro.holdSeconds ?? 1.4;
      ctrl.cameraIntro.durationSeconds = choreography.cameraIntro.durationSeconds ?? 2.2;
      const introFromTarget = tmpV1.set(...choreography.cameraIntro.fromTarget);
      const introFromPos = tmpV2.set(...choreography.cameraIntro.fromPos);
      applyAdaptivePullback(introFromPos, introFromTarget, pullScale, ctrl.cameraIntro.fromPos);
      ctrl.cameraIntro.fromTarget.copy(introFromTarget);
      ctrl.camTransition.active = false;
      ctrl.hasInitializedCam = true;
    } else if (!ctrl.hasInitializedCam) {
      ctrl.cameraIntro.active = false;
      ctrl.camTransition.active = false;
      ctrl.camera.position.copy(ctrl.targetCamPos);
      ctrl.controls.target.copy(ctrl.targetLookAt);
      ctrl.controls.update();
      ctrl.hasInitializedCam = true;
    } else {
      ctrl.cameraIntro.active = false;
      const fromPos = ctrl.camera.position.clone();
      const fromTarget = ctrl.controls.target.clone();
      const dPos = fromPos.distanceTo(ctrl.targetCamPos);
      const dTarget = fromTarget.distanceTo(ctrl.targetLookAt);
      const fromDir = tmpV1.copy(fromPos).sub(prevLookAt).normalize();
      const toDir = tmpV2.copy(ctrl.targetCamPos).sub(ctrl.targetLookAt).normalize();
      if (dPos < 0.05 && dTarget < 0.05) {
        ctrl.camTransition.active = false;
      } else if (fromDir.dot(toDir) < 0.2 || dPos > 14) {
        ctrl.camTransition.active = false;
        ctrl.camera.position.copy(ctrl.targetCamPos);
        ctrl.controls.target.copy(ctrl.targetLookAt);
        ctrl.controls.update();
      } else {
        ctrl.camTransition.active = true;
        ctrl.camTransition.elapsed = 0;
        ctrl.camTransition.duration = Math.min(0.65, Math.max(0.38, 0.35 + dPos * 0.025));
        ctrl.camTransition.fromPos.copy(fromPos);
        ctrl.camTransition.fromTarget.copy(fromTarget);
      }
    }

    disposeObject3D(ctrl.actorsGroup, { removeChildren: true });
    ctrl.activeActors = [];
    ctrl.runnerState = null;
    ctrl.actorPaths = choreography.actorPaths;
    ctrl.dugoutExit = choreography.dugoutExit;
    ctrl.actorDroppedBat = null;
    ctrl.umpireOutCall = Boolean(choreography.umpireOutCall);
    ctrl.umpireSafeCall = Boolean(choreography.umpireSafeCall);
    ctrl.signAnimation = choreography.signAnimation;
    ctrl.celebrateBanner = choreography.celebrateBanner;
    ctrl.bleachers.setContinuousCheer(Boolean(choreography.celebrateSafe && !choreography.ballArc));

    const preUmpireSlides = new Set<ComicPanelId>([
      "catch",
      "intruder",
      "duel",
      "helpers",
      "square-run",
      "three-bases",
      "teammate-drive",
      "hit-far",
      "four-bases",
    ]);
    const needsAutoUmpire =
      !preUmpireSlides.has(slideId) &&
      choreography.actors.length > 0 &&
      !choreography.actors.some((a) => a.role === "umpire");

    const actorsToSpawn = needsAutoUmpire
      ? [
          ...choreography.actors,
          {
            id: "auto-umpire",
            role: "umpire" as const,
            team: "umpire" as const,
            position: [FIELD_COORDS.umpire.x, FIELD_COORDS.umpire.y, FIELD_COORDS.umpire.z] as [
              number,
              number,
              number,
            ],
            rotationY: Math.PI,
            pose: "idle" as const,
          },
        ]
      : choreography.actors;

    for (const preset of actorsToSpawn) {
      ctrl.activeActors.push(
        spawnBaseballActor({
          id: preset.id,
          role: preset.role,
          team: preset.team,
          position: preset.position,
          rotationY: preset.rotationY,
          pose: preset.pose,
          hasBall: preset.hasBall,
          hasCap: preset.hasCap ?? true,
          hasGlove: preset.hasGlove,
          parent: ctrl.actorsGroup,
        })
      );
    }

    const needsDroppedBat =
      Boolean(
        choreography.actorPaths &&
          Object.values(choreography.actorPaths).some((p) => p.dropBatOnStart)
      ) ||
      Boolean(choreography.ballArc?.flyOutSequence?.length) ||
      Boolean(choreography.ballArc?.battedBallSequence?.length) ||
      Boolean(
        choreography.ballArc?.pitchSequence?.some(
          (s) => s.umpirePose === "walk" || s.umpirePose === "hbp"
        )
      );
    if (needsDroppedBat) {
      const bat = createBat3D();
      bat.position.set(0.75, 0.035, -0.45);
      bat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.3);
      bat.visible = false;
      ctrl.actorsGroup.add(bat);
      ctrl.actorDroppedBat = bat;
    }

    if (choreography.runnerPath) {
      const rp = choreography.runnerPath;
      const rig = createBaseballPawn({
        role: "runner",
        team: rp.team ?? "offense",
        pose: "run",
        hasCap: true,
      });
      rig.root.position.set(...rp.waypoints[0]);
      let droppedBat: THREE.Group | undefined;
      if (rp.startU !== undefined) {
        rig.root.visible = false;
        droppedBat = createBat3D();
        droppedBat.position.set(0.75, 0.035, -0.45);
        droppedBat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.3);
        droppedBat.visible = false;
        ctrl.actorsGroup.add(droppedBat);
      }
      ctrl.actorsGroup.add(rig.root);
      ctrl.runnerState = { rig, preset: rp, elapsed: 0, celebratedCycle: -1, droppedBat };
    }

    ctrl.effects.setStrikeZoneVisible(choreography.showStrikeZone ?? false);
    ctrl.effects.setFanFieldHighlight(Boolean(choreography.highlightFanField));
    ctrl.effects.setHighlightedBases(choreography.highlightBases ?? []);
    ctrl.effects.setHighlightedSpot(choreography.highlightSpot ?? null);
    ctrl.highlightActorIds = choreography.highlightActorIds;
    ctrl.highlightActorByTeam = Boolean(choreography.highlightActorByTeam);
    ctrl.effects.setHighlightedSpots(choreography.highlightSpots ?? []);
    ctrl.effects.setBallArc(choreography.ballArc ?? null);

    if (choreography.ballArc?.roundTrip && ctrl.activeActors.length >= 2) {
      const [p1, p2] = ctrl.activeActors;
      applyRoundTripActorPose(p1, 0.14);
      applyRoundTripActorPose(p2, 0.8);
      p1.rig.root.updateMatrixWorld(true);
      p2.rig.root.updateMatrixWorld(true);
      p1.handBall.getWorldPosition(tmpV1);
      p2.gloveBall.getWorldPosition(tmpV2);

      applyRoundTripActorPose(p2, 0.14);
      applyRoundTripActorPose(p1, 0.8);
      p1.rig.root.updateMatrixWorld(true);
      p2.rig.root.updateMatrixWorld(true);
      p2.handBall.getWorldPosition(tmpV3);
      p1.gloveBall.getWorldPosition(tmpV4);

      ctrl.effects.setDynamicFlightEndpoints(tmpV1, tmpV2, tmpV3, tmpV4);
      applyRoundTripActorPose(p1, 0);
      applyRoundTripActorPose(p2, 0.5);
    } else if (choreography.ballArc && !choreography.ballArc.pitchSequence?.length) {
      const pitcher = ctrl.activeActors.find((a) => a.rig.role === "pitcher");
      if (pitcher) {
        applyThrowPose(pitcher, 0.219, 0.22, true);
        pitcher.rig.root.updateMatrixWorld(true);
        pitcher.handBall.getWorldPosition(tmpV1);
        ctrl.effects.setDynamicPitchStart(tmpV1);
        applyThrowPose(pitcher, 0, 0.22, true);
      }
    }

    ctrl.initialScoreboardState = getScoreboardStateForSlide(slideId);
    ctrl.isHomeRunScreenOn = false;
    ctrl.isUniformsScoreUpdated = false;
    ctrl.lastPitchSeqKey = "";
    ctrl.scoreboard.setState(ctrl.initialScoreboardState);

    ctrl.effects.clearFireworks();

    if (choreography.celebrateSafe) {
      ctrl.bleachers.triggerWave();
      ctrl.effects.triggerFireworks();
    }
  }, [choreography, slideId, replayTrigger, hmrStadium, hmrPawn, hmrEffects]);

  useEffect(() => {
    if (celebrateSignal <= 0) return;
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;
    ctrl.bleachers.triggerWave();
    ctrl.effects.triggerFireworks();
  }, [celebrateSignal]);

  return { containerRef };
}
