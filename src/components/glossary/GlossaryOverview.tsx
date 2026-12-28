"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronRight, Info, Shuffle } from "lucide-react";
import { InlineGlossaryText } from "@/components/shared/InlineGlossaryText";
import type {
  GlossaryCuriosityHook,
  GlossaryOverviewConfig,
  GlossaryOverviewTone,
  GlossaryTermSummary,
} from "@/data/glossary";

const OVERVIEW_TONE_STYLES: Record<
  GlossaryOverviewTone,
  { dotClass: string; accentBorderClass: string; surfaceClass: string }
> = {
  navy: {
    dotClass: "bg-[#1D3557]",
    accentBorderClass: "border-t-[#1D3557]",
    surfaceClass: "bg-[#F4F6FA]",
  },
  red: {
    dotClass: "bg-[#C81E1E]",
    accentBorderClass: "border-t-[#C81E1E]",
    surfaceClass: "bg-[#FCF6F5]",
  },
  green: {
    dotClass: "bg-[#1B6B46]",
    accentBorderClass: "border-t-[#1B6B46]",
    surfaceClass: "bg-[#F3F8F5]",
  },
  amber: {
    dotClass: "bg-[#B45309]",
    accentBorderClass: "border-t-[#B45309]",
    surfaceClass: "bg-[#FFFBEB]",
  },
};

interface GlossaryOverviewProps {
  terms: GlossaryTermSummary[];
  overview: GlossaryOverviewConfig;
}

