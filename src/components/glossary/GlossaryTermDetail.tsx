"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import { RuleHighlight, RuleNarration } from "@/components/rules/3d/RuleRichText";
import type {
  GlossaryCategoryMeta,
  GlossaryTerm,
  GlossaryTermSummary,
} from "@/data/glossary";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import type { PitchLabCameraAngle } from "./3d/Glossary3DCanvas";
import { DEFAULT_STAT_SLIDERS, type StatSliderValues } from "./3d/scoreboardAnalytics";
import { GlossaryStageSection } from "./GlossaryStageSection";
import { MlbScorebugView } from "./scorebug/MlbScorebugView";
import { NpbScorebugView } from "./scorebug/NpbScorebugView";

function MlbLeagueLogo() {
  return (
    <Image
      src="/images/glossary/mlb-official-logo.svg"
      alt="MLB 官方标志"
      width={40}
      height={22}
      unoptimized
      className="h-[22px] w-auto shrink-0 rounded-[3px] ring-1 ring-[#1D3557]/12"
    />
  );
}

function NpbLeagueLogo() {
  return (
    <Image
      src="/images/glossary/npb-official-logo.svg"
      alt="NPB 日本职棒官方标志"
      width={28}
      height={24}
      unoptimized
      className="h-6 w-auto shrink-0"
    />
  );
}

interface GlossaryTermDetailProps {
  term: GlossaryTerm;
  category?: GlossaryCategoryMeta | null;
  termIndex: number;
  totalTerms: number;
  prevTerm: GlossaryTermSummary | null;
  nextTerm: GlossaryTermSummary | null;
  terms?: GlossaryTermSummary[];
}

