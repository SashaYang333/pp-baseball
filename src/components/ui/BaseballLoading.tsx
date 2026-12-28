"use client";

import { useId, useState } from "react";

export interface BaseballLoadingProps {
  /** Controls visibility with a smooth opacity fade-out when set to false */
  visible?: boolean;
  /** Loading text before the animated 1-2-3 dots */
  label?: string;
  /** Covers parent container (`absolute inset-0`) when true; inline block when false */
  fill?: boolean;
  /** Optional background/layout classes (defaults to pure black 30% opacity) */
  className?: string;
  /** Optional text color classes */
  textClassName?: string;
}

/**
 * Generates mathematically centered, tangent-aligned V-stitches along the baseball seam curve.
 */
function buildCurvedStitches(isLeft: boolean): string[] {
  const p0 = [12, 8];
  const p1 = [22, 20];
  const p2 = [22, 44];
  const p3 = [12, 56];
  const paths: string[] = [];
  const count = 9;

  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const mt = 1 - t;
    const rawX =
      mt ** 3 * p0[0] +
      3 * mt ** 2 * t * p1[0] +
      3 * mt * t ** 2 * p2[0] +
      t ** 3 * p3[0];
    const py =
      mt ** 3 * p0[1] +
      3 * mt ** 2 * t * p1[1] +
      3 * mt * t ** 2 * p2[1] +
      t ** 3 * p3[1];

    const rawDx =
      3 * mt ** 2 * (p1[0] - p0[0]) +
      6 * mt * t * (p2[0] - p1[0]) +
      3 * t ** 2 * (p3[0] - p2[0]);
    const dy =
      3 * mt ** 2 * (p1[1] - p0[1]) +
      6 * mt * t * (p2[1] - p1[1]) +
      3 * t ** 2 * (p3[1] - p2[1]);

    const len = Math.hypot(rawDx, dy) || 1;
    const tx = (isLeft ? rawDx : -rawDx) / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const px = isLeft ? rawX : 64 - rawX;
    const tipX = px + tx * 0.7;
    const tipY = py + ty * 0.7;
    const a1x = px - tx * 2.1 - nx * 2.1;
    const a1y = py - ty * 2.1 - ny * 2.1;
    const a2x = px - tx * 2.1 + nx * 2.1;
    const a2y = py - ty * 2.1 + ny * 2.1;

    paths.push(
      `M ${a1x.toFixed(2)} ${a1y.toFixed(2)} L ${tipX.toFixed(2)} ${tipY.toFixed(2)} L ${a2x.toFixed(2)} ${a2y.toFixed(2)}`
    );
  }
  return paths;
}

const LEFT_STITCHES = buildCurvedStitches(true);
const RIGHT_STITCHES = buildCurvedStitches(false);

/**
 * Project-wide reusable baseball loading indicator.
 * Features a realistic 3D-shaded spinning baseball SVG, sequential 1-2-3 dots,
 * and a pure black 30% opacity backdrop (`bg-black/30`).
 * Fade-out uses a CSS keyframe animation (not a transition), so it always plays from
 * opacity 1 -> 0 even when the scene becomes ready on the very first frame.
 */
export function BaseballLoading({
  visible = true,
  label = "加载中",
  fill = true,
  className = "bg-black/30",
  textClassName = "text-white/90",
}: BaseballLoadingProps) {
  const [fadedOut, setFadedOut] = useState(false);
  const [prevVisible, setPrevVisible] = useState(visible);
  const gradId = useId();
  const clipId = useId();

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setFadedOut(false);
    }
  }

  if (!visible && fadedOut) return null;

  const hasZClass = /\bz-/.test(className);

  return (
    <div
      role="status"
      aria-label={label}
      aria-hidden={!visible}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && !visible) {
          setFadedOut(true);
        }
      }}
      style={visible ? undefined : { animation: "game-fade-out 0.45s ease-out forwards" }}
      className={`pointer-events-none flex items-center justify-center ${
        fill ? (hasZClass ? "absolute inset-0" : "absolute inset-0 z-0") : "py-8"
      } ${className}`}
    >
      <div className="flex flex-col items-center gap-3">
        {/* Realistic 3D-shaded spinning baseball */}
        <div
          className="h-14 w-14 will-change-transform animate-spin"
          style={{ animationDuration: "1.5s" }}
        >
          <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#F7F3E9" />
                <stop offset="85%" stopColor="#E6DDCA" />
                <stop offset="100%" stopColor="#C9BEA6" />
              </radialGradient>
              <clipPath id={clipId}>
                <circle cx="32" cy="32" r="28" />
              </clipPath>
            </defs>

            {/* Leather sphere body */}
            <circle
              cx="32"
              cy="32"
              r="28"
              fill={`url(#${gradId})`}
              stroke="#B5AA92"
              strokeWidth="0.9"
            />

            <g clipPath={`url(#${clipId})`}>
              {/* Subtle debossed seam grooves */}
              <path
                d="M 12 8 C 22 20, 22 44, 12 56"
                fill="none"
                stroke="#C9BFA9"
                strokeWidth="3.0"
                strokeLinecap="round"
              />
              <path
                d="M 52 8 C 42 20, 42 44, 52 56"
                fill="none"
                stroke="#C9BFA9"
                strokeWidth="3.0"
                strokeLinecap="round"
              />

              {/* Red center seam threads */}
              <path
                d="M 12 8 C 22 20, 22 44, 12 56"
                fill="none"
                stroke="#C81E1E"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <path
                d="M 52 8 C 42 20, 42 44, 52 56"
                fill="none"
                stroke="#C81E1E"
                strokeWidth="1.25"
                strokeLinecap="round"
              />

              {/* Mathematically aligned V-shaped crimson stitches */}
              {LEFT_STITCHES.map((d, idx) => (
                <path
                  key={`l-${idx}`}
                  d={d}
                  fill="none"
                  stroke="#C81E1E"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {RIGHT_STITCHES.map((d, idx) => (
                <path
                  key={`r-${idx}`}
                  d={d}
                  fill="none"
                  stroke="#C81E1E"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </g>
          </svg>
        </div>

        <div className={`text-sm font-semibold tracking-wide ${textClassName}`}>
          <span>{label}</span>
          <span className="inline-block w-4 text-left" aria-hidden="true">
            <span style={{ animation: "game-dot-1 1.2s steps(1, end) infinite" }}>.</span>
            <span style={{ animation: "game-dot-2 1.2s steps(1, end) infinite" }}>.</span>
            <span style={{ animation: "game-dot-3 1.2s steps(1, end) infinite" }}>.</span>
          </span>
        </div>
      </div>
    </div>
  );
}
