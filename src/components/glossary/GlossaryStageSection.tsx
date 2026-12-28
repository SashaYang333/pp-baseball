"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";
import type { GlossaryTerm } from "@/data/glossary";
import type { PitchLabCameraAngle } from "./3d/Glossary3DCanvas";
import { Glossary3DStageSlot } from "./3d/Glossary3DStageHost";
import type { StatSliderValues } from "./3d/scoreboardAnalytics";
import { GlossaryWidget } from "./GlossaryWidget";

function getStageModeLabel(term: GlossaryTerm) {
  if (!term.stage) return "3D 球场演示";
  if (term.stage.mode === "pitch-lab") return "3D 球路实验室";
  if (term.stage.mode === "scoreboard") {
    return term.stage.staticView ? "3D 外野大屏" : "3D 外野大屏实时联动";
  }
  return "3D 演示";
}

interface GlossaryStageSectionProps {
  term: GlossaryTerm;
  replayTrigger: number;
  onReplay: () => void;
  pitchLabAngle: PitchLabCameraAngle;
  onChangePitchLabAngle: (angle: PitchLabCameraAngle) => void;
  pitchLabSlowMo: boolean;
  onTogglePitchLabSlowMo: () => void;
  statSliders: StatSliderValues;
  onChangeStatSliders: (updater: (prev: StatSliderValues) => StatSliderValues) => void;
}

