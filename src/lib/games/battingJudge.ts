import { BATTING_GAME_CONFIG, STRIKE_ZONE_CONFIG } from "@/config/games";
import type { BattingOutcome } from "./types";

export interface BattingEvaluation {
  outcome: BattingOutcome;
  /** Normalized 0..1 quality score for UI feedback */
  qualityScore: number;
  label: string;
  /** Target landing point in 3D world space for ball flight */
  hitTarget: [number, number, number];
  /** Peak height of batted ball arc */
  arcPeakY: number;
  /** Total flight duration of the batted ball in seconds */
  flyDuration: number;
  /** Crushed no-doubter home run that triggers a ball close-up tracking camera */
  isNoDoubter: boolean;
}

/**
 * Evaluates a bat swing given the bat's sweet spot position in world (x, y),
 * the ball's position at plate crossing (x, y), and timing error in seconds.
 */
export function evaluateSwing(params: {
  batX: number;
  batY: number;
  ballX: number;
  ballY: number;
  timingErrorSec: number;
}): BattingEvaluation {
  const absTiming = Math.abs(params.timingErrorSec);

  if (absTiming > BATTING_GAME_CONFIG.maxSwingWindowSec) {
    return {
      outcome: "whiff",
      qualityScore: 0,
      label: params.timingErrorSec < 0 ? "挥棒过早 挥空" : "挥棒过晚 挥空",
      hitTarget: [0, 0.4, 1.1],
      arcPeakY: 0.6,
      flyDuration: 0.45,
      isNoDoubter: false,
    };
  }

  // Normalize distance relative to strike zone scale
  const normDx = (params.batX - params.ballX) / STRIKE_ZONE_CONFIG.width;
  const normDy = (params.batY - params.ballY) / STRIKE_ZONE_CONFIG.height;
  const dist = Math.hypot(normDx, normDy);

  if (dist > BATTING_GAME_CONFIG.batContactRadius) {
    const timingHint =
      params.timingErrorSec < -0.06
        ? "挥棒过早 挥空"
        : params.timingErrorSec > 0.06
          ? "挥棒过晚 挥空"
          : "甜蜜点偏离 挥空";
    return {
      outcome: "whiff",
      qualityScore: 0.1,
      label: timingHint,
      hitTarget: [0, 0.4, 1.1],
      arcPeakY: 0.6,
      flyDuration: 0.45,
      isNoDoubter: false,
    };
  }

  const isSweetSpot = dist <= BATTING_GAME_CONFIG.sweetSpotRadius;
  const isPerfectTiming = absTiming <= BATTING_GAME_CONFIG.perfectTimingWindowSec;
  const isGoodTiming = absTiming <= BATTING_GAME_CONFIG.goodTimingWindowSec;

  // Sweet spot + perfect timing => HOME RUN!
  if (isSweetSpot && isPerfectTiming) {
    const isNoDoubter =
      dist <= BATTING_GAME_CONFIG.sweetSpotRadius * 0.62 &&
      absTiming <= BATTING_GAME_CONFIG.perfectTimingWindowSec * 0.65;
    const pullDir = params.timingErrorSec < 0 ? -1 : 1;

    if (isNoDoubter) {
      const pullX = pullDir * 6.5 + (Math.random() * 5 - 2.5);
      return {
        outcome: "homerun",
        qualityScore: 1,
        label: "特大号全垒打！",
        hitTarget: [pullX, 0.08, -27.5 - Math.random() * 3.5],
        arcPeakY: 10.5 + Math.random() * 1.4,
        flyDuration: 2.35,
        isNoDoubter: true,
      };
    }

    const pullX = pullDir * 4.5 + (Math.random() * 4 - 2);
    return {
      outcome: "homerun",
      qualityScore: 0.94,
      label: "完美甜蜜点 全垒打！",
      hitTarget: [pullX, 0.08, -23.0 - Math.random() * 2.5],
      arcPeakY: 7.4 + Math.random() * 1.0,
      flyDuration: 1.9,
      isNoDoubter: false,
    };
  }

  // Sweet spot + good timing, or very close outer contact + perfect timing => Single
  if ((isSweetSpot && isGoodTiming) || (dist <= 0.14 && isPerfectTiming)) {
    const sprayX = (Math.random() * 2 - 1) * 6.5;
    const sprayZ = -10.5 - Math.random() * 4.5;
    return {
      outcome: "single",
      qualityScore: 0.72,
      label: "击中球心 穿出安打!",
      hitTarget: [sprayX, 0.15, sprayZ],
      arcPeakY: 2.8,
      flyDuration: 1.05,
      isNoDoubter: false,
    };
  }

  // Grazing contact or late/early contact => Foul ball
  const foulSide = params.timingErrorSec < 0 ? -1 : 1;
  return {
    outcome: "foul",
    qualityScore: 0.4,
    label: params.timingErrorSec < 0 ? "拉打过早 界外球" : "出棒稍慢 界外球",
    hitTarget: [foulSide * (7.5 + Math.random() * 3), 0.15, -2.5 - Math.random() * 3],
    arcPeakY: 3.6,
    flyDuration: 1.05,
    isNoDoubter: false,
  };
}
