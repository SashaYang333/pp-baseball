"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Camera, Check, Copy, HelpCircle, Trash2 } from "lucide-react";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import type { CameraPoseSnapshot } from "./Rules3DCanvas";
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

const DEV_VIEWS_STORAGE_KEY = "pp-baseball:dev-recorded-views";

function readStoredViews(): Record<string, CameraPoseSnapshot> {
  try {
    const raw = window.localStorage.getItem(DEV_VIEWS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CameraPoseSnapshot>) : {};
  } catch {
    return {};
  }
}

function DevCameraRecorder({
  slideId,
  cameraReaderRef,
}: {
  slideId: string;
  cameraReaderRef: MutableRefObject<(() => CameraPoseSnapshot | null) | null>;
}) {
  const [recordedViews, setRecordedViews] =
    useState<Record<string, CameraPoseSnapshot>>(readStoredViews);
  const [collapsed, setCollapsed] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const showCopied = (label: string) => {
    setCopyFeedback(label);
    window.setTimeout(() => {
      setCopyFeedback((prev) => (prev === label ? null : prev));
    }, 1600);
  };

  const handleRecordCurrentView = () => {
    const snap = cameraReaderRef.current?.();
    if (!snap) return;
    setRecordedViews((prev) => {
      const next = { ...prev, [slideId]: snap };
      try {
        window.localStorage.setItem(DEV_VIEWS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    showCopied("已记录本话");
  };

  const handleCopyCurrentView = async () => {
    const snap = cameraReaderRef.current?.();
    if (!snap) return;
    await navigator.clipboard.writeText(JSON.stringify({ [slideId]: snap }, null, 2));
    showCopied("已复制本话");
  };

  const handleCopyAllViews = async () => {
    await navigator.clipboard.writeText(JSON.stringify(recordedViews, null, 2));
    showCopied(`已复制全部 (${Object.keys(recordedViews).length})`);
  };

  const handleClearRecordedViews = () => {
    setRecordedViews({});
    try {
      window.localStorage.removeItem(DEV_VIEWS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    showCopied("已清空");
  };

  const recordedCount = Object.keys(recordedViews).length;
  const currentRecorded = recordedViews[slideId];

  return (
    <div className="pointer-events-auto absolute top-20 right-4 z-20 flex w-[264px] flex-col rounded-2xl border border-white/85 bg-white/92 p-3 text-xs shadow-lg backdrop-blur-md sm:right-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#1D3557]">
          <Camera className="h-3.5 w-3.5 text-[#E63946]" />
          <span>视角录制</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
            已录 {recordedCount}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#1D3557]"
        >
          {collapsed ? "展开" : "收起"}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex items-center justify-between rounded-lg bg-slate-100/90 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
            <span className="truncate font-semibold">{slideId}</span>
            {currentRecorded ? (
              <span className="inline-flex items-center gap-0.5 font-sans text-[10px] font-bold text-emerald-700">
                <Check className="h-3 w-3" />
                已录
              </span>
            ) : (
              <span className="font-sans text-[10px] text-slate-400">未录</span>
            )}
          </div>

          {currentRecorded && (
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2 py-1 font-mono text-[10px] leading-relaxed text-emerald-900">
              <div>pos: [{currentRecorded.cameraPos.join(", ")}]</div>
              <div>tgt: [{currentRecorded.cameraTarget.join(", ")}]</div>
            </div>
          )}

          <button
            type="button"
            onClick={handleRecordCurrentView}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D3557] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#162944]"
          >
            <Camera className="h-3.5 w-3.5" />
            {currentRecorded ? "更新本话视角" : "记录当前视角"}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCurrentView}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#1D3557] transition hover:bg-slate-50"
            >
              <Copy className="h-3 w-3" />
              复制本话
            </button>
            <button
              type="button"
              onClick={handleCopyAllViews}
              disabled={recordedCount === 0}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#E63946] px-2 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#d32f3d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Copy className="h-3 w-3" />
              复制全部
            </button>
            {recordedCount > 0 && (
              <button
                type="button"
                onClick={handleClearRecordedViews}
                title="清空已记录视角"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-[#E63946]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {copyFeedback && (
            <div className="text-center text-[11px] font-bold text-emerald-700">
              ✓ {copyFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Rules3DExperience({
  initialSlideId,
  initialStep,
}: {
  initialSlideId?: string;
  initialStep?: string;
}) {
  const searchParams = useSearchParams();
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
    initialSlideId: initialSlideId ?? searchParams.get("s") ?? undefined,
    initialStep: initialStep ?? searchParams.get("p") ?? undefined,
    disableKeyboardNav: isTourOpen,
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
    <div className="relative flex h-dvh w-full flex-col select-none overflow-hidden bg-sky-50 pt-16 sm:pt-[74px] md:block md:min-h-[580px] md:pt-0">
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
        {isDebugMode && (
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
  );
}
