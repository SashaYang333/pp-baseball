"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Floating3DBadges,
  resetFloatingBadgeElements,
} from "@/components/shared/3d/Floating3DBadges";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { SLIDE_CHOREOGRAPHY } from "./slideChoreography";
import { computeFloatingBadges } from "./canvas/frameUpdates";
import type { CameraPoseSnapshot, Rules3DCanvasProps } from "./canvas/types";
import { useRules3DScene } from "./canvas/useRules3DScene";

export type { CameraPoseSnapshot, Rules3DCanvasProps };

export function Rules3DCanvas({
  slideId,
  replayTrigger,
  celebrateSignal,
  cameraReaderRef,
  onReady,
}: Rules3DCanvasProps) {
  const badgeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const [isSceneReady, setIsSceneReady] = useState(false);
  const handleReady = useCallback(() => {
    setIsSceneReady(true);
    onReady?.();
  }, [onReady]);

  // Reset ready state & stale badge DOM when preserved routes re-activate via React <Activity>.
  useLayoutEffect(() => {
    const els = badgeElsRef.current;
    resetFloatingBadgeElements(els);

    return () => {
      resetFloatingBadgeElements(els);
      setIsSceneReady(false);
    };
  }, []);

  const choreography = SLIDE_CHOREOGRAPHY[slideId];
  const badgeItems = useMemo(() => computeFloatingBadges(choreography), [choreography]);

  const { containerRef } = useRules3DScene({
    slideId,
    choreography,
    replayTrigger,
    celebrateSignal,
    cameraReaderRef,
    badgeItems,
    badgeElsRef,
    onReady: handleReady,
  });

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-50">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <Floating3DBadges
        items={badgeItems}
        keyPrefix={slideId}
        visible={isSceneReady}
        badgeElsRef={badgeElsRef}
      />

      <BaseballLoading
        visible={!isSceneReady}
        className="z-20 bg-sky-50"
        textClassName="text-[#1D3557]"
      />
    </div>
  );
}
