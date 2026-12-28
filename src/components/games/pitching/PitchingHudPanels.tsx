"use client";

import {
  PITCHER_ARCHETYPE_LIST,
  PITCHING_GAME_CONFIG,
  PITCH_PHYSICS_CONFIG,
} from "@/config/games";
import type { BatterFeedbackTone } from "@/lib/games/aiBatter";
import type { PitcherProfile, PitchTypeId } from "@/lib/games/types";
import type { PitchingPhase } from "./PitchingCanvas";

export type PitcherArchetype = (typeof PITCHER_ARCHETYPE_LIST)[number];

export const RAINBOW_GRADIENT =
  "linear-gradient(90deg, #ff5e5e 0%, #ffa940 18%, #fde047 36%, #4ade80 54%, #38bdf8 72%, #818cf8 86%, #e879f9 100%)";

export function getPitcherVisualTheme(p: PitcherArchetype) {
  const isRainbow = p.id === "breaking";
  const statBars =
    p.id === "power"
      ? { speedPct: 96, breakPct: 36 }
      : isRainbow
        ? { speedPct: 40, breakPct: 96 }
        : { speedPct: 76, breakPct: 76 };
  const hoverGlowBg =
    p.id === "power"
      ? "radial-gradient(circle at 50% 25%, rgba(255,59,48,0.22), rgba(255,59,48,0.05) 55%, transparent 80%)"
      : isRainbow
        ? "radial-gradient(circle at 25% 20%, rgba(244,114,182,0.18), transparent 55%), radial-gradient(circle at 80% 75%, rgba(56,189,248,0.2), transparent 60%)"
        : "radial-gradient(circle at 50% 25%, rgba(255,215,0,0.2), rgba(255,215,0,0.05) 55%, transparent 80%)";
  const selectedBorder =
    p.id === "power"
      ? "border-red-400/80 bg-slate-800/90 shadow-[0_0_24px_rgba(255,59,48,0.24)]"
      : isRainbow
        ? "border-sky-400/80 bg-slate-800/90 shadow-[0_0_24px_rgba(56,189,248,0.24)]"
        : "border-amber-300/80 bg-slate-800/90 shadow-[0_0_24px_rgba(255,215,0,0.22)]";
  return { isRainbow, statBars, hoverGlowBg, selectedBorder };
}

interface PitcherCardDetailsProps {
  pitcher: PitcherArchetype;
  isSelected: boolean;
  variant: "mobile" | "desktop";
}

