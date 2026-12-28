"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { UmpireCallGesture } from "@/components/shared/3d/umpirePose";
import { PITCHER_ROSTER, PITCHING_GAME_CONFIG, STRIKE_ZONE_CONFIG } from "@/config/games";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import { evaluateAiBatterDecision, type BatterFeedbackTone } from "@/lib/games/aiBatter";
import { buildPitchTrajectory } from "@/lib/games/pitchPhysics";
import { submitGameRecord } from "@/lib/games/recordsClient";
import { gameSfx } from "@/lib/games/soundEffects";
import type {
  Difficulty,
  PitcherArchetypeId,
  PitchingBatterDecision,
  PitchTrajectory,
  PitchTypeId,
} from "@/lib/games/types";
import { GameCanvasSkeleton } from "../shared/GameCanvasSkeleton";
import { GameIntroModal } from "../shared/GameIntroModal";
import { GameResultModal, ResultDifficultyLabel } from "../shared/GameResultModal";
import { GameShell, type EdgeFlashKind } from "../shared/GameShell";
import { GameStartCountdown } from "../shared/GameStartCountdown";
import { useGameCountdown } from "../shared/useGameCountdown";
import { PitcherSelectOverlay } from "./PitcherSelectOverlay";
import type { PitchingPhase } from "./PitchingCanvas";
import { PitchingTopHud, PitchSelectorPanel } from "./PitchingHudPanels";
import {
  computeActualPitchLocation,
  createSkillCheckConfig,
  DEFAULT_SKILL_CHECK,
  PitchSkillCheckButton,
  type PitchReleasePrecision,
  type SkillCheckConfig,
} from "./PitchSkillCheckButton";

const PitchingCanvas = dynamic(
  () => import("./PitchingCanvas").then((mod) => mod.PitchingCanvas),
  { ssr: false }
);

interface PitchMemoryState {
  type: PitchTypeId | null;
  repeat: number;
  x: number | null;
  y: number | null;
  sameSpotCount: number;
}

const EMPTY_PITCH_MEMORY: PitchMemoryState = {
  type: null,
  repeat: 0,
  x: null,
  y: null,
  sameSpotCount: 0,
};

interface PitchingGameProps {
  initialDifficulty?: Difficulty;
}

