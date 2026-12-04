"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MutableRefObject,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { COMIC_CHAPTERS, type ComicChapterId } from "@/data/rules";
import { MiniDiamondRunner } from "./MiniDiamondRunner";
import { Rules3DCanvas, type CameraPoseSnapshot } from "./Rules3DCanvas";

const DEV_VIEWS_STORAGE_KEY = "pp-baseball:dev-recorded-views";
const subscribeNoop = () => () => {};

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
    <div className="pointer-events-auto absolute top-4 right-4 z-20 flex w-[264px] flex-col rounded-2xl border border-white/85 bg-white/92 p-3 text-xs shadow-lg backdrop-blur-md">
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

function resolveRuleLocation(
  slideParam?: string | null,
  stepParam?: string | null
): { chapterId: ComicChapterId; slideIndex: number } {
  if (slideParam) {
    for (const ch of COMIC_CHAPTERS) {
      const idx = ch.slides.findIndex((s) => s.id === slideParam);
      if (idx !== -1) return { chapterId: ch.id, slideIndex: idx };
    }
  }
  if (stepParam) {
    const match = /^(\d+)-(\d+)$/.exec(stepParam.trim());
    if (match) {
      const chIdx = Number(match[1]) - 1;
      const slIdx = Number(match[2]) - 1;
      const ch = COMIC_CHAPTERS[chIdx];
      if (ch && ch.slides[slIdx]) {
        return { chapterId: ch.id, slideIndex: slIdx };
      }
    }
  }
  return { chapterId: COMIC_CHAPTERS[0].id, slideIndex: 0 };
}

