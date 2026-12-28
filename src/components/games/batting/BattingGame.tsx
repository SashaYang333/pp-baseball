"use client";

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Flame } from "lucide-react";
import type { BatterSwingTarget } from "@/components/rules/3d/canvas/poses";
import { BATTING_GAME_CONFIG, STRIKE_ZONE_CONFIG } from "@/config/games";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import { evaluateSwing, type BattingEvaluation } from "@/lib/games/battingJudge";
import { useCameraDebug } from "@/lib/games/cameraDebug";
import { buildPitchTrajectory, randomPitchTarget } from "@/lib/games/pitchPhysics";
import { submitGameRecord } from "@/lib/games/recordsClient";
import { gameSfx } from "@/lib/games/soundEffects";
import type { Difficulty, PitchTrajectory } from "@/lib/games/types";
import { GameCanvasSkeleton } from "../shared/GameCanvasSkeleton";
import { GameIntroModal } from "../shared/GameIntroModal";
import { GameResultModal, ResultDifficultyLabel } from "../shared/GameResultModal";
import { GameShell, type EdgeFlashKind } from "../shared/GameShell";
import { GameStartCountdown } from "../shared/GameStartCountdown";
import { useGameCountdown } from "../shared/useGameCountdown";
import type { BattingPhase } from "./BattingCanvas";

const BattingCanvas = dynamic(
  () => import("./BattingCanvas").then((mod) => mod.BattingCanvas),
  { ssr: false }
);

interface BattingGameProps {
  initialDifficulty?: Difficulty;
}