export function GlossaryTermDetail({
  term,
  termIndex,
  totalTerms,
  prevTerm,
  nextTerm,
  terms,
}: GlossaryTermDetailProps) {
  const batClipId = useId();
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [pitchLabAngle, setPitchLabAngle] = useState<PitchLabCameraAngle>("catcher");
  const [pitchLabSlowMo, setPitchLabSlowMo] = useState(false);
  const [statSliders, setStatSliders] = useState<StatSliderValues>(DEFAULT_STAT_SLIDERS);

  const hasStage = Boolean(term.stage);
  const interactiveLab = term.interactiveLab;
  const lastTrackedTermIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastTrackedTermIdRef.current === term.id) return;
    lastTrackedTermIdRef.current = term.id;
    trackUmamiEvent("glossary_term_view", {
      termId: term.id,
      category: term.category,
      hasStage,
    });
  }, [hasStage, term.category, term.id]);

  const handleReplay = useCallback(() => {
    trackUmamiEvent("glossary_stage_play", { termId: term.id });
    setReplayTrigger((n) => n + 1);
  }, [term.id]);

  const tocLinks = useMemo(() => {
    const items: Array<{ id: string; label: string }> = [];
    if (interactiveLab === "broadcast-scorebug") {
      items.push({ id: "glossary-lab-mlb", label: "MLB 转播面板" });
      items.push({ id: "glossary-lab-npb", label: "日职转播面板" });
    }
    if (interactiveLab === "strike-zone-middle" || interactiveLab === "bat-sweet-spot") {
      items.push({ id: "glossary-diagram", label: "位置示意图" });
    }
    if (hasStage) {
      items.push({ id: "glossary-stage", label: "3D 演示" });
    }
    items.push({
      id: "glossary-detail",
      label: interactiveLab === "broadcast-scorebug" ? "通用规律速记" : "详细解释",
    });
    return items;
  }, [interactiveLab, hasStage]);

  const resolvedInlineTerms = useMemo(
    () => (terms && terms.length > 0 ? terms : undefined),
    [terms]
  );

  const renderInlineGlossary = useCallback(
    (txt: string) => (
      <InlineGlossaryText
        text={txt}
        currentTermId={term.id}
        terms={resolvedInlineTerms}
        highlightBso
      />
    ),
    [term.id, resolvedInlineTerms]
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl items-start px-4 pt-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 md:px-8 lg:px-10 lg:pt-10 min-[1360px]:gap-8">
      <article className="min-w-0 max-w-3xl flex-1">
        {/* Term Header */}
        <header>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-wrap items-baseline gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-[#1D3557] sm:text-3xl">
                {term.term}
              </h1>
              {term.abbreviation &&
                !term.term
                  .replace(/\s+/g, "")
                  .includes(term.abbreviation.replace(/\s+/g, "")) && (
                  <span className="rounded-md bg-[#1D3557]/6 px-2 py-0.5 font-mono text-xs font-medium text-[#1D3557]">
                    {term.abbreviation}
                  </span>
                )}
            </div>

            {/* Top Compact Pager */}
            <div className="hidden shrink-0 items-center gap-2 pt-1 text-xs md:flex">
              <span className="font-mono text-xs text-[#1D3557]/45 tabular-nums">
                {termIndex + 1} / {totalTerms}
              </span>
              <div className="flex items-center gap-1">
                {prevTerm ? (
                  <Link
                    href={`/glossary/${prevTerm.id}`}
                    aria-label="上一条术语"
                    title={`上一条：${prevTerm.term}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1D3557]/12 bg-white text-[#1D3557]/75 transition-colors duration-150 hover:border-[#1D3557]/25 hover:text-[#1D3557]"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    title="已是第一条"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1D3557]/12 bg-white text-[#1D3557]/75 opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                )}
                {nextTerm ? (
                  <Link
                    href={`/glossary/${nextTerm.id}`}
                    aria-label="下一条术语"
                    title={`下一条：${nextTerm.term}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1D3557]/12 bg-white text-[#1D3557]/75 transition-colors duration-150 hover:border-[#1D3557]/25 hover:text-[#1D3557]"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    title="已是最后一条"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1D3557]/12 bg-white text-[#1D3557]/75 opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#1D3557]/55">
            <span>{term.englishTerm}</span>
            {term.aka && term.aka.length > 0 && (
              <span className="text-xs text-[#1D3557]/50">别名：{term.aka.join(" / ")}</span>
            )}
          </div>

          {/* Quiet Left-Rule One-Liner */}
          <p className="mt-5 border-l-2 border-[#C81E1E] pl-4 text-base font-medium leading-7 text-[#1D3557]">
            {renderInlineGlossary(term.oneLiner)}
          </p>
        </header>

        {/* CSS 3x3 Strike Zone Middle Diagram */}
        {interactiveLab === "strike-zone-middle" && (
          <section
            id="glossary-diagram"
            aria-label="好球带红中位置示意图"
            className="mt-8 scroll-mt-20"
          >
            <div className="rounded-xl border border-[#1D3557]/12 bg-[#FAF8F5]/70 p-5 sm:p-6">
              <div className="mb-4">
                <span className="text-xs font-semibold tracking-wide text-[#1D3557]/60">
                  好球带红中位置示意图
                </span>
              </div>

              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-center sm:gap-10">
                <div className="grid h-[180px] w-[156px] shrink-0 grid-cols-3 grid-rows-3 border-2 border-[#1D3557]/40 bg-white shadow-xs">
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const isCenter = idx === 4;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-center border border-[#1D3557]/15 text-xs ${
                          isCenter
                            ? "relative z-10 bg-[#C81E1E]/12 font-bold text-[#C81E1E] ring-2 ring-[#C81E1E] ring-inset"
                            : ""
                        }`}
                      >
                        {isCenter ? "红中" : null}
                      </div>
                    );
                  })}
                </div>

                <div className="w-full max-w-[240px] text-xs leading-5 text-[#1D3557]/75">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-[3px] border border-[#C81E1E] bg-[#C81E1E]/15" />
                    <div>
                      <div className="font-semibold text-[#C81E1E]">中心红格：红中</div>
                      <p className="mt-0.5 text-[#1D3557]/65">
                        好球带正中央，打者最容易扎实咬中、轰出长打的失投位置。
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Clean Bat Sweet Spot Diagram */}
        {interactiveLab === "bat-sweet-spot" && (
          <section
            id="glossary-diagram"
            aria-label="球棒甜蜜点位置示意图"
            className="mt-8 scroll-mt-20"
          >
            <div className="rounded-xl border border-[#1D3557]/12 bg-[#FAF8F5]/70 p-5 sm:p-6">
              <div className="mb-3">
                <span className="text-xs font-semibold tracking-wide text-[#1D3557]/60">
                  球棒甜蜜点位置示意图
                </span>
              </div>

              <div className="flex justify-center">
                <svg
                  viewBox="0 0 560 138"
                  className="h-auto w-full max-w-[540px]"
                  role="img"
                  aria-label="球棒示意图：绿框标出靠近棒头约 12 至 17 厘米处的甜蜜点区域"
                >
                  <defs>
                    <clipPath id={batClipId}>
                      <path d="M 35 70 C 29 70, 27 75, 27 82 C 27 89, 29 94, 35 94 C 40 94, 42 91, 43 89 L 196 89 C 248 89, 304 103, 364 103 L 516 103 C 527 103, 533 94, 533 82 C 533 70, 527 61, 516 61 L 364 61 C 304 61, 248 75, 196 75 L 43 75 C 42 73, 40 70, 35 70 Z" />
                    </clipPath>
                  </defs>

                  <text
                    x="446"
                    y="22"
                    textAnchor="middle"
                    fill="#15803D"
                    fontSize="14"
                    fontWeight="700"
                  >
                    甜蜜点
                  </text>
                  <text
                    x="446"
                    y="39"
                    textAnchor="middle"
                    fill="#1D3557"
                    fillOpacity="0.6"
                    fontSize="11.5"
                  >
                    距棒头约 12~17 cm
                  </text>
                  <path
                    d="M 414 55 V 48 H 478 V 55"
                    fill="none"
                    stroke="#15803D"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <g clipPath={`url(#${batClipId})`}>
                    <rect x="24" y="58" width="514" height="48" fill="#EBD8BA" />
                    <rect x="43" y="72" width="136" height="20" fill="#1D3557" fillOpacity="0.16" />
                    <rect x="414" y="58" width="64" height="48" fill="#16A34A" fillOpacity="0.24" />
                    <line
                      x1="414"
                      y1="61"
                      x2="414"
                      y2="103"
                      stroke="#15803D"
                      strokeWidth="1.75"
                    />
                    <line
                      x1="478"
                      y1="61"
                      x2="478"
                      y2="103"
                      stroke="#15803D"
                      strokeWidth="1.75"
                    />
                  </g>

                  <path
                    d="M 35 70 C 29 70, 27 75, 27 82 C 27 89, 29 94, 35 94 C 40 94, 42 91, 43 89 L 196 89 C 248 89, 304 103, 364 103 L 516 103 C 527 103, 533 94, 533 82 C 533 70, 527 61, 516 61 L 364 61 C 304 61, 248 75, 196 75 L 43 75 C 42 73, 40 70, 35 70 Z"
                    fill="none"
                    stroke="#1D3557"
                    strokeOpacity="0.5"
                    strokeWidth="1.5"
                  />

                  <text
                    x="112"
                    y="124"
                    textAnchor="middle"
                    fill="#1D3557"
                    fillOpacity="0.6"
                    fontSize="12"
                  >
                    握把
                  </text>
                  <text
                    x="518"
                    y="124"
                    textAnchor="middle"
                    fill="#1D3557"
                    fillOpacity="0.6"
                    fontSize="12"
                  >
                    棒头
                  </text>
                </svg>
              </div>
            </div>
          </section>
        )}

        {/* Interactive Broadcast Scorebug Replicas & Walkthrough */}
        {interactiveLab === "broadcast-scorebug" && (
          <div className="mt-8 space-y-10">
            <p className="text-sm leading-6 text-[#1D3557]/70">
              下方收录最具代表性的美职棒（MLB）与日本职棒（NPB）两套转播面板，其余联赛多沿用这两种排版。在下方 1:1 复刻面板上，哪里不懂点哪里，即可对照查看说明。
            </p>

            <section
              id="glossary-lab-mlb"
              aria-label="MLB 美职棒转播面板"
              className="scroll-mt-20 space-y-4"
            >
              <h2 className="flex items-center gap-2.5 text-lg font-semibold text-[#1D3557]">
                <MlbLeagueLogo />
                <span>MLB 美职棒转播面板</span>
              </h2>
              <MlbScorebugView />
            </section>

            <section
              id="glossary-lab-npb"
              aria-label="日本职棒 NPB 转播面板"
              className="scroll-mt-20 space-y-4"
            >
              <h2 className="flex items-center gap-2.5 text-lg font-semibold text-[#1D3557]">
                <NpbLeagueLogo />
                <span>日本职棒（NPB）转播面板</span>
              </h2>
              <NpbScorebugView />
            </section>
          </div>
        )}

        {/* On-Demand 3D Demonstration Card */}
        {hasStage && (
          <GlossaryStageSection
            term={term}
            replayTrigger={replayTrigger}
            onReplay={handleReplay}
            pitchLabAngle={pitchLabAngle}
            onChangePitchLabAngle={setPitchLabAngle}
            pitchLabSlowMo={pitchLabSlowMo}
            onTogglePitchLabSlowMo={() => setPitchLabSlowMo((v) => !v)}
            statSliders={statSliders}
            onChangeStatSliders={setStatSliders}
          />
        )}

        {/* Detailed Explanation Section */}
        <section id="glossary-detail" className="mt-10 scroll-mt-20 space-y-5">
          <h2 className="border-b border-[#1D3557]/10 pb-2 text-lg font-semibold text-[#1D3557]">
            {interactiveLab === "broadcast-scorebug" ? "通用规律速记" : "详细解释"}
          </h2>

          <RuleNarration
            narration={term.explanation}
            firstParagraphClassName="text-[15px] leading-7 text-[#1D3557]/85"
            nextParagraphClassName="mt-4 text-[15px] leading-7 text-[#1D3557]/85"
            renderText={renderInlineGlossary}
          />

          {term.tip && (
            <div className="flex items-start gap-3 rounded-xl bg-[#FAF8F5] px-4 py-3.5 text-sm leading-6 text-[#1D3557]/85">
              <Lightbulb
                className="mt-1 h-4 w-4 shrink-0 text-[#B45309]"
                strokeWidth={1.5}
              />
              <div className="min-w-0 flex-1">
                <RuleHighlight
                  content={term.tip}
                  renderText={renderInlineGlossary}
                  showIcon={false}
                />
              </div>
            </div>
          )}
        </section>

        {/* Documentation Footer Prev / Next Pager */}
        <nav
          aria-label="术语上下条切换"
          className="mt-10 grid grid-cols-1 gap-3 border-t border-[#1D3557]/10 pt-6 sm:grid-cols-2"
        >
          {prevTerm ? (
            <Link
              href={`/glossary/${prevTerm.id}`}
              className="group flex flex-col items-start rounded-xl border border-[#1D3557]/10 bg-white px-4 py-3 text-left transition-colors duration-150 hover:border-[#1D3557]/25 hover:bg-[#FAF8F5]/60 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs text-[#1D3557]/45">
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                上一条
              </span>
              <span className="mt-1 text-sm font-semibold text-[#1D3557] transition-colors duration-150 group-hover:text-[#C81E1E]">
                {prevTerm.term}
              </span>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextTerm && (
            <Link
              href={`/glossary/${nextTerm.id}`}
              className="group flex flex-col items-end rounded-xl border border-[#1D3557]/10 bg-white px-4 py-3 text-right transition-colors duration-150 hover:border-[#1D3557]/25 hover:bg-[#FAF8F5]/60 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs text-[#1D3557]/45">
                下一条
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </span>
              <span className="mt-1 text-sm font-semibold text-[#1D3557] transition-colors duration-150 group-hover:text-[#C81E1E]">
                {nextTerm.term}
              </span>
            </Link>
          )}
        </nav>
      </article>

      {/* Quiet On-This-Page Outline on Large Desktop */}
      {tocLinks.length > 0 && (
        <aside
          aria-label="本页目录"
          className="sticky top-24 hidden w-36 shrink-0 border-l border-[#1D3557]/8 pl-4 min-[1360px]:block"
        >
          <p className="text-xs font-semibold text-[#1D3557]/55">本页内容</p>
          <ul className="mt-3 space-y-2">
            {tocLinks.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="block text-xs text-[#1D3557]/60 transition-colors duration-150 hover:text-[#C81E1E]"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
