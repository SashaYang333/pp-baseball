"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { fetchQuizCatalog } from "@/lib/quiz/repository";
import {
  QUIZ_LEVEL_META,
  QUIZ_TAG_META,
  type QuizCatalogResponse,
  type QuizLevel,
} from "@/lib/quiz/types";

interface QuizLobbyProps {
  initialCatalog: QuizCatalogResponse;
}

const LEVEL_ICON_MAP: Record<QuizLevel, typeof Compass> = {
  1: Compass,
  2: Sparkles,
  3: Trophy,
};

const LEVEL_CARD_STYLES: Record<
  QuizLevel,
  {
    borderHover: string;
    btnClass: string;
    iconBg: string;
    numLabel: string;
  }
> = {
  1: {
    borderHover: "hover:border-emerald-400/70",
    btnClass: "bg-emerald-600 hover:bg-emerald-700 text-white",
    iconBg: "bg-emerald-50 text-emerald-600",
    numLabel: "LV.1",
  },
  2: {
    borderHover: "hover:border-amber-400/75",
    btnClass: "bg-amber-500 hover:bg-amber-600 text-slate-950",
    iconBg: "bg-amber-50 text-amber-600",
    numLabel: "LV.2",
  },
  3: {
    borderHover: "hover:border-[#C81E1E]/60",
    btnClass: "bg-[#C81E1E] hover:bg-[#a61818] text-white",
    iconBg: "bg-rose-50 text-[#C81E1E]",
    numLabel: "LV.3",
  },
};

const HAS_EXTERNAL_QUIZ_API = Boolean(
  process.env.NEXT_PUBLIC_QUIZ_API_BASE?.trim()
);

export function QuizLobby({ initialCatalog }: QuizLobbyProps) {
  const [catalog, setCatalog] = useState<QuizCatalogResponse>(initialCatalog);
  const [expandedLevel, setExpandedLevel] = useState<QuizLevel | null>(null);

  useEffect(() => {
    if (!HAS_EXTERNAL_QUIZ_API && initialCatalog) {
      return;
    }
    let cancelled = false;
    fetchQuizCatalog()
      .then((fresh) => {
        if (!cancelled) setCatalog(fresh);
      })
      .catch(() => {
        // Keep SSR initialCatalog as safe fallback
      });
    return () => {
      cancelled = true;
    };
  }, [initialCatalog]);

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gradient-to-b from-[#FAF8F5] via-white to-[#FAF8F5] text-[#1D3557]">
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#1D3557]/10 pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C81E1E]/25 bg-rose-50 px-3 py-1 text-xs font-extrabold text-[#C81E1E]">
              <span>3D 实战场景题</span>
              <span className="text-[#C81E1E]/40">·</span>
              <span>共 {catalog.totalCount} 道真实局面</span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-[#1D3557] sm:text-4xl">
              球打出去，场上各忙各的是在干啥？
            </h1>

            <p className="text-sm leading-relaxed text-[#1D3557]/75 sm:text-base sm:leading-7">
              从刚看完规则的新人，到想查漏补缺的资深球迷——先看 3D 沙盘前戏定格做判断，再看分步 3D 拆解，带你真正读懂每一个 Play 背后的门道。
            </p>
          </div>

          {/* Rule Standard Pill */}
          <div className="shrink-0 rounded-2xl border border-[#1D3557]/12 bg-white p-3.5 shadow-2xs md:max-w-xs">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D3557]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>{catalog.ruleStandardLabel}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                {catalog.ruleStandard}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              {catalog.ruleNotice}
            </p>
          </div>
        </div>

        {/* Tip Strip: Open Access + Inline Glossary Feature */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/75 px-4 py-3 text-xs text-[#1D3557]">
          <div className="flex items-center gap-2 font-semibold">
            <Info className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              三档难度全部自由开放、不设锁关限制；题干中带虚线的专业黑话均可直接点击查看白话解释！
            </span>
          </div>
          <Link
            href="/rules"
            className="inline-flex items-center gap-1 font-extrabold text-[#C81E1E] hover:underline"
          >
            <BookOpen className="h-3.5 w-3.5" />
            还没看规则？先去 3D 沙盘 →
          </Link>
        </div>

        {/* 3 Difficulty Cards */}
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {catalog.levels.map((lvl) => {
            const meta = QUIZ_LEVEL_META[lvl.level];
            const style = LEVEL_CARD_STYLES[lvl.level];
            const Icon = LEVEL_ICON_MAP[lvl.level];
            const isExpanded = expandedLevel === lvl.level;

            return (
              <div
                key={lvl.level}
                className={`flex flex-col rounded-3xl border border-[#1D3557]/12 bg-white p-5 shadow-[0_14px_38px_-22px_rgba(29,53,87,0.22)] transition-all sm:p-6 ${style.borderHover}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${style.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-extrabold text-slate-400">
                          {style.numLabel}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badgeClass}`}
                        >
                          {lvl.count} 题
                        </span>
                      </div>
                      <h2 className="mt-0.5 text-xl font-black text-[#1D3557]">
                        {lvl.name}
                      </h2>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-sm font-bold leading-snug text-[#1D3557]">
                  {lvl.subtitle}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {lvl.audience}
                </p>

                {/* Highlight Topics */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {lvl.highlights.map((hl) => (
                    <span
                      key={hl}
                      className="rounded-lg bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#1D3557]/80 ring-1 ring-[#1D3557]/8"
                    >
                      {hl}
                    </span>
                  ))}
                </div>

                <div className="mt-auto pt-5 space-y-2.5">
                  <Link
                    href={`/quiz/play?level=${lvl.level}`}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold shadow-xs transition active:scale-[0.99] ${style.btnClass}`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>开始「{lvl.name}」</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedLevel((prev) => (prev === lvl.level ? null : lvl.level))
                    }
                    className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200/90 bg-slate-50/70 py-2 text-xs font-bold text-[#1D3557]/75 transition hover:bg-slate-100 hover:text-[#1D3557]"
                  >
                    <span>{isExpanded ? "收起本档题目目录" : `预览全部 ${lvl.count} 题`}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-3 max-h-60 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-3 pr-0.5">
                    {lvl.items.map((item, idx) => (
                      <Link
                        key={item.id}
                        href={`/quiz/play?level=${lvl.level}&id=${item.id}`}
                        className="group flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-[#FAF8F5]/75 p-2.5 text-left transition hover:border-[#C81E1E]/40 hover:bg-white"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-slate-400">
                              #{idx + 1}
                            </span>
                            {item.tags.slice(0, 1).map((t) => (
                              <span
                                key={t}
                                className={`rounded border px-1.5 py-0 text-[10px] font-bold ${QUIZ_TAG_META[t].badgeClass}`}
                              >
                                {QUIZ_TAG_META[t].label}
                              </span>
                            ))}
                          </div>
                          <div className="mt-1 line-clamp-2 text-xs font-bold text-[#1D3557] group-hover:text-[#C81E1E]">
                            {item.title}
                          </div>
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#C81E1E]" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
