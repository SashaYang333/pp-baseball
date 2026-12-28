"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PitchingPhase } from "./PitchingCanvas";

export interface SkillCheckConfig {
  sweepDurationSec: number;
  zoneCenterDeg: number;
  perfectHalfDeg: number;
  goodHalfDeg: number;
}

export const DEFAULT_SKILL_CHECK: SkillCheckConfig = {
  sweepDurationSec: 1.2,
  zoneCenterDeg: 215,
  perfectHalfDeg: 16,
  goodHalfDeg: 40,
};

export function createSkillCheckConfig(): SkillCheckConfig {
  return {
    sweepDurationSec: 0.95 + Math.random() * 0.5,
    zoneCenterDeg: 145 + Math.random() * 145,
    perfectHalfDeg: 16,
    goodHalfDeg: 40,
  };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export interface PitchReleasePrecision {
  precisionScore: number;
  scatter: number;
  isMiss: boolean;
}

export function computeActualPitchLocation(
  aim: { x: number; y: number },
  { scatter, isMiss }: PitchReleasePrecision,
  zoneCenter: { x: number; y: number }
) {
  if (!isMiss) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * scatter;
    return { x: aim.x + Math.cos(angle) * dist, y: aim.y + Math.sin(angle) * dist };
  }
  if (Math.random() < 0.5) {
    return {
      x: zoneCenter.x + (Math.random() - 0.5) * 0.12,
      y: zoneCenter.y + (Math.random() - 0.5) * 0.1,
    };
  }
  const angle = Math.random() * Math.PI * 2;
  const wildDist = 0.36 + Math.random() * 0.18;
  return { x: aim.x + Math.cos(angle) * wildDist, y: aim.y + Math.sin(angle) * wildDist };
}

interface PitchSkillCheckButtonProps {
  phase: PitchingPhase;
  skillCheck: SkillCheckConfig;
  onChargeStart: () => void;
  onRelease: (precision: PitchReleasePrecision) => void;
}

/**
 * DBD-style skill-check hold-and-release pitch button.
 * Drives the sweeping needle & arc directly via SVG DOM refs to avoid 60fps React re-renders,
 * and locks pointer capture so dragging outside the button never drops pointerup.
 */
