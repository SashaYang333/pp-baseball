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
  /** 0..1 release precision (1 = dead-center Perfect, ~0.68 = Good, <=0.3 = Miss) */
  precisionScore: number;
  balls: number;
  strikes: number;
  /** Previous pitch type thrown to this batter, for speed/break tunneling */
  previousPitchType: PitchTypeId | null;
  /** Previous pitch target location to reward inside/outside & high/low location mixing */
  previousX?: number | null;
  previousY?: number | null;
  /** How many consecutive pitches were thrown with the same pitch type (1 = first time) */
  repeatCount: number;
  /** How many consecutive pitches landed in nearly the same spot (1 = fresh spot) */
  sameSpotCount?: number;
}

export type BatterFeedbackTone = "good" | "warn" | "bad" | "neutral";

export interface BatterDecisionResult {
  decision: PitchingBatterDecision;
  isStrikeZone: boolean;
  reasonText: string;
  feedbackTone: BatterFeedbackTone;
}

const FASTBALL_FAMILY = new Set<PitchTypeId>(["four-seam", "sinker", "cutter"]);

/**
 * Sequencing-first AI batter decision algorithm:
 * Rewards realistic pitch sequencing (corner command, speed differential, pitch-type mix,
 * inside/outside & high/low location changes, breaking-ball tunneling) with reliable takes,
 * whiffs, and fouls. Base hits are reserved for missed releases, predictable repeated pitches,
 * or moderately elevated risk on heart-of-the-plate meatballs.
 */