export function PitchingGame({ initialDifficulty = "easy" }: PitchingGameProps) {
  const [sceneReady, setSceneReady] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [pitcherId, setPitcherId] = useState<PitcherArchetypeId>("power");
  const [pendingPitcherId, setPendingPitcherId] = useState<PitcherArchetypeId>("power");
  const [isMidGameSwitch, setIsMidGameSwitch] = useState(false);
  const { countdown, startCountdown, scheduleTimeout, clearTimers } = useGameCountdown();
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

  // Deterministic initial config avoids SSR hydration mismatch; beginGameWithPitcher randomizes it before play
  const [skillCheck, setSkillCheck] = useState<SkillCheckConfig>(DEFAULT_SKILL_CHECK);
  const fadeRafRef = useRef<number>(0);
  const roundStartMsRef = useRef<number>(0);
  const pitchesThrownRef = useRef<number>(0);
  const prevPitchRef = useRef<PitchMemoryState>({ ...EMPTY_PITCH_MEMORY });
  const pendingResultRef = useRef<{
    decision: PitchingBatterDecision;
    isStrikeZone: boolean;
    reasonText: string;
    feedbackTone: BatterFeedbackTone;
    precisionLabel: string;
  } | null>(null);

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
  }, [aimTarget.x, aimTarget.y, phase, pitcher, selectedPitch]);

  const clearAllTimers = useCallback(() => {
    clearTimers();
    cancelAnimationFrame(fadeRafRef.current);
  }, [clearTimers]);

  useEffect(() => () => cancelAnimationFrame(fadeRafRef.current), []);

  const beginGameWithPitcher = useCallback(
    (chosenId: PitcherArchetypeId, diff: Difficulty) => {
      clearAllTimers();
      roundStartMsRef.current = performance.now();
      pitchesThrownRef.current = 0;
      trackUmamiEvent("game_start", { gameId: "pitching", difficulty: diff });
      const profile = PITCHER_ROSTER[chosenId];
      setPitcherId(chosenId);
      setDifficulty(diff);
      setSelectedPitch(profile.pitches[0]);
      setAimTarget({ x: STRIKE_ZONE_CONFIG.centerX, y: STRIKE_ZONE_CONFIG.centerY });
      setBalls(0);
      setStrikes(0);
      setStrikeouts(0);
      setEdgeFlash(null);
      setFeedbackBanner(null);
      setTrajectory(null);
      setBatterDecision(null);
      setUmpireGesture("idle");
      prevPitchRef.current = { ...EMPTY_PITCH_MEMORY };
      setZoneOpacity(1);
      setSkillCheck(createSkillCheckConfig());
      setPhase("intro");

      if (diff === "hard") {
        gameSfx.playAlertPing();
      }

      startCountdown({
        onComplete: () => {
          if (diff === "hard") {
            const fadeStart = performance.now();
            const stepFade = (now: number) => {
              const p = Math.min(1, (now - fadeStart) / 300);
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
        },
      });
    },
    [clearAllTimers, startCountdown]
  );

  const confirmPitcherSelection = useCallback(() => {
    if (isMidGameSwitch) {
      const nextProfile = PITCHER_ROSTER[pendingPitcherId];
      setPitcherId(pendingPitcherId);
      setSelectedPitch(nextProfile.pitches[0]);
      prevPitchRef.current = { ...EMPTY_PITCH_MEMORY };
      setSkillCheck(createSkillCheckConfig());
      setIsMidGameSwitch(false);
      setPhase("aiming");
      return;
    }
    beginGameWithPitcher(pendingPitcherId, difficulty);
  }, [beginGameWithPitcher, difficulty, isMidGameSwitch, pendingPitcherId]);

  const handleSkillRelease = useCallback(
    (precision: PitchReleasePrecision) => {
      const { x: actualX, y: actualY } = computeActualPitchLocation(aimTarget, precision, {
        x: STRIKE_ZONE_CONFIG.centerX,
        y: STRIKE_ZONE_CONFIG.centerY,
      });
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
        precisionScore: precision.precisionScore,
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

      pitchesThrownRef.current += 1;
      pendingResultRef.current = { ...aiRes, precisionLabel: "" };
      setFeedbackBanner(null);
      setBatterDecision(aiRes.decision);
      setUmpireGesture("idle");
      setTrajectory(traj);
      setPhase("flight");
    },
    [aimTarget, balls, pitcher, selectedPitch, strikes]
  );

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
    setFeedbackBanner({ text: res.reasonText, tone: res.feedbackTone });

    if (
      res.decision === "hit" ||
      res.decision === "hbp" ||
      callGesture === "strikeout" ||
      callGesture === "walk"
    ) {
      prevPitchRef.current = { ...EMPTY_PITCH_MEMORY };
    }

    const resultHoldMs = res.decision === "hit" || res.decision === "foul" ? 2150 : 1250;
    scheduleTimeout(() => {
      setEdgeFlash(null);
      setFeedbackBanner(null);
      setUmpireGesture("idle");
      if (nextKs >= PITCHING_GAME_CONFIG.targetStrikeouts) {
        const durationMs = Math.max(500, Math.round(performance.now() - roundStartMsRef.current));
        gameSfx.playVictoryFanfare();
        trackUmamiEvent("game_finish", {
          gameId: "pitching",
          difficulty,
          outcome: "won",
          durationSec: Math.round(durationMs / 1000),
        });
        submitGameRecord({
          gameId: "pitching",
          difficulty,
          outcome: "won",
          score: nextKs,
          attempts: pitchesThrownRef.current,
          durationMs,
          metadata: { pitcherId },
        });
        setPhase("won");
      } else {
        setSkillCheck(createSkillCheckConfig());
        setPhase("aiming");
      }
    }, resultHoldMs);
  }, [balls, difficulty, pitcherId, scheduleTimeout, strikes, strikeouts]);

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

      {phase !== "select-pitcher" && (
        <PitchingTopHud
          balls={balls}
          strikes={strikes}
          strikeouts={strikeouts}
          pitcherEmoji={pitcher.emoji}
          phase={phase}
          feedbackBanner={feedbackBanner}
          onSwitchPitcher={() => {
            setPendingPitcherId(pitcherId);
            setIsMidGameSwitch(true);
            setPhase("select-pitcher");
          }}
        />
      )}

      {phase === "select-pitcher" && (
        <PitcherSelectOverlay
          pendingPitcherId={pendingPitcherId}
          isMidGameSwitch={isMidGameSwitch}
          onSelectPitcher={setPendingPitcherId}
          onConfirm={confirmPitcherSelection}
          onCancel={() => {
            setIsMidGameSwitch(false);
            setPhase("aiming");
          }}
        />
      )}

      {(phase === "intro" || phase === "aiming" || phase === "charging") && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex items-end justify-between gap-2.5 px-3 transition-opacity sm:bottom-6 sm:justify-center sm:gap-5 sm:px-8 ${
            phase === "intro" ? "opacity-65" : "opacity-100"
          }`}
        >
          <PitchSelectorPanel
            pitcher={pitcher}
            selectedPitch={selectedPitch}
            disabled={phase === "charging" || phase === "intro"}
            onSelectPitch={setSelectedPitch}
          />
          <PitchSkillCheckButton
            phase={phase}
            skillCheck={skillCheck}
            onChargeStart={() => setPhase("charging")}
            onRelease={handleSkillRelease}
          />
        </div>
      )}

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
          onRetry={() => {
            trackUmamiEvent("game_retry", { gameId: "pitching", difficulty });
            setPhase("select-pitcher");
          }}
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
