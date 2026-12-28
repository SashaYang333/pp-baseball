"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, ChevronRight,
  ChevronUp, Compass, HelpCircle, ListChecks, RotateCcw, Volume2, VolumeX,
} from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import type { GlossaryTermSummary } from "@/data/glossary";
import { gameSfx } from "@/lib/games/soundEffects";
import { fetchQuizQuestionsByLevel } from "@/lib/quiz/repository";
import {
  QUIZ_LEVEL_META, QUIZ_TAG_META,
  type QuizLevel, type QuizOption, type QuizQuestionItem, type QuizSituation,
} from "@/lib/quiz/types";
import { formatQuizPlaybackLabel, type Quiz3DHandle, type QuizPlaybackTelemetry } from "./3d/useQuizPlayback";
import { QuizExplanationPanel } from "./QuizExplanationPanel";
import { QuizOnboardingTour, hasSeenQuizTour, markQuizTourSeen } from "./QuizOnboardingTour";
import { deterministicShuffleOptions, QuizOptionsList } from "./QuizOptionCard";
import { QuizSituationHud } from "./QuizSituationHud";

const Quiz3DCanvas = dynamic(
  () => import("./3d/Quiz3DCanvas").then((mod) => mod.Quiz3DCanvas),
  { ssr: false, loading: () => <BaseballLoading visible /> }
);

const QuizDevDebugger =
  process.env.NODE_ENV !== "production"
    ? dynamic(() => import("./QuizDevDebugger").then((mod) => mod.QuizDevDebugger), { ssr: false })
    : null;

interface QuizPlayExperienceProps {
  initialLevel: QuizLevel;
  initialQuestionId?: string;
  initialDevMode?: boolean;
  glossaryTerms?: GlossaryTermSummary[];
}

const DEFAULT_SITUATION: QuizSituation = {
  inning: 1, half: "TOP", awayScore: 0, homeScore: 0,
  balls: 0, strikes: 0, outs: 0,
  bases: { first: false, second: false, third: false },
};

const OPTION_KEY_INDEX: Record<string, number> = {
  "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3, A: 0, B: 1, C: 2, D: 3,
};

