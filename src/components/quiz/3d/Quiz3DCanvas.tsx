"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import * as THREE from "three";
import { createBat3D } from "@/components/characters/3d";
import {
  createFieldHighlights,
  type HighlightedSpot,
} from "@/components/rules/3d/effects/fieldHighlights";
import { createFireworksEffect } from "@/components/rules/3d/effects/fireworks";
import {
  applyAdaptivePullback,
  createStadiumStage,
} from "@/components/shared/3d/createStadiumStage";
import {
  Floating3DBadges,
  resetFloatingBadgeElements,
  type Floating3DBadgeItem,
} from "@/components/shared/3d/Floating3DBadges";
import { spawnBaseballActor } from "@/components/shared/3d/spawnBaseballActor";
import type { QuizQuestionItem } from "@/lib/quiz/types";
import { disposeObject3D } from "@/lib/three/dispose";
import { situationToScoreboardState } from "./QuizActorEvaluator";
import { createQuizGuideRenderer } from "./QuizGuideRenderer";
import { compileQuizScene, type CompiledQuizScene } from "./timelineCompiler";
import {
  QUIZ_LENS_CONFIG,
  applyQuizCameraTarget,
  stepQuizFrame,
  useQuizPlaybackControls,
  type ActorBadgeMeta,
  type Quiz3DHandle,
  type QuizPlaybackTelemetry,
  type QuizSceneRuntime,
} from "./useQuizPlayback";

export type { Quiz3DHandle, QuizPlaybackTelemetry };

interface Quiz3DCanvasProps {
  ref?: Ref<Quiz3DHandle>;
  question: QuizQuestionItem;
  devMode?: boolean;
  showDevGrid?: boolean;
  onReady?: () => void;
  onTelemetry?: (telemetry: QuizPlaybackTelemetry) => void;
  onPickFieldCoord?: (coord: [number, number, number]) => void;
}

