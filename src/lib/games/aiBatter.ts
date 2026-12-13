import { PITCH_PHYSICS_CONFIG, STRIKE_ZONE_CONFIG } from "@/config/games";
import { isPointInStrikeZone } from "./pitchPhysics";
import type { PitchingBatterDecision, PitchTrajectory, PitchTypeId } from "./types";

export interface UmpireBatterSwingPlan {
  /** take = 目送, check = 蓄力收棒(不算挥棒), whiff = 全挥棒落空(按棒球规则判好球) */
  action: "take" | "check" | "whiff";
  /** Normalized pitch progress u at which the bat barrel reaches home plate (for realistic early/late/over miss) */
  impactU: number;
}

/**
 * Realistic batter swing decision for Game 1 (Umpire Call):
 * Combines strike-zone heat + pre-break pitch tunneling deception so batters
 * naturally whiff or check-swing on strikes & deceptive chase balls, while taking obvious balls.
 */
export function planUmpireBatterSwing(trajectory: PitchTrajectory): UmpireBatterSwingPlan {
  const normX =
    Math.abs(trajectory.targetX - STRIKE_ZONE_CONFIG.centerX) / STRIKE_ZONE_CONFIG.halfWidth;
  const normY =
    Math.abs(trajectory.targetY - STRIKE_ZONE_CONFIG.centerY) / STRIKE_ZONE_CONFIG.halfHeight;
  const zoneR = Math.max(normX, normY);

  // Pre-break tunnel illusion: did the pitch look like a strike before breaking out of the zone?
  const tunnelX = trajectory.targetX - trajectory.breakX * 0.85;
  const tunnelY = trajectory.targetY - trajectory.breakY * 0.85;
  const looksLikeTunnelStrike = isPointInStrikeZone(tunnelX, tunnelY);
  const breakMag = Math.hypot(trajectory.breakX, trajectory.breakY);

  let whiffProb = 0;
  let checkProb = 0;

  if (zoneR <= 0.55) {
    // Heart of the zone: mix of swing-and-miss, check, and frozen take
    whiffProb = 0.46;
    checkProb = 0.14;
  } else if (zoneR <= 1.0) {
    // Painting the corners / edges
    whiffProb = 0.4;
    checkProb = 0.25;
  } else if (zoneR <= 1.38) {
    // Borderline chase zone: high tunneling breaking balls fool the batter into chasing or checking
    if (looksLikeTunnelStrike && breakMag >= 0.18) {
      whiffProb = 0.35;
      checkProb = 0.33;
    } else {
      whiffProb = 0.08;
      checkProb = 0.34;
    }
  } else {
    // Obvious waste pitch far outside the zone: never full-swing, occasional slight load/check
    whiffProb = 0;
    checkProb = 0.1;
  }

  const roll = Math.random();
  const action: UmpireBatterSwingPlan["action"] =
    roll < whiffProb ? "whiff" : roll < whiffProb + checkProb ? "check" : "take";

  // Timing offset so a whiff visibly misses the ball (late on heat, early on offspeed, over low breakers)
  let impactU = 1.0;
  if (trajectory.speedKmh >= 146) {
    impactU = 1.14; // Blown past by high velocity (late swing)
  } else if (trajectory.speedKmh <= 132) {
    impactU = 0.81; // Fooled out in front by changeup / curveball (early swing)
  } else if (trajectory.targetY < 0.42) {
    impactU = 0.97; // Swings over the top of a diving splitter / slider
  } else {
    impactU = 0.85;
  }

  return { action, impactU };
}

export interface BatterDecisionContext {
  pitchType: PitchTypeId;
  actualX: number;
  actualY: number;
  /** 0..1 release precision (1 = dead-center Perfect) */
  precisionScore: number;
  balls: number;
  strikes: number;
  /** Previous pitch type thrown to this batter, for speed/break tunneling */
  previousPitchType: PitchTypeId | null;
  /** How many consecutive pitches were thrown with the same pitch type */
  repeatCount: number;
}

export interface BatterDecisionResult {
  decision: PitchingBatterDecision;
  isStrikeZone: boolean;
  reasonText: string;
}

/**
 * Deterministic-weighted AI batter decision algorithm:
 * 1. Zone location (heart vs edge vs chase ball)
 * 2. Pitch tunneling / speed differential vs previous pitch
 * 3. Repetition penalty (throwing same pitch repeatedly makes batter adapt)
 * 4. Pitcher Perfect release bonus
 */
