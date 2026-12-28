"use client";

import type { QuizSituation } from "@/lib/quiz/types";

interface QuizSituationHudProps {
  situation: QuizSituation;
  compact?: boolean;
}

function MiniDiamondBases({ bases }: { bases: QuizSituation["bases"] }) {
  return (
    <svg
      viewBox="0 0 36 34"
      className="h-8 w-8 shrink-0"
      aria-label={`垒上状态：${[
        bases.first ? "一垒" : "",
        bases.second ? "二垒" : "",
        bases.third ? "三垒" : "",
      ]
        .filter(Boolean)
        .join("、") || "无人上垒"}`}
    >
      {/* Basepath outline */}
      <polygon
        points="18,4 30,16 18,28 6,16"
        fill="none"
        stroke="rgba(29,53,87,0.18)"
        strokeWidth="1.5"
      />
      {/* 2B (Top) */}
      <polygon
        points="18,2 23,7 18,12 13,7"
        fill={bases.second ? "#F59E0B" : "#FFFFFF"}
        stroke={bases.second ? "#B45309" : "#94A3B8"}
        strokeWidth="1.3"
      />
      {/* 1B (Right) */}
      <polygon
        points="29,11 34,16 29,21 24,16"
        fill={bases.first ? "#F59E0B" : "#FFFFFF"}
        stroke={bases.first ? "#B45309" : "#94A3B8"}
        strokeWidth="1.3"
      />
      {/* 3B (Left) */}
      <polygon
        points="7,11 12,16 7,21 2,16"
        fill={bases.third ? "#F59E0B" : "#FFFFFF"}
        stroke={bases.third ? "#B45309" : "#94A3B8"}
        strokeWidth="1.3"
      />
      {/* Home plate */}
      <polygon
        points="15.5,27 20.5,27 20.5,29.5 18,32 15.5,29.5"
        fill="#E2E8F0"
        stroke="#64748B"
        strokeWidth="1.1"
      />
    </svg>
  );
}

export function QuizSituationHud({ situation, compact = false }: QuizSituationHudProps) {
  const halfLabel = situation.half === "TOP" ? "上" : "下";
  const outLabel = `${situation.outs} 出局`;

  if (compact) {
    return (
      <div
        data-quiz-tour-id="situation-hud"
        className="flex items-center gap-2 rounded-2xl border border-white/80 bg-white/92 px-2.5 py-1.5 text-[#1D3557] shadow-md backdrop-blur-md"
      >
        <MiniDiamondBases bases={situation.bases} />
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
            <span>
              {situation.inning}局{halfLabel}
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono">
              <span className="text-[#E63946]">{situation.awayScore}</span>
              <span className="mx-0.5 text-slate-400">:</span>
              <span className="text-[#1D4ED8]">{situation.homeScore}</span>
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[10px] font-bold text-slate-600">
            <span className="font-mono text-slate-700">
              {situation.balls}-{situation.strikes}
            </span>
            <span className="inline-flex items-center gap-1">
              {[0, 1].map((idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-full ${
                    idx < situation.outs ? "bg-[#E63946]" : "bg-slate-200"
                  }`}
                />
              ))}
              <span className="ml-0.5">{outLabel}</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-quiz-tour-id="situation-hud"
      className="flex items-center gap-3 rounded-2xl border border-white/85 bg-white/92 px-3.5 py-2.5 text-[#1D3557] shadow-lg backdrop-blur-md"
    >
      <MiniDiamondBases bases={situation.bases} />

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="rounded-md bg-[#1D3557] px-1.5 py-0.5 font-mono text-[11px] text-white">
            {situation.inning}局{halfLabel}
          </span>
          <span className="flex items-center gap-1 font-mono text-sm">
            <span className="text-xs font-semibold text-slate-500">客</span>
            <span className="text-[#E63946]">{situation.awayScore}</span>
            <span className="text-slate-300">:</span>
            <span className="text-[#1D4ED8]">{situation.homeScore}</span>
            <span className="text-xs font-semibold text-slate-500">主</span>
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
          {/* BSO indicators */}
          <div className="flex items-center gap-1" title="坏球 B">
            <span className="font-mono text-emerald-700">B</span>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${
                  i < situation.balls ? "bg-emerald-500" : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1" title="好球 S">
            <span className="font-mono text-amber-600">S</span>
            {[0, 1].map((i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${
                  i < situation.strikes ? "bg-amber-400" : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1" title="出局 O">
            <span className="font-mono text-[#E63946]">O</span>
            {[0, 1].map((i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${
                  i < situation.outs ? "bg-[#E63946]" : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