export function Quiz3DCanvas({
  ref,
  question,
  devMode = false,
  showDevGrid = false,
  onReady,
  onTelemetry,
  onPickFieldCoord,
}: Quiz3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const badgeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const umpireBubbleRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<QuizSceneRuntime | null>(null);

  const onReadyRef = useRef(onReady);
  const onTelemetryRef = useRef(onTelemetry);
  const onPickCoordRef = useRef(onPickFieldCoord);
  useEffect(() => {
    onReadyRef.current = onReady;
    onTelemetryRef.current = onTelemetry;
    onPickCoordRef.current = onPickFieldCoord;
  });

  const compiled = useMemo(() => compileQuizScene(question), [question]);
  const compiledRef = useRef<CompiledQuizScene>(compiled);

  const actorBadges = useMemo<ActorBadgeMeta[]>(
    () =>
      compiled.actors
        .filter((a) => Boolean(a.badge))
        .map((a) => ({
          id: `actor-${a.id}`,
          label: a.badge!,
          kind: a.badgeKind,
          actorId: a.id,
        })),
    [compiled]
  );

  const guideBadges = useMemo<Floating3DBadgeItem[]>(() => {
    const seen = new Set<string>();
    const items: Floating3DBadgeItem[] = [];
    const pushGuide = (id: string, label?: string) => {
      if (!label || seen.has(id)) return;
      seen.add(id);
      items.push({ id: `guide-${id}`, label, kind: "guide" });
    };
    for (const g of compiled.prompt.guides) pushGuide(g.id, g.label);
    for (const st of compiled.resolution.steps) {
      for (const g of st.guides) pushGuide(g.id, g.label);
    }
    return items;
  }, [compiled]);

  const floatingBadges = useMemo<Floating3DBadgeItem[]>(
    () => [...actorBadges, ...guideBadges],
    [actorBadges, guideBadges]
  );

  const actorBadgesRef = useRef(actorBadges);
  const guideBadgesRef = useRef(guideBadges);
  useEffect(() => {
    actorBadgesRef.current = actorBadges;
    guideBadgesRef.current = guideBadges;
  }, [actorBadges, guideBadges]);

  useLayoutEffect(() => {
    const els = badgeElsRef.current;
    const umpEl = umpireBubbleRef.current;
    resetFloatingBadgeElements(els);
    if (umpEl) umpEl.style.display = "none";
    return () => {
      resetFloatingBadgeElements(els);
      if (umpEl) umpEl.style.display = "none";
    };
  }, [compiled.questionId]);

  useQuizPlaybackControls(ref, runtimeRef, compiledRef);

  // Initialize persistent Three.js stadium stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let readyNotified = false;
    const projVec = new THREE.Vector3();
    const spotTmp: HighlightedSpot[] = [];

    const notifyReadyOnce = () => {
      if (readyNotified) return;
      readyNotified = true;
      onReadyRef.current?.();
    };

    const { stage, dispose } = createStadiumStage(container, {
      initialCameraPosition: [0, 10, 9],
      defaultSize: { width: 800, height: 540 },
      minDistance: 2.4,
      lensConfig: QUIZ_LENS_CONFIG,
      onUserDragStart: () => {
        const s = runtimeRef.current;
        if (s) {
          s.userHasDragged = true;
          s.camTransition.active = false;
        }
      },
      onContextLost: () => {
        notifyReadyOnce();
      },
      onError: () => {
        notifyReadyOnce();
      },
      onResize: (_w, _h, _aspect, lens, activeStage) => {
        const s = runtimeRef.current;
        if (!s || !s.hasInitializedCam) return;
        applyAdaptivePullback(s.baseCamPos, s.baseCamTarget, lens.distScale, s.targetCamPos);
        if (!s.userHasDragged) {
          s.camTransition.active = false;
          activeStage.camera.position.copy(s.targetCamPos);
          activeStage.controls.target.copy(s.targetLookAt);
          activeStage.controls.update();
        }
      },
      onFrame: ({ dt, elapsed, now }) => {
        const s = runtimeRef.current;
        if (!s) return;
        stepQuizFrame({
          runtime: s,
          compiled: compiledRef.current,
          dt,
          elapsed,
          now,
          containerWidth: container.clientWidth,
          containerHeight: container.clientHeight,
          actorBadges: actorBadgesRef.current,
          guideBadges: guideBadgesRef.current,
          badgeEls: badgeElsRef.current,
          umpireBubbleEl: umpireBubbleRef.current,
          projVec,
          spotTmp,
          onTelemetry: onTelemetryRef.current,
        });
        notifyReadyOnce();
      },
    });

    if (!stage) {
      const errRaf = requestAnimationFrame(notifyReadyOnce);
      return () => {
        cancelAnimationFrame(errRaf);
        dispose();
      };
    }

    const highlights = createFieldHighlights(stage.effectsGroup);
    const guides = createQuizGuideRenderer(stage.effectsGroup);
    const fireworks = createFireworksEffect(stage.effectsGroup);

    runtimeRef.current = {
      stage,
      activeActors: [],
      actorInitMap: new Map(),
      droppedBat: null,
      highlights,
      guides,
      fireworks,
      baseCamPos: new THREE.Vector3(0, 10, 9),
      baseCamTarget: new THREE.Vector3(0, 0, -5),
      targetCamPos: new THREE.Vector3(0, 10, 9),
      targetLookAt: new THREE.Vector3(0, 0, -5),
      userHasDragged: false,
      hasInitializedCam: false,
      camTransition: {
        active: false,
        elapsed: 0,
        duration: 0.5,
        fromPos: new THREE.Vector3(),
        fromTarget: new THREE.Vector3(),
      },
      playback: {
        mode: "prompt_playing",
        localSec: 0,
        paused: false,
        rate: 1,
        inspectEndSec: 0,
        lastSituationKey: "",
        lastGuidesKey: "",
        lastCelebrateStep: -1,
        lastHitSoundKey: "",
        lastCatchSoundKey: "",
        lastTelemetryAt: 0,
      },
      activeGuides: [],
    };

    // Optional field coordinate picker in Dev Mode
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitVec = new THREE.Vector3();
    let pointerDownXY = { x: 0, y: 0 };

    const onDomPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };
    const onDomPointerUp = (e: PointerEvent) => {
      if (!onPickCoordRef.current) return;
      if (Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y) > 4) return;
      const rect = stage.renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, stage.camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitVec)) {
        const r2 = (n: number) => Math.round(n * 100) / 100;
        onPickCoordRef.current([r2(hitVec.x), 0, r2(hitVec.z)]);
      }
    };
    stage.renderer.domElement.addEventListener("pointerdown", onDomPointerDown);
    stage.renderer.domElement.addEventListener("pointerup", onDomPointerUp);

    return () => {
      stage.renderer.domElement.removeEventListener("pointerdown", onDomPointerDown);
      stage.renderer.domElement.removeEventListener("pointerup", onDomPointerUp);
      highlights.dispose();
      guides.dispose();
      fireworks.dispose();
      disposeObject3D(stage.actorsGroup, { removeChildren: true });
      disposeObject3D(stage.effectsGroup, { removeChildren: true });
      dispose();
      runtimeRef.current = null;
    };
  }, []);

  // Rebuild only actors & reset timeline when active question changes (zero WebGL context rebuild!)
  useEffect(() => {
    compiledRef.current = compiled;
    const s = runtimeRef.current;
    if (!s) return;

    disposeObject3D(s.stage.actorsGroup, { removeChildren: true });
    s.activeActors = [];
    s.actorInitMap.clear();
    s.droppedBat = null;
    s.fireworks.clear();
    s.stage.bleachers.setContinuousCheer(false);

    for (const preset of compiled.actors) {
      s.activeActors.push(
        spawnBaseballActor({
          id: preset.id,
          role: preset.role,
          team: preset.team,
          position: preset.position,
          rotationY: preset.rotationY,
          pose: preset.pose,
          hasBall: preset.hasBallInitially,
          hasCap: preset.hasCap ?? true,
          hasGlove: preset.hasGlove,
          parent: s.stage.actorsGroup,
        })
      );

      s.actorInitMap.set(preset.id, {
        pose: preset.pose,
        rotY: preset.rotationY,
        pos: [...preset.position],
        hasBall: preset.hasBallInitially,
      });
    }

    const anyDropBat =
      compiled.prompt.actorEvents.some((e) => e.dropBat) ||
      compiled.resolution.actorEvents.some((e) => e.dropBat);
    if (anyDropBat) {
      const bat = createBat3D();
      bat.position.set(0.75, 0.035, -0.45);
      bat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.3);
      bat.visible = false;
      s.stage.actorsGroup.add(bat);
      s.droppedBat = bat;
    }

    s.highlights.setStrikeZoneVisible(compiled.showStrikeZone);
    s.stage.scoreboard.setState(situationToScoreboardState(compiled.initialSituation));
    s.playback.lastSituationKey = "";
    s.playback.lastGuidesKey = "";
    s.playback.lastCelebrateStep = -1;
    s.playback.lastHitSoundKey = "";
    s.playback.lastCatchSoundKey = "";
    s.playback.paused = false;

    if (compiled.prompt.mode === "static_diagram" || compiled.prompt.durationSec <= 0.01) {
      s.playback.mode = "prompt_frozen";
      s.playback.localSec = 0;
    } else {
      s.playback.mode = "prompt_playing";
      s.playback.localSec = 0;
    }

    applyQuizCameraTarget(s, compiled.defaultCamera.pos, compiled.defaultCamera.target, false);
  }, [compiled]);

  // Toggle dev grid visibility
  useEffect(() => {
    const s = runtimeRef.current;
    if (s) {
      s.guides.setDevGridVisible(Boolean(devMode && showDevGrid));
    }
  }, [devMode, showDevGrid]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-50">
      <div
        ref={containerRef}
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      <Floating3DBadges
        items={floatingBadges}
        keyPrefix={compiled.questionId}
        badgeElsRef={badgeElsRef}
        umpireBubbleRef={umpireBubbleRef}
      />
    </div>
  );
}