export function BattingGame({ initialDifficulty = "easy" }: BattingGameProps) {
  const cameraDebug = useCameraDebug();
  const [sceneReady, setSceneReady] = useState(false);
  const [difficulty] = useState<Difficulty>(initialDifficulty);
  const [introMode, setIntroMode] = useState<"initial" | "help" | null>("initial");
  const { countdown, startCountdown, scheduleTimeout, clearTimers } = useGameCountdown();
  const [phase, setPhase] = useState<BattingPhase>("intro");
  const [trajectory, setTrajectory] = useState<PitchTrajectory | null>(null);
  const [isHoldingBat, setIsHoldingBat] = useState(false);
  const [swingTarget, setSwingTarget] = useState<BatterSwingTarget | null>(null);
  const [evaluation, setEvaluation] = useState<BattingEvaluation | null>(null);
  const [umpireGesture, setUmpireGesture] = useState<"idle" | "strike" | "ball">("idle");
  const [edgeFlash, setEdgeFlash] = useState<EdgeFlashKind>(null);
  const [swings, setSwings] = useState(0);
  const [homeRuns, setHomeRuns] = useState(0);
  const [bannerTone, setBannerTone] = useState<"default" | "good" | "warn" | "hr">("default");
  const [bannerText, setBannerText] = useState<string>("");

  const pointerNdcRef = useRef<{ x: number; y: number } | null>(null);
  const tryGrabBatRef = useRef<((nx: number, ny: number) => boolean) | null>(null);
  const batTargetRef = useRef<{ x: number; y: number }>({
    x: STRIKE_ZONE_CONFIG.centerX,
    y: STRIKE_ZONE_CONFIG.centerY,
  });
  const homeRunsRef = useRef(0);
  const swingsRef = useRef(0);
  const roundStartMsRef = useRef(0);
  const timingRef = useRef(-999);
  const interactionLayerRef = useRef<HTMLDivElement>(null);

  const queueNextPitch = useCallback((diff: Difficulty) => {
    const cfg = BATTING_GAME_CONFIG.difficulty[diff];
    const pitchType =
      cfg.allowedPitches[Math.floor(Math.random() * cfg.allowedPitches.length)];
    const wantStrike = Math.random() < cfg.strikeProbability;
    const { x, y } = randomPitchTarget(wantStrike, pitchType);

    const isBreakingPitch = pitchType !== "four-seam";
    const pitchSpeedScale =
      diff === "hard" && isBreakingPitch ? cfg.speedScale * 0.94 : cfg.speedScale;

    const traj = buildPitchTrajectory({
      pitchType,
      targetX: x,
      targetY: y,
      speedMultiplier: pitchSpeedScale,
      breakMultiplier: cfg.breakScale,
    });

    timingRef.current = -999;
    setEvaluation(null);
    setSwingTarget(null);
    setUmpireGesture("idle");
    setEdgeFlash(null);
    setBannerTone("default");
    setBannerText("");
    setTrajectory(traj);
    setPhase("flight");
  }, []);

  const resetGame = useCallback(
    (diff: Difficulty, isRetry = false) => {
      clearTimers();
      homeRunsRef.current = 0;
      swingsRef.current = 0;
      roundStartMsRef.current = performance.now();
      if (isRetry) {
        trackUmamiEvent("game_retry", { gameId: "batting", difficulty: diff });
      }
      trackUmamiEvent("game_start", { gameId: "batting", difficulty: diff });
      setSwings(0);
      setHomeRuns(0);
      setUmpireGesture("idle");
      setSwingTarget(null);
      setEvaluation(null);
      setEdgeFlash(null);
      setBannerTone("default");
      setBannerText("");
      pointerNdcRef.current = null;
      batTargetRef.current = {
        x: STRIKE_ZONE_CONFIG.centerX,
        y: STRIKE_ZONE_CONFIG.centerY,
      };
      setPhase("intro");
      startCountdown({
        onComplete: () => {
          queueNextPitch(diff);
        },
      });
    },
    [clearTimers, queueNextPitch, startCountdown]
  );

  const handleCloseIntro = useCallback(() => {
    const wasInitial = introMode === "initial";
    setIntroMode(null);
    if (wasInitial) {
      resetGame(difficulty);
    }
  }, [difficulty, introMode, resetGame]);

  const updatePointerNdc = useCallback((clientX: number, clientY: number) => {
    const el = interactionLayerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    pointerNdcRef.current = { x: nx, y: ny };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase === "won" || phase === "hit-flight") return;
    const el = interactionLayerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    if (tryGrabBatRef.current && !tryGrabBatRef.current(nx, ny)) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsHoldingBat(true);
    pointerNdcRef.current = { x: nx, y: ny };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isHoldingBat) return;
    updatePointerNdc(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (!isHoldingBat) return;
    setIsHoldingBat(false);
    pointerNdcRef.current = null;

    if (phase !== "flight" || !trajectory) return;

    const currentBat = batTargetRef.current;
    const lockedTarget: BatterSwingTarget = {
      normX: (currentBat.x - STRIKE_ZONE_CONFIG.centerX) / STRIKE_ZONE_CONFIG.halfWidth,
      normY: (currentBat.y - STRIKE_ZONE_CONFIG.centerY) / STRIKE_ZONE_CONFIG.halfHeight,
    };
    setSwingTarget(lockedTarget);

    const evalResult = evaluateSwing({
      batX: currentBat.x,
      batY: currentBat.y,
      ballX: trajectory.targetX,
      ballY: trajectory.targetY,
      timingErrorSec: timingRef.current,
    });

    swingsRef.current += 1;
    setSwings(swingsRef.current);
    setEvaluation(evalResult);

    if (evalResult.outcome === "whiff") {
      gameSfx.playSwingWhoosh();
      setUmpireGesture("strike");
      setEdgeFlash("wrong");
      setBannerTone("default");
      setBannerText(evalResult.label);
    } else if (evalResult.outcome === "homerun") {
      gameSfx.playBatCrack(true);
      setBannerTone("default");
      setBannerText("强力击球！");
    } else {
      gameSfx.playBatCrack(false);
      setBannerTone("default");
      setBannerText(evalResult.label);
    }

    setPhase("hit-flight");
  };

  const handlePitchMissed = useCallback(() => {
    if (phase !== "flight" || !trajectory) return;
    gameSfx.playCatchMitt();
    const isStrike = trajectory.isStrike;
    setUmpireGesture(isStrike ? "strike" : "ball");
    if (isStrike) {
      setBannerTone("warn");
      setBannerText("好球尽量挥棒哦");
    } else {
      gameSfx.playSuccessChime();
      setBannerTone("good");
      setBannerText("好选！");
    }
    scheduleTimeout(() => {
      queueNextPitch(difficulty);
    }, 1750);
  }, [phase, trajectory, difficulty, queueNextPitch, scheduleTimeout]);

  const handleHomeRunCleared = useCallback(() => {
    const nextHr = homeRunsRef.current + 1;
    homeRunsRef.current = nextHr;
    setHomeRuns(nextHr);
    setEdgeFlash("correct");
    setBannerTone("hr");
    setBannerText(
      evaluation?.isNoDoubter
        ? "🔥 特大号全垒打！"
        : `🔥 ${evaluation?.label ?? "飞越围墙 全垒打！"}`
    );
    gameSfx.playSuccessChime();
  }, [evaluation]);

  const handleHitSequenceComplete = useCallback(() => {
    setEdgeFlash(null);
    setBannerTone("default");
    setBannerText("");
    if (homeRunsRef.current >= BATTING_GAME_CONFIG.targetHomeRuns) {
      const durationMs = Math.max(500, Math.round(performance.now() - roundStartMsRef.current));
      gameSfx.playVictoryFanfare();
      trackUmamiEvent("game_finish", {
        gameId: "batting",
        difficulty,
        outcome: "won",
        durationSec: Math.round(durationMs / 1000),
      });
      submitGameRecord({
        gameId: "batting",
        difficulty,
        outcome: "won",
        score: homeRunsRef.current,
        attempts: swingsRef.current,
        durationMs,
      });
      setPhase("won");
    } else {
      setPhase("intro");
      scheduleTimeout(() => {
        queueNextPitch(difficulty);
      }, 900);
    }
  }, [difficulty, queueNextPitch, scheduleTimeout]);

  return (
    <GameShell
      edgeFlash={edgeFlash}
      difficulty={difficulty}
      onOpenHelp={() => setIntroMode((prev) => prev ?? "help")}
      topCenter={
        <div className="flex items-center gap-4 rounded-full border border-white/25 bg-slate-900/60 px-5 py-2.5 text-white shadow-lg backdrop-blur-md sm:gap-5 sm:px-6 sm:py-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {Array.from({ length: BATTING_GAME_CONFIG.targetHomeRuns }).map((_, i) => (
              <Flame
                key={i}
                className={`h-5 w-5 transition sm:h-6 sm:w-6 ${
                  i < homeRuns
                    ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)]"
                    : "fill-white/10 text-white/25"
                }`}
              />
            ))}
            <span className="ml-1 text-base font-extrabold tabular-nums text-white sm:text-xl">
              {homeRuns} / {BATTING_GAME_CONFIG.targetHomeRuns}
            </span>
          </div>
          <div className="h-5 w-px bg-white/25 sm:h-6" />
          <div className="flex items-center gap-1.5 text-sm text-white/80 sm:text-base">
            <span>挥棒</span>
            <strong className="text-base font-extrabold tabular-nums text-white sm:text-xl">
              {swings}
            </strong>
          </div>
        </div>
      }
    >
      <BattingCanvas
        phase={phase}
        trajectory={trajectory}
        pointerNdcRef={pointerNdcRef}
        batTargetRef={batTargetRef}
        tryGrabBatRef={tryGrabBatRef}
        isHoldingBat={isHoldingBat}
        swingTarget={swingTarget}
        evaluation={evaluation}
        umpireGesture={umpireGesture}
        onPitchTimeUpdate={(sec) => {
          timingRef.current = sec;
        }}
        onPitchMissed={handlePitchMissed}
        onHomeRunCleared={handleHomeRunCleared}
        onHitSequenceComplete={handleHitSequenceComplete}
        onReady={() => setSceneReady(true)}
      />
      <GameCanvasSkeleton visible={!sceneReady} />

      <GameStartCountdown count={countdown} />

      {/* Fullscreen Pointer Capture Layer for Hold-to-Aim, Release-to-Swing */}
      <div
        ref={interactionLayerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 z-10 touch-none cursor-crosshair ${
          cameraDebug.enabled && cameraDebug.dragEnabled ? "pointer-events-none" : ""
        }`}
      />

      {/* Top Feedback Banner (positioned lower so it sits cleanly above the strike zone) */}
      {bannerText && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <div
            className={`rounded-full font-extrabold backdrop-blur-md transition-all duration-300 ${
              bannerTone === "hr"
                ? "scale-110 border border-amber-200/80 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-400 px-7 py-3 text-lg text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.6)] sm:text-xl"
                : bannerTone === "warn"
                  ? "border border-amber-300/80 bg-amber-400/95 px-6 py-2.5 text-base text-slate-950 shadow-lg sm:text-lg"
                  : bannerTone === "good"
                    ? "border border-emerald-300/60 bg-emerald-500/90 px-6 py-2.5 text-base text-white shadow-lg sm:text-lg"
                    : "border border-white/25 bg-slate-900/75 px-6 py-2.5 text-base text-white shadow-lg sm:text-lg"
            }`}
          >
            {bannerText}
          </div>
        </div>
      )}

      {/* Home Run Victory Modal */}
      {phase === "won" && (
        <GameResultModal
          gameId="batting"
          difficulty={difficulty}
          outcome="won"
          title="全垒打通关！"
          description={
            <>
              你在
              <ResultDifficultyLabel difficulty={difficulty} />
              下轰出了 {BATTING_GAME_CONFIG.targetHomeRuns} 支全垒打！本次共挥棒 {swings} 次。
            </>
          }
          onRetry={() => resetGame(difficulty, true)}
          onBackToLobby={() => {
            clearTimers();
            setPhase("intro");
          }}
        />
      )}

      {introMode && (
        <GameIntroModal
          gameId="batting"
          difficulty={difficulty}
          isMidGameHelp={introMode === "help"}
          onStart={handleCloseIntro}
        />
      )}
    </GameShell>
  );
}