export function QuizPlayExperience({
  initialLevel,
  initialQuestionId,
  initialDevMode = false,
  glossaryTerms,
}: QuizPlayExperienceProps) {
  const devMode = process.env.NODE_ENV !== "production" && initialDevMode;
  const router = useRouter();
  const canvasRef = useRef<Quiz3DHandle | null>(null);
  const autoTourCheckedRef = useRef(false);

  const [level, setLevel] = useState<QuizLevel>(initialLevel);
  const [loadedState, setLoadedState] = useState<{
    level: QuizLevel;
    questions: QuizQuestionItem[];
    error: string | null;
  } | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [overrideQuestion, setOverrideQuestion] = useState<QuizQuestionItem | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [sceneReady, setSceneReady] = useState(false);
  const [telemetry, setTelemetry] = useState<QuizPlaybackTelemetry | null>(null);
  const [muted, setMuted] = useState(() => gameSfx.isMuted());
  const [isMobileDrawerCollapsed, setIsMobileDrawerCollapsed] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [showDevGrid, setShowDevGrid] = useState(true);
  const [pickedCoord, setPickedCoord] = useState<[number, number, number] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchQuizQuestionsByLevel(level)
      .then((res) => {
        if (cancelled) return;
        setLoadedState({ level, questions: res.questions, error: null });
        const found = initialQuestionId && level === initialLevel
          ? res.questions.findIndex((q) => q.id === initialQuestionId)
          : -1;
        setQuestionIndex(found >= 0 ? found : 0);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedState({ level, questions: [], error: err instanceof Error ? err.message : "加载题库失败" });
      });
    return () => { cancelled = true; };
  }, [level, initialLevel, initialQuestionId]);

  const loading = !loadedState || loadedState.level !== level;
  const loadError = loadedState?.level === level ? loadedState.error : null;
  const questions = useMemo(
    () => (loadedState?.level === level ? loadedState.questions : []),
    [loadedState, level]
  );
  const activeQuestion = overrideQuestion ?? questions[questionIndex] ?? null;
  const renderedOptions = useMemo(
    () => (activeQuestion ? deterministicShuffleOptions(activeQuestion) : []),
    [activeQuestion]
  );

  const isAnswered = selectedOptionId !== null;
  const selectedOption = renderedOptions.find((o) => o.id === selectedOptionId) ?? null;
  const isCorrectAnswer = Boolean(selectedOption?.isCorrect);

  useEffect(() => {
    if (!activeQuestion || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    params.set("level", String(level));
    params.set("id", activeQuestion.id);
    if (devMode) params.set("dev", "1");
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [level, activeQuestion, devMode]);

  useEffect(() => {
    if (!sceneReady || !activeQuestion || autoTourCheckedRef.current) return;
    if (hasSeenQuizTour()) {
      autoTourCheckedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      autoTourCheckedRef.current = true;
      markQuizTourSeen();
      setIsMobileDrawerCollapsed(false);
      setIsTourOpen(true);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [sceneReady, activeQuestion]);

  const selectQuestionByIndex = useCallback((nextIdx: number) => {
    setQuestionIndex(nextIdx);
    setOverrideQuestion(null);
    setSelectedOptionId(null);
    setActiveStepIndex(-1);
    setPickerOpen(false);
    setIsMobileDrawerCollapsed(false);
  }, []);

  const handleChooseOption = useCallback((opt: QuizOption) => {
    if (isAnswered) return;
    gameSfx.unlock();
    setSelectedOptionId(opt.id);
    setActiveStepIndex(0);
    if (opt.isCorrect) gameSfx.playSuccessChime();
    else gameSfx.playErrorBuzz();
    canvasRef.current?.playResolution();
  }, [isAnswered]);

  const handleReplay = useCallback(() => {
    gameSfx.unlock();
    if (isAnswered) {
      setActiveStepIndex(0);
      canvasRef.current?.playResolution();
    } else {
      canvasRef.current?.playPrompt();
    }
  }, [isAnswered]);

  const handleInspectStep = useCallback((stepId: string, stepIdx: number) => {
    gameSfx.unlock();
    setActiveStepIndex(stepIdx);
    canvasRef.current?.playStep(stepId);
  }, []);

  const handleSwitchLevel = useCallback((nextLevel: QuizLevel) => {
    if (nextLevel === level) return;
    gameSfx.playUiTick();
    setSelectedOptionId(null);
    setActiveStepIndex(-1);
    setOverrideQuestion(null);
    setPickerOpen(false);
    setLevel(nextLevel);
  }, [level]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    gameSfx.setMuted(next);
  }, [muted]);

  useEffect(() => {
    if (isTourOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) return;
      if (!isAnswered && renderedOptions.length === 4 && e.key in OPTION_KEY_INDEX) {
        e.preventDefault();
        handleChooseOption(renderedOptions[OPTION_KEY_INDEX[e.key]]);
      }
      if (e.key === "ArrowLeft" && questionIndex > 0) selectQuestionByIndex(questionIndex - 1);
      else if (e.key === "ArrowRight" && questionIndex < questions.length - 1) selectQuestionByIndex(questionIndex + 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTourOpen, isAnswered, renderedOptions, handleChooseOption, questionIndex, questions.length, selectQuestionByIndex]);

  const currentSituation = telemetry?.situation ?? activeQuestion?.situation ?? DEFAULT_SITUATION;
  const levelMeta = QUIZ_LEVEL_META[level];
  const hasPrev = questionIndex > 0;
  const hasNext = questionIndex < questions.length - 1;
  const playbackLabel = useMemo(() => formatQuizPlaybackLabel(telemetry, activeQuestion), [telemetry, activeQuestion]);

  if (loading) {
    return (
      <div className="relative flex h-dvh w-full items-center justify-center bg-sky-50 pt-16">
        <BaseballLoading visible label="正在加载实战场景题" className="bg-sky-50/90" textClassName="text-[#1D3557]" />
      </div>
    );
  }

  if (loadError || !activeQuestion) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-[#FAF8F5] px-4 pt-16 text-center text-[#1D3557]">
        <p className="text-lg font-extrabold">{loadError ?? "暂无可用题目"}</p>
        <Link href="/quiz" className="inline-flex items-center gap-2 rounded-full bg-[#1D3557] px-5 py-2.5 text-sm font-bold text-white">
          <ArrowLeft className="h-4 w-4" /> 返回场景题大厅
        </Link>
      </div>
    );
  }

  const displayStepIndex =
    telemetry && telemetry.phase === "resolution" && telemetry.activeStepIndex >= 0
      ? telemetry.activeStepIndex
      : activeStepIndex;

  const questionContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {activeQuestion.tags.map((tag) => (
            <span key={tag} className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${QUIZ_TAG_META[tag].badgeClass}`}>
              {QUIZ_TAG_META[tag].label}
            </span>
          ))}
          <span className="rounded-full border border-[#C81E1E]/25 bg-rose-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#C81E1E]">
            视角：{activeQuestion.question.perspectiveRole}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-400">{activeQuestion.situationSummary}</span>
      </div>

      <div>
        <h1 className="text-base font-black leading-snug text-[#1D3557] sm:text-lg">{activeQuestion.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-[15px] sm:leading-7">
          <InlineGlossaryText text={activeQuestion.question.prompt} terms={glossaryTerms} />
        </p>
      </div>

      <QuizOptionsList
        options={renderedOptions}
        selectedOptionId={selectedOptionId}
        isAnswered={isAnswered}
        glossaryTerms={glossaryTerms}
        onChoose={handleChooseOption}
      />

      {isAnswered && (
        <QuizExplanationPanel
          explanation={activeQuestion.explanation}
          isCorrectAnswer={isCorrectAnswer}
          displayStepIndex={displayStepIndex}
          glossaryTerms={glossaryTerms}
          onReplay={handleReplay}
          onInspectStep={handleInspectStep}
        />
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={!hasPrev}
          onClick={() => selectQuestionByIndex(questionIndex - 1)}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1D3557] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> 上一题
        </button>
        {hasNext ? (
          <button
            type="button"
            onClick={() => selectQuestionByIndex(questionIndex + 1)}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold text-white shadow-xs transition active:scale-95 ${
              isAnswered ? "bg-[#C81E1E] hover:bg-[#a61818]" : "bg-[#1D3557] hover:bg-[#162944]"
            }`}
          >
            <span>{isAnswered ? "下一题" : "跳过看下题"}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/quiz")}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
          >
            <span>本档完成！回大厅换难度</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const pillBtnClass = "inline-flex items-center gap-1 rounded-full border border-white/85 bg-white/90 px-2.5 py-1.5 text-[11px] font-bold text-[#1D3557] shadow-sm backdrop-blur-md transition hover:bg-white";
  const iconBtnClass = "inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/85 bg-white/90 text-[#1D3557] shadow-sm backdrop-blur-md hover:bg-white";

  return (
    <div className="fixed inset-0 flex w-full flex-col overflow-hidden overscroll-none bg-sky-50 pt-[var(--site-topbar-offset)] md:relative md:grid md:h-dvh md:grid-cols-[minmax(0,1.42fr)_minmax(390px,1fr)]">
      {/* LEFT / TOP: 3D Stadium Arena */}
      <div data-quiz-tour-id="quiz-stadium-3d" className="relative min-h-0 flex-1 w-full md:h-full">
        <Quiz3DCanvas
          ref={canvasRef}
          question={activeQuestion}
          devMode={devMode}
          showDevGrid={showDevGrid}
          onReady={() => setSceneReady(true)}
          onTelemetry={setTelemetry}
          onPickFieldCoord={devMode ? setPickedCoord : undefined}
        />

        <div className="pointer-events-auto absolute top-2.5 left-2.5 z-20 sm:top-3.5 sm:left-4">
          <div className="md:hidden"><QuizSituationHud situation={currentSituation} compact /></div>
          <div className="hidden md:block"><QuizSituationHud situation={currentSituation} /></div>
        </div>

        <div className="pointer-events-auto absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 sm:top-3.5 sm:right-4">
          <Link href="/quiz" className={pillBtnClass} title="返回大厅">
            <ArrowLeft className="h-3.5 w-3.5" /><span className="hidden sm:inline">大厅</span>
          </Link>
          <button type="button" onClick={handleReplay} className={`${pillBtnClass} active:scale-95`} title="重播动画">
            <RotateCcw className="h-3.5 w-3.5" /><span>重播</span>
          </button>
          <button type="button" onClick={() => canvasRef.current?.resetCamera()} className={`${pillBtnClass} active:scale-95`} title="复位推荐视角">
            <Compass className="h-3.5 w-3.5" /><span className="hidden sm:inline">复位视角</span>
          </button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "开启音效" : "静音"} title={muted ? "开启音效" : "静音"} className={iconBtnClass}>
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-500" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={() => { setIsMobileDrawerCollapsed(false); setIsTourOpen(true); }} aria-label="查看操作引导" title="查看操作引导" className={iconBtnClass}>
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-10 flex items-center justify-between gap-2 md:bottom-3.5 md:inset-x-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-slate-900/78 px-3 py-1 text-[11px] font-bold text-white shadow-sm backdrop-blur-md">
            <span className={`h-2 w-2 rounded-full ${telemetry?.mode === "prompt_frozen" ? "animate-pulse bg-amber-400" : telemetry?.mode === "resolution_playing" || telemetry?.mode === "step_inspecting" ? "animate-pulse bg-emerald-400" : "bg-sky-400"}`} />
            <span>{playbackLabel}</span>
          </div>
          <div className="hidden rounded-full border border-white/75 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#1D3557] shadow-xs backdrop-blur-md md:block">
            拖拽旋转 · 滚轮缩放 · 通用棒球规则 (OBR)
          </div>
        </div>

        {process.env.NODE_ENV !== "production" && devMode && QuizDevDebugger && (
          <QuizDevDebugger
            question={activeQuestion}
            telemetry={telemetry}
            canvasRef={canvasRef}
            showGrid={showDevGrid}
            onToggleGrid={() => setShowDevGrid((v) => !v)}
            pickedCoord={pickedCoord}
            onApplyOverrideQuestion={(q) => { setOverrideQuestion(q); setSelectedOptionId(null); setActiveStepIndex(-1); }}
          />
        )}
      </div>

      {/* MOBILE SPACER + COLLAPSIBLE DRAWER */}
      <div aria-hidden="true" className={`shrink-0 md:hidden ${isMobileDrawerCollapsed ? "h-[calc(64px+env(safe-area-inset-bottom))]" : "h-[calc(244px+env(safe-area-inset-bottom))]"}`} />
      <div className="fixed inset-x-0 bottom-0 z-20 md:hidden">
        <div className={`flex w-full flex-col border-t-2 border-emerald-500/45 bg-white/96 pt-2.5 pr-[max(0.875rem,env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] shadow-[0_-8px_28px_rgba(15,23,42,0.14)] backdrop-blur-md ${isMobileDrawerCollapsed ? "" : "min-h-[calc(244px+env(safe-area-inset-bottom))] max-h-[58svh]"}`}>
          <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-1.5">
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-extrabold ${levelMeta.badgeClass}`}>{levelMeta.name}</span>
              <span className="font-mono text-xs font-extrabold text-[#1D3557]">{questionIndex + 1}/{questions.length}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {!isMobileDrawerCollapsed && (
                <button type="button" onClick={() => setPickerOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D3557]">
                  <ListChecks className="h-3 w-3" /> 选局
                </button>
              )}
              <button type="button" onClick={() => setIsMobileDrawerCollapsed((v) => !v)} aria-expanded={!isMobileDrawerCollapsed} className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D3557] shadow-2xs">
                <span>{isMobileDrawerCollapsed ? "展开作答" : "收起看3D"}</span>
                {isMobileDrawerCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            </div>
          </div>
          {!isMobileDrawerCollapsed && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
              {pickerOpen && (
                <div className="mb-3 grid grid-cols-5 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {questions.map((q, idx) => (
                    <button key={q.id} type="button" onClick={() => selectQuestionByIndex(idx)} className={`rounded-lg py-1.5 font-mono text-xs font-bold ${idx === questionIndex ? "bg-[#C81E1E] text-white" : "bg-white text-[#1D3557] ring-1 ring-slate-200"}`}>
                      {idx + 1}
                    </button>
                  ))}
                </div>
              )}
              {questionContent}
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP RIGHT PANEL (>= md) */}
      <aside className="hidden h-full min-h-0 flex-col border-l border-[#1D3557]/10 bg-white md:flex">
        <div className="shrink-0 border-b border-slate-200/80 bg-[#FAF8F5] px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 shadow-2xs">
              {([1, 2, 3] as QuizLevel[]).map((lv) => (
                <button key={lv} type="button" onClick={() => handleSwitchLevel(lv)} className={`rounded-full px-3 py-1 text-xs font-bold transition ${lv === level ? "bg-[#1D3557] text-white shadow-2xs" : "text-slate-600 hover:text-[#1D3557]"}`}>
                  {QUIZ_LEVEL_META[lv].name}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPickerOpen((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs font-extrabold text-[#1D3557] shadow-2xs hover:bg-slate-50">
              <ListChecks className="h-3.5 w-3.5 text-[#C81E1E]" />
              <span>第 {questionIndex + 1} / {questions.length} 题</span>
            </button>
          </div>
          {pickerOpen && (
            <div className="mt-2.5 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
              {questions.map((q, idx) => (
                <button key={q.id} type="button" onClick={() => selectQuestionByIndex(idx)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${idx === questionIndex ? "bg-rose-50 font-extrabold text-[#C81E1E]" : "text-[#1D3557] hover:bg-slate-50"}`}>
                  <span className="truncate"><span className="mr-1.5 font-mono text-slate-400">#{idx + 1}</span>{q.title}</span>
                  <span className="shrink-0 text-[10px] text-slate-400">{q.question.perspectiveRole}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{questionContent}</div>
      </aside>

      <QuizOnboardingTour open={isTourOpen} onClose={() => setIsTourOpen(false)} />
    </div>
  );
}
