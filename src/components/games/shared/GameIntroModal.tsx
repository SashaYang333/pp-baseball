"use client";

import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import {
  BATTING_GAME_CONFIG,
  DIFFICULTY_THEME,
  PITCHING_GAME_CONFIG,
  UMPIRE_GAME_CONFIG,
} from "@/config/games";
import { gameSfx } from "@/lib/games/soundEffects";
import type { Difficulty, GameId } from "@/lib/games/types";

interface GameIntroModalProps {
  gameId: GameId;
  difficulty: Difficulty;
  /** True when re-opened mid-game via the top-right ? button */
  isMidGameHelp?: boolean;
  onStart: () => void;
}

interface IntroStep {
  label: string;
  detail: string;
  renderVisual: () => ReactNode;
}

interface GameIntroSpec {
  gameName: string;
  hardNote: string;
  goalText: string;
  tip?: string;
  ctaLabel: string;
  accentClass: string;
  steps: IntroStep[];
}

function MiniStrikeZone({
  showTargetDot = false,
  showBaseball = false,
}: {
  showTargetDot?: boolean;
  showBaseball?: boolean;
}) {
  return (
    <div className="relative h-14 w-14 shrink-0 rounded border-2 border-sky-300/85 bg-sky-500/15 shadow-inner">
      <div className="absolute inset-y-0 left-1/3 w-px bg-sky-200/30" />
      <div className="absolute inset-y-0 left-2/3 w-px bg-sky-200/30" />
      <div className="absolute inset-x-0 top-1/3 h-px bg-sky-200/30" />
      <div className="absolute inset-x-0 top-2/3 h-px bg-sky-200/30" />

      {showBaseball && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="absolute right-2 top-2 h-5 w-5 drop-shadow"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="1.5"
          />
          <path
            d="M7.2 5.2 Q10.6 12 7.2 18.8"
            fill="none"
            stroke="#ef4444"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M16.8 5.2 Q13.4 12 16.8 18.8"
            fill="none"
            stroke="#ef4444"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )}

      {showTargetDot && (
        <span
          aria-hidden="true"
          className="absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-full border-2 border-orange-500 bg-orange-400/30 shadow-[0_0_8px_rgba(249,115,22,0.85)]"
        />
      )}
    </div>
  );
}

function MiniSkillCheckRing() {
  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-900/90 shadow-lg ring-1 ring-white/20">
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r="30"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="7"
        />
        {/* Amber good zone */}
        <path
          d="M 40 10 A 30 30 0 0 1 68 50"
          fill="none"
          stroke="rgba(251,191,36,0.65)"
          strokeWidth="7"
        />
        {/* Deep-green perfect zone */}
        <path
          d="M 59 17 A 30 30 0 0 1 69 36"
          fill="none"
          stroke="#15803d"
          strokeWidth="8"
        />
        {/* Light ice-blue charge arc rendered last for high contrast */}
        <path
          d="M 40 10 A 30 30 0 0 1 64 23"
          fill="none"
          stroke="#bae6fd"
          strokeWidth="8"
          strokeLinecap="butt"
        />
      </svg>
      <span className="absolute text-[10px] font-extrabold leading-tight text-white">
        长按
      </span>
    </div>
  );
}