export function Rules3DExperience({
  initialSlideId,
  initialStep,
}: {
  initialSlideId?: string;
  initialStep?: string;
}) {
  const searchParams = useSearchParams();
  const initialLoc = resolveRuleLocation(
    initialSlideId ?? searchParams.get("s") ?? undefined,
    initialStep ?? searchParams.get("p") ?? undefined
  );
  const [chapterId, setChapterId] = useState<ComicChapterId>(initialLoc.chapterId);
  const [slideIndex, setSlideIndex] = useState(initialLoc.slideIndex);
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [celebrateSignal, setCelebrateSignal] = useState(0);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);

  const cameraReaderRef = useRef<(() => CameraPoseSnapshot | null) | null>(null);
  const isDebugMode = useSyncExternalStore(
    subscribeNoop,
    () => new URLSearchParams(window.location.search).get("debug") === "1",
    () => false
  );

  const chapterIndex = COMIC_CHAPTERS.findIndex((c) => c.id === chapterId);
  const chapter = COMIC_CHAPTERS[chapterIndex] ?? COMIC_CHAPTERS[0];
  const slides = chapter.slides;
  const slide = slides[slideIndex] ?? slides[0];

  const isFirst = slideIndex === 0;
  const isLast = slideIndex === slides.length - 1;
  const prevChapter = COMIC_CHAPTERS[chapterIndex - 1] ?? null;
  const nextChapter = COMIC_CHAPTERS[chapterIndex + 1] ?? null;

  const handleSelectChapter = (nextId: ComicChapterId) => {
    if (nextId === chapterId) return;
    setChapterId(nextId);
    setSlideIndex(0);
    setReplayTrigger((n) => n + 1);
  };

  const handlePrev = useCallback(() => {
    setSlideIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    setSlideIndex((i) => {
      const nextIdx = Math.min(slides.length - 1, i + 1);
      if (nextIdx === slides.length - 1 && i !== nextIdx) {
        setCelebrateSignal((n) => n + 1);
      }
      return nextIdx;
    });
  }, [slides.length]);

  const handleReplay = () => {
    setReplayTrigger((n) => n + 1);
    if (isLast) {
      setCelebrateSignal((n) => n + 1);
    }
  };

  useEffect(() => {
    const targetSearch = `?s=${encodeURIComponent(slide.id)}`;
    if (window.location.search !== targetSearch) {
      const nextUrl = `${window.location.pathname}${targetSearch}`;
      if (!window.location.search) {
        window.history.replaceState(null, "", nextUrl);
      } else {
        window.history.pushState(null, "", nextUrl);
      }
    }
  }, [slide.id]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const loc = resolveRuleLocation(params.get("s"), params.get("p"));
      setChapterId(loc.chapterId);
      setSlideIndex(loc.slideIndex);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePrev, handleNext]);

  const stepLabel = `${slideIndex + 1}/${slides.length}`;
  const chapterName = `${chapterIndex + 1}. ${chapter.shortTitle.replace(/^\d+\s+/, "")}`;

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-5 sm:py-4">
      {/* Large Single-Container 3D Rule Learning Viewport */}
      <div className="relative h-[calc(100vh-5.6rem)] min-h-[620px] w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-sky-50 shadow-lg">
        <Rules3DCanvas
          slideId={slide.id}
          replayTrigger={replayTrigger}
          celebrateSignal={celebrateSignal}
          cameraReaderRef={isDebugMode ? cameraReaderRef : undefined}
        />

        {/* Fixed Top-Left HUD Rule Explanation Card (unaffected by 3D camera rotation) */}
        <div className="pointer-events-auto absolute top-4 left-4 z-20 flex w-fit max-w-[calc(100%-2rem)] flex-col rounded-2xl border-2 border-emerald-500/45 bg-white/92 p-3.5 shadow-xl backdrop-blur-md">
          {/* Top Row: Left (Chapter Tag + Progress + Buttons + Title) & Right (Diamond Runner) */}
          <div className="flex items-start gap-3">
            <div className="flex flex-col">
              {/* Controls Box: Row 1 & Row 2 share exact width so 1/12 aligns flush with 下一页 */}
              <div className="flex w-fit flex-col">
                {/* Row 1: Highlighted Chapter Tag + Step Progress */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-300/90 px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide text-[#1D3557] shadow-2xs">
                    {chapterName}
                  </span>
                  <span className="font-mono text-xs font-extrabold tabular-nums text-[#1D3557]">
                    {stepLabel}
                  </span>
                </div>

                {/* Row 2: Action Buttons */}
                <div className="mt-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>重播</span>
                  </button>

                  {isFirst && prevChapter ? (
                    <button
                      type="button"
                      onClick={() => handleSelectChapter(prevChapter.id)}
                      className="inline-flex items-center gap-0.5 rounded-full border border-[#1D3557]/25 bg-slate-100 px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-200/80 active:scale-95"
                    >
                      <ChevronLeft className="h-3 w-3" />
                      <span>上一篇</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={isFirst}
                      className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3 w-3" />
                      <span>上一页</span>
                    </button>
                  )}

                  {isLast && nextChapter ? (
                    <button
                      type="button"
                      onClick={() => handleSelectChapter(nextChapter.id)}
                      className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95"
                    >
                      <span>下一篇</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={isLast}
                      className="inline-flex items-center gap-0.5 rounded-full bg-[#E63946] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#d32f3d] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span>下一页</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  )}

                  {isHudCollapsed && (
                    <button
                      type="button"
                      onClick={() => setIsHudCollapsed(false)}
                      aria-expanded={false}
                      className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
                    >
                      <span>展开</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {!isHudCollapsed && (
                <>
                  {/* Divider between Buttons and Title */}
                  <div className="my-2.5 h-px w-full bg-slate-200/80" />

                  {/* Row 3: Rule Title (wraps to controls width without stretching it) */}
                  <h2 className="w-0 min-w-full text-sm font-extrabold leading-snug text-[#1D3557] sm:text-base">
                    {slide.title}
                  </h2>
                </>
              )}
            </div>

            {/* Top-Right Interactive Baseball Diamond Runner */}
            {!isHudCollapsed && (
              <MiniDiamondRunner
                chapterIndex={chapterIndex}
                chapters={COMIC_CHAPTERS}
                slideIndex={slideIndex}
                totalSlides={slides.length}
                isComplete={isLast}
                onSelectChapter={(idx) => {
                  const target = COMIC_CHAPTERS[idx];
                  if (target) handleSelectChapter(target.id);
                }}
              />
            )}
          </div>

          {/* Full-width Content & Bottom-Right Collapse Toggle when Expanded */}
          {!isHudCollapsed && (
            <>
              <p className="mt-2.5 w-0 min-w-full pr-16 text-xs leading-relaxed text-slate-700 sm:text-sm">
                {slide.narration}
              </p>
              <button
                type="button"
                onClick={() => setIsHudCollapsed(true)}
                aria-expanded={true}
                className="absolute right-3.5 bottom-3.5 inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
              >
                <span>收起</span>
                <ChevronUp className="h-3 w-3" />
              </button>
            </>
          )}
        </div>

        {/* Top-Right Camera Viewpoint Recorder (enabled only with ?debug=1) */}
        {isDebugMode && (
          <DevCameraRecorder slideId={slide.id} cameraReaderRef={cameraReaderRef} />
        )}

        {/* Bottom-Right Interactive Hint */}
        <div className="pointer-events-none absolute right-4 bottom-4 z-10 hidden rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-[#1D3557] shadow-xs backdrop-blur-md sm:block">
          左键拖拽旋转 · 右键拖拽平移 · 滚轮缩放
        </div>
      </div>
    </div>
  );
}