export function GlossaryStageSection({
  term,
  replayTrigger,
  onReplay,
  pitchLabAngle,
  onChangePitchLabAngle,
  pitchLabSlowMo,
  onTogglePitchLabSlowMo,
  statSliders,
  onChangeStatSliders,
}: GlossaryStageSectionProps) {
  const [prevTermId, setPrevTermId] = useState(term.id);
  const [activeCaseIndex, setActiveCaseIndex] = useState(0);
  const [showCaseScrollFade, setShowCaseScrollFade] = useState(false);
  const [isStageExpanded, setIsStageExpanded] = useState(false);
  const caseTrackRef = useRef<HTMLDivElement | null>(null);

  if (prevTermId !== term.id) {
    setPrevTermId(term.id);
    setActiveCaseIndex(0);
  }

  const isStaticStage = Boolean(
    term.stage?.mode === "scoreboard" && term.stage.staticView
  );
  const stageCaption =
    term.stage?.mode === "scoreboard" ? term.stage.caption : undefined;
  const stageCases = term.stage?.mode === "stadium" ? term.stage.cases : undefined;
  const hasMultipleCases = Boolean(stageCases && stageCases.length > 1);
  const safeCaseIndex =
    stageCases && activeCaseIndex < stageCases.length ? activeCaseIndex : 0;
  const activeScene =
    term.stage?.mode === "stadium"
      ? term.stage.cases
        ? term.stage.cases[safeCaseIndex].scene
        : term.stage.scene
      : undefined;
  const stageLabel = getStageModeLabel(term);
  const hasEmbeddedFooterWidget =
    term.widget?.type === "pitch-lab" || term.widget?.type === "calculator";

  const updateCaseScrollFade = useCallback(() => {
    const el = caseTrackRef.current;
    if (!el) {
      setShowCaseScrollFade(false);
      return;
    }
    setShowCaseScrollFade(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    if (!hasMultipleCases) return;
    const el = caseTrackRef.current;
    if (!el) return;
    const frameId = requestAnimationFrame(updateCaseScrollFade);
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateCaseScrollFade) : null;
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(frameId);
      ro?.disconnect();
    };
  }, [hasMultipleCases, isStageExpanded, updateCaseScrollFade]);

  useEffect(() => {
    if (!isStageExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsStageExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isStageExpanded]);

  if (!term.stage) return null;

  return (
    <section
      id="glossary-stage"
      aria-label="3D 实时演示"
      className="mt-8 scroll-mt-20"
    >
      <div
        className={
          isStageExpanded
            ? "fixed inset-0 z-50 flex flex-col bg-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
            : "overflow-hidden rounded-xl border border-[#1D3557]/12 bg-white"
        }
      >
        {/* Stage Card Top Toolbar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1D3557]/8 bg-[#FAF8F5]/85 px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#1D3557]/70">{stageLabel}</span>
            {isStageExpanded && (
              <span className="hidden text-xs text-[#1D3557]/45 sm:inline">
                （{term.term}）
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {term.stage.mode === "stadium" && (
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#1D3557]/8 bg-white/75 px-2.5 text-xs font-medium text-[#1D3557]/85 transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/18 hover:bg-white hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4 text-[#1D3557]/55" strokeWidth={1.5} />
                <span>重播</span>
              </button>
            )}

            {!isStaticStage && (
              <button
                type="button"
                onClick={() => setIsStageExpanded((v) => !v)}
                aria-label={isStageExpanded ? "退出全屏演示" : "放大全屏演示"}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#1D3557]/8 bg-white/75 px-2.5 text-xs font-medium text-[#1D3557]/85 transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/18 hover:bg-white hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none active:scale-[0.98]"
              >
                {isStageExpanded ? (
                  <>
                    <Minimize2 className="h-4 w-4 text-[#1D3557]/55" strokeWidth={1.5} />
                    <span>退出全屏</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-4 w-4 text-[#1D3557]/55" strokeWidth={1.5} />
                    <span>全屏</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Scorecard Scenario Switcher Strip */}
        {stageCases && stageCases.length > 1 && (
          <div className="relative border-b border-[#1D3557]/10 bg-[#FAF8F5]/45">
            <div
              ref={caseTrackRef}
              role="tablist"
              aria-label="切换演示场景"
              onScroll={updateCaseScrollFade}
              className="flex w-full divide-x divide-[#1D3557]/8 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {stageCases.map((c, idx) => {
                const active = idx === safeCaseIndex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCaseIndex(idx)}
                    className={`relative inline-flex min-h-10 min-w-max flex-[1_0_0%] items-center justify-center gap-1.5 px-3.5 text-[13px] font-medium whitespace-nowrap transition-[color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:ring-inset focus-visible:outline-none sm:h-9 sm:min-h-0 sm:px-3 sm:text-xs ${
                      active
                        ? "bg-white text-[#1D3557]"
                        : "bg-transparent text-[#1D3557]/55 hover:bg-white/60 hover:text-[#1D3557]"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] bg-[#C81E1E]"
                      />
                    )}
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? "font-semibold text-[#C81E1E]" : "text-[#1D3557]/35"
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#FAF8F5] to-transparent transition-opacity duration-150 ${
                showCaseScrollFade && hasMultipleCases ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>
        )}

        {/* 3D Canvas Viewport */}
        <div
          className={
            isStageExpanded
              ? "relative min-h-0 w-full flex-1 bg-sky-50"
              : "relative aspect-[4/3] max-h-[432px] w-full bg-sky-50 sm:aspect-[16/9]"
          }
        >
          <Glossary3DStageSlot
            term={term}
            scene={activeScene}
            replayTrigger={replayTrigger}
            pitchLabAngle={pitchLabAngle}
            pitchLabSlowMo={pitchLabSlowMo}
            statSliders={statSliders}
            enableWheelZoom={!isStaticStage}
          />

          {!isStaticStage && (
            <>
              <div className="pointer-events-none absolute right-3 bottom-3 z-10 hidden items-center gap-3 rounded-lg border border-white/70 bg-white/85 px-2.5 py-1 text-xs font-medium text-[#1D3557]/75 backdrop-blur-md sm:flex">
                <span>左键旋转</span>
                <span>右键平移</span>
                <span>滚轮缩放</span>
                {isStageExpanded && <span>Esc 退出</span>}
              </div>
              <div className="pointer-events-none absolute right-3 bottom-3 z-10 flex items-center gap-2.5 rounded-lg border border-white/70 bg-white/85 px-2.5 py-1 text-xs font-medium text-[#1D3557]/75 backdrop-blur-md sm:hidden">
                <span>单指旋转</span>
                <span>双指缩放</span>
              </div>
            </>
          )}
        </div>

        {/* Integrated Interactive Controls (Pitch Lab / Stat Calculator) */}
        {hasEmbeddedFooterWidget && (
          <div className="border-t border-[#1D3557]/8 bg-[#FAF8F5]/60 px-4 py-3">
            <GlossaryWidget
              term={term}
              pitchLabAngle={pitchLabAngle}
              onChangePitchLabAngle={onChangePitchLabAngle}
              pitchLabSlowMo={pitchLabSlowMo}
              onTogglePitchLabSlowMo={onTogglePitchLabSlowMo}
              statSliders={statSliders}
              onChangeStatSliders={onChangeStatSliders}
              onReplay={onReplay}
              embedded
            />
          </div>
        )}

        {/* Concise Static Scoreboard Readout Caption */}
        {!hasEmbeddedFooterWidget && stageCaption && (
          <div className="border-t border-[#1D3557]/8 bg-[#FAF8F5]/60 px-4 py-2.5 text-xs leading-5 text-[#1D3557]/75">
            {stageCaption}
          </div>
        )}
      </div>
    </section>
  );
}
