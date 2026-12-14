"use client";

import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { RulesHudViewProps } from "./useRulesHudController";

type RulesHudActionButtonsProps = Pick<
  RulesHudViewProps,
  | "isFirst"
  | "isLast"
  | "prevChapter"
  | "nextChapter"
  | "onReplay"
  | "onPrev"
  | "onNext"
  | "onSelectChapter"
>;

export function RulesHudActionButtons({
  isFirst,
  isLast,
  prevChapter,
  nextChapter,
  onReplay,
  onPrev,
  onNext,
  onSelectChapter,
}: RulesHudActionButtonsProps) {
  return (
    <>
      <button
        type="button"
        onClick={onReplay}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95 md:px-2"
      >
        <RotateCcw className="h-3 w-3" />
        <span>重播</span>
      </button>

      <div data-tour-id="page-nav" className="inline-flex items-center gap-1.5 md:gap-1">
        {isFirst && prevChapter ? (
          <button
            type="button"
            onClick={() => onSelectChapter(prevChapter.id)}
            className="inline-flex items-center gap-0.5 rounded-full border border-[#1D3557]/25 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-200/80 active:scale-95 md:px-2"
          >
            <ChevronLeft className="h-3 w-3" />
            <span>上一篇</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onPrev}
            disabled={isFirst}
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 md:px-2"
          >
            <ChevronLeft className="h-3 w-3" />
            <span>上一页</span>
          </button>
        )}

        {isLast && nextChapter ? (
          <button
            type="button"
            onClick={() => onSelectChapter(nextChapter.id)}
            className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95 md:px-2.5"
          >
            <span>下一篇</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            disabled={isLast}
            className="inline-flex items-center gap-0.5 rounded-full bg-[#E63946] px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#d32f3d] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 md:px-2.5"
          >
            <span>下一页</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </>
  );
}
