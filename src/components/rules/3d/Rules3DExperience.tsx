"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { HelpCircle } from "lucide-react";
import {
  InlineGlossaryTermsProvider,
  type InlineGlossaryEntry,
} from "@/components/shared/InlineGlossaryText";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { RulesHudDesktop } from "./RulesHudDesktop";
import { RulesHudMobile } from "./RulesHudMobile";
import {
  RulesOnboardingTour,
  hasSeenRulesTour,
  markRulesTourSeen,
} from "./RulesOnboardingTour";
import { useRulesHudController } from "./useRulesHudController";

const Rules3DCanvas = dynamic(
  () => import("./Rules3DCanvas").then((mod) => mod.Rules3DCanvas),
  {
    ssr: false,
    loading: () => <BaseballLoading visible />,
  }
);

const DevCameraRecorder =
  process.env.NODE_ENV !== "production"
    ? dynamic(
        () => import("./DevCameraRecorder").then((mod) => mod.DevCameraRecorder),
        { ssr: false }
      )
    : null;

export function Rules3DExperience({
  initialSlideId,
  initialStep,
  glossaryTerms = [],
}: {
  initialSlideId?: string;
  initialStep?: string;
  glossaryTerms?: readonly InlineGlossaryEntry[];
}) {
  const [sceneReady, setSceneReady] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const autoTourCheckedRef = useRef(false);

  const {
    hudProps,
    replayTrigger,
    celebrateSignal,
    cameraReaderRef,
    isDebugMode,
    expandHud,
  } = useRulesHudController({
    initialSlideId,
    initialStep,
  });

  // Auto-open onboarding tour once the 3D stadium has finished loading & rendering (expires after 1 month)
  useEffect(() => {
    if (!sceneReady || autoTourCheckedRef.current) return;
    if (hasSeenRulesTour()) {
      autoTourCheckedRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      autoTourCheckedRef.current = true;
      markRulesTourSeen();
      expandHud();
      setIsTourOpen(true);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [expandHud, sceneReady]);

  const handleOpenTour = useCallback(() => {
    expandHud();
    setIsTourOpen(true);
  }, [expandHud]);

  return (
    <InlineGlossaryTermsProvider terms={glossaryTerms}>
      <div className="fixed inset-0 flex w-full flex-col select-none overflow-hidden overscroll-none bg-sky-50 pt-[var(--site-topbar-offset)] md:relative md:block md:h-dvh md:min-h-[580px] md:pt-0">
      {/* 3D Stadium Viewport: fixed height on mobile (above spacer) so flipping slides never resizes 3D */}
      <div
        data-tour-id="stadium-3d"
        className="relative min-h-0 flex-1 w-full md:h-full"
      >
        <Rules3DCanvas
          slideId={hudProps.slide.id}
          replayTrigger={replayTrigger}
          celebrateSignal={celebrateSignal}
          cameraReaderRef={cameraReaderRef}
          onReady={() => setSceneReady(true)}
        />

        {/* Mobile Touch Hint (top-left of 3D pane, clear of bottom expanding card) */}
        <div
          data-tour-avoid="camera-hint"
          className="pointer-events-none absolute top-2.5 left-3 z-10 flex items-center gap-2 whitespace-nowrap rounded-full border border-white/70 bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#1D3557] shadow-xs backdrop-blur-md md:hidden"
        >
          <span>单指旋转</span>
          <span>双指缩放</span>
        </div>

        {/* Mobile Replay Tour Button (top-right of 3D pane) */}
        <button
          type="button"
          onClick={handleOpenTour}
          aria-label="查看操作引导"
          title="查看操作引导"
          className="absolute top-2.5 right-3 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-white/85 text-[#1D3557] shadow-xs backdrop-blur-md transition hover:bg-white active:scale-95 md:hidden"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>

      {/* Fixed-height Mobile Spacer: locks 3D viewport height across all slides while card grows upward */}
      <div
        aria-hidden="true"
        className={`shrink-0 md:hidden ${
          hudProps.isHudCollapsed
            ? "h-[calc(76px+env(safe-area-inset-bottom))]"
            : "h-[calc(224px+env(safe-area-inset-bottom))]"
        }`}
      />

      {/* Mobile Docked Bottom Card (<768px) */}
      <RulesHudMobile {...hudProps} />

      {/* Desktop Floating Top-Left HUD Card (>=768px) */}
      <div className="pointer-events-none absolute inset-0 z-20 mx-auto hidden max-w-6xl min-[1441px]:max-w-[1440px] md:block">
        <RulesHudDesktop {...hudProps} />

        {/* Top-Right Camera Viewpoint Recorder (enabled only with ?debug=1) */}
        {process.env.NODE_ENV !== "production" && isDebugMode && DevCameraRecorder && (
          <DevCameraRecorder slideId={hudProps.slide.id} cameraReaderRef={cameraReaderRef} />
        )}
      </div>

      {/* Desktop Bottom-Center Interactive Hint */}
      <div
        data-tour-avoid="camera-hint"
        className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-[13px] font-semibold text-[#1D3557] shadow-xs backdrop-blur-md md:flex"
      >
        <span>左键拖拽旋转</span>
        <span>右键拖拽平移</span>
        <span>滚轮缩放</span>
      </div>

      {/* Desktop Bottom-Right Replay Tour Button */}
      <button
        type="button"
        onClick={handleOpenTour}
        aria-label="查看操作引导"
        title="查看操作引导"
        className="absolute right-5 bottom-4 z-20 hidden h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/90 text-[#1D3557] shadow-xs backdrop-blur-md transition hover:bg-white hover:shadow-sm active:scale-95 md:inline-flex"
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      {/* First-visit / Replayable Step-by-Step Onboarding Spotlight Tour */}
      <RulesOnboardingTour open={isTourOpen} onClose={() => setIsTourOpen(false)} />
    </div>
    </InlineGlossaryTermsProvider>
  );
}
