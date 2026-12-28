"use client";

import { PITCHER_ARCHETYPE_LIST, PITCHER_ROSTER } from "@/config/games";
import type { PitcherArchetypeId } from "@/lib/games/types";
import {
  getPitcherVisualTheme,
  PitcherCardDetails,
  RAINBOW_GRADIENT,
} from "./PitchingHudPanels";

interface PitcherSelectOverlayProps {
  pendingPitcherId: PitcherArchetypeId;
  isMidGameSwitch: boolean;
  onSelectPitcher: (id: PitcherArchetypeId) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function PitcherSelectOverlay({
  pendingPitcherId,
  isMidGameSwitch,
  onSelectPitcher,
  onConfirm,
  onCancel,
}: PitcherSelectOverlayProps) {
  const activePitcher = PITCHER_ROSTER[pendingPitcherId];
  const activeTheme = getPitcherVisualTheme(activePitcher);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3.5 sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/15 bg-slate-900/95 p-4 shadow-2xl sm:p-7">
        <h2 className="mb-4 text-center text-xl font-extrabold tracking-wide text-white sm:mb-6 sm:text-3xl">
          {isMidGameSwitch ? "更换登板投手" : "请选择你的投手！"}
        </h2>

        {/* Mobile (< sm): Compact 3-tab selector + single active pitcher detail card */}
        <div className="sm:hidden">
          <div className="grid grid-cols-3 gap-2">
            {PITCHER_ARCHETYPE_LIST.map((p) => {
              const isSelected = pendingPitcherId === p.id;
              const theme = getPitcherVisualTheme(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPitcher(p.id)}
                  className={`relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border px-1.5 py-2.5 transition-colors duration-150 ${
                    isSelected
                      ? theme.selectedBorder
                      : "border-white/12 bg-slate-800/55 active:bg-slate-800/80"
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      style={{ backgroundImage: theme.hoverGlowBg }}
                      className="pointer-events-none absolute inset-0"
                    />
                  )}
                  <span aria-hidden="true" className="relative z-10 text-lg leading-none">
                    {p.emoji}
                  </span>
                  <span
                    className="relative z-10 whitespace-nowrap text-xs font-extrabold leading-none"
                    style={
                      theme.isRainbow
                        ? {
                            backgroundImage: RAINBOW_GRADIENT,
                            WebkitBackgroundClip: "text",
                            backgroundClip: "text",
                            color: "transparent",
                          }
                        : { color: p.accentColor }
                    }
                  >
                    {p.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={`relative mt-3 overflow-hidden rounded-2xl border p-4 ${activeTheme.selectedBorder}`}
          >
            <span
              aria-hidden="true"
              style={{ backgroundImage: activeTheme.hoverGlowBg }}
              className="pointer-events-none absolute inset-0"
            />
            <div className="relative z-10">
              <PitcherCardDetails pitcher={activePitcher} isSelected variant="mobile" />
            </div>
          </div>
        </div>

        {/* Desktop (>= sm): 3-column side-by-side full cards */}
        <div className="hidden gap-3.5 sm:grid sm:grid-cols-3">
          {PITCHER_ARCHETYPE_LIST.map((p) => {
            const isSelected = pendingPitcherId === p.id;
            const { isRainbow, hoverGlowBg, selectedBorder } = getPitcherVisualTheme(p);
            const cardShadowClass =
              p.id === "power"
                ? "hover:border-red-400/60 hover:shadow-[0_0_28px_rgba(255,59,48,0.22)]"
                : isRainbow
                  ? "hover:border-sky-400/60 hover:shadow-[0_0_28px_rgba(56,189,248,0.22)]"
                  : "hover:border-amber-300/60 hover:shadow-[0_0_28px_rgba(255,215,0,0.2)]";

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPitcher(p.id)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800/90 ${
                  isSelected ? selectedBorder : "border-white/15 bg-slate-800/65"
                } ${cardShadowClass}`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundImage: hoverGlowBg }}
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                    isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                />
                <PitcherCardDetails pitcher={p} isSelected={isSelected} variant="desktop" />
              </button>
            );
          })}
        </div>

        {/* Confirmation actions */}
        <div className="mt-4 flex items-center justify-center gap-3 sm:mt-6">
          {isMidGameSwitch && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-white/20 bg-slate-800/80 px-6 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              取消
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-emerald-500 px-9 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)] transition hover:scale-[1.02] hover:bg-emerald-400 active:scale-[0.98]"
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}