export function evaluateAiBatterDecision(ctx: BatterDecisionContext): BatterDecisionResult {
  // Hit-by-pitch check: right-handed batter stands at x = -0.72 with torso/elbow reaching ~ -0.42
  if (ctx.actualX <= -0.42 && ctx.actualY >= 0.14 && ctx.actualY <= 1.04) {
    return {
      decision: "hbp",
      isStrikeZone: false,
      reasonText: "触身球保送！打者上一垒",
    };
  }

  const inZone = isPointInStrikeZone(ctx.actualX, ctx.actualY);
  const spec = PITCH_PHYSICS_CONFIG[ctx.pitchType];

  // Distance from heart of strike zone (0 = dead center, ~1 = corner, >1 = outside)
  const normX = Math.abs(ctx.actualX - STRIKE_ZONE_CONFIG.centerX) / STRIKE_ZONE_CONFIG.halfWidth;
  const normY = Math.abs(ctx.actualY - STRIKE_ZONE_CONFIG.centerY) / STRIKE_ZONE_CONFIG.halfHeight;
  const zoneRadius = Math.max(normX, normY);

  // Base swing probability
  let swingProb = 0.08;
  if (zoneRadius <= 0.45) {
    swingProb = 0.86; // Meatball in the heart
  } else if (inZone) {
    swingProb = 0.66; // Edge strike
  } else if (zoneRadius <= 1.25) {
    // Borderline chase pitch
    swingProb = 0.34 + (Math.abs(spec.breakX) + Math.abs(spec.breakY)) * 0.45;
  }

  // Two-strike protection: batter swings more aggressively on borderline pitches
  if (ctx.strikes === 2 && zoneRadius <= 1.3) {
    swingProb = Math.min(0.92, swingProb + 0.22);
  }

  // Tunneling / speed-differential deception bonus
  let deceptionBonus = 0;
  if (ctx.previousPitchType && ctx.previousPitchType !== ctx.pitchType) {
    const prevSpeed = PITCH_PHYSICS_CONFIG[ctx.previousPitchType].speedKmh;
    const speedDiff = Math.abs(prevSpeed - spec.speedKmh);
    if (speedDiff >= 12) {
      deceptionBonus += 0.18;
      swingProb = Math.min(0.95, swingProb + 0.12);
    }
  }

  // Repetition penalty: batter locks onto repeated pitch
  const repeatPenalty = Math.max(0, ctx.repeatCount - 1) * 0.14;

  const didSwing = Math.random() < swingProb;
  if (!didSwing) {
    return {
      decision: "take",
      isStrikeZone: inZone,
      reasonText: inZone
        ? ctx.precisionScore >= 0.9
          ? "精准进垒 打者目送好球！"
          : "抢到好球 打者目送进垒"
        : ctx.precisionScore <= 0.3
          ? "控球偏离 投成坏球"
          : "打者忍住没挥 坏球",
    };
  }

  // Batter swung -> compute whiff vs foul vs hit
  let whiffProb = 0.34;
  if (!inZone) whiffProb += 0.32; // Chasing outside zone
  if (zoneRadius >= 0.72) whiffProb += 0.14; // Painting corners
  if (zoneRadius <= 0.4) whiffProb -= 0.22; // Heart of plate gets crushed
  whiffProb += ctx.precisionScore * 0.22; // Perfect release bonus
  whiffProb += deceptionBonus;
  whiffProb -= repeatPenalty;
  if (ctx.precisionScore <= 0.3 && zoneRadius <= 0.48) {
    whiffProb = Math.min(whiffProb, 0.12); // Missed-release meatball is easy to barrel
  }
  whiffProb = Math.max(0.08, Math.min(0.88, whiffProb));

  const roll = Math.random();
  if (roll < whiffProb) {
    return {
      decision: "whiff",
      isStrikeZone: inZone,
      reasonText: ctx.precisionScore >= 0.9 ? "完美配球！诱使挥空好球" : "挥棒落空 好球！",
    };
  }

  // Contact made: foul vs hit
  const hitProb =
    ctx.precisionScore <= 0.3 && zoneRadius <= 0.48
      ? 0.78
      : zoneRadius <= 0.48
        ? 0.55
        : inZone
          ? 0.3
          : 0.12;
  if (roll < whiffProb + (1 - whiffProb) * (1 - hitProb)) {
    return {
      decision: "foul",
      isStrikeZone: inZone,
      reasonText: "压迫出棒 打者擦棒界外",
    };
  }

  return {
    decision: "hit",
    isStrikeZone: inZone,
    reasonText:
      ctx.precisionScore <= 0.3 ? "失投进甜区 被敲出安打！" : "被抓到球路 打者敲出安打！",
  };
}
