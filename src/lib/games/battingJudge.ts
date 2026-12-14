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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function polarFieldTarget(angleDeg: number, radius: number, y: number): [number, number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [Math.sin(rad) * radius, y, -Math.cos(rad) * radius];
}

function fieldDirectionPrefix(angleDeg: number): string {
  if (angleDeg <= -14) return "左外野";
  if (angleDeg >= 14) return "右外野";
  return "中外野";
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
      params.timingErrorSec < -0.08
        ? "挥棒过早 挥空"
        : params.timingErrorSec > 0.08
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

  // Directional spray ratio (-1 = pull left field, 0 = center field, +1 = opposite right field)
  const timingRatio = clamp(
    params.timingErrorSec / BATTING_GAME_CONFIG.goodTimingWindowSec,
    -1,
    1
  );
  const contactBias = clamp(-normDx * 1.4, -0.65, 0.65);
  const sprayRatio = clamp(timingRatio * 0.78 + contactBias * 0.42, -1, 1);

  // 1. Sweet spot + perfect timing, or slightly off-center contact + very crisp timing => HOME RUN!
  const isOffCenterPowerHr =
    dist <= 0.23 && absTiming <= BATTING_GAME_CONFIG.perfectTimingWindowSec * 0.85;

  if ((isSweetSpot && isPerfectTiming) || isOffCenterPowerHr) {
    const isNoDoubter =
      dist <= BATTING_GAME_CONFIG.sweetSpotRadius * 0.72 &&
      absTiming <= BATTING_GAME_CONFIG.perfectTimingWindowSec * 0.7;

    if (isNoDoubter) {
      const hrAngleDeg = clamp(sprayRatio * 28 + (Math.random() * 10 - 5), -32, 32);
      const hrDist = 26.5 + Math.random() * 3.5;
      return {
        outcome: "homerun",
        qualityScore: 1,
        label: "特大号全垒打！",
        hitTarget: polarFieldTarget(hrAngleDeg, hrDist, 0.08),
        arcPeakY: 10.2 + Math.random() * 1.4,
        flyDuration: 2.3,
        isNoDoubter: true,
      };
    }

    // Off-center or slightly early/late HRs naturally sail toward left/right outfield corners
    const minSidePush = isOffCenterPowerHr && Math.abs(sprayRatio) < 0.35
      ? (sprayRatio < 0 ? -0.52 : 0.52)
      : sprayRatio;
    const hrAngleDeg = clamp(minSidePush * 35 + (Math.random() * 8 - 4), -38, 38);
    const hrDist = 21.8 + Math.random() * 3.2;
    const dirLabel = fieldDirectionPrefix(hrAngleDeg);
    return {
      outcome: "homerun",
      qualityScore: isSweetSpot ? 0.94 : 0.88,
      label: `${dirLabel}全垒打！`,
      hitTarget: polarFieldTarget(hrAngleDeg, hrDist, 0.08),
      arcPeakY: 7.2 + Math.random() * 1.1,
      flyDuration: 1.9,
      isNoDoubter: false,
    };
  }

  // 2. Generous outfield singles (left / center / right field) even when not perfectly overlapped
  if (
    (isSweetSpot && isGoodTiming) ||
    (dist <= 0.28 && isGoodTiming) ||
    (dist <= 0.31 && isPerfectTiming)
  ) {
    const sideRatio =
      Math.abs(sprayRatio) < 0.25 && dist > BATTING_GAME_CONFIG.sweetSpotRadius
        ? (sprayRatio < 0 ? -0.48 : 0.48)
        : sprayRatio;
    const singleAngleDeg = clamp(sideRatio * 37 + (Math.random() * 10 - 5), -40, 40);
    const singleDist = 10.8 + Math.random() * 4.8;
    const dirLabel = fieldDirectionPrefix(singleAngleDeg);
    return {
      outcome: "single",
      qualityScore: 0.74,
      label: `${dirLabel}安打！`,
      hitTarget: polarFieldTarget(singleAngleDeg, singleDist, 0.15),
      arcPeakY: 2.6 + Math.random() * 0.9,
      flyDuration: 1.05,
      isNoDoubter: false,
    };
  }

  // 3. Outer grazing contact or very early/late timing => Directional Foul ball
  const foulSign = sprayRatio < 0 ? -1 : 1;
  const foulAngleDeg = foulSign * (54 + Math.random() * 18);
  const foulDist = 8.5 + Math.random() * 3.8;
  return {
    outcome: "foul",
    qualityScore: 0.42,
    label: foulSign < 0 ? "拉打界外球" : "反方向界外球",
    hitTarget: polarFieldTarget(foulAngleDeg, foulDist, 0.15),
    arcPeakY: 3.4 + Math.random() * 0.6,
    flyDuration: 1.05,
    isNoDoubter: false,
  };
}
