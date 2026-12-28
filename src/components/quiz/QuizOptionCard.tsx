"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import type { GlossaryTermSummary } from "@/data/glossary";
import type { QuizOption, QuizQuestionItem } from "@/lib/quiz/types";

export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function deterministicShuffleOptions(question: QuizQuestionItem): QuizOption[] {
  const copy = [...question.question.options];
  let seed = 0;
  for (let i = 0; i < question.id.length; i++) {
    seed = (seed * 31 + question.id.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface QuizOptionCardProps {
  option: QuizOption;
  letter: string;
  isPicked: boolean;
  isAnswered: boolean;
  glossaryTerms?: GlossaryTermSummary[];
  onChoose: (opt: QuizOption) => void;
}

export function QuizOptionCard({
  option,
  letter,
  isPicked,
  isAnswered,
  glossaryTerms,
  onChoose,
}: QuizOptionCardProps) {
  const showCorrect = isAnswered && option.isCorrect;
  const showWrong = isAnswered && isPicked && !option.isCorrect;
  const plainOptionText = option.text
    .replace(/\[\[([^|\]]+)(?:\|[^\]]+)?\]\]/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");

  return (
    <div
      data-active={isPicked}
      className={`group relative flex w-full flex-col rounded-2xl border px-3.5 py-3 text-left transition-all ${
        showCorrect
          ? "cursor-default border-emerald-500 bg-emerald-50/85 ring-2 ring-emerald-500/20"
          : showWrong
            ? "cursor-default border-rose-400 bg-rose-50/85 ring-2 ring-rose-400/20"
            : isAnswered
              ? "cursor-default border-slate-200/80 bg-slate-50/60 opacity-75"
              : "border-[#1D3557]/12 bg-white hover:border-[#C81E1E]/55 hover:bg-[#FAF8F5] has-[>button:active]:scale-[0.995]"
      }`}
    >
      {!isAnswered && (
        <button
          type="button"
          onClick={() => onChoose(option)}
          aria-label={`选项 ${letter}: ${plainOptionText}`}
          aria-pressed={isPicked}
          className="absolute inset-0 z-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
        />
      )}

      <div className="pointer-events-none relative z-10 [&_button]:pointer-events-auto">
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
              showCorrect
                ? "bg-emerald-600 text-white"
                : showWrong
                  ? "bg-[#E63946] text-white"
                  : "bg-slate-100 text-[#1D3557]"
            } ${
              !isAnswered ? "group-hover:bg-[#C81E1E] group-hover:text-white" : ""
            }`}
          >
            {letter}
          </span>

          <span className="flex-1 text-sm font-semibold leading-snug text-[#1D3557]">
            <InlineGlossaryText text={option.text} terms={glossaryTerms} />
          </span>

          {showCorrect && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />}
          {showWrong && <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />}
        </div>

        {isAnswered && (
          <p
            className={`mt-2 pl-8.5 text-xs leading-relaxed ${
              showCorrect
                ? "font-semibold text-emerald-800"
                : showWrong
                  ? "font-semibold text-rose-800"
                  : "text-slate-600"
            }`}
          >
            <InlineGlossaryText text={option.rebuttal} terms={glossaryTerms} />
          </p>
        )}
      </div>
    </div>
  );
}

interface QuizOptionsListProps {
  options: QuizOption[];
  selectedOptionId: string | null;
  isAnswered: boolean;
  glossaryTerms?: GlossaryTermSummary[];
  onChoose: (opt: QuizOption) => void;
}

export function QuizOptionsList({
  options,
  selectedOptionId,
  isAnswered,
  glossaryTerms,
  onChoose,
}: QuizOptionsListProps) {
  return (
    <div data-quiz-tour-id="quiz-options" className="space-y-2.5">
      {options.map((opt, idx) => (
        <QuizOptionCard
          key={opt.id}
          option={opt}
          letter={OPTION_LETTERS[idx]}
          isPicked={selectedOptionId === opt.id}
          isAnswered={isAnswered}
          glossaryTerms={glossaryTerms}
          onChoose={onChoose}
        />
      ))}
    </div>
  );
}
