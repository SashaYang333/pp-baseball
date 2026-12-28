import * as THREE from "three";
import {
  createBaseballPawn,
  createBat3D,
  setPawnPose,
} from "@/components/characters/3d";
import type {
  HighlightedSpot,
  StadiumEffectsHandle,
} from "@/components/rules/3d/StadiumEffects";
import {
  updateRunnerState,
  updateScoreboardAndUmpireBadges,
} from "@/components/rules/3d/canvas/frameUpdates";
import { applyRoundTripActorPose, applyThrowPose } from "@/components/rules/3d/canvas/poses";
import type { syncActorsWithBall } from "@/components/rules/3d/canvas/sync/syncActorsWithBall";
import {
  tmpV1,
  tmpV2,
  tmpV3,
  tmpV4,
  type FloatingBadgeItem,
  type SceneController,
} from "@/components/rules/3d/canvas/types";
import {
  applyAdaptivePullback,
  computeAdaptiveLens,
  type StadiumStageHandle,
} from "@/components/shared/3d/createStadiumStage";
import { spawnBaseballActor } from "@/components/shared/3d/spawnBaseballActor";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import type { StadiumSceneJson } from "@/data/glossary";
import { disposeObject3D } from "@/lib/three/dispose";
import { buildTimelineActors, resolveCamera } from "../timeline/resolveTimelineScene";
import { TimelinePlayRuntime } from "../timeline/timelinePlayEngine";
import { resetPitchLabRuntime, type PitchLabRuntime } from "./pitchLabController";

