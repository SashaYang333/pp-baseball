"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  Search,
  X,
} from "lucide-react";
import type {
  GlossaryCategoryId,
  GlossaryCategoryMeta,
  GlossaryDifficulty,
  GlossaryTermSummary,
} from "@/data/glossary";
import { trackUmamiEvent } from "@/lib/analytics/umami";

export type DifficultyFilter = "all" | GlossaryDifficulty;

interface DirectoryContentProps {
  categories: GlossaryCategoryMeta[];
  terms: GlossaryTermSummary[];
  activeTermId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  difficultyFilter: DifficultyFilter;
  onDifficultyChange: (f: DifficultyFilter) => void;
  onCloseDrawer?: () => void;
  isDrawer?: boolean;
  isDrawerOpen?: boolean;
}

export function GlossaryDirectoryContent({
  categories,
  terms,
  activeTermId,
  searchQuery,
  onSearchChange,
  difficultyFilter,
  onDifficultyChange,
  onCloseDrawer,
  isDrawer = false,
  isDrawerOpen = true,
}: DirectoryContentProps) {
  const activeTerm = useMemo(
    () => (activeTermId ? terms.find((t) => t.id === activeTermId) ?? null : null),
    [activeTermId, terms]
  );
  const navRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLAnchorElement | null>(null);
  const lastSyncedTermRef = useRef<string | null>(null);
  const lastTrackedQueryRef = useRef<string>("");
  const [scrollMetrics, setScrollMetrics] = useState({
    scrollable: false,
    thumbHeightPct: 0,
    thumbTopPct: 0,
  });
  const [syncedCategory, setSyncedCategory] = useState<GlossaryCategoryId | null>(
    activeTerm?.category ?? null
  );
  const [expandedCats, setExpandedCats] = useState<Record<GlossaryCategoryId, boolean>>({
    general: true,
    pitching: true,
    batting: true,
    defense: true,
    baserunning: true,
    stats: true,
  });

  useEffect(() => {
    if (!activeTermId) {
      lastSyncedTermRef.current = null;
      return;
    }
    if (isDrawer && !isDrawerOpen) return;
    if (lastSyncedTermRef.current === activeTermId) return;

    const rafId = requestAnimationFrame(() => {
      const nav = navRef.current;
      const item = activeItemRef.current;
      if (!nav || !item) return;

      const navRect = nav.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const alreadyVisible =
        itemRect.top >= navRect.top + 16 && itemRect.bottom <= navRect.bottom - 16;

      if (!alreadyVisible) {
        const targetTop =
          nav.scrollTop +
          (itemRect.top - navRect.top) -
          nav.clientHeight / 2 +
          itemRect.height / 2;
        nav.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
      }
      lastSyncedTermRef.current = activeTermId;
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeTermId, isDrawer, isDrawerOpen]);

  if (activeTerm && syncedCategory !== activeTerm.category) {
    setSyncedCategory(activeTerm.category);
    if (!expandedCats[activeTerm.category]) {
      setExpandedCats((prev) => ({ ...prev, [activeTerm.category]: true }));
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const termsByCategory = useMemo(() => {
    const grouped: Record<GlossaryCategoryId, GlossaryTermSummary[]> = {
      general: [],
      pitching: [],
      batting: [],
      defense: [],
      baserunning: [],
      stats: [],
    };
    for (const term of terms) {
      grouped[term.category]?.push(term);
    }
    return grouped;
  }, [terms]);

  const filteredByCategory = useMemo(() => {
    const result = {} as Record<GlossaryCategoryId, GlossaryTermSummary[]>;
    for (const cat of categories) {
      result[cat.id] = (termsByCategory[cat.id] ?? []).filter((t) => {
        if (difficultyFilter !== "all" && t.level !== difficultyFilter) {
          return false;
        }
        if (!normalizedQuery) return true;
        const haystack = [
          t.term,
          t.englishTerm,
          t.abbreviation ?? "",
          t.oneLiner,
          ...(t.aka ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      });
    }
    return result;
  }, [categories, termsByCategory, difficultyFilter, normalizedQuery]);

  const totalMatches = useMemo(
    () =>
      categories.reduce((sum, cat) => sum + (filteredByCategory[cat.id]?.length ?? 0), 0),
    [categories, filteredByCategory]
  );

  useEffect(() => {
    if (!normalizedQuery) {
      lastTrackedQueryRef.current = "";
      return;
    }
    const timer = window.setTimeout(() => {
      if (lastTrackedQueryRef.current === normalizedQuery) return;
      lastTrackedQueryRef.current = normalizedQuery;
      trackUmamiEvent("glossary_search", {
        query: normalizedQuery.slice(0, 64),
        resultCount: totalMatches,
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [normalizedQuery, totalMatches]);

  const toggleCat = (catId: GlossaryCategoryId) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const updateScrollMetrics = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const { scrollTop, scrollHeight, clientHeight } = nav;
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 2 || clientHeight <= 0) {
      setScrollMetrics((prev) =>
        prev.scrollable ? { scrollable: false, thumbHeightPct: 0, thumbTopPct: 0 } : prev
      );
      return;
    }
    const rawThumbPct = (clientHeight / scrollHeight) * 100;
    const thumbHeightPct = Math.max(12, Math.min(85, rawThumbPct));
    const scrollProgress = Math.min(1, Math.max(0, scrollTop / maxScroll));
    const thumbTopPct = scrollProgress * (100 - thumbHeightPct);
    setScrollMetrics({ scrollable: true, thumbHeightPct, thumbTopPct });
  }, []);

  useEffect(() => {
    updateScrollMetrics();
    const nav = navRef.current;
    const content = contentRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateScrollMetrics);
    ro.observe(nav);
    if (content) ro.observe(content);
    return () => ro.disconnect();
  }, [updateScrollMetrics, totalMatches, expandedCats, isDrawerOpen]);

  const handleTrackPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const nav = navRef.current;
    const track = trackRef.current;
    if (!nav || !track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    nav.scrollTo({
      top: ratio * Math.max(0, nav.scrollHeight - nav.clientHeight),
      behavior: "smooth",
    });
  }, []);

  const handleThumbPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const nav = navRef.current;
    const track = trackRef.current;
    if (!nav || !track) return;

    const startY = e.clientY;
    const startScrollTop = nav.scrollTop;
    const maxScroll = Math.max(1, nav.scrollHeight - nav.clientHeight);
    const thumbPx = (scrollMetrics.thumbHeightPct / 100) * track.clientHeight;
    const trackRange = Math.max(1, track.clientHeight - thumbPx);

    const onMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      nav.scrollTop = Math.min(maxScroll, Math.max(0, startScrollTop + (deltaY / trackRange) * maxScroll));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, [scrollMetrics.thumbHeightPct]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Search & Difficulty Filter */}
      <div className="space-y-3 border-b border-[#1D3557]/8 px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          {isDrawer ? (
            /* Keep real font-size at 16px and scale to 14px visually so iOS Safari never auto-zooms on focus */
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg border border-[#1D3557]/12 bg-[#FAF8F5]/65 pr-1.5 pl-3 transition-colors duration-150 focus-within:border-[#C81E1E]/60 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#C81E1E]/15">
              <Search
                className="h-4 w-4 shrink-0 text-[#1D3557]/45"
                strokeWidth={1.5}
              />
              <div className="ml-2 h-full min-w-0 flex-1 overflow-hidden">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="搜索术语、英文或缩写"
                  className="h-[114.2857%] w-[114.2857%] origin-top-left scale-[0.875] bg-transparent text-base font-normal text-[#1D3557] placeholder:text-[#1D3557]/40 focus:outline-none"
                />
              </div>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="清空搜索"
                  className="ml-1 shrink-0 rounded-md p-1 text-[#1D3557]/45 transition-colors duration-150 hover:bg-[#1D3557]/6 hover:text-[#1D3557]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          ) : (
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#1D3557]/45"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="搜索术语、英文或缩写"
                className="h-9 w-full rounded-lg border border-[#1D3557]/12 bg-[#FAF8F5]/65 pr-8 pl-9 text-[13px] font-normal text-[#1D3557] transition-colors duration-150 placeholder:text-[#1D3557]/40 focus:border-[#C81E1E]/60 focus:bg-white focus:ring-2 focus:ring-[#C81E1E]/15 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="清空搜索"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-[#1D3557]/45 transition-colors duration-150 hover:bg-[#1D3557]/6 hover:text-[#1D3557]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          )}

          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="收起目录"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1D3557]/12 bg-[#FAF8F5]/65 text-[#1D3557]/60 transition-colors duration-150 hover:bg-[#1D3557]/6 hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
            >
              <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-3 gap-0.5 rounded-lg bg-[#1D3557]/6 p-0.5 ${
            isDrawer ? "h-10" : "h-9"
          }`}
        >
          {(
            [
              { id: "all", label: "全部" },
              { id: "beginner", label: "新手必看" },
              { id: "advanced", label: "进阶术语" },
            ] as const
          ).map((tab) => {
            const selected = difficultyFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onDifficultyChange(tab.id);
                  trackUmamiEvent("glossary_filter", {
                    category: "all",
                    level: tab.id,
                  });
                }}
                className={`h-full rounded-md px-2 transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none ${
                  isDrawer ? "text-sm" : "text-[13px]"
                } ${
                  selected
                    ? "bg-white font-semibold text-[#C81E1E] shadow-2xs"
                    : "font-medium text-[#1D3557]/65 hover:text-[#1D3557]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Tree with Always-Visible Rounded Scrollbar */}
      <div className="relative min-h-0 flex-1">
        <nav
          ref={navRef}
          onScroll={updateScrollMetrics}
          aria-label="棒球专业术语分类目录"
          className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <div ref={contentRef} className="space-y-4 py-4 pr-5 pl-4">
            {/* Overview Entry */}
            {!normalizedQuery && (
              <div>
                <Link
                  href="/glossary"
                  onClick={onCloseDrawer}
                  aria-current={activeTermId === null ? "page" : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 text-left focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none ${
                    isDrawer ? "h-11 text-base" : "h-9 text-sm"
                  } ${
                    activeTermId === null
                      ? "bg-[#C81E1E]/8 font-semibold text-[#C81E1E]"
                      : "font-semibold text-[#1D3557] transition-colors duration-150 hover:bg-[#1D3557]/5"
                  }`}
                >
                  <BookOpen
                    className={`h-4 w-4 shrink-0 ${
                      activeTermId === null ? "text-[#C81E1E]" : "text-[#1D3557]/45"
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>术语总览</span>
                </Link>
              </div>
            )}

        {totalMatches === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#1D3557]/45">
            无匹配结果
          </p>
        ) : (
          categories.map((cat) => {
            const catTerms = filteredByCategory[cat.id] ?? [];
            if (catTerms.length === 0) return null;
            const isExpanded = Boolean(normalizedQuery) || expandedCats[cat.id];
            const hasActive = catTerms.some((t) => t.id === activeTermId);

            return (
              <div key={cat.id}>
                <button
                  type="button"
                  onClick={() => toggleCat(cat.id)}
                  aria-expanded={isExpanded}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none ${
                    isDrawer ? "h-11 text-base" : "h-9 text-sm"
                  } ${
                    hasActive
                      ? "font-semibold text-[#1D3557]"
                      : "font-semibold text-[#1D3557]/80 hover:bg-[#1D3557]/5 hover:text-[#1D3557]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {isExpanded ? (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[#1D3557]/40"
                        strokeWidth={1.5}
                      />
                    ) : (
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[#1D3557]/40"
                        strokeWidth={1.5}
                      />
                    )}
                    <span className="truncate">{cat.title}</span>
                  </span>
                  <span
                    className={`shrink-0 font-mono font-normal text-[#1D3557]/40 tabular-nums ${
                      isDrawer ? "text-[13px]" : "text-xs"
                    }`}
                  >
                    {catTerms.length} 条
                  </span>
                </button>

                {isExpanded && (
                  <ul className={isDrawer ? "mt-1 space-y-1" : "mt-1 space-y-0.5"}>
                    {catTerms.map((t) => {
                      const active = t.id === activeTermId;
                      return (
                        <li key={t.id}>
                          <Link
                            ref={active ? activeItemRef : undefined}
                            href={`/glossary/${t.id}`}
                            onClick={() => {
                              lastSyncedTermRef.current = t.id;
                              onCloseDrawer?.();
                            }}
                            aria-current={active ? "page" : undefined}
                            className={`flex w-full items-center rounded-lg pr-2.5 pl-8 text-left leading-snug focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none ${
                              isDrawer
                                ? "min-h-10 py-2 text-[15px]"
                                : "min-h-8 py-1.5 text-[13px]"
                            } ${
                              active
                                ? "bg-[#C81E1E]/8 font-semibold text-[#C81E1E]"
                                : "font-normal text-[#1D3557]/75 transition-colors duration-150 hover:bg-[#1D3557]/5 hover:text-[#1D3557]"
                            }`}
                          >
                            <span className="truncate">{t.term}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
          </div>
        </nav>

        {scrollMetrics.scrollable && (
          <div
            ref={trackRef}
            aria-hidden="true"
            onPointerDown={handleTrackPointerDown}
            className="absolute top-2.5 right-1.5 bottom-2.5 z-10 w-1.5 cursor-pointer rounded-full bg-[#1D3557]/[0.07]"
          >
            <div
              onPointerDown={handleThumbPointerDown}
              style={{
                height: `${scrollMetrics.thumbHeightPct}%`,
                top: `${scrollMetrics.thumbTopPct}%`,
              }}
              className="absolute inset-x-0 rounded-full bg-[#1D3557]/28 transition-colors duration-150 hover:bg-[#1D3557]/45 active:bg-[#C81E1E]/55"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function GlossarySidebarDesktop(props: DirectoryContentProps) {
  return (
    <aside className="sticky top-[var(--site-topbar-offset)] hidden h-[calc(100svh-var(--site-topbar-offset))] w-[268px] shrink-0 border-r border-[#1D3557]/8 bg-white md:flex md:flex-col lg:w-[284px]">
      <GlossaryDirectoryContent {...props} />
    </aside>
  );
}
