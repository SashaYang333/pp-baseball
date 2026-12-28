"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";

export interface ScorebugStepSpec<T extends string = string> {
  id: T;
  shortLabel: string;
  /** What this area represents (no example crammed into the title) */
  title: string;
  /** Exact token shown in the broadcast frame */
  sampleReadout: string;
  /** Plain-Chinese reading of what the sample readout means right now */
  sampleMeaning: string;
  /** Detailed explanation with inline highlights */
  summary: ReactNode;
  pitfall?: string;
}

interface ScorebugWalkthroughShellProps<T extends string> {
  leagueBadge: string;
  realImageSrc: string;
  realImageWidth: number;
  realImageHeight: number;
  realImageAlt: string;
  realImageCaption: string;
  steps: readonly ScorebugStepSpec<T>[];
  activeStepId: T;
  onSelectStep: (id: T) => void;
  pitchPhase?: "pre" | "post";
  onPitchPhaseChange?: (phase: "pre" | "post") => void;
  children: ReactNode;
}

/** Crisp broadcast telestrator reticle for clickable replica zones (no neon glow) */
export function scorebugZoneClass(active: boolean, positioned = false) {
  const pos = positioned ? "" : "relative ";
  return active
    ? `${pos}z-20 cursor-pointer outline-2 outline-[#FACC15] outline-offset-2 ring-1 ring-black/75`
    : `${pos}cursor-pointer hover:z-10 hover:outline-1 hover:outline-white/60 hover:outline-offset-0 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-[#FACC15] focus-visible:outline-offset-2`;
}

/** Quiet ink emphasis for key rules and values inside explanation copy */
export function ScorebugKey({ children }: { children: ReactNode }) {
  return <strong className="px-0.5 font-semibold text-[#1D3557]">{children}</strong>;
}

/** Single-accent ink emphasis for critical distinctions inside explanation copy */
export function ScorebugAccent({ children }: { children: ReactNode }) {
  return <strong className="px-0.5 font-semibold text-[#C81E1E]">{children}</strong>;
}

/** Clickable inline glossary popover trigger inside scorebug explanations */
export function ScorebugTerm({ label, id }: { label: string; id?: string }) {
  const token = id ? `[${label}|${id}]` : `[${label}]`;
  return <InlineGlossaryText text={token} currentTermId="broadcast-scorebug" />;
}

/** 3D extruded perspective base cushions matching real MLB FOX World Series scorebug */
export function MlbBases3DGraphic({
  bases,
  highlighted = false,
}: {
  bases: [boolean, boolean, boolean];
  highlighted?: boolean;
}) {
  const [first, second, third] = bases;
  return (
    <svg
      viewBox="0 0 124 44"
      className="h-10 w-[114px] shrink-0 drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      {/* 2B (top center) */}
      <g>
        <polygon points="40,12 62,22 62,27 40,17" fill={second ? "#B48204" : "#64748B"} />
        <polygon points="84,12 62,22 62,27 84,17" fill={second ? "#8A6202" : "#475569"} />
        <polygon
          points="62,2 84,12 62,22 40,12"
          fill={second ? "#FDE047" : "#F1F5F9"}
          stroke={highlighted ? "#FFFFFF" : second ? "#FEF08A" : "#CBD5E1"}
          strokeWidth="1.2"
        />
      </g>

      {/* 3B (bottom left) */}
      <g>
        <polygon points="6,26 32,37 32,42 6,31" fill={third ? "#B48204" : "#64748B"} />
        <polygon points="58,26 32,37 32,42 58,31" fill={third ? "#8A6202" : "#334155"} />
        <polygon
          points="32,15 58,26 32,37 6,26"
          fill={third ? "#FDE047" : "#F8FAFC"}
          stroke={highlighted ? "#FFFFFF" : third ? "#FEF08A" : "#CBD5E1"}
          strokeWidth="1.2"
        />
      </g>

      {/* 1B (bottom right) */}
      <g>
        <polygon points="66,26 92,37 92,42 66,31" fill={first ? "#B48204" : "#475569"} />
        <polygon points="118,26 92,37 92,42 118,31" fill={first ? "#8A6202" : "#334155"} />
        <polygon
          points="92,15 118,26 92,37 66,26"
          fill={first ? "#FDE047" : "#F8FAFC"}
          stroke={highlighted ? "#FFFFFF" : first ? "#FEF08A" : "#CBD5E1"}
          strokeWidth="1.2"
        />
      </g>
    </svg>
  );
}

