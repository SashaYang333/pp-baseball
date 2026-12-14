import { useCallback, useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  PAWN_MODEL_HMR_KEY,
  createBaseball3D,
  createBaseballPawn,
  createBat3D,
} from "@/components/characters/3d";
import { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import {
  FIELD_COORDS,
  STADIUM_HMR_KEY,
  createStadiumField3D,
} from "@/components/stadium/3d/StadiumField";
import { createStadiumScoreboard3D } from "@/components/stadium/3d/StadiumScoreboard";
import type { ComicPanelId } from "@/data/rules";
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
}

const BASE_CAMERA_FOV = 42;
const MAX_MOBILE_FOV = 48;
const REF_DESKTOP_ASPECT = 1.35;
const BASE_MAX_DISTANCE = 34;

function computeAdaptiveLens(aspect: number) {
  if (aspect >= REF_DESKTOP_ASPECT) {
    return { fov: BASE_CAMERA_FOV, distScale: 1, maxDistance: BASE_MAX_DISTANCE };
  }
  const safeAspect = Math.max(0.42, aspect);
  const t = Math.min(1, (REF_DESKTOP_ASPECT - safeAspect) / (REF_DESKTOP_ASPECT - 0.5));
  const fov = BASE_CAMERA_FOV + t * (MAX_MOBILE_FOV - BASE_CAMERA_FOV);
  const fovGain =
    Math.tan((fov * Math.PI) / 360) / Math.tan((BASE_CAMERA_FOV * Math.PI) / 360);
  const rawRatio = REF_DESKTOP_ASPECT / safeAspect;
  const desiredGain = Math.min(2.15, Math.pow(rawRatio, 0.78));
  const distScale = Math.max(1, desiredGain / fovGain);
  return {
    fov,
    distScale,
    maxDistance: Math.max(BASE_MAX_DISTANCE, Math.ceil(BASE_MAX_DISTANCE * distScale)),
  };
}

function applyAdaptivePullback(
  basePos: THREE.Vector3,
  baseTarget: THREE.Vector3,
  distScale: number,
  out: THREE.Vector3
) {
  return out.copy(basePos).sub(baseTarget).multiplyScalar(distScale).add(baseTarget);
}

