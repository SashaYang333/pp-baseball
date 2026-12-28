"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, Play, Volume2, VolumeX } from "lucide-react";
import { DIFFICULTY_THEME, GAMES_CATALOG, GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import { gameSfx } from "@/lib/games/soundEffects";
import type { Difficulty, GameId } from "@/lib/games/types";
import { GameCanvasSkeleton } from "../shared/GameCanvasSkeleton";

const CameraDebugPanel =
  process.env.NODE_ENV !== "production"
    ? dynamic(
        () => import("../shared/CameraDebugPanel").then((mod) => mod.CameraDebugPanel),
        { ssr: false }
      )
    : null;

const LobbyPreviewCanvas = dynamic(
  () => import("./LobbyPreviewCanvas").then((mod) => mod.LobbyPreviewCanvas),
  { ssr: false }
);

interface GamesLobbyProps {
  initialGameId?: GameId;
  initialDifficulty?: Difficulty;
}

/**
 * PS5-inspired fullscreen game selection lobby.
 * Supports left/right switching and live 3D demo playback for the selected game.
 */
export function GamesLobby({
  initialGameId = "umpire",
  initialDifficulty = "easy",
}: GamesLobbyProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const idx = GAMES_CATALOG.findIndex((g) => g.id === initialGameId);
    return idx >= 0 ? idx : 0;
  });
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [sceneReady, setSceneReady] = useState(false);
  const [muted, setMuted] = useState(() => gameSfx.isMuted());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hasMountedRef = useRef(false);

  const activeGame = GAMES_CATALOG[selectedIndex];

  // Auto-scroll selected game card into the horizontal center on mobile only
  useEffect(() => {
    const isInitial = !hasMountedRef.current;
    if (window.innerWidth >= 640) {
      hasMountedRef.current = true;
      return;
    }

    const scrollToSelected = () => {
      hasMountedRef.current = true;
      const container = scrollContainerRef.current;
      const el = itemRefs.current[selectedIndex];
      if (!container || !el) return;

      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const targetLeft =
        container.scrollLeft + (eRect.left - cRect.left) - (cRect.width - eRect.width) / 2;

      container.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: "smooth",
      });
    };

    if (isInitial) {
      let cancelled = false;
      requestAnimationFrame(() => {
        if (cancelled) return;
        requestAnimationFrame(() => {
          if (!cancelled) scrollToSelected();
        });
      });
      return () => {
        cancelled = true;
      };
    }

    scrollToSelected();
  }, [selectedIndex]);

  const selectIndex = (idx: number) => {
    const normalized = (idx + GAMES_CATALOG.length) % GAMES_CATALOG.length;
    if (normalized !== selectedIndex) {
      gameSfx.playUiTick();
      setSelectedIndex(normalized);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    gameSfx.setMuted(next);
  };

  return (
    <div
      className={`${GAME_VIEWPORT_BOUNDS_CLASS} flex flex-col bg-transparent text-slate-900 select-none`}
    >
      {/* Live 3D Stadium Background */}
      <LobbyPreviewCanvas
        activeGame={activeGame.id}
        demoActive
        onReady={() => setSceneReady(true)}
      />
      <GameCanvasSkeleton visible={!sceneReady} />

      {/* Camera Debug Panel (only active when ?debug=1 outside production) */}
      {process.env.NODE_ENV !== "production" &&
        searchParams.get("debug") === "1" &&
        CameraDebugPanel && <CameraDebugPanel />}

      {/* Transparent black scrim for crisp contrast over sunny 3D stadium */}
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${activeGame.bgGradient} transition-colors duration-700`}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/60 via-black/25 to-transparent" />

      {/* Top Bar */}
      <header className="relative z-20 flex shrink-0 items-center justify-between pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-4 pl-[max(1rem,env(safe-area-inset-left))] sm:px-8 sm:py-6">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              router.back();
            } else {
              router.push("/");
            }
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-slate-900/50 px-4 py-2 text-xs font-semibold text-white/95 backdrop-blur-md transition hover:bg-slate-900/70 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleMute}
            className="rounded-full border border-white/20 bg-slate-900/50 p-2.5 text-white/95 backdrop-blur-md transition hover:bg-slate-900/70"
            title={muted ? "开启音效" : "静音"}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main PS5 Layout */}
      <main className="relative z-20 flex min-h-0 flex-1 flex-col justify-between pt-2 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-10 sm:pb-10">
        {/* Top PS5 Horizontal Game Selector (Only Title + Subtitle) */}
        <div className="flex items-center gap-3 pb-2 pt-1 sm:justify-start">
          <button
            type="button"
            onClick={() => selectIndex(selectedIndex - 1)}
            aria-label="上一个游戏"
            className="hidden h-12 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-slate-900/45 text-white/85 backdrop-blur-md transition hover:bg-slate-900/65 sm:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            ref={scrollContainerRef}
            className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:w-auto sm:overflow-visible"
          >
            <div className="flex w-max items-center gap-3 px-4 py-1 sm:gap-4 sm:px-0">
              {GAMES_CATALOG.map((game, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={game.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => selectIndex(idx)}
                    className={`group relative flex shrink-0 flex-col justify-center overflow-hidden rounded-2xl border text-left transition-all duration-300 ${
                      isSelected
                        ? "h-22 w-52 border-amber-400/90 bg-slate-900/65 px-4 py-3 shadow-[0_8px_24px_rgba(245,158,11,0.28)] ring-2 ring-amber-400/40 sm:h-24 sm:w-60"
                        : "h-18 w-44 border-white/20 bg-slate-900/40 px-3.5 py-2.5 opacity-75 hover:bg-slate-900/55 hover:opacity-100 sm:h-20 sm:w-52"
                    } backdrop-blur-md`}
                  >
                    <div className="truncate text-sm font-bold text-white sm:text-base">
                      {game.title}
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-200/85">
                      {game.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectIndex(selectedIndex + 1)}
            aria-label="下一个游戏"
            className="hidden h-12 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-slate-900/45 text-white/85 backdrop-blur-md transition hover:bg-slate-900/65 sm:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Bottom-Left Hero Details + Start CTA */}
        <section className="max-w-xl space-y-4 sm:space-y-5">
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)] sm:text-5xl">
              {activeGame.title}
            </h1>
            <p className="text-base font-bold text-amber-300 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] sm:text-lg">
              {activeGame.tagline}
            </p>
          </div>

          <p className="text-sm font-medium leading-relaxed text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] sm:text-base">
            {activeGame.description}
          </p>

          {/* Difficulty & Play Action */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={`${activeGame.href}?difficulty=${difficulty}`}
              onClick={() =>
                trackUmamiEvent("game_lobby_click", {
                  gameId: activeGame.id,
                  difficulty,
                })
              }
              className="inline-flex items-center gap-2.5 rounded-full border border-amber-300/35 bg-gradient-to-r from-amber-500 to-orange-600 px-7 py-3.5 text-sm font-bold text-white shadow-[0_6px_20px_rgba(245,158,11,0.28)] transition hover:scale-[1.02] hover:from-amber-400 hover:to-orange-500 active:scale-[0.98] sm:text-base"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>开始游戏</span>
            </Link>

            <div className="relative grid grid-cols-2 rounded-full border border-white/20 bg-slate-900/55 p-1 backdrop-blur-md">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full shadow-sm transition-all duration-300 ease-out ${
                  difficulty === "easy"
                    ? `translate-x-0 ${DIFFICULTY_THEME.easy.solidBg}`
                    : `translate-x-full ${DIFFICULTY_THEME.hard.solidBg}`
                }`}
              />
              <button
                type="button"
                onClick={() => setDifficulty("easy")}
                className={`relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                  difficulty === "easy" ? "text-white" : "text-slate-200"
                }`}
              >
                简单模式
              </button>
              <button
                type="button"
                onClick={() => setDifficulty("hard")}
                className={`relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                  difficulty === "hard" ? "text-white" : "text-slate-200"
                }`}
              >
                困难模式
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
