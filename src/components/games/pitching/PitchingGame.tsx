"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  PITCHER_ARCHETYPE_LIST,
  PITCHER_ROSTER,
  PITCHING_GAME_CONFIG,
  PITCH_PHYSICS_CONFIG,
  STRIKE_ZONE_CONFIG,
} from "@/config/games";
import {
  evaluateAiBatterDecision,
  type BatterFeedbackTone,
} from "@/lib/games/aiBatter";
import { buildPitchTrajectory } from "@/lib/games/pitchPhysics";
import { gameSfx } from "@/lib/games/soundEffects";
import type {
  Difficulty,
  PitcherArchetypeId,
  PitchingBatterDecision,
  PitchTrajectory,
  PitchTypeId,
} from "@/lib/games/types";
import type { UmpireCallGesture } from "@/components/shared/3d/umpirePose";
import { GameCanvasSkeleton } from "../shared/GameCanvasSkeleton";
import { GameIntroModal } from "../shared/GameIntroModal";
import { GameResultModal, ResultDifficultyLabel } from "../shared/GameResultModal";
import { GameShell, type EdgeFlashKind } from "../shared/GameShell";
import { GameStartCountdown } from "../shared/GameStartCountdown";
import type { PitchingPhase } from "./PitchingCanvas";

const PitchingCanvas = dynamic(
  () => import("./PitchingCanvas").then((mod) => mod.PitchingCanvas),
  { ssr: false }
);

interface PitchingGameProps {
  initialDifficulty?: Difficulty;
}

interface SkillCheckConfig {
  sweepDurationSec: number;
  zoneCenterDeg: number;
  perfectHalfDeg: number;
  goodHalfDeg: number;
}

const DEFAULT_SKILL_CHECK: SkillCheckConfig = {
  sweepDurationSec: 1.2,
  zoneCenterDeg: 215,
  perfectHalfDeg: 16,
  goodHalfDeg: 40,
};

