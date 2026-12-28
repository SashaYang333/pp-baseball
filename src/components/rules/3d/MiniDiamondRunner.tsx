"use client";

import { useEffect, useRef, useState } from "react";

export interface DiamondChapterMeta {
  id: string;
  shortTitle: string;
}

interface MiniDiamondRunnerProps {
  /** 0-based current chapter index (0..3 corresponding to 1B, 2B, 3B, Home) */
  chapterIndex: number;
  /** Chapter list (length 4) */
  chapters: DiamondChapterMeta[];
  /** 0-based current slide index */
  slideIndex: number;
  /** Total slides in current chapter */
  totalSlides: number;
  /** Whether current chapter is on its final slide */
  isComplete: boolean;
  /** Callback when user clicks a base to switch chapters */
  onSelectChapter: (chapterIndex: number) => void;
  /** Optional container size class override */
  className?: string;
}

interface Point {
  x: number;
  y: number;
}

// Diamond vertices in a 144x132 viewBox (counter-clockwise: Home -> 1B -> 2B -> 3B -> Home)
const HOME: Point = { x: 72, y: 108 };
const FIRST: Point = { x: 112, y: 68 };
const SECOND: Point = { x: 72, y: 28 };
const THIRD: Point = { x: 32, y: 68 };

const BASES: Point[] = [HOME, FIRST, SECOND, THIRD, HOME];
const BASE_PATH_LENGTH = 4 * Math.hypot(40, 40); // ~226.27

function getDiamondPoint(progress: number): { point: Point; facingRight: boolean } {
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * 4;
  const seg = Math.min(3, Math.floor(scaled));
  const t = scaled - seg;
  const from = BASES[seg];
  const to = BASES[seg + 1];
  return {
    point: {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    },
    facingRight: to.x >= from.x,
  };
}

/** Exact diamond polygon points centered at (cx, cy) with radius r (no CSS/SVG transform conflict) */
function diamondPoints(cx: number, cy: number, r: number): string {
  return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
}