export function evaluateAiBatterDecision(ctx: BatterDecisionContext): BatterDecisionResult {
  // Hit-by-pitch check: right-handed batter stands at x = -0.72 with torso/elbow reaching ~ -0.42
  if (ctx.actualX <= -0.42 && ctx.actualY >= 0.14 && ctx.actualY <= 1.04) {
    return {
      decision: "hbp",
      isStrikeZone: false,
      reasonText: "内角失控砸中打者，触身球保送！",
      feedbackTone: "bad",
    };
  }

  const inZone = isPointInStrikeZone(ctx.actualX, ctx.actualY);
  const spec = PITCH_PHYSICS_CONFIG[ctx.pitchType];

  // Distance from heart of strike zone (0 = dead center, ~1 = corner, >1 = outside)
  const normX = Math.abs(ctx.actualX - STRIKE_ZONE_CONFIG.centerX) / STRIKE_ZONE_CONFIG.halfWidth;
  const normY = Math.abs(ctx.actualY - STRIKE_ZONE_CONFIG.centerY) / STRIKE_ZONE_CONFIG.halfHeight;
  const zoneRadius = Math.max(normX, normY);

  const isPerfect = ctx.precisionScore >= 0.9;
  const isGood = ctx.precisionScore >= 0.6 && ctx.precisionScore < 0.9;
  const isMissed = ctx.precisionScore < 0.5;

  const isHeart = zoneRadius <= 0.45;
  const isCorner = inZone && zoneRadius >= 0.65;
  const isChase = !inZone && zoneRadius <= 1.38;
  const isWayOutside = !inZone && zoneRadius > 1.38;

  const sameSpotCount = ctx.sameSpotCount ?? 1;

  // 1. Evaluate pitch sequencing & deception
  let speedDiff = 0;
  let hasPitchMix = false;
  if (ctx.previousPitchType && ctx.previousPitchType !== ctx.pitchType) {
    const prevSpec = PITCH_PHYSICS_CONFIG[ctx.previousPitchType];
    speedDiff = Math.abs(prevSpec.speedKmh - spec.speedKmh);
    const prevFast = FASTBALL_FAMILY.has(ctx.previousPitchType);
    const currFast = FASTBALL_FAMILY.has(ctx.pitchType);
    hasPitchMix = prevFast !== currFast;
  }
  const hasSpeedChange = speedDiff >= 12;

  let hasLocationMix = false;
  if (typeof ctx.previousX === "number" && typeof ctx.previousY === "number") {
    const locDist = Math.hypot(ctx.actualX - ctx.previousX, ctx.actualY - ctx.previousY);
    hasLocationMix = locDist >= 0.28;
  }

  // Breaking ball tunnel illusion: appeared to be a strike before breaking out of the zone
  const breakMag = Math.hypot(spec.breakX, spec.breakY);
  const tunnelX = ctx.actualX - spec.breakX * 0.72;
  const tunnelY = ctx.actualY - spec.breakY * 0.72;
  const hasTunnelBreak = breakMag >= 0.2 && isPointInStrikeZone(tunnelX, tunnelY);

  let deceptionScore = 0;
  if (speedDiff >= 18) deceptionScore += 0.3;
  else if (speedDiff >= 12) deceptionScore += 0.18;
  if (hasPitchMix) deceptionScore += 0.14;
  if (hasLocationMix) deceptionScore += 0.12;
  if (hasTunnelBreak) deceptionScore += 0.16;

  // Predictability penalty when pitcher repeats pitch type or exact location
  const repeatPenalty = Math.max(0, ctx.repeatCount - 1) * 0.24;
  const spotPenalty = Math.max(0, sameSpotCount - 1) * 0.14;
  const predictabilityPenalty = repeatPenalty + spotPenalty;

  // 2. Swing vs Take decision
  if (isWayOutside) {
    return {
      decision: "take",
      isStrikeZone: false,
      reasonText: isMissed ? "控球失投偏离，坏球" : "偏离好球带太远，打者轻松放掉",
      feedbackTone: "neutral",
    };
  }

  let swingProb = 0.68;
  if (isHeart) {
    swingProb = 0.82;
  } else if (isCorner) {
    swingProb = 0.56;
    if (ctx.strikes === 2) swingProb += 0.22;
    // Good sequencing on corners can freeze the batter for a called strike
    if (isPerfect && (hasSpeedChange || hasLocationMix)) swingProb -= 0.14;
  } else if (isChase) {
    swingProb = 0.14;
    if (hasTunnelBreak) swingProb += 0.28;
    if (hasSpeedChange) swingProb += 0.2;
    if (hasLocationMix) swingProb += 0.08;
    if (ctx.strikes === 2) swingProb += 0.24;
    if (isPerfect) swingProb += 0.12;
    swingProb -= predictabilityPenalty * 0.6;
  } else {
    // Mid-zone strike (0.45 < zoneRadius < 0.65)
    swingProb = 0.7;
    if (ctx.strikes === 2) swingProb += 0.14;
  }

  swingProb = Math.max(0.06, Math.min(0.92, swingProb));
  const didSwing = Math.random() < swingProb;

  if (!didSwing) {
    if (inZone) {
      let takeReason = "抢到好球，打者目送进垒";
      if (isCorner && isPerfect) {
        takeReason = hasSpeedChange
          ? "速差+边角精准进垒！打者冻僵目送好球"
          : "边角精准进垒！打者目送好球";
      } else if (hasLocationMix) {
        takeReason = "落点切换奏效！打者目送好球";
      }
      return {
        decision: "take",
        isStrikeZone: true,
        reasonText: takeReason,
        feedbackTone: "good",
      };
    }

    return {
      decision: "take",
      isStrikeZone: false,
      reasonText: isMissed
        ? "释放失误投偏，记为坏球"
        : ctx.repeatCount >= 2
          ? "同球种引诱被识破，打者忍住没挥"
          : "打者忍住没追打，坏球",
      feedbackTone: "neutral",
    };
  }

  // 3. Batter swung -> determine Hit vs Whiff vs Foul
  // Base hit probability is tightly governed by pitch quality & sequencing
  let hitProb = 0;

  if (isChase) {
    // Chasing outside the zone almost never yields a base hit
    hitProb = isPerfect || hasTunnelBreak || hasSpeedChange ? 0 : 0.03;
  } else if (isCorner) {
    if (ctx.repeatCount === 1 && sameSpotCount === 1 && !isMissed) {
      // Non-repeated corner strike with Good/Perfect release: virtually unhittable
      hitProb = isPerfect ? 0 : hasSpeedChange || hasLocationMix ? 0 : 0.03;
    } else if (isMissed) {
      hitProb = 0.18;
    } else {
      // Repeated corner pitch: batter starts timing it
      hitProb = Math.min(0.42, repeatPenalty * 0.75 + spotPenalty * 0.5);
    }
  } else if (isHeart) {
    // Heart of the zone: moderately higher hit risk (not an automatic hit)
    hitProb = 0.2;
    if (isPerfect && (hasSpeedChange || hasLocationMix)) {
      hitProb = 0.11; // Good sequencing still protects a heart pitch
    } else if (isMissed) {
      hitProb += 0.24; // Missed-release meatball is much easier to square up
    }
    hitProb += repeatPenalty * 0.75 + spotPenalty * 0.45;
  } else {
    // Mid-zone strike
    hitProb = 0.07;
    if (isPerfect && (hasSpeedChange || hasLocationMix)) hitProb = 0.02;
    if (isMissed) hitProb += 0.18;
    hitProb += repeatPenalty * 0.7 + spotPenalty * 0.4;
  }

  hitProb = Math.max(0, Math.min(0.68, hitProb));

  const hitRoll = Math.random();
  if (hitRoll < hitProb) {
    let hitReason = "球路被抓到，打者敲出安打！";
    if (ctx.repeatCount >= 2) {
      hitReason = "连续同球种被锁定，打者敲出安打！";
    } else if (sameSpotCount >= 2) {
      hitReason = "连续投向相同位置被识破，敲出安打！";
    } else if (isMissed) {
      hitReason = "释放失误投进甜区，被敲出安打！";
    } else if (isHeart) {
      hitReason = "红中球被抓住机会，敲出安打！";
    }
    return {
      decision: "hit",
      isStrikeZone: inZone,
      reasonText: hitReason,
      feedbackTone: "bad",
    };
  }

  // Remaining swings split between Whiff and Foul
  let whiffProb = 0.44;
  if (isChase) whiffProb += 0.34;
  if (isCorner) whiffProb += 0.16;
  if (isHeart) whiffProb -= 0.14;
  if (isPerfect) whiffProb += 0.2;
  else if (isGood) whiffProb += 0.08;
  else whiffProb -= 0.18;

  whiffProb += deceptionScore * 0.52;
  whiffProb -= predictabilityPenalty * 0.55;
  whiffProb = Math.max(0.14, Math.min(0.92, whiffProb));

  if (Math.random() < whiffProb) {
    let whiffReason = "漂亮投球！打者挥棒落空";
    if (isChase && hasTunnelBreak) {
      whiffReason = "变化球诱骗奏效！追打坏球挥空";
    } else if (hasSpeedChange) {
      whiffReason = "速差配球奏效！打者挥棒落空";
    } else if (hasPitchMix && hasLocationMix) {
      whiffReason = "球种+落点组合奏效！诱使挥空";
    } else if (isCorner && isPerfect) {
      whiffReason = "边角精准压制！打者挥棒落空";
    } else if (hasLocationMix) {
      whiffReason = "内外角/高低差切换成功！挥棒落空";
    }
    return {
      decision: "whiff",
      isStrikeZone: inZone,
      reasonText: whiffReason,
      feedbackTone: "good",
    };
  }

  return {
    decision: "foul",
    isStrikeZone: inZone,
    reasonText:
      ctx.repeatCount >= 2
        ? "连续同球种被跟上，打者擦棒界外"
        : isCorner
          ? "边角压迫出棒，打者擦棒界外"
          : "打者勉强跟上，擦棒界外",
    feedbackTone: ctx.repeatCount >= 2 ? "warn" : "neutral",
  };
}