function createSkillCheckConfig(): SkillCheckConfig {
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

export function PitchingGame({ initialDifficulty }: PitchingGameProps) {
  const searchParams = useSearchParams();
  const resolvedDifficulty: Difficulty =
    initialDifficulty ?? (searchParams.get("difficulty") === "hard" ? "hard" : "easy");
  const [sceneReady, setSceneReady] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(resolvedDifficulty);
  const [pitcherId, setPitcherId] = useState<PitcherArchetypeId>("power");
  const [pendingPitcherId, setPendingPitcherId] = useState<PitcherArchetypeId>("power");
  const [isMidGameSwitch, setIsMidGameSwitch] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [introMode, setIntroMode] = useState<"initial" | "help" | null>("initial");
  const [phase, setPhase] = useState<PitchingPhase>("intro");
  const [selectedPitch, setSelectedPitch] = useState<PitchTypeId>("four-seam");
  const [aimTarget, setAimTarget] = useState<{ x: number; y: number }>({
    x: STRIKE_ZONE_CONFIG.centerX,
    y: STRIKE_ZONE_CONFIG.centerY,
  });

  const [balls, setBalls] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [strikeouts, setStrikeouts] = useState(0);

  const [zoneOpacity, setZoneOpacity] = useState(1);
  const [trajectory, setTrajectory] = useState<PitchTrajectory | null>(null);
  const [batterDecision, setBatterDecision] = useState<PitchingBatterDecision | null>(null);
  const [umpireGesture, setUmpireGesture] = useState<UmpireCallGesture>("idle");
  const [edgeFlash, setEdgeFlash] = useState<EdgeFlashKind>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: BatterFeedbackTone;
  } | null>(null);

  // DBD-style skill-check sweep state: needleDeg 0 -> 360
  // Deterministic initial config avoids SSR hydration mismatch; beginGameWithPitcher randomizes it before play
  const [skillCheck, setSkillCheck] = useState<SkillCheckConfig>(DEFAULT_SKILL_CHECK);
  const [needleDeg, setNeedleDeg] = useState(0);
  const needleDegRef = useRef(0);
  const isChargingRef = useRef(false);
  const chargeStartRef = useRef<number>(0);
  const chargeRafRef = useRef<number>(0);
  const fadeRafRef = useRef<number>(0);
  const prevPitchRef = useRef<{
    type: PitchTypeId | null;
    repeat: number;
    x: number | null;
    y: number | null;
    sameSpotCount: number;
  }>({
    type: null,
    repeat: 0,
    x: null,
    y: null,
    sameSpotCount: 0,
  });
  const pendingResultRef = useRef<{
    decision: PitchingBatterDecision;
    isStrikeZone: boolean;
    reasonText: string;
    feedbackTone: BatterFeedbackTone;
    precisionLabel: string;
  } | null>(null);
  const timersRef = useRef<number[]>([]);

  const pitcher = PITCHER_ROSTER[pitcherId];

  const previewTrajectory = useMemo(() => {
    if (phase !== "aiming" && phase !== "charging") return null;
    const pitchBreakMul = pitcher.pitchBreakMultipliers?.[selectedPitch] ?? 1;
    return buildPitchTrajectory({
      pitchType: selectedPitch,
      targetX: aimTarget.x,
      targetY: aimTarget.y,
      speedMultiplier: pitcher.speedMultiplier,
      breakMultiplier: pitcher.breakMultiplier * pitchBreakMul,
    });
  }, [
    aimTarget.x,
    aimTarget.y,
    phase,
    pitcher.breakMultiplier,
    pitcher.pitchBreakMultipliers,
    pitcher.speedMultiplier,
    selectedPitch,
  ]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    cancelAnimationFrame(chargeRafRef.current);
    cancelAnimationFrame(fadeRafRef.current);
    isChargingRef.current = false;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const beginGameWithPitcher = useCallback(
    (chosenId: PitcherArchetypeId, diff: Difficulty) => {
      clearTimers();
      const profile = PITCHER_ROSTER[chosenId];
      setPitcherId(chosenId);
      setDifficulty(diff);
      setSelectedPitch(profile.pitches[0]);
      setAimTarget({
        x: STRIKE_ZONE_CONFIG.centerX,
        y: STRIKE_ZONE_CONFIG.centerY,
      });
      setBalls(0);
      setStrikes(0);
      setStrikeouts(0);
      setEdgeFlash(null);
      setFeedbackBanner(null);
      setTrajectory(null);
      setBatterDecision(null);
      setUmpireGesture("idle");
      prevPitchRef.current = {
        type: null,
        repeat: 0,
        x: null,
        y: null,
        sameSpotCount: 0,
      };
      setZoneOpacity(1);
      setSkillCheck(createSkillCheckConfig());
      setNeedleDeg(0);
      needleDegRef.current = 0;
      setPhase("intro");
      setCountdown(3);

      if (diff === "hard") {
        gameSfx.playAlertPing();
      }

      const t2 = window.setTimeout(() => setCountdown(2), 850);
      const t1 = window.setTimeout(() => setCountdown(1), 1700);
      const tGo = window.setTimeout(() => {
        setCountdown(null);
        if (diff === "hard") {
          const fadeStart = performance.now();
          const fadeDurationMs = 300;
          const stepFade = (now: number) => {
            const p = Math.min(1, (now - fadeStart) / fadeDurationMs);
            setZoneOpacity(1 - p);
            if (p < 1) {
              fadeRafRef.current = requestAnimationFrame(stepFade);
            } else {
              setZoneOpacity(0);
              setPhase("aiming");
            }
          };
          fadeRafRef.current = requestAnimationFrame(stepFade);
        } else {
          setPhase("aiming");
        }
      }, 2550);
      timersRef.current.push(t2, t1, tGo);
    },
    [clearTimers]
  );

  const confirmPitcherSelection = useCallback(() => {
    if (isMidGameSwitch) {
      const nextProfile = PITCHER_ROSTER[pendingPitcherId];
      setPitcherId(pendingPitcherId);
      setSelectedPitch(nextProfile.pitches[0]);
      prevPitchRef.current = {
        type: null,
        repeat: 0,
        x: null,
        y: null,
        sameSpotCount: 0,
      };
      setSkillCheck(createSkillCheckConfig());
      setNeedleDeg(0);
      needleDegRef.current = 0;
      setIsMidGameSwitch(false);
      setPhase("aiming");
      return;
    }
    beginGameWithPitcher(pendingPitcherId, difficulty);
  }, [beginGameWithPitcher, difficulty, isMidGameSwitch, pendingPitcherId]);

  const releasePitch = useCallback(
    (overrideDeg?: number) => {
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

      let actualX = aimTarget.x;
      let actualY = aimTarget.y;
      if (isMiss) {
        // Missed timing: 50% meatball right down the heart (easy hit), 50% wild off-target pitch
        if (Math.random() < 0.5) {
          actualX = STRIKE_ZONE_CONFIG.centerX + (Math.random() - 0.5) * 0.12;
          actualY = STRIKE_ZONE_CONFIG.centerY + (Math.random() - 0.5) * 0.1;
        } else {
          const angle = Math.random() * Math.PI * 2;
          const wildDist = 0.36 + Math.random() * 0.18;
          actualX = aimTarget.x + Math.cos(angle) * wildDist;
          actualY = aimTarget.y + Math.sin(angle) * wildDist;
        }
      } else {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * scatter;
        actualX = aimTarget.x + Math.cos(angle) * dist;
        actualY = aimTarget.y + Math.sin(angle) * dist;
      }

      const prev = prevPitchRef.current;
      const repeatCount = prev.type === selectedPitch ? prev.repeat + 1 : 1;
      const isSameSpot =
        prev.x !== null &&
        prev.y !== null &&
        Math.hypot(actualX - prev.x, actualY - prev.y) <= 0.16;
      const sameSpotCount = isSameSpot ? prev.sameSpotCount + 1 : 1;

      const aiRes = evaluateAiBatterDecision({
        pitchType: selectedPitch,
        actualX,
        actualY,
        precisionScore,
        balls,
        strikes,
        previousPitchType: prev.type,
        previousX: prev.x,
        previousY: prev.y,
        repeatCount,
        sameSpotCount,
      });

      prevPitchRef.current = {
        type: selectedPitch,
        repeat: repeatCount,
        x: actualX,
        y: actualY,
        sameSpotCount,
      };

      const pitchBreakMul = pitcher.pitchBreakMultipliers?.[selectedPitch] ?? 1;
      const traj = buildPitchTrajectory({
        pitchType: selectedPitch,
        targetX: actualX,
        targetY: actualY,
        speedMultiplier: pitcher.speedMultiplier,
        breakMultiplier: pitcher.breakMultiplier * pitchBreakMul,
      });

      pendingResultRef.current = { ...aiRes, precisionLabel: "" };
      setFeedbackBanner(null);
      setBatterDecision(aiRes.decision);
      setUmpireGesture("idle");
      setTrajectory(traj);
      setPhase("flight");
    },
    [
      aimTarget.x,
      aimTarget.y,
      balls,
      pitcher.breakMultiplier,
      pitcher.pitchBreakMultipliers,
      pitcher.speedMultiplier,
      selectedPitch,
      skillCheck.goodHalfDeg,
      skillCheck.perfectHalfDeg,
      skillCheck.zoneCenterDeg,
      strikes,
    ]
  );

  // DBD-style skill-check sweep animation while holding
  const startCharging = () => {
    if (phase !== "aiming") return;
    isChargingRef.current = true;
    setPhase("charging");
    setNeedleDeg(0);
    needleDegRef.current = 0;
    chargeStartRef.current = performance.now();

    const step = (now: number) => {
      const elapsedSec = (now - chargeStartRef.current) / 1000;
      const progress = Math.min(1, elapsedSec / skillCheck.sweepDurationSec);
      const nextDeg = progress * 360;
      needleDegRef.current = nextDeg;
      setNeedleDeg(nextDeg);
      if (progress < 1) {
        chargeRafRef.current = requestAnimationFrame(step);
      } else {
        releasePitch(360);
      }
    };
    chargeRafRef.current = requestAnimationFrame(step);
  };

  const handlePitchReachedPlate = useCallback(() => {
    const res = pendingResultRef.current;
    if (!res) return;

    if (res.decision === "hit" || res.decision === "foul") {
      gameSfx.playBatCrack(false);
    } else if (res.decision === "whiff") {
      gameSfx.playSwingWhoosh();
      gameSfx.playCatchMitt();
    } else {
      gameSfx.playCatchMitt();
    }

    setPhase("batter-result");

    let nextBalls = balls;
    let nextStrikes = strikes;
    let nextKs = strikeouts;
    let flash: EdgeFlashKind = null;
    let callGesture: UmpireCallGesture = "idle";

    if (res.decision === "hit") {
      nextBalls = 0;
      nextStrikes = 0;
      flash = "wrong";
      callGesture = "idle";
    } else if (res.decision === "hbp") {
      nextBalls = 0;
      nextStrikes = 0;
      flash = "wrong";
      callGesture = "hbp";
      gameSfx.playErrorBuzz();
    } else if (res.decision === "foul") {
      if (nextStrikes < 2) nextStrikes += 1;
      callGesture = "foul";
    } else if (res.decision === "whiff" || (res.decision === "take" && res.isStrikeZone)) {
      nextStrikes += 1;
      flash = "correct";
      callGesture = "strike";
      if (nextStrikes >= 3) {
        nextKs += 1;
        nextBalls = 0;
        nextStrikes = 0;
        callGesture = "strikeout";
        gameSfx.playSuccessChime();
      }
    } else {
      nextBalls += 1;
      callGesture = "ball";
      if (nextBalls >= 4) {
        nextBalls = 0;
        nextStrikes = 0;
        flash = "wrong";
        callGesture = "walk";
        gameSfx.playErrorBuzz();
      }
    }

    setBalls(nextBalls);
    setStrikes(nextStrikes);
    setStrikeouts(nextKs);
    setUmpireGesture(callGesture);
    setEdgeFlash(flash);
    setFeedbackBanner({
      text: res.reasonText,
      tone: res.feedbackTone,
    });

    // Reset batter memory when a new batter steps up to the plate
    const batterFinished =
      res.decision === "hit" ||
      res.decision === "hbp" ||
      callGesture === "strikeout" ||
      callGesture === "walk";
    if (batterFinished) {
      prevPitchRef.current = {
        type: null,
        repeat: 0,
        x: null,
        y: null,
        sameSpotCount: 0,
      };
    }

    const resultHoldMs = res.decision === "hit" || res.decision === "foul" ? 2150 : 1250;
    const t = window.setTimeout(() => {
      setEdgeFlash(null);
      setFeedbackBanner(null);
      setUmpireGesture("idle");
      if (nextKs >= PITCHING_GAME_CONFIG.targetStrikeouts) {
        gameSfx.playVictoryFanfare();
        setPhase("won");
      } else {
        setSkillCheck(createSkillCheckConfig());
        setNeedleDeg(0);
        needleDegRef.current = 0;
        setPhase("aiming");
      }
    }, resultHoldMs);
    timersRef.current.push(t);
  }, [balls, strikes, strikeouts]);

  return (
    <GameShell
      edgeFlash={edgeFlash}
      difficulty={difficulty}
      onOpenHelp={() => setIntroMode((prev) => prev ?? "help")}
    >
      <PitchingCanvas
        phase={phase}
        trajectory={trajectory}
        previewTrajectory={previewTrajectory}
        zoneOpacity={zoneOpacity}
        aimTarget={aimTarget}
        batterDecision={batterDecision}
        umpireGesture={umpireGesture}
        onAimChange={setAimTarget}
        onPitchReachedPlate={handlePitchReachedPlate}
        onReady={() => setSceneReady(true)}
      />
      <GameCanvasSkeleton visible={!sceneReady} />

      <GameStartCountdown
        count={countdown}
        hint={
          difficulty === "hard" && phase === "intro"
            ? "困难模式：记住好球带位置，倒计时结束后隐藏"
            : null
        }
      />

      {/* Top Count HUD + Tactical Feedback Banner stacked high above the umpire call bubble */}
      {phase !== "select-pitcher" && (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex flex-col items-center gap-3.5 px-4 sm:top-8 sm:gap-4">
          <div className="pointer-events-auto flex items-center gap-3 whitespace-nowrap rounded-full border border-white/20 bg-slate-900/75 px-4 py-2 text-sm text-white shadow-lg backdrop-blur-md sm:gap-4 sm:px-5 sm:py-2.5 sm:text-base">
            <span className="font-mono font-semibold">
              坏{" "}
              <strong className="text-base font-extrabold tabular-nums text-emerald-400 sm:text-xl">
                {balls}
              </strong>
              <span className="mx-1.5 text-white/40">-</span>好{" "}
              <strong className="text-base font-extrabold tabular-nums text-amber-400 sm:text-xl">
                {strikes}
              </strong>
            </span>
            <div className="h-5 w-px bg-white/25 sm:h-6" />
            <span className="font-bold text-red-400">
              三振{" "}
              <strong className="text-base font-extrabold tabular-nums text-white sm:text-xl">
                {strikeouts} / {PITCHING_GAME_CONFIG.targetStrikeouts}
              </strong>
            </span>
            <div className="h-5 w-px bg-white/25 sm:h-6" />
            <button
              type="button"
              disabled={phase !== "aiming"}
              onClick={() => {
                setPendingPitcherId(pitcherId);
                setIsMidGameSwitch(true);
                setPhase("select-pitcher");
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <span aria-hidden="true">{pitcher.emoji}</span>
              <span>换投</span>
            </button>
          </div>

          {feedbackBanner && phase === "batter-result" && (
            <div
              className={`rounded-full px-6 py-2.5 text-center text-base font-extrabold tracking-wide shadow-lg backdrop-blur-md transition-all duration-200 sm:px-7 sm:py-3 sm:text-lg ${
                feedbackBanner.tone === "good"
                  ? "border border-emerald-300/60 bg-emerald-500/90 text-white"
                  : feedbackBanner.tone === "bad"
                    ? "border border-rose-300/60 bg-rose-500/90 text-white"
                    : feedbackBanner.tone === "warn"
                      ? "border border-amber-300/75 bg-amber-400/95 text-slate-950"
                      : "border border-white/20 bg-slate-900/80 text-white"
              }`}
            >
              {feedbackBanner.text}
            </div>
          )}
        </div>
      )}

      {/* Pitcher Selection Overlay */}
      {phase === "select-pitcher" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3.5 sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/15 bg-slate-900/95 p-4 shadow-2xl sm:p-7">
            <h2 className="mb-4 text-center text-xl font-extrabold tracking-wide text-white sm:mb-6 sm:text-3xl">
              {isMidGameSwitch ? "更换登板投手" : "请选择你的投手！"}
            </h2>

            {/* Mobile (< sm): Compact 3-tab selector + single active pitcher detail card */}
            {(() => {
              const rainbowGradient =
                "linear-gradient(90deg, #ff5e5e 0%, #ffa940 18%, #fde047 36%, #4ade80 54%, #38bdf8 72%, #818cf8 86%, #e879f9 100%)";
              const getVisualTheme = (p: (typeof PITCHER_ARCHETYPE_LIST)[number]) => {
                const isRainbow = p.id === "breaking";
                const statBars =
                  p.id === "power"
                    ? { speedPct: 96, breakPct: 36 }
                    : isRainbow
                      ? { speedPct: 40, breakPct: 96 }
                      : { speedPct: 76, breakPct: 76 };
                const hoverGlowBg =
                  p.id === "power"
                    ? "radial-gradient(circle at 50% 25%, rgba(255,59,48,0.22), rgba(255,59,48,0.05) 55%, transparent 80%)"
                    : isRainbow
                      ? "radial-gradient(circle at 25% 20%, rgba(244,114,182,0.18), transparent 55%), radial-gradient(circle at 80% 75%, rgba(56,189,248,0.2), transparent 60%)"
                      : "radial-gradient(circle at 50% 25%, rgba(255,215,0,0.2), rgba(255,215,0,0.05) 55%, transparent 80%)";
                const selectedBorder =
                  p.id === "power"
                    ? "border-red-400/80 bg-slate-800/90 shadow-[0_0_24px_rgba(255,59,48,0.24)]"
                    : isRainbow
                      ? "border-sky-400/80 bg-slate-800/90 shadow-[0_0_24px_rgba(56,189,248,0.24)]"
                      : "border-amber-300/80 bg-slate-800/90 shadow-[0_0_24px_rgba(255,215,0,0.22)]";
                return { isRainbow, statBars, hoverGlowBg, selectedBorder };
              };

              const activePitcher = PITCHER_ROSTER[pendingPitcherId];
              const activeTheme = getVisualTheme(activePitcher);

              return (
                <>
                  <div className="sm:hidden">
                    <div className="grid grid-cols-3 gap-2">
                      {PITCHER_ARCHETYPE_LIST.map((p) => {
                        const isSelected = pendingPitcherId === p.id;
                        const theme = getVisualTheme(p);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPendingPitcherId(p.id)}
                            className={`relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border px-1.5 py-2.5 transition-colors duration-150 ${
                              isSelected
                                ? theme.selectedBorder
                                : "border-white/12 bg-slate-800/55 active:bg-slate-800/80"
                            }`}
                          >
                            {isSelected && (
                              <span
                                aria-hidden="true"
                                style={{ backgroundImage: theme.hoverGlowBg }}
                                className="pointer-events-none absolute inset-0"
                              />
                            )}
                            <span aria-hidden="true" className="relative z-10 text-lg leading-none">
                              {p.emoji}
                            </span>
                            <span
                              className="relative z-10 whitespace-nowrap text-xs font-extrabold leading-none"
                              style={
                                theme.isRainbow
                                  ? {
                                      backgroundImage: rainbowGradient,
                                      WebkitBackgroundClip: "text",
                                      backgroundClip: "text",
                                      color: "transparent",
                                    }
                                  : { color: p.accentColor }
                              }
                            >
                              {p.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Single active pitcher detail card on mobile */}
                    <div
                      className={`relative mt-3 overflow-hidden rounded-2xl border p-4 ${activeTheme.selectedBorder}`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundImage: activeTheme.hoverGlowBg }}
                        className="pointer-events-none absolute inset-0"
                      />
                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-base font-extrabold leading-none tracking-wide">
                            <span
                              aria-hidden="true"
                              className="inline-flex -translate-y-[2px] items-center justify-center text-[1.08em] leading-none"
                            >
                              {activePitcher.emoji}
                            </span>
                            <span
                              className="inline-block leading-none"
                              style={
                                activeTheme.isRainbow
                                  ? {
                                      backgroundImage: rainbowGradient,
                                      WebkitBackgroundClip: "text",
                                      backgroundClip: "text",
                                      color: "transparent",
                                    }
                                  : { color: activePitcher.accentColor }
                              }
                            >
                              {activePitcher.name}
                            </span>
                          </div>
                          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                            已选择
                          </span>
                        </div>
                        <p className="mt-2 truncate text-xs text-slate-300">
                          {activePitcher.description}
                        </p>

                        <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="w-7 shrink-0 font-medium text-slate-400">球速</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
                              <div
                                className="h-full w-full origin-left rounded-full transition-transform duration-200 ease-out will-change-transform"
                                style={{
                                  transform: `scaleX(${activeTheme.statBars.speedPct / 100})`,
                                  background: activeTheme.isRainbow
                                    ? rainbowGradient
                                    : activePitcher.accentColor,
                                }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="w-7 shrink-0 font-medium text-slate-400">变化</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
                              <div
                                className="h-full w-full origin-left rounded-full transition-transform duration-200 ease-out will-change-transform"
                                style={{
                                  transform: `scaleX(${activeTheme.statBars.breakPct / 100})`,
                                  background: activeTheme.isRainbow
                                    ? rainbowGradient
                                    : activePitcher.accentColor,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                          {activePitcher.pitches.map((pid) => {
                            const spec = PITCH_PHYSICS_CONFIG[pid];
                            return (
                              <span
                                key={pid}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/65 px-2 py-1 text-[11px] font-medium text-slate-200"
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: spec.color }}
                                />
                                {spec.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Desktop (>= sm): 3-column side-by-side full cards */}
                  <div className="hidden gap-3.5 sm:grid sm:grid-cols-3">
                    {PITCHER_ARCHETYPE_LIST.map((p) => {
                      const isSelected = pendingPitcherId === p.id;
                      const { isRainbow, statBars, hoverGlowBg, selectedBorder } =
                        getVisualTheme(p);
                      const cardShadowClass =
                        p.id === "power"
                          ? "hover:border-red-400/60 hover:shadow-[0_0_28px_rgba(255,59,48,0.22)]"
                          : isRainbow
                            ? "hover:border-sky-400/60 hover:shadow-[0_0_28px_rgba(56,189,248,0.22)]"
                            : "hover:border-amber-300/60 hover:shadow-[0_0_28px_rgba(255,215,0,0.2)]";

                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPendingPitcherId(p.id)}
                          className={`group relative flex flex-col overflow-hidden rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800/90 ${
                            isSelected ? selectedBorder : "border-white/15 bg-slate-800/65"
                          } ${cardShadowClass}`}
                        >
                          <span
                            aria-hidden="true"
                            style={{ backgroundImage: hoverGlowBg }}
                            className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                              isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            }`}
                          />

                          <div className="relative z-10 w-full">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-lg font-extrabold leading-none tracking-wide">
                                <span
                                  aria-hidden="true"
                                  className="inline-flex -translate-y-[3px] items-center justify-center text-[1.08em] leading-none"
                                >
                                  {p.emoji}
                                </span>
                                <span
                                  className="inline-block leading-none"
                                  style={
                                    isRainbow
                                      ? {
                                          backgroundImage: rainbowGradient,
                                          WebkitBackgroundClip: "text",
                                          backgroundClip: "text",
                                          color: "transparent",
                                        }
                                      : { color: p.accentColor }
                                  }
                                >
                                  {p.name}
                                </span>
                              </div>
                              {isSelected && (
                                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                                  已选择
                                </span>
                              )}
                            </div>
                            <p className="mt-2.5 truncate text-xs text-slate-300" title={p.description}>
                              {p.description}
                            </p>
                          </div>

                          <div className="relative z-10 mt-3 w-full space-y-2 border-t border-white/10 pt-3">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="w-7 shrink-0 font-medium text-slate-400">球速</span>
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${statBars.speedPct}%`,
                                    background: isRainbow ? rainbowGradient : p.accentColor,
                                  }}
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="w-7 shrink-0 font-medium text-slate-400">变化</span>
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/75">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${statBars.breakPct}%`,
                                    background: isRainbow ? rainbowGradient : p.accentColor,
                                  }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="relative z-10 mt-3.5 flex w-full flex-wrap gap-1.5 border-t border-white/10 pt-3">
                            {p.pitches.map((pid) => {
                              const spec = PITCH_PHYSICS_CONFIG[pid];
                              return (
                                <span
                                  key={pid}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/65 px-2 py-1 text-[11px] font-medium text-slate-200"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: spec.color }}
                                  />
                                  {spec.name}
                                </span>
                              );
                            })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            {/* Confirmation actions */}
            <div className="mt-4 flex items-center justify-center gap-3 sm:mt-6">
              {isMidGameSwitch && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMidGameSwitch(false);
                    setPhase("aiming");
                  }}
                  className="rounded-full border border-white/20 bg-slate-800/80 px-6 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  取消
                </button>
              )}
              <button
                type="button"
                onClick={confirmPitcherSelection}
                className="rounded-full bg-emerald-500 px-9 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)] transition hover:scale-[1.02] hover:bg-emerald-400 active:scale-[0.98]"
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls: Single Row (PC centered, Mobile side-by-side) */}
      {(phase === "intro" || phase === "aiming" || phase === "charging") && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-4 z-20 flex items-end justify-between gap-2.5 px-3 transition-opacity sm:bottom-6 sm:justify-center sm:gap-5 sm:px-8 ${
            phase === "intro" ? "opacity-65" : "opacity-100"
          }`}
        >
          {/* Left: Pitch Selector */}
          <div
            className={`pointer-events-auto grid w-fit min-w-0 grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-slate-900/80 p-2 backdrop-blur-md ${
              pitcher.pitches.length === 6 ? "sm:grid-cols-3" : "sm:grid-cols-4"
            }`}
          >
            {pitcher.pitches.map((pid) => {
              const spec = PITCH_PHYSICS_CONFIG[pid];
              const actualSpeedKmh = Math.round(spec.speedKmh * pitcher.speedMultiplier);
              const active = selectedPitch === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  disabled={phase === "charging" || phase === "intro"}
                  onClick={() => setSelectedPitch(pid)}
                  style={
                    active
                      ? {
                          borderColor: spec.color,
                          boxShadow: `0 0 12px ${spec.color}44`,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition disabled:cursor-not-allowed ${
                    active
                      ? "bg-white text-slate-950 shadow"
                      : "border-white/10 bg-slate-800/85 text-slate-200 hover:bg-slate-700"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: spec.color }}
                  />
                  <span className="flex flex-col items-start leading-tight">
                    <span>{spec.name}</span>
                    <span
                      className={`mt-0.5 font-mono text-[10px] font-medium ${
                        active ? "text-slate-600" : "text-slate-400"
                      }`}
                    >
                      {actualSpeedKmh} km/h
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: DBD-style Skill-Check Charge Button */}
          <div className="pointer-events-auto relative flex shrink-0 flex-col items-center">
            <button
              type="button"
              disabled={phase === "intro"}
              onPointerDown={startCharging}
              onPointerUp={() => releasePitch()}
              onPointerCancel={() => releasePitch()}
              className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-slate-900/85 text-center shadow-xl backdrop-blur-md active:scale-95 disabled:cursor-not-allowed disabled:active:scale-100 sm:h-28 sm:w-28"
            >
              <svg
                viewBox="0 0 100 100"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {/* Base circular track */}
                <circle
                  cx="50"
                  cy="50"
                  r="41"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="7"
                />
                {/* Good tolerance zone (amber) */}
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
                {/* Perfect skill-check zone (deep green) */}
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
                {/* Clockwise charge progress fill (light ice-blue on top for high contrast) */}
                {phase === "charging" && needleDeg > 0.5 && (
                  <path
                    d={describeArcPath(50, 50, 41, 0, Math.min(359.5, needleDeg))}
                    fill="none"
                    stroke="#bae6fd"
                    strokeWidth="8"
                    strokeLinecap="butt"
                  />
                )}
              </svg>
              <div className="relative z-10 flex flex-col items-center justify-center text-sm font-extrabold leading-tight tracking-wider text-white sm:text-base">
                <span>长按</span>
                <span>投球</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {phase === "won" && (
        <GameResultModal
          gameId="pitching"
          difficulty={difficulty}
          outcome="won"
          title="三振通关！"
          description={
            <>
              使用「{pitcher.name}」在
              <ResultDifficultyLabel difficulty={difficulty} />
              下成功三振 {PITCHING_GAME_CONFIG.targetStrikeouts} 名打者！
            </>
          }
          retryLabel="更换投手"
          onRetry={() => setPhase("select-pitcher")}
        />
      )}

      {introMode && (
        <GameIntroModal
          gameId="pitching"
          difficulty={difficulty}
          isMidGameHelp={introMode === "help"}
          onStart={() => {
            const wasInitial = introMode === "initial";
            setIntroMode(null);
            if (wasInitial) {
              setPhase("select-pitcher");
            }
          }}
        />
      )}
    </GameShell>
  );
}
