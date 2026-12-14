"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Heart, CheckCircle2 } from "lucide-react";
import { ALL_PITCH_TYPE_IDS, UMPIRE_GAME_CONFIG } from "@/config/games";
import { planUmpireBatterSwing, type UmpireBatterSwingPlan } from "@/lib/games/aiBatter";
import { buildPitchTrajectory, randomPitchTarget } from "@/lib/games/pitchPhysics";
import { gameSfx } from "@/lib/games/soundEffects";
import type { Difficulty, PitchTrajectory } from "@/lib/games/types";
import { GameCanvasSkeleton } from "../shared/GameCanvasSkeleton";
import { GameIntroModal } from "../shared/GameIntroModal";
import { GameResultModal, ResultDifficultyLabel } from "../shared/GameResultModal";
import { GameShell, type EdgeFlashKind } from "../shared/GameShell";
import { GameStartCountdown } from "../shared/GameStartCountdown";
import type { UmpirePhase } from "./UmpireCanvas";

const UmpireCanvas = dynamic(
  () => import("./UmpireCanvas").then((mod) => mod.UmpireCanvas),
  { ssr: false }
);

interface UmpireGameProps {
  initialDifficulty?: Difficulty;
}

export function UmpireGame({ initialDifficulty }: UmpireGameProps) {
  const searchParams = useSearchParams();
  const resolvedDifficulty: Difficulty =
    initialDifficulty ?? (searchParams.get("difficulty") === "hard" ? "hard" : "easy");
  const [sceneReady, setSceneReady] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(resolvedDifficulty);
  const [introMode, setIntroMode] = useState<"initial" | "help" | null>("initial");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [phase, setPhase] = useState<UmpirePhase>("intro");
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [trajectory, setTrajectory] = useState<PitchTrajectory | null>(null);
  const [batterSwing, setBatterSwing] = useState<UmpireBatterSwingPlan | null>(null);
  const [zoneOpacity, setZoneOpacity] = useState(1);
  const [umpireGesture, setUmpireGesture] = useState<"idle" | "strike" | "ball">("idle");
  const [edgeFlash, setEdgeFlash] = useState<EdgeFlashKind>(null);
  const [timeLeft, setTimeLeft] = useState<number>(UMPIRE_GAME_CONFIG.decisionTimeoutSec);

  const timersRef = useRef<number[]>([]);
  const fadeRafRef = useRef<number>(0);
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    cancelAnimationFrame(fadeRafRef.current);
  }, []);

  const schedulePitch = useCallback((diff: Difficulty = difficulty) => {
    setUmpireGesture("idle");
    setEdgeFlash(null);
    setTimeLeft(UMPIRE_GAME_CONFIG.decisionTimeoutSec);

    const cfg = UMPIRE_GAME_CONFIG.difficulty[diff];
    const pitchType =
      ALL_PITCH_TYPE_IDS[Math.floor(Math.random() * ALL_PITCH_TYPE_IDS.length)];
    const wantStrike = Math.random() < UMPIRE_GAME_CONFIG.strikeProbability;
    const { x, y } = randomPitchTarget(wantStrike, pitchType);
    const nextTraj = buildPitchTrajectory({
      pitchType,
      targetX: x,
      targetY: y,
      speedMultiplier: cfg.speedScale,
      breakMultiplier: cfg.breakScale,
    });
    const nextSwing = planUmpireBatterSwing(nextTraj);

    setTrajectory(nextTraj);
    setBatterSwing(nextSwing);
    setPhase("flight");
  }, [difficulty]);

  const startRound = useCallback(
    (diff: Difficulty) => {
      clearAllTimers();
      setDifficulty(diff);
      setCorrectCount(0);
      setMistakes(0);
      setEdgeFlash(null);
      setUmpireGesture("idle");
      setZoneOpacity(1);
      setPhase("intro");
      setCountdown(3);

      const t2 = window.setTimeout(() => setCountdown(2), 850);
      const t1 = window.setTimeout(() => setCountdown(1), 1700);
      const tGo = window.setTimeout(() => {
        setCountdown(null);
        if (diff === "hard") {
          const fadeStart = performance.now();
          const fadeDurationMs = 350;
          const stepFade = (now: number) => {
            const p = Math.min(1, (now - fadeStart) / fadeDurationMs);
            setZoneOpacity(1 - p);
            if (p < 1) {
              fadeRafRef.current = requestAnimationFrame(stepFade);
            } else {
              setZoneOpacity(0);
              schedulePitch(diff);
            }
          };
          fadeRafRef.current = requestAnimationFrame(stepFade);
        } else {
          schedulePitch(diff);
        }
      }, 2550);
      timersRef.current.push(t2, t1, tGo);
    },
    [clearAllTimers, schedulePitch]
  );

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  const handleCloseIntro = useCallback(() => {
    const wasInitial = introMode === "initial";
    setIntroMode(null);
    if (wasInitial) {
      startRound(difficulty);
    }
  }, [difficulty, introMode, startRound]);

  const handleBallCaught = useCallback(() => {
    gameSfx.playCatchMitt();
    setPhase((prev) => (prev === "flight" ? "awaiting" : prev));
  }, []);

  const resolveDecision = useCallback(
    (playerCalledStrike: boolean | null) => {
      if (!trajectory) return;
      if (phase !== "awaiting") return;

      // Official baseball rule: pitch in strike zone OR batter full swing-and-miss = Strike
      const actualStrike = trajectory.isStrike || batterSwing?.action === "whiff";
      const isCorrect = playerCalledStrike !== null && playerCalledStrike === actualStrike;

      // Umpire shouts & performs the real Strike/Ball call on every pitch
      setUmpireGesture(actualStrike ? "strike" : "ball");
      // Only flash red edge on wrong/timeout; no green perimeter flash on correct calls
      setEdgeFlash(isCorrect ? null : "wrong");

      if (isCorrect) {
        gameSfx.playSuccessChime();
      } else {
        gameSfx.playErrorBuzz();
      }

      const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
      const nextMistakes = isCorrect ? mistakes : mistakes + 1;
      setCorrectCount(nextCorrect);
      setMistakes(nextMistakes);
      setPhase("feedback");

      const tNext = window.setTimeout(() => {
        setEdgeFlash(null);
        if (nextCorrect >= UMPIRE_GAME_CONFIG.targetCorrect) {
          gameSfx.playVictoryFanfare();
          setPhase("won");
        } else if (nextMistakes >= UMPIRE_GAME_CONFIG.maxMistakes) {
          setPhase("lost");
        } else {
          schedulePitch();
        }
      }, UMPIRE_GAME_CONFIG.feedbackDurationMs);
      timersRef.current.push(tNext);
    },
    [trajectory, batterSwing, phase, correctCount, mistakes, schedulePitch]
  );

  // 3s decision countdown ONLY after ball lands in catcher's mitt
  useEffect(() => {
    if (phase !== "awaiting") return;
    const start = performance.now();
    const limitMs = UMPIRE_GAME_CONFIG.decisionTimeoutSec * 1000;

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const remaining = Math.max(0, (limitMs - elapsed) / 1000);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(interval);
        resolveDecision(null);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [phase, resolveDecision]);

  const livesLeft = UMPIRE_GAME_CONFIG.maxMistakes - mistakes;
  const canCall = phase === "awaiting";

  return (
    <GameShell
      edgeFlash={edgeFlash}
      difficulty={difficulty}
      onOpenHelp={() => setIntroMode((prev) => prev ?? "help")}
      topCenter={
        <div className="flex items-center gap-4 rounded-full border border-white/25 bg-slate-900/60 px-5 py-2.5 text-white shadow-lg backdrop-blur-md sm:gap-5 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2 font-extrabold text-emerald-400">
            <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6" />
            <span className="text-base tabular-nums text-white sm:text-xl">
              {correctCount} / {UMPIRE_GAME_CONFIG.targetCorrect}
            </span>
          </div>
          <div className="h-5 w-px bg-white/25 sm:h-6" />
          <div className="flex items-center gap-1.5 sm:gap-2">
            {Array.from({ length: UMPIRE_GAME_CONFIG.maxMistakes }).map((_, i) => (
              <Heart
                key={i}
                className={`h-5 w-5 transition sm:h-6 sm:w-6 ${
                  i < livesLeft
                    ? "fill-rose-500 text-rose-500 drop-shadow-[0_0_6px_rgba(244,63,94,0.45)]"
                    : "fill-white/10 text-white/25"
                }`}
              />
            ))}
          </div>
        </div>
      }
    >
      <UmpireCanvas
        phase={phase}
        trajectory={trajectory}
        batterSwing={batterSwing}
        zoneOpacity={zoneOpacity}
        umpireGesture={umpireGesture}
        onBallCaught={handleBallCaught}
        onReady={() => setSceneReady(true)}
      />
      <GameCanvasSkeleton visible={!sceneReady} />

      <GameStartCountdown
        count={countdown}
        hint={
          difficulty === "hard"
            ? "困难模式：记住好球带位置，倒计时结束后隐藏"
            : null
        }
      />

      {/* Unified Bottom Countdown + Ball/Strike Choice Cluster */}
      <div className="absolute inset-x-0 bottom-5 z-20 mx-auto flex w-full max-w-md flex-col gap-2.5 px-4 sm:bottom-8">
        {/* Countdown Progress Bar directly paired with choice buttons */}
        <div
          className={`overflow-hidden rounded-full border border-white/25 bg-slate-900/65 p-1 backdrop-blur-md transition-opacity duration-150 ${
            canCall ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`h-2.5 rounded-full transition-all duration-75 ${
              timeLeft <= 1.0 ? "bg-rose-500" : "bg-amber-400"
            }`}
            style={{
              width: `${(timeLeft / UMPIRE_GAME_CONFIG.decisionTimeoutSec) * 100}%`,
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            disabled={!canCall}
            onClick={() => resolveDecision(false)}
            className="flex-1 rounded-2xl border border-emerald-400/40 bg-emerald-500/90 py-4 text-center text-white shadow-lg backdrop-blur-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:py-5"
          >
            <div className="text-lg font-extrabold tracking-wide sm:text-xl">
              坏球
            </div>
          </button>

          <button
            type="button"
            disabled={!canCall}
            onClick={() => resolveDecision(true)}
            className="flex-1 rounded-2xl border border-amber-400/40 bg-amber-500/90 py-4 text-center text-slate-950 shadow-lg backdrop-blur-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:py-5"
          >
            <div className="text-lg font-extrabold tracking-wide sm:text-xl">好球</div>
          </button>
        </div>
      </div>

      {/* Win / Lose Overlay */}
      {(phase === "won" || phase === "lost") && (
        <GameResultModal
          gameId="umpire"
          difficulty={difficulty}
          outcome={phase}
          title={phase === "won" ? "主审认证通关！" : "挑战失败"}
          description={
            phase === "won" ? (
              <>
                你在
                <ResultDifficultyLabel difficulty={difficulty} />
                下精准判对了 {UMPIRE_GAME_CONFIG.targetCorrect} 球！
              </>
            ) : (
              `累计失误达到 ${UMPIRE_GAME_CONFIG.maxMistakes} 次，再试一次吧！`
            )
          }
          onRetry={() => startRound(difficulty)}
          onBackToLobby={() => {
            clearAllTimers();
            setPhase("intro");
          }}
        />
      )}

      {introMode && (
        <GameIntroModal
          gameId="umpire"
          difficulty={difficulty}
          isMidGameHelp={introMode === "help"}
          onStart={handleCloseIntro}
        />
      )}
    </GameShell>
  );
}