export function createGlossarySceneController(
  stage: StadiumStageHandle,
  effects: StadiumEffectsHandle
): SceneController {
  return {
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
}

export function resetGlossaryStageState(
  ctrl: SceneController,
  pitchLab: PitchLabRuntime,
  badgeEls: Record<string, HTMLDivElement | null>
): void {
  disposeObject3D(ctrl.actorsGroup, { removeChildren: true });
  ctrl.activeActors = [];
  ctrl.runnerState = null;
  ctrl.actorPaths = undefined;
  ctrl.dugoutExit = undefined;
  ctrl.actorDroppedBat = null;
  ctrl.umpireOutCall = false;
  ctrl.umpireSafeCall = false;
  if (badgeEls["umpire-out"]) badgeEls["umpire-out"].style.display = "none";
  if (badgeEls["umpire-safe"]) badgeEls["umpire-safe"].style.display = "none";
  if (badgeEls["umpire-call"]) badgeEls["umpire-call"].style.display = "none";
  ctrl.signAnimation = undefined;
  ctrl.highlightActorIds = undefined;
  ctrl.highlightActorByTeam = false;
  ctrl.celebrateBanner = undefined;
  ctrl.effects.clearFireworks();
  ctrl.effects.setBallArc(null);
  ctrl.effects.setStrikeZoneVisible(false);
  ctrl.effects.setFanFieldHighlight(false);
  ctrl.effects.setHighlightedBases([]);
  ctrl.effects.setHighlightedSpot(null);
  ctrl.effects.setHighlightedSpots([]);
  ctrl.bleachers.setContinuousCheer(false);
  resetPitchLabRuntime(pitchLab);
}

export function transitionGlossaryCamera(
  ctrl: SceneController,
  rawCamPos: [number, number, number],
  rawCamLookAt: [number, number, number],
  hasExplicitMobileOverride: boolean
): void {
  const prevLookAt = ctrl.targetLookAt.clone();
  const aspect = ctrl.camera.aspect;
  const lens = computeAdaptiveLens(aspect);
  ctrl.camera.fov = lens.fov;
  ctrl.camera.updateProjectionMatrix();
  ctrl.controls.maxDistance = lens.maxDistance;

  ctrl.baseCamPos.set(...rawCamPos);
  ctrl.baseCamTarget.set(...rawCamLookAt);
  ctrl.hasExplicitMobileOverride = hasExplicitMobileOverride;
  ctrl.userHasDragged = false;

  const pullScale = hasExplicitMobileOverride && aspect >= 1 ? 1 : lens.distScale;
  applyAdaptivePullback(ctrl.baseCamPos, ctrl.baseCamTarget, pullScale, ctrl.targetCamPos);
  ctrl.targetLookAt.copy(ctrl.baseCamTarget);
  ctrl.controls.maxDistance = Math.max(
    lens.maxDistance,
    ctrl.targetCamPos.distanceTo(ctrl.targetLookAt) * 1.45
  );
  ctrl.cameraIntro.active = false;

  if (!ctrl.hasInitializedCam) {
    ctrl.camTransition.active = false;
    ctrl.camera.position.copy(ctrl.targetCamPos);
    ctrl.controls.target.copy(ctrl.targetLookAt);
    ctrl.controls.update();
    ctrl.hasInitializedCam = true;
    return;
  }

  const fromPos = ctrl.camera.position.clone();
  const fromTarget = ctrl.controls.target.clone();
  const dPos = fromPos.distanceTo(ctrl.targetCamPos);
  const dTarget = fromTarget.distanceTo(ctrl.targetLookAt);
  const fromDir = tmpV1.copy(fromPos).sub(prevLookAt).normalize();
  const toDir = tmpV2.copy(ctrl.targetCamPos).sub(ctrl.targetLookAt).normalize();

  if (dPos < 0.05 && dTarget < 0.05) {
    ctrl.camTransition.active = false;
  } else if (fromDir.dot(toDir) < 0.1 || dPos > 16) {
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

export function setupStadiumSceneMode({
  ctrl,
  resolvedScene,
  isMobileViewport,
  badgeEls,
}: {
  ctrl: SceneController;
  resolvedScene: StadiumSceneJson;
  isMobileViewport: boolean;
  badgeEls: Record<string, HTMLDivElement | null>;
}): TimelinePlayRuntime | null {
  if (resolvedScene.schema === "baseball-play/v1") {
    const cam = resolveCamera(resolvedScene.camera);
    const hasMobileOverride = Boolean(
      isMobileViewport && (cam.mobilePos || cam.mobileTarget)
    );
    const rawCamPos = isMobileViewport && cam.mobilePos ? cam.mobilePos : cam.pos;
    const rawCamLookAt = isMobileViewport && cam.mobileTarget ? cam.mobileTarget : cam.target;
    transitionGlossaryCamera(ctrl, rawCamPos, rawCamLookAt, hasMobileOverride);

    const actorsToSpawn = buildTimelineActors(resolvedScene);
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

    const needsDroppedBat = resolvedScene.timeline.some(
      (ev) => ev.type === "move" && ev.dropBatOnStart
    );
    if (needsDroppedBat) {
      const bat = createBat3D();
      bat.position.set(0.75, 0.035, -0.45);
      bat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.3);
      bat.visible = false;
      ctrl.actorsGroup.add(bat);
      ctrl.actorDroppedBat = bat;
    }

    const hl = resolvedScene.setup.highlights;
    ctrl.effects.setStrikeZoneVisible(hl?.strikeZone ?? false);
    ctrl.effects.setFanFieldHighlight(Boolean(hl?.fanField));
    ctrl.effects.setHighlightedBases(hl?.bases ?? []);
    ctrl.effects.setHighlightedSpot(hl?.spot ?? null);
    ctrl.highlightActorIds = hl?.actors;
    ctrl.highlightActorByTeam = Boolean(hl?.actorsByTeam);
    ctrl.effects.setHighlightedSpots(hl?.spots ?? []);
    ctrl.effects.setBallArc(null);

    ctrl.initialScoreboardState = resolvedScene.scoreboard;
    ctrl.isHomeRunScreenOn = false;
    ctrl.isUniformsScoreUpdated = false;
    ctrl.lastPitchSeqKey = "";
    ctrl.scoreboard.setState(resolvedScene.scoreboard);

    const runtime = new TimelinePlayRuntime(resolvedScene, ctrl.activeActors, ctrl.actorsGroup);
    runtime.update(0, 0, ctrl, badgeEls);
    return runtime;
  }

  // Legacy declarative SlideChoreography JSON envelope (`stadium-choreography/v1`)
  const choreo = resolvedScene.choreography;
  const hasMobileOverride = Boolean(
    isMobileViewport && (choreo.mobileCameraPos || choreo.mobileCameraTarget)
  );
  const rawCamPos =
    isMobileViewport && choreo.mobileCameraPos ? choreo.mobileCameraPos : choreo.cameraPos;
  const rawCamLookAt =
    isMobileViewport && choreo.mobileCameraTarget
      ? choreo.mobileCameraTarget
      : choreo.cameraTarget;
  transitionGlossaryCamera(ctrl, rawCamPos, rawCamLookAt, hasMobileOverride);

  ctrl.actorPaths = choreo.actorPaths;
  ctrl.dugoutExit = choreo.dugoutExit;
  ctrl.umpireOutCall = Boolean(choreo.umpireOutCall);
  ctrl.umpireSafeCall = Boolean(choreo.umpireSafeCall);
  ctrl.signAnimation = choreo.signAnimation;
  ctrl.celebrateBanner = choreo.celebrateBanner;
  ctrl.bleachers.setContinuousCheer(Boolean(choreo.celebrateSafe && !choreo.ballArc));

  const needsAutoUmpire =
    choreo.actors.length > 0 && !choreo.actors.some((a) => a.role === "umpire");
  const actorsToSpawn = needsAutoUmpire
    ? [
        ...choreo.actors,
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
    : choreo.actors;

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
      choreo.actorPaths && Object.values(choreo.actorPaths).some((p) => p.dropBatOnStart)
    ) ||
    Boolean(choreo.ballArc?.flyOutSequence?.length) ||
    Boolean(choreo.ballArc?.battedBallSequence?.length) ||
    Boolean(
      choreo.ballArc?.pitchSequence?.some(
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

  if (choreo.runnerPath) {
    const rp = choreo.runnerPath;
    const rig = createBaseballPawn({
      role: "runner",
      team: rp.team ?? "offense",
      pose: "run",
      hasCap: true,
    });
    rig.root.position.set(...rp.waypoints[0]);
    let droppedBat;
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

  ctrl.effects.setStrikeZoneVisible(choreo.showStrikeZone ?? false);
  ctrl.effects.setFanFieldHighlight(Boolean(choreo.highlightFanField));
  ctrl.effects.setHighlightedBases(choreo.highlightBases ?? []);
  ctrl.effects.setHighlightedSpot(choreo.highlightSpot ?? null);
  ctrl.highlightActorIds = choreo.highlightActorIds;
  ctrl.highlightActorByTeam = Boolean(choreo.highlightActorByTeam);
  ctrl.effects.setHighlightedSpots(choreo.highlightSpots ?? []);
  ctrl.effects.setBallArc(choreo.ballArc ?? null);

  if (choreo.ballArc?.roundTrip && ctrl.activeActors.length >= 2) {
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
  } else if (choreo.ballArc && !choreo.ballArc.pitchSequence?.length) {
    const pitcher = ctrl.activeActors.find((a) => a.rig.role === "pitcher");
    if (pitcher) {
      applyThrowPose(pitcher, 0.219, 0.22, true);
      pitcher.rig.root.updateMatrixWorld(true);
      pitcher.handBall.getWorldPosition(tmpV1);
      ctrl.effects.setDynamicPitchStart(tmpV1);
      applyThrowPose(pitcher, 0, 0.22, true);
    }
  }

  ctrl.initialScoreboardState = resolvedScene.scoreboard;
  ctrl.isHomeRunScreenOn = false;
  ctrl.isUniformsScoreUpdated = false;
  ctrl.lastPitchSeqKey = "";
  ctrl.scoreboard.setState(ctrl.initialScoreboardState);

  if (choreo.celebrateSafe) {
    ctrl.bleachers.triggerWave();
    ctrl.effects.triggerFireworks();
  }

  if (!choreo.ballArc) {
    ctrl.activeActors.forEach((a) => setPawnPose(a.rig, a.rig.pose));
  }

  return null;
}

export function stepLegacyStadiumFrame({
  ctrl,
  dt,
  elapsed,
  badgeItems,
  badgeEls,
  syncActors,
}: {
  ctrl: SceneController;
  dt: number;
  elapsed: number;
  badgeItems: FloatingBadgeItem[];
  badgeEls: Record<string, HTMLDivElement | null>;
  syncActors: typeof syncActorsWithBall;
}): void {
  const ballFlight = ctrl.effects.update(dt, elapsed);
  const runnerStartU = ctrl.runnerState?.preset.startU;
  syncActors(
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

  updateRunnerState(ctrl, dt, elapsed, badgeItems, badgeEls);
  updateScoreboardAndUmpireBadges(ctrl, ballFlight, dt, elapsed, badgeEls);
}
