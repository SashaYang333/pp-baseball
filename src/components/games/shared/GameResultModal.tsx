"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Trophy, XCircle } from "lucide-react";
import { DIFFICULTY_THEME } from "@/config/games";
import { resolveGameBackHref } from "@/lib/games/navigation";
import type { Difficulty, GameId } from "@/lib/games/types";

interface GameResultModalProps {
  gameId: GameId;
  difficulty: Difficulty;
  outcome: "won" | "lost";
  title: string;
  description: ReactNode;
  retryLabel?: string;
  onRetry: () => void;
  onBackToLobby?: () => void;
}

const ACCENT_BY_GAME: Record<GameId, string> = {
  umpire: "from-amber-500 to-orange-500",
  batting: "from-orange-500 to-rose-500",
  pitching: "from-sky-500 to-emerald-500",
};

/**
 * Highlighted difficulty label wrapped in Chinese corner brackets 「」.
 */
export function ResultDifficultyLabel({ difficulty }: { difficulty: Difficulty }) {
  const theme = DIFFICULTY_THEME[difficulty];
  return (
    <span className={`mx-0.5 font-extrabold ${theme.textClass}`}>
      「{theme.label}」
    </span>
  );
}

/**
 * Unified victory/defeat result modal shared across all three mini-games.
 */
export function GameResultModal({
  gameId,
  difficulty,
  outcome,
  title,
  description,
  retryLabel = "再来一局",
  onRetry,
  onBackToLobby,
}: GameResultModalProps) {
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");
  const backHref = resolveGameBackHref(fromParam, gameId, difficulty);
  const isCustomBack = Boolean(
    fromParam && fromParam.startsWith("/") && !fromParam.startsWith("//")
  );
  const isWon = outcome === "won";
  const accentClass = isWon ? ACCENT_BY_GAME[gameId] : "from-rose-500 to-orange-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-sm">
      <div className="max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-slate-900/95 p-6 text-center text-white shadow-2xl">
        <div
          className={`mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl ${
            isWon
              ? "bg-amber-400/15 ring-1 ring-amber-400/35"
              : "bg-rose-500/15 ring-1 ring-rose-400/35"
          }`}
        >
          {isWon ? (
            <Trophy className="h-7 w-7 text-amber-400" />
          ) : (
            <XCircle className="h-7 w-7 text-rose-400" />
          )}
        </div>

        <h2 className="text-2xl font-extrabold tracking-tight text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          {description}
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onRetry}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r ${accentClass} py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 active:scale-[0.99]`}
          >
            <RotateCcw className="h-4 w-4" />
            <span>{retryLabel}</span>
          </button>
          <Link
            href={backHref}
            replace
            onClick={onBackToLobby}
            className="inline-flex flex-1 items-center justify-center rounded-full border border-white/20 bg-white/5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            {isCustomBack ? "返回" : "返回大厅"}
          </Link>
        </div>
      </div>
    </div>
  );
}