export function useRules3DScene({
  slideId,
  choreography,
  replayTrigger,
  celebrateSignal,
  cameraReaderRef,
  badgeItems,
  badgeElsRef,
  onReady,
}: UseRules3DSceneParams) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  const cameraReaderPropRef = useRef(cameraReaderRef);
  useEffect(() => {
    cameraReaderPropRef.current = cameraReaderRef;
  }, [cameraReaderRef]);

  const badgeItemsRef = useRef<FloatingBadgeItem[]>(badgeItems);
  useEffect(() => {
    badgeItemsRef.current = badgeItems;
  }, [badgeItems]);

  // Keep rAF animation loop bound to the latest module-level syncActorsWithBall across HMR
  const frameSyncRef = useRef(syncActorsWithBall);
  useEffect(() => {
    frameSyncRef.current = syncActorsWithBall;
  });

  const sceneCtrlRef = useRef<SceneController | null>(null);

  const buildStadiumArchitecture = useCallback(
    (hmrStadium: object, hmrPawn: object, hmrEffects: object) => {
      void hmrStadium;
      void hmrPawn;
      void hmrEffects;
      const ctrl = sceneCtrlRef.current;
      if (!ctrl) return;

      while (ctrl.stadiumGroup.children.length > 0) {
        ctrl.stadiumGroup.remove(ctrl.stadiumGroup.children[0]);
      }
      ctrl.scoreboard.dispose();

      const field = createStadiumField3D();
      const bleachers = createStadiumBleachers3D();
      const scoreboard = createStadiumScoreboard3D();

      ctrl.stadiumGroup.add(field.group);
      ctrl.stadiumGroup.add(bleachers.group);
      ctrl.stadiumGroup.add(scoreboard.group);

      while (ctrl.effectsGroup.children.length > 0) {
        ctrl.effectsGroup.remove(ctrl.effectsGroup.children[0]);
      }
      ctrl.effects.dispose();
      const effects = createStadiumEffects3D();
      ctrl.effectsGroup.add(effects.group);

      ctrl.bleachers = bleachers;
      ctrl.scoreboard = scoreboard;
      ctrl.effects = effects;
    },
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1080;
    const height = container.clientHeight || 640;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#E8F2F8");
    scene.fog = new THREE.Fog("#E8F2F8", 42, 92);

    const initialAspect = width / height;
    const initialLens = computeAdaptiveLens(initialAspect);
    const camera = new THREE.PerspectiveCamera(initialLens.fov, initialAspect, 0.1, 160);
    camera.position.set(0, 11, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 2.2;
    controls.maxDistance = initialLens.maxDistance;

    const onUserDragStart = () => {
      if (sceneCtrlRef.current) {
        sceneCtrlRef.current.userHasDragged = true;
        sceneCtrlRef.current.camTransition.active = false;
        sceneCtrlRef.current.cameraIntro.active = false;
      }
    };
    controls.addEventListener("start", onUserDragStart);

    const readerRef = cameraReaderPropRef.current;
    if (readerRef) {
      const round2 = (n: number) => Math.round(n * 100) / 100;
      readerRef.current = () => ({
        cameraPos: [
          round2(camera.position.x),
          round2(camera.position.y),
          round2(camera.position.z),
        ],
        cameraTarget: [
          round2(controls.target.x),
          round2(controls.target.y),
          round2(controls.target.z),
        ],
      });
    }

    const hemiLight = new THREE.HemisphereLight("#FFFFFF", "#8DB596", 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight("#FFF8EC", 1.35);
    dirLight.position.set(10, 18, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 52;
    const d = 18;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight("#BAE6FD", 0.45);
    rimLight.position.set(-12, 8, -14);
    scene.add(rimLight);

    const stadiumGroup = new THREE.Group();
    scene.add(stadiumGroup);

    const field = createStadiumField3D();
    const bleachers = createStadiumBleachers3D();
    const scoreboard = createStadiumScoreboard3D();
    stadiumGroup.add(field.group, bleachers.group, scoreboard.group);

    const effectsGroup = new THREE.Group();
    scene.add(effectsGroup);
    const effects = createStadiumEffects3D();
    effectsGroup.add(effects.group);

    const actorsGroup = new THREE.Group();
    scene.add(actorsGroup);

    sceneCtrlRef.current = {
      camera,
      controls,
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
      stadiumGroup,
      effectsGroup,
      actorsGroup,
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
      bleachers,
      scoreboard,
      initialScoreboardState: { active: false, balls: 0, strikes: 0, outs: 0 },
      isHomeRunScreenOn: false,
      isUniformsScoreUpdated: false,
      lastPitchSeqKey: "",
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w <= 0 || h <= 0) return;
      const aspect = w / h;
      const lens = computeAdaptiveLens(aspect);
      camera.aspect = aspect;
      camera.fov = lens.fov;
      camera.updateProjectionMatrix();
      controls.maxDistance = lens.maxDistance;
      renderer.setSize(w, h);

      const ctrl = sceneCtrlRef.current;
      if (ctrl && ctrl.hasInitializedCam) {
        const pull = ctrl.hasExplicitMobileOverride ? 1 : lens.distScale;
        applyAdaptivePullback(ctrl.baseCamPos, ctrl.baseCamTarget, pull, ctrl.targetCamPos);
        if (!ctrl.userHasDragged && !ctrl.cameraIntro.active) {
          ctrl.camTransition.active = false;
          camera.position.copy(ctrl.targetCamPos);
          controls.target.copy(ctrl.targetLookAt);
          controls.update();
        }
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let readyNotified = false;
    let prevTime = performance.now();
    const startTime = prevTime;
    const projVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      const elapsed = (now - startTime) / 1000;
      prevTime = now;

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

        if (ctrl.highlightActorIds?.length) {
          const liveSpots: HighlightedSpot[] = [];
          ctrl.highlightActorIds.forEach((id) => {
            const a = ctrl.activeActors.find((act) => act.id === id);
            if (a && a.rig.root.visible) {
              const pos: [number, number, number] = [
                a.rig.root.position.x,
                a.rig.root.position.y,
                a.rig.root.position.z,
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
          });
          ctrl.effects.setHighlightedSpots(liveSpots);
        }

        updateRunnerState(ctrl, dt, elapsed, badgeItemsRef.current, badgeElsRef.current);
        updateScoreboardAndUmpireBadges(ctrl, ballFlight, dt, elapsed, badgeElsRef.current);
        ctrl.bleachers.update(elapsed);
      }

      controls.update();
      renderer.render(scene, camera);

      if (!readyNotified && ctrl) {
        readyNotified = true;
        onReadyRef.current?.();
      }

      projectFloatingBadges(
        ctrl,
        camera,
        container,
        badgeItemsRef.current,
        badgeElsRef.current,
        projVec
      );
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onUserDragStart);
      controls.dispose();
      sceneCtrlRef.current?.scoreboard.dispose();
      sceneCtrlRef.current?.effects.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      if (cameraReaderPropRef.current) {
        cameraReaderPropRef.current.current = null;
      }
      sceneCtrlRef.current = null;
    };
  }, [badgeElsRef]);

  // Auto-rebuild 3D stadium & effects when StadiumField / StadiumEffects / Pawn modules hot-reload
  const hmrStadium = STADIUM_HMR_KEY;
  const hmrPawn = PAWN_MODEL_HMR_KEY;
  const hmrEffects = EFFECTS_HMR_KEY;
  useEffect(() => {
    buildStadiumArchitecture(hmrStadium, hmrPawn, hmrEffects);
  }, [buildStadiumArchitecture, hmrStadium, hmrPawn, hmrEffects]);

  useEffect(() => {
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;

    const prevLookAt = ctrl.targetLookAt.clone();
    const aspect = ctrl.camera.aspect;
    const lens = computeAdaptiveLens(aspect);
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
        // Large angular flip across the field: cut cleanly instead of spinning 180°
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

    while (ctrl.actorsGroup.children.length > 0) {
      ctrl.actorsGroup.remove(ctrl.actorsGroup.children[0]);
    }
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

    actorsToSpawn.forEach((preset) => {
      const rig = createBaseballPawn({
        role: preset.role,
        team: preset.team,
        pose: preset.pose,
        hasBall: false,
        hasCap: preset.hasCap ?? true,
        hasGlove: preset.hasGlove,
      });

      const handBall = createBaseball3D(0.9);
      handBall.position.set(0, 0.015, 0.09);
      handBall.visible = Boolean(preset.hasBall);
      rig.rightHandAnchor.add(handBall);

      const gloveBall = createBaseball3D(0.9);
      gloveBall.position.set(
        preset.role === "catcher" ? 0.006 : 0.004,
        preset.role === "catcher" ? -0.004 : -0.024,
        0.052
      );
      gloveBall.visible = false;
      rig.leftHandAnchor.add(gloveBall);

      rig.root.position.set(...preset.position);
      rig.root.rotation.y = preset.rotationY;
      ctrl.actorsGroup.add(rig.root);
      ctrl.activeActors.push({
        id: preset.id,
        team: preset.team,
        rig,
        handBall,
        gloveBall,
        homePosition: new THREE.Vector3(...preset.position),
        homeRotationY: preset.rotationY,
        dugoutStartPos: new THREE.Vector3(...preset.position),
      });
    });

    const needsDroppedBat =
      Boolean(
        choreography.actorPaths &&
          Object.values(choreography.actorPaths).some((p) => p.dropBatOnStart)
      ) ||
      Boolean(choreography.ballArc?.flyOutSequence?.length) ||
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
        // Dropped flat on the 1st-base side of home plate after swinging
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
      // Lock exact world-space right-hand release (0.14) & left-glove pocket (0.80) endpoints once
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