export function MiniDiamondRunner({
  chapterIndex,
  chapters,
  slideIndex,
  totalSlides,
  isComplete,
  onSelectChapter,
  className,
}: MiniDiamondRunnerProps) {
  const safeChapters = Math.max(1, chapters.length);
  const clampedChapter = Math.max(0, Math.min(safeChapters - 1, chapterIndex));
  const chapterProgress =
    totalSlides > 1 ? Math.max(0, Math.min(1, slideIndex / (totalSlides - 1))) : 1;
  const targetProgress = (clampedChapter + chapterProgress) / safeChapters;

  const [displayProgress, setDisplayProgress] = useState(targetProgress);
  const [isRunning, setIsRunning] = useState(false);
  const currentRef = useRef(targetProgress);

  useEffect(() => {
    const start = currentRef.current;
    const end = targetProgress;
    if (Math.abs(end - start) < 0.001) {
      currentRef.current = end;
      setDisplayProgress(end);
      setIsRunning(false);
      return;
    }

    setIsRunning(true);
    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - rawT, 3);
      const next = start + (end - start) * eased;
      currentRef.current = next;
      setDisplayProgress(next);

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = end;
        setDisplayProgress(end);
        setIsRunning(false);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetProgress]);

  const { point: runnerPos, facingRight } = getDiamondPoint(displayProgress);
  const showSafe = isComplete && Math.abs(displayProgress - targetProgress) < 0.015;
  const destinationBase = BASES[Math.min(4, clampedChapter + 1)];
  const dashOffset = BASE_PATH_LENGTH * (1 - displayProgress);

  const runBob = isRunning ? Math.abs(Math.sin(displayProgress * Math.PI * 16)) * -3 : 0;

  // Interactive bases mapped to chapters 0..3:
  // Ch1 -> 1B (FIRST), Ch2 -> 2B (SECOND), Ch3 -> 3B (THIRD), Ch4 -> Home (HOME)
  const interactiveBases = [
    { idx: 0, pt: FIRST, baseNum: "1", threshold: 0.25, isHome: false },
    { idx: 1, pt: SECOND, baseNum: "2", threshold: 0.5, isHome: false },
    { idx: 2, pt: THIRD, baseNum: "3", threshold: 0.75, isHome: false },
    { idx: 3, pt: HOME, baseNum: "4", threshold: 1.0, isHome: true },
  ];

  // Position SAFE! badge clear of the runner
  const safeBadgeY =
    destinationBase.y === SECOND.y ? destinationBase.y + 22 : destinationBase.y - 34;

  return (
    <div
      data-no-drag
      className={`relative flex shrink-0 select-none items-center justify-center rounded-xl border border-slate-200/80 bg-gradient-to-b from-emerald-50/90 to-sky-50/70 ${
        className ?? "h-[126px] w-[126px]"
      }`}
      aria-label="章节跑垒进度图，点击垒包切换章节"
    >
      <svg viewBox="12 8 120 120" className="h-full w-full overflow-visible">
        {/* Infield Grass Diamond */}
        <polygon
          points={`${SECOND.x},${SECOND.y} ${FIRST.x},${FIRST.y} ${HOME.x},${HOME.y} ${THIRD.x},${THIRD.y}`}
          fill="#d1fae5"
          stroke="#cbd5e1"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Completed Basepath Trail */}
        <polygon
          points={`${HOME.x},${HOME.y} ${FIRST.x},${FIRST.y} ${SECOND.x},${SECOND.y} ${THIRD.x},${THIRD.y}`}
          fill="none"
          stroke="#E63946"
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={BASE_PATH_LENGTH}
          strokeDashoffset={dashOffset}
        />

        {/* Interactive Chapter Bases (1-4) */}
        {interactiveBases.map(({ idx, pt, baseNum, threshold, isHome }) => {
          const isActive = clampedChapter === idx;
          const isReached = displayProgress >= threshold - 0.01;
          const chTitle = (chapters[idx]?.shortTitle ?? `第${idx + 1}章`).replace(/^\d+\s+/, "");

          return (
            <g
              key={idx}
              role="button"
              tabIndex={0}
              aria-label={`切换到 ${chTitle}`}
              onClick={() => onSelectChapter(idx)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectChapter(idx);
                }
              }}
              className="group cursor-pointer outline-none"
            >
              <title>{`点击切换：${chTitle}`}</title>

              {/* Generous invisible hit target */}
              <circle cx={pt.x} cy={pt.y} r="15" fill="transparent" />

              {/* Active target ring around the base */}
              {isActive && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="12"
                  fill="none"
                  stroke="#E63946"
                  strokeWidth="1.7"
                  strokeDasharray="3 2"
                />
              )}

              {/* Base shape (exact polygon, centered at pt) */}
              {isHome ? (
                <polygon
                  points={`${pt.x - 7.5},${pt.y - 6.5} ${pt.x + 7.5},${pt.y - 6.5} ${pt.x + 7.5},${pt.y + 0.5} ${pt.x},${pt.y + 8} ${pt.x - 7.5},${pt.y + 0.5}`}
                  fill={isReached ? "#f59e0b" : isActive ? "#fee2e2" : "#ffffff"}
                  stroke={isActive ? "#E63946" : isReached ? "#b45309" : "#1D3557"}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              ) : (
                <polygon
                  points={diamondPoints(pt.x, pt.y, 8.5)}
                  fill={isReached ? "#f59e0b" : isActive ? "#fee2e2" : "#ffffff"}
                  stroke={isActive ? "#E63946" : isReached ? "#b45309" : "#475569"}
                  strokeWidth="1.8"
                />
              )}

              {/* Base number */}
              <text
                x={pt.x}
                y={isHome ? pt.y + 2.6 : pt.y + 3}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill={isReached ? "#78350f" : isActive ? "#991b1b" : "#1D3557"}
                className="pointer-events-none"
              >
                {baseNum}
              </text>
            </g>
          );
        })}

        {/* Red Batter Pawn Runner */}
        <g
          transform={`translate(${runnerPos.x}, ${
            runnerPos.y + runBob - (displayProgress >= 0.5 ? 5.7 : 7.5)
          })`}
          className="pointer-events-none"
        >
          {/* Ground Shadow */}
          <ellipse cx="0" cy="8.5" rx="6.2" ry="2" fill="rgba(29,53,87,0.22)" />

          {/* Floating sphere hands raised high only on SAFE! */}
          {showSafe && (
            <>
              <circle
                cx={-9.5}
                cy={-6.5}
                r="2.1"
                fill="#EDA879"
                stroke="#c27a4d"
                strokeWidth="0.7"
              />
              <circle
                cx={9.5}
                cy={-6.5}
                r="2.1"
                fill="#EDA879"
                stroke="#c27a4d"
                strokeWidth="0.7"
              />
            </>
          )}

          {/* Plump matte pawn torso (#E63946) */}
          <path
            d="M -5.2 7 C -6 4, -5 -2, 0 -2 C 5 -2, 6 4, 5.2 7 C 3.6 8, -3.6 8, -5.2 7 Z"
            fill="#E63946"
            stroke="#991b1b"
            strokeWidth="0.9"
          />

          {/* Floating faceless spherical head (#EDA879) with air gap above torso */}
          <circle
            cx="0"
            cy="-6"
            r="4.4"
            fill="#EDA879"
            stroke="#c27a4d"
            strokeWidth="0.8"
          />

          {/* Red offense double-flap batting helmet (#E63946) with visor & ear hole */}
          <path
            d={
              facingRight
                ? "M -4.7 -6.6 C -4.7 -10.8, 4.7 -10.8, 4.7 -6.6 L 6.8 -6.2 L 3.8 -5.9 L 1.2 -6.0 C 1.2 -3.3, -2.5 -3.1, -4.4 -4.8 Z"
                : "M -4.7 -6.6 C -4.7 -10.8, 4.7 -10.8, 4.7 -6.6 L 4.4 -4.8 C 2.5 -3.1, -1.2 -3.3, -1.2 -6.0 L -3.8 -5.9 L -6.8 -6.2 Z"
            }
            fill="#E63946"
            stroke="#991b1b"
            strokeWidth="0.75"
          />
          <circle
            cx={facingRight ? -1.4 : 1.4}
            cy="-5.0"
            r="0.85"
            fill="#EDA879"
            stroke="#991b1b"
            strokeWidth="0.45"
          />
        </g>

        {/* SAFE! Badge placed clear of the runner */}
        {showSafe && (
          <g
            transform={`translate(${destinationBase.x}, ${safeBadgeY})`}
            className="pointer-events-none"
          >
            <rect
              x="-18"
              y="-7.5"
              width="36"
              height="15"
              rx="7.5"
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x="0"
              y="2.8"
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="900"
              fill="#ffffff"
              letterSpacing="0.4"
            >
              SAFE!
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