export function ScorebugWalkthroughShell<T extends string>({
  leagueBadge,
  realImageSrc,
  realImageWidth,
  realImageHeight,
  realImageAlt,
  realImageCaption,
  steps,
  activeStepId,
  onSelectStep,
  pitchPhase,
  onPitchPhaseChange,
  children,
}: ScorebugWalkthroughShellProps<T>) {
  const activeIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === activeStepId)
  );
  const currentStep = steps[activeIndex] ?? steps[0];
  const prevStep = activeIndex > 0 ? steps[activeIndex - 1] : null;
  const nextStep = activeIndex < steps.length - 1 ? steps[activeIndex + 1] : null;
  const currentNum = String(activeIndex + 1).padStart(2, "0");

  const mobileTabListRef = useRef<HTMLDivElement | null>(null);
  const mobileTabRefs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});
  const hasMountedRef = useRef(false);
  const [showMobileScrollFade, setShowMobileScrollFade] = useState(false);

  const updateMobileScrollFade = useCallback(() => {
    const el = mobileTabListRef.current;
    if (!el) return;
    setShowMobileScrollFade(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateMobileScrollFade();
    window.addEventListener("resize", updateMobileScrollFade);
    return () => window.removeEventListener("resize", updateMobileScrollFade);
  }, [updateMobileScrollFade, steps.length]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const container = mobileTabListRef.current;
    const activeTab = mobileTabRefs.current[currentStep.id];
    if (!container || !activeTab || container.clientWidth === 0) return;

    const containerRect = container.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (tabRect.left - containerRect.left) -
      container.clientWidth / 2 +
      tabRect.width / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);

    container.scrollTo({
      left: Math.min(maxScroll, Math.max(0, targetLeft)),
      behavior: "smooth",
    });
  }, [currentStep.id]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1D3557]/12 bg-white shadow-[0_1px_2px_rgba(29,53,87,0.05)]">
      {/* 1. Real Broadcast Frame (top of unified monitor) */}
      <figure className="bg-[#0E1218]">
        <Image
          src={realImageSrc}
          alt={realImageAlt}
          width={realImageWidth}
          height={realImageHeight}
          unoptimized
          className="block h-auto w-full"
          priority={false}
        />
        <figcaption className="border-t border-white/8 bg-[#11151C] px-4 py-2 text-xs leading-5 text-white/60 sm:px-6">
          {realImageCaption}
        </figcaption>
      </figure>

      {/* 2. 1:1 Interactive Broadcast Monitor Stage */}
      <div className="border-t border-white/10 bg-[#11151C] px-4 py-5 sm:px-6 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C81E1E]"
              aria-hidden="true"
            />
            <span className="font-medium text-white/90">{leagueBadge} 1:1 拆解</span>
            <span className="hidden h-3 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
            <span className="text-white/50">点击面板任意区块对照下方说明</span>
          </div>

          {pitchPhase && onPitchPhaseChange && (
            <div
              role="group"
              aria-label="切换投球前后面板状态"
              className="inline-flex items-center rounded-lg border border-white/12 bg-white/[0.04] p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={pitchPhase === "pre"}
                onClick={() => onPitchPhaseChange("pre")}
                className={`rounded-md px-3 py-1 font-medium transition-colors duration-150 ${
                  pitchPhase === "pre"
                    ? "bg-[#FAF8F5] text-[#11151C]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                投球前
              </button>
              <button
                type="button"
                aria-pressed={pitchPhase === "post"}
                onClick={() => onPitchPhaseChange("post")}
                className={`rounded-md px-3 py-1 font-medium transition-colors duration-150 ${
                  pitchPhase === "post"
                    ? "bg-[#FAF8F5] text-[#11151C]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                投球后
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-center overflow-x-auto px-2 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </div>
      </div>

      {/* 3. Unified Inspector: Left Numbered Index Rail + Right Reading Pane */}
      <div className="border-t border-[#1D3557]/12 bg-white md:grid md:grid-cols-[200px_minmax(0,1fr)]">
        {/* Mobile Horizontal Index Strip (matching 3D Stage Scorecard Switcher) */}
        <div className="relative border-b border-[#1D3557]/10 bg-[#FAF8F5]/45 md:hidden">
          <div
            ref={mobileTabListRef}
            role="tablist"
            aria-label="面板区块目录"
            onScroll={updateMobileScrollFade}
            className="flex w-full divide-x divide-[#1D3557]/8 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {steps.map((step, index) => {
              const active = step.id === currentStep.id;
              const num = String(index + 1).padStart(2, "0");
              return (
                <button
                  key={step.id}
                  ref={(el) => {
                    mobileTabRefs.current[step.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectStep(step.id)}
                  className={`relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-3.5 text-[13px] font-medium whitespace-nowrap transition-[color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:ring-inset focus-visible:outline-none ${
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
                    {num}
                  </span>
                  <span>{step.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#FAF8F5] to-transparent transition-opacity duration-150 ${
              showMobileScrollFade ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>

        {/* Desktop Vertical Numbered Index Rail */}
        <nav
          aria-label="面板区块目录"
          className="hidden border-r border-[#1D3557]/10 bg-[#FAF8F5] py-2 md:flex md:flex-col"
        >
          {steps.map((step, index) => {
            const active = step.id === currentStep.id;
            const num = String(index + 1).padStart(2, "0");
            return (
              <button
                key={step.id}
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onSelectStep(step.id)}
                className={`flex h-9 w-full items-center gap-2.5 border-l-2 px-4 text-left text-[13px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/35 focus-visible:outline-none focus-visible:ring-inset ${
                  active
                    ? "border-[#C81E1E] bg-white font-semibold text-[#1D3557]"
                    : "border-transparent font-normal text-[#1D3557]/65 hover:bg-[#1D3557]/[0.03] hover:text-[#1D3557]"
                }`}
              >
                <span
                  className={`w-5 shrink-0 font-mono text-xs tabular-nums ${
                    active ? "font-medium text-[#C81E1E]" : "text-[#1D3557]/40"
                  }`}
                >
                  {num}
                </span>
                <span className="truncate">{step.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Reading Pane */}
        <div className="flex min-w-0 flex-col justify-between bg-white p-5 sm:p-6">
          <div>
            {/* Step Heading + Quiet Counter */}
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="flex min-w-0 items-baseline gap-2.5 text-base font-semibold text-[#1D3557] [text-wrap:balance]">
                <span className="shrink-0 font-mono text-sm font-medium text-[#C81E1E] tabular-nums">
                  {currentNum}
                </span>
                <span>{currentStep.title}</span>
              </h3>
              <span className="shrink-0 font-mono text-xs text-[#1D3557]/45 tabular-nums">
                {activeIndex + 1} / {steps.length}
              </span>
            </div>

            {/* Clean Hairline Readout Strip (no nested box) */}
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-y border-[#1D3557]/8 py-3">
              <span className="shrink-0 text-xs text-[#1D3557]/50">画面读数</span>
              <span className="font-mono text-sm font-semibold text-[#C81E1E] tabular-nums">
                {currentStep.sampleReadout}
              </span>
              <span className="text-[13px] leading-5 text-[#1D3557]/80">
                {currentStep.sampleMeaning}
              </span>
            </div>

            {/* Detailed Explanation */}
            <div className="mt-4 space-y-2 text-sm leading-7 text-[#1D3557]/85 [line-break:strict]">
              {currentStep.summary}
            </div>

            {/* Quiet Left-Rule Pitfall Note */}
            {currentStep.pitfall && (
              <p className="mt-4 border-l-2 border-[#1D3557]/20 pl-3 text-[13px] leading-6 text-[#1D3557]/70 [line-break:strict]">
                <span className="font-medium text-[#1D3557]">常见误区：</span>
                <InlineGlossaryText
                  text={currentStep.pitfall}
                  currentTermId="broadcast-scorebug"
                />
              </p>
            )}
          </div>

          {/* Bottom Anchored Step Navigation */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#1D3557]/8 pt-4">
            <button
              type="button"
              disabled={!prevStep}
              onClick={() => prevStep && onSelectStep(prevStep.id)}
              aria-label={prevStep ? `上一项：${prevStep.shortLabel}` : "已是第一项"}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1D3557]/12 bg-white px-3 text-xs font-medium text-[#1D3557]/80 transition-colors duration-150 hover:border-[#1D3557]/25 hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/35 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 text-[#1D3557]/55" strokeWidth={1.5} />
              <span>{prevStep ? prevStep.shortLabel : "第一项"}</span>
            </button>

            <button
              type="button"
              disabled={!nextStep}
              onClick={() => nextStep && onSelectStep(nextStep.id)}
              aria-label={nextStep ? `下一项：${nextStep.shortLabel}` : "已是最后一项"}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C81E1E]/25 bg-white px-3 text-xs font-medium text-[#C81E1E] transition-colors duration-150 hover:border-[#C81E1E]/45 hover:bg-[#C81E1E]/[0.04] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/35 focus-visible:outline-none disabled:pointer-events-none disabled:border-[#1D3557]/12 disabled:text-[#1D3557]/40 disabled:opacity-35"
            >
              <span>{nextStep ? nextStep.shortLabel : "最后一项"}</span>
              <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
