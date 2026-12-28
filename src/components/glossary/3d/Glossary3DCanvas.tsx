"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { computeFloatingBadges } from "@/components/rules/3d/canvas/frameUpdates";
import type { FloatingBadgeItem } from "@/components/rules/3d/canvas/types";
import {
  Floating3DBadges,
  resetFloatingBadgeElements,
} from "@/components/shared/3d/Floating3DBadges";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import type { GlossaryTerm, StadiumSceneJson } from "@/data/glossary";
import type { StatSliderValues } from "./scoreboardAnalytics";
import { computeTimelineBadges } from "./timeline/resolveTimelineScene";
import { useGlossary3DScene, type PitchLabCameraAngle } from "./useGlossary3DScene";

export type { PitchLabCameraAngle };

interface Glossary3DCanvasProps {
  term: GlossaryTerm;
  scene?: StadiumSceneJson;
  claimId?: number;
  paused?: boolean;
  replayTrigger: number;
  pitchLabAngle: PitchLabCameraAngle;
  pitchLabSlowMo: boolean;
  statSliders: StatSliderValues;
  enableWheelZoom?: boolean;
  onReady?: () => void;
}

export function Glossary3DCanvas({
  term,
  scene,
  claimId = 0,
  paused = false,
  replayTrigger,
  pitchLabAngle,
  pitchLabSlowMo,
  statSliders,
  enableWheelZoom = false,
  onReady,
}: Glossary3DCanvasProps) {
  const resolvedScene =
    scene ??
    (term.stage?.mode === "stadium"
      ? term.stage.cases
        ? term.stage.cases[0].scene
        : term.stage.scene
      : undefined);
  const badgeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const activeReadyKey = `${claimId}:${term.id}`;
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const isSceneReady = !paused && readyKey === activeReadyKey;
  const handleReady = useCallback(
    (completedKey: string) => {
      setReadyKey(completedKey);
      onReady?.();
    },
    [onReady]
  );

  // Reset ready state and hide stale badge DOM synchronously before paint on term/claim/scene switch or pause.
  useLayoutEffect(() => {
    const els = badgeElsRef.current;
    resetFloatingBadgeElements(els);
    return () => {
      resetFloatingBadgeElements(els);
    };
  }, [activeReadyKey, resolvedScene?.id, paused]);

  const badgeItems = useMemo<FloatingBadgeItem[]>(() => {
    if (!term.stage || term.stage.mode === "scoreboard") {
      return [];
    }
    if (term.stage.mode === "pitch-lab") {
      return [
        {
          id: "pitch-plate-label",
          label: `${term.term}（好球带视角）`,
          anchor: new THREE.Vector3(0, 1.18, 0),
          kind: "base",
        },
      ];
    }
    if (!resolvedScene) return [];
    if (resolvedScene.schema === "baseball-play/v1") {
      return computeTimelineBadges(resolvedScene);
    }
    return computeFloatingBadges(resolvedScene.choreography);
  }, [term, resolvedScene]);

  const isStaticView = Boolean(
    term.stage?.mode === "scoreboard" && term.stage.staticView
  );
  const { containerRef } = useGlossary3DScene({
    term,
    scene: resolvedScene,
    claimId,
    paused,
    replayTrigger,
    pitchLabAngle,
    pitchLabSlowMo,
    statSliders,
    badgeItems,
    badgeElsRef,
    enableWheelZoom,
    onReady: handleReady,
  });

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-50">
      <div
        ref={containerRef}
        className={
          isStaticView
            ? "pointer-events-none h-full w-full cursor-default select-none"
            : "h-full w-full cursor-grab active:cursor-grabbing"
        }
      />

      <Floating3DBadges
        items={badgeItems}
        keyPrefix={`${term.id}-${resolvedScene?.id ?? "stage"}`}
        visible={isSceneReady}
        badgeElsRef={badgeElsRef}
        compactPill
      />

      <BaseballLoading
        visible={!isSceneReady}
        className="z-20 bg-sky-50"
        textClassName="text-[#1D3557]"
      />
    </div>
  );
}
