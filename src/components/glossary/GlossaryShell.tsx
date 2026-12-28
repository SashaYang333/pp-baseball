"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, List } from "lucide-react";
import type { GlossaryCategoryMeta, GlossaryTermSummary } from "@/data/glossary";
import { InlineGlossaryTermsProvider } from "@/components/shared/InlineGlossaryText";
import { Glossary3DStageProvider } from "./3d/Glossary3DStageHost";
import {
  GlossaryDirectoryContent,
  GlossarySidebarDesktop,
  type DifficultyFilter,
} from "./GlossarySidebar";

interface GlossaryShellProps {
  categories: GlossaryCategoryMeta[];
  terms: GlossaryTermSummary[];
  children: ReactNode;
}

export function GlossaryShell({ categories, terms, children }: GlossaryShellProps) {
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>("all");
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const activeTermId = useMemo(() => {
    if (!pathname || pathname === "/glossary" || pathname === "/glossary/") {
      return null;
    }
    const prefix = "/glossary/";
    if (!pathname.startsWith(prefix)) return null;
    const raw = pathname.slice(prefix.length).split("/")[0];
    return raw ? decodeURIComponent(raw) : null;
  }, [pathname]);

  const activeIndex = useMemo(
    () => (activeTermId ? terms.findIndex((t) => t.id === activeTermId) : -1),
    [activeTermId, terms]
  );

  const activeTerm = activeIndex >= 0 ? terms[activeIndex] : null;
  const isOverview = activeTerm === null;
  const prevTerm = activeIndex > 0 ? terms[activeIndex - 1] : null;
  const nextTerm = activeIndex >= 0 && activeIndex < terms.length - 1 ? terms[activeIndex + 1] : null;
  const categoryMeta = activeTerm
    ? categories.find((c) => c.id === activeTerm.category) ?? null
    : null;
  const firstTerm = terms[0] ?? null;

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileDrawerOpen]);

  return (
    <Glossary3DStageProvider>
      <div className="min-h-[calc(100svh-var(--site-topbar-offset))] w-full bg-white text-[#1D3557]">
      {/* Mobile Sticky Secondary Directory Bar */}
      <div className="sticky top-[var(--site-topbar-offset)] z-30 flex items-center justify-between gap-2 border-b border-[#1D3557]/8 bg-white/95 py-2.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur-md sm:px-6 md:hidden">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen((v) => !v)}
          aria-expanded={isMobileDrawerOpen}
          className="inline-flex h-9 min-w-0 items-center gap-2 rounded-lg border border-[#1D3557]/15 bg-white px-3 text-sm text-[#1D3557] transition-colors duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
        >
          <List className="h-4 w-4 shrink-0 text-[#1D3557]" strokeWidth={1.75} />
          {isOverview ? (
            <span className="truncate font-semibold text-[#1D3557]">术语目录</span>
          ) : (
            <span className="flex min-w-0 items-center gap-1">
              <span className="shrink-0 font-medium text-[#1D3557]/80">
                {categoryMeta?.shortTitle ?? "目录"}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[#1D3557]/40"
                strokeWidth={1.75}
              />
              <span className="truncate font-semibold text-[#1D3557]">
                {activeTerm.term}
              </span>
            </span>
          )}
        </button>

        {isOverview ? (
          firstTerm && (
            <Link
              href={`/glossary/${firstTerm.id}`}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-[#C81E1E] transition-colors duration-150 hover:bg-[#C81E1E]/6 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
            >
              <span>开始阅读</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          )
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="mr-0.5 font-mono text-xs text-[#1D3557]/45 tabular-nums">
              {activeIndex + 1}/{terms.length}
            </span>
            {prevTerm ? (
              <Link
                href={`/glossary/${prevTerm.id}`}
                aria-label="上一条术语"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1D3557]/12 bg-white text-[#1D3557] transition-colors duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1D3557]/12 bg-white text-[#1D3557] opacity-35"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </span>
            )}
            {nextTerm ? (
              <Link
                href={`/glossary/${nextTerm.id}`}
                aria-label="下一条术语"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1D3557]/12 bg-white text-[#1D3557] transition-colors duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1D3557]/12 bg-white text-[#1D3557] opacity-35"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </span>
            )}
          </div>
        )}
      </div>

      {/* Mobile Left Slide-Over Directory Drawer (kept mounted below topbar to preserve scroll & animate smoothly) */}
      <div
        aria-hidden={!isMobileDrawerOpen}
        inert={!isMobileDrawerOpen}
        className={`fixed inset-x-0 top-[var(--site-topbar-offset)] bottom-0 z-40 flex overflow-hidden md:hidden ${
          isMobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div
          onClick={() => setIsMobileDrawerOpen(false)}
          className={`absolute inset-0 bg-slate-900/35 backdrop-blur-[2px] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isMobileDrawerOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`relative z-10 flex h-full w-[82vw] max-w-[320px] flex-col border-r border-[#1D3557]/10 bg-white pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] transition-[translate,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            isMobileDrawerOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full shadow-none"
          }`}
        >
          <GlossaryDirectoryContent
            categories={categories}
            terms={terms}
            activeTermId={activeTerm ? activeTerm.id : null}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            difficultyFilter={difficultyFilter}
            onDifficultyChange={setDifficultyFilter}
            onCloseDrawer={() => setIsMobileDrawerOpen(false)}
            isDrawer
            isDrawerOpen={isMobileDrawerOpen}
          />
        </div>
      </div>

      {/* Full-Width App Documentation Shell */}
      <div className="mx-auto flex w-full max-w-[1440px]">
        <GlossarySidebarDesktop
          categories={categories}
          terms={terms}
          activeTermId={activeTerm ? activeTerm.id : null}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          difficultyFilter={difficultyFilter}
          onDifficultyChange={setDifficultyFilter}
        />

        <main className="min-w-0 flex-1">
          <InlineGlossaryTermsProvider terms={terms}>{children}</InlineGlossaryTermsProvider>
        </main>
      </div>
    </div>
    </Glossary3DStageProvider>
  );
}