export function PitchSkillCheckButton({
  phase,
  skillCheck,
  onChargeStart,
  onRelease,
}: PitchSkillCheckButtonProps) {
  const needleDegRef = useRef(0);
  const needleLineRef = useRef<SVGLineElement | null>(null);
  const chargeArcRef = useRef<SVGPathElement | null>(null);
  const chargeButtonRef = useRef<HTMLButtonElement | null>(null);
  const capturedPointerIdRef = useRef<number | null>(null);
  const isChargingRef = useRef(false);
  const chargeStartRef = useRef<number>(0);
  const chargeRafRef = useRef<number>(0);

  const resetNeedleVisual = useCallback(() => {
    needleDegRef.current = 0;
    needleLineRef.current?.setAttribute("transform", "rotate(0 50 50)");
    chargeArcRef.current?.setAttribute("d", "");
  }, []);

  useEffect(() => {
    if (phase !== "charging") {
      cancelAnimationFrame(chargeRafRef.current);
      isChargingRef.current = false;
      capturedPointerIdRef.current = null;
      resetNeedleVisual();
    }
  }, [phase, skillCheck, resetNeedleVisual]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(chargeRafRef.current);
      isChargingRef.current = false;
      capturedPointerIdRef.current = null;
    };
  }, []);

  const releasePitch = useCallback(
    (overrideDeg?: number, e?: React.PointerEvent<HTMLButtonElement>) => {
      const releaseTarget = e?.currentTarget ?? chargeButtonRef.current;
      const releasePointerId = e?.pointerId ?? capturedPointerIdRef.current;
      if (releaseTarget && releasePointerId !== null) {
        try {
          if (releaseTarget.hasPointerCapture?.(releasePointerId)) {
            releaseTarget.releasePointerCapture(releasePointerId);
          }
        } catch {
          // Ignore in synthetic test environments
        }
      }
      capturedPointerIdRef.current = null;

      if (!isChargingRef.current) return;
      isChargingRef.current = false;
      cancelAnimationFrame(chargeRafRef.current);

      const currentDeg = typeof overrideDeg === "number" ? overrideDeg : needleDegRef.current;
      const errorDeg = Math.abs(currentDeg - skillCheck.zoneCenterDeg);
      let precisionScore = 0.25;
      let scatter = 0;
      let isMiss = true;

      if (errorDeg <= skillCheck.perfectHalfDeg) {
        precisionScore = 1.0;
        scatter = 0.02;
        isMiss = false;
      } else if (errorDeg <= skillCheck.goodHalfDeg) {
        precisionScore = 0.68;
        scatter = 0.11;
        isMiss = false;
      }

      onRelease({ precisionScore, scatter, isMiss });
    },
    [
      onRelease,
      skillCheck.goodHalfDeg,
      skillCheck.perfectHalfDeg,
      skillCheck.zoneCenterDeg,
    ]
  );

  const startCharging = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "aiming") return;
    capturedPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore in synthetic test environments
    }
    isChargingRef.current = true;
    onChargeStart();
    resetNeedleVisual();
    chargeStartRef.current = performance.now();

    const step = (now: number) => {
      const elapsedSec = (now - chargeStartRef.current) / 1000;
      const progress = Math.min(1, elapsedSec / skillCheck.sweepDurationSec);
      const nextDeg = progress * 360;
      needleDegRef.current = nextDeg;
      needleLineRef.current?.setAttribute(
        "transform",
        `rotate(${nextDeg.toFixed(2)} 50 50)`
      );
      if (nextDeg > 0.5) {
        chargeArcRef.current?.setAttribute(
          "d",
          describeArcPath(50, 50, 41, 0, Math.min(359.5, nextDeg))
        );
      } else {
        chargeArcRef.current?.setAttribute("d", "");
      }
      if (progress < 1) {
        chargeRafRef.current = requestAnimationFrame(step);
      } else {
        releasePitch(360);
      }
    };
    chargeRafRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="pointer-events-auto relative flex shrink-0 flex-col items-center">
      <button
        ref={chargeButtonRef}
        type="button"
        disabled={phase === "intro"}
        onPointerDown={startCharging}
        onPointerUp={(e) => releasePitch(undefined, e)}
        onPointerCancel={(e) => releasePitch(undefined, e)}
        className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-slate-900/85 text-center shadow-xl backdrop-blur-md active:scale-95 disabled:cursor-not-allowed disabled:active:scale-100 sm:h-28 sm:w-28"
      >
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle
            cx="50"
            cy="50"
            r="41"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="7"
          />
          <path
            d={describeArcPath(
              50,
              50,
              41,
              skillCheck.zoneCenterDeg - skillCheck.goodHalfDeg,
              skillCheck.zoneCenterDeg + skillCheck.goodHalfDeg
            )}
            fill="none"
            stroke="rgba(251,191,36,0.55)"
            strokeWidth="7"
            strokeLinecap="butt"
          />
          <path
            d={describeArcPath(
              50,
              50,
              41,
              skillCheck.zoneCenterDeg - skillCheck.perfectHalfDeg,
              skillCheck.zoneCenterDeg + skillCheck.perfectHalfDeg
            )}
            fill="none"
            stroke="#15803d"
            strokeWidth="8"
            strokeLinecap="butt"
          />
          <g visibility={phase === "charging" ? "visible" : "hidden"}>
            <path
              ref={chargeArcRef}
              d=""
              fill="none"
              stroke="#bae6fd"
              strokeWidth="8"
              strokeLinecap="butt"
            />
            <line
              ref={needleLineRef}
              x1="50"
              y1="14"
              x2="50"
              y2="4"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinecap="round"
              transform="rotate(0 50 50)"
            />
          </g>
        </svg>
        <div className="relative z-10 flex flex-col items-center justify-center text-sm font-extrabold leading-tight tracking-wider text-white sm:text-base">
          <span>长按</span>
          <span>投球</span>
        </div>
      </button>
    </div>
  );
}