const GAME_INTRO_SPECS: Record<GameId, GameIntroSpec> = {
  umpire: {
    gameName: "我的👀就是📏",
    hardNote: "困难模式：球速更快，且好球带仅在 3-2-1 倒计时展示，开球后隐藏",
    goalText: `答对 ${UMPIRE_GAME_CONFIG.targetCorrect} 球通关 · 最多失误 ${UMPIRE_GAME_CONFIG.maxMistakes} 次`,
    ctaLabel: "开始挑战",
    accentClass: "from-amber-500 to-orange-500",
    steps: [
      {
        label: "观察进垒与挥棒",
        detail: "球入框或打者挥棒落空均判好球。",
        renderVisual: () => <MiniStrikeZone showBaseball />,
      },
      {
        label: "3 秒内点击判决",
        detail: "捕手接球后倒计时内选择好球或坏球。",
        renderVisual: () => (
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 shadow">
                好球
              </span>
              <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                坏球
              </span>
            </div>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" />
            </div>
          </div>
        ),
      },
    ],
  },
  batting: {
    gameName: "重棒甩轰💥",
    hardNote: "困难模式：球速更快、变化球更多",
    goalText: `轰出 ${BATTING_GAME_CONFIG.targetHomeRuns} 支全垒打通关`,
    ctaLabel: "开始挑战",
    accentClass: "from-orange-500 to-rose-500",
    steps: [
      {
        label: "挥棒时机",
        detail: "白色圆影是球在本垒的位置，来球飞近与其重合时为最佳时机。",
        renderVisual: () => (
          <div className="relative flex h-14 w-24 items-center justify-center overflow-hidden rounded-lg border border-sky-300/55 bg-sky-500/10">
            {/* Inner strike-zone crosshairs */}
            <div className="absolute inset-y-0 left-1/3 w-px bg-sky-200/20" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-sky-200/20" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-sky-200/20" />
            {/* Translucent white plate projection shadow & tightly aligned baseball */}
            <div className="relative flex h-6 w-6 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-white/85 ring-2 ring-white/45 shadow-[0_0_12px_rgba(16,185,129,0.55)]"
              />
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="relative h-6 w-6 drop-shadow"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
                <path
                  d="M7.2 5.2 Q10.6 12 7.2 18.8"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M16.8 5.2 Q13.4 12 16.8 18.8"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="absolute bottom-0.5 right-0.5 rounded bg-emerald-500 px-1 py-0.5 text-[9px] font-extrabold leading-none text-white shadow">
              完美时机
            </span>
          </div>
        ),
      },
      {
        label: "瞄准与挥棒",
        detail: "绿圈为球棒甜蜜点；拖拽球棒将甜蜜点对准白影，松手挥棒。",
        renderVisual: () => (
          <div className="relative flex h-14 w-24 items-center justify-center overflow-hidden rounded-lg border border-sky-300/55 bg-sky-500/10">
            {/* Translucent white ball shadow */}
            <span
              aria-hidden="true"
              className="absolute right-3.5 h-5 w-5 rounded-full bg-white/80"
            />
            {/* Semi-transparent wooden bat (matching createAimingBatFromPawn) */}
            <svg
              viewBox="0 0 96 40"
              aria-hidden="true"
              className="relative h-10 w-24"
            >
              <path
                d="M10 18.5 L34 17.5 L76 14.5 Q84 14.5 84 20 Q84 25.5 76 25.5 L34 22.5 L10 21.5 Z"
                fill="#d97706"
                fillOpacity="0.58"
                stroke="#fbbf24"
                strokeOpacity="0.7"
                strokeWidth="1"
              />
              {/* Green sweet-spot torus ring centered on barrel sweet spot */}
              <circle
                cx="70"
                cy="20"
                r="10.5"
                fill="none"
                stroke="#22c55e"
                strokeWidth="2.8"
              />
            </svg>
            <span className="absolute bottom-0.5 left-1 text-[9px] font-bold text-emerald-300">
              拖→松手
            </span>
          </div>
        ),
      },
    ],
  },
  pitching: {
    gameName: "对决时刻⚾️",
    hardNote: "困难模式：球速更快，且好球带仅在 3-2-1 倒计时展示，开球后隐藏",
    goalText: `三振 ${PITCHING_GAME_CONFIG.targetStrikeouts} 名打者通关`,
    tip: "别老往正中间喂球！边角+好坏球混搭，打者更容易挥空～",
    ctaLabel: "去选投手",
    accentClass: "from-sky-500 to-emerald-500",
    steps: [
      {
        label: "点击选点与球种",
        detail: "点击捕手前方定落点，切换直球或变化球。",
        renderVisual: () => (
          <div className="flex items-center gap-2">
            <MiniStrikeZone showTargetDot />
            <div className="flex flex-col gap-1">
              <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-200 ring-1 ring-sky-400/40">
                四缝线
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                曲球
              </span>
            </div>
          </div>
        ),
      },
      {
        label: "长按蓄力绿区松手",
        detail: "浅蓝进度条进入深绿区松手，即可精准进垒。",
        renderVisual: () => <MiniSkillCheckRing />,
      },
    ],
  },
};

export function GameIntroModal({
  gameId,
  difficulty,
  isMidGameHelp = false,
  onStart,
}: GameIntroModalProps) {
  const spec = GAME_INTRO_SPECS[gameId];
  const diffTheme = DIFFICULTY_THEME[difficulty];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-sm">
      <div className="max-h-full w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-slate-900/95 p-5 text-white shadow-2xl sm:p-6">
        {/* Unified Header: Title = 操作介绍, Top-Right = Difficulty Tag */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              操作介绍
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-400">
              {spec.gameName}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${diffTheme.pillClass}`}
          >
            {diffTheme.label}
          </span>
        </div>

        {/* Paired Text + Real-Component Visual Steps */}
        <ol className="mt-4 space-y-2.5">
          {spec.steps.map((step, idx) => (
            <li
              key={step.label}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/65 px-3.5 py-3"
            >
              <div className="min-w-[150px] flex-1">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-amber-300">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-bold text-white sm:text-sm">
                    {step.label}
                  </span>
                </div>
                <p className="mt-1 pl-7 text-[11px] leading-relaxed text-slate-300 sm:text-xs">
                  {step.detail}
                </p>
              </div>
              <div className="shrink-0">{step.renderVisual()}</div>
            </li>
          ))}
        </ol>

        {/* Hard-mode specific note (hidden in easy mode) */}
        {difficulty === "hard" && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200 sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{spec.hardNote}</span>
          </div>
        )}

        {/* Optional Gameplay Tip */}
        {spec.tip && (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-2">
            <span className="inline-flex shrink-0 items-center rounded-md bg-sky-400 px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-slate-950">
              技巧
            </span>
            <span className="text-xs font-semibold leading-snug text-sky-100 sm:text-sm">
              {spec.tip}
            </span>
          </div>
        )}

        {/* Dedicated Goal Row with Distinct Tag + Highlighted Typography */}
        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2">
          <span className="inline-flex shrink-0 items-center rounded-md bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-slate-950">
            目标
          </span>
          <span className="text-xs font-extrabold tracking-wide text-amber-100 sm:text-sm">
            {spec.goalText}
          </span>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={() => {
            gameSfx.unlock();
            onStart();
          }}
          className={`mt-4 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r ${spec.accentClass} py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 active:scale-[0.99]`}
        >
          <span>{isMidGameHelp ? "继续游戏" : spec.ctaLabel}</span>
        </button>
      </div>
    </div>
  );
}
