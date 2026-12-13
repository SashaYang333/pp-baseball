"use client";

interface GameStartCountdownProps {
  /** Current countdown number (3, 2, 1) or null when hidden */
  count: number | null;
  /** Optional subtitle hint shown below the countdown number (e.g., hard-mode zone memory tip) */
  hint?: string | null;
}

/**
 * Unified 3-2-1 start countdown overlay displayed across all three mini-games.
 */
export function GameStartCountdown({ count, hint }: GameStartCountdownProps) {
  if (count === null || count <= 0) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/25 px-4 backdrop-blur-[1px]"
      aria-live="polite"
    >
      <div
        key={count}
        className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/35 bg-slate-900/80 shadow-[0_0_40px_rgba(251,191,36,0.35)] backdrop-blur-md animate-in zoom-in-75 duration-200 sm:h-28 sm:w-28"
      >
        <span className="bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-5xl font-black tabular-nums text-transparent drop-shadow sm:text-6xl">
          {count}
        </span>
      </div>

      {hint && (
        <div className="mt-4 rounded-full border border-rose-400/45 bg-slate-950/85 px-4 py-1.5 text-center text-xs font-bold text-rose-300 shadow-lg backdrop-blur-md sm:text-sm">
          {hint}
        </div>
      )}
    </div>
  );
}
