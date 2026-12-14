"use client";

import { useMemo, useRef } from "react";
import { SLIDE_CHOREOGRAPHY } from "./slideChoreography";
import { computeFloatingBadges } from "./canvas/frameUpdates";
import {
  UMPIRE_BUBBLE_BASE,
  UMPIRE_TAIL_BASE,
  type CameraPoseSnapshot,
  type Rules3DCanvasProps,
} from "./canvas/types";
import { useRules3DScene } from "./canvas/useRules3DScene";

export type { CameraPoseSnapshot, Rules3DCanvasProps };

export function Rules3DCanvas({
  slideId,
  replayTrigger,
  celebrateSignal,
  cameraReaderRef,
  onReady,
}: Rules3DCanvasProps) {
  const badgeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const choreography = SLIDE_CHOREOGRAPHY[slideId];

  const badgeItems = useMemo(() => computeFloatingBadges(choreography), [choreography]);

  const { containerRef } = useRules3DScene({
    slideId,
    choreography,
    replayTrigger,
    celebrateSignal,
    cameraReaderRef,
    badgeItems,
    badgeElsRef,
    onReady,
  });

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-50">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {badgeItems.map((item) => (
          <div
            key={`${slideId}-${item.id}`}
            ref={(el) => {
              badgeElsRef.current[item.id] = el;
              if (el && !el.style.transform) {
                el.style.opacity = "0";
              }
            }}
            className={`absolute left-0 top-0 whitespace-nowrap ${
              item.kind === "umpire-out"
                ? `${UMPIRE_BUBBLE_BASE} bg-[#E63946] text-white`
                : item.kind === "umpire-safe"
                  ? `${UMPIRE_BUBBLE_BASE} bg-emerald-400 text-[#1D3557]`
                  : item.kind === "umpire-speech"
                    ? `${UMPIRE_BUBBLE_BASE} bg-amber-400 text-[#1D3557]`
                    : `rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur-md ${
                        item.kind === "base"
                          ? "border border-amber-300/60 bg-amber-50/50 text-amber-950"
                          : item.kind === "runner" || item.kind === "actor-offense"
                            ? "border border-rose-300/70 bg-[#E63946]/90 text-white"
                            : item.kind === "actor-defense"
                              ? "border border-blue-300/70 bg-[#1D4ED8]/90 text-white"
                              : item.kind === "actor-umpire"
                                ? "border border-slate-500/80 bg-slate-900/90 text-white"
                                : "border border-slate-200/80 bg-white/85 text-slate-800"
                      }`
            }`}
          >
            <span data-badge-text>{item.label}</span>
            <span
              data-badge-tail
              aria-hidden="true"
              style={{
                display:
                  item.kind === "umpire-out" ||
                  item.kind === "umpire-safe" ||
                  item.kind === "umpire-speech"
                    ? ""
                    : "none",
              }}
              className={`${UMPIRE_TAIL_BASE} ${
                item.kind === "umpire-out"
                  ? "bg-[#E63946]"
                  : item.kind === "umpire-safe"
                    ? "bg-emerald-400"
                    : "bg-amber-400"
              }`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