export function PitcherCardDetails({
  pitcher,
  isSelected,
  variant,
}: PitcherCardDetailsProps) {
  const { isRainbow, statBars } = getPitcherVisualTheme(pitcher);
  const isMobile = variant === "mobile";

  return (
    <>
      <div className={isMobile ? "" : "relative z-10 w-full"}>
        <div className="flex items-center justify-between gap-2">
          <div
            className={`flex items-center gap-1.5 font-extrabold leading-none tracking-wide ${
              isMobile ? "text-base" : "text-lg"
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex items-center justify-center text-[1.08em] leading-none ${
                isMobile ? "-translate-y-[2px]" : "-translate-y-[3px]"
              }`}
            >
              {pitcher.emoji}
            </span>
            <span
              className="inline-block leading-none"
              style={
                isRainbow
                  ? {
                      backgroundImage: RAINBOW_GRADIENT,
                      WebkitBackgroundClip: "text",
                      backgroundClip: "text",
                      color: "transparent",
                    }
                  : { color: pitcher.accentColor }
              }
            >
              {pitcher.name}
            </span>
          </div>
          {isSelected && (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
              已选择
            </span>
          )}
        </div>
        <p
          className={`truncate text-xs text-slate-300 ${isMobile ? "mt-2" : "mt-2.5"}`}
          title={pitcher.description}
        >
          {pitcher.description}
        </p>
      </div>

      <div
        className={`space-y-2 border-t border-white/10 ${
          isMobile ? "mt-3 pt-2.5" : "relative z-10 mt-3 w-full pt-3"
        }`}
      >
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-7 shrink-0 font-medium text-slate-400">球速</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
            <div
              className={
                isMobile
                  ? "h-full w-full origin-left rounded-full transition-transform duration-200 ease-out will-change-transform"
                  : "h-full rounded-full transition-all"
              }
              style={{
                ...(isMobile
                  ? { transform: `scaleX(${statBars.speedPct / 100})` }
                  : { width: `${statBars.speedPct}%` }),
                background: isRainbow ? RAINBOW_GRADIENT : pitcher.accentColor,
              }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-7 shrink-0 font-medium text-slate-400">变化</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
            <div
              className={
                isMobile
                  ? "h-full w-full origin-left rounded-full transition-transform duration-200 ease-out will-change-transform"
                  : "h-full rounded-full transition-all"
              }
              style={{
                ...(isMobile
                  ? { transform: `scaleX(${statBars.breakPct / 100})` }
                  : { width: `${statBars.breakPct}%` }),
                background: isRainbow ? RAINBOW_GRADIENT : pitcher.accentColor,
              }}
            />
          </div>
        </div>
      </div>

      <div
        className={`flex flex-wrap gap-1.5 border-t border-white/10 ${
          isMobile ? "mt-3 pt-2.5" : "relative z-10 mt-3.5 w-full pt-3"
        }`}
      >
        {pitcher.pitches.map((pid) => {
          const spec = PITCH_PHYSICS_CONFIG[pid];
          return (
            <span
              key={pid}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/65 px-2 py-1 text-[11px] font-medium text-slate-200"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: spec.color }}
              />
              {spec.name}
            </span>
          );
        })}
      </div>
    </>
  );
}

interface PitchingTopHudProps {
  balls: number;
  strikes: number;
  strikeouts: number;
  pitcherEmoji: string;
  phase: PitchingPhase;
  feedbackBanner: { text: string; tone: BatterFeedbackTone } | null;
  onSwitchPitcher: () => void;
}

export function PitchingTopHud({
  balls,
  strikes,
  strikeouts,
  pitcherEmoji,
  phase,
  feedbackBanner,
  onSwitchPitcher,
}: PitchingTopHudProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex flex-col items-center gap-3.5 px-4 sm:top-8 sm:gap-4">
      <div className="pointer-events-auto flex items-center gap-3 whitespace-nowrap rounded-full border border-white/20 bg-slate-900/75 px-4 py-2 text-sm text-white shadow-lg backdrop-blur-md sm:gap-4 sm:px-5 sm:py-2.5 sm:text-base">
        <span className="font-mono font-semibold">
          坏{" "}
          <strong className="text-base font-extrabold tabular-nums text-emerald-400 sm:text-xl">
            {balls}
          </strong>
          <span className="mx-1.5 text-white/40">-</span>好{" "}
          <strong className="text-base font-extrabold tabular-nums text-amber-400 sm:text-xl">
            {strikes}
          </strong>
        </span>
        <div className="h-5 w-px bg-white/25 sm:h-6" />
        <span className="font-bold text-red-400">
          三振{" "}
          <strong className="text-base font-extrabold tabular-nums text-white sm:text-xl">
            {strikeouts} / {PITCHING_GAME_CONFIG.targetStrikeouts}
          </strong>
        </span>
        <div className="h-5 w-px bg-white/25 sm:h-6" />
        <button
          type="button"
          disabled={phase !== "aiming"}
          onClick={onSwitchPitcher}
          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
        >
          <span aria-hidden="true">{pitcherEmoji}</span>
          <span>换投</span>
        </button>
      </div>

      {feedbackBanner && phase === "batter-result" && (
        <div
          className={`rounded-full px-6 py-2.5 text-center text-base font-extrabold tracking-wide shadow-lg backdrop-blur-md transition-all duration-200 sm:px-7 sm:py-3 sm:text-lg ${
            feedbackBanner.tone === "good"
              ? "border border-emerald-300/60 bg-emerald-500/90 text-white"
              : feedbackBanner.tone === "bad"
                ? "border border-rose-300/60 bg-rose-500/90 text-white"
                : feedbackBanner.tone === "warn"
                  ? "border border-amber-300/75 bg-amber-400/95 text-slate-950"
                  : "border border-white/20 bg-slate-900/80 text-white"
          }`}
        >
          {feedbackBanner.text}
        </div>
      )}
    </div>
  );
}

interface PitchSelectorPanelProps {
  pitcher: PitcherProfile;
  selectedPitch: PitchTypeId;
  disabled: boolean;
  onSelectPitch: (pitch: PitchTypeId) => void;
}

export function PitchSelectorPanel({
  pitcher,
  selectedPitch,
  disabled,
  onSelectPitch,
}: PitchSelectorPanelProps) {
  return (
    <div
      className={`pointer-events-auto grid w-fit min-w-0 grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-slate-900/80 p-2 backdrop-blur-md ${
        pitcher.pitches.length === 6 ? "sm:grid-cols-3" : "sm:grid-cols-4"
      }`}
    >
      {pitcher.pitches.map((pid) => {
        const spec = PITCH_PHYSICS_CONFIG[pid];
        const actualSpeedKmh = Math.round(spec.speedKmh * pitcher.speedMultiplier);
        const active = selectedPitch === pid;
        return (
          <button
            key={pid}
            type="button"
            disabled={disabled}
            onClick={() => onSelectPitch(pid)}
            style={
              active
                ? {
                    borderColor: spec.color,
                    boxShadow: `0 0 12px ${spec.color}44`,
                  }
                : undefined
            }
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition disabled:cursor-not-allowed ${
              active
                ? "bg-white text-slate-950 shadow"
                : "border-white/10 bg-slate-800/85 text-slate-200 hover:bg-slate-700"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: spec.color }}
            />
            <span className="flex flex-col items-start leading-tight">
              <span>{spec.name}</span>
              <span
                className={`mt-0.5 font-mono text-[10px] font-medium ${
                  active ? "text-slate-600" : "text-slate-400"
                }`}
              >
                {actualSpeedKmh} km/h
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
