"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import { COMIC_CHAPTERS } from "@/data/rules";
import { MiniDiamondRunner } from "./MiniDiamondRunner";
import { RuleHighlight, RuleNarration } from "./RuleRichText";
import { RulesGlossaryFootnote } from "./RulesGlossaryFootnote";
import { RulesHudActionButtons } from "./RulesHudActionButtons";
import type { RulesHudViewProps } from "./useRulesHudController";

const VIEWPORT_MARGIN = 12;
const TOPBAR_SAFE_TOP = 80;

export function RulesHudDesktop(props: RulesHudViewProps) {
  const {
    chapterIndex,
    slides,
    slide,
    slideIndex,
    stepLabel,
    chapterName,
    isLast,
    isHudCollapsed,
    onToggleCollapse,
    onSelectChapter,
  } = props;

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragSessionRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    minDx: number;
    maxDx: number;
    minDy: number;
    maxDy: number;
  } | null>(null);

  const renderInlineGlossary = useCallback(
    (text: string) => <InlineGlossaryText text={text} />,
    []
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, select, textarea, [data-no-drag]")) {
        return;
      }
      const cardEl = cardRef.current;
      if (!cardEl) return;

      const rect = cardEl.getBoundingClientRect();
      dragSessionRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originX: offset.x,
        originY: offset.y,
        minDx: VIEWPORT_MARGIN - rect.left,
        maxDx: window.innerWidth - VIEWPORT_MARGIN - rect.right,
        minDy: TOPBAR_SAFE_TOP - rect.top,
        maxDy: window.innerHeight - VIEWPORT_MARGIN - rect.bottom,
      };
      setIsDragging(true);
    },
    [offset.x, offset.y]
  );

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: globalThis.PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s) return;
      const dx = Math.max(s.minDx, Math.min(s.maxDx, e.clientX - s.startX));
      const dy = Math.max(s.minDy, Math.min(s.maxDy, e.clientY - s.startY));
      setOffset({ x: s.originX + dx, y: s.originY + dy });
    };

    const stopDragging = () => {
      dragSessionRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [isDragging]);

  return (
    <div
      ref={cardRef}
      data-tour-hud="desktop"
      data-tour-id="hud-card"
      onPointerDown={handlePointerDown}
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className={`pointer-events-auto absolute top-20 left-6 flex w-fit max-w-[calc(100%-3rem)] flex-col rounded-2xl border-2 border-emerald-500/45 bg-white/92 p-3.5 shadow-xl backdrop-blur-md ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {/* Top Row: Left (Chapter Tag + Progress + Buttons + Title) & Right (Diamond Runner) */}
      <div className="flex items-start gap-3">
        <div className="flex flex-col">
          {/* Controls Box: Row 1 & Row 2 share exact width so 1/12 aligns flush with 下一页 */}
          <div className="flex w-fit flex-col">
            {/* Row 1: Highlighted Chapter Tag + Step Progress */}
            <div className="flex items-center justify-between gap-2">
              <span
                data-tour-id="chapter-badge"
                className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-300/90 px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide text-[#1D3557] shadow-2xs"
              >
                {chapterName}
              </span>
              <span
                data-tour-id="step-progress"
                className="font-mono text-xs font-extrabold tabular-nums text-[#1D3557]"
              >
                {stepLabel}
              </span>
            </div>

            {/* Row 2: Action Buttons */}
            <div className="mt-2 flex items-center gap-1">
              <RulesHudActionButtons {...props} />

              {isHudCollapsed && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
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
              <div className="my-2.5 h-px w-full bg-slate-200/80" />
              <h2
                data-tour-id="slide-content"
                className="w-0 min-w-full text-base font-extrabold leading-snug text-[#1D3557]"
              >
                {slide.title}
              </h2>
            </>
          )}
        </div>

        {/* Top-Right Interactive Baseball Diamond Runner */}
        {!isHudCollapsed && (
          <div data-tour-id="diamond-runner" className="shrink-0">
            <MiniDiamondRunner
              chapterIndex={chapterIndex}
              chapters={COMIC_CHAPTERS}
              slideIndex={slideIndex}
              totalSlides={slides.length}
              isComplete={isLast}
              onSelectChapter={(idx) => {
                const target = COMIC_CHAPTERS[idx];
                if (target) onSelectChapter(target.id);
              }}
            />
          </div>
        )}
      </div>

      {/* Full-width Content & Bottom-Right Collapse Toggle when Expanded */}
      {!isHudCollapsed && (
        <>
          <div data-tour-id="slide-content" className="w-0 min-w-full">
            <RuleNarration
              key={slide.id}
              narration={slide.narration}
              link={slide.link}
              renderText={renderInlineGlossary}
              firstParagraphClassName="mt-2.5 w-full text-sm leading-relaxed text-slate-700"
              nextParagraphClassName="mt-1.5 w-full text-sm leading-relaxed text-slate-700"
              lastParagraphExtraClassName={slide.highlight ? "" : "pr-16"}
            />
          </div>
          {slide.highlight ? (
            <div className="mt-2 flex w-0 min-w-full items-end gap-2">
              <div className="min-w-0 flex-1">
                <div
                  data-tour-id="slide-content"
                  className="rounded-xl border border-amber-300/75 bg-amber-50/90 px-2.5 py-1.5 text-xs font-semibold leading-snug text-[#1D3557]"
                >
                  <RuleHighlight
                    key={slide.id}
                    content={slide.highlight}
                    renderText={renderInlineGlossary}
                  />
                </div>
                <RulesGlossaryFootnote slide={slide} className="mt-1.5 pl-0.5" />
              </div>
              <button
                type="button"
                data-tour-id="collapse-btn"
                onClick={onToggleCollapse}
                aria-expanded={true}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
              >
                <span>收起</span>
                <ChevronUp className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <>
              <RulesGlossaryFootnote slide={slide} className="mt-1.5 w-0 min-w-full pr-16" />
              <button
                type="button"
                data-tour-id="collapse-btn"
                onClick={onToggleCollapse}
                aria-expanded={true}
                className="absolute right-3.5 bottom-3.5 inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
              >
                <span>收起</span>
                <ChevronUp className="h-3 w-3" />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
