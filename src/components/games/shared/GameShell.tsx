"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, HelpCircle, Volume2, VolumeX } from "lucide-react";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";
import { resolveGameBackHref } from "@/lib/games/navigation";
import { gameSfx } from "@/lib/games/soundEffects";
import type { Difficulty } from "@/lib/games/types";

const CameraDebugPanel =
  process.env.NODE_ENV !== "production"
    ? dynamic(
        () => import("./CameraDebugPanel").then((mod) => mod.CameraDebugPanel),
        { ssr: false }
      )
    : null;

export type EdgeFlashKind = "correct" | "wrong" | null;

interface GameShellProps {
  edgeFlash?: EdgeFlashKind;
  difficulty?: Difficulty;
  onOpenHelp?: () => void;
  topCenter?: ReactNode;
  children: ReactNode;
}

/**
 * Fullscreen immersive shell shared by all 3 mini-games.
 * Provides back-to-lobby navigation, sound mute toggle, optional help trigger, and screen-edge feedback glow.
 */
export function GameShell({
  edgeFlash = null,
  difficulty,
  onOpenHelp,
  topCenter,
  children,
}: GameShellProps) {
  const [muted, setMuted] = useState(() => gameSfx.isMuted());
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const gameSegment = pathname?.split("/").filter(Boolean)[1];
  const backHref = resolveGameBackHref(
    searchParams.get("from"),
    gameSegment,
    difficulty
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    gameSfx.setMuted(next);
  };

  return (
    <div
      className={`${GAME_VIEWPORT_BOUNDS_CLASS} bg-sky-100 text-slate-900 select-none`}
    >
      {/* Main 3D + HUD content */}
      {children}

      {/* Camera Debug Panel (only active when ?debug=1 outside production) */}
      {process.env.NODE_ENV !== "production" &&
        searchParams.get("debug") === "1" &&
        CameraDebugPanel && <CameraDebugPanel />}

      {/* Screen-edge feedback glow */}
      {edgeFlash && (
        <div
          className={`pointer-events-none absolute inset-0 z-30 transition-opacity duration-200 ${
            edgeFlash === "correct"
              ? "shadow-[inset_0_0_56px_14px_rgba(34,197,94,0.75)] ring-4 ring-inset ring-emerald-400/80"
              : "shadow-[inset_0_0_56px_14px_rgba(239,68,68,0.8)] ring-4 ring-inset ring-rose-500/85"
          }`}
        />
      )}

      {/* Top HUD Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3 pl-[max(0.75rem,env(safe-area-inset-left))] sm:px-5">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href={backHref}
            replace
            title="返回"
            aria-label="返回"
            className="inline-flex items-center justify-center rounded-full border border-white/20 bg-slate-900/55 p-2 text-white/90 backdrop-blur-md transition hover:bg-slate-900/75"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>

        {topCenter && <div className="pointer-events-auto">{topCenter}</div>}

        <div className="pointer-events-auto flex items-center gap-2">
          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              title="玩法说明"
              aria-label="玩法说明"
              className="rounded-full border border-white/20 bg-slate-900/55 p-2 text-white/90 backdrop-blur-md transition hover:bg-slate-900/75"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? "开启音效" : "静音"}
            className="rounded-full border border-white/20 bg-slate-900/55 p-2 text-white/90 backdrop-blur-md transition hover:bg-slate-900/75"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>
    </div>
  );
}
