"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  List,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import type { PitchLabCameraAngle } from "@/components/glossary/3d/Glossary3DCanvas";
import { DEFAULT_STAT_SLIDERS } from "@/components/glossary/3d/scoreboardAnalytics";
import { PitchLabControls } from "@/components/glossary/GlossaryWidget";
import { RuleHighlight, RuleNarration } from "@/components/rules/3d/RuleRichText";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { PITCH_PHYSICS_CONFIG } from "@/config/games";
import { PITCH_ATLAS_ITEMS, PITCH_ATLAS_MAP, type PitchAtlasItem } from "@/data/pitches";

const Glossary3DCanvas = dynamic(
  () => import("@/components/glossary/3d/Glossary3DCanvas").then((mod) => mod.Glossary3DCanvas),
  {
    ssr: false,
    loading: () => <BaseballLoading visible />,
  }
);

function PitchDirectoryList({
  activePitchId,
  onSelectPitch,
  onCloseDrawer,
  isDrawer = false,
}: {
  activePitchId: string;
  onSelectPitch: (id: string) => void;
  onCloseDrawer?: () => void;
  isDrawer?: boolean;
}) {
  const beginnerPitches = useMemo(
    () => PITCH_ATLAS_ITEMS.filter((p) => p.level === "beginner"),
    []
  );
  const advancedPitches = useMemo(
    () => PITCH_ATLAS_ITEMS.filter((p) => p.level === "advanced"),
    []
  );

  const groups = [
    { id: "beginner", title: "常见基础球种", items: beginnerPitches },
    { id: "advanced", title: "进阶与稀有球种", items: advancedPitches },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
        <span className="text-sm font-semibold text-[#1D3557]">球种图鉴</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {PITCH_ATLAS_ITEMS.length} 种
          </span>
          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="关闭球种目录"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-[#1D3557]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      <nav
        aria-label="棒球球种目录"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-gutter:stable]"
      >
        {groups.map((group) => (
          <div key={group.id}>
            <div className="flex items-center justify-between px-2 py-1 text-sm font-semibold text-slate-700">
              <span>{group.title}</span>
              <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
                {group.items.length} 种
              </span>
            </div>

            <ul className="mt-1 space-y-0.5">
              {group.items.map((item) => {
                const active = item.id === activePitchId;
                const spec = PITCH_PHYSICS_CONFIG[item.pitchType];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPitch(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors duration-150 ${
                        active
                          ? "bg-[#C81E1E]/8 font-semibold text-[#C81E1E]"
                          : "font-normal text-slate-600 hover:bg-slate-100/80 hover:text-[#1D3557]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: spec.color }}
                        />
                        <span className="truncate">{item.term}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                        {spec.speedKmh} km/h
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function PitchesAtlasExperience({ initialPitchId }: { initialPitchId?: string }) {
  const resolvedInitialId = useMemo(() => {
    if (initialPitchId && PITCH_ATLAS_MAP[initialPitchId]) {
      return initialPitchId;
    }
    return PITCH_ATLAS_ITEMS[0].id;
  }, [initialPitchId]);

  const [prevInitialPitchId, setPrevInitialPitchId] = useState(resolvedInitialId);
  const [activePitchId, setActivePitchId] = useState(resolvedInitialId);
  if (prevInitialPitchId !== resolvedInitialId) {
    setPrevInitialPitchId(resolvedInitialId);
    setActivePitchId(resolvedInitialId);
  }
  const [pitchLabAngle, setPitchLabAngle] = useState<PitchLabCameraAngle>("catcher");
  const [pitchLabSlowMo, setPitchLabSlowMo] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isStageExpanded, setIsStageExpanded] = useState(false);

  const activeIndex = Math.max(
    0,
    PITCH_ATLAS_ITEMS.findIndex((p) => p.id === activePitchId)
  );
  const activePitch = PITCH_ATLAS_ITEMS[activeIndex] ?? PITCH_ATLAS_ITEMS[0];
  const prevPitch = activeIndex > 0 ? PITCH_ATLAS_ITEMS[activeIndex - 1] : null;
  const nextPitch =
    activeIndex < PITCH_ATLAS_ITEMS.length - 1 ? PITCH_ATLAS_ITEMS[activeIndex + 1] : null;
  const spec = PITCH_PHYSICS_CONFIG[activePitch.pitchType];

  const relatedPitches = useMemo(
    () =>
      (activePitch.relatedIds ?? [])
        .map((id) => PITCH_ATLAS_MAP[id])
        .filter((item): item is PitchAtlasItem => Boolean(item)),
    [activePitch.relatedIds]
  );

  const handleSelectPitch = useCallback((id: string) => {
    if (!PITCH_ATLAS_MAP[id]) return;
    setActivePitchId(id);
    setIsMobileDrawerOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("pitch", id);
      window.history.replaceState(null, "", url.toString());
      if (window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, []);

  useEffect(() => {
    if (!isStageExpanded && !isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsStageExpanded(false);
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isStageExpanded, isMobileDrawerOpen]);

  return (
    <div className="min-h-[calc(100svh-var(--site-topbar-offset))] w-full bg-white text-[#1D3557]">
      {/* Mobile Sticky Secondary Bar */}
      <div className="sticky top-[var(--site-topbar-offset)] z-30 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 py-2.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-bold text-[#1D3557] transition active:scale-95"
        >
          <List className="h-3.5 w-3.5 shrink-0 text-[#C81E1E]" />
          <span className="truncate">球种 / {activePitch.term}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <span className="mr-1 font-mono text-[11px] font-semibold text-slate-400 tabular-nums">
            {activeIndex + 1}/{PITCH_ATLAS_ITEMS.length}
          </span>
          <button
            type="button"
            onClick={() => prevPitch && handleSelectPitch(prevPitch.id)}
            disabled={!prevPitch}
            aria-label="上一球种"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#1D3557] transition active:scale-95 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => nextPitch && handleSelectPitch(nextPitch.id)}
            disabled={!nextPitch}
            aria-label="下一球种"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#1D3557] transition active:scale-95 disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Left Drawer */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[82vw] max-w-[320px] flex-col border-r border-slate-200 bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-2xl">
            <PitchDirectoryList
              activePitchId={activePitch.id}
              onSelectPitch={handleSelectPitch}
              onCloseDrawer={() => setIsMobileDrawerOpen(false)}
              isDrawer
            />
          </div>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="mx-auto flex w-full max-w-[1440px]">
        <aside className="sticky top-[var(--site-topbar-offset)] hidden h-[calc(100svh-var(--site-topbar-offset))] w-[268px] shrink-0 border-r border-slate-200/80 bg-white md:flex md:flex-col lg:w-[284px]">
          <PitchDirectoryList
            activePitchId={activePitch.id}
            onSelectPitch={handleSelectPitch}
          />
        </aside>

        <main className="min-w-0 flex-1">
          <article className="mx-auto w-full max-w-4xl px-4 py-6 pb-[calc(3rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-8 lg:px-12 lg:py-10">
            {/* Breadcrumb & Speed Meta */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-400">球种图鉴</span>
                <span className="text-slate-300">/</span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    activePitch.level === "beginner"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                      : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80"
                  }`}
                >
                  {activePitch.level === "beginner" ? "常见基础" : "进阶变化"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D3557] tabular-nums">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: spec.color }}
                  />
                  均速 {spec.speedKmh} km/h
                </span>
              </div>

              <span className="hidden font-mono text-xs font-semibold text-slate-400 tabular-nums md:inline">
                {activeIndex + 1} / {PITCH_ATLAS_ITEMS.length}
              </span>
            </div>

            {/* Header */}
            <header className="mt-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-black tracking-tight text-[#1D3557] sm:text-3xl">
                  {activePitch.term}
                </h1>
                {activePitch.abbreviation && (
                  <span className="rounded-md bg-[#1D3557] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {activePitch.abbreviation}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                <span className="font-medium">{activePitch.englishTerm}</span>
                {activePitch.aka && activePitch.aka.length > 0 && (
                  <span className="text-xs text-slate-500">
                    别名：{activePitch.aka.join(" / ")}
                  </span>
                )}
              </div>

              <div className="mt-5 rounded-xl border border-rose-200/70 border-l-4 border-l-[#C81E1E] bg-[#FAF8F5] px-4 py-3.5 text-sm font-semibold leading-relaxed text-[#1D3557] sm:text-[15px]">
                {activePitch.oneLiner}
              </div>
            </header>

            {/* Singleton 3D Pitch Lab Card */}
            <section aria-label="3D 球路实验室" className="mt-6">
              <div
                className={
                  isStageExpanded
                    ? "fixed inset-0 z-50 flex flex-col bg-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
                    : "overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
                }
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 sm:px-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    <span className="text-xs font-bold text-[#1D3557] sm:text-[13px]">
                      3D 球路轨迹对比
                    </span>
                    {isStageExpanded && (
                      <span className="hidden text-xs text-slate-400 sm:inline">
                        （{activePitch.term}）
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsStageExpanded((v) => !v)}
                    aria-label={isStageExpanded ? "退出全屏演示" : "放大全屏演示"}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#1D3557] transition hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                  >
                    {isStageExpanded ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span>退出全屏</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">全屏</span>
                      </>
                    )}
                  </button>
                </div>

                <div
                  className={
                    isStageExpanded
                      ? "relative min-h-0 flex-1 w-full bg-sky-50"
                      : "relative aspect-[16/11] w-full bg-sky-50 sm:aspect-[16/9]"
                  }
                >
                  <Glossary3DCanvas
                    term={activePitch}
                    replayTrigger={0}
                    pitchLabAngle={pitchLabAngle}
                    pitchLabSlowMo={pitchLabSlowMo}
                    statSliders={DEFAULT_STAT_SLIDERS}
                    enableWheelZoom={isStageExpanded}
                  />

                  <div className="pointer-events-none absolute right-3 bottom-2.5 z-10 hidden items-center gap-2.5 rounded-full border border-white/70 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#1D3557] shadow-2xs backdrop-blur-md sm:flex">
                    <span>左键旋转</span>
                    <span>右键平移</span>
                    {isStageExpanded && (
                      <>
                        <span>滚轮缩放</span>
                        <span>Esc 退出</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="border-t border-slate-200/80 bg-slate-50/70 px-3.5 py-3 sm:px-4 sm:py-3.5">
                  <PitchLabControls
                    pitchType={activePitch.pitchType}
                    angle={pitchLabAngle}
                    onChangeAngle={setPitchLabAngle}
                    slowMo={pitchLabSlowMo}
                    onToggleSlowMo={() => setPitchLabSlowMo((v) => !v)}
                    embedded
                  />
                </div>
              </div>
            </section>

            {/* Explanation */}
            <section className="mt-8 space-y-5">
              <h2 className="border-b border-slate-200/80 pb-2 text-lg font-extrabold tracking-tight text-[#1D3557]">
                球路解析
              </h2>

              <RuleNarration
                narration={activePitch.explanation}
                firstParagraphClassName="text-[15px] leading-7 text-slate-700"
                nextParagraphClassName="mt-3 text-[15px] leading-7 text-slate-700"
              />

              {activePitch.tip && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3.5 text-sm leading-relaxed text-[#1D3557]">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" strokeWidth={1.5} />
                  <div className="min-w-0 flex-1 font-medium">
                    <RuleHighlight content={activePitch.tip} showIcon={false} />
                  </div>
                </div>
              )}
            </section>

            {/* Related Pitches & Practice */}
            {(relatedPitches.length > 0 || activePitch.practiceLink) && (
              <section className="mt-8 space-y-4 border-t border-slate-200/80 pt-6">
                {relatedPitches.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">对比球种</span>
                    {relatedPitches.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => handleSelectPitch(rel.id)}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#1D3557] transition hover:border-[#C81E1E] hover:bg-rose-50/40 hover:text-[#C81E1E]"
                      >
                        {rel.term}
                      </button>
                    ))}
                  </div>
                )}

                {activePitch.practiceLink && (
                  <div>
                    <Link
                      href={activePitch.practiceLink.href}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/50 px-4 py-2.5 text-sm font-bold text-[#C81E1E] transition hover:border-[#C81E1E]/40 hover:bg-rose-50"
                    >
                      <span>{activePitch.practiceLink.label}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}
              </section>
            )}

            {/* Footer Prev / Next */}
            <nav
              aria-label="球种上下条切换"
              className="mt-10 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-6 sm:grid-cols-2"
            >
              {prevPitch ? (
                <button
                  type="button"
                  onClick={() => handleSelectPitch(prevPitch.id)}
                  className="group flex flex-col items-start rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left transition hover:border-[#C81E1E]/40 hover:bg-[#FAF8F5]/60"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                    上一球种
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#1D3557] group-hover:text-[#C81E1E]">
                    {prevPitch.term}
                  </span>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextPitch && (
                <button
                  type="button"
                  onClick={() => handleSelectPitch(nextPitch.id)}
                  className="group flex flex-col items-end rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-right transition hover:border-[#C81E1E]/40 hover:bg-[#FAF8F5]/60"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    下一球种
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#1D3557] group-hover:text-[#C81E1E]">
                    {nextPitch.term}
                  </span>
                </button>
              )}
            </nav>
          </article>
        </main>
      </div>
    </div>
  );
}