export function GlossaryOverview({ terms, overview }: GlossaryOverviewProps) {
  const router = useRouter();

  const termMap = useMemo(
    () =>
      Object.fromEntries(terms.map((t) => [t.id, t])) as Record<string, GlossaryTermSummary>,
    [terms]
  );

  // Legacy query-param compatibility: /glossary?term=strikeout -> /glossary/strikeout
  useEffect(() => {
    if (typeof window === "undefined") return;
    const legacyId = new URLSearchParams(window.location.search).get("term")?.trim();
    if (legacyId && termMap[legacyId]) {
      router.replace(`/glossary/${legacyId}`);
    }
  }, [router, termMap]);

  const handlePickRandom = () => {
    const candidates = terms.filter((t) => t.hasStage);
    const pool = candidates.length > 0 ? candidates : terms;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      router.push(`/glossary/${picked.id}`);
    }
  };

  const hooks = useMemo(
    () =>
      overview.curiosityHooks
        .map((item) => {
          const term = termMap[item.id];
          return term ? { ...item, term } : null;
        })
        .filter(
          (item): item is GlossaryCuriosityHook & { term: GlossaryTermSummary } => Boolean(item)
        ),
    [overview.curiosityHooks, termMap]
  );

  const sampleTerm = termMap["grand-slam"];
  const sampleTitle = sampleTerm?.term ?? "满贯炮";
  const sampleAbbr = sampleTerm?.abbreviation ?? "GS";
  const sampleEnglish = sampleTerm?.englishTerm ?? "Grand Slam";
  const sampleAka = sampleTerm?.aka?.length ? sampleTerm.aka.join(" / ") : "满贯全垒打 / 大满贯";
  const sampleOneLiner =
    sampleTerm?.oneLiner ?? "一、二、三垒都有跑者（满垒）时击出[全垒打]，一棒直接拿下 4 分。";

  const tocLinks = [
    { id: "overview-guide", label: "每条术语怎么看" },
    { id: "overview-hooks", label: "反直觉名场面" },
    { id: "overview-quick", label: "常见高频词" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl items-start px-4 pt-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 md:px-8 lg:px-10 lg:pt-10 min-[1360px]:gap-8">
      <article className="min-w-0 max-w-3xl flex-1">
        <div className="space-y-6 sm:space-y-7">
          {/* Clean Documentation Header (no heavy background fill) */}
          <header className="flex flex-col justify-between gap-3 border-b border-[#1D3557]/10 pb-5 sm:flex-row sm:items-end sm:gap-5">
            <div className="space-y-1.5">
              <h1 className="text-balance text-2xl font-bold tracking-tight text-[#1D3557] sm:text-3xl">
                看懂棒球比赛，先认识这些词
              </h1>
              <p className="max-w-xl text-[15px] leading-7 text-[#1D3557]/70">
                挑一个让你好奇的词，直接看白话解释和球场演示。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start sm:flex-col sm:items-end sm:gap-2 sm:self-auto">
              <button
                type="button"
                onClick={handlePickRandom}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#C81E1E] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#B01818] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
              >
                <Shuffle className="h-4 w-4 text-white" strokeWidth={1.5} />
                <span>随便看一条</span>
              </button>

              <span className="font-mono text-xs text-[#1D3557]/45 tabular-nums">
                已收录 {terms.length} 个常用术语
              </span>
            </div>
          </header>

          {/* Editorial Term Specimen Reading Guide */}
          <section id="overview-guide" className="scroll-mt-20 space-y-3">
            <h2 className="text-lg font-semibold text-[#1D3557]">每条术语怎么看</h2>

            <div className="overflow-hidden rounded-2xl border border-[#1D3557]/12 bg-white shadow-[0_1px_2px_rgba(29,53,87,0.05)]">
              <div className="divide-y divide-[#1D3557]/8">
                {/* Row 1: Title + Abbreviation */}
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_248px]">
                  <div className="order-1 flex items-center gap-2 bg-[#FAF8F5]/80 px-4 py-2 text-xs md:order-2 md:border-l md:border-[#1D3557]/10 md:bg-[#FAF8F5] md:px-5 md:py-4">
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                      01
                    </span>
                    <span className="font-medium text-[#991B1B]">中文常用名 / 简写</span>
                  </div>
                  <div className="order-2 flex flex-wrap items-baseline gap-2.5 bg-white px-4 py-3 md:order-1 md:items-center md:px-6 md:py-4">
                    <span className="text-xl leading-tight font-bold tracking-tight text-[#1D3557]">
                      {sampleTitle}
                    </span>
                    <span className="rounded-md bg-[#1D3557]/6 px-2 py-0.5 font-mono text-xs font-medium text-[#1D3557]">
                      {sampleAbbr}
                    </span>
                  </div>
                </div>

                {/* Row 2: English + Alias */}
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_248px]">
                  <div className="order-1 flex items-center gap-2 bg-[#FAF8F5]/80 px-4 py-2 text-xs md:order-2 md:border-l md:border-[#1D3557]/10 md:bg-[#FAF8F5] md:px-5 md:py-4">
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                      02
                    </span>
                    <span className="font-medium text-[#991B1B]">英文原称 / 常见别名</span>
                  </div>
                  <div className="order-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-white px-4 py-3 md:order-1 md:items-center md:px-6 md:py-4">
                    <span className="text-sm text-[#1D3557]/75">{sampleEnglish}</span>
                    <span className="text-xs text-[#1D3557]/55">别名：{sampleAka}</span>
                  </div>
                </div>

                {/* Row 3: One-liner with live clickable glossary term */}
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_248px]">
                  <div className="order-1 flex items-center gap-2 bg-[#FAF8F5]/80 px-4 py-2 text-xs md:order-2 md:border-l md:border-[#1D3557]/10 md:bg-[#FAF8F5] md:px-5 md:py-4">
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                      03
                    </span>
                    <span className="font-medium text-[#991B1B]">一句话看懂（虚线词可点）</span>
                  </div>
                  <div className="order-2 bg-white px-4 py-3 md:order-1 md:flex md:items-center md:px-6 md:py-4">
                    <p className="border-l-2 border-[#C81E1E] pl-3 text-sm leading-6 font-medium text-[#1D3557]">
                      <InlineGlossaryText text={sampleOneLiner} terms={terms} />
                    </p>
                  </div>
                </div>

                {/* Row 4: Optional Demo Placeholder */}
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_248px]">
                  <div className="order-1 flex items-center gap-2 bg-[#FAF8F5]/80 px-4 py-2 text-xs md:order-2 md:border-l md:border-[#1D3557]/10 md:bg-[#FAF8F5] md:px-5 md:py-4">
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                      04
                    </span>
                    <span className="leading-5 font-medium text-[#991B1B]">
                      部分术语搭配演示图 / 3D 演示
                    </span>
                  </div>
                  <div className="order-2 bg-white px-4 py-3 md:order-1 md:flex md:items-center md:px-6 md:py-4">
                    <div className="flex h-12 w-full items-center justify-center rounded-lg border border-dashed border-[#1D3557]/20 bg-[#FAF8F5]/55 px-3 text-xs text-[#1D3557]/50">
                      演示图 / 3D 演示
                    </div>
                  </div>
                </div>

                {/* Row 5: Explanation */}
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_248px]">
                  <div className="order-1 flex items-center gap-2 bg-[#FAF8F5]/80 px-4 py-2 text-xs md:order-2 md:border-l md:border-[#1D3557]/10 md:bg-[#FAF8F5] md:px-5 md:py-4">
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                      05
                    </span>
                    <span className="font-medium text-[#991B1B]">详细解释</span>
                  </div>
                  <div className="order-2 bg-white px-4 py-3 md:order-1 md:flex md:items-center md:px-6 md:py-4">
                    <p className="text-sm leading-6 text-[#1D3557]/75">
                      满垒局面下轰出全垒打，3 名跑者加打者共 4 人同时得分。
                    </p>
                  </div>
                </div>
              </div>

              {/* Cool Navy-Tinted Specimen Footer */}
              {sampleTerm && (
                <div className="flex items-center justify-between gap-3 border-t border-[#1D3557]/10 bg-[#F3F6FA] px-4 py-3 text-xs sm:px-6">
                  <span className="font-medium text-[#1D3557]/75">
                    以上以「{sampleTitle}」词条为例
                  </span>
                  <Link
                    href={`/glossary/${sampleTerm.id}`}
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#1D3557]/12 bg-white px-3 font-medium whitespace-nowrap text-[#1D3557] shadow-[0_1px_2px_rgba(29,53,87,0.04)] transition-colors duration-150 hover:border-[#C81E1E]/40 hover:text-[#C81E1E] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
                  >
                    <span>查看完整页</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* Primary Focus: Curiosity Hooks (2x2 on both mobile & desktop) */}
          <section id="overview-hooks" className="scroll-mt-20 space-y-3">
            <h2 className="text-lg font-semibold text-[#1D3557]">先看这几个反直觉的名场面</h2>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {hooks.map((item) => {
                const hookDotClass =
                  (item.tone ? OVERVIEW_TONE_STYLES[item.tone]?.dotClass : undefined) ??
                  item.dotColor ??
                  OVERVIEW_TONE_STYLES.navy.dotClass;
                return (
                  <Link
                    key={item.id}
                    href={`/glossary/${item.term.id}`}
                    className="group flex flex-col justify-between gap-2 rounded-xl border border-[#1D3557]/10 bg-[#FAF8F5] p-3.5 text-left transition-colors duration-150 hover:border-[#C81E1E]/35 hover:bg-[#F3EFE7] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none sm:gap-2.5 sm:p-4"
                  >
                    <div className="space-y-1.5 sm:space-y-2">
                      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1D3557]/60 sm:text-xs">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${hookDotClass}`} />
                          <span>{item.tag}</span>
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-[#1D3557]/35 transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-[#C81E1E] sm:h-4 sm:w-4"
                          strokeWidth={1.5}
                        />
                      </div>

                      <span className="block text-sm font-semibold text-[#1D3557] transition-colors duration-150 group-hover:text-[#C81E1E] sm:text-base">
                        {item.term.term}
                      </span>
                    </div>

                    <p className="text-xs leading-5 text-[#1D3557]/75 sm:text-[13px] sm:leading-6">
                      {item.question}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Secondary: Scene-Tinted Quick Index (compact wrap chips on mobile, 3-col list on desktop) */}
          <section id="overview-quick" className="scroll-mt-20 space-y-3">
            <h2 className="text-lg font-semibold text-[#1D3557]">顺便认认这些高频词</h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
              {overview.sceneGroups.map((group) => {
                const groupTerms = group.ids
                  .map((id) => termMap[id])
                  .filter((t): t is GlossaryTermSummary => Boolean(t));
                const toneStyle = group.tone ? OVERVIEW_TONE_STYLES[group.tone] : undefined;
                const accentBorderClass =
                  toneStyle?.accentBorderClass ??
                  group.accentBorderClass ??
                  OVERVIEW_TONE_STYLES.navy.accentBorderClass;
                const surfaceClass =
                  toneStyle?.surfaceClass ??
                  group.surfaceClass ??
                  OVERVIEW_TONE_STYLES.navy.surfaceClass;
                const dotClass =
                  toneStyle?.dotClass ?? group.dotClass ?? OVERVIEW_TONE_STYLES.navy.dotClass;

                return (
                  <div
                    key={group.title}
                    className={`rounded-xl border border-[#1D3557]/10 border-t-2 ${accentBorderClass} ${surfaceClass} p-3.5`}
                  >
                    <div className="mb-2 flex items-center gap-2 md:mb-2.5">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                      <h3 className="text-sm font-semibold text-[#1D3557]">{group.title}</h3>
                    </div>

                    <ul className="flex flex-wrap gap-1.5 md:block md:space-y-0.5">
                      {groupTerms.map((t) => (
                        <li key={t.id}>
                          <Link
                            href={`/glossary/${t.id}`}
                            className="group inline-flex h-7 items-center rounded-md border border-[#1D3557]/10 bg-white/90 px-2.5 text-left text-xs font-medium text-[#1D3557]/85 transition-colors duration-150 hover:border-[#C81E1E]/35 hover:bg-white hover:text-[#C81E1E] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none md:flex md:w-full md:justify-between md:gap-2 md:rounded-lg md:border-transparent md:bg-transparent md:px-2 md:text-[13px] md:hover:border-transparent"
                          >
                            <span className="truncate">{t.term}</span>
                            <ChevronRight
                              className="hidden h-4 w-4 shrink-0 text-[#1D3557]/25 transition-colors duration-150 group-hover:text-[#C81E1E] md:block"
                              strokeWidth={1.5}
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bottom Feedback Tip */}
          <div className="flex items-start gap-2 border-t border-[#1D3557]/8 pt-4 text-xs leading-5 text-[#1D3557]/60">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D3557]/45"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>
              术语库在持续补充与完善中，如果发现遗漏的词条或解释有误，欢迎
              <Link
                href="/contact"
                className="mx-1 font-medium text-[#C81E1E] underline decoration-[#C81E1E]/40 underline-offset-4 transition-colors duration-150 hover:decoration-[#C81E1E]"
              >
                联系我们
              </Link>
              一起纠错和完善。
            </span>
          </div>
        </div>
      </article>

      {/* Quiet On-This-Page Outline on Large Desktop */}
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
    </div>
  );
}
