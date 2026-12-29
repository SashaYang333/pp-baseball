"use client";

import { useCallback } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import { COMIC_CHAPTERS } from "@/data/rules";
import { MiniDiamondRunner } from "./MiniDiamondRunner";
import { RuleHighlight, RuleNarration } from "./RuleRichText";
import { RulesGlossaryFootnote } from "./RulesGlossaryFootnote";
import { RulesHudActionButtons } from "./RulesHudActionButtons";
import type { RulesHudViewProps } from "./useRulesHudController";

export function RulesHudMobile(props: RulesHudViewProps) {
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

  const renderInlineGlossary = useCallback(
    (text: string) => <InlineGlossaryText text={text} />,
    []
  );

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 md:hidden">
      <div
        data-tour-hud="mobile"
        className={`relative flex w-full flex-col border-t-2 border-emerald-500/45 bg-white/96 pt-2.5 pr-[max(0.875rem,env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] shadow-[0_-6px_24px_rgba(15,23,42,0.12)] backdrop-blur-md ${
          isHudCollapsed
            ? ""
            : "min-h-[calc(224px+env(safe-area-inset-bottom))] max-h-[58svh]"
        }`}
      >
        {/* Screen-Centered Progress aligned vertically with Chapter Tag */}
        <span
          data-tour-id="step-progress"
          className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 font-mono text-xs font-extrabold tabular-nums text-[#1D3557]"
        >
          {stepLabel}
        </span>

        {isHudCollapsed ? (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-300/90 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-[#1D3557] shadow-2xs">
              {chapterName}
            </span>
          </div>
        ) : (
          /* Floated right 112px Diamond flush with Chapter Tag, with Title & Narration wrapping cleanly around it */
          <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div data-tour-id="diamond-runner" className="float-right mb-1.5 ml-3">
              <MiniDiamondRunner
                chapterIndex={chapterIndex}
                chapters={COMIC_CHAPTERS}
                slideIndex={slideIndex}
                totalSlides={slides.length}
                isComplete={isLast}
                className="h-[120px] w-[120px]"
                onSelectChapter={(idx) => {
                  const target = COMIC_CHAPTERS[idx];
                  if (target) onSelectChapter(target.id);
                }}
              />
            </div>

            <span
              data-tour-id="chapter-badge"
              className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-300/90 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-[#1D3557] shadow-2xs"
            >
              {chapterName}
            </span>
            <h2
              data-tour-id="slide-content"
              className="mt-2 text-[15px] font-extrabold leading-[1.4] text-[#1D3557]"
            >
              {slide.title}
            </h2>
            <div data-tour-id="slide-content">
              <RuleNarration
                key={slide.id}
                narration={slide.narration}
                link={slide.link}
                renderText={renderInlineGlossary}
                firstParagraphClassName="mt-1.5 text-[13px] leading-[1.6] text-slate-700"
                nextParagraphClassName="mt-1.5 text-[13px] leading-[1.6] text-slate-700"
              />
            </div>
            {slide.highlight && (
              <div
                data-tour-id="slide-content"
                className="mt-2 clear-both rounded-xl border border-amber-300/75 bg-amber-50/90 px-2.5 py-1.5 text-xs font-semibold leading-snug text-[#1D3557]"
              >
                <RuleHighlight
                  key={slide.id}
                  content={slide.highlight}
                  renderText={renderInlineGlossary}
                />
              </div>
            )}
            <RulesGlossaryFootnote slide={slide} className="mt-1.5 clear-both" />
          </div>
        )}

        {/* Bottom-Right Action Buttons + Collapse/Expand */}
        <div className="mt-2.5 flex shrink-0 items-center justify-end gap-1.5">
          <RulesHudActionButtons {...props} />
          <button
            type="button"
            data-tour-id="collapse-btn"
            onClick={onToggleCollapse}
            aria-expanded={!isHudCollapsed}
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
          >
            <span>{isHudCollapsed ? "展开" : "收起"}</span>
            {isHudCollapsed ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
