"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Lightbulb, RotateCcw, ShieldAlert } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import type { GlossaryTermSummary } from "@/data/glossary";
import type { QuizQuestionItem } from "@/lib/quiz/types";

interface QuizExplanationPanelProps {
  explanation: QuizQuestionItem["explanation"];
  isCorrectAnswer: boolean;
  displayStepIndex: number;
  glossaryTerms?: GlossaryTermSummary[];
  onReplay: () => void;
  onInspectStep: (stepId: string, stepIdx: number) => void;
}

export function QuizExplanationPanel({
  explanation,
  isCorrectAnswer,
  displayStepIndex,
  glossaryTerms,
  onReplay,
  onInspectStep,
}: QuizExplanationPanelProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#1D3557]/12 bg-[#FAF8F5] p-3.5 sm:p-4">
      {/* 1. Core Summary + Key Takeaway */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
            isCorrectAnswer ? "bg-emerald-600 text-white" : "bg-[#E63946] text-white"
          }`}
        >
          {isCorrectAnswer ? "判断正确！" : "这球有坑，看正解 ↓"}
        </span>

        <button
          type="button"
          onClick={onReplay}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs hover:bg-slate-50"
        >
          <RotateCcw className="h-3 w-3" />
          重播完整正解
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-700 sm:text-[13px]">
        <InlineGlossaryText text={explanation.summary} terms={glossaryTerms} />
      </p>

      <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs font-bold text-[#1D3557]">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <InlineGlossaryText text={explanation.keyTakeaway} terms={glossaryTerms} />
      </div>

      {/* 2. Clickable 3D Step-by-Step Breakdown */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-[#1D3557]/75">
          <span>分步 3D 复盘（点击步骤在球场逐拍查看）</span>
        </div>
        <div className="space-y-1.5">
          {explanation.steps.map((step, sIdx) => {
            const isActiveStep = displayStepIndex === sIdx;
            return (
              <div
                key={step.stepId}
                data-active={isActiveStep}
                className={`relative w-full rounded-xl border px-3 py-2 text-left transition ${
                  isActiveStep
                    ? "border-[#1D3557] bg-white shadow-sm ring-1 ring-[#1D3557]/15"
                    : "border-slate-200/90 bg-white/75 hover:border-[#1D3557]/40 hover:bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onInspectStep(step.stepId, sIdx)}
                  aria-label={`查看步骤 ${sIdx + 1}: ${step.title}`}
                  aria-pressed={isActiveStep}
                  className="absolute inset-0 z-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3557]"
                />
                <div className="pointer-events-none relative z-10 [&_button]:pointer-events-auto">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1D3557]">{step.title}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActiveStep ? "bg-[#1D3557] text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {isActiveStep ? "演示中" : "看这步"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    <InlineGlossaryText text={step.detail} terms={glossaryTerms} />
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Pitfall & Optional Deep Link to /rules */}
      <div className="flex items-start gap-2 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-xs leading-relaxed text-rose-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
        <div>
          <span className="font-extrabold">常见误区：</span>
          <InlineGlossaryText text={explanation.pitfall} terms={glossaryTerms} />
        </div>
      </div>

      {explanation.relatedRuleSlideId && (
        <Link
          href={`/rules?s=${explanation.relatedRuleSlideId}`}
          className="flex items-center justify-between rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-xs font-bold text-[#1D4ED8] transition hover:bg-blue-100/70"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            没太吃透底层规则？去 3D 沙盘重温《
            {explanation.relatedRuleLabel ?? "相关规则"}》
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        </Link>
      )}
    </div>
  );
}
